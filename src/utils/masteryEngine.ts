import { SKILL_FOCUS_META } from '../data/masteryBank.ts';
import type {
  ActiveDrillContext,
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  MasteryStats,
  MissedQuestionProgress,
  PredictOutcomeCategory,
  PredictQuestion,
  RustExecuteResult,
  SkillMasteryEntry,
  SprintRoundResult,
  SprintSummary,
  TaskIndependenceLevel,
  TaskMasteryEvidence,
} from '../types/workbench.ts';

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
const RECENT_OUTCOMES_WINDOW = 10;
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

export interface PredictFilterOptions {
  lessonIds?: number[];
  skillFocus?: DrillSkillFocus;
  difficulty?: DrillDifficulty | 'all';
  missedOnly?: boolean;
  missedIds?: string[];
}

/**
 * Filters Predict-rustc questions by lesson mix, skill focus, difficulty, and optional missed-only queue.
 */
export function filterPredictQuestions(
  questions: readonly PredictQuestion[],
  options: PredictFilterOptions
): PredictQuestion[] {
  const {
    lessonIds = [],
    skillFocus = 'auto',
    difficulty = 'all',
    missedOnly = false,
    missedIds = [],
  } = options;

  const missedSet = new Set(missedIds);
  const lessonSet = new Set(lessonIds);

  return questions.filter((q) => {
    if (missedOnly && !missedSet.has(q.id)) return false;
    if (skillFocus !== 'auto' && q.skillFocus !== skillFocus) return false;
    if (difficulty !== 'all' && q.difficulty !== difficulty) return false;
    if (lessonSet.size > 0 && !q.lessons.some((id) => lessonSet.has(id))) {
      return false;
    }
    return true;
  });
}

/**
 * Returns whether a skill focus applies to the currently selected lessonIds.
 * Uses SKILL_FOCUS_META.lessons plus optional live question bank presence so dynamically
 * generated AI questions for a lesson are always discoverable.
 */
export function isSkillRelevantToLessons(
  skill: DrillSkillFocus,
  lessonIds: readonly number[],
  questions?: readonly PredictQuestion[]
): boolean {
  if (skill === 'auto' || lessonIds.length === 0) return true;
  const lessonSet = new Set(lessonIds);
  const metaLessons = SKILL_FOCUS_META[skill]?.lessons ?? [];
  if (metaLessons.some((id) => lessonSet.has(id))) return true;
  if (questions) {
    return questions.some(
      (q) => q.skillFocus === skill && q.lessons.some((id) => lessonSet.has(id))
    );
  }
  return false;
}

export interface AvailableSkillOption {
  key: Exclude<DrillSkillFocus, 'auto'>;
  count: number;
  lessonCount: number;
  relevant: boolean;
  lessons: readonly number[];
}

/**
 * Computes the skills relevant to a lesson scope along with exact live question counts
 * under the active difficulty/missed filter.
 */
export function getAvailableSkillsForScope(
  questions: readonly PredictQuestion[],
  options: Omit<PredictFilterOptions, 'skillFocus'>
): AvailableSkillOption[] {
  const lessonIds = options.lessonIds ?? [];
  const baseByLesson = filterPredictQuestions(questions, { lessonIds });
  const baseByAllExceptSkill = filterPredictQuestions(questions, {
    ...options,
    skillFocus: 'auto',
  });

  const lessonCounts = new Map<string, number>();
  for (const q of baseByLesson) {
    lessonCounts.set(q.skillFocus, (lessonCounts.get(q.skillFocus) ?? 0) + 1);
  }

  const activeCounts = new Map<string, number>();
  for (const q of baseByAllExceptSkill) {
    activeCounts.set(q.skillFocus, (activeCounts.get(q.skillFocus) ?? 0) + 1);
  }

  return NON_AUTO_SKILL_KEYS.map((key) => {
    const lessonCount = lessonCounts.get(key) ?? 0;
    const count = activeCounts.get(key) ?? 0;
    const relevant =
      lessonIds.length === 0 ||
      lessonCount > 0 ||
      isSkillRelevantToLessons(key, lessonIds);
    return {
      key,
      count,
      lessonCount,
      relevant,
      lessons: SKILL_FOCUS_META[key].lessons,
    };
  }).sort((a, b) => {
    if (a.relevant !== b.relevant) return a.relevant ? -1 : 1;
    if (b.count !== a.count) return b.count - a.count;
    if (b.lessonCount !== a.lessonCount) return b.lessonCount - a.lessonCount;
    return NON_AUTO_SKILL_KEYS.indexOf(a.key) - NON_AUTO_SKILL_KEYS.indexOf(b.key);
  });
}

