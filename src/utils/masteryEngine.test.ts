import test from 'node:test';
import assert from 'node:assert/strict';
import { MASTERY_PREDICT_BANK } from '../data/masteryBank.ts';
import { detectForbiddenRustConcepts } from './specGuard.ts';
import {
  buildSprintDeck,
  classifyRustcOutcome,
  computeSprintSummary,
  DEFAULT_MASTERY_STATS,
  evaluatePredictionAnswer,
  filterPredictQuestions,
  formatCountdown,
  getAvailableSkillsForScope,
  getAvailableTiersForScope,
  getWeakMasterySkills,
  isSkillRelevantToLessons,
  rankPredictQuestions,
  reconcileDrillConfigForLessons,
  reconcilePredictFilterState,
  reconcilePredictionWithRustc,
  recordCompletedSprint,
  recordMasteryOutcome,
  sanitizeMasteryStats,
  verifyPredictionAgainstRustc,
} from './masteryEngine.ts';
import type { PredictQuestion, SprintRoundResult } from '../types/workbench.ts';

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
      assert.ok(lid >= 1 && lid <= 8, `Invalid lessonId ${lid} in ${q.id}`);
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

  assert.deepEqual([...lessonsCovered].sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(skillsCovered.size, 7);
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

test('computeSprintSummary, recordMasteryOutcome, recordCompletedSprint, and formatCountdown produce deterministic scores', () => {
  const rounds: SprintRoundResult[] = [
    {
      questionId: 'q1',
      title: 'Q1',
      skillFocus: 'mutability-shadowing',
      specRefs: ['§10.1.1'],
      selectedChoiceId: 'a',
      correctChoiceId: 'a',
      correct: true,
      timedOut: false,
      elapsedSec: 12,
      propertyTakeaway: 'Shadowing allows changing types.',
    },
    {
      questionId: 'q2',
      title: 'Q2',
      skillFocus: 'array-types-bounds',
      specRefs: ['§10.1.7'],
      selectedChoiceId: 'b',
      correctChoiceId: 'c',
      correct: false,
      timedOut: false,
      elapsedSec: 28,
      propertyTakeaway: 'Length N is part of [T; N].',
    },
    {
      questionId: 'q3',
      title: 'Q3',
      skillFocus: 'unicode-scalars',
      specRefs: ['§10.1.3'],
      selectedChoiceId: 'd',
      correctChoiceId: 'd',
      correct: true,
      timedOut: false,
      elapsedSec: 20,
      propertyTakeaway: 'Surrogates are forbidden in char.',
    },
  ];

  const summary = computeSprintSummary(rounds, 60);
  assert.equal(summary.correctCount, 2);
  assert.equal(summary.totalCount, 3);
  assert.equal(summary.accuracyPct, 67);
  assert.equal(summary.avgSecondsPerRound, 20);
  assert.equal(summary.gradeLabel, 'Solid Foundation');
  assert.deepEqual(summary.missedQuestionIds, ['q2']);
  assert.equal(summary.missedProperties.length, 1);
  assert.equal(summary.missedProperties[0].propertyTakeaway, 'Length N is part of [T; N].');

  // Record miss -> enters missedQuestionIds -> later answered right -> removed from missedQuestionIds
  let stats = recordMasteryOutcome(
    DEFAULT_MASTERY_STATS,
    { id: 'q2', skillFocus: 'array-types-bounds' },
    false
  );
  assert.equal(stats.totalAnswered, 1);
  assert.equal(stats.totalCorrect, 0);
  assert.deepEqual(stats.missedQuestionIds, ['q2']);

  stats = recordMasteryOutcome(
    stats,
    { id: 'q2', skillFocus: 'array-types-bounds' },
    true
  );
  assert.equal(stats.totalAnswered, 2);
  assert.equal(stats.totalCorrect, 1);
  assert.deepEqual(stats.missedQuestionIds, []);
  assert.deepEqual(stats.bySkill['array-types-bounds'], { answered: 2, correct: 1 });

  stats = recordCompletedSprint(stats, summary);
  assert.equal(stats.sprintsCompleted, 1);
  assert.equal(stats.bestSprintPct, 67);

  assert.equal(formatCountdown(185), '03:05');
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(-5), '00:00');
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

test('sanitizeMasteryStats, getWeakMasterySkills, and reconcilePredictionWithRustc handle edge-case invariants cleanly', () => {
  const sanitized = sanitizeMasteryStats({
    totalAnswered: 8,
    totalCorrect: 20, // clamped to 8
    missedQuestionIds: ['q1', 'q1', '', 42],
    bySkill: {
      'unicode-scalars': { answered: 4, correct: 1 }, // 25% accuracy
      'array-types-bounds': { answered: 5, correct: 2 }, // 40% accuracy
      'mutability-shadowing': { answered: 5, correct: 5 }, // 100% accuracy (not weak)
      'unknown-key': { answered: 9, correct: 0 },
    },
    bestSprintPct: -10, // clamped to 0
    sprintsCompleted: 3,
  });

  assert.equal(sanitized.totalAnswered, 8);
  assert.equal(sanitized.totalCorrect, 8);
  assert.deepEqual(sanitized.missedQuestionIds, ['q1']);
  assert.equal(sanitized.bestSprintPct, 0);
  assert.equal('unknown-key' in sanitized.bySkill, false);

  const weakSkills = getWeakMasterySkills(sanitized, 2);
  assert.deepEqual(weakSkills, ['unicode-scalars', 'array-types-bounds']);

  const sampleQuestion: PredictQuestion = {
    id: 'ai-test-1',
    title: 'Stdout Reconciliation',
    lessons: [2],
    specRefs: ['§10.1.2'],
    difficulty: 'edge-case',
    skillFocus: 'numeric-overflow-casts',
    code: 'fn main() { println!("255"); }',
    prompt: 'What happens?',
    choices: [
      { id: 'a', label: 'Compiles and prints 0', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints 255', category: 'compiles' },
      { id: 'c', label: 'Fails to compile with E0308', category: 'compile-error' },
      { id: 'd', label: 'Panics at runtime with overflow', category: 'runtime-panic' },
    ],
    correctChoiceId: 'a', // LLM mistakenly picked 'a' ("prints 0")
    expectedOutcome: 'compiles',
    explanation: 'Prints 255.',
    propertyTakeaway: 'u8::MAX is 255.',
    source: 'ai',
  };

  // Reconciles to choice 'b' because stdout is "255\n"
  const reconciled = reconcilePredictionWithRustc(sampleQuestion, {
    success: true,
    stdout: '255\n',
    stderr: '',
  });
  assert.equal(reconciled.verified, true);
  assert.equal(reconciled.question.correctChoiceId, 'b');

  // If rustc panics at runtime, reconciles to choice 'd'
  const panicReconciled = reconcilePredictionWithRustc(sampleQuestion, {
    success: false,
    stdout: '',
    stderr: "thread 'main' panicked at src/main.rs:2:5:\nattempt to add with overflow",
  });
  assert.equal(panicReconciled.verified, true);
  assert.equal(panicReconciled.question.expectedOutcome, 'runtime-panic');
  assert.equal(panicReconciled.question.correctChoiceId, 'd');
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


