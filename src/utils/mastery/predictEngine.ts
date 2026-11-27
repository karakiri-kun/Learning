import { SKILL_FOCUS_META } from '../../data/masteryBank.ts';
import type {
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  MasteryStats,
  MissedQuestionProgress,
  PredictOutcomeCategory,
  PredictQuestion,
  RustExecuteResult,
} from '../../types/workbench.ts';
import { DIFFICULTY_TIER_KEYS, NON_AUTO_SKILL_KEYS } from './masteryScoring.ts';

export interface PredictFilterOptions {
  lessonIds?: number[];
  skillFocus?: DrillSkillFocus;
  difficulty?: DrillDifficulty | 'all';
  missedOnly?: boolean;
  missedIds?: string[];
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
