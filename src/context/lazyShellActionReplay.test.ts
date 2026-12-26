import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createRuntimeActionQueue } from './runtimeActionQueue';
import {
  createLightPlannerSlice,
  createLightProgressSlice,
  createLightRustDomains,
  readInitialPlannerSummary,
  readInitialRustProgressSummary,
} from './workbenchLightShell';
import type { RustWorkbenchRuntimePayload } from './RustWorkbenchRuntime';
import type { StudyPlannerRuntimePayload } from './StudyPlannerRuntime';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import type { MiniTask, NotificationAction, ScheduledStudyBlock } from '../types/workbench';

test('createRuntimeActionQueue queues actions before mount, replays in FIFO order, and runs immediately once live', async () => {
  let live: { calls: string[] } | null = null;
  let requestCount = 0;

  const queue = createRuntimeActionQueue<{ calls: string[] }>({
    runtimeName: 'TestRuntime',
    getLive: () => live,
    onRequest: () => {
      requestCount += 1;
    },
  });

  queue.enqueue((rt) => rt.calls.push('first'));
  queue.enqueue((rt) => rt.calls.push('second'));
  const waited = queue.waitFor(500);

  assert.equal(requestCount, 3);
  assert.equal(queue.getPendingCount(), 3);

  live = { calls: [] };
  queue.flush(live);

  assert.deepEqual(live.calls, ['first', 'second']);
  assert.equal(await waited, live);
  assert.equal(queue.getPendingCount(), 0);

  // Subsequent calls execute immediately without re-queueing
  queue.enqueue((rt) => rt.calls.push('third'));
  assert.deepEqual(live.calls, ['first', 'second', 'third']);
  assert.equal(await queue.waitFor(500), live);
});

test('createRuntimeActionQueue.waitFor rejects cleanly when runtime times out', async () => {
  const queue = createRuntimeActionQueue<{ ok: boolean }>({
    runtimeName: 'SlowRuntime',
    getLive: () => null,
    onRequest: () => {},
  });

  await assert.rejects(
    () => queue.waitFor(20),
    /SlowRuntime did not load within 20ms/
  );
  queue.clear();
});

