import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PROBABILITY_TOTAL_ITEMS } from '../data/courseCatalog.ts';
import { PROBABILITY_MODULES } from '../data/courses/probability/index.ts';
import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import { MICRO_SKILL_GRAPH } from '../data/microSkillGraph.ts';
import { PROBLEM_BANK_RECORDS } from '../data/problemBankDb.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('UPGRADED_TASK_LESSON_MAP and buildPersonalizedUpgradeReport automatically handle arbitrary task revisions without hardcoded slugs', async () => {
  const { UPGRADED_TASK_LESSON_MAP } = await import('../data/curriculumManifest.ts');
  const { buildPersonalizedUpgradeReport } = await import('./migration/upgradeReport.ts');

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
  const { resolveTaskLoadPlan } = await import('./progressState.ts');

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
  } = await import('./editorSession.ts');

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
  } = await import('./plannerBackup.ts');
  const {
    buildBackupCurriculumMetadata,
    validateProgressBackup,
  } = await import('./progressBackup.ts');
  const { DEFAULT_MASTERY_STATS } = await import('./masteryEngine.ts');
  const {
    buildDefaultPlannerState,
    buildMaxVelocityStudyPlanConfig,
    generateAdaptiveStudyPlan,
  } = await import('./studyPlannerEngine.ts');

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

test('cloudSyncMerge sanitizes IDs, strips undefineds, and merges local + cloud progress monotonically', async () => {
  const {
    CLOUD_SCHEMA_VERSION,
    mergeCloudAndLocalWorkbenchState,
    mergeCloudCustomPredictQuestions,
    sanitizeCloudId,
    stripUndefinedDeep,
  } = await import('./cloudSyncMerge.ts');
  const { DEFAULT_MASTERY_STATS } = await import('./masteryEngine.ts');

  assert.equal(sanitizeCloudId('ai/pred: KC 1.2!'), 'ai-pred-KC-1-2');
  assert.equal(sanitizeCloudId('   ', 'fallback-id'), 'fallback-id');

  const stripped = stripUndefinedDeep({ a: 1, b: undefined, nested: { ok: true, skip: undefined } });
  assert.deepEqual(stripped, { a: 1, nested: { ok: true } });

  const merged = mergeCloudAndLocalWorkbenchState({
    local: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeLessonId: 2,
      completedLessons: [1],
      completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3', 'l2-t1'],
      staleTaskIds: ['l2-t2'],
      masteryStats: {
        ...DEFAULT_MASTERY_STATS,
        totalAnswered: 5,
        totalCorrect: 4,
        seenQuestionIds: ['q1'],
        passedQuestionIds: ['q1'],
        solvedDrillIds: ['d1'],
      },
    },
    cloud: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeLessonId: 3,
      completedLessons: [1, 2],
      completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3', 'l2-t1', 'l2-t2', 'l2-t3'],
      staleTaskIds: [],
      masteryStats: {
        ...DEFAULT_MASTERY_STATS,
        totalAnswered: 9,
        totalCorrect: 8,
        seenQuestionIds: ['q2'],
        passedQuestionIds: ['q2'],
        solvedDrillIds: ['d2'],
      },
    },
  });

  assert.equal(merged.activeLessonId, 3);
  assert.deepEqual(merged.completedLessons, [1, 2]);
  assert.ok(merged.completedTaskIds.includes('l2-t2'));
  assert.equal(merged.staleTaskIds.includes('l2-t2'), false);
  assert.equal(merged.masteryStats.totalAnswered, 9);
  assert.deepEqual((merged.masteryStats.solvedDrillIds ?? []).sort(), ['d1', 'd2']);
  assert.deepEqual((merged.masteryStats.passedQuestionIds ?? []).sort(), ['q1', 'q2']);

  const mergedQuestions = mergeCloudCustomPredictQuestions(
    [
      {
        id: 'ai-local-1',
        title: 'Local AI Question',
        lessons: [1],
        skillFocus: 'mutability-shadowing',
        microSkillId: 'kc-l1-1',
        difficulty: 'standard',
        specRefs: ['§10.1.1'],
        code: 'fn main() { println!("1"); }',
        prompt: 'What happens?',
        choices: [
          { id: 'a', label: 'Prints 1', category: 'compiles' },
          { id: 'b', label: 'Compile error', category: 'compile-error' },
        ],
        correctChoiceId: 'a',
        expectedOutcome: 'compiles',
        explanation: 'Prints 1.',
        propertyTakeaway: 'Basic println.',
      },
    ],
    [
      {
        problemId: 'ai-cloud-1',
        modality: 'predict-rustc',
        lessonId: 2,
        microSkillId: 'kc-l2-1',
        title: 'Cloud AI Question',
        difficulty: 'edge-case',
        payload: {
          id: 'ai-cloud-1',
          title: 'Cloud AI Question',
          lessons: [2],
          skillFocus: 'numeric-overflow-casts',
          microSkillId: 'kc-l2-1',
          difficulty: 'edge-case',
          specRefs: ['§10.1.2'],
          code: 'fn main() { println!("2"); }',
          prompt: 'What happens?',
          choices: [
            { id: 'a', label: 'Prints 2', category: 'compiles' },
            { id: 'b', label: 'Compile error', category: 'compile-error' },
          ],
          correctChoiceId: 'a',
          expectedOutcome: 'compiles',
          explanation: 'Prints 2.',
          propertyTakeaway: 'Basic println.',
        },
      },
    ]
  );
  assert.equal(mergedQuestions.length, 2);
});

