import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_LESSONS } from './curriculum.ts';
import {
  ALL_CURATED_CODING_DRILLS,
  pickCuratedOfflineDrill,
  pickFallbackCodingDrill,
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
  getMicroSkillForTask,
  getMicroSkillsForLesson,
} from './microSkillGraph.ts';
import {
  evaluateLessonMicroSkills,
  getProblemBankStats,
  queryProblemBank,
} from './problemBankDb.ts';
import { resolveQuestionMicroSkill } from '../utils/mastery/microSkillBackfill.ts';
import {
  DEFAULT_CAMP_FRONTIER,
  DEFAULT_MASTERY_STATS,
  backfillMicroSkillMastery,
  buildLegacySolvedDrillId,
  buildSolvedDrillId,
  createInitialCampSession,
  evaluateCurriculumGates,
  filterPredictQuestions,
  planNextCampRound,
  rankPredictQuestions,
  recordDrillPassOutcome,
  recordMasteryOutcome,
  recordTaskCompletionEvidence,
  sanitizeMasteryStats,
} from '../utils/masteryEngine.ts';
import {
  buildJourneyStages,
  computeMasteryGateDirective,
} from '../utils/guideMasteryDirective.ts';
import {
  EXEC_CACHE_PRUNE_EVERY_N_WRITES,
  shouldPruneExecCacheInSession,
} from '../utils/execCacheDb.ts';

test('MICRO_SKILL_GRAPH defines 42 orthogonal sub-lesson atomic micro-skills (3 per lesson across Lessons 1..14)', () => {
  assert.equal(MICRO_SKILL_GRAPH.length, 42);

  for (const lesson of DEFAULT_LESSONS) {
    const kcs = getMicroSkillsForLesson(lesson.id);
    assert.equal(
      kcs.length,
      3,
      `Lesson ${lesson.id} must have 3 atomic micro-skills, found ${kcs.length}`
    );
    assert.deepEqual(
      kcs.map((k) => k.ordinal),
      [1, 2, 3]
    );

    for (const kc of kcs) {
      assert.equal(kc.id, `kc-l${lesson.id}-${kc.ordinal}`);
      assert.equal(kc.code, `KC ${lesson.id}.${kc.ordinal}`);
      assert.equal(kc.guidedTaskId, `l${lesson.id}-t${kc.ordinal}`);
      assert.ok(kc.specRef.length > 3, `Missing specRef on ${kc.id}`);
      assert.ok(kc.invariant.length > 20, `Formal invariant too short on ${kc.id}`);
      assert.ok(kc.failureSignature.length > 3, `Missing failureSignature on ${kc.id}`);
      assert.equal(getMicroSkillForTask(kc.guidedTaskId)?.id, kc.id);

      // Prerequisite DAG validation: every prerequisite must exist and reside at an earlier or equal lesson/ordinal
      for (const prereqId of kc.prerequisites) {
        const prereq = getMicroSkillById(prereqId);
        assert.ok(prereq, `Unknown prerequisite ${prereqId} on ${kc.id}`);
        assert.ok(
          prereq.lessonId < kc.lessonId ||
            (prereq.lessonId === kc.lessonId && prereq.ordinal < kc.ordinal),
          `Prerequisite ${prereqId} must strictly precede ${kc.id} in the curriculum DAG`
        );
      }
    }
  }
});

