import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { MASTERY_PREDICT_BANK } from '../../data/masteryBank.ts';
import {
  CAMP_NUANCES,
  CAMP_NUANCE_BY_ID,
  CURATED_BUG_SURGERY,
  CURATED_EXACT_RECALL,
  CURATED_EXPLAIN_WHY,
  CURATED_SPOT_FAULT,
  CURATED_VERDICT_BLITZ,
  CURATED_WRITE_SCRATCH,
} from '../../data/mastery/campChallengeBank.ts';
import { detectForbiddenRustConcepts } from '../specGuard.ts';
import {
  advanceCampAfterRound,
  applyCampSessionToFrontier,
  CAMP_SESSION_ROUNDS,
  computeCampReadiness,
  createInitialCampSession,
  DEFAULT_CAMP_FRONTIER,
  DEFAULT_MASTERY_STATS,
  evaluateExactRecallAnswer,
  getCampRoundDurationSec,
  getDepthTitle,
  planNextCampRound,
  sanitizeCampFrontier,
  synthesizeCombinatorialEdge,
} from '../masteryEngine.ts';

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
