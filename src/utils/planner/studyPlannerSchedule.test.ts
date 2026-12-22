import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { DEFAULT_MASTERY_STATS, evaluateCurriculumGates } from '../masteryEngine.ts';
import {
  buildDefaultStudyPlanConfig,
  computePlannerMetrics,
  evaluateStrictLockInNavigation,
  generateAdaptiveStudyPlan,
  rebalanceOverdueBlocks,
  reconcileBlocksWithCurriculumProgress,
} from '../studyPlannerEngine.ts';
import type { MasteryStats } from '../../types/workbench.ts';

test('generateAdaptiveStudyPlan builds shortest-path schedule with spaced reviews and target-date auto-pacing', () => {
  const todayKey = '2026-12-01';
  const weakStats: MasteryStats = {
    ...DEFAULT_MASTERY_STATS,
    totalAnswered: 10,
    totalCorrect: 6,
    missedQuestionIds: ['p-bool-1'],
    bySkill: {
      'mutability-shadowing': {
        answered: 5,
        correct: 3,
        drillsPassed: 0,
        distinctPassedIds: [],
        recentSamples: [],
      },
      'numeric-overflow-casts': {
        answered: 5,
        correct: 3,
        drillsPassed: 0,
        distinctPassedIds: [],
        recentSamples: [],
      },
    },
  };

  // 1. Daily budget mode (60 min/day across Mon-Sat)
  const dailyConfig = {
    ...buildDefaultStudyPlanConfig(todayKey),
    goalMode: 'daily-budget' as const,
    dailyMinutes: 60,
    studyDays: [1, 2, 3, 4, 5, 6],
    includeSpacedReviews: true,
  };
  const dailyPlan = generateAdaptiveStudyPlan({
    config: dailyConfig,
    lessons: DEFAULT_LESSONS,
    completedLessons: [1],
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3', 'l2-t1'],
    staleTaskIds: [],
    masteryStats: weakStats,
    todayKey,
  });

  assert.equal(dailyPlan.effectiveDailyMinutes, 60);
  // Lesson 1 is already completed so no Lesson 1 tasks or gate should be scheduled
  assert.equal(
    dailyPlan.blocks.some((b) => b.lessonId === 1 && b.kind !== 'spaced-review'),
    false
  );
  // Lesson 2 should still schedule remaining tasks (l2-t2, l2-t3) and its mastery gate
  const l2TaskBlock = dailyPlan.blocks.find((b) => b.lessonId === 2 && b.kind === 'lesson-tasks');
  assert.ok(l2TaskBlock);
  assert.deepEqual(l2TaskBlock.taskIds, ['l2-t2', 'l2-t3']);
  // Spaced-repetition blocks injected for weak skills (1d and 3d offsets)
  const reviewBlocks = dailyPlan.blocks.filter((b) => b.kind === 'spaced-review');
  assert.equal(reviewBlocks.length, 2);
  assert.equal(reviewBlocks[0].reviewIntervalDays, 1);
  assert.equal(reviewBlocks[1].reviewIntervalDays, 3);
  // Never schedules on Sunday (day 0)
  for (const blk of dailyPlan.blocks) {
    const dayOfWeek = new Date(`${blk.date}T12:00:00`).getDay();
    assert.notEqual(dayOfWeek, 0, `Block ${blk.id} must not land on excluded Sunday`);
  }

  // 2. Target finish date mode computes required daily budget automatically
  const targetConfig = {
    ...dailyConfig,
    goalMode: 'target-date' as const,
    targetFinishDate: '2026-12-08',
    dailyMinutes: 30,
  };
  const targetPlan = generateAdaptiveStudyPlan({
    config: targetConfig,
    lessons: DEFAULT_LESSONS,
    completedLessons: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey,
  });
  assert.ok(
    targetPlan.effectiveDailyMinutes >= 30,
    `Expected target-date mode to compute effective daily budget, got ${targetPlan.effectiveDailyMinutes}`
  );
});

