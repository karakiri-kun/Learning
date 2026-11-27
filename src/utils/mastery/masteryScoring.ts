import type {
  ActiveDrillContext,
  DrillDifficulty,
  DrillSkillFocus,
  MasteryStats,
  MissedQuestionProgress,
  PredictQuestion,
  SkillMasteryEntry,
  SprintSummary,
  TaskIndependenceLevel,
  TaskMasteryEvidence,
} from '../../types/workbench.ts';

export const DEFAULT_MASTERY_STATS: MasteryStats = {
  totalAnswered: 0,
  totalCorrect: 0,
  missedQuestionIds: [],
  bySkill: {},
  bestSprintPct: null,
  sprintsCompleted: 0,
  missedProgress: {},
  seenQuestionIds: [],
  passedQuestionIds: [],
  solvedDrillIds: [],
  taskMastery: {},
};

export const MISSED_CLEARANCE_TARGET = 2;
export const MISSED_REVIEW_COOLDOWN_MS = 20 * 60 * 1000; // 20 minutes between spaced recalls
export const RECENT_OUTCOMES_WINDOW = 10;
const FORGETTING_GRACE_DAYS = 7;
const FORGETTING_HALF_LIFE_DAYS = 21;
const FORGETTING_RETENTION_FLOOR = 0.6;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const NON_AUTO_SKILL_KEYS: readonly Exclude<DrillSkillFocus, 'auto'>[] = [
  'mutability-shadowing',
  'numeric-overflow-casts',
  'unicode-scalars',
  'tuple-shape-unit',
  'array-types-bounds',
  'operators-precedence-logic',
  'compound-nesting',
];

export const DIFFICULTY_TIER_KEYS: readonly DrillDifficulty[] = [
  'standard',
  'edge-case',
  'spec-deep-dive',
];

const VALID_SKILL_FOCUS_KEYS = new Set<Exclude<DrillSkillFocus, 'auto'>>(NON_AUTO_SKILL_KEYS);
const VALID_INDEPENDENCE = new Set<TaskIndependenceLevel>([
  'independent',
  'hint-assisted',
  'manual',
]);

export interface SkillMasteryScore {
  /** Recency-weighted & forgetting-decayed mastery percentage (0-100). */
  effectivePct: number;
  /** Raw lifetime correct/answered percentage (0-100). */
  lifetimePct: number;
  /** True when lastPracticedAt is older than the 7-day retention grace window. */
  isStaleReviewDue: boolean;
  drillsPassed: number;
  samples: number;
}

/**
 * Computes recency-weighted and forgetting-decayed mastery for a single skill.
 * - Recent attempts (rolling window of up to 10 outcomes) are exponentially weighted (0.85^age)
 *   so early Day-1 mistakes stop permanently dragging down a now-mastered skill.
 * - After a 7-day grace period without practice, effective retention gently decays toward 60%
 *   (21-day half-life) so dormant skills resurface for spaced review.
 */
export function computeSkillMasteryScore(
  entry: SkillMasteryEntry | undefined,
  now = Date.now()
): SkillMasteryScore {
  if (!entry || entry.answered <= 0) {
    return {
      effectivePct: 0,
      lifetimePct: 0,
      isStaleReviewDue: false,
      drillsPassed: entry?.drillsPassed ?? 0,
      samples: 0,
    };
  }

  const lifetimeRatio = Math.max(0, Math.min(1, entry.correct / entry.answered));
  const lifetimePct = Math.round(lifetimeRatio * 100);

  let recencyRatio = lifetimeRatio;
  if (Array.isArray(entry.recentOutcomes) && entry.recentOutcomes.length > 0) {
    const window = entry.recentOutcomes.slice(-RECENT_OUTCOMES_WINDOW);
    let weightedSum = 0;
    let weightTotal = 0;
    for (let i = 0; i < window.length; i++) {
      const ageFromLatest = window.length - 1 - i;
      const weight = Math.pow(0.85, ageFromLatest);
      weightedSum += (window[i] > 0 ? 1 : 0) * weight;
      weightTotal += weight;
    }
    if (weightTotal > 0) {
      recencyRatio = weightedSum / weightTotal;
    }
  }

  let retentionFactor = 1;
  let isStaleReviewDue = false;
  if (typeof entry.lastPracticedAt === 'number' && Number.isFinite(entry.lastPracticedAt)) {
    const elapsedDays = Math.max(0, (now - entry.lastPracticedAt) / MS_PER_DAY);
    if (elapsedDays > FORGETTING_GRACE_DAYS) {
      isStaleReviewDue = true;
      const decayDays = elapsedDays - FORGETTING_GRACE_DAYS;
      const decayProgress = 1 - Math.pow(0.5, decayDays / FORGETTING_HALF_LIFE_DAYS);
      retentionFactor = 1 - (1 - FORGETTING_RETENTION_FLOOR) * decayProgress;
    }
  }

  const effectivePct = Math.max(
    0,
    Math.min(100, Math.round(recencyRatio * retentionFactor * 100))
  );

  return {
    effectivePct,
    lifetimePct,
    isStaleReviewDue,
    drillsPassed: entry.drillsPassed ?? 0,
    samples: entry.answered,
  };
}

