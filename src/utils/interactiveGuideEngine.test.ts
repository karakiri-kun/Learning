import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import {
  WORKBENCH_TOUR_STEPS,
  computeLiveGuideDirective,
  resolveGuideSurfaces,
  type LiveGuideInput,
} from './interactiveGuideEngine.ts';
import type { LessonMasteryGateStatus } from '../types/workbench.ts';

const lesson1 = DEFAULT_LESSONS[0];
const lesson2 = DEFAULT_LESSONS[1];

function makeGate(overrides: Partial<LessonMasteryGateStatus> = {}): LessonMasteryGateStatus {
  return {
    lessonId: 1,
    isUnlocked: true,
    guidedTasksPassed: false,
    verifiedTaskCount: 0,
    totalTaskCount: 3,
    lessonMasteryPassed: false,
    requiresSynthesis: false,
    synthesisPassed: true,
    gatePassed: false,
    primarySkill: 'mutability-shadowing',
    primarySkillPct: 0,
    primarySkillStale: false,
    passedPredictCount: 0,
    requiredPredictCount: 2,
    unresolvedLessonMissCount: 0,
    lessonDrillCount: 0,
    requiredLessonDrillCount: 1,
    synthesisBestSprintPct: null,
    synthesisSprintPassed: true,
    synthesisCombinedDrillCount: 0,
    synthesisUnresolvedMissCount: 0,
    guidedCriteria: [],
    lessonMasteryCriteria: [],
    synthesisCriteria: [],
    unlockRequirementSummary: '',
    ...overrides,
  };
}

function baseInput(overrides: Partial<LiveGuideInput> = {}): LiveGuideInput {
  return {
    activeLesson: lesson1,
    totalLessons: DEFAULT_LESSONS.length,
    activeTaskId: null,
    completedTaskIds: [],
    staleTaskIds: [],
    activeLessonGateStatus: makeGate(),
    nextLessonId: lesson2.id,
    nextLessonTitle: lesson2.title,
    isNextLessonUnlocked: false,
    isRunningRust: false,
    executeResult: null,
    isOutputStale: false,
    diagnostics: [],
    taskVerification: null,
    activeDrill: null,
    drillCheckResult: null,
    currentCode: lesson1.starterCode,
    leftPaneTab: 'lesson',
    isPlanConfigured: false,
    ...overrides,
  };
}

test('welcomes brand-new learner on Lesson 1 and directs them to Load Step 1 with Set Study Pace option', () => {
  const dir = computeLiveGuideDirective(baseInput());
  assert.equal(dir.tone, 'welcome');
  assert.equal(dir.primaryAction.kind, 'load-task');
  assert.equal(dir.primaryAction.taskId, lesson1.miniTasks[0].id);
  assert.match(dir.primaryAction.label, /Load Step 1/);
  assert.equal(dir.secondaryAction?.kind, 'open-plan');
  assert.equal(dir.journey[0].status, 'active');
  assert.equal(dir.journey[1].status, 'upcoming');
});

test('coaches brand-new learner calmly during Study Plan setup and proactively launches Today block once configured', () => {
  const planSetupDir = computeLiveGuideDirective(
    baseInput({
      leftPaneTab: 'plan',
      isPlanConfigured: false,
    })
  );
  assert.equal(planSetupDir.tone, 'welcome');
  assert.equal(planSetupDir.primaryAction.kind, 'load-task');
  assert.match(planSetupDir.primaryAction.label, /Try Step 1 First/);

  const activePlanDir = computeLiveGuideDirective(
    baseInput({
      leftPaneTab: 'courses',
      isPlanConfigured: true,
      timerPhase: 'idle',
      todayCompletedBlocks: 0,
      todayTotalBlocks: 4,
      nextTodayBlock: {
        id: 'blk-1',
        date: '2026-12-03',
        startTime: '09:00',
        durationMinutes: 30,
        lessonId: 1,
        kind: 'lesson-tasks',
        title: 'Lesson 1 Guided Steps',
        subtitle: 'Warm-up & booleans',
        status: 'scheduled',
      },
    })
  );
  assert.equal(activePlanDir.tone, 'action');
  assert.equal(activePlanDir.primaryAction.kind, 'launch-next-block');
  assert.match(activePlanDir.primaryAction.label, /Start 30m Block/);
  assert.match(activePlanDir.stageLabel, /Block 1 of 4/);
});