test('guideCalmCopy strips internal KC jargon and keeps primary action labels concise', async () => {
  const { stripGuideHeadlineJargon, shortenGuideActionLabel } = await import('./guideCalmCopy.ts');

  const cleaned = stripGuideHeadlineJargon(
    'Lesson 1 Mastery Gate: pass 1 Mut & Shadow Predict check on In-Place let mut Reassignment (KC 1.2, 77% mastery, 1/2 sub-skills).'
  );
  assert.equal(cleaned.includes('KC 1.2'), false);
  assert.equal(cleaned.includes('77% mastery'), false);
  assert.equal(cleaned.includes('Lesson 1 Mastery Gate:'), false);
  assert.match(cleaned, /^Pass 1 Mut & Shadow Predict check on In-Place let mut Reassignment$/);

  assert.equal(
    shortenGuideActionLabel({ kind: 'open-predict', label: 'Predict KC 1.2 (1/2 sub-skills)', lessonId: 1 }, 1),
    'Start Predict'
  );
  assert.equal(
    shortenGuideActionLabel({ kind: 'open-drill', label: 'Launch Mutability Coding Drill', lessonId: 1 }, 1),
    'Start Drill'
  );
});

test('alphaEvolveAdvisor stays silent at 100/100 and targets exact failing blocks on regression', async () => {
  const { buildEvolveRecommendations, formatEvolveAdvisory } = await import(
    '../../scripts/alphaEvolveAdvisor.ts'
  );
  const { EVOLVE_BLOCK_REGISTRY } = await import('../../scripts/alphaEvolveEngine.ts');

  const perfectReport = {
    timestamp: new Date().toISOString(),
    allBlocksPresent: true,
    blocks: EVOLVE_BLOCK_REGISTRY.map((spec) => ({
      ...spec,
      found: true,
      startLine: 1,
      endLine: 20,
      lineCount: 19,
      code: '// ok',
    })),
    axes: [
      { axis: 'pedagogical-scheduler' as const, title: 'Scheduler', score: 100, heldOutF1: 1, metrics: {}, details: [] },
      { axis: 'preflight-linter' as const, title: 'Linter', score: 100, heldOutF1: 1, metrics: {}, details: [] },
      { axis: 'candidate-verifier' as const, title: 'Verifier', score: 100, heldOutF1: 1, metrics: {}, details: [] },
      { axis: 'bundle-topology' as const, title: 'Bundle', score: 100, heldOutF1: 1, metrics: {}, details: [] },
    ],
    compositeScore: 100,
  };

  assert.deepEqual(buildEvolveRecommendations(perfectReport), []);
  assert.match(formatEvolveAdvisory([]).join('\n'), /Do NOT run --propose right now/);

  const regressedReport = {
    ...perfectReport,
    compositeScore: 88.5,
    axes: perfectReport.axes.map((a) =>
      a.axis === 'bundle-topology'
        ? { ...a, score: 75, heldOutF1: 0, details: ['Chunks > 500 kB: 1'] }
        : a
    ),
  };

  const recs = buildEvolveRecommendations(regressedReport);
  assert.equal(recs.length, 1);
  assert.equal(recs[0].blockId, 'vite-chunk-topology');
  assert.equal(recs[0].severity, 'required');
  assert.equal(recs[0].command, 'npm run evolve -- --propose vite-chunk-topology --apply');
  assert.match(formatEvolveAdvisory(recs).join('\n'), /--repair-failing/);
});