/**
 * Validates, clamps, and sanitizes an untrusted MasteryStats object from localStorage or an imported backup.
 * Guarantees `totalCorrect <= totalAnswered`, `skill.correct <= skill.answered`, and bounded arrays.
 * Fully backwards-compatible with v1 MasteryStats objects that omit newer optional fields.
 */
export function sanitizeMasteryStats(raw: unknown): MasteryStats {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return DEFAULT_MASTERY_STATS;
  }
  const obj = raw as Record<string, unknown>;
  const clampInt = (val: unknown, max: number) =>
    typeof val === 'number' && Number.isFinite(val)
      ? Math.max(0, Math.min(max, Math.floor(val)))
      : 0;
  const clampTs = (val: unknown): number | undefined =>
    typeof val === 'number' && Number.isFinite(val) && val > 0 ? Math.floor(val) : undefined;

  const totalAnswered = clampInt(obj.totalAnswered, 10_000);
  const totalCorrect = Math.min(totalAnswered, clampInt(obj.totalCorrect, 10_000));

  const missedQuestionIds = Array.isArray(obj.missedQuestionIds)
    ? [
        ...new Set(
          obj.missedQuestionIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 64))
        ),
      ].slice(-40)
    : [];

  const bySkill: Record<string, SkillMasteryEntry> = {};
  if (obj.bySkill && typeof obj.bySkill === 'object' && !Array.isArray(obj.bySkill)) {
    for (const [key, entry] of Object.entries(obj.bySkill as Record<string, unknown>)) {
      if (
        !VALID_SKILL_FOCUS_KEYS.has(key as Exclude<DrillSkillFocus, 'auto'>) ||
        !entry ||
        typeof entry !== 'object' ||
        Array.isArray(entry)
      ) {
        continue;
      }
      const rec = entry as Record<string, unknown>;
      const answered = clampInt(rec.answered, 10_000);
      const correct = Math.min(answered, clampInt(rec.correct, 10_000));
      if (answered > 0) {
        const cleanEntry: SkillMasteryEntry = { answered, correct };
        if (Array.isArray(rec.recentOutcomes)) {
          const outcomes = rec.recentOutcomes
            .filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
            .map((n) => (n > 0 ? 1 : 0))
            .slice(-RECENT_OUTCOMES_WINDOW);
          if (outcomes.length > 0) cleanEntry.recentOutcomes = outcomes;
        }
        const lastPracticedAt = clampTs(rec.lastPracticedAt);
        if (lastPracticedAt !== undefined) cleanEntry.lastPracticedAt = lastPracticedAt;
        const drillsPassed = clampInt(rec.drillsPassed, 1_000);
        if (drillsPassed > 0) cleanEntry.drillsPassed = drillsPassed;
        bySkill[key] = cleanEntry;
      }
    }
  }

  const missedSet = new Set(missedQuestionIds);
  const missedProgress: Record<string, MissedQuestionProgress> = {};
  if (
    obj.missedProgress &&
    typeof obj.missedProgress === 'object' &&
    !Array.isArray(obj.missedProgress)
  ) {
    for (const [qId, rawProg] of Object.entries(obj.missedProgress as Record<string, unknown>)) {
      if (!missedSet.has(qId) || !rawProg || typeof rawProg !== 'object' || Array.isArray(rawProg)) {
        continue;
      }
      const rec = rawProg as Record<string, unknown>;
      missedProgress[qId] = {
        consecutiveCorrect: clampInt(rec.consecutiveCorrect, MISSED_CLEARANCE_TARGET),
        nextReviewAt: clampTs(rec.nextReviewAt) ?? 0,
        lastMissedAt: clampTs(rec.lastMissedAt) ?? 0,
      };
    }
  }

  const seenQuestionIds = Array.isArray(obj.seenQuestionIds)
    ? [
        ...new Set(
          obj.seenQuestionIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 64))
        ),
      ].slice(-80)
    : [];

  const passedQuestionIds = Array.isArray(obj.passedQuestionIds)
    ? [
        ...new Set(
          obj.passedQuestionIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 64))
        ),
      ].slice(-100)
    : [];

  const solvedDrillIds = Array.isArray(obj.solvedDrillIds)
    ? [
        ...new Set(
          obj.solvedDrillIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 120))
        ),
      ].slice(-100)
    : [];

  const taskMastery: Record<string, TaskMasteryEvidence> = {};
  if (obj.taskMastery && typeof obj.taskMastery === 'object' && !Array.isArray(obj.taskMastery)) {
    for (const [taskId, rawEv] of Object.entries(obj.taskMastery as Record<string, unknown>)) {
      if (!taskId.trim() || !rawEv || typeof rawEv !== 'object' || Array.isArray(rawEv)) {
        continue;
      }
      const rec = rawEv as Record<string, unknown>;
      const independence = VALID_INDEPENDENCE.has(rec.independence as TaskIndependenceLevel)
        ? (rec.independence as TaskIndependenceLevel)
        : 'manual';
      taskMastery[taskId.trim().slice(0, 48)] = {
        independence,
        attempts: clampInt(rec.attempts, 500),
        hintsUsed: clampInt(rec.hintsUsed, 50),
        completedAt: clampTs(rec.completedAt) ?? 0,
      };
    }
  }

  const bestSprintPct =
    typeof obj.bestSprintPct === 'number' && Number.isFinite(obj.bestSprintPct)
      ? Math.max(0, Math.min(100, Math.round(obj.bestSprintPct)))
      : null;

  const sprintsCompleted = clampInt(obj.sprintsCompleted, 10_000);

  return {
    totalAnswered,
    totalCorrect,
    missedQuestionIds,
    bySkill,
    bestSprintPct,
    sprintsCompleted,
    missedProgress,
    seenQuestionIds,
    passedQuestionIds,
    solvedDrillIds,
    taskMastery,
  };
}