export interface AvailableTierOption {
  key: DrillDifficulty | 'all';
  count: number;
}

/**
 * Computes exact live question counts for 'all' and each difficulty tier under the active scope.
 */
export function getAvailableTiersForScope(
  questions: readonly PredictQuestion[],
  options: Omit<PredictFilterOptions, 'difficulty'>
): AvailableTierOption[] {
  const pool = filterPredictQuestions(questions, {
    ...options,
    difficulty: 'all',
  });
  const counts: Record<DrillDifficulty, number> = {
    standard: 0,
    'edge-case': 0,
    'spec-deep-dive': 0,
  };
  for (const q of pool) {
    counts[q.difficulty] += 1;
  }
  return [
    { key: 'all', count: pool.length },
    ...DIFFICULTY_TIER_KEYS.map((key) => ({ key, count: counts[key] })),
  ];
}

/**
 * Automatically reconciles Predict-rustc filters when changing lesson scope so users never
 * hit silent dead-ends caused by an incompatible previous skill or tier selection.
 */
export function reconcilePredictFilterState(
  questions: readonly PredictQuestion[],
  next: {
    lessonIds: number[];
    skillFocus: DrillSkillFocus;
    difficulty: DrillDifficulty | 'all';
    missedOnly: boolean;
    missedIds: string[];
  }
): {
  lessonIds: number[];
  skillFocus: DrillSkillFocus;
  difficulty: DrillDifficulty | 'all';
  missedOnly: boolean;
  adjustmentNote: string | null;
} {
  const exactMatches = filterPredictQuestions(questions, next);
  if (exactMatches.length > 0) {
    return {
      lessonIds: next.lessonIds,
      skillFocus: next.skillFocus,
      difficulty: next.difficulty,
      missedOnly: next.missedOnly,
      adjustmentNote: null,
    };
  }

  let skillFocus = next.skillFocus;
  let difficulty = next.difficulty;
  const adjustedParts: string[] = [];

  if (skillFocus !== 'auto') {
    const withoutSkill = filterPredictQuestions(questions, {
      ...next,
      skillFocus: 'auto',
    });
    if (withoutSkill.length > 0) {
      skillFocus = 'auto';
      adjustedParts.push('Skill -> All Skills');
      return {
        lessonIds: next.lessonIds,
        skillFocus,
        difficulty,
        missedOnly: next.missedOnly,
        adjustmentNote: `Auto-adjusted (${adjustedParts.join(', ')}) for this lesson scope.`,
      };
    }
  }

  if (difficulty !== 'all') {
    const withoutDiff = filterPredictQuestions(questions, {
      ...next,
      skillFocus,
      difficulty: 'all',
    });
    if (withoutDiff.length > 0) {
      difficulty = 'all';
      adjustedParts.push('Tier -> All Tiers');
      return {
        lessonIds: next.lessonIds,
        skillFocus,
        difficulty,
        missedOnly: next.missedOnly,
        adjustmentNote: `Auto-adjusted (${adjustedParts.join(', ')}) for this lesson scope.`,
      };
    }
  }

  if (skillFocus !== 'auto' || difficulty !== 'all') {
    const relaxedBoth = filterPredictQuestions(questions, {
      ...next,
      skillFocus: 'auto',
      difficulty: 'all',
    });
    if (relaxedBoth.length > 0) {
      if (skillFocus !== 'auto') adjustedParts.push('Skill -> All Skills');
      if (difficulty !== 'all') adjustedParts.push('Tier -> All Tiers');
      return {
        lessonIds: next.lessonIds,
        skillFocus: 'auto',
        difficulty: 'all',
        missedOnly: next.missedOnly,
        adjustmentNote: `Auto-adjusted (${adjustedParts.join(', ')}) for this lesson scope.`,
      };
    }
  }

  return {
    lessonIds: next.lessonIds,
    skillFocus: next.skillFocus,
    difficulty: next.difficulty,
    missedOnly: next.missedOnly,
    adjustmentNote: null,
  };
}

/**
 * Keeps AI Drill Lab's skillFocus aligned with its selected lessonIds.
 * If the user switches to lessons that don't include the currently selected skill, resets to 'auto'.
 */
