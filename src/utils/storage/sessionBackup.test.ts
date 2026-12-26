import assert from 'node:assert/strict';
import test from 'node:test';
import '../../data/courseModuleCatalog.ts';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';

test('UPGRADED_TASK_LESSON_MAP and buildPersonalizedUpgradeReport automatically handle arbitrary task revisions without hardcoded slugs', async () => {
  const { UPGRADED_TASK_LESSON_MAP } = await import('../../data/curriculumManifest.ts');
  const { buildPersonalizedUpgradeReport } = await import('../migration/upgradeReport.ts');

  for (const lesson of DEFAULT_LESSONS) {
    for (const task of lesson.miniTasks) {
      assert.equal(
        UPGRADED_TASK_LESSON_MAP[task.id],
        lesson.id,
        `UPGRADED_TASK_LESSON_MAP must auto-map ${task.id} -> Lesson ${lesson.id}`
      );
    }
  }

  // Simulate a future revision bump on Lesson 4 task `l4-t2` with zero hardcoded branch in upgradeReport.ts
  const report = buildPersonalizedUpgradeReport({
    fromVersion: 4,
    storedRevisions: { 'rust-tuples': 1 },
    completedLessons: [1, 2, 3],
    completedTaskIds: ['l4-t1'],
    staleTaskIds: ['l4-t2'],
    activeLessonId: 4,
    migratedLessonIds: [],
    hasProgress: true,
  });
  assert.ok(report, 'Expected personalized upgrade report for stale l4-t2');
  const l4Rec = report.recommendations.find((r) => r.taskId === 'l4-t2');
  assert.ok(l4Rec, 'Expected generic redo-step recommendation for l4-t2');
  assert.equal(l4Rec.lessonId, 4);
  assert.equal(l4Rec.kind, 'redo-step');
  assert.match(report.summary, /Lesson 4 was reopened/);
});

test('resolveTaskLoadPlan resets completed tasks, completed lessons, and stale steps to fresh starterCode while keeping in-progress drafts', async () => {
  const { resolveTaskLoadPlan } = await import('../progressState.ts');

  const starter = 'fn main() {\n    let is_active: bool = 1;\n}';
  const solved = 'fn main() {\n    let is_active: bool = true;\n}';

  // 1. In-progress (not completed, not stale) restores learner draft
  const inProgress = resolveTaskLoadPlan({
    taskId: 'l1-t3',
    targetLessonId: 1,
    starterCode: starter,
    savedTaskCode: solved,
    completedTaskIds: ['l1-t1'],
    completedLessons: [],
    staleTaskIds: [],
  });
  assert.equal(inProgress.resetToStarter, false);
  assert.equal(inProgress.code, solved);

  // 2. Completed task resets cleanly to starterCode when reloaded into editor
  const completedTaskReload = resolveTaskLoadPlan({
    taskId: 'l1-t3',
    targetLessonId: 1,
    starterCode: starter,
    savedTaskCode: solved,
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    completedLessons: [],
    staleTaskIds: [],
  });
  assert.equal(completedTaskReload.resetToStarter, true);
  assert.equal(completedTaskReload.code, starter);

  // 3. Any task inside a completed lesson resets cleanly to starterCode
  const completedLessonReload = resolveTaskLoadPlan({
    taskId: 'l1-t2',
    targetLessonId: 1,
    starterCode: starter,
    savedTaskCode: solved,
    completedTaskIds: [],
    completedLessons: [1],
    staleTaskIds: [],
  });
  assert.equal(completedLessonReload.resetToStarter, true);
  assert.equal(completedLessonReload.code, starter);

  // 4. Stale upgraded task resets cleanly to starterCode
  const staleReload = resolveTaskLoadPlan({
    taskId: 'l1-t3',
    targetLessonId: 1,
    starterCode: starter,
    savedTaskCode: solved,
    completedTaskIds: [],
    completedLessons: [],
    staleTaskIds: ['l1-t3'],
  });
  assert.equal(staleReload.resetToStarter, true);
  assert.equal(staleReload.code, starter);
});