test('rebalanceOverdueBlocks moves past missed blocks cleanly forward and updates metrics', () => {
  const todayKey = '2026-12-05';
  const config = {
    ...buildDefaultStudyPlanConfig(todayKey),
    dailyMinutes: 60,
    studyDays: [1, 2, 3, 4, 5, 6],
  };

  const blocks = [
    {
      id: 'blk-1',
      date: '2026-12-02',
      startTime: '19:00',
      durationMinutes: 25,
      kind: 'lesson-tasks' as const,
      lessonId: 1,
      title: 'Lesson 1: Bindings',
      subtitle: '3 rustc tasks',
      status: 'completed' as const,
      completedAt: new Date('2026-12-02T19:30:00').getTime(),
      actualMinutes: 20,
    },
    {
      id: 'blk-2',
      date: '2026-12-03',
      startTime: '19:00',
      durationMinutes: 25,
      kind: 'mastery-gate' as const,
      lessonId: 1,
      title: 'Lesson 1 Mastery Gate',
      subtitle: 'Predict + drill',
      status: 'scheduled' as const,
    },
    {
      id: 'blk-3',
      date: '2026-12-04',
      startTime: '19:00',
      durationMinutes: 30,
      kind: 'lesson-tasks' as const,
      lessonId: 2,
      title: 'Lesson 2: Numeric Types',
      subtitle: '3 rustc tasks',
      status: 'scheduled' as const,
    },
  ];

  const beforeMetrics = computePlannerMetrics({ blocks, sessionLogs: [], todayKey });
  assert.equal(beforeMetrics.overdueBlocksCount, 2);
  assert.equal(beforeMetrics.completedBlocksCount, 1);
  assert.equal(beforeMetrics.velocityMultiplier, 1.25);

  const rebalanced = rebalanceOverdueBlocks({ blocks, config, todayKey });
  assert.equal(rebalanced.movedCount, 2);
  const afterMetrics = computePlannerMetrics({
    blocks: rebalanced.blocks,
    sessionLogs: [],
    todayKey,
  });
  assert.equal(afterMetrics.overdueBlocksCount, 0);
  // Completed block stays on its original historical date
  const completedBlk = rebalanced.blocks.find((b) => b.id === 'blk-1');
  assert.equal(completedBlk?.date, '2026-12-02');
  // Rebalanced blocks start on or after todayKey
  for (const blk of rebalanced.blocks.filter((b) => b.status !== 'completed')) {
    assert.ok(blk.date >= todayKey, `Expected ${blk.id} date ${blk.date} >= ${todayKey}`);
  }
});