export function reconcileDrillConfigForLessons(
  config: DrillConfig,
  nextLessonIds: number[]
): DrillConfig {
  const safeLessonIds = [...new Set(nextLessonIds)].sort((a, b) => a - b);
  if (
    config.skillFocus !== 'auto' &&
    !isSkillRelevantToLessons(config.skillFocus, safeLessonIds)
  ) {
    return {
      ...config,
      lessonIds: safeLessonIds,
      skillFocus: 'auto',
    };
  }
  return {
    ...config,
    lessonIds: safeLessonIds,
  };
}

/**
 * Dynamically ranks filtered Predict-rustc questions so switching lessons immediately serves
 * the most specific, lesson-focused, due-missed or unseen weak-skill question.
 */
export function rankPredictQuestions(
  questions: readonly PredictQuestion[],
  options: {
    lessonIds?: readonly number[];
    activeLessonId?: number;
    missedIds?: readonly string[];
    missedProgress?: Record<string, MissedQuestionProgress>;
    seenIds?: readonly string[];
    weakSkills?: readonly Exclude<DrillSkillFocus, 'auto'>[];
    shuffleSeed?: number;
    now?: number;
  } = {}
): PredictQuestion[] {
  const {
    lessonIds = [],
    activeLessonId,
    missedIds = [],
    missedProgress = {},
    seenIds = [],
    weakSkills = [],
    shuffleSeed = 0,
    now = Date.now(),
  } = options;

  if (questions.length <= 1) return [...questions];

  const lessonSet = new Set(lessonIds);
  const missedSet = new Set(missedIds);
  const seenSet = new Set(seenIds);
  const weakSkillSet = new Set(weakSkills);

  const baseOrder =
    shuffleSeed > 0 ? shuffleWithRng(questions, createSeededRng(shuffleSeed)) : [...questions];
  const orderRank = new Map<string, number>();
  baseOrder.forEach((q, idx) => orderRank.set(q.id, idx));

  const specificityScore = (q: PredictQuestion): number => {
    if (lessonSet.size > 0) {
      const overlap = q.lessons.filter((id) => lessonSet.has(id)).length;
      if (overlap === 0) return 0;
      const allInsideScope = q.lessons.every((id) => lessonSet.has(id));
      if (lessonSet.size === 1 && q.lessons.length === 1 && overlap === 1) {
        return 100;
      }
      if (allInsideScope) {
        return 80 + overlap * 4 - q.lessons.length;
      }
      return 50 + overlap * 6 - q.lessons.length * 4;
    }

    if (shuffleSeed === 0 && activeLessonId !== undefined) {
      if (q.lessons.length === 1 && q.lessons[0] === activeLessonId) return 40;
      if (q.lessons.includes(activeLessonId)) return 25;
    }
    return 10;
  };

  const reviewPriority = (q: PredictQuestion): number => {
    if (missedSet.has(q.id)) {
      const prog = missedProgress[q.id];
      // Due spaced-repetition misses rise to top; recently recalled (1/2) items sit slightly below due misses
      if (!prog || prog.nextReviewAt <= now) return 4;
      return 3;
    }
    if (!seenSet.has(q.id)) {
      return weakSkillSet.has(q.skillFocus) ? 2 : 1;
    }
    return 0;
  };

  return [...questions].sort((a, b) => {
    const aFreshAi = a.source === 'ai' && !seenSet.has(a.id) ? 1 : 0;
    const bFreshAi = b.source === 'ai' && !seenSet.has(b.id) ? 1 : 0;
    if (aFreshAi !== bFreshAi) return bFreshAi - aFreshAi;

    if (shuffleSeed > 0) {
      return (orderRank.get(a.id) ?? 0) - (orderRank.get(b.id) ?? 0);
    }

    const specDiff = specificityScore(b) - specificityScore(a);
    if (specDiff !== 0) return specDiff;

    const prioDiff = reviewPriority(b) - reviewPriority(a);
    if (prioDiff !== 0) return prioDiff;

    return (orderRank.get(a.id) ?? 0) - (orderRank.get(b.id) ?? 0);
  });
}

/**
 * Deterministic lightweight PRNG (Mulberry32) so sprint deck ordering is reproducible in unit tests.
 */
function createSeededRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const VALID_SKILL_FOCUS_KEYS = new Set<Exclude<DrillSkillFocus, 'auto'>>(NON_AUTO_SKILL_KEYS);
const VALID_INDEPENDENCE = new Set<TaskIndependenceLevel>([
  'independent',
  'hint-assisted',
  'manual',
]);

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
 * Persists a seen Predict question ID so page reloads don't repeat already-seen questions.
 */