test('lazy-shell Rust & Planner slices replay all 6 dropped-click groups with exact arguments', async () => {
  let liveRust: RustWorkbenchRuntimePayload | null = null;
  let livePlanner: StudyPlannerRuntimePayload | null = null;
  let rustRequests = 0;
  let plannerRequests = 0;
  let mentorToggled = 0;
  let mentorClosed = 0;

  const rustQueue = createRuntimeActionQueue<RustWorkbenchRuntimePayload>({
    runtimeName: 'RustWorkbenchRuntime',
    getLive: () => liveRust,
    onRequest: () => {
      rustRequests += 1;
    },
  });
  const plannerQueue = createRuntimeActionQueue<StudyPlannerRuntimePayload>({
    runtimeName: 'StudyPlannerRuntime',
    getLive: () => livePlanner,
    onRequest: () => {
      plannerRequests += 1;
    },
  });

  const lightProgress = createLightProgressSlice({
    activeCourseId: 'rust',
    summary: readInitialRustProgressSummary(),
    editorSplitPct: 50,
    setEditorSplitPct: () => {},
    ensureFullCurriculumLoaded: () => {
      rustRequests += 1;
    },
    waitForRustRuntime: () => rustQueue.waitFor(500),
  });

  const lightPlanner = createLightPlannerSlice({
    summary: readInitialPlannerSummary(),
    requestPlannerRuntime: () => {
      plannerRequests += 1;
    },
    enqueuePlannerAction: plannerQueue.enqueue,
  });

  const domains = createLightRustDomains({
    activeLessonId: 1,
    enqueueRustAction: rustQueue.enqueue,
    waitForRustRuntime: () => rustQueue.waitFor(500),
    enqueuePlannerAction: plannerQueue.enqueue,
    openRulesModal: () => {},
    closeRulesModal: () => {},
    toggleMentor: () => {
      mentorToggled += 1;
    },
    closeMentor: () => {
      mentorClosed += 1;
    },
    openPlannerDrawer: () => {},
    openAbandonPrompt: () => {},
    stayFocused: () => {},
    confirmBreakLockIn: () => {},
    guardedSelectCourse: () => {},
    guardedSelectMathModule: () => {},
  });

  const sampleTask = { id: 'l7-t1', title: 'Task 1' } as unknown as MiniTask;
  const sampleBackup = { version: 2, activeLessonId: 7 } as unknown as WorkbenchProgressBackup;
  const sampleBlock = { id: 'blk-42', lessonId: 3, durationMinutes: 25 } as unknown as ScheduledStudyBlock;
  const sampleAction: NotificationAction = { kind: 'start-next-block', label: 'Start Block', blockId: 'blk-42' };

  // Fix #2: Rust lesson / nav jumps before runtime hydration
  domains.actions.handleSelectLesson(7);
  domains.actions.handleLoadMiniTask(sampleTask);
  domains.nav.handleLeftPaneTabChange('mastery');
  domains.nav.handleOpenQuirkChat('Why does E0382 happen?');

  // Fix #3: Mentor toggle / close on first click
  domains.handlers.handleToggleMentor();
  domains.handlers.handleCloseMentor();
  assert.equal(mentorToggled, 1);
  assert.equal(mentorClosed, 1);

  // Fix #4: Preferences export / import / reset before runtime hydration
  const exportWithMentorPromise = domains.actions.exportProgressWithMentor();
  const exportBasePromise = lightProgress.exportProgress();
  domains.handlers.handleImportProgress(sampleBackup);
  domains.handlers.handleResetAllProgress();
  domains.actions.handleResetAllStoredProgressWithPlanner();

  // Fix #5: Planner quick actions before runtime hydration
  domains.actions.handleLaunchPlannedBlock(sampleBlock);
  domains.actions.handleStartQuickSprint(25);
  domains.actions.handleToggleMute1h();
  domains.actions.handleTriggerNotificationAction(sampleAction, 'toast-9');

  // Fix #6: NotificationCenterPopover & planner controls before runtime hydration
  lightPlanner.markNotificationRead('notif-1');
  lightPlanner.markAllNotificationsRead();
  lightPlanner.clearNotifications();
  lightPlanner.updateNotificationPrefs({ mutedUntilMs: 123456 });
  lightPlanner.sendTestNotification();
  lightPlanner.toggleBlockComplete('blk-42');
  lightPlanner.pauseTimer();
  lightPlanner.resumeTimer();
  lightPlanner.completeActiveBlock();
  lightPlanner.abandonActiveBlock('interrupted');
  lightPlanner.startBreakTimer();

  assert.ok(rustRequests > 0, 'Rust actions must request RustWorkbenchRuntime');
  assert.ok(plannerRequests > 0, 'Planner actions must request StudyPlannerRuntime');

  const recorded: Array<[string, ...unknown[]]> = [];
  const fakeBackup = { version: 2, activeLessonId: 7, exported: true } as unknown as WorkbenchProgressBackup;

  liveRust = {
    progress: {
      exportProgress: async () => {
        recorded.push(['progress.exportProgress']);
        return fakeBackup;
      },
    },
    nav: {
      handleLeftPaneTabChange: (tab: string) => recorded.push(['nav.handleLeftPaneTabChange', tab]),
      handleOpenQuirkChat: (q?: string) => recorded.push(['nav.handleOpenQuirkChat', q]),
    },
    handlers: {
      handleImportProgress: (b: WorkbenchProgressBackup) => recorded.push(['handlers.handleImportProgress', b]),
      handleResetAllProgress: () => recorded.push(['handlers.handleResetAllProgress']),
    },
    actions: {
      handleSelectLesson: (id: number) => recorded.push(['actions.handleSelectLesson', id]),
      handleLoadMiniTask: (t: MiniTask) => recorded.push(['actions.handleLoadMiniTask', t]),
      exportProgressWithMentor: async () => {
        recorded.push(['actions.exportProgressWithMentor']);
        return fakeBackup;
      },
      handleResetAllStoredProgressWithPlanner: () =>
        recorded.push(['actions.handleResetAllStoredProgressWithPlanner']),
    },
  } as unknown as RustWorkbenchRuntimePayload;

  livePlanner = {
    planner: {
      markNotificationRead: (id: string) => recorded.push(['planner.markNotificationRead', id]),
      markAllNotificationsRead: () => recorded.push(['planner.markAllNotificationsRead']),
      clearNotifications: () => recorded.push(['planner.clearNotifications']),
      updateNotificationPrefs: (prefs: unknown) => recorded.push(['planner.updateNotificationPrefs', prefs]),
      sendTestNotification: () => recorded.push(['planner.sendTestNotification']),
      toggleBlockComplete: (id: string) => recorded.push(['planner.toggleBlockComplete', id]),
      pauseTimer: () => recorded.push(['planner.pauseTimer']),
      resumeTimer: () => recorded.push(['planner.resumeTimer']),
      completeActiveBlock: () => recorded.push(['planner.completeActiveBlock']),
      abandonActiveBlock: (r: string) => recorded.push(['planner.abandonActiveBlock', r]),
      startBreakTimer: () => recorded.push(['planner.startBreakTimer']),
    },
    plannerActions: {
      handleLaunchPlannedBlock: (b: ScheduledStudyBlock) =>
        recorded.push(['plannerActions.handleLaunchPlannedBlock', b]),
      handleStartQuickSprint: (mins: number) =>
        recorded.push(['plannerActions.handleStartQuickSprint', mins]),
      handleToggleMute1h: () => recorded.push(['plannerActions.handleToggleMute1h']),
      handleTriggerNotificationAction: (a: NotificationAction, tid?: string) =>
        recorded.push(['plannerActions.handleTriggerNotificationAction', a, tid]),
    },
  } as unknown as StudyPlannerRuntimePayload;

  rustQueue.flush(liveRust);
  plannerQueue.flush(livePlanner);

  assert.equal(await exportWithMentorPromise, fakeBackup);
  assert.equal(await exportBasePromise, fakeBackup);

  assert.deepEqual(recorded, [
    ['actions.handleSelectLesson', 7],
    ['actions.handleLoadMiniTask', sampleTask],
    ['nav.handleLeftPaneTabChange', 'mastery'],
    ['nav.handleOpenQuirkChat', 'Why does E0382 happen?'],
    ['handlers.handleImportProgress', sampleBackup],
    ['handlers.handleResetAllProgress'],
    ['actions.handleResetAllStoredProgressWithPlanner'],
    ['plannerActions.handleLaunchPlannedBlock', sampleBlock],
    ['plannerActions.handleStartQuickSprint', 25],
    ['plannerActions.handleToggleMute1h'],
    ['plannerActions.handleTriggerNotificationAction', sampleAction, 'toast-9'],
    ['planner.markNotificationRead', 'notif-1'],
    ['planner.markAllNotificationsRead'],
    ['planner.clearNotifications'],
    ['planner.updateNotificationPrefs', { mutedUntilMs: 123456 }],
    ['planner.sendTestNotification'],
    ['planner.toggleBlockComplete', 'blk-42'],
    ['planner.pauseTimer'],
    ['planner.resumeTimer'],
    ['planner.completeActiveBlock'],
    ['planner.abandonActiveBlock', 'interrupted'],
    ['planner.startBreakTimer'],
    ['actions.exportProgressWithMentor'],
    ['progress.exportProgress'],
  ]);
});

test('App.tsx wires Preferences "What\'s New" and global Upgrade Checklist to GovernanceConsoleModal releases tab', () => {
  const appSource = fs.readFileSync(path.join(process.cwd(), 'src', 'App.tsx'), 'utf8');

  // Fix #1: ConnectedRulesModal closes modal and opens global releases console (works on Home/Math/German without Rust runtime)
  assert.match(
    appSource,
    /onOpenWhatsNew=\{\(\)\s*=>\s*\{\s*modal\.onClose\(\);\s*gov\.openConsole\('releases'\);\s*\}\}/
  );

  // Fix #7: TopBar upgrade indicator falls back to global releases console outside an active Rust lesson
  assert.match(
    appSource,
    /onOpenUpgradeChecklist=\{\(\)\s*=>\s*\{[\s\S]*?!isHomeView\s*&&\s*isCodeLab\s*&&\s*!isRustLobby\s*&&\s*pendingUpgradeCount\s*>\s*0[\s\S]*?gov\.openConsole\('releases'\);[\s\S]*?\}\}/
  );
});
