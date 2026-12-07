import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { PROBABILITY_MODULES } from '../../data/courses/probability/index.ts';
import { SIGNALS_MODULES } from '../../data/courses/signals/index.ts';
import { PROBABILITY_PLANNER_MODULES, SIGNALS_PLANNER_MODULES } from '../../data/courseCatalog.ts';
import { DEFAULT_MASTERY_STATS } from '../masteryEngine.ts';
import { buildDefaultStudyPlanConfig } from './plannerDateAndDefaults.ts';
import { generateAdaptiveStudyPlan } from './plannerScheduleGenerator.ts';
import { reconcileBlocksWithCurriculumProgress } from '../plannerProgressSync.ts';
import {
  buildCourseStudyUnits,
  getCourseBlocks,
  getCoursePlannerSummary,
  isSelfCheckableStudyBlock,
} from './coursePlannerAdapter.ts';

test('PROBABILITY_PLANNER_MODULES and SIGNALS_PLANNER_MODULES stay 100% synced with curricula', () => {
  assert.equal(PROBABILITY_PLANNER_MODULES.length, PROBABILITY_MODULES.length);
  PROBABILITY_PLANNER_MODULES.forEach((meta, idx) => {
    const full = PROBABILITY_MODULES[idx];
    assert.equal(meta.id, full.id);
    assert.equal(meta.number, full.number);
    assert.deepEqual([...meta.problemIds], full.problems.map((p) => p.id));
    assert.deepEqual([...meta.trapIds], full.traps.map((t) => t.id));
  });

  assert.equal(SIGNALS_PLANNER_MODULES.length, SIGNALS_MODULES.length);
  SIGNALS_PLANNER_MODULES.forEach((meta, idx) => {
    const full = SIGNALS_MODULES[idx];
    assert.equal(meta.id, full.id);
    assert.equal(meta.number, full.number);
    assert.deepEqual([...meta.problemIds], full.problems.map((p) => p.id));
    assert.deepEqual([...meta.trapIds], full.traps.map((t) => t.id));
  });
});

test('Probability course generates 10-module exam units and verifies monotonically', () => {
  const units = buildCourseStudyUnits({
    courseId: 'probability',
    focusBlockMinutes: 30,
    rustLessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    probabilityProgress: {
      activeModuleId: 'prob-m1',
      completedProblemIds: [],
      passedTrapIds: [],
      attemptsByItemId: {},
    },
  });

  // 10 problem blocks + 10 exam-trap check blocks + 2 synthesis sprints + 2 spaced reviews = 24 units
  assert.equal(units.length, 24);
  assert.ok(units.every((u) => u.courseId === 'probability' && Boolean(u.moduleId)));
  assert.equal(units.filter((u) => u.kind === 'synthesis-sprint').length, 2);
  assert.equal(units.filter((u) => u.kind === 'spaced-review').length, 2);

  const config = buildDefaultStudyPlanConfig();
  const plan = generateAdaptiveStudyPlan({
    config,
    lessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey: '2026-12-05',
    courseId: 'probability',
    customUnits: units,
  });

  assert.equal(plan.blocks.length, 24);
  assert.ok(plan.blocks.every((b) => b.courseId === 'probability'));

  // Solving all 3 Module 1 problems automatically verifies only Module 1's problem block
  const reconciled = reconcileBlocksWithCurriculumProgress(plan.blocks, {
    lessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    probabilityProgress: {
      activeModuleId: 'prob-m1',
      completedProblemIds: ['prob-m1-p1', 'prob-m1-p2', 'prob-m1-p3'],
      passedTrapIds: [],
      attemptsByItemId: {},
    },
  });

  assert.equal(reconciled.changed, true);
  const m1Problems = reconciled.blocks.find(
    (b) => b.moduleId === 'prob-m1' && b.kind === 'lesson-tasks'
  );
  const m1Traps = reconciled.blocks.find(
    (b) => b.moduleId === 'prob-m1' && b.kind === 'mastery-gate'
  );
  assert.equal(m1Problems?.status, 'completed');
  assert.match(m1Problems?.subtitle ?? '', /All 3\/3 problems verified/i);
  assert.equal(m1Traps?.status, 'scheduled');
});

