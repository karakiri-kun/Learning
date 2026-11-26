import { SKILL_FOCUS_META } from '../data/masteryBank.ts';
import type {
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  MasteryStats,
  PredictOutcomeCategory,
  PredictQuestion,
  RustExecuteResult,
  SprintRoundResult,
  SprintSummary,
} from '../types/workbench.ts';

export const DEFAULT_MASTERY_STATS: MasteryStats = {
  totalAnswered: 0,
  totalCorrect: 0,
  missedQuestionIds: [],
  bySkill: {},
  bestSprintPct: null,
  sprintsCompleted: 0,
};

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

  // 1. If skillFocus is incompatible with the new lesson scope, relax skillFocus first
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

  // 2. If difficulty is too narrow for the new lesson scope, relax difficulty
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

  // 3. Relax both skillFocus and difficulty together if that recovers matches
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
 * the most specific, lesson-focused, unseen/missed question rather than repeating the same index-0 item.
 */
export function rankPredictQuestions(
  questions: readonly PredictQuestion[],
  options: {
    lessonIds?: readonly number[];
    activeLessonId?: number;
    missedIds?: readonly string[];
    seenIds?: readonly string[];
    shuffleSeed?: number;
  } = {}
): PredictQuestion[] {
  const {
    lessonIds = [],
    activeLessonId,
    missedIds = [],
    seenIds = [],
    shuffleSeed = 0,
  } = options;

  if (questions.length <= 1) return [...questions];

  const lessonSet = new Set(lessonIds);
  const missedSet = new Set(missedIds);
  const seenSet = new Set(seenIds);

  // Assign deterministic tie-break order (either bank order or seeded shuffle)
  const baseOrder =
    shuffleSeed > 0 ? shuffleWithRng(questions, createSeededRng(shuffleSeed)) : [...questions];
  const orderRank = new Map<string, number>();
  baseOrder.forEach((q, idx) => orderRank.set(q.id, idx));

  const specificityScore = (q: PredictQuestion): number => {
    if (lessonSet.size > 0) {
      const overlap = q.lessons.filter((id) => lessonSet.has(id)).length;
      if (overlap === 0) return 0;
      const allInsideScope = q.lessons.every((id) => lessonSet.has(id));
      // Pure single-lesson match for a single selected lesson scores highest (100),
      // followed by questions fully contained inside the selected mix (80 - extra breadth),
      // then narrower multi-lesson questions touching the scope.
      if (lessonSet.size === 1 && q.lessons.length === 1 && overlap === 1) {
        return 100;
      }
      if (allInsideScope) {
        return 80 + overlap * 4 - q.lessons.length;
      }
      return 50 + overlap * 6 - q.lessons.length * 4;
    }

    // On "All 8" scope, give a gentle lift to questions touching the active workbench lesson
    // when not explicitly shuffled, so opening Mastery feels relevant to what you're studying.
    if (shuffleSeed === 0 && activeLessonId !== undefined) {
      if (q.lessons.length === 1 && q.lessons[0] === activeLessonId) return 40;
      if (q.lessons.includes(activeLessonId)) return 25;
    }
    return 10;
  };

  return [...questions].sort((a, b) => {
    // 1. Fresh AI-generated questions stay pinned at top until seen in this session
    const aFreshAi = a.source === 'ai' && !seenSet.has(a.id) ? 1 : 0;
    const bFreshAi = b.source === 'ai' && !seenSet.has(b.id) ? 1 : 0;
    if (aFreshAi !== bFreshAi) return bFreshAi - aFreshAi;

    // 2. When explicitly shuffled, keep exact single-lesson specificity grouped while randomizing within
    if (shuffleSeed > 0) {
      return (orderRank.get(a.id) ?? 0) - (orderRank.get(b.id) ?? 0);
    }

    // 3. Lesson specificity: switching from L1 -> L2 -> L3 -> L6 immediately surfaces a pure lesson-specific problem
    const specDiff = specificityScore(b) - specificityScore(a);
    if (specDiff !== 0) return specDiff;

    // 4. Missed questions first, then unseen questions, then already-answered questions
    const aPriority = missedSet.has(a.id) ? 2 : !seenSet.has(a.id) ? 1 : 0;
    const bPriority = missedSet.has(b.id) ? 2 : !seenSet.has(b.id) ? 1 : 0;
    if (aPriority !== bPriority) return bPriority - aPriority;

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

/**
 * Validates, clamps, and sanitizes an untrusted MasteryStats object from localStorage or an imported backup.
 * Guarantees `totalCorrect <= totalAnswered`, `skill.correct <= skill.answered`, and bounded arrays.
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

  const bySkill: Record<string, { answered: number; correct: number }> = {};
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
        bySkill[key] = { answered, correct };
      }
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
  };
}

/**
 * Extracts the learner's lowest-accuracy Mastery skills (where accuracy < 80%)
 * to power adaptive AI drill generation and smart model routing when skillFocus is 'auto'.
 */
export function getWeakMasterySkills(
  stats: MasteryStats,
  maxCount = 2
): Array<Exclude<DrillSkillFocus, 'auto'>> {
  const candidates: Array<{
    skill: Exclude<DrillSkillFocus, 'auto'>;
    accuracy: number;
    missedCount: number;
  }> = [];

  for (const [key, entry] of Object.entries(stats.bySkill)) {
    if (!VALID_SKILL_FOCUS_KEYS.has(key as Exclude<DrillSkillFocus, 'auto'>)) continue;
    if (!entry || entry.answered <= 0) continue;
    const accuracy = entry.correct / entry.answered;
    const missedCount = entry.answered - entry.correct;
    if (missedCount > 0 && accuracy < 0.8) {
      candidates.push({
        skill: key as Exclude<DrillSkillFocus, 'auto'>,
        accuracy,
        missedCount,
      });
    }
  }

  return candidates
    .sort((a, b) => a.accuracy - b.accuracy || b.missedCount - a.missedCount)
    .slice(0, Math.max(1, maxCount))
    .map((c) => c.skill);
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

  // Tier 1: Exact filter match (lessonIds + skillFocus + difficulty)
  pushPool(filterPredictQuestions(questions, { ...filterOpts, missedIds }));

  if (!filterOpts.missedOnly) {
    // Tier 2: Relax difficulty while preserving selected lessonIds & skillFocus
    if (deck.length < targetCount && filterOpts.difficulty && filterOpts.difficulty !== 'all') {
      pushPool(
        filterPredictQuestions(questions, {
          ...filterOpts,
          difficulty: 'all',
          missedIds,
        })
      );
    }

    // Tier 3: Relax skillFocus while preserving selected lessonIds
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

    // Tier 4: Full bank fallback if selected lessons have fewer total items than targetCount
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
 * Empirically reconciles an AI-generated PredictQuestion against a real `rustc` execution result:
 * - Verifies that the selected `correctChoiceId` has the same `category` as `rustc`'s actual outcome,
 *   and if `rustc` printed stdout or emitted an error code (e.g. E0308/E0384), prefers the choice
 *   whose label matches that exact stdout or error code.
 * - Returns `verified: true` when a choice accurately represents real `rustc` output, or `verified: false`
 *   with `actualSummary` so the server can trigger a 1-turn self-healing repair prompt.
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

  // Score matching-category choices by whether they mention the actual stdout or error code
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

  // If it compiled with non-empty stdout and multiple 'compiles' choices exist, ensure the winning choice doesn't contradict stdout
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
  const missedQuestionIds = [...new Set(missedRounds.map((r) => r.questionId))];
  const missedProperties = missedRounds.map((r) => ({
    questionId: r.questionId,
    title: r.title,
    skillFocus: r.skillFocus,
    specRefs: r.specRefs,
    propertyTakeaway: r.propertyTakeaway,
  }));

  return {
    correctCount,
    totalCount,
    accuracyPct,
    totalElapsedSec: safeElapsed,
    avgSecondsPerRound,
    gradeLabel,
    missedQuestionIds,
    missedProperties,
  };
}

/**
 * Pure immutable update to persistent MasteryStats when a learner answers a Predict question.
 */
export function recordMasteryOutcome(
  stats: MasteryStats,
  question: Pick<PredictQuestion, 'id' | 'skillFocus'>,
  correct: boolean
): MasteryStats {
  const prevSkill = stats.bySkill[question.skillFocus] ?? { answered: 0, correct: 0 };
  const nextMissed = correct
    ? stats.missedQuestionIds.filter((id) => id !== question.id)
    : stats.missedQuestionIds.includes(question.id)
      ? stats.missedQuestionIds
      : [...stats.missedQuestionIds, question.id].slice(-40);

  return {
    ...stats,
    totalAnswered: stats.totalAnswered + 1,
    totalCorrect: stats.totalCorrect + (correct ? 1 : 0),
    missedQuestionIds: nextMissed,
    bySkill: {
      ...stats.bySkill,
      [question.skillFocus]: {
        answered: prevSkill.answered + 1,
        correct: prevSkill.correct + (correct ? 1 : 0),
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
