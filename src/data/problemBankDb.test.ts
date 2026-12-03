import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_LESSONS } from './curriculum.ts';
import {
  ALL_CURATED_CODING_DRILLS,
  pickCuratedOfflineDrill,
} from './mastery/camp/campCuratedCodingDrills.ts';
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
import {
  DEFAULT_CAMP_FRONTIER,
  DEFAULT_MASTERY_STATS,
  backfillMicroSkillMastery,
  createInitialCampSession,
  evaluateCurriculumGates,
  filterPredictQuestions,
  planNextCampRound,
  recordDrillPassOutcome,
  recordMasteryOutcome,
  recordTaskCompletionEvidence,
  sanitizeMasteryStats,
} from '../utils/masteryEngine.ts';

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
  assert.equal(stats.byModality['predict-rustc'], 51);
  assert.equal(stats.byModality['coding-drill'], 60);
  assert.equal(stats.byModality['camp-diagnostic'], 36);
  assert.equal(stats.totalProblems, 189);

  for (const kc of MICRO_SKILL_GRAPH) {
    const kcTotal = stats.byMicroSkill[kc.id];
    assert.ok(
      kcTotal >= 2,
      `Atomic micro-skill ${kc.code} (${kc.id}) must have at least 2 indexed problem bank items`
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

  // 3. Mastery Gate exposes sub-lesson KC verification diagnostics
  const gateSnapshot = evaluateCurriculumGates({
    completedTaskIds: ['l1-t1', 'l1-t3'],
    masteryStats: afterDrill.stats,
  });
  const l1Gate = gateSnapshot.byLessonId[1];
  assert.ok(l1Gate.verifiedMicroSkillIds?.includes('kc-l1-1'));
  assert.ok(l1Gate.verifiedMicroSkillIds?.includes('kc-l1-2'));
  assert.ok(l1Gate.verifiedMicroSkillIds?.includes('kc-l1-3'));
  assert.equal(l1Gate.unverifiedMicroSkillIds?.length, 0);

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