export function recordSeenPredictQuestion(
  stats: MasteryStats,
  questionId: string
): MasteryStats {
  const clean = questionId.trim();
  if (!clean) return stats;
  const existing = stats.seenQuestionIds ?? [];
  if (existing[existing.length - 1] === clean) return stats;
  const nextSeen = [...existing.filter((id) => id !== clean), clean].slice(-80);
  return {
    ...stats,
    seenQuestionIds: nextSeen,
  };
}

/**
 * Builds a balanced Timed Mastery Sprint deck:
 * - Prioritizes previously missed questions matching the active filter so weak properties get re-drilled.
 * - Backfills in concentric specificity tiers (relaxing difficulty first, then skillFocus within the
 *   selected lessons, and finally the full Ch. 8 & 10 bank) so narrow filters never truncate a sprint deck.
 */
export function buildSprintDeck(
  questions: readonly PredictQuestion[],
  options: PredictFilterOptions & { count: number; seed?: number }
): PredictQuestion[] {
  const { count, missedIds = [], seed = Date.now(), ...filterOpts } = options;
  const targetCount = Math.max(1, Math.min(questions.length, Math.floor(count)));
  const rng = createSeededRng(seed);
  const missedSet = new Set(missedIds);

  const deck: PredictQuestion[] = [];
  const pickedIds = new Set<string>();
  const pushPool = (pool: readonly PredictQuestion[]) => {
    if (deck.length >= targetCount) return;
    const missedInPool = shuffleWithRng(
      pool.filter((q) => missedSet.has(q.id)),
      rng
    );
    const freshInPool = shuffleWithRng(
      pool.filter((q) => !missedSet.has(q.id)),
      rng
    );
    for (const q of [...missedInPool, ...freshInPool]) {
      if (deck.length >= targetCount) break;
      if (!pickedIds.has(q.id)) {
        pickedIds.add(q.id);
        deck.push(q);
      }
    }
  };

  pushPool(filterPredictQuestions(questions, { ...filterOpts, missedIds }));

  if (!filterOpts.missedOnly) {
    if (deck.length < targetCount && filterOpts.difficulty && filterOpts.difficulty !== 'all') {
      pushPool(
        filterPredictQuestions(questions, {
          ...filterOpts,
          difficulty: 'all',
          missedIds,
        })
      );
    }

    if (deck.length < targetCount && filterOpts.skillFocus && filterOpts.skillFocus !== 'auto') {
      pushPool(
        filterPredictQuestions(questions, {
          lessonIds: filterOpts.lessonIds,
          skillFocus: 'auto',
          difficulty: 'all',
          missedIds,
        })
      );
    }

    if (deck.length < targetCount) {
      pushPool(questions);
    }
  }

  return deck;
}

/**
 * Evaluates a learner's locked prediction against the question's ground-truth choice.
 */
export function evaluatePredictionAnswer(
  question: PredictQuestion,
  selectedChoiceId: string
): {
  correct: boolean;
  correctChoiceId: string;
  correctLabel: string;
  propertyTakeaway: string;
} {
  const correctChoice = question.choices.find((c) => c.id === question.correctChoiceId);
  return {
    correct: selectedChoiceId === question.correctChoiceId,
    correctChoiceId: question.correctChoiceId,
    correctLabel: correctChoice?.label ?? '',
    propertyTakeaway: question.propertyTakeaway,
  };
}

/**
 * Classifies a real `rustc` execution result into our 3 empirical outcomes:
 * `compiles`, `compile-error`, or `runtime-panic`.
 */
export function classifyRustcOutcome(
  execResult: Pick<RustExecuteResult, 'success' | 'stderr'>
): PredictOutcomeCategory {
  if (execResult.success) return 'compiles';
  const stderr = execResult.stderr || '';
  if (/\bpanicked at\b|thread 'main' panicked/i.test(stderr)) {
    return 'runtime-panic';
  }
  return 'compile-error';
}

/**
 * Verifies empirically whether a real `rustc` run matches a PredictQuestion's expected outcome.
 */