/**
 * Extracts the learner's weakest or stale Mastery skills (effective mastery < 80% or overdue for review)
 * using recency weighting and forgetting decay so growth clears old mistakes and dormancy resurfaces review.
 */
export function getWeakMasterySkills(
  stats: MasteryStats,
  maxCount = 2,
  now = Date.now()
): Array<Exclude<DrillSkillFocus, 'auto'>> {
  const candidates: Array<{
    skill: Exclude<DrillSkillFocus, 'auto'>;
    effectivePct: number;
    isStale: boolean;
    missedCount: number;
  }> = [];

  for (const [key, entry] of Object.entries(stats.bySkill)) {
    if (!VALID_SKILL_FOCUS_KEYS.has(key as Exclude<DrillSkillFocus, 'auto'>)) continue;
    if (!entry || entry.answered <= 0) continue;
    const score = computeSkillMasteryScore(entry, now);
    const missedCount = entry.answered - entry.correct;
    if (score.effectivePct < 80 || score.isStaleReviewDue) {
      candidates.push({
        skill: key as Exclude<DrillSkillFocus, 'auto'>,
        effectivePct: score.effectivePct,
        isStale: score.isStaleReviewDue,
        missedCount,
      });
    }
  }

  return candidates
    .sort(
      (a, b) =>
        a.effectivePct - b.effectivePct ||
        Number(b.isStale) - Number(a.isStale) ||
        b.missedCount - a.missedCount
    )
    .slice(0, Math.max(1, maxCount))
    .map((c) => c.skill);
}

/**
 * Resolves a concrete skill key for an AI drill so passing a drill always credits the learner's skill profile.
 */
