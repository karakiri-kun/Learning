import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_LESSONS } from './curriculum.ts';
import {
  ALL_CURATED_CODING_DRILLS,
  pickCuratedOfflineDrill,
} from './mastery/camp/campCuratedCodingDrills.ts';
import {
  CURATED_EXACT_RECALL,
  CURATED_EXPLAIN_WHY,
  CURATED_SPOT_FAULT,
  CURATED_VERDICT_BLITZ,
} from './mastery/campChallengeBank.ts';
import { MASTERY_PREDICT_BANK } from './masteryBank.ts';
import {
  MICRO_SKILL_GRAPH,
  getMicroSkillById,
} from './microSkillGraph.ts';
import {
  getProblemBankStats,
  PROBLEM_BANK_RECORDS,
} from './problemBankDb.ts';
import { resolveQuestionMicroSkill } from '../utils/mastery/microSkillBackfill.ts';
import {
  DEFAULT_MASTERY_STATS,
  evaluateCurriculumGates,
  filterPredictQuestions,
  rankPredictQuestions,
  recordDrillPassOutcome,
  recordMasteryOutcome,
  recordTaskCompletionEvidence,
} from '../utils/masteryEngine.ts';
import {
  buildJourneyStages,
  computeMasteryGateDirective,
} from '../utils/guideMasteryDirective.ts';

test('Every atomic micro-skill (KC 1.1..KC 14.3) has self-contained guided tasks, Predict items, and curated rustc coding drills', () => {
  const stats = getProblemBankStats();
  assert.equal(stats.totalMicroSkills, 42);
  assert.equal(stats.byModality['guided-task'], 42);
  assert.equal(stats.byModality['predict-rustc'], 94);
  assert.equal(stats.byModality['coding-drill'], 60);
  assert.equal(stats.byModality['camp-diagnostic'], 64);
  assert.equal(stats.totalProblems, 260);

  for (const kc of MICRO_SKILL_GRAPH) {
    const kcTotal = stats.byMicroSkill[kc.id];
    assert.ok(
      kcTotal >= 4,
      `Atomic micro-skill ${kc.code} (${kc.id}) must have at least 4 indexed problem bank items, found ${kcTotal}`
    );

    const guidedTasks = PROBLEM_BANK_RECORDS.filter(
      (rec) => rec.microSkillId === kc.id && rec.modality === 'guided-task'
    );
    assert.equal(guidedTasks.length, 1, `Expected 1 guided task for ${kc.id}`);

    const codingDrills = PROBLEM_BANK_RECORDS.filter(
      (rec) =>
        rec.microSkillId === kc.id &&
        rec.modality === 'coding-drill' &&
        rec.lessons.includes(kc.lessonId) &&
        rec.maxLessonRequired <= kc.lessonId
    );
    assert.ok(
      codingDrills.length >= 1,
      `Atomic micro-skill ${kc.code} (${kc.id}) must have at least 1 self-contained curated coding drill`
    );

    // Also verify pickCuratedOfflineDrill resolves a matching drill when targeting kc.id
    const picked = pickCuratedOfflineDrill({
      lessonIds: [kc.lessonId],
      microSkillId: kc.id,
      mode: 'fix-bug',
    });
    assert.ok(
      picked.title.startsWith(kc.code),
      `pickCuratedOfflineDrill must return an exact match for ${kc.code} (${kc.id}), got "${picked.title}"`
    );
  }
});

test('All 60 curated coding drills state non-spoiler behavioral contracts without literal copy-paste let statements in requirements', () => {
  assert.equal(ALL_CURATED_CODING_DRILLS.length, 60);
  const literalStatementGiveaway = /`let\s+(?:mut\s+)?[a-z_0-9]+(?:\s*:[^=`]+)?\s*=\s*[^`]+;`/i;

  for (const entry of ALL_CURATED_CODING_DRILLS) {
    assert.ok(entry.microSkillId, `Curated drill ${entry.id} must declare a microSkillId`);
    for (const req of entry.drill.requirements ?? []) {
      assert.equal(
        literalStatementGiveaway.test(req),
        false,
        `Curated drill ${entry.id} requirement contains a literal copy-paste statement giveaway: "${req}"`
      );
    }
  }
});

