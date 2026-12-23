/**
 * Persistent Adaptive Calibration Engine for the 1-Day Cram Intensive Drill.
 *
 * Bridges Step 4 Intense Drill mistakes directly into:
 *  1. Persistent per-stage weakness memory (localStorage `mw_cram_calibration_v1`)
 *     so subsequent rounds & sessions target missed concepts first.
 *  2. FSRS-6 spaced-repetition lapses (`recordFsrsReviewEvent`), which immediately
 *     prioritizes linked anchor/trap items inside Intraday Cold Recall Gates.
 *  3. Surgical Drill & Stage 5 No-Hints Mock Exam weighting via
 *     `getWeakDrillItemIdsFromStore`.
 */

import type { SurgicalDrillCourseId } from '../diagnostics/surgicalDrillEngine.ts';
import { recordFsrsReviewEvent } from '../fsrs/fsrsRuntime.ts';
import {
  loadCramBktStore,
  saveCramBktStore,
  type CramConceptCalibrationRecord,
} from './cramBktMastery.ts';

export type { CramConceptCalibrationRecord };

/** Legacy key migrated automatically into `mw_cram_bkt_v1` (CramBktStore). */
export const CRAM_CALIBRATION_STORAGE_KEY = 'mw_cram_calibration_v1';

export interface CramCalibrationStore {
  readonly version: 1;
  readonly byCourse: Readonly<
    Record<SurgicalDrillCourseId, Readonly<Record<string, CramConceptCalibrationRecord>>>
  >;
}

export interface StageCalibrationSummary {
  readonly priorWeakCardIds: readonly string[];
  readonly activeWeakConcepts: readonly CramConceptCalibrationRecord[];
  readonly clearedTransferCount: number;
  readonly totalMisses: number;
}

type CalibrationListener = (store: CramCalibrationStore) => void;
const listeners = new Set<CalibrationListener>();

export function createEmptyCramCalibrationStore(): CramCalibrationStore {
  return {
    version: 1,
    byCourse: {
      probability: {},
      'linear-algebra': {},
      'signals-systems': {},
      'engineering-math': {},
      ieee754: {},
      microprocessor: {},
      'german-reading': {},
    },
  };
}

export function inferCourseIdFromStageId(stageId: string): SurgicalDrillCourseId {
  if (stageId.startsWith('la-')) return 'linear-algebra';
  if (stageId.startsWith('sns-')) return 'signals-systems';
  if (stageId.startsWith('em-')) return 'engineering-math';
  if (stageId.startsWith('ieee-')) return 'ieee754';
  if (stageId.startsWith('mp-')) return 'microprocessor';
  if (stageId.startsWith('ger-')) return 'german-reading';
  return 'probability';
}

