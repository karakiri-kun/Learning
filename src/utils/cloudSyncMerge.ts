import type { CourseId, MathCourseProgress } from '../types/course.ts';
import type {
  MasteryStats,
  PlannerState,
  PredictQuestion,
} from '../types/workbench.ts';
import {
  isValidCourseId,
  PROBABILITY_MODULE_IDS,
  SIGNALS_MODULE_IDS,
} from '../data/courseCatalog.ts';
import type { CampFrontierProgress } from './masteryEngine.ts';
import { sanitizeMasteryStats } from './masteryEngine.ts';

export const CLOUD_SCHEMA_VERSION = 1;
const VALID_ID_RE = /[^a-zA-Z0-9_-]/g;
const VALID_PROB_MODULE_SET = new Set<string>(PROBABILITY_MODULE_IDS);
const VALID_SIGNALS_MODULE_SET = new Set<string>(SIGNALS_MODULE_IDS);

export interface CloudMathProgressBundle {
  probability?: MathCourseProgress;
  signals?: MathCourseProgress;
}

export interface CloudUserInfo {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
}

export interface CloudWorkbenchPayload {
  schemaVersion: number;
  activeCourseId?: CourseId;
  activeLessonId: number;
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  deletedCustomProblemIds?: string[];
  masteryStats: MasteryStats;
  campFrontier?: CampFrontierProgress;
  plannerState?: Partial<PlannerState>;
  mathProgress?: CloudMathProgressBundle;
}

export interface CloudCourseProgressRecord {
  courseId: CourseId;
  schemaVersion: number;
  activeUnitId: string;
  completedItemIds: string[];
  passedSecondaryIds: string[];
  attemptsByItemId?: Record<string, number>;
}

export interface CloudCodeDraftRecord {
  courseId?: CourseId;
  draftKey: string;
  lessonId: number;
  taskId?: string;
  code: string;
  passed: boolean;
}

export type CloudAttemptModality =
  | 'guided-task'
  | 'predict-rustc'
  | 'coding-drill'
  | 'camp-diagnostic'
  | 'math-problem'
  | 'exam-trap';

export type CloudCustomProblemModality =
  | 'predict-rustc'
  | 'coding-drill'
  | 'math-problem'
  | 'exam-trap';

export interface CloudProblemAttemptInput {
  courseId?: CourseId;
  unitId?: string;
  problemId: string;
  microSkillId: string;
  modality: CloudAttemptModality;
  lessonId: number;
  passed: boolean;
  durationMs: number;
  errorCode?: string;
}

export interface CloudProblemAttemptRecord extends CloudProblemAttemptInput {
  id: string;
  createdAtMs: number;
}

export interface CloudCustomProblemRecord {
  problemId: string;
  courseId?: CourseId;
  unitId?: string;
  modality: CloudCustomProblemModality;
  lessonId: number;
  microSkillId: string;
  title: string;
  difficulty: 'foundation' | 'edge-case' | 'synthesis';
  payload: Record<string, unknown>;
  updatedAtMs?: number;
}

/**
 * Normalizes any identifier to satisfy Firestore `isValidId` (`^[a-zA-Z0-9_-]{1,128}$`).
 */