test('readmeFreshnessAudit dynamically matches canonical registry counts without hardcoded magic numbers', async () => {
  const { buildLiveReadmeSnapshot, renderReadmeFactsBlock } = await import(
    '../../scripts/doctor/readmeFreshnessAudit.ts'
  );

  const snap = buildLiveReadmeSnapshot(REPO_ROOT);
  assert.equal(snap.lessonCount, DEFAULT_LESSONS.length);
  assert.equal(snap.microSkillCount, MICRO_SKILL_GRAPH.length);
  assert.equal(snap.totalProblemBankItems, PROBLEM_BANK_RECORDS.length);
  assert.equal(snap.probabilityModuleCount, PROBABILITY_MODULES.length);
  assert.equal(snap.probabilityProblemBankItems, PROBABILITY_TOTAL_ITEMS);
  const rendered = renderReadmeFactsBlock(snap);
  assert.match(rendered, new RegExp(`${PROBLEM_BANK_RECORDS.length} compiler-verified items`));
  assert.match(
    rendered,
    new RegExp(`Probability: ${PROBABILITY_MODULES.length} modules \\/ ${PROBABILITY_TOTAL_ITEMS} items`)
  );
  assert.match(rendered, /11-check Doctor/);
});

test('cloudSyncMerge merges nested mastery maps monotonically and prevents zombie miss resurrection', async () => {
  const { CLOUD_SCHEMA_VERSION, mergeCloudAndLocalWorkbenchState } = await import('./cloudSyncMerge.ts');
  const { DEFAULT_MASTERY_STATS } = await import('./masteryEngine.ts');

  const merged = mergeCloudAndLocalWorkbenchState({
    cloud: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeLessonId: 2,
      completedLessons: [1],
      completedTaskIds: ['l1-t1'],
      staleTaskIds: [],
      masteryStats: {
        ...DEFAULT_MASTERY_STATS,
        passedQuestionIds: ['q-cleared', 'q-cloud'],
        missedQuestionIds: [],
        taskMastery: {
          'l1-t1': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 2000, verifiedRevision: 2 },
        },
        bySkill: {
          'mutability-shadowing': {
            answered: 6,
            correct: 6,
            drillsPassed: 2,
            independentTasksPassed: 3,
            distinctPassedIds: ['q-cleared', 'q-cloud', 'drill:1'],
            lastPracticedAt: 5000,
          },
        },
      },
    },
    local: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeLessonId: 1,
      completedLessons: [],
      completedTaskIds: ['l1-t1'],
      staleTaskIds: [],
      masteryStats: {
        ...DEFAULT_MASTERY_STATS,
        passedQuestionIds: ['q-local'],
        missedQuestionIds: ['q-cleared'],
        missedProgress: {
          'q-cleared': { consecutiveCorrect: 0, nextReviewAt: 1500, lastMissedAt: 1000 },
        },
        taskMastery: {
          'l1-t1': { independence: 'manual', attempts: 1, hintsUsed: 0, completedAt: 3000, verifiedRevision: 1 },
        },
        bySkill: {
          'mutability-shadowing': {
            answered: 1,
            correct: 1,
            drillsPassed: 0,
            independentTasksPassed: 0,
            distinctPassedIds: ['q-local'],
            lastPracticedAt: 4000,
          },
        },
      },
    },
  });

  // Cloud independent task completion must NOT be downgraded to local manual
  assert.equal(merged.masteryStats.taskMastery?.['l1-t1']?.independence, 'independent');
  assert.equal(merged.masteryStats.taskMastery?.['l1-t1']?.verifiedRevision, 2);

  // Nested bySkill must preserve cloud drillsPassed/independentTasksPassed and union distinctPassedIds
  const skill = merged.masteryStats.bySkill['mutability-shadowing'];
  assert.equal(skill.drillsPassed, 2);
  assert.equal(skill.independentTasksPassed, 3);
  assert.deepEqual((skill.distinctPassedIds ?? []).sort(), ['drill:1', 'q-cleared', 'q-cloud', 'q-local']);

  // Cleared miss on cloud (lastPracticedAt=5000) must NOT be resurrected by stale local miss (lastMissedAt=1000)
  assert.equal(merged.masteryStats.missedQuestionIds.includes('q-cleared'), false);
});