test('editorSession atomic transition planners keep code, task meta, drill state, tracking, and reset epoch synchronized', async () => {
  const {
    planLoadDrillTransition,
    planLoadLessonStarterTransition,
    planLoadPracticeCodeTransition,
    planLoadTaskTransition,
    planResetActiveBufferTransition,
    planSelectLessonTransition,
  } = await import('../editorSession.ts');

  const lesson1 = DEFAULT_LESSONS[0];
  const task3 = lesson1.miniTasks[2];

  // 1. Selecting an uncompleted lesson does not overwrite its buffer; completed lesson resets cleanly
  assert.equal(
    planSelectLessonTransition({ targetLesson: lesson1, completedLessons: [] }),
    null
  );
  const completedSelect = planSelectLessonTransition({
    targetLesson: lesson1,
    completedLessons: [lesson1.id],
  });
  assert.ok(completedSelect);
  assert.equal(completedSelect.nextCode, lesson1.starterCode);
  assert.equal(completedSelect.nextTaskMeta.id, null);
  assert.deepEqual(completedSelect.nextActiveDrill, { drill: null, targetLessonIds: [lesson1.id] });
  assert.equal(completedSelect.bumpResetEpoch, true);

  // 2. Loading a task preserves in-progress drafts without bumping reset epoch, but resets completed tasks atomically
  const inProgressDraft = 'fn main() {\n    // work in progress\n}';
  const loadDraft = planLoadTaskTransition({
    task: task3,
    targetLessonId: lesson1.id,
    savedTaskCode: inProgressDraft,
    completedTaskIds: [],
    completedLessons: [],
  });
  assert.equal(loadDraft.nextCode, inProgressDraft);
  assert.equal(loadDraft.nextTaskMeta.id, task3.id);
  assert.equal(loadDraft.nextTaskCodeEntry, undefined);
  assert.equal(loadDraft.resetTaskTrackingId, undefined);
  assert.equal(loadDraft.bumpResetEpoch, false);

  const loadCompleted = planLoadTaskTransition({
    task: task3,
    targetLessonId: lesson1.id,
    savedTaskCode: inProgressDraft,
    completedTaskIds: [task3.id],
    completedLessons: [],
  });
  assert.equal(loadCompleted.nextCode, task3.starterCode);
  assert.deepEqual(loadCompleted.nextTaskCodeEntry, {
    taskId: task3.id,
    code: task3.starterCode,
  });
  assert.equal(loadCompleted.resetTaskTrackingId, task3.id);
  assert.equal(loadCompleted.bumpResetEpoch, true);

  // 3. Resetting active buffer resolves active task, active drill, or lesson starter in priority order
  const resetTask = planResetActiveBufferTransition({
    activeLesson: lesson1,
    activeTaskMeta: { id: task3.id, label: `Step ${task3.stepNumber}: ${task3.title}` },
    activeDrill: null,
  });
  assert.equal(resetTask.nextCode, task3.starterCode);
  assert.equal(resetTask.resetTaskTrackingId, task3.id);
  assert.equal(resetTask.bumpResetEpoch, true);

  const drillStarter = 'fn main() {\n    println!("drill");\n}';
  const resetDrill = planResetActiveBufferTransition({
    activeLesson: lesson1,
    activeTaskMeta: { id: null, label: 'AI Drill: Shadowing Check' },
    activeDrill: {
      mode: 'fix-bug',
      title: 'Shadowing Check',
      explanation: 'Fix it',
      requirements: ['Compile'],
      starterCode: drillStarter,
      lessonIds: [lesson1.id],
    },
  });
  assert.equal(resetDrill.nextCode, drillStarter);
  assert.equal(resetDrill.resetTaskTrackingId, undefined);
  assert.equal(resetDrill.bumpResetEpoch, true);

  const resetLessonStarter = planResetActiveBufferTransition({
    activeLesson: lesson1,
    activeTaskMeta: { id: null, label: 'Lesson 1 Example' },
    activeDrill: null,
  });
  assert.equal(resetLessonStarter.nextCode, lesson1.starterCode);
  assert.equal(resetLessonStarter.bumpResetEpoch, true);

  // 4. Starter, drill, and practice planners format & clear/set drill context cleanly
  const starterPlan = planLoadLessonStarterTransition(lesson1);
  assert.equal(starterPlan.nextCode, lesson1.starterCode);
  assert.equal(starterPlan.nextTaskMeta.id, null);
  assert.deepEqual(starterPlan.nextActiveDrill, { drill: null, targetLessonIds: [lesson1.id] });
  assert.equal(starterPlan.bumpResetEpoch, true);

  const drillPlan = planLoadDrillTransition({
    code: 'fn main() {\nlet x = 1;\nprintln!("{x}");\n}',
    title: 'Type Fix',
    activeLessonId: lesson1.id,
    drillContext: {
      mode: 'fix-bug',
      title: 'Type Fix',
      explanation: 'Fix the type',
      requirements: ['Must compile'],
      starterCode: '',
      lessonIds: [1, 2],
    },
  });
  assert.equal(drillPlan.nextTaskMeta.label, 'AI Drill: Type Fix');
  assert.deepEqual(drillPlan.nextActiveDrill?.targetLessonIds, [1, 2]);
  assert.equal(drillPlan.nextActiveDrill?.drill?.starterCode, drillPlan.nextCode);
  assert.equal(drillPlan.bumpResetEpoch, true);

  const practicePlan = planLoadPracticeCodeTransition({
    code: 'fn main() {\nprintln!("hi");\n}',
    title: 'Quirk Demo',
    activeLessonId: lesson1.id,
  });
  assert.equal(practicePlan.nextTaskMeta.id, null);
  assert.equal(practicePlan.nextTaskMeta.label, 'Quirk Demo');
  assert.deepEqual(practicePlan.nextActiveDrill, { drill: null, targetLessonIds: [lesson1.id] });
  assert.equal(practicePlan.bumpResetEpoch, true);
});