export function sanitizeCloudId(raw: string, fallback = 'item'): string {
  const cleaned = raw.replace(VALID_ID_RE, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (!cleaned) return fallback;
  return cleaned.slice(0, 128);
}

/**
 * Recursively strips `undefined` values so Firestore writes never fail on optional keys.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefinedDeep(val);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeMathCourseProgress(
  raw: unknown,
  validModuleSet: ReadonlySet<string> = VALID_PROB_MODULE_SET,
  defaultModuleId: string = PROBABILITY_MODULE_IDS[0] ?? 'prob-m1'
): MathCourseProgress | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const activeModuleId =
    typeof obj.activeModuleId === 'string' && validModuleSet.has(obj.activeModuleId)
      ? obj.activeModuleId
      : defaultModuleId;

  const completedProblemIds = Array.isArray(obj.completedProblemIds)
    ? [...new Set(obj.completedProblemIds.filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length <= 128))].slice(0, 250)
    : [];

  const passedTrapIds = Array.isArray(obj.passedTrapIds)
    ? [...new Set(obj.passedTrapIds.filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length <= 128))].slice(0, 250)
    : [];

  const attemptsByItemId: Record<string, number> = {};
  if (obj.attemptsByItemId && typeof obj.attemptsByItemId === 'object') {
    for (const [key, val] of Object.entries(obj.attemptsByItemId as Record<string, unknown>).slice(0, 250)) {
      if (key.length > 0 && key.length <= 128 && typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        attemptsByItemId[key] = Math.min(999, Math.floor(val));
      }
    }
  }

  return {
    activeModuleId,
    completedProblemIds,
    passedTrapIds,
    attemptsByItemId,
  };
}

export function sanitizeMathProgressBundle(
  raw: unknown
): { probability?: MathCourseProgress; signals?: MathCourseProgress } | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const probability = sanitizeMathCourseProgress(obj.probability, VALID_PROB_MODULE_SET, PROBABILITY_MODULE_IDS[0] ?? 'prob-m1');
  const signals = sanitizeMathCourseProgress(obj.signals ?? obj['signals-systems'], VALID_SIGNALS_MODULE_SET, SIGNALS_MODULE_IDS[0] ?? 'sns-m1');
  return probability || signals ? { ...(probability ? { probability } : {}), ...(signals ? { signals } : {}) } : undefined;
}

function mergeMathCourseProgress(
  local?: MathCourseProgress,
  cloud?: MathCourseProgress,
  validModuleSet: ReadonlySet<string> = VALID_PROB_MODULE_SET,
  defaultModuleId: string = PROBABILITY_MODULE_IDS[0] ?? 'prob-m1'
): MathCourseProgress | undefined {
  const cleanLocal = sanitizeMathCourseProgress(local, validModuleSet, defaultModuleId);
  const cleanCloud = sanitizeMathCourseProgress(cloud, validModuleSet, defaultModuleId);
  if (!cleanLocal) return cleanCloud;
  if (!cleanCloud) return cleanLocal;
  const attemptsByItemId: Record<string, number> = { ...cleanCloud.attemptsByItemId };
  for (const [id, count] of Object.entries(cleanLocal.attemptsByItemId)) {
    attemptsByItemId[id] = Math.max(attemptsByItemId[id] ?? 0, count);
  }
  return sanitizeMathCourseProgress(
    {
      activeModuleId: cleanCloud.activeModuleId || cleanLocal.activeModuleId,
      completedProblemIds: [...cleanLocal.completedProblemIds, ...cleanCloud.completedProblemIds],
      passedTrapIds: [...cleanLocal.passedTrapIds, ...cleanCloud.passedTrapIds],
      attemptsByItemId,
    },
    validModuleSet,
    defaultModuleId
  );
}

/**
 * Bounds outgoing workbench cloud payload to exact `firebase-blueprint.json` limits.
 */
export function sanitizeWorkbenchCloudPayload(
  payload: CloudWorkbenchPayload
): CloudWorkbenchPayload {
  const activeLessonId =
    Number.isInteger(payload.activeLessonId) && payload.activeLessonId >= 1 && payload.activeLessonId <= 64
      ? payload.activeLessonId
      : 1;

  const completedLessons = [...new Set(payload.completedLessons)]
    .filter((id) => Number.isInteger(id) && id >= 1 && id <= 64)
    .sort((a, b) => a - b)
    .slice(0, 32);

  const completedTaskIds = [...new Set(payload.completedTaskIds)]
    .filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 64)
    .slice(0, 120);

  const staleTaskIds = [...new Set(payload.staleTaskIds)]
    .filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 64)
    .slice(0, 120);

  const deletedCustomProblemIds = Array.isArray(payload.deletedCustomProblemIds)
    ? [...new Set(payload.deletedCustomProblemIds.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 128))]
        .map((id) => sanitizeCloudId(id, 'deleted'))
        .slice(0, 120)
    : undefined;

  const sanitized: CloudWorkbenchPayload = {
    schemaVersion: CLOUD_SCHEMA_VERSION,
    activeLessonId,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats: stripUndefinedDeep(sanitizeMasteryStats(payload.masteryStats)),
  };

  if (deletedCustomProblemIds && deletedCustomProblemIds.length > 0) {
    sanitized.deletedCustomProblemIds = deletedCustomProblemIds;
  }
  if (payload.activeCourseId && isValidCourseId(payload.activeCourseId)) {
    sanitized.activeCourseId = payload.activeCourseId;
  }
  if (payload.campFrontier) {
    sanitized.campFrontier = stripUndefinedDeep(payload.campFrontier);
  }
  if (payload.plannerState) {
    sanitized.plannerState = stripUndefinedDeep(payload.plannerState);
  }
  const cleanProb = sanitizeMathCourseProgress(
    payload.mathProgress?.probability,
    VALID_PROB_MODULE_SET,
    PROBABILITY_MODULE_IDS[0] ?? 'prob-m1'
  );
  const cleanSignals = sanitizeMathCourseProgress(
    payload.mathProgress?.signals,
    VALID_SIGNALS_MODULE_SET,
    SIGNALS_MODULE_IDS[0] ?? 'sns-m1'
  );
  if (cleanProb || cleanSignals) {
    sanitized.mathProgress = {
      ...(cleanProb ? { probability: cleanProb } : {}),
      ...(cleanSignals ? { signals: cleanSignals } : {}),
    };
  }
  return sanitized;
}

