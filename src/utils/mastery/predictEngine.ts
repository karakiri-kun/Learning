import { DIFFICULTY_META, SKILL_FOCUS_META } from '../../data/masteryBank.ts';
import { VALID_LESSON_IDS } from '../../data/lessonRegistry.ts';
import { formatRustCode } from '../rustFormatter.ts';
import { detectForbiddenRustConcepts, sanitizeUntrustedRuleText } from '../specGuard.ts';
import type {
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  MasteryStats,
  MissedQuestionProgress,
  PredictChoice,
  PredictOutcomeCategory,
  PredictQuestion,
  RustExecuteResult,
} from '../../types/workbench.ts';
import {
  computeSkillMasteryScore,
  DIFFICULTY_TIER_KEYS,
  getWeakMasterySkills,
  NON_AUTO_SKILL_KEYS,
  resolveDrillSkillFocus,
} from './masteryScoring.ts';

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

export const AI_PREDICT_QUESTIONS_STORAGE_KEY = 'rbw.aiPredictQuestions.v1';
export const MAX_STORED_AI_PREDICT_QUESTIONS = 24;

const VALID_OUTCOME_CATEGORIES = new Set<PredictOutcomeCategory>([
  'compiles',
  'compile-error',
  'runtime-panic',
]);
const VALID_NON_AUTO_SKILLS = new Set<Exclude<DrillSkillFocus, 'auto'>>(NON_AUTO_SKILL_KEYS);
const VALID_DIFFICULTIES = new Set<DrillDifficulty>(DIFFICULTY_TIER_KEYS);

/**
 * Validates, formats, and deduplicates persisted AI Predict-rustc questions from localStorage or backups.
 * Guarantees every snippet passes `detectForbiddenRustConcepts` and fits our compact line-width budget.
 */
export function sanitizeStoredAiPredictQuestions(raw: unknown): PredictQuestion[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const cleaned: PredictQuestion[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim().slice(0, 64) : '';
    const title =
      typeof rec.title === 'string' ? sanitizeUntrustedRuleText(rec.title, 140) : '';
    if (!id || !title) continue;
    const normTitle = title.toLowerCase();
    if (seenIds.has(id) || seenTitles.has(normTitle)) continue;

    const rawCode = typeof rec.code === 'string' ? rec.code.trim() : '';
    if (!rawCode || !rawCode.includes('fn main')) continue;
    if (detectForbiddenRustConcepts(rawCode).length > 0) continue;
    const code = formatRustCode(rawCode);

    const lessons = Array.isArray(rec.lessons)
      ? [
          ...new Set(
            rec.lessons.filter(
              (n): n is number => typeof n === 'number' && VALID_LESSON_IDS.has(n)
            )
          ),
        ].slice(0, 4)
      : [];
    if (lessons.length === 0) continue;

    const skillFocus = VALID_NON_AUTO_SKILLS.has(
      rec.skillFocus as Exclude<DrillSkillFocus, 'auto'>
    )
      ? (rec.skillFocus as Exclude<DrillSkillFocus, 'auto'>)
      : resolveDrillSkillFocus({ lessonIds: lessons, skillFocus: 'auto' });

    const difficulty = VALID_DIFFICULTIES.has(rec.difficulty as DrillDifficulty)
      ? (rec.difficulty as DrillDifficulty)
      : 'edge-case';

    const expectedOutcome = VALID_OUTCOME_CATEGORIES.has(
      rec.expectedOutcome as PredictOutcomeCategory
    )
      ? (rec.expectedOutcome as PredictOutcomeCategory)
      : 'compiles';

    if (!Array.isArray(rec.choices) || rec.choices.length < 3 || rec.choices.length > 4) {
      continue;
    }

    const choices: PredictChoice[] = [];
    for (const c of rec.choices) {
      if (!c || typeof c !== 'object' || Array.isArray(c)) continue;
      const cRec = c as Record<string, unknown>;
      const cId = typeof cRec.id === 'string' ? cRec.id.trim().toUpperCase().slice(0, 4) : '';
      const cLabel =
        typeof cRec.label === 'string' ? sanitizeUntrustedRuleText(cRec.label, 220) : '';
      const cCat = VALID_OUTCOME_CATEGORIES.has(cRec.category as PredictOutcomeCategory)
        ? (cRec.category as PredictOutcomeCategory)
        : null;
      if (!cId || !cLabel || !cCat) continue;
      choices.push({ id: cId, label: cLabel, category: cCat });
    }
    if (choices.length < 3) continue;

    const rawCorrectId =
      typeof rec.correctChoiceId === 'string'
        ? rec.correctChoiceId.trim().toUpperCase()
        : '';
    const correctChoice =
      choices.find((c) => c.id === rawCorrectId) ??
      choices.find((c) => c.category === expectedOutcome) ??
      choices[0];

    const prompt =
      typeof rec.prompt === 'string' && rec.prompt.trim()
        ? sanitizeUntrustedRuleText(rec.prompt, 320)
        : 'What happens when rustc compiles and runs this program?';
    const explanation =
      typeof rec.explanation === 'string' && rec.explanation.trim()
        ? sanitizeUntrustedRuleText(rec.explanation, 900)
        : '';
    const propertyTakeaway =
      typeof rec.propertyTakeaway === 'string' && rec.propertyTakeaway.trim()
        ? sanitizeUntrustedRuleText(rec.propertyTakeaway, 260)
        : '';
    if (!explanation || !propertyTakeaway) continue;

    const specRefs = Array.isArray(rec.specRefs)
      ? rec.specRefs
          .filter((s): s is string => typeof s === 'string')
          .map((s) => sanitizeUntrustedRuleText(s, 36))
          .filter(Boolean)
          .slice(0, 4)
      : ['§8.2'];

    seenIds.add(id);
    seenTitles.add(normTitle);
    cleaned.push({
      id,
      title,
      lessons,
      skillFocus,
      difficulty,
      specRefs: specRefs.length > 0 ? specRefs : ['§8.2'],
      code,
      prompt,
      choices,
      correctChoiceId: correctChoice.id,
      expectedOutcome: correctChoice.category,
      explanation,
      propertyTakeaway,
      compilerVerified: rec.compilerVerified !== false,
      source: 'ai',
    });
  }

  return cleaned.slice(0, MAX_STORED_AI_PREDICT_QUESTIONS);
}

