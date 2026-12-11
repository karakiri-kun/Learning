import type {
  MathCourseProgress,
  MathModuleSpec,
  MathProblem,
  MathTrapCheck,
} from '../../types/course.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import { PROBABILITY_MODULES } from '../../data/courses/probability/index.ts';
import { SIGNALS_MODULES } from '../../data/courses/signals/index.ts';
import { LINALG_MODULES } from '../../data/courses/linalg/index.ts';
import { IEEE754_MODULES } from '../../data/courses/ieee754/index.ts';
import { getCardRetrievability } from '../fsrs/fsrsEngine.ts';
import { makeFsrsCardKey } from '../fsrs/fsrsGradeMapper.ts';
import { loadMockExamHistory, type MockExamRunRecord } from './mockExamHistory.ts';
import { loadFsrsDeckFromStorage } from '../fsrs/fsrsStorage.ts';
import {
  getWeakDrillItemIdsFromStore,
  loadCramCalibrationStore,
  type CramCalibrationStore,
} from '../math/cramAdaptiveCalibration.ts';

export type SurgicalDrillCourseId = 'probability' | 'signals-systems' | 'linear-algebra' | 'ieee754';

export type SurgicalDrillItem =
  | {
      kind: 'problem';
      courseId: SurgicalDrillCourseId;
      moduleId: string;
      moduleLabel: string;
      itemId: string;
      problem: MathProblem;
      score: number;
      reasonBadge: string;
    }
  | {
      kind: 'trap';
      courseId: SurgicalDrillCourseId;
      moduleId: string;
      moduleLabel: string;
      itemId: string;
      trap: MathTrapCheck;
      score: number;
      reasonBadge: string;
    };

/**
 * Selects up to `limit` (default 5) highest-leverage weak spots across Math courses
 * for a No-Hints Surgical Remediation Sprint.
 *
 * Priority weights:
 *  +100 Illusion of Competence (rated Solid, yet lapsed / assisted / faded)
 *   +80 Recent Mock Exam miss or timeout
 *   +75 Active 1-Day Cram drill miss (needs transfer proof)
 *   +65 Unpassed or recently failed Exam Trap
 *   +55 Assisted mastery (never verified cold)
 *   +40 FSRS due / fading (R < 0.85 or D > 7.0 or Guessed/Shaky)
 */