/**
 * Monotonic merge between local browser progress and synced cloud progress:
 * verified task completions, lesson completions, solved drills, and mastery evidence
 * are unioned so signing in never discards verified offline or cross-device progress.
 */
export function mergeCloudAndLocalWorkbenchState(params: {
  local: CloudWorkbenchPayload;
  cloud: CloudWorkbenchPayload;
}): CloudWorkbenchPayload {
  const { local, cloud } = params;
  const completedLessons = [...new Set([...local.completedLessons, ...cloud.completedLessons])]
    .sort((a, b) => a - b)
    .slice(0, 32);
  const completedTaskIds = [...new Set([...local.completedTaskIds, ...cloud.completedTaskIds])].slice(
    0,
    120
  );
  const completedTaskSet = new Set(completedTaskIds);
  const staleTaskIds = [...new Set([...local.staleTaskIds, ...cloud.staleTaskIds])]
    .filter((id) => !completedTaskSet.has(id))
    .slice(0, 120);

  const lStats = sanitizeMasteryStats(local.masteryStats);
  const cStats = sanitizeMasteryStats(cloud.masteryStats);

  const mergedDrillHistory = [
    ...(cStats.drillPassHistory ?? []),
    ...(lStats.drillPassHistory ?? []),
  ].filter((rec, idx, arr) => arr.findIndex((r) => r.id === rec.id) === idx);

  const mergedSprintHistory = [
    ...(cStats.cumulativeSprintHistory ?? []),
    ...(lStats.cumulativeSprintHistory ?? []),
  ].filter((rec, idx, arr) => arr.findIndex((r) => r.id === rec.id) === idx);

  const mergedStats: MasteryStats = sanitizeMasteryStats({
    ...cStats,
    totalAnswered: Math.max(lStats.totalAnswered, cStats.totalAnswered),
    totalCorrect: Math.max(lStats.totalCorrect, cStats.totalCorrect),
    bestSprintPct:
      lStats.bestSprintPct === null
        ? cStats.bestSprintPct
        : cStats.bestSprintPct === null
          ? lStats.bestSprintPct
          : Math.max(lStats.bestSprintPct, cStats.bestSprintPct),
    sprintsCompleted: Math.max(lStats.sprintsCompleted, cStats.sprintsCompleted),
    seenQuestionIds: [
      ...new Set([...(lStats.seenQuestionIds ?? []), ...(cStats.seenQuestionIds ?? [])]),
    ],
    passedQuestionIds: [
      ...new Set([...(lStats.passedQuestionIds ?? []), ...(cStats.passedQuestionIds ?? [])]),
    ],
    missedQuestionIds: [
      ...new Set([...(lStats.missedQuestionIds ?? []), ...(cStats.missedQuestionIds ?? [])]),
    ],
    solvedDrillIds: [
      ...new Set([...(lStats.solvedDrillIds ?? []), ...(cStats.solvedDrillIds ?? [])]),
    ],
    drillPassHistory: mergedDrillHistory,
    cumulativeSprintHistory: mergedSprintHistory,
    taskMastery: {
      ...(cStats.taskMastery ?? {}),
      ...(lStats.taskMastery ?? {}),
    },
    missedProgress: {
      ...(cStats.missedProgress ?? {}),
      ...(lStats.missedProgress ?? {}),
    },
    bySkill: {
      ...cStats.bySkill,
      ...lStats.bySkill,
    },
    byMicroSkill: {
      ...(cStats.byMicroSkill ?? {}),
      ...(lStats.byMicroSkill ?? {}),
    },
  });

  const mergedProb = mergeMathCourseProgress(
    local.mathProgress?.probability,
    cloud.mathProgress?.probability,
    VALID_PROB_MODULE_SET,
    PROBABILITY_MODULE_IDS[0] ?? 'prob-m1'
  );
  const mergedSignals = mergeMathCourseProgress(
    local.mathProgress?.signals,
    cloud.mathProgress?.signals,
    VALID_SIGNALS_MODULE_SET,
    SIGNALS_MODULE_IDS[0] ?? 'sns-m1'
  );

  const deletedCustomProblemIds = [
    ...new Set([
      ...(local.deletedCustomProblemIds ?? []),
      ...(cloud.deletedCustomProblemIds ?? []),
    ]),
  ].slice(0, 120);

  return sanitizeWorkbenchCloudPayload({
    schemaVersion: CLOUD_SCHEMA_VERSION,
    activeCourseId: cloud.activeCourseId ?? local.activeCourseId,
    activeLessonId: Math.max(local.activeLessonId, cloud.activeLessonId),
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    deletedCustomProblemIds: deletedCustomProblemIds.length > 0 ? deletedCustomProblemIds : undefined,
    masteryStats: mergedStats,
    campFrontier: cloud.campFrontier ?? local.campFrontier,
    plannerState: cloud.plannerState ?? local.plannerState,
    mathProgress:
      mergedProb || mergedSignals
        ? {
            ...(mergedProb ? { probability: mergedProb } : {}),
            ...(mergedSignals ? { signals: mergedSignals } : {}),
          }
        : undefined,
  });
}

