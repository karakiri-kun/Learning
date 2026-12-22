import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { MASTERY_PREDICT_BANK } from '../../data/masteryBank.ts';
import { detectForbiddenRustConcepts } from '../specGuard.ts';
import {
  buildSprintDeck,
  classifyRustcOutcome,
  DEFAULT_MASTERY_STATS,
  evaluatePredictionAnswer,
  filterPredictQuestions,
  finalizeSprintRounds,
  getAvailableSkillsForScope,
  getAvailableTiersForScope,
  isSkillRelevantToLessons,
  rankPredictQuestions,
  reconcileDrillConfigForLessons,
  reconcilePredictFilterState,
  recordMasteryOutcome,
  resolveNextPredictIndex,
  sanitizeMasteryStats,
  verifyPredictionAgainstRustc,
} from '../masteryEngine.ts';
import type { SprintRoundResult } from '../../types/workbench.ts';

test('MASTERY_PREDICT_BANK invariants: 18+ spec-locked questions with zero forbidden concepts and complete coverage', () => {
  assert.ok(MASTERY_PREDICT_BANK.length >= 18);

  const ids = new Set<string>();
  const lessonsCovered = new Set<number>();
  const skillsCovered = new Set<string>();
  const difficultiesCovered = new Set<string>();
  const outcomesCovered = new Set<string>();

  for (const q of MASTERY_PREDICT_BANK) {
    assert.equal(ids.has(q.id), false, `Duplicate question id: ${q.id}`);
    ids.add(q.id);

    const violations = detectForbiddenRustConcepts(q.code);
    assert.deepEqual(
      violations,
      [],
      `Question ${q.id} contains forbidden beginner concepts: ${violations.join(', ')}`
    );

    assert.ok(q.lessons.length >= 1, `Question ${q.id} must map to >= 1 lesson`);
    for (const lid of q.lessons) {
      assert.ok(lid >= 1 && lid <= DEFAULT_LESSONS.length, `Invalid lessonId ${lid} in ${q.id}`);
      lessonsCovered.add(lid);
    }

    assert.equal(q.choices.length, 4, `Question ${q.id} must have exactly 4 choices`);
    const choiceIds = new Set(q.choices.map((c) => c.id));
    assert.equal(choiceIds.size, 4, `Question ${q.id} must have unique choice IDs`);
    const correctChoice = q.choices.find((c) => c.id === q.correctChoiceId);
    assert.ok(correctChoice, `Question ${q.id} missing correctChoiceId ${q.correctChoiceId}`);
    assert.equal(
      correctChoice.category,
      q.expectedOutcome,
      `Question ${q.id} correctChoice.category must match expectedOutcome`
    );

    assert.ok(q.explanation.trim().length > 15);
    assert.ok(q.propertyTakeaway.trim().length > 10);

    skillsCovered.add(q.skillFocus);
    difficultiesCovered.add(q.difficulty);
    outcomesCovered.add(q.expectedOutcome);
  }

  assert.deepEqual(
    [...lessonsCovered].sort((a, b) => a - b),
    DEFAULT_LESSONS.map((l) => l.id)
  );
  assert.equal(skillsCovered.size, 8);
  assert.deepEqual([...difficultiesCovered].sort(), [
    'edge-case',
    'spec-deep-dive',
    'standard',
  ]);
  assert.deepEqual([...outcomesCovered].sort(), [
    'compile-error',
    'compiles',
    'runtime-panic',
  ]);
});

test('filterPredictQuestions filters by lessonIds, difficulty, skillFocus, and missedOnly', () => {
  const onlyArrays = filterPredictQuestions(MASTERY_PREDICT_BANK, { lessonIds: [5] });
  assert.ok(onlyArrays.length >= 3);
  assert.ok(onlyArrays.every((q) => q.lessons.includes(5)));

  const deepOnly = filterPredictQuestions(MASTERY_PREDICT_BANK, {
    difficulty: 'spec-deep-dive',
  });
  assert.ok(deepOnly.length >= 3);
  assert.ok(deepOnly.every((q) => q.difficulty === 'spec-deep-dive'));

  const unicodeOnly = filterPredictQuestions(MASTERY_PREDICT_BANK, {
    skillFocus: 'unicode-scalars',
  });
  assert.ok(unicodeOnly.length >= 2);
  assert.ok(unicodeOnly.every((q) => q.skillFocus === 'unicode-scalars'));

  const operatorsOnly = filterPredictQuestions(MASTERY_PREDICT_BANK, {
    skillFocus: 'operators-precedence-logic',
  });
  assert.ok(operatorsOnly.length >= 3);
  assert.ok(operatorsOnly.every((q) => q.skillFocus === 'operators-precedence-logic'));

  const targetMissedId = MASTERY_PREDICT_BANK[0].id;
  const missedFiltered = filterPredictQuestions(MASTERY_PREDICT_BANK, {
    missedOnly: true,
    missedIds: [targetMissedId],
  });
  assert.equal(missedFiltered.length, 1);
  assert.equal(missedFiltered[0].id, targetMissedId);
});