export function resolveDrillSkillFocus(
  drill: Pick<ActiveDrillContext, 'skillFocus' | 'lessonIds'>
): Exclude<DrillSkillFocus, 'auto'> {
  if (
    drill.skillFocus &&
    drill.skillFocus !== 'auto' &&
    VALID_SKILL_FOCUS_KEYS.has(drill.skillFocus)
  ) {
    return drill.skillFocus;
  }
  const lessonIds = drill.lessonIds ?? [];
  if (lessonIds.length >= 2) {
    return 'compound-nesting';
  }
  const primaryLesson = lessonIds[0];
  if (typeof primaryLesson === 'number') {
    const lessonSkillMap: Record<number, Exclude<DrillSkillFocus, 'auto'>> = {
      1: 'mutability-shadowing',
      2: 'numeric-overflow-casts',
      3: 'unicode-scalars',
      4: 'tuple-shape-unit',
      5: 'array-types-bounds',
      6: 'numeric-overflow-casts',
      7: 'operators-precedence-logic',
      8: 'operators-precedence-logic',
    };
    if (lessonSkillMap[primaryLesson]) {
      return lessonSkillMap[primaryLesson];
    }
  }
  return 'compound-nesting';
}

export function buildSolvedDrillId(
  drill: Pick<ActiveDrillContext, 'mode' | 'title'>
): string {
  return `${drill.mode}:${drill.title.trim().toLowerCase()}`.slice(0, 120);
}

/**
 * Idempotently credits a passed AI drill (`scratch-challenge` or `fix-bug`) to `masteryStats`:
 * - Adds the drill to `solvedDrillIds` (preventing double-credit if the learner re-clicks Check My Code).
 * - Credits the drill's skill in `bySkill` (`answered + 1`, `correct + 1`, `drillsPassed + 1`,
 *   pushes `1` onto `recentOutcomes`, updates `lastPracticedAt`).
 */
export function recordDrillPassOutcome(
  stats: MasteryStats,
  drill: Pick<ActiveDrillContext, 'mode' | 'title' | 'lessonIds' | 'skillFocus'>,
  now = Date.now()
): { stats: MasteryStats; newlyCredited: boolean; skill: Exclude<DrillSkillFocus, 'auto'> } {
  const drillId = buildSolvedDrillId(drill);
  const skill = resolveDrillSkillFocus(drill);
  const existingSolved = stats.solvedDrillIds ?? [];
  if (existingSolved.includes(drillId)) {
    return { stats, newlyCredited: false, skill };
  }

  const prevSkill = stats.bySkill[skill] ?? { answered: 0, correct: 0 };
  const prevRecent = prevSkill.recentOutcomes ?? [];
  const nextRecent = [...prevRecent, 1].slice(-RECENT_OUTCOMES_WINDOW);

  return {
    newlyCredited: true,
    skill,
    stats: {
      ...stats,
      solvedDrillIds: [...existingSolved, drillId].slice(-100),
      bySkill: {
        ...stats.bySkill,
        [skill]: {
          answered: prevSkill.answered + 1,
          correct: prevSkill.correct + 1,
          recentOutcomes: nextRecent,
          lastPracticedAt: now,
          drillsPassed: (prevSkill.drillsPassed ?? 0) + 1,
        },
      },
    },
  };
}

const INDEPENDENCE_RANK: Record<TaskIndependenceLevel, number> = {
  manual: 1,
  'hint-assisted': 2,
  independent: 3,
};

/**
 * Records how a guided lesson task was completed (`independent`, `hint-assisted`, or `manual`).
 * Never downgrades an already-earned `independent` pass if toggled or re-run later.
 */
export function recordTaskCompletionEvidence(
  stats: MasteryStats,
  taskId: string,
  evidence: TaskMasteryEvidence
): MasteryStats {
  const prevMap = stats.taskMastery ?? {};
  const existing = prevMap[taskId];
  const nextIndependence =
    existing && INDEPENDENCE_RANK[existing.independence] > INDEPENDENCE_RANK[evidence.independence]
      ? existing.independence
      : evidence.independence;

  return {
    ...stats,
    taskMastery: {
      ...prevMap,
      [taskId]: {
        independence: nextIndependence,
        attempts: Math.max(existing?.attempts ?? 0, evidence.attempts),
        hintsUsed:
          nextIndependence === 'independent'
            ? 0
            : Math.max(existing?.hintsUsed ?? 0, evidence.hintsUsed),
        completedAt: evidence.completedAt,
      },
    },
  };
}