test('evaluateStrictLockInNavigation enforces lesson and tab boundaries only in strict active focus mode', () => {
  const activeTimer = {
    phase: 'focus' as const,
    activeBlockId: 'blk-1',
    activeLessonId: 2,
    activeBlockTitle: 'Lesson 2: Numeric Types',
    activeBlockKind: 'lesson-tasks' as const,
    plannedSeconds: 1500,
    remainingSeconds: 1200,
    elapsedSeconds: 300,
    isRunning: true,
    startedAtMs: Date.now() - 300_000,
    lastTickMs: Date.now(),
    halfwayNudged: false,
    finalStretchNudged: false,
    idleNudged: false,
    dailyCheckInDate: '2026-12-01',
  };

  // Guided and Firm modes never hard-block navigation
  assert.equal(
    evaluateStrictLockInNavigation({
      enforcementMode: 'firm',
      timer: activeTimer,
      action: { type: 'select-lesson', targetLessonId: 3 },
    }),
    null
  );

  // Strict mode blocks switching to off-plan lesson
  const lessonBlock = evaluateStrictLockInNavigation({
    enforcementMode: 'strict',
    timer: activeTimer,
    action: { type: 'select-lesson', targetLessonId: 3 },
  });
  assert.ok(lessonBlock);
  assert.equal(lessonBlock.activeLessonId, 2);

  // Strict mode allows staying on the planned lesson and using Lesson, Mastery, or Plan tabs
  assert.equal(
    evaluateStrictLockInNavigation({
      enforcementMode: 'strict',
      timer: activeTimer,
      action: { type: 'select-lesson', targetLessonId: 2 },
    }),
    null
  );
  assert.equal(
    evaluateStrictLockInNavigation({
      enforcementMode: 'strict',
      timer: activeTimer,
      action: { type: 'switch-tab', targetTab: 'mastery' },
    }),
    null
  );

  // Strict mode blocks detours to Courses catalog or Quirks chat while timer runs
  const quirkBlock = evaluateStrictLockInNavigation({
    enforcementMode: 'strict',
    timer: activeTimer,
    action: { type: 'switch-tab', targetTab: 'quirk' },
  });
  assert.ok(quirkBlock);
  assert.match(quirkBlock.reason, /Strict Lock-In/);

  // Strict mode blocks switching courses or modules while focus timer runs
  const courseBlock = evaluateStrictLockInNavigation({
    enforcementMode: 'strict',
    timer: activeTimer,
    action: {
      type: 'switch-course',
      activeCourseId: 'probability',
      targetCourseId: 'signals-systems',
      targetLabel: 'Signals & Systems',
    },
  });
  assert.ok(courseBlock);
  assert.equal(courseBlock.attemptedTarget, 'Signals & Systems');
  assert.match(courseBlock.reason, /switching courses/i);

  assert.equal(
    evaluateStrictLockInNavigation({
      enforcementMode: 'strict',
      timer: activeTimer,
      action: {
        type: 'switch-course',
        activeCourseId: 'probability',
        targetCourseId: 'probability',
      },
    }),
    null
  );

  const moduleBlock = evaluateStrictLockInNavigation({
    enforcementMode: 'strict',
    timer: activeTimer,
    action: {
      type: 'select-module',
      activeModuleId: 'sns-m7',
      targetModuleId: 'sns-m11',
      targetLabel: 'Module 11',
    },
  });
  assert.ok(moduleBlock);
  assert.equal(moduleBlock.attemptedTarget, 'Module 11');
  assert.match(moduleBlock.reason, /switching modules/i);

  assert.equal(
    evaluateStrictLockInNavigation({
      enforcementMode: 'strict',
      timer: activeTimer,
      action: {
        type: 'select-module',
        activeModuleId: 'sns-m7',
        targetModuleId: 'sns-m7',
      },
    }),
    null
  );
});

test('reconcileBlocksWithCurriculumProgress retracts premature mastery-gate completion and auto-completes verified blocks with live subtitles', () => {
  const gateSnapshot = evaluateCurriculumGates({
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    masteryStats: {
      ...DEFAULT_MASTERY_STATS,
      taskMastery: {
        'l1-t1': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000, verifiedRevision: 2 },
        'l1-t2': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000, verifiedRevision: 2 },
        'l1-t3': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000, verifiedRevision: 2 },
      },
    },
  });

  // Case: Lesson 1 guided tasks are all verified, but Lesson 1 Mastery Gate was prematurely marked 'completed'
  const blocks = [
    {
      id: 'blk-l1-tasks',
      date: '2026-12-05',
      startTime: '18:30',
      durationMinutes: 36,
      kind: 'lesson-tasks' as const,
      lessonId: 1,
      title: 'Lesson 1: bool',
      subtitle: '3 rustc tasks',
      taskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
      status: 'scheduled' as const,
    },
    {
      id: 'blk-l1-gate',
      date: '2026-12-05',
      startTime: '19:00',
      durationMinutes: 18,
      kind: 'mastery-gate' as const,
      lessonId: 1,
      title: 'Lesson 1 Mastery Gate',
      subtitle: 'Predict proof + coding drill to unlock Lesson 2',
      status: 'completed' as const,
      completedAt: 123456,
    },
  ];

  const reconciled = reconcileBlocksWithCurriculumProgress(blocks, {
    lessons: DEFAULT_LESSONS,
    completedLessons: gateSnapshot.verifiedCompletedLessons,
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    staleTaskIds: [],
    gateSnapshot,
  });

  assert.equal(reconciled.changed, true);
  // Guided tasks block auto-completes because l1-t1..t3 are compiler-verified
  assert.equal(reconciled.blocks[0].status, 'completed');
  // Mastery Gate block retracts false 'completed' back to 'scheduled' and shows live Predict/Drill progress
  assert.equal(reconciled.blocks[1].status, 'scheduled');
  assert.equal(reconciled.blocks[1].completedAt, undefined);
  assert.match(reconciled.blocks[1].subtitle, /Steps: 3\/3 ✓ · Predict: 0\/2 · Drill: 0\/1/);
});