test('buildSprintDeck is reproducible for a seed, prioritizes missed questions, and pads cleanly when filter is narrow', () => {
  const missedId = MASTERY_PREDICT_BANK[MASTERY_PREDICT_BANK.length - 1].id;

  const deckA = buildSprintDeck(MASTERY_PREDICT_BANK, {
    count: 5,
    missedIds: [missedId],
    seed: 1337,
  });
  const deckB = buildSprintDeck(MASTERY_PREDICT_BANK, {
    count: 5,
    missedIds: [missedId],
    seed: 1337,
  });

  assert.equal(deckA.length, 5);
  assert.deepEqual(
    deckA.map((q) => q.id),
    deckB.map((q) => q.id)
  );
  // Previously missed question is prioritized first in the deck
  assert.equal(deckA[0].id, missedId);
  assert.equal(new Set(deckA.map((q) => q.id)).size, 5);

  // Narrow filter with count > matching items pads from full bank without duplicates
  const padded = buildSprintDeck(MASTERY_PREDICT_BANK, {
    skillFocus: 'unicode-scalars',
    count: 6,
    seed: 42,
  });
  assert.equal(padded.length, 6);
  assert.equal(new Set(padded.map((q) => q.id)).size, 6);
});

test('evaluatePredictionAnswer, classifyRustcOutcome, and verifyPredictionAgainstRustc classify all 3 outcomes accurately', () => {
  const q = MASTERY_PREDICT_BANK[0];
  const right = evaluatePredictionAnswer(q, q.correctChoiceId);
  assert.equal(right.correct, true);
  assert.equal(right.propertyTakeaway, q.propertyTakeaway);

  const wrongId = q.choices.find((c) => c.id !== q.correctChoiceId)!.id;
  const wrong = evaluatePredictionAnswer(q, wrongId);
  assert.equal(wrong.correct, false);

  assert.equal(classifyRustcOutcome({ success: true, stderr: '' }), 'compiles');
  assert.equal(
    classifyRustcOutcome({
      success: false,
      stderr: 'error[E0308]: mismatched types',
    }),
    'compile-error'
  );
  assert.equal(
    classifyRustcOutcome({
      success: false,
      stderr: "thread 'main' panicked at src/main.rs:4:13:\nindex out of bounds",
    }),
    'runtime-panic'
  );

  const verifiedPanic = verifyPredictionAgainstRustc('runtime-panic', {
    success: false,
    stdout: '',
    stderr: "thread 'main' panicked at src/main.rs:3:17:\nattempt to add with overflow",
  });
  assert.equal(verifiedPanic.actualOutcome, 'runtime-panic');
  assert.equal(verifiedPanic.matchesExpected, true);

  const verifiedCompile = verifyPredictionAgainstRustc('compiles', {
    success: true,
    stdout: 'true\n',
    stderr: '',
  });
  assert.equal(verifiedCompile.matchesExpected, true);
  assert.ok(verifiedCompile.summary.includes('true'));
});

test('buildSprintDeck backfills in concentric tiers: exhausts selected lessonIds before pulling from unselected lessons', () => {
  // Lesson 3 (char) has multiple questions across difficulties; ask for count=3 with lessonIds=[3] and difficulty='spec-deep-dive'
  const lesson3All = filterPredictQuestions(MASTERY_PREDICT_BANK, { lessonIds: [3] });
  assert.ok(lesson3All.length >= 3);

  const deck = buildSprintDeck(MASTERY_PREDICT_BANK, {
    lessonIds: [3],
    difficulty: 'spec-deep-dive',
    count: 3,
    seed: 99,
  });

  assert.equal(deck.length, 3);
  // Every backfilled question up to lesson3All.length MUST belong to Lesson 3 before falling back to other lessons
  assert.ok(
    deck.every((q) => q.lessons.includes(3)),
    'Expected tiered backfill to exhaust Lesson 3 questions before pulling from unselected lessons'
  );
});