export function loadStoredAiPredictQuestions(): PredictQuestion[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AI_PREDICT_QUESTIONS_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeStoredAiPredictQuestions(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function persistAiPredictQuestions(questions: readonly PredictQuestion[]): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = sanitizeStoredAiPredictQuestions(questions);
    if (clean.length === 0) {
      window.localStorage.removeItem(AI_PREDICT_QUESTIONS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(AI_PREDICT_QUESTIONS_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // ignore storage quota errors
  }
}

export type AdaptiveProblemFocusTag =
  | 'missed-transfer'
  | 'error-clinic'
  | 'weak-skill'
  | 'unverified-lesson'
  | 'cross-lesson-synthesis'
  | 'calibrated-next';

export interface AdaptiveProblemTarget {
  config: DrillConfig;
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  skillLabel: string;
  skillScorePct: number | null;
  rationale: string;
  focusTag: AdaptiveProblemFocusTag;
  targetMisconception?: string;
  targetErrorCodes: string[];
}

export interface AdaptiveTargetInput {
  stats: MasteryStats;
  activeLessonId: number;
  completedLessons?: readonly number[];
  errorCountsByLesson?: Record<number, Record<string, number>>;
  allQuestions?: readonly PredictQuestion[];
  filterLessonIds?: readonly number[];
  filterSkill?: DrillSkillFocus;
  filterDifficulty?: DrillDifficulty | 'all';
  now?: number;
}

const ERROR_CODE_SKILL_MAP: Record<string, Exclude<DrillSkillFocus, 'auto'>> = {
  E0384: 'mutability-shadowing',
  E0054: 'numeric-overflow-casts',
  E0604: 'unicode-scalars',
  E0277: 'array-types-bounds',
  E0369: 'operators-precedence-logic',
};

function calibrateDifficultyTier(params: {
  skillScorePct: number | null;
  lessonCount: number;
  independentTaskCount: number;
  explicitDifficulty?: DrillDifficulty | 'all';
}): DrillDifficulty {
  const { skillScorePct, lessonCount, independentTaskCount, explicitDifficulty } = params;
  if (explicitDifficulty && explicitDifficulty !== 'all') {
    return explicitDifficulty;
  }
  if (lessonCount >= 2 && (skillScorePct === null || skillScorePct >= 75)) {
    return 'spec-deep-dive';
  }
  if (skillScorePct === null) {
    return independentTaskCount >= 3 ? 'edge-case' : 'standard';
  }
  if (skillScorePct < 60) {
    return 'standard';
  }
  if (skillScorePct < 85) {
    return 'edge-case';
  }
  return 'spec-deep-dive';
}

/**
 * Pure diagnostic engine that computes the optimal next problem configuration (`DrillConfig`),
 * difficulty tier, skill target, and misconception rationale tailored to the learner's real-time
 * mastery profile, missed property takeaways, and recent `rustc` error history.
 */
export function computeAdaptiveProblemTarget(
  input: AdaptiveTargetInput
): AdaptiveProblemTarget {
  const {
    stats,
    activeLessonId,
    completedLessons = [],
    errorCountsByLesson = {},
    allQuestions = [],
    filterLessonIds = [],
    filterSkill = 'auto',
    filterDifficulty = 'all',
    now = Date.now(),
  } = input;

  const validActiveLesson = VALID_LESSON_IDS.has(activeLessonId) ? activeLessonId : 1;
  const scopedLessons =
    filterLessonIds.length > 0
      ? [...new Set(filterLessonIds.filter((id) => VALID_LESSON_IDS.has(id)))]
      : [];
  const knownLessons = [
    ...new Set([
      validActiveLesson,
      ...completedLessons.filter((id) => VALID_LESSON_IDS.has(id)),
    ]),
  ];

  const independentTaskCount = Object.values(stats.taskMastery ?? {}).filter(
    (ev) => ev.independence === 'independent'
  ).length;

  const getSkillScore = (skill: Exclude<DrillSkillFocus, 'auto'>): number | null => {
    const entry = stats.bySkill[skill];
    if (!entry || entry.answered <= 0) return null;
    return computeSkillMasteryScore(entry, now).effectivePct;
  };

  // Collect top error codes across scoped lessons or known lessons
  const errorScanLessons = scopedLessons.length > 0 ? scopedLessons : knownLessons;
  const rankedErrors: Array<{ lessonId: number; code: string; count: number }> = [];
  for (const lid of errorScanLessons) {
    const counts = errorCountsByLesson[lid] ?? {};
    for (const [code, count] of Object.entries(counts)) {
      if (count > 0) {
        rankedErrors.push({ lessonId: lid, code, count });
      }
    }
  }
  rankedErrors.sort((a, b) => b.count - a.count);
  const topErrorCodes = [...new Set(rankedErrors.map((e) => e.code))].slice(0, 3);

  // 1. Active Missed Question Transfer Check
  if (stats.missedQuestionIds.length > 0 && allQuestions.length > 0) {
    const questionById = new Map<string, PredictQuestion>();
    for (const q of allQuestions) questionById.set(q.id, q);

    // Prioritize most recently missed question that fits any active filter constraints
    const candidateMissed = [...stats.missedQuestionIds]
      .reverse()
      .map((id) => questionById.get(id))
      .filter((q): q is PredictQuestion => {
        if (!q) return false;
        if (filterSkill !== 'auto' && q.skillFocus !== filterSkill) return false;
        if (
          scopedLessons.length > 0 &&
          !q.lessons.some((lid) => scopedLessons.includes(lid))
        ) {
          return false;
        }
        return true;
      });

    if (candidateMissed.length > 0) {
      const targetQ = candidateMissed[0];
      const skillFocus = targetQ.skillFocus;
      const skillMeta = SKILL_FOCUS_META[skillFocus];
      const skillScorePct = getSkillScore(skillFocus);
      const lessonIds =
        scopedLessons.length > 0
          ? scopedLessons
          : targetQ.lessons.length > 0
            ? targetQ.lessons
            : [validActiveLesson];
      const difficulty = calibrateDifficultyTier({
        skillScorePct,
        lessonCount: lessonIds.length,
        independentTaskCount,
        explicitDifficulty: filterDifficulty,
      });
      const targetMisconception = targetQ.propertyTakeaway;
      return {
        config: {
          lessonIds,
          difficulty,
          skillFocus,
          targetMisconception,
        },
        skillFocus,
        skillLabel: skillMeta.shortLabel,
        skillScorePct,
        rationale: `Transfer check for missed ${skillMeta.shortLabel} rule${
          skillScorePct !== null ? ` (${skillScorePct}% mastery)` : ''
        }`,
        focusTag: 'missed-transfer',
        targetMisconception,
        targetErrorCodes: topErrorCodes,
      };
    }
  }

  // 2. Recent rustc Compiler Diagnostic Clinic
  if (rankedErrors.length > 0) {
    const topErr = rankedErrors[0];
    const mappedSkill =
      ERROR_CODE_SKILL_MAP[topErr.code] ??
      resolveDrillSkillFocus({ lessonIds: [topErr.lessonId], skillFocus: 'auto' });
    const skillFocus =
      filterSkill !== 'auto' ? filterSkill : mappedSkill;

    if (
      filterSkill === 'auto' ||
      isSkillRelevantToLessons(skillFocus, [topErr.lessonId], allQuestions)
    ) {
      const skillMeta = SKILL_FOCUS_META[skillFocus];
      const skillScorePct = getSkillScore(skillFocus);
      const lessonIds =
        scopedLessons.length > 0 ? scopedLessons : [topErr.lessonId];
      const difficulty = calibrateDifficultyTier({
        skillScorePct,
        lessonCount: lessonIds.length,
        independentTaskCount,
        explicitDifficulty: filterDifficulty,
      });
      const targetMisconception = `Resolve recurring rustc ${topErr.code} diagnostic in Lesson ${topErr.lessonId} (${skillMeta.shortLabel})`;
      return {
        config: {
          lessonIds,
          difficulty,
          skillFocus,
          targetMisconception,
        },
        skillFocus,
        skillLabel: skillMeta.shortLabel,
        skillScorePct,
        rationale: `Targeted clinic for recent rustc ${topErr.code} error (${topErr.count}× in L${topErr.lessonId})`,
        focusTag: 'error-clinic',
        targetMisconception,
        targetErrorCodes: topErrorCodes,
      };
    }
  }

  // 3. Weak or Stale Skill Reinforcement (< 80% effective mastery or overdue for review)
  const weakSkills = getWeakMasterySkills(stats, NON_AUTO_SKILL_KEYS.length, now).filter(
    (skill) => {
      if (filterSkill !== 'auto' && skill !== filterSkill) return false;
      if (
        scopedLessons.length > 0 &&
        !isSkillRelevantToLessons(skill, scopedLessons, allQuestions)
      ) {
        return false;
      }
      return true;
    }
  );

  if (weakSkills.length > 0) {
    const skillFocus = weakSkills[0];
    const skillMeta = SKILL_FOCUS_META[skillFocus];
    const scoreObj = computeSkillMasteryScore(stats.bySkill[skillFocus], now);
    const skillScorePct = scoreObj.samples > 0 ? scoreObj.effectivePct : null;
    const candidateLessons =
      scopedLessons.length > 0
        ? scopedLessons
        : skillMeta.lessons.filter((lid) => knownLessons.includes(lid));
    const lessonIds =
      candidateLessons.length > 0 ? candidateLessons.slice(0, 2) : [skillMeta.lessons[0] ?? validActiveLesson];
    const difficulty = calibrateDifficultyTier({
      skillScorePct,
      lessonCount: lessonIds.length,
      independentTaskCount,
      explicitDifficulty: filterDifficulty,
    });
    const targetMisconception = `Strengthen ${skillMeta.label} (${skillScorePct ?? 0}% rolling mastery)`;
    return {
      config: {
        lessonIds,
        difficulty,
        skillFocus,
        targetMisconception,
      },
      skillFocus,
      skillLabel: skillMeta.shortLabel,
      skillScorePct,
      rationale: scoreObj.isStaleReviewDue
        ? `Spaced retention check for ${skillMeta.shortLabel} (${skillScorePct}% mastery)`
        : `Reinforcing weak spot: ${skillMeta.shortLabel} (${skillScorePct}% mastery → ${DIFFICULTY_META[difficulty].shortLabel})`,
      focusTag: 'weak-skill',
      targetMisconception,
      targetErrorCodes: topErrorCodes,
    };
  }

  // 4. Unverified Completed Lesson Cold Check
  const passedSet = new Set(stats.passedQuestionIds ?? []);
  const passedLessons = new Set<number>();
  for (const q of allQuestions) {
    if (passedSet.has(q.id)) {
      for (const lid of q.lessons) passedLessons.add(lid);
    }
  }
  const unverifiedLessons = completedLessons.filter((lid) => {
    if (!VALID_LESSON_IDS.has(lid) || passedLessons.has(lid)) return false;
    if (scopedLessons.length > 0 && !scopedLessons.includes(lid)) return false;
    return true;
  });

  if (unverifiedLessons.length > 0) {
    const targetLessonId = unverifiedLessons.includes(validActiveLesson)
      ? validActiveLesson
      : unverifiedLessons[0];
    const resolvedSkill =
      filterSkill !== 'auto'
        ? filterSkill
        : resolveDrillSkillFocus({ lessonIds: [targetLessonId], skillFocus: 'auto' });
    const skillMeta = SKILL_FOCUS_META[resolvedSkill];
    const skillScorePct = getSkillScore(resolvedSkill);
    const difficulty =
      filterDifficulty !== 'all' ? filterDifficulty : 'edge-case';
    const targetMisconception = `Verify independent cold recall for completed Lesson ${targetLessonId} (${skillMeta.shortLabel})`;
    return {
      config: {
        lessonIds: [targetLessonId],
        difficulty,
        skillFocus: resolvedSkill,
        targetMisconception,
      },
      skillFocus: resolvedSkill,
      skillLabel: skillMeta.shortLabel,
      skillScorePct,
      rationale: `Cold mastery verification for completed Lesson ${targetLessonId} (${skillMeta.shortLabel})`,
      focusTag: 'unverified-lesson',
      targetMisconception,
      targetErrorCodes: topErrorCodes,
    };
  }

  // 5. High-Mastery Cross-Lesson Spec Deep-Dive Synthesis
  const practicedSkills = NON_AUTO_SKILL_KEYS.filter(
    (s) => (stats.bySkill[s]?.answered ?? 0) > 0
  );
  const allPracticedStrong =
    practicedSkills.length > 0 &&
    practicedSkills.every((s) => (getSkillScore(s) ?? 0) >= 80);

  if (
    (allPracticedStrong || completedLessons.length >= 3) &&
    ( scopedLessons.length !== 1 ) &&
    (filterDifficulty === 'all' || filterDifficulty === 'spec-deep-dive')
  ) {
    const synthesisLessons =
      scopedLessons.length >= 2
        ? scopedLessons.slice(0, 2)
        : knownLessons.length >= 2
          ? [validActiveLesson, knownLessons.find((id) => id !== validActiveLesson) ?? 1]
          : [validActiveLesson];

    if (synthesisLessons.length >= 2) {
      const skillFocus: Exclude<DrillSkillFocus, 'auto'> =
        filterSkill !== 'auto' ? filterSkill : 'compound-nesting';
      const skillMeta = SKILL_FOCUS_META[skillFocus];
      const skillScorePct = getSkillScore(skillFocus);
      const targetMisconception = `Cross-lesson spec synthesis combining L${synthesisLessons.join(' + L')}`;
      return {
        config: {
          lessonIds: synthesisLessons,
          difficulty: 'spec-deep-dive',
          skillFocus,
          targetMisconception,
        },
        skillFocus,
        skillLabel: skillMeta.shortLabel,
        skillScorePct,
        rationale: `Mastery push: Cross-lesson Spec Deep-Dive (L${synthesisLessons.join(' + L')})`,
        focusTag: 'cross-lesson-synthesis',
        targetMisconception,
        targetErrorCodes: topErrorCodes,
      };
    }
  }

  // 6. Default Calibrated Next Target for Active Scope
  const fallbackLessons =
    scopedLessons.length > 0 ? scopedLessons : [validActiveLesson];
  const fallbackSkill: Exclude<DrillSkillFocus, 'auto'> =
    filterSkill !== 'auto'
      ? filterSkill
      : resolveDrillSkillFocus({ lessonIds: fallbackLessons, skillFocus: 'auto' });
  const skillMeta = SKILL_FOCUS_META[fallbackSkill];
  const skillScorePct = getSkillScore(fallbackSkill);
  const difficulty = calibrateDifficultyTier({
    skillScorePct,
    lessonCount: fallbackLessons.length,
    independentTaskCount,
    explicitDifficulty: filterDifficulty,
  });

  return {
    config: {
      lessonIds: fallbackLessons,
      difficulty,
      skillFocus: fallbackSkill,
    },
    skillFocus: fallbackSkill,
    skillLabel: skillMeta.shortLabel,
    skillScorePct,
    rationale: `Calibrated for L${fallbackLessons.join('+L')} · ${skillMeta.shortLabel}${
      skillScorePct !== null ? ` (${skillScorePct}% mastery)` : ''
    } → ${DIFFICULTY_META[difficulty].shortLabel}`,
    focusTag: 'calibrated-next',
    targetErrorCodes: topErrorCodes,
  };
}