test('Fix 2.1: Every curated Predict question and Camp diagnostic carries an explicit, valid, order-independent microSkillId', () => {
  for (const q of MASTERY_PREDICT_BANK) {
    const kc = getMicroSkillById(q.microSkillId);
    assert.ok(kc, `Predict question ${q.id} must declare a valid explicit microSkillId`);
    assert.ok(
      q.lessons.includes(kc.lessonId),
      `Predict question ${q.id} maps to ${kc.id} (Lesson ${kc.lessonId}) which must be in lessons [${q.lessons.join(', ')}]`
    );
  }

  const allCampDiagnostics = [
    ...CURATED_SPOT_FAULT,
    ...CURATED_EXACT_RECALL,
    ...CURATED_EXPLAIN_WHY,
    ...CURATED_VERDICT_BLITZ,
  ];
  assert.equal(allCampDiagnostics.length, 64);
  for (const c of allCampDiagnostics) {
    const kc = getMicroSkillById(c.microSkillId);
    assert.ok(kc, `Camp diagnostic ${c.id} must declare a valid explicit microSkillId`);
    assert.ok(
      c.lessons.includes(kc.lessonId),
      `Camp diagnostic ${c.id} maps to ${kc.id} (Lesson ${kc.lessonId}) which must be in lessons [${c.lessons.join(', ')}]`
    );
  }

  for (const kc of MICRO_SKILL_GRAPH) {
    const matches = filterPredictQuestions(MASTERY_PREDICT_BANK, {
      lessonIds: [kc.lessonId],
      skillFocus: kc.parentSkill,
      microSkillId: kc.id,
    });
    assert.ok(
      matches.length >= 1,
      `Atomic KC ${kc.code} (${kc.id}) must return >=1 Predict question via filterPredictQuestions`
    );
  }
});

test('Fix 2.2: Stage B Mastery Gate enforces >=2 distinct atomic KCs and Proactive Conductor targets the missing KC', () => {
  const kc12Predicts = MASTERY_PREDICT_BANK.filter(
    (q) => q.microSkillId === 'kc-l1-2' && q.lessons.includes(1)
  );
  const kc11Predict = MASTERY_PREDICT_BANK.find(
    (q) => q.microSkillId === 'kc-l1-1' && q.lessons.includes(1)
  )!;
  const kc12Drill = ALL_CURATED_CODING_DRILLS.find((d) => d.microSkillId === 'kc-l1-2')!;
  assert.ok(kc12Predicts.length >= 2 && kc11Predict && kc12Drill);

  // Learner passes ALL 3 Stage A guided tasks independently, plus 2 Predict items + 1 drill ALL hitting ONLY kc-l1-2
  const now = Date.now();
  let singleKcStats = DEFAULT_MASTERY_STATS;
  for (const task of DEFAULT_LESSONS[0].miniTasks) {
    singleKcStats = recordTaskCompletionEvidence(
      singleKcStats,
      task.id,
      {
        independence: 'independent',
        attempts: 1,
        hintsUsed: 0,
        completedAt: now,
        verifiedRevision: 4,
      },
      1
    );
  }
  singleKcStats = recordMasteryOutcome(singleKcStats, kc12Predicts[0], true, now + 50);
  singleKcStats = recordMasteryOutcome(singleKcStats, kc12Predicts[1], true, now + 100);
  singleKcStats = recordDrillPassOutcome(
    singleKcStats,
    {
      mode: kc12Drill.mode,
      title: kc12Drill.drill.title,
      starterCode: kc12Drill.drill.starterCode,
      difficulty: 'standard',
      lessonIds: kc12Drill.lessons,
      skillFocus: kc12Drill.skillFocus,
      microSkillId: 'kc-l1-2',
    },
    now + 200
  ).stats;

  const singleKcSnapshot = evaluateCurriculumGates({
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    masteryStats: singleKcStats,
  });
  const blockedL1 = singleKcSnapshot.byLessonId[1];
  assert.equal(blockedL1.passedPredictCount, 2);
  assert.equal(blockedL1.lessonDrillCount, 1);
  assert.equal(blockedL1.stageBVerifiedMicroSkillIds?.length, 1);
  assert.equal(blockedL1.requiredMicroSkillBreadth, 2);
  assert.equal(
    blockedL1.lessonMasteryPassed,
    false,
    'Stage B MUST NOT clear when all 2 Predict items + 1 drill only proved 1 atomic micro-skill'
  );
  assert.equal(singleKcSnapshot.maxUnlockedLessonId, 1);
  assert.equal(blockedL1.nextTargetMicroSkillId, 'kc-l1-1');

  // Conductor directive explicitly steers Predict to the unverified KC (kc-l1-1)
  const directive = computeMasteryGateDirective({
    activeLesson: DEFAULT_LESSONS[0],
    totalTasks: DEFAULT_LESSONS[0].miniTasks.length,
    gate: blockedL1,
    journey: buildJourneyStages(
      DEFAULT_LESSONS[0],
      new Set(['l1-t1', 'l1-t2', 'l1-t3']),
      blockedL1,
      2
    ),
  });
  assert.ok(directive);
  assert.equal(directive.primaryAction.kind, 'open-predict');
  assert.equal(directive.primaryAction.microSkillId, 'kc-l1-1');
  assert.match(directive.primaryAction.label, /KC 1\.1/);

  // Once learner proves a 2nd distinct KC (kc-l1-1) in Stage B, Lesson 1 clears and Lesson 2 unlocks!
  let twoKcStats = recordMasteryOutcome(singleKcStats, kc11Predict, true, now + 300);
  twoKcStats = recordMasteryOutcome(twoKcStats, kc11Predict, true, now + 400);
  const unlockedSnapshot = evaluateCurriculumGates({
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    masteryStats: twoKcStats,
  });
  assert.equal(unlockedSnapshot.byLessonId[1].stageBVerifiedMicroSkillIds?.length, 2);
  assert.equal(unlockedSnapshot.byLessonId[1].lessonMasteryPassed, true);
  assert.equal(unlockedSnapshot.maxUnlockedLessonId, 2);
});

