import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSkillMasteryScore,
  computeSprintSummary,
  DEFAULT_MASTERY_STATS,
  formatCountdown,
  getMissedRecallCooldownRemainingMs,
  getWeakMasterySkills,
  MC_ONLY_MASTERY_CAP,
  MISSED_INITIAL_COOLDOWN_MS,
  MISSED_REVIEW_COOLDOWN_MS,
  reconcilePredictionWithRustc,
  recordCompletedSprint,
  recordDrillPassOutcome,
  recordMasteryOutcome,
  recordTaskCompletionEvidence,
  sanitizeMasteryStats,
} from '../masteryEngine.ts';
import type { PredictQuestion, SprintRoundResult } from '../../types/workbench.ts';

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