test('Every atomic micro-skill (KC 1.1..KC 14.3) has self-contained guided tasks, Predict items, and curated rustc coding drills', () => {
  const stats = getProblemBankStats();
  assert.equal(stats.totalMicroSkills, 42);
  assert.equal(stats.byModality['guided-task'], 42);
  assert.equal(stats.byModality['predict-rustc'], 52);
  assert.equal(stats.byModality['coding-drill'], 60);
  assert.equal(stats.byModality['camp-diagnostic'], 36);
  assert.equal(stats.totalProblems, 190);

  for (const kc of MICRO_SKILL_GRAPH) {
    const kcTotal = stats.byMicroSkill[kc.id];
    assert.ok(
      kcTotal >= 3,
      `Atomic micro-skill ${kc.code} (${kc.id}) must have at least 3 indexed problem bank items, found ${kcTotal}`
    );

    const guidedTasks = queryProblemBank({ microSkillId: kc.id, modality: 'guided-task' });
    assert.equal(guidedTasks.length, 1, `Expected 1 guided task for ${kc.id}`);

    const codingDrills = queryProblemBank({
      microSkillId: kc.id,
      modality: 'coding-drill',
      onlySelfContainedAtLesson: kc.lessonId,
    });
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

test('queryProblemBank and evaluateLessonMicroSkills filter and diagnose sub-lesson KCs accurately', () => {
  const l11Items = queryProblemBank({
    lessonId: 11,
    microSkillId: 'kc-l11-2',
  });
  assert.ok(l11Items.length >= 2);
  assert.ok(l11Items.every((item) => item.microSkillId === 'kc-l11-2'));

  const diagnostic = evaluateLessonMicroSkills({
    lessonId: 1,
    verifiedTaskIds: ['l1-t1'],
    passedPredictIds: [],
    solvedDrillIds: [],
  });
  assert.equal(diagnostic.items.length, 3);
  assert.equal(diagnostic.items[0].node.code, 'KC 1.1');
  assert.equal(diagnostic.items[0].taskVerified, true);
  assert.equal(diagnostic.items[1].node.code, 'KC 1.2');
  assert.equal(diagnostic.items[1].taskVerified, false);
  assert.equal(diagnostic.nextTargetMicroSkill.code, 'KC 1.2');
});

test('Existing learners from previous versions have 42-KC byMicroSkill automatically backfilled and live outcomes update byMicroSkill', () => {
  const l1Question = MASTERY_PREDICT_BANK.find((q) => q.lessons.includes(1))!;
  const legacyLearnerStats = sanitizeMasteryStats({
    ...DEFAULT_MASTERY_STATS,
    totalAnswered: 1,
    totalCorrect: 1,
    passedQuestionIds: [l1Question.id],
    taskMastery: {
      'l1-t1': {
        independence: 'independent',
        attempts: 1,
        hintsUsed: 0,
        completedAt: 1000,
        verifiedRevision: 1,
      },
    },
    drillPassHistory: [
      {
        id: 'KC 1.2: Make the Flag Binding Mutable',
        mode: 'fix-bug',
        lessonIds: [1],
        skillFocus: 'mutability-shadowing',
        passedAt: 2000,
        compilerVerified: true,
      },
    ],
  });

  // 1. Backfill populated kc-l1-1 (from taskMastery['l1-t1']) and kc-l1-2 (from drillPassHistory)
  assert.ok(legacyLearnerStats.byMicroSkill);
  assert.equal(legacyLearnerStats.byMicroSkill['kc-l1-1']?.independentTasksPassed, 1);
  assert.equal(legacyLearnerStats.byMicroSkill['kc-l1-2']?.drillsPassed, 1);
  assert.equal(legacyLearnerStats.drillPassHistory?.[0]?.microSkillId, 'kc-l1-2');

  // Idempotency: re-running backfillMicroSkillMastery does not double-count
  const reBackfilled = backfillMicroSkillMastery(legacyLearnerStats, ['l1-t1']);
  assert.equal(reBackfilled.byMicroSkill?.['kc-l1-1']?.answered, 1);
  assert.equal(reBackfilled.byMicroSkill?.['kc-l1-2']?.drillsPassed, 1);

  // 2. Live updates credit byMicroSkill across tasks, Predict, and coding drills
  const afterTask = recordTaskCompletionEvidence(
    legacyLearnerStats,
    'l1-t3',
    {
      independence: 'independent',
      attempts: 1,
      hintsUsed: 0,
      completedAt: 3000,
      verifiedRevision: 2,
    },
    1
  );
  assert.equal(afterTask.byMicroSkill?.['kc-l1-3']?.independentTasksPassed, 1);

  const afterPredict = recordMasteryOutcome(afterTask, l1Question, true, 4000);
  assert.ok(Object.keys(afterPredict.byMicroSkill ?? {}).length >= 3);

  const afterDrill = recordDrillPassOutcome(
    afterPredict,
    {
      mode: 'scratch-challenge',
      title: 'KC 2.1: Exact i8 Overflow Boundary',
      lessonIds: [2],
      skillFocus: 'numeric-overflow-casts',
      microSkillId: 'kc-l2-1',
      difficulty: 'standard',
      starterCode: 'fn main() {}',
    },
    5000
  );
  assert.equal(afterDrill.stats.byMicroSkill?.['kc-l2-1']?.drillsPassed, 1);

  // 3. Mastery Gate separates Stage A (guided tasks) from Stage B (independent KC verification)
  const gateSnapshot = evaluateCurriculumGates({
    completedTaskIds: ['l1-t1', 'l1-t3'],
    masteryStats: afterDrill.stats,
  });
  const l1Gate = gateSnapshot.byLessonId[1];
  // l1-t1 & l1-t3 only have Stage A guided completion (no Stage B Predict/Drill on kc-l1-1/kc-l1-3 yet),
  // whereas kc-l1-2 was proven in Stage B via Predict + coding drill
  assert.ok(l1Gate.verifiedMicroSkillIds?.includes('kc-l1-2'));
  assert.ok(l1Gate.stageBVerifiedMicroSkillIds?.includes('kc-l1-2'));
  assert.ok(l1Gate.unverifiedMicroSkillIds?.includes('kc-l1-1'));
  assert.ok(l1Gate.unverifiedMicroSkillIds?.includes('kc-l1-3'));

  // 4. filterPredictQuestions supports microSkillId filtering
  const filteredKc = filterPredictQuestions(MASTERY_PREDICT_BANK, {
    lessonIds: [1],
    microSkillId: 'kc-l1-1',
  });
  assert.ok(filteredKc.length >= 1);

  // 5. Training Camp round planner routes by atomic microSkillId
  const campSession = createInitialCampSession(1, DEFAULT_CAMP_FRONTIER);
  const campPlan = planNextCampRound(campSession, {
    stats: afterDrill.stats,
    activeLessonId: 1,
    completedLessons: [],
    errorCountsByLesson: {},
  });
  assert.ok(campPlan.drillConfig.microSkillId?.startsWith('kc-l'));
  assert.match(campPlan.examinerIntent, /KC \d+\.\d/);
});

test('Fix 1.1: evaluateLessonMicroSkills matches solved curated drills across buildSolvedDrillId, legacy key, raw id, and drillPassHistory', () => {
  const kc11Drill = ALL_CURATED_CODING_DRILLS.find((d) => d.microSkillId === 'kc-l1-1')!;
  const kc12Drill = ALL_CURATED_CODING_DRILLS.find((d) => d.microSkillId === 'kc-l1-2')!;
  assert.ok(kc11Drill && kc12Drill);

  const canonicalSolvedKey = buildSolvedDrillId({
    mode: kc11Drill.mode,
    title: kc11Drill.drill.title,
    starterCode: kc11Drill.drill.starterCode,
    lessonIds: kc11Drill.lessons,
  });
  const legacySolvedKey = buildLegacySolvedDrillId({
    mode: kc12Drill.mode,
    title: kc12Drill.drill.title,
  });

  const diagFromCanonical = evaluateLessonMicroSkills({
    lessonId: 1,
    verifiedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    passedPredictIds: [],
    solvedDrillIds: [canonicalSolvedKey, legacySolvedKey],
  });

  const item11 = diagFromCanonical.items.find((i) => i.node.id === 'kc-l1-1')!;
  const item12 = diagFromCanonical.items.find((i) => i.node.id === 'kc-l1-2')!;
  const item13 = diagFromCanonical.items.find((i) => i.node.id === 'kc-l1-3')!;

  assert.equal(item11.drillVerified, true, 'Canonical buildSolvedDrillId key must verify kc-l1-1 drill');
  assert.equal(item12.drillVerified, true, 'Legacy buildLegacySolvedDrillId key must verify kc-l1-2 drill');
  assert.equal(item13.drillVerified, false);
  assert.equal(
    diagFromCanonical.nextTargetMicroSkill.id,
    'kc-l1-3',
    'Next target must advance past already-solved curated drills to kc-l1-3'
  );
  assert.notEqual(item11.recommendedDrillId, kc11Drill.id);

  // Also verify drillPassHistory matching (e.g., AI-generated compiler-verified drill tagged with microSkillId)
  const diagFromHistory = evaluateLessonMicroSkills({
    lessonId: 1,
    verifiedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    passedPredictIds: [],
    solvedDrillIds: [],
    drillPassHistory: [
      {
        id: 'ai-gen-kc13-drill',
        microSkillId: 'kc-l1-3',
        compilerVerified: true,
      },
    ],
  });
  assert.equal(
    diagFromHistory.items.find((i) => i.node.id === 'kc-l1-3')?.drillVerified,
    true
  );

  // Also verify pickFallbackCodingDrill respects explicit microSkillId
  const fallback = pickFallbackCodingDrill({
    mode: 'fix-bug',
    nuanceId: 'bool-type-safety',
    skillFocus: 'mutability-shadowing',
    microSkillId: 'kc-l1-3',
    usedTitles: [],
  });
  const matchedEntry = ALL_CURATED_CODING_DRILLS.find((d) => d.drill.title === fallback.title);
  assert.equal(matchedEntry?.microSkillId, 'kc-l1-3');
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
  assert.equal(allCampDiagnostics.length, 36);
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

test('Fix 2.3: shouldPruneExecCacheInSession triggers periodic IndexedDB pruning every N writes', () => {
  assert.equal(EXEC_CACHE_PRUNE_EVERY_N_WRITES, 8);
  assert.deepEqual(shouldPruneExecCacheInSession(0, 3), {
    shouldPrune: false,
    nextWritesSincePrune: 3,
  });
  assert.deepEqual(shouldPruneExecCacheInSession(6, 2), {
    shouldPrune: true,
    nextWritesSincePrune: 0,
  });
  assert.deepEqual(shouldPruneExecCacheInSession(5, 5), {
    shouldPrune: true,
    nextWritesSincePrune: 0,
  });
  assert.deepEqual(shouldPruneExecCacheInSession(4, 0), {
    shouldPrune: false,
    nextWritesSincePrune: 4,
  });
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
    resolveAlphaEvolveGeminiConfig,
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

  // 3. Env config respects GEMINI_MODEL_REASONING, GEMINI_MODEL_FAST, and GEMINI_USER_AGENT ("none" omits header)
  assert.deepEqual(resolveAlphaEvolveGeminiConfig({}), {
    model: 'gemini-4-hydrogen',
    fallbackModel: 'gemini-3.1-flash-lite',
    userAgent: 'aistudio-build',
  });
  assert.deepEqual(
    resolveAlphaEvolveGeminiConfig({
      GEMINI_MODEL_REASONING: 'gemini-4-pro-preview',
      GEMINI_USER_AGENT: 'none',
    }),
    {
      model: 'gemini-4-pro-preview',
      fallbackModel: 'gemini-3.1-flash-lite',
      userAgent: null,
    }
  );

  // 4. All 3 code fitness axes score 100/100 with Held-Out F1 = 1.000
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
        filePath: 'server/ai/rustCandidateVerifier.ts',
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