test('AlphaEvolve: rankPredictQuestions diversifies top-3 questions across distinct atomic KCs and shifts away from passed KCs', () => {
  for (const lesson of DEFAULT_LESSONS) {
    const pool = filterPredictQuestions(MASTERY_PREDICT_BANK, { lessonIds: [lesson.id] });
    const ranked = rankPredictQuestions(pool, { lessonIds: [lesson.id], now: 1_000_000 });
    assert.ok(ranked.length >= 3, `Lesson ${lesson.id} must have >= 3 Predict questions`);
    const kc0 = resolveQuestionMicroSkill(ranked[0]).id;
    const kc1 = resolveQuestionMicroSkill(ranked[1]).id;
    const kc2 = resolveQuestionMicroSkill(ranked[2]).id;
    assert.equal(
      new Set([kc0, kc1, kc2]).size,
      3,
      `Lesson ${lesson.id} top-3 ranked Predict questions must span all 3 distinct atomic KCs`
    );

    const rankedAfterFirstPass = rankPredictQuestions(pool, {
      lessonIds: [lesson.id],
      passedIds: [ranked[0].id],
      now: 1_000_000,
    });
    const nextKc1 = resolveQuestionMicroSkill(rankedAfterFirstPass[0]).id;
    assert.notEqual(rankedAfterFirstPass[0].id, ranked[0].id);
    assert.notEqual(nextKc1, kc0);

    const rankedAfterSecondPass = rankPredictQuestions(pool, {
      lessonIds: [lesson.id],
      passedIds: [ranked[0].id, rankedAfterFirstPass[0].id],
      now: 1_000_000,
    });
    const nextKc2 = resolveQuestionMicroSkill(rankedAfterSecondPass[0]).id;
    assert.notEqual(nextKc2, kc0);
    assert.notEqual(nextKc2, nextKc1);
  }
});

