import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { CURRICULUM_BUNDLES } from '../data/curriculumBundles.ts';
import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import {
  ALL_CURATED_CODING_DRILLS,
  CURATED_BUG_SURGERY,
  CURATED_WRITE_SCRATCH,
} from '../data/mastery/camp/campCuratedCodingDrills.ts';
import {
  buildDeterministicCheckCodeFallback,
  buildDeterministicExplainFallback,
} from '../../shared/offlineFallbacks.ts';
import {
  buildClientOfflineCheckCodeFallback,
  buildClientOfflineExplainFallback,
} from './tutorClientResilience.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function collectTsFiles(dirPath: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

test('public/ directory contains zero unreferenced AI Studio screenshot assets', () => {
  const legacyDir = path.join(REPO_ROOT, 'public/assets/aistudio');
  assert.equal(
    fs.existsSync(legacyDir),
    false,
    'public/assets/aistudio should not exist in public/'
  );

  const movedReferenceDoc = path.join(
    REPO_ROOT,
    'docs/reference/IEEE_Standard_754-2019_Clause3.md'
  );
  assert.equal(
    fs.existsSync(movedReferenceDoc),
    true,
    'IEEE 754 Clause 3 reference markdown should reside in docs/reference/ outside public/'
  );
});

test('server/ production modules import shared domain logic only through /shared/* boundary', () => {
  const serverDir = path.join(REPO_ROOT, 'server');
  const serverFiles = collectTsFiles(serverDir).filter((file) => !file.endsWith('.test.ts'));
  assert.ok(serverFiles.length > 0, 'Expected server production TypeScript files');

  const violations: string[] = [];
  const forbiddenImportPattern = /from\s+['"][^'"]*\/src\//g;

  for (const file of serverFiles) {
    const relPath = path.relative(REPO_ROOT, file).replace(/\\/g, '/');
    const source = fs.readFileSync(file, 'utf8');
    if (forbiddenImportPattern.test(source)) {
      violations.push(relPath);
    }
  }

  assert.deepEqual(
    violations,
    [],
    `server/ production files must import via shared/* instead of reaching into src/*: ${violations.join(', ')}`
  );
});

test('client and server offline fallback helpers delegate to the single shared deterministic engine', () => {
  const lesson1 = DEFAULT_LESSONS[0];
  const sampleStderr =
    'error[E0384]: cannot assign twice to immutable variable `x`\n --> src/main.rs:3:5';

  const serverExplain = buildDeterministicExplainFallback(lesson1, sampleStderr);
  const clientExplain = buildClientOfflineExplainFallback(lesson1, sampleStderr);
  assert.deepEqual(clientExplain, serverExplain);

  const sampleCode = 'fn main() {\n    let flag: bool = true;\n    println!("{flag}");\n}';
  const sampleExec = {
    success: true,
    stdout: 'true\n',
    stderr: '',
    durationMs: 5,
  };
  const activeTask = {
    id: lesson1.miniTasks[0].id,
    stepNumber: lesson1.miniTasks[0].stepNumber,
    title: lesson1.miniTasks[0].title,
    goal: lesson1.miniTasks[0].goal,
    expectedCue: lesson1.miniTasks[0].expectedCue,
    checks: [],
  };

  const serverCheck = buildDeterministicCheckCodeFallback({
    lesson: lesson1,
    code: sampleCode,
    compilerStdout: sampleExec.stdout,
    compilerStderr: sampleExec.stderr,
    compiledCleanly: sampleExec.success,
    activeTask,
  });
  const clientCheck = buildClientOfflineCheckCodeFallback({
    lesson: lesson1,
    code: sampleCode,
    activeTask,
    executeResult: sampleExec,
  });
  assert.deepEqual(clientCheck, serverCheck);
});

test('CURRICULUM_BUNDLES is the single source of truth for curated coding drills across all 3 tracks', () => {
  const bundleDrills = CURRICULUM_BUNDLES.flatMap((b) => b.curatedDrills ?? []);
  assert.equal(bundleDrills.length, ALL_CURATED_CODING_DRILLS.length);
  assert.equal(
    CURATED_BUG_SURGERY.length + CURATED_WRITE_SCRATCH.length,
    ALL_CURATED_CODING_DRILLS.length
  );

  for (const bundle of CURRICULUM_BUNDLES) {
    assert.ok(
      (bundle.curatedDrills ?? []).length > 0,
      `Curriculum bundle "${bundle.id}" must co-locate its curated coding drills`
    );
  }
});

test('4-way client/server/shared/node boundary firewall catches reverse src->server and Node-in-browser leaks', async () => {
  const { auditClientServerBoundaries } = await import('../../scripts/integrationDoctor.ts');
  assert.deepEqual(auditClientServerBoundaries(REPO_ROOT), []);
});

test('all production files stay within strict modular & global 500-line default ceilings', async () => {
  const { auditModularLineCeilings } = await import('../../scripts/integrationDoctor.ts');
  assert.deepEqual(auditModularLineCeilings(REPO_ROOT), []);
});

test('Firebase SDK and googleCalendarClient are never statically imported on initial app load', async () => {
  const { auditLazySdkQuarantine } = await import('../../scripts/integrationDoctor.ts');
  assert.deepEqual(auditLazySdkQuarantine(REPO_ROOT), []);
});

test('External URLs in src/ are registered in shared/externalIntegrations.ts and permitted by production CSP', async () => {
  const { auditExternalOriginsAgainstCsp } = await import('../../scripts/integrationDoctor.ts');
  assert.deepEqual(auditExternalOriginsAgainstCsp(REPO_ROOT), []);
});

test('Idempotent sync engine converges to 0 writes on second pass and catches broken hasChanged adapters', async () => {
  const { auditIdempotentSyncAdapters } = await import('../../scripts/integrationDoctor.ts');
  const { verifyIdempotentSyncAdapterConvergence } = await import('./idempotentSyncEngine.ts');

  assert.deepEqual(auditIdempotentSyncAdapters(), []);

  // Also prove that a buggy adapter whose hasChanged always returns true is caught immediately
  const brokenCheck = verifyIdempotentSyncAdapterConvergence({
    sampleLocalItems: [{ id: 'item-1', title: 'Rust Block' }],
    unownedPersonalRemoteItems: [
      { id: 'personal-1', owned: false, key: null as string | null, title: 'Personal' },
    ],
    adapter: {
      getLocalKey: (item) => item.id,
      getRemoteId: (r) => r.id,
      isOwnedRemote: (r) => r.owned,
      getRemoteLocalKey: (r) => r.key,
      buildPayload: (item) => ({ title: item.title }),
      hasChanged: () => true, // BUG: always reports changed
    },
    projectPayloadToRemote: (localKey, payload, remoteId) => ({
      id: remoteId,
      owned: true,
      key: localKey,
      title: payload.title,
    }),
  });
  assert.equal(brokenCheck.ok, false);
  assert.ok(brokenCheck.errors.some((e) => e.includes('Pass 2 failed idempotence convergence')));
});

test('createLazyModuleLoader deduplicates concurrent loads and recovers after transient failure', async () => {
  const { createLazyModuleLoader } = await import('./lazyClientModule.ts');
  let attempts = 0;

  const loader = createLazyModuleLoader(async () => {
    attempts += 1;
    if (attempts === 1) {
      throw new Error('Transient chunk network error');
    }
    return { ready: true, attemptLoaded: attempts };
  });

  assert.equal(loader.peekLoaded(), null);
  await assert.rejects(() => loader.load(), /Transient chunk network error/);
  assert.equal(loader.peekLoaded(), null);

  // Next concurrent calls share one in-flight promise and cache the resolved module
  const [m1, m2] = await Promise.all([loader.load(), loader.load()]);
  assert.deepEqual(m1, { ready: true, attemptLoaded: 2 });
  assert.equal(m1, m2);
  assert.equal(attempts, 2);
  assert.deepEqual(loader.peekLoaded(), { ready: true, attemptLoaded: 2 });
});

test('defineDeclarativeTaskVerifier DSL verifies bindings, symbolic integer formulas, shadowing, and stdout declaratively', async () => {
  const { defineDeclarativeTaskVerifier } = await import('./verifiers/helpers.ts');
  const { stripRustComments } = await import('./specGuard.ts');

  const verifier = defineDeclarativeTaskVerifier({
    bindings: [
      {
        label: 'Declares immutable u8 binding `high_nibble` = 0x0A',
        name: 'high_nibble',
        mutable: false,
        typeAnnotation: 'u8',
        intValue: 0x0a,
      },
      {
        label: 'Computes `shifted` as `high_nibble << 4` via symbolic formula',
        name: 'shifted',
        symbolicFormula: {
          formula: (env) => ((env.high_nibble ?? 0n) << 4n) & 0xffn,
          requiredRefs: ['high_nibble'],
        },
        printedInPrintln: true,
      },

      {
        label: 'Shadows `flag` at least once and resolves to false',
        name: 'flag',
        requiresShadowing: true,
        resolvesToBool: false,
      },
    ],
    sourcePatterns: [
      {
        label: 'Uses left-shift operator `<<`',
        pattern: /<</,
      },
    ],
    stdoutChecks: [
      {
        label: 'Prints 160 in stdout',
        match: /\b160\b/,
      },
    ],
    passMessage: 'Declarative verifier passed!',
    partialMessage: 'Almost there.',
    failMessage: 'Compilation failed.',
  });

  const passingCode = `
fn main() {
    let high_nibble: u8 = 0x0A;
    let shifted: u8 = high_nibble << 4;
    let flag = true;
    let flag = !flag;
    println!("{shifted} {flag}");
}
`;
  const passResult = verifier({
    taskId: 'dsl-test-1',
    code: passingCode,
    cleanCode: stripRustComments(passingCode),
    stdout: '160 false\n',
    stderr: '',
    compiled: true,
    result: {
      success: true,
      stdout: '160 false\n',
      stderr: '',
      durationMs: 2,
    },
  });
  assert.equal(passResult.status, 'pass');
  assert.ok(passResult.checks.every((c) => c.passed));

  const hardcodedCheatCode = `
fn main() {
    let high_nibble: u8 = 0x0A;
    let shifted: u8 = 160;
    let flag = false;
    println!("{shifted} {flag}");
}
`;
  const partialResult = verifier({
    taskId: 'dsl-test-1',
    code: hardcodedCheatCode,
    cleanCode: stripRustComments(hardcodedCheatCode),
    stdout: '160 false\n',
    stderr: '',
    compiled: true,
    result: {
      success: true,
      stdout: '160 false\n',
      stderr: '',
      durationMs: 2,
    },
  });

  assert.equal(partialResult.status, 'partial');
});

test('auditStarterCodeNotPreSolved & auditOfflineProgressionSolvability verify all 14 lessons and 42 tasks', async () => {
  const {
    auditOfflineProgressionSolvability,
    auditStarterCodeNotPreSolved,
  } = await import('./curriculumIntegrity.ts');
  const { verifyMiniTask } = await import('./taskVerifier.ts');
  const { MASTERY_PREDICT_BANK } = await import('../data/masteryBank.ts');

  const starterIssues = auditStarterCodeNotPreSolved(DEFAULT_LESSONS, verifyMiniTask);
  assert.deepEqual(
    starterIssues,
    [],
    `No miniTask starterCode may pre-pass its verifier: ${starterIssues.map((i) => i.message).join('; ')}`
  );

  const offlineIssues = auditOfflineProgressionSolvability({
    lessons: DEFAULT_LESSONS,
    masteryQuestions: MASTERY_PREDICT_BANK,
    curatedDrills: ALL_CURATED_CODING_DRILLS,
  });
  assert.deepEqual(
    offlineIssues,
    [],
    `All 14 lessons and 6 synthesis checkpoints must be 100% solvable offline: ${offlineIssues.map((i) => i.message).join('; ')}`
  );

  // Verify the simulator immediately catches if a lesson's curated coding drills are missing
  const brokenDrills = ALL_CURATED_CODING_DRILLS.filter((d) => !d.lessons.includes(4));
  const brokenIssues = auditOfflineProgressionSolvability({
    lessons: DEFAULT_LESSONS,
    masteryQuestions: MASTERY_PREDICT_BANK,
    curatedDrills: brokenDrills,
  });
  assert.ok(
    brokenIssues.some((i) => i.message.includes('Lesson 4')),
    'Expected offline simulator to detect missing Lesson 4 curated coding drill'
  );
});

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
    activeLessonId: 3,
    completedLessons: [1, 2],
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3', 'l2-t1', 'l2-t2', 'l2-t3'],
    codeByLesson: {},
    quirkHistoryByLesson: {},
    plannerState: {
      ...snapshot,
      config: {
        ...snapshot.config,
        dailyMinutes: 9999, // out-of-range — must clamp to 240
        studyDays: [0, 1, 99, -1, 1], // invalid & duplicate — must normalize to [0, 1]
      },
      blocks: [
        ...snapshot.blocks,
        {
          id: 'bad-lesson-block',
          date: '2026-12-02',
          startTime: '19:00',
          durationMinutes: 25,
          kind: 'lesson-tasks',
          lessonId: 999, // invalid lesson ID — must drop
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
  assert.ok(validated.data.plannerState);
  assert.equal(validated.data.plannerState.config.dailyMinutes, 240);
  assert.deepEqual(validated.data.plannerState.config.studyDays, [0, 1]);
  assert.ok(
    validated.data.plannerState.blocks.every((b) => b.id !== 'bad-lesson-block'),
    'Sanitizer must drop blocks targeting unknown lesson IDs'
  );

  // Reconcile after import: all 6 guided tasks for Lessons 1 & 2 are completed in the backup,
  // so no `lesson-tasks` block may reschedule L1/L2, while completed history is preserved!
  const reconciled = reconcilePlannerAfterProgressImport({
    importedPlannerState: validated.data.plannerState,
    currentPlannerState: defaultState,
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
  const pendingBlocks = reconciled.nextState.blocks.filter((b) => b.status !== 'completed');
  assert.ok(pendingBlocks.length > 0);
  assert.ok(
    pendingBlocks.every((b) => b.date >= todayKey),
    'Reconciled pending blocks must never be stranded in the past'
  );
  assert.ok(
    pendingBlocks
      .filter((b) => b.kind === 'lesson-tasks' || b.kind === 'mastery-gate')
      .every((b) => b.lessonId !== 1 && b.lessonId !== 2),
    'Reconciled lesson-tasks and mastery-gate blocks must not reschedule restored completedLessons [1, 2]'
  );

  // Legacy backup without plannerState re-syncs an already-configured local planner cleanly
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

test('readmeFreshnessAudit passes on current repo and flags stale live stats or missing scripts', async () => {
  const { auditReadmeFreshness, buildLiveReadmeSnapshot, renderReadmeFactsBlock } = await import(
    '../../scripts/doctor/readmeFreshnessAudit.ts'
  );

  const issues = auditReadmeFreshness(REPO_ROOT);
  assert.deepEqual(issues, []);

  const snap = buildLiveReadmeSnapshot(REPO_ROOT);
  assert.equal(snap.lessonCount, 14);
  assert.equal(snap.microSkillCount, 42);
  assert.equal(snap.totalProblemBankItems, 260);
  assert.equal(snap.probabilityModuleCount, 10);
  assert.equal(snap.probabilityProblemBankItems, 59);
  const rendered = renderReadmeFactsBlock(snap);
  assert.match(rendered, /260 compiler-verified items/);
  assert.match(rendered, /Probability: 10 modules \/ 59 items/);
  assert.match(rendered, /11-check Doctor/);
});