export function verifyPredictionAgainstRustc(
  expectedOutcome: PredictOutcomeCategory,
  execResult: Pick<RustExecuteResult, 'success' | 'stderr' | 'stdout'>
): {
  actualOutcome: PredictOutcomeCategory;
  matchesExpected: boolean;
  summary: string;
} {
  const actualOutcome = classifyRustcOutcome(execResult);
  const matchesExpected = actualOutcome === expectedOutcome;
  if (actualOutcome === 'compiles') {
    const trimmed = execResult.stdout.trim();
    return {
      actualOutcome,
      matchesExpected,
      summary: trimmed
        ? `rustc compiled and printed: ${trimmed.replace(/\s+/g, ' ')}`
        : 'rustc compiled and ran cleanly with no stdout.',
    };
  }
  if (actualOutcome === 'runtime-panic') {
    return {
      actualOutcome,
      matchesExpected,
      summary: 'rustc compiled the code, then the binary panicked at runtime (as predicted).',
    };
  }
  return {
    actualOutcome,
    matchesExpected,
    summary: 'rustc rejected the snippet at compile time before execution.',
  };
}

/**
 * Empirically reconciles an AI-generated PredictQuestion against a real `rustc` execution result.
 */
export function reconcilePredictionWithRustc(
  question: PredictQuestion,
  execResult: Pick<RustExecuteResult, 'success' | 'stderr' | 'stdout'>
): {
  question: PredictQuestion;
  verified: boolean;
  actualOutcome: PredictOutcomeCategory;
  actualSummary: string;
} {
  const { actualOutcome, summary: actualSummary } = verifyPredictionAgainstRustc(
    question.expectedOutcome,
    execResult
  );
  const matchingCategoryChoices = question.choices.filter((c) => c.category === actualOutcome);

  if (matchingCategoryChoices.length === 0) {
    return {
      question: {
        ...question,
        expectedOutcome: actualOutcome,
        compilerVerified: false,
      },
      verified: false,
      actualOutcome,
      actualSummary,
    };
  }

  const trimmedStdout = execResult.stdout.trim();
  const primaryErrorMatch = (execResult.stderr || '').match(/\b(E\d{4})\b/);
  const primaryErrorCode = primaryErrorMatch ? primaryErrorMatch[1] : null;

  const scoreChoice = (choiceId: string, label: string): number => {
    let score = choiceId === question.correctChoiceId ? 2 : 0;
    if (actualOutcome === 'compiles' && trimmedStdout) {
      const normalizedLabel = label.replace(/\s+/g, ' ').toLowerCase();
      const normalizedOut = trimmedStdout.replace(/\s+/g, ' ').toLowerCase();
      if (normalizedLabel.includes(normalizedOut)) {
        score += 5;
      }
    } else if (actualOutcome === 'compile-error' && primaryErrorCode) {
      if (label.toUpperCase().includes(primaryErrorCode)) {
        score += 4;
      }
    }
    return score;
  };

  const ranked = [...matchingCategoryChoices].sort(
    (a, b) => scoreChoice(b.id, b.label) - scoreChoice(a.id, a.label)
  );
  const bestChoice = ranked[0];

  const hasMultipleCompiles =
    actualOutcome === 'compiles' && matchingCategoryChoices.length > 1 && trimmedStdout.length > 0;
  const bestMatchesStdout =
    !hasMultipleCompiles ||
    bestChoice.label
      .replace(/\s+/g, ' ')
      .toLowerCase()
      .includes(trimmedStdout.replace(/\s+/g, ' ').toLowerCase()) ||
    bestChoice.id === question.correctChoiceId;

  const verified = Boolean(bestChoice) && bestMatchesStdout;

  return {
    question: {
      ...question,
      expectedOutcome: actualOutcome,
      correctChoiceId: bestChoice.id,
      compilerVerified: verified,
    },
    verified,
    actualOutcome,
    actualSummary,
  };
}

/**
 * Computes the post-sprint Mastery Scorecard from completed rounds.
 */
export function computeSprintSummary(
  rounds: readonly SprintRoundResult[],
  totalElapsedSec: number
): SprintSummary {
  const totalCount = rounds.length;
  const correctCount = rounds.filter((r) => r.correct).length;
  const accuracyPct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const safeElapsed = Math.max(0, Math.round(totalElapsedSec));
  const avgSecondsPerRound =
    totalCount > 0 ? Math.max(1, Math.round(safeElapsed / totalCount)) : 0;

  const gradeLabel: SprintSummary['gradeLabel'] =
    accuracyPct >= 85
      ? 'Spec Fluent'
      : accuracyPct >= 60
        ? 'Solid Foundation'
        : 'Needs Review';

  const missedRounds = rounds.filter((r) => !r.correct);
  // Only attempted wrong answers enter missedQuestionIds (unread timeouts stay visible on the scorecard without corrupting the missed queue)
  const attemptedMissedIds = [
    ...new Set(missedRounds.filter((r) => !r.timedOut).map((r) => r.questionId)),
  ];
  const missedProperties = missedRounds.map((r) => ({
    questionId: r.questionId,
    title: r.title,
    skillFocus: r.skillFocus,
    specRefs: r.specRefs,
    propertyTakeaway: r.propertyTakeaway,
    ...(r.timedOut ? { timedOut: true } : {}),
  }));

  return {
    correctCount,
    totalCount,
    accuracyPct,
    totalElapsedSec: safeElapsed,
    avgSecondsPerRound,
    gradeLabel,
    missedQuestionIds: attemptedMissedIds,
    missedProperties,
  };
}