test('AlphaEvolve: camp-kc-selector strictly prioritizes exact microSkillId and same-lesson sibling KCs even under adversarial nuanceId', async () => {
  const { pickFallbackCampChallenge } = await import('../utils/masteryEngine.ts');
  const {
    evaluateCandidateVerifierFitness,
    evaluatePedagogicalSchedulerFitness,
    evaluatePreFlightLinterFitness,
  } = await import('../../scripts/alphaEvolveEngine.ts');
  const {
    evaluateParetoDominance,
    patchEvolveBlockInSource,
  } = await import('../../scripts/alphaEvolveRunner.ts');

  // 1. Strict exact-KC match across all 57 curated Camp challenges when queried with adversarial Lesson 1 nuanceId
  const allCamp = [
    ...CURATED_VERDICT_BLITZ,
    ...CURATED_EXACT_RECALL,
    ...CURATED_SPOT_FAULT,
    ...CURATED_EXPLAIN_WHY,
  ];
  for (const ch of allCamp) {
    const picked = pickFallbackCampChallenge({
      format: ch.format,
      nuanceId: 'shadowing-vs-mut',
      microSkillId: ch.microSkillId,
      usedChallengeIds: [],
    });
    assert.equal(
      picked.microSkillId,
      ch.microSkillId,
      `Expected exact microSkillId=${ch.microSkillId} for format=${ch.format}`
    );
  }

  // 2. When a format pool only has a sibling KC or parent skill, it follows the strict hierarchy (never leaks to Lesson 1)
  for (const kc of MICRO_SKILL_GRAPH) {
    for (const format of ['verdict-blitz', 'exact-recall', 'spot-fault', 'explain-why'] as const) {
      const picked = pickFallbackCampChallenge({
        format,
        nuanceId: 'shadowing-vs-mut',
        microSkillId: kc.id,
        usedChallengeIds: [],
      });
      assert.ok(
        picked.microSkillId === kc.id ||
          picked.lessons.includes(kc.lessonId) ||
          picked.skillFocus === kc.parentSkill,
        `Format ${format} for ${kc.id} leaked to wrong skill/lesson ${picked.skillFocus}`
      );
    }
  }

  // 3. All 3 code fitness axes score 100/100 with Held-Out F1 = 1.000
  const ax1 = evaluatePedagogicalSchedulerFitness();
  const ax2 = evaluatePreFlightLinterFitness();
  const ax3 = evaluateCandidateVerifierFitness();
  assert.equal(ax1.score, 100);
  assert.equal(ax2.score, 100);
  assert.equal(ax2.heldOutF1, 1);
  assert.equal(ax3.score, 100);
  assert.equal(ax3.heldOutF1, 1);

  // 5. patchEvolveBlockInSource surgically patches only inside EVOLVE-BLOCK markers and Pareto check rejects held-out F1 regression
  const sampleSrc = [
    'const before = 1;',
    '// # EVOLVE-BLOCK-START: quirk-rustc-trigger',
    'export function shouldVerifyQuirkWithRustc(q: string) { return false; }',
    '// # EVOLVE-BLOCK-END: quirk-rustc-trigger',
    'const after = 2;',
  ].join('\n');
  const patched = patchEvolveBlockInSource(
    sampleSrc,
    'quirk-rustc-trigger',
    'export function shouldVerifyQuirkWithRustc(q: string) { return q.length > 10; }'
  );
  assert.equal(patched.ok, true);
  if (patched.ok) {
    assert.ok(patched.patchedSource.startsWith('const before = 1;\n'));
    assert.ok(patched.patchedSource.endsWith('\nconst after = 2;'));
  }

  const baseReport = {
    timestamp: 'now',
    allBlocksPresent: true,
    blocks: [
      {
        id: 'quirk-rustc-trigger' as const,
        filePath: 'scripts/alphaEvolveCandidateChecks.ts',
        axis: 'candidate-verifier' as const,
        objective: 'test',
        found: true,
        startLine: 1,
        endLine: 10,
        lineCount: 8,
        code: '',
      },
    ],
    axes: [{ ...ax3, score: 100, heldOutF1: 1.0 }],
    compositeScore: 100,
  };
  const overfitCandidate = {
    ...baseReport,
    axes: [{ ...ax3, score: 100, heldOutF1: 0.667 }],
  };
  const pareto = evaluateParetoDominance({
    blockId: 'quirk-rustc-trigger',
    baseline: baseReport,
    candidate: overfitCandidate,
  });
  assert.equal(pareto.dominates, false);
  assert.match(pareto.reason, /Held-out F1/);
});

test('Lightweight problemBankIndex.ts maintains exact 1-to-1 parity with MASTERY_PREDICT_BANK, PROBLEM_BANK_RECORDS, and CAMP_NUANCES', async () => {
  const { CAMP_NUANCES } = await import('./mastery/campChallengeBank.ts');
  const {
    CAMP_NUANCE_IDS,
    CODING_DRILL_INDEX,
    PREDICT_BANK_INDEX,
  } = await import('./mastery/problemBankIndex.ts');

  const predictRecords = PROBLEM_BANK_RECORDS.filter((r) => r.modality === 'predict-rustc');
  const predictById = new Map(predictRecords.map((r) => [r.id, r]));
  assert.equal(PREDICT_BANK_INDEX.length, MASTERY_PREDICT_BANK.length);
  for (let i = 0; i < MASTERY_PREDICT_BANK.length; i++) {
    const q = MASTERY_PREDICT_BANK[i];
    const idx = PREDICT_BANK_INDEX[i];
    const rec = predictById.get(q.id)!;
    assert.equal(idx.id, q.id);
    assert.deepEqual(idx.lessons, q.lessons);
    assert.equal(idx.microSkillId, rec.microSkillId);
    assert.equal(idx.difficulty, q.difficulty);
  }

  const drillRecords = PROBLEM_BANK_RECORDS.filter((r) => r.modality === 'coding-drill');
  assert.equal(CODING_DRILL_INDEX.length, drillRecords.length);
  for (let i = 0; i < drillRecords.length; i++) {
    const rec = drillRecords[i];
    const idx = CODING_DRILL_INDEX[i];
    assert.equal(idx.id, rec.id);
    assert.deepEqual(idx.lessons, rec.lessons);
    assert.equal(idx.microSkillId, rec.microSkillId);
    assert.equal(idx.title, rec.title);
    assert.equal(idx.solvedDrillKey, rec.solvedDrillKey);
    assert.equal(idx.legacySolvedDrillKey, rec.legacySolvedDrillKey);
  }

  assert.deepEqual(
    CAMP_NUANCE_IDS,
    CAMP_NUANCES.map((n) => n.id)
  );
});
