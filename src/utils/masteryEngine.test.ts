import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import { MASTERY_PREDICT_BANK } from '../data/masteryBank.ts';
import {
  CAMP_NUANCES,
  CAMP_NUANCE_BY_ID,
  CURATED_BUG_SURGERY,
  CURATED_EXACT_RECALL,
  CURATED_EXPLAIN_WHY,
  CURATED_SPOT_FAULT,
  CURATED_VERDICT_BLITZ,
  CURATED_WRITE_SCRATCH,
} from '../data/mastery/campChallengeBank.ts';
import { detectForbiddenRustConcepts } from './specGuard.ts';
import {
  buildTaskConceptualNudge,
  computeNextBestAction,
} from './guideMasteryDirective.ts';
import {
  advanceCampAfterRound,
  applyCampSessionToFrontier,
  buildCampDebrief,
  buildSprintDeck,
  CAMP_SESSION_ROUNDS,
  classifyRustcOutcome,
  computeCampReadiness,
  computeSkillMasteryScore,
  computeSprintSummary,
  createInitialCampSession,
  DEFAULT_CAMP_FRONTIER,
  DEFAULT_MASTERY_STATS,
  evaluateExactRecallAnswer,
  evaluatePredictionAnswer,
  filterPredictQuestions,
  finalizeSprintRounds,
  formatCountdown,
  getAvailableSkillsForScope,
  getAvailableTiersForScope,
  getCampRoundDurationSec,
  getDepthTitle,
  getMissedRecallCooldownRemainingMs,
  getWeakMasterySkills,
  isSkillRelevantToLessons,
  MC_ONLY_MASTERY_CAP,
  MISSED_INITIAL_COOLDOWN_MS,
  MISSED_REVIEW_COOLDOWN_MS,
  planNextCampRound,
  rankPredictQuestions,
  reconcileDrillConfigForLessons,
  reconcilePredictFilterState,
  reconcilePredictionWithRustc,
  recordCompletedSprint,
  recordDrillPassOutcome,
  recordMasteryOutcome,
  recordTaskCompletionEvidence,
  resolveNextPredictIndex,
  sanitizeCampFrontier,
  sanitizeMasteryStats,
  synthesizeCombinatorialEdge,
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

  // Record miss -> enters missedQuestionIds -> requires 2 clean recalls to clear spaced queue
  const t0 = 1_700_000_000_000;
  let stats = recordMasteryOutcome(
    DEFAULT_MASTERY_STATS,
    { id: 'q2', skillFocus: 'array-types-bounds' },
    false,
    t0
  );
  assert.equal(stats.totalAnswered, 1);
  assert.equal(stats.totalCorrect, 0);
  assert.deepEqual(stats.missedQuestionIds, ['q2']);
  assert.equal(stats.missedProgress?.q2?.consecutiveCorrect, 0);
  assert.deepEqual(stats.seenQuestionIds, ['q2']);

  // Answering early during 10m cooldown is a warm-up recall ONLY (does NOT advance spaced streak!)
  const earlyAttempt = recordMasteryOutcome(
    stats,
    { id: 'q2', skillFocus: 'array-types-bounds' },
    true,
    t0 + 60_000
  );
  assert.deepEqual(earlyAttempt.missedQuestionIds, ['q2']);
  assert.equal(earlyAttempt.missedProgress?.q2?.consecutiveCorrect, 0);
  assert.equal(earlyAttempt.missedProgress?.q2?.nextReviewAt, t0 + MISSED_INITIAL_COOLDOWN_MS);

  // 1st due spaced recall (after 10m cooldown) advances counter to 1/2 & sets 20m review window
  const t1 = t0 + MISSED_INITIAL_COOLDOWN_MS;
  stats = recordMasteryOutcome(
    stats,
    { id: 'q2', skillFocus: 'array-types-bounds' },
    true,
    t1
  );
  assert.equal(stats.totalAnswered, 2);
  assert.equal(stats.totalCorrect, 1);
  assert.deepEqual(stats.missedQuestionIds, ['q2']);
  assert.equal(stats.missedProgress?.q2?.consecutiveCorrect, 1);
  assert.equal(stats.missedProgress?.q2?.nextReviewAt, t1 + MISSED_REVIEW_COOLDOWN_MS);

  // Answering 20s later (during 20m cooldown) cannot cram-clear q2 from missedQuestionIds
  const cramAttempt = recordMasteryOutcome(
    stats,
    { id: 'q2', skillFocus: 'array-types-bounds' },
    true,
    t1 + 20_000
  );
  assert.deepEqual(cramAttempt.missedQuestionIds, ['q2']);
  assert.equal(cramAttempt.missedProgress?.q2?.consecutiveCorrect, 1);
  assert.equal(cramAttempt.missedProgress?.q2?.nextReviewAt, t1 + MISSED_REVIEW_COOLDOWN_MS);

  // 2nd due spaced recall (after 20m cooldown) clears q2 from missedQuestionIds & missedProgress
  stats = recordMasteryOutcome(
    stats,
    { id: 'q2', skillFocus: 'array-types-bounds' },
    true,
    t1 + MISSED_REVIEW_COOLDOWN_MS
  );
  assert.equal(stats.totalAnswered, 3);
  assert.equal(stats.totalCorrect, 2);
  assert.deepEqual(stats.missedQuestionIds, []);
  assert.equal(stats.missedProgress?.q2, undefined);
  assert.equal(stats.bySkill['array-types-bounds']?.answered, 3);
  assert.equal(stats.bySkill['array-types-bounds']?.correct, 2);
  assert.deepEqual(stats.bySkill['array-types-bounds']?.recentOutcomes, [0, 1, 1]);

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

test('computeSkillMasteryScore weights recent growth higher than early mistakes and decays stale skills after 7 days', () => {
  const now = 1_750_000_000_000;
  const DAY_MS = 24 * 60 * 60 * 1000;

  // 5 early misses followed by 5 recent wins -> lifetime is 50%, recency-weighted Bayesian score rises above lifetime
  const recovering = computeSkillMasteryScore(
    {
      answered: 10,
      correct: 5,
      recentOutcomes: [0, 0, 0, 0, 0, 1, 1, 1, 1, 1],
      lastPracticedAt: now - 1000,
    },
    now
  );
  assert.equal(recovering.lifetimePct, 50);
  assert.ok(
    recovering.effectivePct > 55,
    `Expected recency weighting to reward recent wins above 50% lifetime, got ${recovering.effectivePct}%`
  );
  assert.equal(recovering.isStaleReviewDue, false);

  // A skill aced 28 days ago experiences forgetting decay and flags isStaleReviewDue
  const stale = computeSkillMasteryScore(
    {
      answered: 6,
      correct: 6,
      recentOutcomes: [1, 1, 1, 1, 1, 1],
      drillsPassed: 1,
      lastPracticedAt: now - 28 * DAY_MS,
    },
    now
  );
  assert.equal(stale.lifetimePct, 100);
  assert.equal(stale.isStaleReviewDue, true);
  assert.ok(
    stale.effectivePct < 75 && stale.effectivePct >= 35,
    `Expected forgetting decay between 35% and 75%, got ${stale.effectivePct}%`
  );

  // Stale skill surfaces in getWeakMasterySkills even though lifetime accuracy is 100%
  const staleStats = sanitizeMasteryStats({
    ...DEFAULT_MASTERY_STATS,
    totalAnswered: 6,
    totalCorrect: 6,
    bySkill: {
      'tuple-shape-unit': {
        answered: 6,
        correct: 6,
        recentOutcomes: [1, 1, 1, 1, 1, 1],
        lastPracticedAt: now - 28 * DAY_MS,
      },
    },
  });
  assert.deepEqual(getWeakMasterySkills(staleStats, 2, now), ['tuple-shape-unit']);
});

test('recordDrillPassOutcome credits solved AI drills idempotently and recordTaskCompletionEvidence preserves independent mastery', () => {
  const now = 1_750_000_000_000;
  const drill = {
    mode: 'fix-bug' as const,
    title: 'Fix Mutability Error on Counter',
    explanation: 'Add mut to allow reassignment.',
    lessonIds: [1],
    skillFocus: 'mutability-shadowing' as const,
  };

  // Passing the drill credits solvedDrillIds and bySkill['mutability-shadowing']
  const firstPass = recordDrillPassOutcome(DEFAULT_MASTERY_STATS, drill, now);
  assert.equal(firstPass.newlyCredited, true);
  assert.equal(firstPass.skill, 'mutability-shadowing');
  assert.equal(firstPass.stats.solvedDrillIds?.length, 1);
  assert.equal(firstPass.stats.bySkill['mutability-shadowing']?.drillsPassed, 1);
  assert.equal(firstPass.stats.bySkill['mutability-shadowing']?.correct, 1);
  assert.deepEqual(firstPass.stats.bySkill['mutability-shadowing']?.recentOutcomes, [1]);

  // Re-running the same solved drill is idempotent (no duplicate credit)
  const duplicatePass = recordDrillPassOutcome(firstPass.stats, drill, now + 5000);
  assert.equal(duplicatePass.newlyCredited, false);
  assert.equal(duplicatePass.stats.solvedDrillIds?.length, 1);
  assert.equal(duplicatePass.stats.bySkill['mutability-shadowing']?.drillsPassed, 1);

  // Task independence evidence never downgrades an earned 'independent' pass to 'manual'
  let taskStats = recordTaskCompletionEvidence(duplicatePass.stats, 'l1-t1', {
    independence: 'independent',
    attempts: 1,
    hintsUsed: 0,
    completedAt: now,
  });
  assert.equal(taskStats.taskMastery?.['l1-t1']?.independence, 'independent');

  taskStats = recordTaskCompletionEvidence(taskStats, 'l1-t1', {
    independence: 'manual',
    attempts: 0,
    hintsUsed: 0,
    completedAt: now + 1000,
  });
  assert.equal(taskStats.taskMastery?.['l1-t1']?.independence, 'independent');

  // Hint-assisted pass can upgrade to independent when solved cleanly later
  let upgraded = recordTaskCompletionEvidence(DEFAULT_MASTERY_STATS, 'l1-t2', {
    independence: 'hint-assisted',
    attempts: 3,
    hintsUsed: 1,
    completedAt: now,
  });
  assert.equal(upgraded.taskMastery?.['l1-t2']?.independence, 'hint-assisted');
  upgraded = recordTaskCompletionEvidence(upgraded, 'l1-t2', {
    independence: 'independent',
    attempts: 1,
    hintsUsed: 0,
    completedAt: now + 2000,
  });
  assert.equal(upgraded.taskMastery?.['l1-t2']?.independence, 'independent');
});

test('computeNextBestAction prioritizes due misses, weak skills, incomplete tasks, mastery bridge, next lesson, and sprint', () => {
  const now = 1_750_000_000_000;
  const lesson1 = DEFAULT_LESSONS[0];

  // 1. Fresh learner -> continue Step 1 of active lesson
  const freshAction = computeNextBestAction({
    lessons: DEFAULT_LESSONS,
    activeLessonId: 1,
    completedLessons: [],
    completedTaskIds: [],
    errorCountsByLesson: {},
    masteryStats: DEFAULT_MASTERY_STATS,
    now,
  });
  assert.equal(freshAction?.kind, 'continue-task');
  assert.equal(freshAction?.taskId, lesson1.miniTasks[0].id);

  // 2. Due missed question (past 10m cooldown) jumps to top priority
  const withDueMiss = recordMasteryOutcome(
    DEFAULT_MASTERY_STATS,
    { id: MASTERY_PREDICT_BANK[0].id, skillFocus: MASTERY_PREDICT_BANK[0].skillFocus },
    false,
    now - 15 * 60 * 1000
  );
  const missAction = computeNextBestAction({
    lessons: DEFAULT_LESSONS,
    activeLessonId: 1,
    completedLessons: [],
    completedTaskIds: [],
    errorCountsByLesson: {},
    masteryStats: withDueMiss,
    now,
  });
  assert.equal(missAction?.kind, 'review-missed');
  assert.equal(missAction?.missedOnly, true);

  // 3. All tasks of Lesson 1 verified by rustc, not yet verified in Predict -> Mastery Bridge
  const lesson1TaskIds = lesson1.miniTasks.map((t) => t.id);
  let l1GuidedStats = DEFAULT_MASTERY_STATS;
  for (const tid of lesson1TaskIds) {
    l1GuidedStats = recordTaskCompletionEvidence(l1GuidedStats, tid, {
      independence: 'independent',
      attempts: 1,
      hintsUsed: 0,
      completedAt: now,
      verifiedRevision: 2,
    });
  }
  const bridgeAction = computeNextBestAction({
    lessons: DEFAULT_LESSONS,
    activeLessonId: 1,
    completedLessons: [],
    completedTaskIds: lesson1TaskIds,
    errorCountsByLesson: {},
    masteryStats: l1GuidedStats,
    now,
  });
  assert.equal(bridgeAction?.kind, 'verify-lesson-mastery');
  assert.equal(bridgeAction?.lessonId, 1);

  // 3b. Failing a Lesson 1 Predict check (even while miss is on 10m cooldown) must NEVER unlock next-lesson:
  const lesson1Predicts = MASTERY_PREDICT_BANK.filter((q) => q.lessons.includes(1));
  const lesson1Predict = lesson1Predicts[0];
  const failedFromCold = recordMasteryOutcome(
    l1GuidedStats,
    lesson1Predict,
    false,
    now - 60_000 // still within 10m cooldown, so not yet due for review-missed
  );
  assert.deepEqual(failedFromCold.passedQuestionIds, []);
  const coldFailAction = computeNextBestAction({
    lessons: DEFAULT_LESSONS,
    activeLessonId: 1,
    completedLessons: [],
    completedTaskIds: lesson1TaskIds,
    errorCountsByLesson: {},
    masteryStats: failedFromCold,
    now,
  });
  assert.equal(coldFailAction?.kind, 'reinforce-skill');

  //   (ii) Even if the skill is still >= 80% overall, an unresolved miss blocks Lesson 2 unlock
  const failedWhileSkillStrong = {
    ...failedFromCold,
    bySkill: {
      ...failedFromCold.bySkill,
      [lesson1Predict.skillFocus]: {
        answered: 10,
        correct: 9,
        drillsPassed: 3,
        distinctPassedIds: ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'drill:1', 'drill:2', 'drill:3'],
        recentSamples: [
          { ok: 1 as const, w: 1.6, itemId: 'q1' },
          { ok: 1 as const, w: 1.6, itemId: 'q2' },
          { ok: 1 as const, w: 1.6, itemId: 'q3' },
          { ok: 1 as const, w: 1.6, itemId: 'q4' },
          { ok: 1 as const, w: 1.6, itemId: 'q5' },
          { ok: 1 as const, w: 1.6, itemId: 'q6' },
          { ok: 1 as const, w: 2.0, itemId: 'drill:1' },
          { ok: 1 as const, w: 2.0, itemId: 'drill:2' },
          { ok: 1 as const, w: 2.0, itemId: 'drill:3' },
          { ok: 0 as const, w: 1.0, itemId: lesson1Predict.id },
        ],
        lastPracticedAt: now - 60_000,
      },
    },
  };
  const retryAction = computeNextBestAction({
    lessons: DEFAULT_LESSONS,
    activeLessonId: 1,
    completedLessons: [],
    completedTaskIds: lesson1TaskIds,
    errorCountsByLesson: {},
    masteryStats: failedWhileSkillStrong,
    now,
  });
  assert.equal(retryAction?.kind, 'review-missed');
  assert.equal(retryAction?.lessonId, 1);

  // 4. Once Lesson 1 satisfies its full v4 Mastery Gate (Predict + >= 80% skill + coding drill) -> recommends Lesson 2
  let l1FullStats = l1GuidedStats;
  const touchedSkills = new Set<typeof lesson1.primarySkill>([lesson1.primarySkill]);
  for (const q of lesson1Predicts.slice(0, 2)) {
    l1FullStats = recordMasteryOutcome(l1FullStats, q, true, now);
    touchedSkills.add(q.skillFocus);
  }
  for (const sk of touchedSkills) {
    for (let i = 1; i <= 4; i++) {
      l1FullStats = recordMasteryOutcome(
        l1FullStats,
        { id: `l1-proof-${sk}-${i}`, skillFocus: sk, difficulty: 'edge-case' },
        true,
        now
      );
    }
  }
  l1FullStats = recordDrillPassOutcome(
    l1FullStats,
    {
      mode: 'scratch-challenge',
      title: 'L1 Gate Drill',
      lessonIds: [1],
      difficulty: 'edge-case',
      skillFocus: lesson1.primarySkill,
    },
    now
  ).stats;

  const nextLessonAction = computeNextBestAction({
    lessons: DEFAULT_LESSONS,
    activeLessonId: 1,
    completedLessons: [1],
    completedTaskIds: lesson1TaskIds,
    errorCountsByLesson: {},
    masteryStats: l1FullStats,
    now,
  });
  assert.equal(nextLessonAction?.kind, 'next-lesson');
  assert.equal(nextLessonAction?.lessonId, 2);

  // 5. Stage-1 conceptual nudge gives a spec cue without copying the raw task hint verbatim
  const fixTask = lesson1.miniTasks.find((t) => t.level === 'Fix the Error')!;
  const nudge = buildTaskConceptualNudge(fixTask, lesson1);
  assert.ok(nudge.includes(lesson1.sections[0]));
  assert.notEqual(nudge, fixTask.hint);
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

test('Mastery rigor: Bayesian shrinkage, weighted anti-farming, stability-scaled decay floor, coding-proof 85% MC cap, and task coupling', () => {
  const now = 1_750_000_000_000;
  const DAY_MS = 24 * 60 * 60 * 1000;

  // 1. Small-sample Bayesian shrinkage: 1/1 standard MC guess scores 50% (NOT 100%) and stays weak
  const oneWin = recordMasteryOutcome(
    DEFAULT_MASTERY_STATS,
    { id: 'q-std-1', skillFocus: 'unicode-scalars', difficulty: 'standard' },
    true,
    now
  );
  const oneWinScore = computeSkillMasteryScore(oneWin.bySkill['unicode-scalars'], now);
  assert.equal(oneWinScore.effectivePct, 50);
  assert.deepEqual(getWeakMasterySkills(oneWin, 2, now), ['unicode-scalars']);

  // 2. Anti-farming guard: repeating the EXACT same easy question 6 times cannot inflate mastery to 100%
  let farmed = oneWin;
  for (let i = 0; i < 5; i++) {
    farmed = recordMasteryOutcome(
      farmed,
      { id: 'q-std-1', skillFocus: 'unicode-scalars', difficulty: 'standard' },
      true,
      now + (i + 1) * 5_000
    );
  }
  const farmedScore = computeSkillMasteryScore(farmed.bySkill['unicode-scalars'], now + 30_000);
  assert.equal(farmedScore.distinctItemsPassed, 1);
  assert.ok(
    farmedScore.effectivePct <= 60,
    `Expected repeated farming of 1 question to stay <= 60%, got ${farmedScore.effectivePct}%`
  );

  // 2b. Non-consecutive repeat pass must NEVER lower mastery score (no double-discounting paradox)
  const twoDistinct = recordMasteryOutcome(
    oneWin,
    { id: 'q-std-2', skillFocus: 'unicode-scalars', difficulty: 'standard' },
    true,
    now + 60_000
  );
  const beforeRepeat = computeSkillMasteryScore(twoDistinct.bySkill['unicode-scalars'], now + 60_000);
  const afterRepeat = recordMasteryOutcome(
    twoDistinct,
    { id: 'q-std-1', skillFocus: 'unicode-scalars', difficulty: 'standard' },
    true,
    now + 120_000
  );
  const afterRepeatScore = computeSkillMasteryScore(afterRepeat.bySkill['unicode-scalars'], now + 120_000);
  assert.ok(
    afterRepeatScore.effectivePct >= beforeRepeat.effectivePct,
    `Answering a repeated question correctly must not lower mastery (${beforeRepeat.effectivePct}% -> ${afterRepeatScore.effectivePct}%)`
  );

  // 3. Difficulty & modality weighting: spec-deep-dive + scratch drill outweighs standard MC
  const hardScore = computeSkillMasteryScore(
    {
      answered: 2,
      correct: 2,
      drillsPassed: 1,
      distinctPassedIds: ['q-deep-1', 'drill:scratch-1'],
      recentSamples: [
        { ok: 1, w: 1.6, itemId: 'q-deep-1', modality: 'predict' },
        { ok: 1, w: 2.0, itemId: 'drill:scratch-1', modality: 'scratch-challenge' },
      ],
      lastPracticedAt: now,
    },
    now
  );
  const easyScore = computeSkillMasteryScore(
    {
      answered: 2,
      correct: 2,
      distinctPassedIds: ['q-std-1', 'q-std-2'],
      recentSamples: [
        { ok: 1, w: 1.0, itemId: 'q-std-1', modality: 'predict' },
        { ok: 1, w: 1.0, itemId: 'q-std-2', modality: 'predict' },
      ],
      lastPracticedAt: now,
    },
    now
  );
  assert.ok(
    hardScore.effectivePct > easyScore.effectivePct,
    `Expected hard drill+deep-dive (${hardScore.effectivePct}%) > 2 standard MC (${easyScore.effectivePct}%)`
  );

  // 4. MC-only ceiling: acing 10 distinct hard Predict questions with 0 drills & 0 independent tasks caps at 85%
  let mcOnlyStats = DEFAULT_MASTERY_STATS;
  for (let i = 1; i <= 10; i++) {
    mcOnlyStats = recordMasteryOutcome(
      mcOnlyStats,
      { id: `q-deep-${i}`, skillFocus: 'numeric-overflow-casts', difficulty: 'spec-deep-dive' },
      true,
      now + i * 1000
    );
  }
  const mcOnlyScore = computeSkillMasteryScore(
    mcOnlyStats.bySkill['numeric-overflow-casts'],
    now + 20_000
  );
  assert.equal(mcOnlyScore.effectivePct, MC_ONLY_MASTERY_CAP);
  assert.equal(mcOnlyScore.cappedByMcOnly, true);

  // Passing 1 coding drill (or independent task) breaks the 85% cap cleanly into 90%+ Mastered!
  const withDrill = recordDrillPassOutcome(
    mcOnlyStats,
    {
      mode: 'scratch-challenge',
      title: 'Safe Saturating Cast Pipeline',
      lessonIds: [6],
      skillFocus: 'numeric-overflow-casts',
      difficulty: 'spec-deep-dive',
    },
    now + 30_000
  );
  const unlockedScore = computeSkillMasteryScore(
    withDrill.stats.bySkill['numeric-overflow-casts'],
    now + 30_000
  );
  assert.equal(unlockedScore.cappedByMcOnly, false);
  assert.ok(
    unlockedScore.effectivePct >= 90,
    `Expected coding drill to unlock >= 90% mastery, got ${unlockedScore.effectivePct}%`
  );
  assert.equal(unlockedScore.tier, 'mastered');

  // 5. Guided task coupling: independent tasks build skill mastery directly & unlock coding proof,
  //    while manual checkbox toggles add ZERO inflation!
  const manualOnly = recordTaskCompletionEvidence(
    DEFAULT_MASTERY_STATS,
    'l1-t1',
    { independence: 'manual', attempts: 0, hintsUsed: 0, completedAt: now },
    1
  );
  assert.equal(manualOnly.bySkill['mutability-shadowing'], undefined);

  let taskCoupled = recordTaskCompletionEvidence(
    DEFAULT_MASTERY_STATS,
    'l1-t1',
    { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: now },
    1
  );
  taskCoupled = recordTaskCompletionEvidence(
    taskCoupled,
    'l1-t2',
    { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: now + 1000 },
    1
  );
  const taskCoupledScore = computeSkillMasteryScore(
    taskCoupled.bySkill['mutability-shadowing'],
    now + 2000
  );
  assert.equal(taskCoupledScore.independentTasksPassed, 2);
  assert.equal(taskCoupledScore.cappedByMcOnly, false);
  assert.ok(taskCoupledScore.effectivePct >= 60);

  // 6. Stability-scaled half-life & realistic 0.30 retention floor after 2 years untouched
  const lightPracticed = computeSkillMasteryScore(
    {
      answered: 1,
      correct: 1,
      distinctPassedIds: ['q1'],
      recentSamples: [{ ok: 1, w: 1.0, itemId: 'q1' }],
      lastPracticedAt: now - 25 * DAY_MS,
    },
    now
  );
  const deeplyPracticed = computeSkillMasteryScore(
    {
      answered: 8,
      correct: 8,
      drillsPassed: 3,
      independentTasksPassed: 2,
      distinctPassedIds: ['q1', 'q2', 'q3', 'q4', 'q5', 'd1', 'd2', 'd3'],
      recentSamples: [
        { ok: 1, w: 1.6, itemId: 'q1' },
        { ok: 1, w: 1.6, itemId: 'q2' },
        { ok: 1, w: 1.6, itemId: 'q3' },
        { ok: 1, w: 2.0, itemId: 'd1' },
        { ok: 1, w: 2.0, itemId: 'd2' },
        { ok: 1, w: 2.0, itemId: 'd3' },
      ],
      lastPracticedAt: now - 25 * DAY_MS,
    },
    now
  );
  assert.ok(deeplyPracticed.halfLifeDays > lightPracticed.halfLifeDays);
  assert.ok(deeplyPracticed.retentionFactor > lightPracticed.retentionFactor);

  // After 2 full years untouched, retention decays down toward ~0.30 (NOT stuck at 0.60!)
  const twoYearsDormant = computeSkillMasteryScore(
    {
      answered: 8,
      correct: 8,
      drillsPassed: 2,
      distinctPassedIds: ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'd1', 'd2'],
      recentSamples: [
        { ok: 1, w: 1.6, itemId: 'q1' },
        { ok: 1, w: 1.6, itemId: 'q2' },
        { ok: 1, w: 2.0, itemId: 'd1' },
        { ok: 1, w: 2.0, itemId: 'd2' },
      ],
      lastPracticedAt: now - 730 * DAY_MS,
    },
    now
  );
  assert.ok(
    twoYearsDormant.effectivePct <= 35,
    `Expected 2-year dormant skill to decay near 30% floor, got ${twoYearsDormant.effectivePct}%`
  );

  // 7. Cooldown remaining helper reports accurate ms and sanitizeMasteryStats round-trips new fields cleanly
  const missed = recordMasteryOutcome(
    DEFAULT_MASTERY_STATS,
    { id: 'q-miss-1', skillFocus: 'array-types-bounds' },
    false,
    now
  );
  assert.equal(
    getMissedRecallCooldownRemainingMs(missed, 'q-miss-1', now + 60_000),
    MISSED_INITIAL_COOLDOWN_MS - 60_000
  );
  const roundTripped = sanitizeMasteryStats(withDrill.stats);
  assert.ok((roundTripped.bySkill['numeric-overflow-casts']?.recentSamples?.length ?? 0) > 0);
  assert.ok((roundTripped.bySkill['numeric-overflow-casts']?.distinctPassedIds?.length ?? 0) >= 10);
});

test('Curated Training Camp multi-format challenge bank invariants: zero forbidden syntax, valid fault lines, and full nuance coverage', () => {
  assert.equal(CAMP_NUANCES.length, 18);
  const allChallenges = [
    ...CURATED_VERDICT_BLITZ,
    ...CURATED_EXACT_RECALL,
    ...CURATED_SPOT_FAULT,
    ...CURATED_EXPLAIN_WHY,
  ];
  assert.ok(allChallenges.length >= 34);

  const ids = new Set<string>();
  const lessonsCovered = new Set<number>();

  for (const item of allChallenges) {
    assert.equal(ids.has(item.id), false, `Duplicate camp challenge id: ${item.id}`);
    ids.add(item.id);

    assert.ok(CAMP_NUANCE_BY_ID[item.nuanceId], `Unknown nuanceId ${item.nuanceId} in ${item.id}`);
    const violations = detectForbiddenRustConcepts(item.code);
    assert.deepEqual(
      violations,
      [],
      `Challenge ${item.id} uses forbidden beginner syntax: ${violations.map((v) => v.concept).join(', ')}`
    );

    assert.ok(item.lessons.length >= 1, `Challenge ${item.id} must map to >= 1 lesson`);
    for (const lid of item.lessons) {
      assert.ok(lid >= 1 && lid <= DEFAULT_LESSONS.length, `Invalid lessonId ${lid} in ${item.id}`);
      lessonsCovered.add(lid);
    }

    if (item.format === 'exact-recall') {
      assert.ok(item.expectedStdout.trim().length > 0, `Empty expectedStdout in ${item.id}`);
    } else if (item.format === 'spot-fault') {
      const lineCount = item.code.split('\n').length;
      assert.ok(
        item.faultLine >= 1 && item.faultLine <= lineCount,
        `faultLine ${item.faultLine} out of range (1..${lineCount}) in ${item.id}`
      );
    } else if (item.format === 'explain-why') {
      assert.ok(item.canonicalRule.trim().length > 20, `Short canonicalRule in ${item.id}`);
      assert.ok(item.requiredConcepts.length >= 2, `Need >= 2 requiredConcepts in ${item.id}`);
    }
  }

  assert.deepEqual(
    [...lessonsCovered].sort((a, b) => a - b),
    DEFAULT_LESSONS.map((l) => l.id)
  );

  const allCodingDrills = [...CURATED_BUG_SURGERY, ...CURATED_WRITE_SCRATCH];
  assert.ok(allCodingDrills.length >= 12);
  for (const item of allCodingDrills) {
    assert.equal(ids.has(item.id), false, `Duplicate coding drill id: ${item.id}`);
    ids.add(item.id);
    assert.ok(CAMP_NUANCE_BY_ID[item.nuanceId], `Unknown nuanceId ${item.nuanceId} in ${item.id}`);
    assert.ok(item.drill.starterCode && item.drill.starterCode.includes('fn main()'));
    assert.ok((item.drill.requirements?.length ?? 0) >= 2);
    const violations = detectForbiddenRustConcepts(item.drill.starterCode!);
    assert.deepEqual(
      violations,
      [],
      `Coding drill ${item.id} uses forbidden beginner syntax: ${violations.map((v) => v.concept).join(', ')}`
    );
  }
});

test('evaluateExactRecallAnswer normalizes harmless comma/space formatting while enforcing exact values & 1-tuple commas', () => {
  assert.equal(evaluateExactRecallAnswer('254 -2', '254 -2').passed, true);
  assert.equal(evaluateExactRecallAnswer('  254   -2 \n', '254 -2').passed, true);
  assert.equal(evaluateExactRecallAnswer('(3,14)', '(3, 14)').passed, true);
  assert.equal(evaluateExactRecallAnswer('[4,9,4]', '[4, 9, 4]').passed, true);
  assert.equal(evaluateExactRecallAnswer('(true,)', '(true,)').passed, true);

  // Strictness checks
  assert.equal(evaluateExactRecallAnswer('(true)', '(true,)').passed, false);
  assert.equal(evaluateExactRecallAnswer('254 2', '254 -2').passed, false);
  assert.equal(evaluateExactRecallAnswer('', '254 -2').passed, false);
  assert.equal(evaluateExactRecallAnswer('   ', '0').passed, false);
});

test('Training Camp Examiner engine: 7-round 6-format circuit, Verdict->Exact escalation, lock-on miss press, Nuance Ledger, and unbounded Frontier', () => {
  const now = 1_750_000_000_000;

  // 1. Fresh learner starts at Frontier Depth 1 with 0/12 proven nuances and an explicit Examiner Opening Want
  const freshReadiness = computeCampReadiness({
    stats: DEFAULT_MASTERY_STATS,
    frontier: DEFAULT_CAMP_FRONTIER,
    completedLessons: [],
    errorCountsByLesson: {},
    allQuestions: MASTERY_PREDICT_BANK,
    now,
  });
  assert.equal(freshReadiness.startingDepth, 1);
  assert.equal(freshReadiness.provenNuancesCount, 0);
  assert.equal(freshReadiness.totalNuancesCount, 18);
  assert.ok(freshReadiness.examinerOpeningWant.length > 15);

  const baseSession = createInitialCampSession(1, DEFAULT_CAMP_FRONTIER);
  assert.equal(baseSession.totalRounds, CAMP_SESSION_ROUNDS);
  assert.equal(CAMP_SESSION_ROUNDS, 7);

  // 2. Round 1 starts with Verdict Blitz; passing it sets unverifiedPassNuanceId so Round 2 (Exact Recall) presses that EXACT nuance!
  const r1Plan = planNextCampRound(baseSession, {
    stats: DEFAULT_MASTERY_STATS,
    activeLessonId: 1,
    completedLessons: [],
    errorCountsByLesson: {},
    allQuestions: MASTERY_PREDICT_BANK,
    now,
  });
  assert.equal(r1Plan.kind, 'verdict-blitz');
  assert.ok(r1Plan.fallbackChallenge?.format === 'verdict-blitz');

  const afterR1Pass = advanceCampAfterRound(
    baseSession,
    {
      roundNumber: 1,
      kind: 'verdict-blitz',
      nuanceId: 'char-u8-vs-u32',
      title: 'u8 vs u32 as char',
      skillFocus: 'unicode-scalars',
      lessonIds: [3, 6],
      difficulty: 'edge-case',
      passed: true,
      timedOut: false,
      elapsedSec: 9,
    },
    { challengeId: 'camp-vb-u32-char' }
  );
  assert.equal(afterR1Pass.nextState.unverifiedPassNuanceId, 'char-u8-vs-u32');

  const r2Press = planNextCampRound(afterR1Pass.nextState, {
    stats: DEFAULT_MASTERY_STATS,
    activeLessonId: 1,
    completedLessons: [1, 3, 6],
    errorCountsByLesson: {},
    allQuestions: MASTERY_PREDICT_BANK,
    now,
  });
  assert.equal(r2Press.kind, 'exact-recall');
  assert.equal(r2Press.nuanceId, 'char-u8-vs-u32');
  assert.match(r2Press.examinerIntent, /zero choices/i);

  // 3. Missing Round 1 locks onto that exact nuance so Round 2 presses it via Exact Recall (and Round 3 via Bug Surgery if missed again)
  const afterR1Miss = advanceCampAfterRound(
    baseSession,
    {
      roundNumber: 1,
      kind: 'verdict-blitz',
      nuanceId: 'short-circuit-vs-bitwise',
      title: 'Eager & Panic',
      skillFocus: 'operators-precedence-logic',
      lessonIds: [1, 5, 8],
      difficulty: 'spec-deep-dive',
      passed: false,
      timedOut: false,
      elapsedSec: 15,
    },
    { challengeId: 'camp-vb-short-circuit-array' }
  );
  assert.equal(afterR1Miss.nextState.lockedNuanceId, 'short-circuit-vs-bitwise');
  const r2LockOn = planNextCampRound(afterR1Miss.nextState, {
    stats: DEFAULT_MASTERY_STATS,
    activeLessonId: 1,
    completedLessons: [1, 5, 8],
    errorCountsByLesson: {},
    allQuestions: MASTERY_PREDICT_BANK,
    now,
  });
  assert.equal(r2LockOn.kind, 'exact-recall');
  assert.equal(r2LockOn.nuanceId, 'short-circuit-vs-bitwise');
  assert.match(r2LockOn.examinerIntent, /Pressing your miss/i);

  // 4. All 6 formats appear across the 7-round circuit
  const plannedKinds: string[] = [];
  let walkState = createInitialCampSession(2, DEFAULT_CAMP_FRONTIER);
  for (let i = 0; i < CAMP_SESSION_ROUNDS; i++) {
    const plan = planNextCampRound(walkState, {
      stats: DEFAULT_MASTERY_STATS,
      activeLessonId: 2,
      completedLessons: [1, 2, 3, 4, 5, 6, 7, 8],
      errorCountsByLesson: {},
      allQuestions: MASTERY_PREDICT_BANK,
      now,
    });
    plannedKinds.push(plan.kind);
    walkState = advanceCampAfterRound(walkState, {
      roundNumber: plan.roundNumber,
      kind: plan.kind,
      nuanceId: plan.nuanceId,
      title: `Round ${plan.roundNumber}`,
      skillFocus:
        plan.drillConfig.skillFocus !== 'auto'
          ? plan.drillConfig.skillFocus
          : 'compound-nesting',
      lessonIds: plan.drillConfig.lessonIds,
      difficulty: plan.drillConfig.difficulty,
      passed: true,
      timedOut: false,
      elapsedSec: 18,
    }).nextState;
  }
  assert.deepEqual(plannedKinds, [
    'verdict-blitz',
    'exact-recall',
    'bug-surgery',
    'spot-fault',
    'explain-why',
    'write-scratch',
    'exact-recall',
  ]);

  // 5. Nuance Ledger strictness: Verdict Blitz pass alone does NOT mark a nuance proven; active proof DOES; miss revokes it into shakyNuances
  let ledgerSession = createInitialCampSession(1, DEFAULT_CAMP_FRONTIER);
  ledgerSession = advanceCampAfterRound(ledgerSession, {
    roundNumber: 1,
    kind: 'verdict-blitz',
    nuanceId: 'shadowing-vs-mut',
    title: 'Verdict only',
    skillFocus: 'mutability-shadowing',
    lessonIds: [1],
    difficulty: 'standard',
    passed: true,
    timedOut: false,
    elapsedSec: 8,
  }).nextState;
  ledgerSession = advanceCampAfterRound(ledgerSession, {
    roundNumber: 2,
    kind: 'exact-recall',
    nuanceId: 'int-wrap-truncation',
    title: 'Active trace',
    skillFocus: 'numeric-overflow-casts',
    lessonIds: [2, 6],
    difficulty: 'spec-deep-dive',
    passed: true,
    timedOut: false,
    elapsedSec: 19,
  }).nextState;
  ledgerSession = advanceCampAfterRound(ledgerSession, {
    roundNumber: 3,
    kind: 'spot-fault',
    nuanceId: 'char-u8-vs-u32',
    title: 'Missed fault',
    skillFocus: 'unicode-scalars',
    lessonIds: [3, 6],
    difficulty: 'edge-case',
    passed: false,
    timedOut: false,
    elapsedSec: 16,
  }).nextState;
  const ledgerTransition = applyCampSessionToFrontier(DEFAULT_CAMP_FRONTIER, ledgerSession);
  assert.equal(ledgerTransition.nextFrontier.provenNuances.includes('shadowing-vs-mut'), false);
  assert.equal(ledgerTransition.nextFrontier.provenNuances.includes('int-wrap-truncation'), true);
  assert.equal(ledgerTransition.nextFrontier.shakyNuances.includes('char-u8-vs-u32'), true);

  // 6. Finite 7-round sessions advance persistent Frontier unboundedly (D1 -> D7)
  let frontier = DEFAULT_CAMP_FRONTIER;
  const fullKinds = [
    'verdict-blitz',
    'exact-recall',
    'bug-surgery',
    'spot-fault',
    'explain-why',
    'write-scratch',
    'exact-recall',
  ] as const;
  for (let sess = 0; sess < 6; sess++) {
    let state = createInitialCampSession(frontier.frontierDepth, frontier);
    let completed = false;
    for (let r = 0; r < CAMP_SESSION_ROUNDS; r++) {
      const step = advanceCampAfterRound(
        state,
        {
          roundNumber: r + 1,
          kind: fullKinds[r],
          nuanceId: CAMP_NUANCES[(sess + r) % CAMP_NUANCES.length].id,
          title: `S${sess + 1}-R${r + 1}`,
          skillFocus: 'operators-precedence-logic',
          lessonIds: [7, 8],
          difficulty: 'spec-deep-dive',
          passed: true,
          timedOut: false,
          elapsedSec: 15,
        },
        { combinationSignature: `S${sess}-R${r}` }
      );
      state = step.nextState;
      completed = step.isComplete;
      assert.equal(completed, r === CAMP_SESSION_ROUNDS - 1);
    }
    const transition = applyCampSessionToFrontier(frontier, state);
    assert.equal(transition.delta, 'advanced');
    assert.equal(transition.nextDepth, frontier.frontierDepth + 1);
    frontier = transition.nextFrontier;
  }
  assert.equal(frontier.frontierDepth, 7);
  assert.equal(frontier.sessionsCompleted, 6);
  assert.equal(getDepthTitle(frontier.frontierDepth), 'Deep Edge · D7');

  // 7. Combinatorial edge generator produces 20 unique non-repeating combinations across 2-4 concepts
  const seenSigs = new Set<string>();
  const usedList: string[] = [];
  for (let i = 0; i < 20; i++) {
    const combo = synthesizeCombinatorialEdge({
      roundIndex: i,
      depth: 2 + Math.floor(i / 4),
      anchorSkill: 'numeric-overflow-casts',
      usedSignatures: usedList,
    });
    assert.equal(seenSigs.has(combo.signature), false, `Repeated combo signature ${combo.signature}`);
    seenSigs.add(combo.signature);
    usedList.push(combo.signature);
  }
  assert.equal(seenSigs.size, 20);

  // 8. Rough full session (< 3/7) recalibrates Frontier down by 1; sanitizeCampFrontier handles invalid storage
  let roughState = createInitialCampSession(frontier.frontierDepth, frontier);
  for (let r = 0; r < CAMP_SESSION_ROUNDS; r++) {
    roughState = advanceCampAfterRound(roughState, {
      roundNumber: r + 1,
      kind: fullKinds[r],
      title: `Rough-${r + 1}`,
      skillFocus: 'array-types-bounds',
      lessonIds: [5],
      difficulty: 'spec-deep-dive',
      passed: r === 0,
      timedOut: false,
      elapsedSec: 20,
    }).nextState;
  }
  const recal = applyCampSessionToFrontier(frontier, roughState);
  assert.equal(recal.delta, 'recalibrated');
  assert.equal(recal.nextDepth, 6);

  const sanitized = sanitizeCampFrontier({
    frontierDepth: -4,
    sessionsCompleted: 'bad',
    provenNuances: ['shadowing-vs-mut', 'fake-nuance'],
    shakyNuances: ['shadowing-vs-mut', 'char-u8-vs-u32'],
    recentComboSignatures: ['L1+6:A2', ''],
  });
  assert.equal(sanitized.frontierDepth, 1);
  assert.deepEqual(sanitized.provenNuances, ['shadowing-vs-mut']);
  assert.deepEqual(sanitized.shakyNuances, ['char-u8-vs-u32']);
  assert.deepEqual(sanitized.recentComboSignatures, ['L1+6:A2']);

  // 9. Timers tighten cleanly with depth while respecting safe floors
  assert.ok(getCampRoundDurationSec('verdict-blitz', 7) < getCampRoundDurationSec('verdict-blitz', 1));
  assert.ok(getCampRoundDurationSec('exact-recall', 10) >= 24);
  assert.ok(getCampRoundDurationSec('write-scratch', 10) >= 110);

  // 10. IEEE 754 Predict questions balance correctChoiceId across 'a', 'b', 'c', and 'd'
  const ieeeQuestions = MASTERY_PREDICT_BANK.filter((q) => q.id.startsWith('pred-ieee754-'));
  assert.equal(ieeeQuestions.length, 18);
  const choiceDistribution = new Set(ieeeQuestions.map((q) => q.correctChoiceId));
  assert.deepEqual([...choiceDistribution].sort(), ['a', 'b', 'c', 'd']);
});