test('guides learner to run rustc right after loading Step 1 starter', () => {
  const task1 = lesson1.miniTasks[0];
  const dir = computeLiveGuideDirective(
    baseInput({
      activeTaskId: task1.id,
      currentCode: task1.starterCode,
    })
  );
  assert.equal(dir.tone, 'action');
  assert.equal(dir.primaryAction.kind, 'run-code');
  assert.equal(dir.highlightTarget, 'run-button');
});

test('actively coaches on rustc E0308 error during Step 3 Fix-the-Error task', () => {
  const task3 = lesson1.miniTasks[2];
  const dir = computeLiveGuideDirective(
    baseInput({
      activeTaskId: task3.id,
      currentCode: task3.starterCode,
      executeResult: {
        success: false,
        stdout: '',
        stderr: 'error[E0308]: mismatched types',
        durationMs: 95,
      },
      diagnostics: [
        {
          severity: 'error',
          code: 'E0308',
          message: 'mismatched types',
          line: 2,
        },
      ],
    })
  );
  assert.equal(dir.tone, 'compiler-error');
  assert.equal(dir.primaryAction.kind, 'explain-error');
  assert.equal(dir.primaryAction.errorCode, 'E0308');
  assert.match(dir.headline, /E0308/);
});

test('points out the exact missing check when code compiles but verification is partial', () => {
  const task2 = lesson1.miniTasks[1];
  const dir = computeLiveGuideDirective(
    baseInput({
      activeTaskId: task2.id,
      currentCode: 'fn main() { println!("hi"); }',
      executeResult: { success: true, stdout: 'hi\n', stderr: '', durationMs: 50 },
      taskVerification: {
        taskId: task2.id,
        status: 'partial',
        message: 'Output did not match expected mutation',
        checks: [
          { label: 'Compiled with rustc', passed: true },
          { label: 'Uses mut binding', passed: false, detail: 'Declare count with `let mut count`.' },
        ],
      },
    })
  );
  assert.equal(dir.tone, 'check-fix');
  assert.match(dir.detail, /let mut count/);
  assert.equal(dir.primaryAction.kind, 'focus-editor');
});

test('celebrates passing Step 1 and directs straight to Load Step 2', () => {
  const task1 = lesson1.miniTasks[0];
  const task2 = lesson1.miniTasks[1];
  const dir = computeLiveGuideDirective(
    baseInput({
      activeTaskId: task1.id,
      completedTaskIds: [task1.id],
      executeResult: { success: true, stdout: 'ok\n', stderr: '', durationMs: 42 },
      taskVerification: {
        taskId: task1.id,
        status: 'pass',
        message: 'Step 1 passed!',
        checks: [{ label: 'Compiled', passed: true }],
      },
    })
  );
  assert.equal(dir.tone, 'celebrate');
  assert.equal(dir.primaryAction.kind, 'load-task');
  assert.equal(dir.primaryAction.taskId, task2.id);
  assert.match(dir.primaryAction.label, /Load Step 2/);
});