test('Signals & Systems generates 11-module units and auto-verifies via signalsProgress', () => {
  const units = buildCourseStudyUnits({
    courseId: 'signals-systems',
    focusBlockMinutes: 30,
    rustLessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    signalsProgress: {
      activeModuleId: 'sns-m1',
      completedProblemIds: [],
      passedTrapIds: [],
      attemptsByItemId: {},
    },
  });

  assert.equal(units.length, 26);
  assert.ok(units.every((u) => u.courseId === 'signals-systems' && Boolean(u.moduleId)));
  assert.equal(units.filter((u) => u.kind === 'synthesis-sprint').length, 2);
  assert.equal(units.filter((u) => u.kind === 'spaced-review').length, 2);

  const config = buildDefaultStudyPlanConfig();
  const plan = generateAdaptiveStudyPlan({
    config,
    lessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey: '2026-12-05',
    courseId: 'signals-systems',
    customUnits: units,
  });

  assert.equal(plan.blocks.length, 26);
  assert.equal(isSelfCheckableStudyBlock(plan.blocks[0]), false);

  const reconciled = reconcileBlocksWithCurriculumProgress(plan.blocks, {
    lessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    signalsProgress: {
      activeModuleId: 'sns-m1',
      completedProblemIds: ['sns-m1-p1', 'sns-m1-p2', 'sns-m1-p3'],
      passedTrapIds: [],
      attemptsByItemId: {},
    },
  });

  assert.equal(reconciled.changed, true);
  const m1Problems = reconciled.blocks.find(
    (b) => b.moduleId === 'sns-m1' && b.kind === 'lesson-tasks'
  );
  assert.equal(m1Problems?.status, 'completed');
  assert.match(m1Problems?.subtitle ?? '', /All 3\/3 problems verified/i);

  const summary = getCoursePlannerSummary({
    courseId: 'signals-systems',
    activeLessonId: 1,
    activeLessonLabel: 'Bindings',
    signalsProgress: {
      activeModuleId: 'sns-m6',
      completedProblemIds: [],
      passedTrapIds: [],
      attemptsByItemId: {},
    },
  });
  assert.match(summary.activeUnitLabel, /Module 6 \(Lecture 06\)/);
  assert.match(summary.scheduleSummaryLine, /EE-SNS/);
});

test('Generating a Probability schedule preserves existing Rust blocks harmoniously', () => {
  const config = buildDefaultStudyPlanConfig();
  const rustPlan = generateAdaptiveStudyPlan({
    config,
    lessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey: '2026-12-05',
    courseId: 'rust',
  });

  const probUnits = buildCourseStudyUnits({
    courseId: 'probability',
    focusBlockMinutes: config.focusBlockMinutes,
    rustLessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
  });

  const combinedPlan = generateAdaptiveStudyPlan({
    config,
    lessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey: '2026-12-05',
    existingCompletedBlocks: rustPlan.blocks,
    courseId: 'probability',
    customUnits: probUnits,
  });

  assert.equal(getCourseBlocks(combinedPlan.blocks, 'rust').length, rustPlan.blocks.length);
  assert.equal(getCourseBlocks(combinedPlan.blocks, 'probability').length, 24);
});

test('Standalone IEEE 754 and coming-soon courses generate course-scoped units and headers', () => {
  const ieeeUnits = buildCourseStudyUnits({
    courseId: 'ieee754',
    focusBlockMinutes: 30,
    rustLessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
  });

  assert.ok(ieeeUnits.length >= 8);
  assert.ok(ieeeUnits.every((u) => u.courseId === 'ieee754'));
  assert.match(ieeeUnits[0].title, /^IEEE 754 Lesson 1:/);

  const laUnits = buildCourseStudyUnits({
    courseId: 'linear-algebra',
    focusBlockMinutes: 25,
    rustLessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
  });
  assert.equal(laUnits.length, 4);
  assert.ok(laUnits.every((u) => u.courseId === 'linear-algebra' && u.kind === 'spaced-review'));

  const summary = getCoursePlannerSummary({
    courseId: 'probability',
    activeLessonId: 1,
    activeLessonLabel: 'Bindings',
    probabilityProgress: {
      activeModuleId: 'prob-m3',
      completedProblemIds: [],
      passedTrapIds: [],
      attemptsByItemId: {},
    },
  });
  assert.match(summary.activeUnitLabel, /Module 3 \(Week 2B\)/);
  assert.match(summary.scheduleSummaryLine, /ENCE605020/);
});