test('generateAdaptiveStudyPlan and rebalanceOverdueBlocks prevent wall-clock collisions across courses and completed blocks', () => {
  const todayKey = '2026-12-08';
  const config = {
    ...buildDefaultStudyPlanConfig(todayKey),
    dailyMinutes: 60,
    preferredStartTime: '19:00',
    breakMinutes: 5,
    studyDays: [0, 1, 2, 3, 4, 5, 6],
    includeSpacedReviews: false,
  };

  // Existing Rust blocks on today and tomorrow starting at 19:00
  const existingRustBlocks = [
    {
      id: 'blk-rust-d1',
      courseId: 'rust' as const,
      date: '2026-12-08',
      startTime: '19:00',
      durationMinutes: 25,
      kind: 'lesson-tasks' as const,
      lessonId: 1,
      title: 'Lesson 1',
      subtitle: 'Rust tasks',
      status: 'scheduled' as const,
    },
    {
      id: 'blk-rust-d2',
      courseId: 'rust' as const,
      date: '2026-12-09',
      startTime: '19:00',
      durationMinutes: 30,
      kind: 'lesson-tasks' as const,
      lessonId: 2,
      title: 'Lesson 2',
      subtitle: 'Rust tasks',
      status: 'scheduled' as const,
    },
  ];

  const probPlan = generateAdaptiveStudyPlan({
    config,
    lessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey,
    existingCompletedBlocks: existingRustBlocks,
    courseId: 'probability',
    customUnits: [
      {
        courseId: 'probability',
        moduleId: 'prob-m1',
        kind: 'lesson-tasks',
        lessonId: 1,
        title: 'Module 1 Problems',
        subtitle: '4 problems',
        durationMinutes: 45,
      },
      {
        courseId: 'probability',
        moduleId: 'prob-m1',
        kind: 'mastery-gate',
        lessonId: 1,
        title: 'Module 1 Traps',
        subtitle: '3 traps',
        durationMinutes: 25,
      },
    ],
  });

  const probDay1 = probPlan.blocks.find((b) => b.courseId === 'probability' && b.date === '2026-12-08');
  const probDay2 = probPlan.blocks.find((b) => b.courseId === 'probability' && b.date === '2026-12-09');
  assert.ok(probDay1);
  assert.ok(probDay2);
  // Day 1 Rust block is 19:00..19:25 + 5m break -> Probability starts at 19:30
  assert.equal(probDay1.startTime, '19:30');
  // Day 2 Rust block is 19:00..19:30 + 5m break -> Probability starts at 19:35
  assert.equal(probDay2.startTime, '19:35');

  // Rebalancing overdue blocks when today already has a completed block at 19:00 (25m)
  const rebalanced = rebalanceOverdueBlocks({
    config,
    todayKey,
    blocks: [
      {
        id: 'blk-done-today',
        courseId: 'probability',
        date: todayKey,
        startTime: '19:00',
        durationMinutes: 25,
        kind: 'lesson-tasks',
        lessonId: 1,
        title: 'Done Today',
        subtitle: 'Verified',
        status: 'completed',
      },
      {
        id: 'blk-overdue',
        courseId: 'probability',
        date: '2026-12-06',
        startTime: '19:00',
        durationMinutes: 20,
        kind: 'mastery-gate',
        lessonId: 1,
        title: 'Overdue Trap Check',
        subtitle: '3 traps',
        status: 'scheduled',
      },
    ],
  });
  const moved = rebalanced.blocks.find((b) => b.id === 'blk-overdue');
  assert.ok(moved);
  assert.equal(moved.date, todayKey);
  assert.equal(moved.startTime, '19:30');
});