/**
 * Pure helper for finalizing a Timed Mastery Sprint cleanly:
 * - If the learner had already selected a choice on the active question when time expired,
 *   grades that active question fairly and includes it in `recordableRounds`.
 * - Keeps all remaining unanswered/unread questions in `allRounds` (`timedOut: true`) for
 *   honest exam scoring, while excluding unread/timed-out questions from `recordableRounds`
 *   so `seenQuestionIds`, `missedQuestionIds`, and `bySkill` are never polluted.
 */
export function finalizeSprintRounds(params: {
  completedRounds: readonly SprintRoundResult[];
  remainingQuestions: readonly PredictQuestion[];
  activeSelectedChoiceId?: string | null;
  activeRoundElapsedSec?: number;
  totalElapsedSec: number;
}): {
  allRounds: SprintRoundResult[];
  recordableRounds: SprintRoundResult[];
  summary: SprintSummary;
} {
  const {
    completedRounds,
    remainingQuestions,
    activeSelectedChoiceId = null,
    activeRoundElapsedSec = 1,
    totalElapsedSec,
  } = params;

  const recordableRounds: SprintRoundResult[] = [...completedRounds];
  let unreadQuestions = remainingQuestions;

  // Rescue an already-selected active choice if the countdown hit 0 before clicking Submit
  if (activeSelectedChoiceId && remainingQuestions.length > 0) {
    const activeQ = remainingQuestions[0];
    recordableRounds.push({
      questionId: activeQ.id,
      title: activeQ.title,
      skillFocus: activeQ.skillFocus,
      specRefs: activeQ.specRefs,
      selectedChoiceId: activeSelectedChoiceId,
      correctChoiceId: activeQ.correctChoiceId,
      correct: activeSelectedChoiceId === activeQ.correctChoiceId,
      timedOut: false,
      elapsedSec: Math.max(1, Math.round(activeRoundElapsedSec)),
      propertyTakeaway: activeQ.propertyTakeaway,
    });
    unreadQuestions = remainingQuestions.slice(1);
  }

  const timedOutRounds: SprintRoundResult[] = unreadQuestions.map((q) => ({
    questionId: q.id,
    title: q.title,
    skillFocus: q.skillFocus,
    specRefs: q.specRefs,
    selectedChoiceId: null,
    correctChoiceId: q.correctChoiceId,
    correct: false,
    timedOut: true,
    elapsedSec: 0,
    propertyTakeaway: q.propertyTakeaway,
  }));

  const allRounds = [...recordableRounds, ...timedOutRounds];
  const summary = computeSprintSummary(allRounds, totalElapsedSec);
  return { allRounds, recordableRounds, summary };
}

/**
 * Computes the next Predict deck index when advancing from a pinned/locked question.
 * Because locking an answer immediately updates `seenQuestionIds` and `missedQuestionIds`,
 * the ranked deck may already have moved the locked question to the back or removed it
 * (e.g., cleared at 2/2 in `missedOnly`). This prevents silently skipping the next unseen item.
 */
export function resolveNextPredictIndex(params: {
  filteredIds: readonly string[];
  currentIndex: number;
  lockedQuestionId: string | null;
}): number {
  const { filteredIds, currentIndex, lockedQuestionId } = params;
  if (filteredIds.length === 0) return 0;
  const safeCurrent = ((currentIndex % filteredIds.length) + filteredIds.length) % filteredIds.length;
  if (lockedQuestionId && filteredIds[safeCurrent] !== lockedQuestionId) {
    // Re-ranking or clearance already shifted a fresh question into safeCurrent
    return safeCurrent;
  }
  return (safeCurrent + 1) % filteredIds.length;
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

/**
 * Formats remaining or elapsed seconds as MM:SS for crisp tabular countdown timers.
 */
export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