/**
 * Pure immutable update to persistent MasteryStats when a learner answers a Predict question.
 * - Updates rolling `recentOutcomes` and `lastPracticedAt` for recency-weighted mastery + forgetting decay.
 * - Enforces 2-hit spaced clearance for missed questions: answering a previously missed item correctly
 *   once moves it to 1/2 recalls (with a 20-minute review window); answering correctly a 2nd time clears it.
 * - Persists `seenQuestionIds` (deduped) and `passedQuestionIds` (only items answered correctly, removed on miss).
 */
export function recordMasteryOutcome(
  stats: MasteryStats,
  question: Pick<PredictQuestion, 'id' | 'skillFocus'>,
  correct: boolean,
  now = Date.now()
): MasteryStats {
  const prevSkill = stats.bySkill[question.skillFocus] ?? { answered: 0, correct: 0 };
  const prevRecent = prevSkill.recentOutcomes ?? [];
  const nextRecent = [...prevRecent, correct ? 1 : 0].slice(-RECENT_OUTCOMES_WINDOW);

  const wasMissed = stats.missedQuestionIds.includes(question.id);
  const prevMissedProgress = { ...(stats.missedProgress ?? {}) };
  let nextMissed = stats.missedQuestionIds;

  if (!correct) {
    nextMissed = wasMissed
      ? stats.missedQuestionIds
      : [...stats.missedQuestionIds, question.id].slice(-40);
    prevMissedProgress[question.id] = {
      consecutiveCorrect: 0,
      nextReviewAt: now + 10 * 60 * 1000,
      lastMissedAt: now,
    };
  } else if (wasMissed) {
    const currentStreak = (prevMissedProgress[question.id]?.consecutiveCorrect ?? 0) + 1;
    if (currentStreak >= MISSED_CLEARANCE_TARGET) {
      nextMissed = stats.missedQuestionIds.filter((id) => id !== question.id);
      delete prevMissedProgress[question.id];
    } else {
      prevMissedProgress[question.id] = {
        consecutiveCorrect: currentStreak,
        nextReviewAt: now + MISSED_REVIEW_COOLDOWN_MS,
        lastMissedAt: prevMissedProgress[question.id]?.lastMissedAt ?? now,
      };
    }
  }

  // Prune any missedProgress entries for questions that rotated out of the 40-item missed cap
  const nextMissedSet = new Set(nextMissed);
  for (const key of Object.keys(prevMissedProgress)) {
    if (!nextMissedSet.has(key)) delete prevMissedProgress[key];
  }

  const prevSeen = stats.seenQuestionIds ?? [];
  const nextSeen = [...prevSeen.filter((id) => id !== question.id), question.id].slice(-80);

  const prevPassed = stats.passedQuestionIds ?? [];
  const nextPassed = correct
    ? [...prevPassed.filter((id) => id !== question.id), question.id].slice(-100)
    : prevPassed.filter((id) => id !== question.id);

  return {
    ...stats,
    totalAnswered: stats.totalAnswered + 1,
    totalCorrect: stats.totalCorrect + (correct ? 1 : 0),
    missedQuestionIds: nextMissed,
    missedProgress: prevMissedProgress,
    seenQuestionIds: nextSeen,
    passedQuestionIds: nextPassed,
    bySkill: {
      ...stats.bySkill,
      [question.skillFocus]: {
        answered: prevSkill.answered + 1,
        correct: prevSkill.correct + (correct ? 1 : 0),
        recentOutcomes: nextRecent,
        lastPracticedAt: now,
        ...(prevSkill.drillsPassed ? { drillsPassed: prevSkill.drillsPassed } : {}),
      },
    },
  };
}

/**
 * Pure immutable update to persistent MasteryStats when a Timed Mastery Sprint finishes.
 */
export function recordCompletedSprint(
  stats: MasteryStats,
  summary: SprintSummary
): MasteryStats {
  const bestSprintPct =
    stats.bestSprintPct === null
      ? summary.accuracyPct
      : Math.max(stats.bestSprintPct, summary.accuracyPct);
  return {
    ...stats,
    bestSprintPct,
    sprintsCompleted: stats.sprintsCompleted + 1,
  };
}