export function buildSurgicalDrillSet(params: {
  deck: FsrsDeck;
  probabilityProgress?: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
  linalgProgress?: MathCourseProgress;
  ieee754Progress?: MathCourseProgress;
  mockHistory?: readonly MockExamRunRecord[];
  cramCalibration?: CramCalibrationStore;
  courseFilter?: SurgicalDrillCourseId | 'all';
  limit?: number;
  nowMs?: number;
}): SurgicalDrillItem[] {
  const {
    deck,
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    ieee754Progress,
    mockHistory = [],
    cramCalibration = loadCramCalibrationStore(),
    courseFilter = 'all',
    limit = 5,
    nowMs = Date.now(),
  } = params;

  const recentMockMissSet = new Set<string>();
  for (const run of mockHistory.slice(-5)) {
    for (const id of run.missedItemIds) recentMockMissSet.add(`${run.courseId}:${id}`);
    for (const id of run.skippedItemIds) recentMockMissSet.add(`${run.courseId}:${id}`);
  }

  const candidates: SurgicalDrillItem[] = [];

  const collectCourse = (
    courseId: SurgicalDrillCourseId,
    modules: readonly MathModuleSpec[],
    progress?: MathCourseProgress
  ) => {
    if (courseFilter !== 'all' && courseFilter !== courseId) return;
    const tiers = progress?.masteryTierByItemId ?? {};
    const conf = progress?.confidenceByItemId ?? {};
    const attempts = progress?.attemptsByItemId ?? {};
    const passedTraps = new Set(progress?.passedTrapIds ?? []);
    const completedProbs = new Set(progress?.completedProblemIds ?? []);
    const weakDrillItems = getWeakDrillItemIdsFromStore(cramCalibration, courseId);

    const scoreItem = (
      itemId: string,
      isTrap: boolean
    ): { score: number; reasonBadge: string } => {
      const cardKey = makeFsrsCardKey(courseId, itemId);
      const card = deck[cardKey];
      const r = card ? getCardRetrievability(card, nowMs) : 1;
      const d = card?.d ?? 5;
      const lapses = card?.l ?? 0;
      const tier = tiers[itemId];
      const rating = conf[itemId];
      const att = attempts[itemId] ?? 0;
      const isMockMiss = recentMockMissSet.has(cardKey);

      let score = 0;
      let reasonBadge = '';

      const isIllusion =
        rating === 'solid' &&
        (lapses > 0 || tier === 'assisted' || att >= 3 || r < 0.78 || d > 7.2);
      if (isIllusion) {
        score += 100;
        reasonBadge = 'Illusion of Competence';
      }
      if (isMockMiss) {
        score += 80;
        if (!reasonBadge) reasonBadge = 'Mock Exam Miss';
      }
      if (isTrap && (!passedTraps.has(itemId) || lapses > 0)) {
        score += 65;
        if (!reasonBadge) reasonBadge = passedTraps.has(itemId) ? 'Lapsed Trap' : 'Unverified Trap';
      }
      if (tier === 'assisted') {
        score += 55;
        if (!reasonBadge) reasonBadge = 'Assisted — Verify Cold';
      }
      const drillWeakness = weakDrillItems.get(itemId);
      if (drillWeakness) {
        score += 75 + Math.min(20, Math.max(0, drillWeakness.missCount - 1) * 10);
        if (!reasonBadge) reasonBadge = 'Drill Miss · Verify Cold';
      }
      if (
        (card && (r < 0.85 || d > 7.0 || card.due <= nowMs)) ||
        rating === 'guessed' ||
        rating === 'shaky'
      ) {
        score += 40 + Math.round((1 - r) * 20);
        if (!reasonBadge) {
          reasonBadge =
            rating === 'guessed' || rating === 'shaky'
              ? `Low Confidence (${rating})`
              : `Fading · ${Math.round(r * 100)}% recall`;
        }
      }

      // Gentle baseline so learners with 0 logged weaknesses still get a useful cold drill
      if (score === 0 && !completedProbs.has(itemId) && !passedTraps.has(itemId)) {
        score = isTrap ? 12 : 10;
        reasonBadge = isTrap ? 'Exam Trap Check' : 'Cold Practice';
      }

      return { score, reasonBadge };
    };

    for (const mod of modules) {
      const moduleLabel = `M${mod.number} · ${mod.shortTitle}`;
      for (const problem of mod.problems) {
        const { score, reasonBadge } = scoreItem(problem.id, false);
        if (score > 0) {
          candidates.push({
            kind: 'problem',
            courseId,
            moduleId: mod.id,
            moduleLabel,
            itemId: problem.id,
            problem,
            score,
            reasonBadge,
          });
        }
      }
      for (const trap of mod.traps) {
        const { score, reasonBadge } = scoreItem(trap.id, true);
        if (score > 0) {
          candidates.push({
            kind: 'trap',
            courseId,
            moduleId: mod.id,
            moduleLabel,
            itemId: trap.id,
            trap,
            score,
            reasonBadge,
          });
        }
      }
    }
  };

  collectCourse('probability', PROBABILITY_MODULES, probabilityProgress);
  collectCourse('signals-systems', SIGNALS_MODULES, signalsProgress);
  collectCourse('linear-algebra', LINALG_MODULES, linalgProgress);
  collectCourse('ieee754', IEEE754_MODULES, ieee754Progress);

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, limit);
}

/**
 * Returns the set of item IDs missed or skipped in recent mock exam runs for `courseId`.
 */
export function getRecentMockMissedIds(
  courseId: SurgicalDrillCourseId,
  mockHistory?: readonly MockExamRunRecord[]
): Set<string> {
  const runs = mockHistory ?? loadMockExamHistory();
  const out = new Set<string>();
  for (const run of runs.slice(-5)) {
    if (run.courseId !== courseId) continue;
    for (const id of run.missedItemIds) out.add(id);
    for (const id of run.skippedItemIds) out.add(id);
  }
  return out;
}

/**
 * Builds a weakness-score map (`itemId -> score`) for all weak items in `courseId`
 * reusing the exact Surgical Drill priority weights (Illusion of Competence,
 * Mock misses, Traps, Assisted solves, FSRS fading/lapses).
 */
export function buildItemWeaknessScoreMap(params: {
  courseId: SurgicalDrillCourseId;
  progress?: MathCourseProgress;
  deck?: FsrsDeck;
  mockHistory?: readonly MockExamRunRecord[];
  cramCalibration?: CramCalibrationStore;
  nowMs?: number;
}): Record<string, number> {
  const { courseId, progress, deck, mockHistory, cramCalibration, nowMs } = params;
  const scored = buildSurgicalDrillSet({
    deck: deck ?? loadFsrsDeckFromStorage(),
    probabilityProgress: courseId === 'probability' ? progress : undefined,
    signalsProgress: courseId === 'signals-systems' ? progress : undefined,
    linalgProgress: courseId === 'linear-algebra' ? progress : undefined,
    ieee754Progress: courseId === 'ieee754' ? progress : undefined,
    mockHistory: mockHistory ?? loadMockExamHistory(),
    cramCalibration: cramCalibration ?? loadCramCalibrationStore(),
    courseFilter: courseId,
    limit: 200,
    nowMs,
  });
  const map: Record<string, number> = {};
  for (const item of scored) {
    map[item.itemId] = Math.max(map[item.itemId] ?? 0, item.score);
  }
  return map;
}