test('lesson-aware skill relevance, tier counts, and filter reconciliation prevent dead-end filters', () => {
  // Lesson 3 (char) recognizes unicode-scalars as relevant, NOT array-types-bounds
  assert.equal(isSkillRelevantToLessons('unicode-scalars', [3]), true);
  assert.equal(isSkillRelevantToLessons('array-types-bounds', [3]), false);

  const charSkills = getAvailableSkillsForScope(MASTERY_PREDICT_BANK, { lessonIds: [3] });
  const relevantCharSkillKeys = charSkills.filter((s) => s.relevant).map((s) => s.key);
  assert.ok(relevantCharSkillKeys.includes('unicode-scalars'));
  assert.equal(relevantCharSkillKeys.includes('array-types-bounds'), false);

  // Live tier counts sum cleanly to total matching count for Lesson 6 (Type Casts)
  const castTiers = getAvailableTiersForScope(MASTERY_PREDICT_BANK, { lessonIds: [6] });
  const allCastCount = castTiers.find((t) => t.key === 'all')!.count;
  const sumCastTiers = castTiers
    .filter((t) => t.key !== 'all')
    .reduce((acc, t) => acc + t.count, 0);
  assert.ok(allCastCount >= 5, `Expected Lesson 6 to have >= 5 cast questions, got ${allCastCount}`);
  assert.equal(sumCastTiers, allCastCount);

  // Switching to Lesson 3 while array-types-bounds was selected automatically reconciles skill to 'auto'
  const reconciled = reconcilePredictFilterState(MASTERY_PREDICT_BANK, {
    lessonIds: [3],
    skillFocus: 'array-types-bounds',
    difficulty: 'all',
    missedOnly: false,
    missedIds: [],
  });
  assert.equal(reconciled.skillFocus, 'auto');
  assert.ok(reconciled.adjustmentNote);

  // AI Drill Lab config also auto-resets incompatible skills when lessons change
  const nextDrill = reconcileDrillConfigForLessons(
    { lessonIds: [5], difficulty: 'edge-case', skillFocus: 'array-types-bounds' },
    [3]
  );
  assert.deepEqual(nextDrill.lessonIds, [3]);
  assert.equal(nextDrill.skillFocus, 'auto');
});

test('rankPredictQuestions gives every lesson 1..8 a distinct, pure single-lesson lead problem and respects shuffle & missed priority', () => {
  const topQuestionIds = new Set<string>();

  for (let lessonId = 1; lessonId <= 8; lessonId++) {
    const filtered = filterPredictQuestions(MASTERY_PREDICT_BANK, { lessonIds: [lessonId] });
    assert.ok(filtered.length >= 4, `Lesson ${lessonId} should have >= 4 matching questions`);

    const ranked = rankPredictQuestions(filtered, { lessonIds: [lessonId] });
    assert.ok(ranked.length > 0);
    // The lead problem for every single lesson must be specifically focused on that lesson alone
    assert.deepEqual(
      ranked[0].lessons,
      [lessonId],
      `Expected Lesson ${lessonId} lead problem (${ranked[0].id}) to be pure [${lessonId}], got [${ranked[0].lessons.join(',')}]`
    );
    topQuestionIds.add(ranked[0].id);
  }

  // Every lesson 1..8 gets its own distinct lead question
  assert.equal(topQuestionIds.size, 8);

  // Seen questions yield to unseen/missed questions within the same specificity tier
  const lesson2 = filterPredictQuestions(MASTERY_PREDICT_BANK, { lessonIds: [2] });
  const initialRanked = rankPredictQuestions(lesson2, { lessonIds: [2] });
  const firstId = initialRanked[0].id;
  const secondId = initialRanked[1].id;
  const afterSeeingFirst = rankPredictQuestions(lesson2, {
    lessonIds: [2],
    seenIds: [firstId],
    missedIds: [secondId],
  });
  assert.equal(afterSeeingFirst[0].id, secondId);

  // Shuffling with a seed deterministically reorders the deck
  const shuffledA = rankPredictQuestions(MASTERY_PREDICT_BANK, { shuffleSeed: 42 });
  const shuffledB = rankPredictQuestions(MASTERY_PREDICT_BANK, { shuffleSeed: 42 });
  assert.deepEqual(
    shuffledA.map((q) => q.id),
    shuffledB.map((q) => q.id)
  );
  assert.notDeepEqual(
    shuffledA.map((q) => q.id),
    MASTERY_PREDICT_BANK.map((q) => q.id)
  );
});

test('passedQuestionIds tracks passes, revokes on regression, and sanitizes cleanly', () => {
  const now = 1_750_000_000_000;
  const q = MASTERY_PREDICT_BANK[0];

  const afterPass = recordMasteryOutcome(DEFAULT_MASTERY_STATS, q, true, now);
  assert.deepEqual(afterPass.passedQuestionIds, [q.id]);

  // Regressing on a previously passed question removes it from passedQuestionIds
  const afterMiss = recordMasteryOutcome(afterPass, q, false, now + 1000);
  assert.deepEqual(afterMiss.passedQuestionIds, []);
  assert.deepEqual(afterMiss.missedQuestionIds, [q.id]);

  const sanitized = sanitizeMasteryStats({
    ...DEFAULT_MASTERY_STATS,
    passedQuestionIds: [q.id, q.id, '', 99 as unknown as string],
  });
  assert.deepEqual(sanitized.passedQuestionIds, [q.id]);
});