/**
 * Merges cloud-persisted AI Predict questions with local ones without duplicates.
 */
export function mergeCloudCustomPredictQuestions(
  local: readonly PredictQuestion[],
  cloudRecords: readonly CloudCustomProblemRecord[]
): PredictQuestion[] {
  const byId = new Map<string, PredictQuestion>();
  for (const q of local) {
    byId.set(q.id, q);
  }
  for (const rec of cloudRecords) {
    if (rec.modality !== 'predict-rustc') continue;
    const candidate = rec.payload as unknown as Partial<PredictQuestion>;
    if (
      typeof candidate.id === 'string' &&
      typeof candidate.code === 'string' &&
      Array.isArray(candidate.choices) &&
      candidate.choices.length >= 2 &&
      typeof candidate.correctChoiceId === 'string'
    ) {
      if (!byId.has(candidate.id)) {
        byId.set(candidate.id, candidate as PredictQuestion);
      }
    }
  }
  return Array.from(byId.values()).slice(-60);
}

/**
 * Merges local and cloud custom problem records across all courses while honoring
 * deletion tombstones and preserving newer edits (`updatedAtMs`).
 */
export function mergeCloudCustomProblemRecords(
  local: readonly CloudCustomProblemRecord[],
  cloud: readonly CloudCustomProblemRecord[],
  deletedIds: readonly string[] = []
): CloudCustomProblemRecord[] {
  const tombstoneSet = new Set(deletedIds.map((id) => sanitizeCloudId(id, 'deleted')));
  const byId = new Map<string, CloudCustomProblemRecord>();

  const upsert = (rec: CloudCustomProblemRecord) => {
    if (!rec.problemId) return;
    const cleanId = sanitizeCloudId(rec.problemId, 'custom-prob');
    if (tombstoneSet.has(cleanId) || tombstoneSet.has(rec.problemId)) return;
    const existing = byId.get(cleanId);
    if (!existing || (rec.updatedAtMs ?? 0) >= (existing.updatedAtMs ?? 0)) {
      byId.set(cleanId, { ...rec, problemId: cleanId });
    }
  };

  for (const rec of cloud) upsert(rec);
  for (const rec of local) upsert(rec);
  return Array.from(byId.values()).slice(0, 80);
}

/**
 * Merges local and cloud attempt records sorted newest-first without duplicates.
 */
export function mergeCloudAttemptRecords(
  local: readonly CloudProblemAttemptRecord[],
  cloud: readonly CloudProblemAttemptRecord[]
): CloudProblemAttemptRecord[] {
  const byKey = new Map<string, CloudProblemAttemptRecord>();
  for (const att of [...cloud, ...local]) {
    const key = `${att.problemId}:${Math.floor(att.createdAtMs / 1000)}:${att.passed ? '1' : '0'}`;
    if (!byKey.has(key)) {
      byKey.set(key, att);
    }
  }
  return Array.from(byKey.values())
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 80);
}

/**
 * Restores cloud-saved task code drafts without clobbering active local edits.
 */
export function mergeRestoredCloudCodeDrafts(
  localByTaskId: Record<string, string>,
  cloudDrafts: readonly CloudCodeDraftRecord[]
): { mergedByTaskId: Record<string, string>; restoredPassingByTaskId: Record<string, string> } {
  const mergedByTaskId = { ...localByTaskId };
  const restoredPassingByTaskId: Record<string, string> = {};
  for (const draft of cloudDrafts) {
    if (!draft.taskId || !draft.code.trim()) continue;
    if (!mergedByTaskId[draft.taskId] || mergedByTaskId[draft.taskId].trim().length === 0) {
      mergedByTaskId[draft.taskId] = draft.code;
    }
    if (draft.passed) {
      restoredPassingByTaskId[draft.taskId] = draft.code;
    }
  }
  return { mergedByTaskId, restoredPassingByTaskId };
}