test('transitions to Mastery Gate Predict, Coding Drill, and Skill Boost with explicit skill diagnosis after all 3 guided steps pass', () => {
  const allL1Tasks = lesson1.miniTasks.map((t) => t.id);

  const predictDir = computeLiveGuideDirective(
    baseInput({
      completedTaskIds: allL1Tasks,
      activeLessonGateStatus: makeGate({
        guidedTasksPassed: true,
        verifiedTaskCount: 3,
        passedPredictCount: 0,
        requiredPredictCount: 2,
        primarySkillPct: 25,
      }),
    })
  );
  assert.equal(predictDir.tone, 'mastery');
  assert.equal(predictDir.primaryAction.kind, 'open-predict');
  assert.match(predictDir.headline, /Mut & Shadow/);
  assert.match(predictDir.headline, /25% mastery/);
  assert.match(predictDir.primaryAction.label, /Train Mut & Shadow Predict/);
  assert.equal(predictDir.journey[0].status, 'done');
  assert.equal(predictDir.journey[1].status, 'active');

  const drillDir = computeLiveGuideDirective(
    baseInput({
      completedTaskIds: allL1Tasks,
      activeLessonGateStatus: makeGate({
        guidedTasksPassed: true,
        verifiedTaskCount: 3,
        passedPredictCount: 3,
        requiredPredictCount: 2,
        lessonDrillCount: 0,
        requiredLessonDrillCount: 1,
        primarySkillPct: 68,
      }),
    })
  );
  assert.equal(drillDir.tone, 'mastery');
  assert.equal(drillDir.primaryAction.kind, 'open-drill');
  assert.match(drillDir.headline, /Mut & Shadow/);
  assert.match(drillDir.headline, /68% mastery/);
  assert.match(drillDir.primaryAction.label, /Launch Mut & Shadow Drill/);
  assert.equal(drillDir.journey[1].status, 'done');
  assert.equal(drillDir.journey[1].detail, '2/2');
  assert.equal(drillDir.journey[2].status, 'active');
  assert.equal(drillDir.journey[2].detail, '0/1');

  const boostDir = computeLiveGuideDirective(
    baseInput({
      completedTaskIds: allL1Tasks,
      activeLessonGateStatus: makeGate({
        guidedTasksPassed: true,
        verifiedTaskCount: 3,
        passedPredictCount: 3,
        requiredPredictCount: 2,
        lessonDrillCount: 1,
        requiredLessonDrillCount: 1,
        lessonMasteryPassed: false,
        primarySkillPct: 74,
      }),
    })
  );
  assert.equal(boostDir.tone, 'mastery');
  assert.equal(boostDir.primaryAction.kind, 'open-drill');
  assert.match(boostDir.headline, /Mut & Shadow is at 74%/);
  assert.match(boostDir.primaryAction.label, /Boost Mut & Shadow \(74% → 80%\)/);
});

test('celebrates unlocking Lesson 2 once Lesson 1 Mastery Gate passes', () => {
  const allL1Tasks = lesson1.miniTasks.map((t) => t.id);
  const dir = computeLiveGuideDirective(
    baseInput({
      completedTaskIds: allL1Tasks,
      isNextLessonUnlocked: true,
      activeLessonGateStatus: makeGate({
        guidedTasksPassed: true,
        verifiedTaskCount: 3,
        passedPredictCount: 3,
        requiredPredictCount: 2,
        lessonDrillCount: 2,
        requiredLessonDrillCount: 1,
        lessonMasteryPassed: true,
        gatePassed: true,
      }),
    })
  );
  assert.equal(dir.tone, 'celebrate');
  assert.equal(dir.primaryAction.kind, 'next-lesson');
  assert.equal(dir.primaryAction.lessonId, 2);
  assert.equal(dir.journey[1].detail, '2/2');
  assert.equal(dir.journey[2].detail, '1/1');
  assert.equal(dir.journey.every((s) => s.status === 'done'), true);
});

test('directs learner to Synthesis Sprint on checkpoint lessons', () => {
  const lesson3 = DEFAULT_LESSONS[2];
  const allL3Tasks = lesson3.miniTasks.map((t) => t.id);
  const dir = computeLiveGuideDirective(
    baseInput({
      activeLesson: lesson3,
      completedTaskIds: allL3Tasks,
      nextLessonId: 4,
      nextLessonTitle: DEFAULT_LESSONS[3].title,
      activeLessonGateStatus: makeGate({
        lessonId: 3,
        guidedTasksPassed: true,
        verifiedTaskCount: 3,
        passedPredictCount: 2,
        requiredPredictCount: 2,
        lessonDrillCount: 1,
        requiredLessonDrillCount: 1,
        lessonMasteryPassed: true,
        requiresSynthesis: true,
        synthesisPassed: false,
        synthesisSprintPassed: false,
        gatePassed: false,
      }),
    })
  );
  assert.equal(dir.tone, 'mastery');
  assert.equal(dir.primaryAction.kind, 'open-synthesis-sprint');
});

test('guides learner to re-verify stale upgraded tasks first', () => {
  const task2 = lesson1.miniTasks[1];
  const dir = computeLiveGuideDirective(
    baseInput({
      completedTaskIds: [lesson1.miniTasks[0].id],
      staleTaskIds: [task2.id],
    })
  );
  assert.equal(dir.tone, 'check-fix');
  assert.equal(dir.primaryAction.kind, 'load-task');
  assert.equal(dir.primaryAction.taskId, task2.id);
});