test('resolveNextPredictIndex avoids skipping Q_B after re-ranking and wraps cleanly otherwise', () => {
  // Case 1: Q_A was at index 0, got demoted to back after lock -> filteredIds is now [Q_B, Q_C, Q_A].
  // Advancing from locked Q_A should land on index 0 (Q_B), NOT skip to index 1 (Q_C).
  assert.equal(
    resolveNextPredictIndex({
      filteredIds: ['Q_B', 'Q_C', 'Q_A'],
      currentIndex: 0,
      lockedQuestionId: 'Q_A',
    }),
    0
  );

  // Case 2: Q_A was removed (e.g., cleared from missedOnly) -> filteredIds is [Q_B, Q_C]. Land on index 0 (Q_B).
  assert.equal(
    resolveNextPredictIndex({
      filteredIds: ['Q_B', 'Q_C'],
      currentIndex: 0,
      lockedQuestionId: 'Q_A',
    }),
    0
  );

  // Case 3: Q_A is still at currentIndex (e.g., skipped without locking or single-item filter) -> advance normally
  assert.equal(
    resolveNextPredictIndex({
      filteredIds: ['Q_A', 'Q_B', 'Q_C'],
      currentIndex: 0,
      lockedQuestionId: 'Q_A',
    }),
    1
  );
  assert.equal(
    resolveNextPredictIndex({
      filteredIds: ['Q_A', 'Q_B', 'Q_C'],
      currentIndex: 2,
      lockedQuestionId: null,
    }),
    0
  );
});

test('finalizeSprintRounds rescues an active selected choice on timeout and excludes unread timed-out questions from mastery stats', () => {
  const q1 = MASTERY_PREDICT_BANK[0];
  const q2 = MASTERY_PREDICT_BANK[1];
  const q3 = MASTERY_PREDICT_BANK[2];

  const completedRound: SprintRoundResult = {
    questionId: q1.id,
    title: q1.title,
    skillFocus: q1.skillFocus,
    specRefs: q1.specRefs,
    selectedChoiceId: q1.correctChoiceId,
    correctChoiceId: q1.correctChoiceId,
    correct: true,
    timedOut: false,
    elapsedSec: 15,
    propertyTakeaway: q1.propertyTakeaway,
  };

  // Timer expires while learner already selected the right choice on q2, and never even saw q3
  const { allRounds, recordableRounds, summary } = finalizeSprintRounds({
    completedRounds: [completedRound],
    remainingQuestions: [q2, q3],
    activeSelectedChoiceId: q2.correctChoiceId,
    activeRoundElapsedSec: 10,
    totalElapsedSec: 180,
  });

  // Scorecard grades all 3 rounds honestly (2/3 = 67%, q3 marked timedOut)
  assert.equal(allRounds.length, 3);
  assert.equal(summary.totalCount, 3);
  assert.equal(summary.correctCount, 2);
  assert.equal(summary.accuracyPct, 67);
  assert.equal(summary.missedProperties.length, 1);
  assert.equal(summary.missedProperties[0].questionId, q3.id);
  assert.equal(summary.missedProperties[0].timedOut, true);

  // Only attempted rounds (q1 + rescued q2) are recorded to mastery stats; unread q3 does NOT pollute missedQuestionIds!
  assert.deepEqual(
    recordableRounds.map((r) => r.questionId),
    [q1.id, q2.id]
  );
  assert.deepEqual(summary.missedQuestionIds, []);

  // Also test when active question had NO selection at timeout -> neither q2 nor q3 is recorded
  const noRescue = finalizeSprintRounds({
    completedRounds: [completedRound],
    remainingQuestions: [q2, q3],
    activeSelectedChoiceId: null,
    activeRoundElapsedSec: 5,
    totalElapsedSec: 180,
  });
  assert.equal(noRescue.allRounds.length, 3);
  assert.equal(noRescue.summary.correctCount, 1);
  assert.equal(noRescue.summary.missedProperties.length, 2);
  assert.ok(noRescue.summary.missedProperties.every((m) => m.timedOut === true));
  assert.deepEqual(
    noRescue.recordableRounds.map((r) => r.questionId),
    [q1.id]
  );
  assert.deepEqual(noRescue.summary.missedQuestionIds, []);
});
