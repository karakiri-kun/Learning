import type {
  PredictQuestion,
  SprintRoundResult,
  SprintSummary,
} from '../../types/workbench.ts';
import {
  createSeededRng,
  filterPredictQuestions,
  shuffleWithRng,
  type PredictFilterOptions,
} from './predictFilters.ts';
import { generateProceduralRustPredictQuestion } from '../rust/proceduralRustEngine.ts';

/**
 * Builds a balanced Timed Mastery Sprint deck:
 * - Prioritizes previously missed questions matching the active filter so weak properties get re-drilled.
 * - Backfills in concentric specificity tiers (relaxing difficulty first, then skillFocus within the
 *   selected lessons, and finally the full Ch. 8 & 10 bank) so narrow filters never truncate a sprint deck.
 */
export function buildSprintDeck(
  questions: readonly PredictQuestion[],
  options: PredictFilterOptions & {
    count: number;
    seed?: number;
    seenIds?: readonly string[];
    proceduralSlots?: number;
  }
): PredictQuestion[] {
  const {
    count,
    missedIds = [],
    seenIds = [],
    proceduralSlots = 0,
    seed = Date.now(),
    ...filterOpts
  } = options;
  const targetCount = Math.max(1, Math.min(Math.max(questions.length, count), Math.floor(count)));
  const rng = createSeededRng(seed);
  const missedSet = new Set(missedIds);
  const seenSet = new Set(seenIds);

  const deck: PredictQuestion[] = [];
  const pickedIds = new Set<string>();

  // Inject fresh procedural Rust Predict variations so repeat Sprints test transfer, not memorization
  const scopeLessons =
    filterOpts.lessonIds && filterOpts.lessonIds.length > 0
      ? filterOpts.lessonIds
      : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  const procTarget = Math.min(
    Math.max(0, Math.floor(proceduralSlots)),
    Math.max(0, targetCount - 1)
  );
  if (procTarget > 0 && !filterOpts.missedOnly) {
    const shuffledLessons = shuffleWithRng(scopeLessons, rng);
    for (let i = 0; i < procTarget; i += 1) {
      const lessonId = shuffledLessons[i % shuffledLessons.length] ?? 1;
      const procQ = generateProceduralRustPredictQuestion({
        lessonId,
        seed: Math.abs(Math.trunc(seed)) + i * 97 + lessonId * 13,
      });
      if (!pickedIds.has(procQ.id)) {
        pickedIds.add(procQ.id);
        deck.push(procQ);
      }
    }
  }

  const pushPool = (pool: readonly PredictQuestion[]) => {
    if (deck.length >= targetCount) return;
    const missedInPool = shuffleWithRng(
      pool.filter((q) => missedSet.has(q.id)),
      rng
    );
    const unseenInPool = shuffleWithRng(
      pool.filter((q) => !missedSet.has(q.id) && !seenSet.has(q.id)),
      rng
    );
    const seenFallback = shuffleWithRng(
      pool.filter((q) => !missedSet.has(q.id) && seenSet.has(q.id)),
      rng
    );
    for (const q of [...missedInPool, ...unseenInPool, ...seenFallback]) {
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
      difficulty: activeQ.difficulty,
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
    difficulty: q.difficulty,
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
 * Formats remaining or elapsed seconds as MM:SS for crisp tabular countdown timers.
 */
export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
