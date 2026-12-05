import { SKILL_FOCUS_META } from '../../data/masteryBank.ts';
import type {
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  MasteryStats,
  MissedQuestionProgress,
  PredictQuestion,
} from '../../types/workbench.ts';
import { DIFFICULTY_TIER_KEYS, NON_AUTO_SKILL_KEYS } from './masteryModel.ts';
import { resolveQuestionMicroSkill } from './microSkillBackfill.ts';

export interface PredictFilterOptions {
  lessonIds?: number[];
  skillFocus?: DrillSkillFocus;
  microSkillId?: string;
  difficulty?: DrillDifficulty | 'all';
  missedOnly?: boolean;
  missedIds?: string[];
}

export interface AvailableSkillOption {
  key: Exclude<DrillSkillFocus, 'auto'>;
  count: number;
  lessonCount: number;
  relevant: boolean;
  lessons: readonly number[];
}

export interface AvailableTierOption {
  key: DrillDifficulty | 'all';
  count: number;
}

/**
 * Deterministic lightweight PRNG (Mulberry32) so sprint deck ordering is reproducible in unit tests.
 */
export function createSeededRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Filters Predict-rustc questions by lesson mix, skill focus, atomic micro-skill (KC k.m), difficulty, and optional missed-only queue.
 */
export function filterPredictQuestions(
  questions: readonly PredictQuestion[],
  options: PredictFilterOptions
): PredictQuestion[] {
  const {
    lessonIds = [],
    skillFocus = 'auto',
    microSkillId,
    difficulty = 'all',
    missedOnly = false,
    missedIds = [],
  } = options;

  const missedSet = new Set(missedIds);
  const lessonSet = new Set(lessonIds);

  return questions.filter((q) => {
    if (missedOnly && !missedSet.has(q.id)) return false;
    if (microSkillId && resolveQuestionMicroSkill(q).id !== microSkillId) return false;
    if (!microSkillId && skillFocus !== 'auto' && q.skillFocus !== skillFocus) return false;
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
    passedIds?: readonly string[];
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
    passedIds = [],
    weakSkills = [],
    shuffleSeed = 0,
    now = Date.now(),
  } = options;

  if (questions.length <= 1) return [...questions];

  const lessonSet = new Set(lessonIds);
  const missedSet = new Set(missedIds);
  const seenSet = new Set(seenIds);
  const passedSet = new Set(passedIds);
  const weakSkillSet = new Set(weakSkills);

  const baseOrder =
    shuffleSeed > 0 ? shuffleWithRng(questions, createSeededRng(shuffleSeed)) : [...questions];
  const orderRank = new Map<string, number>();
  baseOrder.forEach((q, idx) => orderRank.set(q.id, idx));

  // # EVOLVE-BLOCK-START: predict-question-ranker
  // Track which atomic micro-skills (KC k.1..k.3) already have a passed Predict question
  // so Stage B Predict selection maximizes distinct KC breadth (2 distinct KCs in 2 questions).
  const questionKcId = new Map<string, string>();
  const passedKcIds = new Set<string>();
  for (const q of questions) {
    const kcId = resolveQuestionMicroSkill(q).id;
    questionKcId.set(q.id, kcId);
    if (passedSet.has(q.id)) {
      passedKcIds.add(kcId);
    }
  }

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
      if (!prog || prog.nextReviewAt <= now) return 8;
      return 7;
    }
    const kcId = questionKcId.get(q.id) ?? '';
    const isUnpassedQuestion = !passedSet.has(q.id);
    const isUnprovenKc = isUnpassedQuestion && !passedKcIds.has(kcId);
    const isUnseen = !seenSet.has(q.id);
    const isWeakSkill = weakSkillSet.has(q.skillFocus);

    if (isUnprovenKc && isUnseen) return isWeakSkill ? 6 : 5;
    if (isUnprovenKc) return 4;
    if (isUnpassedQuestion && isUnseen) return isWeakSkill ? 3 : 2;
    if (isUnpassedQuestion) return 1;
    return isUnseen ? 0 : -1;
  };

  // Greedy two-pass diversity sort: primary sort by reviewPriority (unproven KC first) + specificity,
  // then ensure consecutive top items diversify across distinct atomic KCs across the lesson pool.
  const preliminary = [...questions].sort((a, b) => {
    const aFreshAi = a.source === 'ai' && !seenSet.has(a.id) ? 1 : 0;
    const bFreshAi = b.source === 'ai' && !seenSet.has(b.id) ? 1 : 0;
    if (aFreshAi !== bFreshAi) return bFreshAi - aFreshAi;

    if (shuffleSeed > 0) {
      return (orderRank.get(a.id) ?? 0) - (orderRank.get(b.id) ?? 0);
    }

    const prioDiff = reviewPriority(b) - reviewPriority(a);
    if (prioDiff !== 0) return prioDiff;

    const specDiff = specificityScore(b) - specificityScore(a);
    if (specDiff !== 0) return specDiff;

    return (orderRank.get(a.id) ?? 0) - (orderRank.get(b.id) ?? 0);
  });

  if (shuffleSeed > 0) return preliminary;

  const diversified: PredictQuestion[] = [];
  const remaining = [...preliminary];
  const coveredKcsInDeck = new Set<string>(passedKcIds);

  while (remaining.length > 0) {
    const top = remaining[0];
    const topPrio = reviewPriority(top);
    // Look for the highest-priority, highest-specificity item that introduces a new atomic KC
    const diverseIdx = remaining.findIndex((cand) => {
      if (topPrio >= 1 ? reviewPriority(cand) < 1 : reviewPriority(cand) !== topPrio) {
        return false;
      }
      const kcId = questionKcId.get(cand.id) ?? '';
      return !coveredKcsInDeck.has(kcId);
    });
    const chosenIdx = diverseIdx !== -1 ? diverseIdx : 0;
    const [chosen] = remaining.splice(chosenIdx, 1);
    coveredKcsInDeck.add(questionKcId.get(chosen.id) ?? '');
    diversified.push(chosen);
  }

  return diversified;
  // # EVOLVE-BLOCK-END: predict-question-ranker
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
    return safeCurrent;
  }
  return (safeCurrent + 1) % filteredIds.length;
}
