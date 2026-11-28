import {
  CAMP_NUANCE_BY_ID,
  CAMP_NUANCES,
  type CampNuanceSpec,
} from '../../../data/mastery/campChallengeBank.ts';
import { SKILL_FOCUS_META } from '../../../data/masteryBank.ts';
import type { MasteryStats, PredictQuestion } from '../../../types/workbench.ts';
import { computeAdaptiveProblemTarget } from '../adaptiveTarget.ts';
import {
  CAMP_SESSION_ROUNDS,
  DEFAULT_CAMP_FRONTIER,
  getDepthTitle,
  type CampFrontierProgress,
  type CampReadinessSummary,
  type CampSessionState,
} from './campTypes.ts';

/**
 * Selects the highest-priority nuance for the Examiner to probe next:
 * 1. Explicit `lockedNuanceId` (from a missed round in the active session) or `unverifiedPassNuanceId` (from a Verdict Blitz pass needing active proof).
 * 2. Known shaky nuance from `frontier.shakyNuances`.
 * 3. Unproven nuance aligned with the learner's weakest adaptive skill / compiler errors.
 * 4. Remaining unproven nuance or adaptive skill rotation at higher combinatorial depth.
 */
export function selectPriorityNuance(params: {
  frontier: CampFrontierProgress;
  stats?: MasteryStats;
  errorCountsByLesson?: Record<number, Record<string, number>>;
  completedLessons?: readonly number[];
  allQuestions?: readonly PredictQuestion[];
  activeLessonId?: number;
  lockedNuanceId?: string | null;
  unverifiedPassNuanceId?: string | null;
  excludeNuanceIds?: readonly string[];
  now?: number;
}): CampNuanceSpec {
  const {
    frontier,
    stats,
    errorCountsByLesson = {},
    completedLessons = [],
    allQuestions = [],
    activeLessonId = 1,
    lockedNuanceId,
    unverifiedPassNuanceId,
    excludeNuanceIds = [],
    now,
  } = params;

  const excluded = new Set(excludeNuanceIds);

  if (lockedNuanceId && CAMP_NUANCE_BY_ID[lockedNuanceId]) {
    return CAMP_NUANCE_BY_ID[lockedNuanceId];
  }

  if (unverifiedPassNuanceId && CAMP_NUANCE_BY_ID[unverifiedPassNuanceId]) {
    return CAMP_NUANCE_BY_ID[unverifiedPassNuanceId];
  }

  for (const shakyId of frontier.shakyNuances) {
    const spec = CAMP_NUANCE_BY_ID[shakyId];
    if (spec && !excluded.has(spec.id)) {
      return spec;
    }
  }

  const provenSet = new Set(frontier.provenNuances);
  const adaptiveSkill = stats
    ? computeAdaptiveProblemTarget({
        stats,
        activeLessonId,
        completedLessons,
        errorCountsByLesson,
        allQuestions,
        now,
      }).skillFocus
    : 'mutability-shadowing';

  const unprovenForAdaptive = CAMP_NUANCES.find(
    (n) => !provenSet.has(n.id) && !excluded.has(n.id) && n.skillFocus === adaptiveSkill
  );
  if (unprovenForAdaptive) return unprovenForAdaptive;

  const anyUnproven = CAMP_NUANCES.find((n) => !provenSet.has(n.id) && !excluded.has(n.id));
  if (anyUnproven) return anyUnproven;

  const available = CAMP_NUANCES.filter((n) => !excluded.has(n.id));
  const pool = available.length > 0 ? available : CAMP_NUANCES;
  const adaptiveAligned = pool.filter((n) => n.skillFocus === adaptiveSkill);
  const targetPool = adaptiveAligned.length > 0 ? adaptiveAligned : pool;
  const idx =
    (frontier.frontierDepth + frontier.sessionsCompleted + excludeNuanceIds.length) %
    targetPool.length;
  return targetPool[idx];
}

/**
 * Computes the Training Camp lobby readiness diagnosis and the Examiner's explicit opening intent.
 */
export function computeCampReadiness(params: {
  stats: MasteryStats;
  frontier?: CampFrontierProgress;
  completedLessons: readonly number[];
  errorCountsByLesson: Record<number, Record<string, number>>;
  allQuestions?: readonly PredictQuestion[];
  activeLessonId?: number;
  now?: number;
}): CampReadinessSummary {
  const {
    stats,
    frontier = DEFAULT_CAMP_FRONTIER,
    completedLessons,
    errorCountsByLesson,
    allQuestions = [],
    activeLessonId = 1,
    now,
  } = params;

  const priorityNuance = selectPriorityNuance({
    frontier,
    stats,
    errorCountsByLesson,
    completedLessons,
    allQuestions,
    activeLessonId,
    now,
  });

  const provenNuancesCount = frontier.provenNuances.length;
  const totalNuancesCount = CAMP_NUANCES.length;
  const shakyNuancesCount = frontier.shakyNuances.length;
  const startingDepth = frontier.frontierDepth;
  const depthTitle = getDepthTitle(startingDepth);
  const prioritySkill = priorityNuance.skillFocus;
  const prioritySkillLabel = SKILL_FOCUS_META[prioritySkill].shortLabel;

  let examinerOpeningWant: string;
  if (shakyNuancesCount > 0) {
    examinerOpeningWant = `Examiner Lock: You have ${shakyNuancesCount} exposed nuance${
      shakyNuancesCount === 1 ? '' : 's'
    } waiting for active re-verification—starting with "${priorityNuance.shortLabel}" (${priorityNuance.specRefs.join(
      ', '
    )}).`;
  } else if (provenNuancesCount < totalNuancesCount) {
    examinerOpeningWant = `Examiner Want: ${provenNuancesCount}/${totalNuancesCount} core Reference nuances proven under non-multiple-choice pressure. Next probe: "${priorityNuance.shortLabel}" at ${depthTitle}.`;
  } else {
    examinerOpeningWant = `All ${totalNuancesCount} core nuances proven. Examiner is synthesizing ${depthTitle} multi-concept collisions across Chapters 8 & 10.`;
  }

  return {
    startingDepth,
    depthTitle,
    provenNuancesCount,
    totalNuancesCount,
    shakyNuancesCount,
    priorityNuance,
    prioritySkill,
    prioritySkillLabel,
    examinerOpeningWant,
    completedLessonCount: completedLessons.length,
  };
}

/**
 * Creates a fresh 7-round Training Camp session at `startingDepth`.
 */
export function createInitialCampSession(
  startingDepth = 1,
  frontier: CampFrontierProgress = DEFAULT_CAMP_FRONTIER
): CampSessionState {
  const safeDepth = Math.max(1, Math.round(startingDepth || frontier.frontierDepth || 1));
  return {
    totalRounds: CAMP_SESSION_ROUNDS,
    currentRoundIndex: 0,
    startingDepth: safeDepth,
    currentDepth: safeDepth,
    streak: 0,
    outcomes: [],
    usedChallengeIds: [],
    usedTitles: [],
    usedComboSignatures: [...frontier.recentComboSignatures],
    lockedNuanceId: null,
    unverifiedPassNuanceId: null,
  };
}