test('seededPrimitives & 4-course unification handle ieee754 and linear-algebra across sync, planner, and view-model', async () => {
  const {
    createMulberry32,
    deriveLcgSeed,
    roundTo,
    floatToIeee32Parts,
  } = await import('./seededPrimitives.ts');
  const { MATH_COURSE_IDS } = await import('../data/courses/mathCourses.ts');
  const {
    sanitizeMathProgressBundle,
    mergeMathProgressBundles,
  } = await import('./math/mathProgressMerge.ts');
  const { buildPerCourseProgressDocs } = await import('./cloudSyncLocalStore.ts');
  const {
    buildCourseStudyUnits,
    getCoursePlannerSummary,
    isNonRustStudyBlockVerified,
  } = await import('./planner/coursePlannerAdapter.ts');
  const { selectCourseProgressViewModel } = await import('../hooks/progress/courseLessonScope.ts');
  const { DEFAULT_MASTERY_STATS } = await import('./masteryEngine.ts');

  const { COURSE_CATALOG } = await import('../data/courseCatalog.ts');
  const catalogMathIds = COURSE_CATALOG.filter((c) => c.labMode === 'math').map((c) => c.id).sort();
  assert.deepEqual([...MATH_COURSE_IDS].sort(), catalogMathIds);

  // Seeded PRNG determinism + IEEE 754 binary32 bit extraction
  const rngA = createMulberry32(deriveLcgSeed(42, 7));
  const rngB = createMulberry32(deriveLcgSeed(42, 7));
  assert.equal(roundTo(rngA(), 6), roundTo(rngB(), 6));

  const minusTwoParts = floatToIeee32Parts(-2);
  assert.equal(minusTwoParts.sign, 1);
  assert.equal(minusTwoParts.expBits, 128);
  assert.equal(minusTwoParts.frac, 0);
  assert.equal(minusTwoParts.hex, '0xC0000000');

  // 4-course sanitize & merge
  const sanitized = sanitizeMathProgressBundle({
    'linear-algebra': {
      activeModuleId: 'la-m1',
      completedProblemIds: ['la-m1-p1'],
      passedTrapIds: [],
      attemptsByItemId: { 'la-m1-p1': 1 },
    },
    ieee754: {
      activeModuleId: 'ieee-m1',
      completedProblemIds: ['ieee-m1-p1'],
      passedTrapIds: ['ieee-m1-t1'],
      attemptsByItemId: {},
    },
  });
  assert.ok(sanitized);
  assert.equal(sanitized['linear-algebra']?.activeModuleId, 'la-m1');
  assert.deepEqual(sanitized.ieee754?.passedTrapIds, ['ieee-m1-t1']);

  const mergedBundle = mergeMathProgressBundles(sanitized, {
    ...sanitizeMathProgressBundle(undefined),
    'linear-algebra': {
      activeModuleId: 'la-m2',
      completedProblemIds: ['la-m2-p1'],
      passedTrapIds: ['la-m1-t1'],
      attemptsByItemId: { 'la-m2-p1': 2 },
    },
  });
  assert.ok(mergedBundle);
  assert.deepEqual(mergedBundle['linear-algebra']?.completedProblemIds.slice().sort(), [
    'la-m1-p1',
    'la-m2-p1',
  ]);
  assert.deepEqual(mergedBundle['linear-algebra']?.passedTrapIds, ['la-m1-t1']);

  // Cloud per-course docs include ieee754 & linear-algebra
  const perCourseDocs = buildPerCourseProgressDocs({
    activeLessonId: 1,
    completedTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    mathProgressByCourse: {
      probability: mergedBundle.probability,
      'signals-systems': mergedBundle.signals,
      'linear-algebra': mergedBundle['linear-algebra'],
      ieee754: mergedBundle.ieee754,
    },
  });
  assert.equal(perCourseDocs.length, 3); // rust + linear-algebra + ieee754
  assert.deepEqual(
    perCourseDocs.find((d) => d.courseId === 'ieee754')?.completedItemIds,
    ['ieee-m1-p1']
  );
  assert.deepEqual(
    perCourseDocs.find((d) => d.courseId === 'linear-algebra')?.completedItemIds.slice().sort(),
    ['la-m1-p1', 'la-m2-p1']
  );

  // Planner adapter builds & verifies ieee754 and linear-algebra units cleanly
  const laUnits = buildCourseStudyUnits({
    courseId: 'linear-algebra',
    focusBlockMinutes: 30,
    rustLessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    mathProgressByCourse: { 'linear-algebra': mergedBundle['linear-algebra'] },
  });
  assert.ok(laUnits.length > 0);
  const ieeeSummary = getCoursePlannerSummary({
    courseId: 'ieee754',
    activeLessonId: 1,
    activeLessonLabel: 'Binary32',
    mathProgressByCourse: { ieee754: mergedBundle.ieee754 },
  });
  assert.equal(ieeeSummary.courseId, 'ieee754');
  assert.match(ieeeSummary.activeUnitLabel, /^Module 1/);
  assert.equal(
    isNonRustStudyBlockVerified(
      {
        courseId: 'ieee754',
        moduleId: 'ieee-m1',
        kind: 'mastery-gate',
        lessonId: 1,
        taskIds: ['ieee-m1-t1'],
        status: 'scheduled',
      },
      undefined,
      undefined,
      undefined,
      undefined,
      { ieee754: mergedBundle.ieee754 }
    ),
    true
  );

  // View model reports verified count for linear-algebra and pure-math ieee754
  const laVm = selectCourseProgressViewModel({
    activeCourseId: 'linear-algebra',
    activeCourseLabMode: 'math',
    activeCourseCode: 'EE-ALIN',
    completedCount: 0,
    totalLessons: 14,
    rustCompletedCount: 0,
    ieeeCompletedCount: 0,
    probCuratedIndex: new Set(),
    probTotal: 70,
    probabilityProgress: { completedProblemIds: [], passedTrapIds: [] },
    snsCuratedIndex: new Set(),
    snsTotal: 55,
    signalsProgress: { completedProblemIds: [], passedTrapIds: [] },
    linalgCuratedIndex: new Set(['la-m1-p1', 'la-m1-t1', 'la-m2-p1']),
    linalgTotal: 40,
    linalgProgress: mergedBundle['linear-algebra'],
    ieeeMathCuratedIndex: new Set(['ieee-m1-p1', 'ieee-m1-t1']),
    ieeeMathTotal: 20,
    ieeeMathProgress: mergedBundle.ieee754,
  });
  assert.equal(laVm.progressText, '3/40 verified');
  assert.deepEqual(laVm.progressByCourse['linear-algebra'], { done: 3, total: 40 });
  assert.deepEqual(laVm.progressByCourse.ieee754, { done: 2, total: 20 });
});

function createMemoryLocalStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    get length() {
      return store.size;
    },
  };
}

function withMockWindow(fn: (localStorage: ReturnType<typeof createMemoryLocalStorage>) => Promise<void>) {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryLocalStorage();
  (globalThis as { window?: unknown }).window = {
    localStorage,
    location: { hash: '', origin: 'http://localhost:3000', pathname: '/', search: '' },
    history: { replaceState: () => {} },
  };
  return fn(localStorage).finally(() => {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
}

test('Supabase session refresh silently rotates expired JWTs and persists the rotated token', async () => {
  await withMockWindow(async (localStorage) => {
    const {
      SUPABASE_SESSION_KEY,
      ensureFreshSupabaseSession,
      readRawSupabaseSession,
      readSupabaseSession,
    } = await import('./storage/supabaseRestPrimitives.ts');

    const expiredSession = {
      accessToken: 'expired-jwt',
      refreshToken: 'refresh-1',
      providerToken: 'gcal-old',
      expiresAtMs: Date.now() - 60_000,
      user: {
        uid: 'u-1',
        email: 'learner@example.com',
        displayName: 'Learner',
        photoUrl: '',
      },
    };
    localStorage.setItem(SUPABASE_SESSION_KEY, JSON.stringify(expiredSession));

    assert.equal(readSupabaseSession(), null);
    assert.equal(readRawSupabaseSession()?.accessToken, 'expired-jwt');

    const calls: { url: string; init?: RequestInit }[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      calls.push({ url: String(input), init });
      return new Response(
        JSON.stringify({
          access_token: 'fresh-jwt',
          refresh_token: 'refresh-2',
          expires_in: 3600,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const fresh = await ensureFreshSupabaseSession(120_000, mockFetch);
    assert.ok(fresh);
    assert.equal(fresh.accessToken, 'fresh-jwt');
    assert.equal(fresh.refreshToken, 'refresh-2');
    assert.equal(fresh.providerToken, 'gcal-old');
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/auth\/v1\/token\?grant_type=refresh_token$/);
    assert.equal(calls[0].init?.method, 'POST');
    assert.equal(JSON.parse(String(calls[0].init?.body)).refresh_token, 'refresh-1');

    const persisted = JSON.parse(localStorage.getItem(SUPABASE_SESSION_KEY) ?? '{}');
    assert.equal(persisted.accessToken, 'fresh-jwt');
    assert.equal(persisted.refreshToken, 'refresh-2');
    assert.equal(persisted.providerToken, 'gcal-old');
  });
});

test('refreshSupabaseSession deduplicates concurrent calls via single-flight promise', async () => {
  await withMockWindow(async (localStorage) => {
    const { SUPABASE_SESSION_KEY, refreshSupabaseSession } = await import(
      './storage/supabaseRestPrimitives.ts'
    );

    localStorage.setItem(
      SUPABASE_SESSION_KEY,
      JSON.stringify({
        accessToken: 'stale-jwt',
        refreshToken: 'refresh-single-flight',
        expiresAtMs: Date.now() - 10_000,
        user: { uid: 'u-2', email: 'a@b.com', displayName: 'A', photoUrl: '' },
      })
    );

    let fetchCount = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const mockFetch: typeof fetch = async () => {
      fetchCount += 1;
      await gate;
      return new Response(
        JSON.stringify({
          access_token: 'rotated-once-jwt',
          refresh_token: 'refresh-next',
          expires_in: 3600,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const p1 = refreshSupabaseSession(mockFetch);
    const p2 = refreshSupabaseSession(mockFetch);
    release();
    const [r1, r2] = await Promise.all([p1, p2]);

    assert.equal(fetchCount, 1);
    assert.equal(r1?.accessToken, 'rotated-once-jwt');
    assert.equal(r2?.accessToken, 'rotated-once-jwt');
  });
});

test('refreshSupabaseSession preserves session on 5xx/offline and clears it on 401', async () => {
  await withMockWindow(async (localStorage) => {
    const { SUPABASE_SESSION_KEY, refreshSupabaseSession } = await import(
      './storage/supabaseRestPrimitives.ts'
    );

    const seed = JSON.stringify({
      accessToken: 'old-jwt',
      refreshToken: 'refresh-alive',
      expiresAtMs: Date.now() - 10_000,
      user: { uid: 'u-3', email: 'c@d.com', displayName: 'C', photoUrl: '' },
    });
    localStorage.setItem(SUPABASE_SESSION_KEY, seed);

    const offlineFetch: typeof fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    assert.equal(await refreshSupabaseSession(offlineFetch), null);
    assert.equal(localStorage.getItem(SUPABASE_SESSION_KEY), seed);

    const serverErrorFetch: typeof fetch = async () =>
      new Response('upstream error', { status: 500 });
    assert.equal(await refreshSupabaseSession(serverErrorFetch), null);
    assert.equal(localStorage.getItem(SUPABASE_SESSION_KEY), seed);

    const unauthorizedFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 401 });
    assert.equal(await refreshSupabaseSession(unauthorizedFetch), null);
    assert.equal(localStorage.getItem(SUPABASE_SESSION_KEY), null);
  });
});

test('supabaseRestFetch retries once on HTTP 401 after refreshing the token', async () => {
  await withMockWindow(async (localStorage) => {
    const { SUPABASE_SESSION_KEY, supabaseRestFetch } = await import(
      './storage/supabaseRestPrimitives.ts'
    );

    localStorage.setItem(
      SUPABASE_SESSION_KEY,
      JSON.stringify({
        accessToken: 'jwt-before-401',
        refreshToken: 'refresh-for-401',
        expiresAtMs: Date.now() + 300_000,
        user: { uid: 'u-4', email: 'e@f.com', displayName: 'E', photoUrl: '' },
      })
    );

    const calls: { url: string; auth?: string }[] = [];
    let restAttempts = 0;
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;
      calls.push({ url, auth: headers.Authorization });

      if (url.includes('/auth/v1/token?grant_type=refresh_token')) {
        return new Response(
          JSON.stringify({
            access_token: 'jwt-after-refresh',
            refresh_token: 'refresh-after-401',
            expires_in: 3600,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      restAttempts += 1;
      if (restAttempts === 1) {
        return new Response('JWT expired', { status: 401 });
      }
      return new Response(JSON.stringify([{ ok: true }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const rows = await supabaseRestFetch<{ ok: boolean }[]>({
      path: 'user_profiles?select=id',
      fetchImpl: mockFetch,
    });

    assert.deepEqual(rows, [{ ok: true }]);
    assert.equal(restAttempts, 2);
    assert.equal(calls.length, 3);
    assert.equal(calls[0].auth, 'Bearer jwt-before-401');
    assert.match(calls[1].url, /\/auth\/v1\/token\?grant_type=refresh_token$/);
    assert.equal(calls[2].auth, 'Bearer jwt-after-refresh');
  });
});

test('focusAudioPresets round-trips cleanly through sanitizeWorkbenchCloudPayload and mergeCloudAndLocalWorkbenchState', async () => {
  const {
    CLOUD_SCHEMA_VERSION,
    mergeCloudAndLocalWorkbenchState,
    sanitizeWorkbenchCloudPayload,
  } = await import('./cloudSyncMerge.ts');
  const { DEFAULT_MASTERY_STATS } = await import('./masteryEngine.ts');

  const sanitized = sanitizeWorkbenchCloudPayload({
    schemaVersion: CLOUD_SCHEMA_VERSION,
    activeLessonId: 1,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    focusAudioPresets: [
      {
        id: 'p-bad',
        title: 'Invalid',
        url: 'https://evil.example/video',
        createdAt: 100,
      },
      {
        id: 'p-local',
        title: 'YouTube (jfKfPfyJRdk)',
        url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
        createdAt: 500,
      },
    ],
  });
  assert.equal(sanitized.focusAudioPresets?.length, 1);
  assert.equal(sanitized.focusAudioPresets?.[0].id, 'p-local');

  const merged = mergeCloudAndLocalWorkbenchState({
    local: sanitized,
    cloud: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeLessonId: 1,
      completedLessons: [],
      completedTaskIds: [],
      staleTaskIds: [],
      masteryStats: DEFAULT_MASTERY_STATS,
      focusAudioPresets: [
        {
          id: 'p-cloud-real',
          title: 'Lofi Study Beats',
          url: 'https://youtu.be/jfKfPfyJRdk',
          createdAt: 400,
        },
        {
          id: 'p-cloud-extra',
          title: 'Ambient Rain',
          url: 'https://www.youtube.com/watch?v=5qap5aO4i9A',
          createdAt: 600,
        },
      ],
    },
  });

  assert.equal(merged.focusAudioPresets?.length, 2);
  assert.deepEqual(
    merged.focusAudioPresets?.map((p) => p.title),
    ['Ambient Rain', 'Lofi Study Beats']
  );
});