export function subscribeCramCalibration(listener: CalibrationListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emitCalibrationUpdated(store: CramCalibrationStore): void {
  for (const listener of listeners) {
    listener(store);
  }
}

export function loadCramCalibrationStore(): CramCalibrationStore {
  const bkt = loadCramBktStore();
  if (bkt.calibrationByCourse) {
    return {
      version: 1,
      byCourse: {
        probability: bkt.calibrationByCourse.probability ?? {},
        'linear-algebra': bkt.calibrationByCourse['linear-algebra'] ?? {},
        'signals-systems': bkt.calibrationByCourse['signals-systems'] ?? {},
        'engineering-math': bkt.calibrationByCourse['engineering-math'] ?? {},
        ieee754: bkt.calibrationByCourse.ieee754 ?? {},
        microprocessor: bkt.calibrationByCourse.microprocessor ?? {},
        'german-reading': bkt.calibrationByCourse['german-reading'] ?? {},
      },
    };
  }
  if (typeof window === 'undefined' || !window.localStorage) {
    return createEmptyCramCalibrationStore();
  }
  try {
    const raw = window.localStorage.getItem(CRAM_CALIBRATION_STORAGE_KEY);
    if (!raw) return createEmptyCramCalibrationStore();
    const parsed = JSON.parse(raw) as Partial<CramCalibrationStore>;
    if (parsed.version !== 1 || !parsed.byCourse) {
      return createEmptyCramCalibrationStore();
    }
    const migrated: CramCalibrationStore = {
      version: 1,
      byCourse: {
        probability: parsed.byCourse.probability ?? {},
        'linear-algebra': parsed.byCourse['linear-algebra'] ?? {},
        'signals-systems': parsed.byCourse['signals-systems'] ?? {},
        'engineering-math': parsed.byCourse['engineering-math'] ?? {},
        ieee754: parsed.byCourse.ieee754 ?? {},
        microprocessor: parsed.byCourse.microprocessor ?? {},
        'german-reading': parsed.byCourse['german-reading'] ?? {},
      },
    };
    saveCramBktStore({ ...bkt, calibrationByCourse: migrated.byCourse });
    window.localStorage.removeItem(CRAM_CALIBRATION_STORAGE_KEY);
    return migrated;
  } catch {
    return createEmptyCramCalibrationStore();
  }
}

export function saveCramCalibrationStore(store: CramCalibrationStore): void {
  const bkt = loadCramBktStore();
  saveCramBktStore({ ...bkt, calibrationByCourse: store.byCourse });
}

export function applyDrillOutcomeToStore(
  store: CramCalibrationStore,
  params: {
    courseId: SurgicalDrillCourseId;
    stageId: string;
    cardId: string;
    conceptLabel: string;
    relatedItemId: string;
    isCorrect: boolean;
    isTransfer: boolean;
    nowMs?: number;
  }
): CramCalibrationStore {
  const nowMs = params.nowMs ?? Date.now();
  const courseMap = store.byCourse[params.courseId] ?? {};
  const existing = courseMap[params.cardId];

  const missCount = (existing?.missCount ?? 0) + (params.isCorrect ? 0 : 1);
  const passCount = (existing?.passCount ?? 0) + (params.isCorrect ? 1 : 0);

  // Missing ANY rep flags this concept for remediation until a transfer check
  // (or subsequent clean mastery) clears it.
  const transferCleared = !params.isCorrect
    ? false
    : params.isTransfer
      ? true
      : existing?.transferCleared ?? false;

  const needsRemediation = !params.isCorrect
    ? true
    : params.isTransfer
      ? false
      : existing?.needsRemediation ?? false;

  const nextRecord: CramConceptCalibrationRecord = {
    cardId: params.cardId,
    stageId: params.stageId,
    conceptLabel: params.conceptLabel,
    relatedItemId: params.relatedItemId,
    missCount,
    passCount,
    transferCleared,
    needsRemediation,
    lastUpdatedAt: nowMs,
  };

  return {
    version: 1,
    byCourse: {
      ...store.byCourse,
      [params.courseId]: {
        ...courseMap,
        [params.cardId]: nextRecord,
      },
    },
  };
}

/**
 * Persists a drill attempt and synchronizes lapses / transfer clearances into
 * FSRS-6 so Intraday Cold Recall Gates, Surgical Drills, and Stage 5 Mock Exams
 * immediately calibrate to the learner's mistakes.
 */
export function recordCramDrillOutcome(params: {
  courseId: SurgicalDrillCourseId;
  stageId: string;
  cardId: string;
  conceptLabel: string;
  relatedItemId?: string;
  isCorrect: boolean;
  isTransfer: boolean;
  nowMs?: number;
}): CramCalibrationStore {
  const current = loadCramCalibrationStore();
  const relatedItemId = params.relatedItemId ?? '';
  const next = applyDrillOutcomeToStore(current, {
    ...params,
    relatedItemId,
  });
  saveCramCalibrationStore(next);
  emitCalibrationUpdated(next);

  if (relatedItemId) {
    if (!params.isCorrect) {
      recordFsrsReviewEvent({
        courseId: params.courseId,
        itemId: relatedItemId,
        rating: 1,
        force: true,
        nowMs: params.nowMs,
      });
    } else if (params.isTransfer) {
      recordFsrsReviewEvent({
        courseId: params.courseId,
        itemId: relatedItemId,
        rating: 3,
        force: true,
        nowMs: params.nowMs,
      });
    }
  }

  return next;
}

export function getStageCalibrationSummaryFromStore(
  store: CramCalibrationStore,
  courseId: SurgicalDrillCourseId,
  stageId: string
): StageCalibrationSummary {
  const records = Object.values(store.byCourse[courseId] ?? {}).filter(
    (r) => r.stageId === stageId
  );
  const activeWeakConcepts = records
    .filter((r) => r.needsRemediation)
    .sort((a, b) => b.missCount - a.missCount || b.lastUpdatedAt - a.lastUpdatedAt);
  const priorWeakCardIds = records
    .filter((r) => r.missCount > 0)
    .sort((a, b) => {
      if (a.needsRemediation !== b.needsRemediation) {
        return a.needsRemediation ? -1 : 1;
      }
      return b.missCount - a.missCount || b.lastUpdatedAt - a.lastUpdatedAt;
    })
    .map((r) => r.cardId);

  return {
    priorWeakCardIds,
    activeWeakConcepts,
    clearedTransferCount: records.filter((r) => r.transferCleared).length,
    totalMisses: records.reduce((acc, r) => acc + r.missCount, 0),
  };
}

export function getCourseWeakCalibrationRecords(
  store: CramCalibrationStore,
  courseId: SurgicalDrillCourseId
): readonly CramConceptCalibrationRecord[] {
  return Object.values(store.byCourse[courseId] ?? {})
    .filter((r) => r.needsRemediation)
    .sort((a, b) => b.missCount - a.missCount || b.lastUpdatedAt - a.lastUpdatedAt);
}

export function getWeakDrillItemIdsFromStore(
  store: CramCalibrationStore,
  courseId: SurgicalDrillCourseId
): ReadonlyMap<string, { missCount: number; conceptLabel: string }> {
  const out = new Map<string, { missCount: number; conceptLabel: string }>();
  for (const rec of Object.values(store.byCourse[courseId] ?? {})) {
    if (!rec.needsRemediation || !rec.relatedItemId) continue;
    const prev = out.get(rec.relatedItemId);
    if (!prev || rec.missCount > prev.missCount) {
      out.set(rec.relatedItemId, {
        missCount: rec.missCount,
        conceptLabel: rec.conceptLabel,
      });
    }
  }
  return out;
}
