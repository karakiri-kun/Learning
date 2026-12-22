import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { MASTERY_PREDICT_BANK } from '../../data/masteryBank.ts';
import {
  buildTaskConceptualNudge,
  computeNextBestAction,
} from '../guideMasteryDirective.ts';
import {
  DEFAULT_MASTERY_STATS,
  recordDrillPassOutcome,
  recordMasteryOutcome,
  recordTaskCompletionEvidence,
} from '../masteryEngine.ts';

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