test('Study Planner state round-trips through Progress Backup v2, sanitizes untrusted payloads, and auto-reconciles on restore', async () => {
  const {
    extractPlannerBackupSnapshot,
    reconcilePlannerAfterProgressImport,
  } = await import('../plannerBackup.ts');
  const {
    buildBackupCurriculumMetadata,
    validateProgressBackup,
  } = await import('../progressBackup.ts');
  const { DEFAULT_MASTERY_STATS } = await import('../masteryEngine.ts');
  const {
    buildDefaultPlannerState,
    buildMaxVelocityStudyPlanConfig,
    generateAdaptiveStudyPlan,
  } = await import('../studyPlannerEngine.ts');

  const todayKey = '2026-12-02';
  const defaultState = buildDefaultPlannerState(todayKey);
  assert.equal(
    extractPlannerBackupSnapshot(defaultState),
    undefined,
    'Untouched unconfigured planner should be omitted from backup JSON'
  );

  const maxConfig = buildMaxVelocityStudyPlanConfig(todayKey);
  const generated = generateAdaptiveStudyPlan({
    config: maxConfig,
    lessons: DEFAULT_LESSONS,
    completedLessons: [1],
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey,
  });

  const activePlannerState = {
    ...defaultState,
    isConfigured: true,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_500_000,
    config: { ...maxConfig, dailyMinutes: generated.effectiveDailyMinutes },
    blocks: [
      {
        ...generated.blocks[0],
        id: 'completed-hist-1',
        date: '2026-11-30',
        lessonId: 1,
        status: 'completed' as const,
        completedAt: 1_700_000_400_000,
        actualMinutes: 25,
      },
      ...generated.blocks.slice(0, 5),
    ],
    sessionLogs: [
      {
        id: 'log-1',
        blockId: 'completed-hist-1',
        lessonId: 1,
        kind: 'lesson-tasks' as const,
        title: 'Lesson 1 Guided Tasks',
        startedAt: 1_700_000_000_000,
        endedAt: 1_700_001_500_000,
        focusedSeconds: 1500,
        completed: true,
      },
    ],
  };

  const snapshot = extractPlannerBackupSnapshot(activePlannerState);
  assert.ok(snapshot);
  assert.equal(snapshot.isConfigured, true);
  assert.equal(snapshot.config.dailyMinutes, 120);
  assert.equal(snapshot.config.enforcementMode, 'strict');
  assert.equal(snapshot.sessionLogs.length, 1);

  const backupJson = JSON.stringify({
    ...buildBackupCurriculumMetadata([1, 2], ['l1-t1', 'l1-t2', 'l1-t3', 'l2-t1', 'l2-t2', 'l2-t3']),
    exportedAt: '2026-12-02T10:00:00.000Z',
    activeCourseId: 'signals-systems',
    activeLessonId: 3,
    completedLessons: [1, 2],
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3', 'l2-t1', 'l2-t2', 'l2-t3'],
    codeByLesson: {},
    quirkHistoryByLesson: {},
    mathProgress: {
      probability: {
        activeModuleId: 'prob-m3',
        completedProblemIds: ['prob-m1-p1', 'prob-m3-p4'],
        passedTrapIds: ['prob-m1-t1'],
        attemptsByItemId: { 'prob-m1-p1': { attempts: 2, passed: true, lastInput: '0.25' } },
      },
      'signals-systems': {
        activeModuleId: 'sns-m11',
        completedProblemIds: ['sns-m11-p4'],
        passedTrapIds: ['sns-m11-t3'],
        attemptsByItemId: { 'sns-m11-p4': { attempts: 1, passed: true, lastInput: '-2 + 2j' } },
      },
    },
    plannerState: {
      ...snapshot,
      config: {
        ...snapshot.config,
        dailyMinutes: 9999,
        studyDays: [0, 1, 99, -1, 1],
      },
      blocks: [
        ...snapshot.blocks,
        {
          id: 'prob-m1-completed',
          courseId: 'probability',
          moduleId: 'prob-m1',
          date: '2026-12-01',
          startTime: '19:00',
          durationMinutes: 25,
          kind: 'lesson-tasks',
          lessonId: 1,
          title: 'Module 1 (Week 1): Axioms & Bayes',
          subtitle: 'Guided problems',
          taskIds: ['prob-m1-p1', 'invalid-math-id'],
          status: 'completed',
          completedAt: 1_700_000_450_000,
        },
        {
          id: 'bad-lesson-block',
          date: '2026-12-02',
          startTime: '19:00',
          durationMinutes: 25,
          kind: 'lesson-tasks',
          lessonId: 999,
          title: 'Invalid',
          subtitle: '',
          status: 'scheduled',
        },
      ],
    },
  });

  const validated = validateProgressBackup(backupJson);
  assert.equal(validated.ok, true);
  if (!validated.ok) return;
  assert.equal(validated.data.activeCourseId, 'signals-systems');
  assert.equal(validated.data.mathProgress?.probability?.activeModuleId, 'prob-m3');
  assert.deepEqual(validated.data.mathProgress?.probability?.completedProblemIds, ['prob-m1-p1', 'prob-m3-p4']);
  assert.equal(validated.data.mathProgress?.signals?.activeModuleId, 'sns-m11');
  assert.deepEqual(validated.data.mathProgress?.signals?.passedTrapIds, ['sns-m11-t3']);
  assert.ok(validated.data.plannerState);
  assert.equal(validated.data.plannerState.config.dailyMinutes, 600);
  assert.deepEqual(validated.data.plannerState.config.studyDays, [0, 1]);
  assert.ok(
    validated.data.plannerState.blocks.every((b) => b.id !== 'bad-lesson-block'),
    'Sanitizer must drop blocks targeting unknown lesson IDs'
  );
  const probSanitizedBlock = validated.data.plannerState.blocks.find((b) => b.id === 'prob-m1-completed');
  assert.ok(probSanitizedBlock, 'Sanitizer must preserve valid Probability blocks');
  assert.equal(probSanitizedBlock?.courseId, 'probability');
  assert.equal(probSanitizedBlock?.moduleId, 'prob-m1');
  assert.deepEqual(probSanitizedBlock?.taskIds, ['prob-m1-p1']);

  const reconciled = reconcilePlannerAfterProgressImport({
    importedPlannerState: validated.data.plannerState,
    currentPlannerState: defaultState,
    activeCourseId: validated.data.activeCourseId,
    probabilityProgress: validated.data.mathProgress?.probability,
    signalsProgress: validated.data.mathProgress?.signals,
    completedLessons: [1, 2],
    completedTaskIds: validated.data.completedTaskIds,
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey,
  });
  assert.equal(reconciled.restoredFromBackup, true);
  assert.equal(reconciled.nextState.isConfigured, true);
  assert.equal(reconciled.nextState.timer.phase, 'idle');
  assert.equal(reconciled.nextState.sessionLogs.length, 1);
  assert.ok(
    reconciled.nextState.blocks.some((b) => b.id === 'completed-hist-1' && b.status === 'completed'),
    'Historical completed blocks must be preserved on restore'
  );
  assert.ok(
    reconciled.nextState.blocks.some((b) => b.id === 'prob-m1-completed' && b.status === 'completed'),
    'Verified completed Probability blocks must be preserved on multi-course restore'
  );
  assert.ok(
    reconciled.nextState.blocks.some((b) => b.courseId === 'probability' && b.status !== 'completed'),
    'Reconciled multi-course schedule must regenerate remaining Probability study blocks'
  );
  const pendingBlocks = reconciled.nextState.blocks.filter((b) => b.status !== 'completed');
  assert.ok(pendingBlocks.length > 0);
  assert.ok(
    pendingBlocks.every((b) => b.date >= todayKey),
    'Reconciled pending blocks must never be stranded in the past'
  );
  assert.ok(
    pendingBlocks
      .filter((b) => (b.courseId ?? 'rust') === 'rust' && (b.kind === 'lesson-tasks' || b.kind === 'mastery-gate'))
      .every((b) => b.lessonId !== 1 && b.lessonId !== 2),
    'Reconciled Rust lesson-tasks and mastery-gate blocks must not reschedule restored completedLessons [1, 2]'
  );

  const legacyReconciled = reconcilePlannerAfterProgressImport({
    importedPlannerState: undefined,
    currentPlannerState: activePlannerState,
    completedLessons: [1, 2, 3],
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3', 'l2-t1', 'l2-t2', 'l2-t3', 'l3-t1', 'l3-t2', 'l3-t3'],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey,
  });
  assert.equal(legacyReconciled.restoredFromBackup, false);
  const legacyPending = legacyReconciled.nextState.blocks.filter((b) => b.status !== 'completed');
  assert.ok(
    legacyPending
      .filter((b) => b.kind === 'lesson-tasks' || b.kind === 'mastery-gate')
      .every((b) => b.lessonId >= 4),
    'Legacy restore must re-pack local planner so completed lessons 1..3 are no longer scheduled for tasks or gates'
  );
});