test('guides learner through active coding drill before and after compiling', () => {
  const workDir = computeLiveGuideDirective(
    baseInput({
      activeDrill: {
        mode: 'fix-bug',
        title: 'Fix shadow type error',
        explanation: 'Fix the mismatched type by shadowing.',
      },
    })
  );
  assert.equal(workDir.primaryAction.kind, 'run-code');

  const gradeDir = computeLiveGuideDirective(
    baseInput({
      activeDrill: {
        mode: 'fix-bug',
        title: 'Fix shadow type error',
        explanation: 'Fix the mismatched type by shadowing.',
      },
      executeResult: { success: true, stdout: 'ok\n', stderr: '', durationMs: 40 },
    })
  );
  assert.equal(gradeDir.primaryAction.kind, 'check-code');
});

test('WORKBENCH_TOUR_STEPS covers all 6 interactive walkthrough zones', () => {
  assert.equal(WORKBENCH_TOUR_STEPS.length, 6);
  const ids = new Set(WORKBENCH_TOUR_STEPS.map((s) => s.id));
  assert.equal(ids.size, 6);
  for (const step of WORKBENCH_TOUR_STEPS) {
    assert.ok(step.title.length > 5);
    assert.ok(step.body.length > 20);
  }
});

test('resolveGuideSurfaces routes the active Guide Baton across lesson, editor, and output zones', () => {
  const welcome = computeLiveGuideDirective(baseInput());
  assert.deepEqual(resolveGuideSurfaces(welcome), {
    focalPane: 'lesson',
    showInEditor: false,
    showInOutput: false,
  });

  const taskLoaded = computeLiveGuideDirective(
    baseInput({
      activeTaskId: lesson1.miniTasks[0].id,
      currentCode: lesson1.miniTasks[0].starterCode,
    })
  );
  assert.deepEqual(resolveGuideSurfaces(taskLoaded, { isTopGuideVisible: true, isDesktop: true }), {
    focalPane: 'editor',
    showInEditor: true,
    showInOutput: false,
  });

  const compileErr = computeLiveGuideDirective(
    baseInput({
      activeTaskId: lesson1.miniTasks[2].id,
      currentCode: lesson1.miniTasks[2].starterCode,
      executeResult: { success: false, stdout: '', stderr: 'error[E0308]', durationMs: 50 },
      diagnostics: [{ severity: 'error', code: 'E0308', message: 'mismatched types', line: 2 }],
    })
  );
  assert.deepEqual(resolveGuideSurfaces(compileErr, { isTopGuideVisible: true, isDesktop: true }), {
    focalPane: 'output',
    showInEditor: false,
    showInOutput: true,
  });

  const step1FreshPass = computeLiveGuideDirective(
    baseInput({
      activeTaskId: lesson1.miniTasks[0].id,
      completedTaskIds: [lesson1.miniTasks[0].id],
      executeResult: { success: true, stdout: 'ok\n', stderr: '', durationMs: 42 },
      taskVerification: {
        taskId: lesson1.miniTasks[0].id,
        status: 'pass',
        message: 'Step 1 passed!',
        checks: [{ label: 'Compiled', passed: true }],
      },
    })
  );
  assert.deepEqual(resolveGuideSurfaces(step1FreshPass), {
    focalPane: 'output',
    showInEditor: false,
    showInOutput: true,
  });

  const masteryGateWhenIdle = computeLiveGuideDirective(
    baseInput({
      completedTaskIds: lesson1.miniTasks.map((t) => t.id),
      executeResult: null,
      activeLessonGateStatus: makeGate({
        guidedTasksPassed: true,
        verifiedTaskCount: 3,
        passedPredictCount: 2,
        requiredPredictCount: 2,
        lessonDrillCount: 0,
        requiredLessonDrillCount: 1,
      }),
    })
  );
  assert.deepEqual(resolveGuideSurfaces(masteryGateWhenIdle), {
    focalPane: 'lesson',
    showInEditor: false,
    showInOutput: false,
  });

  const running = computeLiveGuideDirective(baseInput({ isRunningRust: true }));
  assert.deepEqual(resolveGuideSurfaces(running, { isTopGuideVisible: false, isDesktop: false }), {
    focalPane: 'output',
    showInEditor: false,
    showInOutput: false,
  });
});
