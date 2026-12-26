import { IEEE_STANDALONE_LESSON_IDS } from '../data/courseSummaryCatalog';
import type { CourseId } from '../types/course';
import type {
  CurriculumGateSnapshot,
  CurriculumRules,
  LessonMasteryGateStatus,
  LessonSpec,
} from '../types/workbench';
import type { WorkbenchRootState } from './workbenchSlices';
import type { RustWorkbenchRuntimePayload } from './RustWorkbenchRuntime';
import type { StudyPlannerRuntimePayload } from './StudyPlannerRuntime';
import {
  LIGHT_DEFAULT_CAMP_FRONTIER,
  LIGHT_DEFAULT_MASTERY_STATS,
  LIGHT_PLACEHOLDER_LESSONS,
  type LightPlannerSummary,
  type LightRustProgressSummary,
} from './workbenchLightSummary';

export {
  hasCloudSyncEnabledHint,
  LIGHT_DEFAULT_RUST_RUNTIME,
  readInitialPlannerSummary,
  readInitialRustProgressSummary,
} from './workbenchLightSummary';

const EMPTY_NOOP = () => {};
const ASYNC_NOOP = async () => {};
const EMPTY_SET: ReadonlySet<number> = new Set();

const LIGHT_DEFAULT_RULES: CurriculumRules = {
  version: 1,
  allowedSyntax: [],
  forbiddenConcepts: [],
  lessonNotes: {},
};

function buildLightGateSnapshot(
  lessons: readonly LessonSpec[],
  completedLessons: number[]
): CurriculumGateSnapshot {
  const completedSet = new Set(completedLessons);
  const unlockedLessonIds: number[] = [];
  const lockedLessonIds: number[] = [];
  const byLessonId: Record<number, LessonMasteryGateStatus> = {};
  let maxUnlockedLessonId = lessons[0]?.id ?? 1;

  for (let i = 0; i < lessons.length; i++) {
    const lesson = lessons[i];
    const prev = i > 0 ? lessons[i - 1] : null;
    const isUnlocked = i === 0 || (prev !== null && completedSet.has(prev.id));
    const isPassed = completedSet.has(lesson.id);
    if (isUnlocked) {
      unlockedLessonIds.push(lesson.id);
      maxUnlockedLessonId = lesson.id;
    } else {
      lockedLessonIds.push(lesson.id);
    }
    byLessonId[lesson.id] = {
      lessonId: lesson.id,
      isUnlocked,
      guidedTasksPassed: isPassed,
      verifiedTaskCount: isPassed ? 3 : 0,
      totalTaskCount: 3,
      lessonMasteryPassed: isPassed,
      requiresSynthesis: false,
      synthesisPassed: true,
      gatePassed: isPassed,
      primarySkill: lesson.primarySkill,
      primarySkillPct: isPassed ? 100 : 0,
      primarySkillStale: false,
      passedPredictCount: isPassed ? 3 : 0,
      requiredPredictCount: 3,
      unresolvedLessonMissCount: 0,
      lessonDrillCount: isPassed ? 1 : 0,
      requiredLessonDrillCount: 1,
      synthesisBestSprintPct: null,
      synthesisSprintPassed: true,
      synthesisCombinedDrillCount: 0,
      synthesisUnresolvedMissCount: 0,
      guidedCriteria: [],
      lessonMasteryCriteria: [],
      synthesisCriteria: [],
      unlockRequirementSummary: '',
    };
  }

  return {
    maxUnlockedLessonId,
    unlockedLessonIds,
    lockedLessonIds,
    verifiedCompletedLessons: completedLessons,
    byLessonId,
  };
}

export function createLightProgressSlice(params: {
  activeCourseId: CourseId;
  summary: LightRustProgressSummary;
  editorSplitPct: number;
  setEditorSplitPct: (next: number | ((prev: number) => number)) => void;
  ensureFullCurriculumLoaded: () => void;
  waitForRustRuntime: () => Promise<RustWorkbenchRuntimePayload>;
}): WorkbenchRootState['progress'] {
  const {
    activeCourseId,
    summary,
    editorSplitPct,
    setEditorSplitPct,
    ensureFullCurriculumLoaded,
    waitForRustRuntime,
  } = params;
  const scopedLessons =
    activeCourseId === 'ieee754'
      ? LIGHT_PLACEHOLDER_LESSONS.filter((l) => IEEE_STANDALONE_LESSON_IDS.includes(l.id))
      : LIGHT_PLACEHOLDER_LESSONS;
  const activeLesson =
    scopedLessons.find((l) => l.id === summary.activeLessonId) ??
    scopedLessons[0] ??
    LIGHT_PLACEHOLDER_LESSONS[0];
  const gateSnapshot = buildLightGateSnapshot(scopedLessons, summary.completedLessons);
  const activeLessonGateStatus = gateSnapshot.byLessonId[activeLesson.id];

  return {
    activeLessonId: activeLesson.id,
    setActiveLessonId: EMPTY_NOOP,
    activeLesson,
    scopedLessons,
    ensureFullCurriculumLoaded,
    completedLessons: summary.completedLessons,
    rustCompletedLessonsCount: summary.completedLessons.length,
    ieeeCompletedLessonsCount: summary.ieeeCompletedLessonsCount,
    gateSnapshot,
    activeLessonGateStatus,
    completedTaskIds: summary.completedTaskIds,
    staleTaskIds: summary.staleTaskIds,
    codeByLesson: {},
    setCodeByLesson: EMPTY_NOOP,
    codeByTaskId: {},
    setCodeByTaskId: EMPTY_NOOP,
    lastPassingCodeByTaskId: {},
    recordPassingSnippet: EMPTY_NOOP,
    currentCode: '',
    activeTaskByLesson: {},
    setActiveTaskByLesson: EMPTY_NOOP,
    activeTaskMeta: { id: null, label: `Lesson ${activeLesson.id}` },
    activeDrill: null,
    setActiveDrill: EMPTY_NOOP,
    drillResponse: null,
    setDrillResponse: EMPTY_NOOP,
    errorCountsByLesson: {},
    activeLessonErrorCounts: {},
    weakErrorCodes: [],
    rules: LIGHT_DEFAULT_RULES,
    setRules: EMPTY_NOOP,
    rulesFingerprint: '{}',
    editorSplitPct,
    setEditorSplitPct,
    quirkHistory: [],
    allQuirkHistory: [],
    recentDrillTitlesByLesson: {},
    masteryStats: LIGHT_DEFAULT_MASTERY_STATS,
    setMasteryStats: EMPTY_NOOP,
    campFrontier: LIGHT_DEFAULT_CAMP_FRONTIER,
    setCampFrontier: EMPTY_NOOP,
    aiPredictQuestions: [],
    addAiPredictQuestion: EMPTY_NOOP,
    syntaxHintUsedTaskIds: [],
    taskAttemptsById: {},
    learnerProgress: {
      completedTaskCount: summary.completedTaskIds.length,
      completedLessonCount: summary.completedLessons.length,
      previousDrillCount: 0,
    },
    progressSummary: {
      completedLessons: summary.completedLessons.length,
      totalLessons: LIGHT_PLACEHOLDER_LESSONS.length,
      completedTasks: summary.completedTaskIds.length,
      totalTasks: LIGHT_PLACEHOLDER_LESSONS.length * 3,
      savedQuirks: 0,
    },
    addQuirkQA: EMPTY_NOOP,
    clearQuirkHistory: EMPTY_NOOP,
    recordDrillTitle: EMPTY_NOOP,
    recordDrillPass: EMPTY_NOOP,
    markSyntaxHintUsed: EMPTY_NOOP,
    incrementTaskAttempt: EMPTY_NOOP,
    clearTaskAttemptMeta: EMPTY_NOOP,
    recordDiagnosticsForAdaptiveDrills: EMPTY_NOOP,
    decayResolvedErrorCounts: EMPTY_NOOP,
    clearErrorCounts: EMPTY_NOOP,
    toggleLessonComplete: EMPTY_NOOP,
    toggleTaskComplete: EMPTY_NOOP,
    markTaskAndLessonPassed: EMPTY_NOOP,
    upgradeReport: null,
    pendingUpgradeCount: 0,
    isUpgradeBannerMinimized: true,
    setIsUpgradeBannerMinimized: EMPTY_NOOP,
    toggleUpgradeBannerMinimized: EMPTY_NOOP,
    dismissUpgradeReport: EMPTY_NOOP,
    openWhatsNewReport: EMPTY_NOOP,
    exportProgress: async () => (await waitForRustRuntime()).progress.exportProgress(),
    applyImportedProgress: EMPTY_NOOP,
    applyMergedCloudState: EMPTY_NOOP,
    resetAllStoredProgress: EMPTY_NOOP,
  };
}

export function createLightPlannerSlice(params: {
  summary: LightPlannerSummary;
  requestPlannerRuntime: () => void;
  enqueuePlannerAction: (fn: (live: StudyPlannerRuntimePayload) => void) => void;
}): WorkbenchRootState['planner'] {
  const { summary, requestPlannerRuntime, enqueuePlannerAction } = params;
  const completedCount = summary.state.blocks.filter((b) => b.status === 'completed').length;
  const remainingBlocks = summary.state.blocks.filter((b) => b.status !== 'completed');
  const todayBlocksCount = summary.state.blocks.filter((b) => b.date === summary.todayKey).length;
  return {
    state: summary.state,
    blocks: summary.state.blocks,
    metrics: {
      todayKey: summary.todayKey,
      totalRemainingMinutes: remainingBlocks.reduce((s, b) => s + (b.durationMinutes || 0), 0),
      remainingScheduledBlocks: remainingBlocks.length,
      completedBlocksCount: completedCount,
      overdueBlocksCount: 0,
      todayBlocksCount,
      todayCompletedCount: summary.todayCompletedCount,
      todayFocusedMinutes: summary.todayFocusedMinutes,
      totalFocusedMinutes: summary.totalFocusedMinutes,
      adherencePct: 100,
      currentStreakDays: 0,
      projectedFinishDate: null,
      daysToFinish: null,
      velocityMultiplier: 1,
      nextDueBlock: null,
    },
    unreadCount: summary.unreadCount,
    activeToasts: [],
    browserPermission: 'default',
    lockInViolation: null,
    checkStrictLockIn: () => true,
    dismissLockInViolation: EMPTY_NOOP,
    googleCalendarUser: null,
    isGoogleCalendarConnected: false,
    isGoogleCalendarBusy: false,
    googleCalendarError: null,
    googleCalendarLastSync: null,
    googleCalendarProgress: null,
    connectGoogleCalendar: async () => {
      requestPlannerRuntime();
      return false;
    },
    disconnectGoogleCalendar: ASYNC_NOOP,
    syncToGoogleCalendar: async () => {
      requestPlannerRuntime();
      return null;
    },
    removeSyncedGoogleCalendarEvents: async () => {
      requestPlannerRuntime();
      return null;
    },
    createOrUpdatePlan: (...args) => enqueuePlannerAction((live) => live.planner.createOrUpdatePlan(...args)),
    applyMaxVelocityAutopilot: (...args) => enqueuePlannerAction((live) => live.planner.applyMaxVelocityAutopilot(...args)),
    rebalanceOverdue: () => (enqueuePlannerAction((live) => { live.planner.rebalanceOverdue(); }), 0),
    replaceScheduleBlocks: (...args) => enqueuePlannerAction((live) => live.planner.replaceScheduleBlocks(...args)),
    toggleBlockComplete: (...args) => enqueuePlannerAction((live) => live.planner.toggleBlockComplete(...args)),
    downloadIcsCalendar: () => (enqueuePlannerAction((live) => { live.planner.downloadIcsCalendar(); }), ''),
    downloadMarkdownChecklist: () => (enqueuePlannerAction((live) => { live.planner.downloadMarkdownChecklist(); }), ''),
    downloadJsonSchedule: () => (enqueuePlannerAction((live) => { live.planner.downloadJsonSchedule(); }), ''),
    startFocusBlock: (...args) => enqueuePlannerAction((live) => live.planner.startFocusBlock(...args)),
    pauseTimer: () => enqueuePlannerAction((live) => live.planner.pauseTimer()),
    resumeTimer: () => enqueuePlannerAction((live) => live.planner.resumeTimer()),
    completeActiveBlock: () => enqueuePlannerAction((live) => live.planner.completeActiveBlock()),
    abandonActiveBlock: (reason) => enqueuePlannerAction((live) => live.planner.abandonActiveBlock(reason)),
    startBreakTimer: () => enqueuePlannerAction((live) => live.planner.startBreakTimer()),
    dismissToast: (id) => enqueuePlannerAction((live) => live.planner.dismissToast(id)),
    markNotificationRead: (id) => enqueuePlannerAction((live) => live.planner.markNotificationRead(id)),
    markAllNotificationsRead: () => enqueuePlannerAction((live) => live.planner.markAllNotificationsRead()),
    clearNotifications: () => enqueuePlannerAction((live) => live.planner.clearNotifications()),
    updateNotificationPrefs: (prefs) => enqueuePlannerAction((live) => live.planner.updateNotificationPrefs(prefs)),
    requestBrowserNotificationPermission: async () => 'default',
    sendTestNotification: () => enqueuePlannerAction((live) => live.planner.sendTestNotification()),
    restorePlannerFromBackup: async (backup) => enqueuePlannerAction((live) => { void live.planner.restorePlannerFromBackup(backup); }),
    resetPlanner: () => enqueuePlannerAction((live) => live.planner.resetPlanner()),
  };
}

export function createLightRustDomains(params: {
  activeLessonId: number;
  enqueueRustAction: (fn: (live: RustWorkbenchRuntimePayload) => void) => void;
  waitForRustRuntime: () => Promise<RustWorkbenchRuntimePayload>;
  enqueuePlannerAction: (fn: (live: StudyPlannerRuntimePayload) => void) => void;
  openRulesModal: () => void;
  closeRulesModal: () => void;
  toggleMentor: () => void;
  closeMentor: () => void;
  openPlannerDrawer: () => void;
  openAbandonPrompt: () => void;
  stayFocused: () => void;
  confirmBreakLockIn: (reason: string) => void;
  guardedSelectCourse: (courseId: CourseId) => void;
  guardedSelectMathModule: (
    courseId: Parameters<WorkbenchRootState['actions']['handleGuardedSelectMathModule']>[0],
    moduleId: string
  ) => void;
}): Pick<
  WorkbenchRootState,
  'nav' | 'verifier' | 'runner' | 'coach' | 'mentor' | 'derived' | 'handlers' | 'actions'
> {
  const {
    activeLessonId,
    enqueueRustAction,
    waitForRustRuntime,
    enqueuePlannerAction,
    openRulesModal,
    closeRulesModal,
    toggleMentor,
    closeMentor,
    openPlannerDrawer,
    openAbandonPrompt,
    stayFocused,
    confirmBreakLockIn,
    guardedSelectCourse,
    guardedSelectMathModule,
  } = params;

  return {
    nav: {
      leftPaneTab: 'lesson',
      setLeftPaneTab: EMPTY_NOOP,
      mobilePane: 'lesson',
      setMobilePane: EMPTY_NOOP,
      drillConfig: { lessonIds: [activeLessonId], difficulty: 'standard', skillFocus: 'auto' },
      setDrillConfig: EMPTY_NOOP,
      masteryNavRequest: null,
      setMasteryNavRequest: EMPTY_NOOP,
      quirkPrefillRequest: null,
      handleLeftPaneTabChange: (tab) => enqueueRustAction((live) => live.nav.handleLeftPaneTabChange(tab)),
      handleRunDrill: (...args) => enqueueRustAction((live) => live.nav.handleRunDrill(...args)),
      handleNextLesson: () => enqueueRustAction((live) => live.nav.handleNextLesson()),
      handleVerifyLessonMastery: (...args) => enqueueRustAction((live) => live.nav.handleVerifyLessonMastery(...args)),
      handleStartLessonMasteryPredict: (...args) => enqueueRustAction((live) => live.nav.handleStartLessonMasteryPredict(...args)),
      handleStartLessonMasteryDrill: (...args) => enqueueRustAction((live) => live.nav.handleStartLessonMasteryDrill(...args)),
      handleStartSynthesisSprint: (...args) => enqueueRustAction((live) => live.nav.handleStartSynthesisSprint(...args)),
      handleStartSynthesisDrill: (...args) => enqueueRustAction((live) => live.nav.handleStartSynthesisDrill(...args)),
      handleReviewMissedQueue: () => enqueueRustAction((live) => live.nav.handleReviewMissedQueue()),
      handleExecuteNextBestAction: (...args) => enqueueRustAction((live) => live.nav.handleExecuteNextBestAction(...args)),
      handleOpenQuirkChat: (...args) => enqueueRustAction((live) => live.nav.handleOpenQuirkChat(...args)),
      handleExecuteMentorAction: (...args) => enqueueRustAction((live) => live.nav.handleExecuteMentorAction(...args)),
    },
    verifier: {
      activeMiniTask: null,
      activeTaskSpec: null,
      taskVerification: null,
      setTaskVerification: EMPTY_NOOP,
      preFlightSuppression: 'none',
      handleSyntaxHintRevealed: EMPTY_NOOP,
      resetTaskRunTracking: EMPTY_NOOP,
      resetAllRunTracking: EMPTY_NOOP,
      clearLastFailedErrorCodes: EMPTY_NOOP,
      applyPostRunVerification: EMPTY_NOOP,
    },
    runner: {
      isRunningRust: false,
      executeResult: null,
      runSeq: 0,
      lastCompiledCode: null,
      runRust: ASYNC_NOOP,
      clearExecution: EMPTY_NOOP,
      applyExternalExecResult: EMPTY_NOOP,
      warmSnippetsOnServer: EMPTY_NOOP,
    },
    coach: {
      isTutorLoading: false,
      tutorLoadingMode: null,
      streamingText: '',
      tutorStatusText: '',
      tutorError: null,
      setTutorError: EMPTY_NOOP,
      errorExplanation: null,
      setErrorExplanation: EMPTY_NOOP,
      drillCheckResult: null,
      setDrillCheckResult: EMPTY_NOOP,
      isQuirkLoading: false,
      quirkStreamingText: '',
      quirkStatusText: '',
      quirkError: null,
      setQuirkError: EMPTY_NOOP,
      pendingQuirkQuestion: '',
      abortTutor: EMPTY_NOOP,
      abortQuirk: EMPTY_NOOP,
      abortAllTutor: EMPTY_NOOP,
      callTutor: ASYNC_NOOP,
      callTutorStream: ASYNC_NOOP,
      prefetchSingleDrill: EMPTY_NOOP,
      generatePredictQuiz: async () => ({ question: null, error: null }),
      askQuirk: ASYNC_NOOP,
    },
    mentor: {
      messages: [],
      isLoading: false,
      streamingText: '',
      statusText: '',
      error: null,
      lastFailedPrompt: null,
      sendMessage: ASYNC_NOOP,
      cancelMentor: EMPTY_NOOP,
      clearHistory: EMPTY_NOOP,
      replaceHistory: EMPTY_NOOP,
      retryLastPrompt: ASYNC_NOOP,
    },
    derived: {
      specWarnings: [],
      modifiedLessonIds: EMPTY_SET,
      lastPassingCodeForActiveContext: null,
      canRestoreLastPass: false,
      nextTaskInLesson: null,
      nextLessonLabel: null,
      mentorSnapshot: null,
      mentorNudge: null,
      buildMentorSnapshotWithEngine: () => {
        throw new Error('Mentor engine not yet loaded');
      },
    },
    handlers: {
      handleRestoreLastPassingCode: EMPTY_NOOP,
      handlePrefetchLesson: EMPTY_NOOP,
      handlePrefetchCode: EMPTY_NOOP,
      handleCodeChange: EMPTY_NOOP,
      handleResetEditor: EMPTY_NOOP,
      handleFormatEditor: EMPTY_NOOP,
      handleLoadLessonStarter: EMPTY_NOOP,
      handleLoadDrillCode: EMPTY_NOOP,
      handleJumpToLine: EMPTY_NOOP,
      handleOpenRulesModal: openRulesModal,
      handleCloseRulesModal: closeRulesModal,
      handleToggleMentor: toggleMentor,
      handleCloseMentor: closeMentor,
      handleSelectActiveDrillPreview: EMPTY_NOOP,
      handleEscalateQuirkToMentor: EMPTY_NOOP,
      handleImportProgress: (backup) => enqueueRustAction((live) => live.handlers.handleImportProgress(backup)),
      handleResetAllProgress: () => enqueueRustAction((live) => live.handlers.handleResetAllProgress()),
      handleAskCoachFromEditor: EMPTY_NOOP,
      handleLoadNextTask: EMPTY_NOOP,
      handleExplainError: EMPTY_NOOP,
      handleCheckDrillCode: EMPTY_NOOP,
    },
    actions: {
      exportProgressWithMentor: async () =>
        (await waitForRustRuntime()).actions.exportProgressWithMentor(),
      handleSelectLesson: (lessonId) => enqueueRustAction((live) => live.actions.handleSelectLesson(lessonId)),
      handleGuardedLeftPaneTabChange: (tab) =>
        enqueueRustAction((live) => live.actions.handleGuardedLeftPaneTabChange(tab)),
      handleGuardedSelectCourse: guardedSelectCourse,
      handleGuardedSelectMathModule: guardedSelectMathModule,
      handleLoadMiniTask: (task) => enqueueRustAction((live) => live.actions.handleLoadMiniTask(task)),
      handleLoadPracticeCode: (...args) =>
        enqueueRustAction((live) => live.actions.handleLoadPracticeCode(...args)),
      handleApplyUpgradeRecommendation: (rec) =>
        enqueueRustAction((live) => live.actions.handleApplyUpgradeRecommendation(rec)),
      handleOpenUpgradeChecklist: () =>
        enqueueRustAction((live) => live.actions.handleOpenUpgradeChecklist()),
      handleOpenWhatsNewFromModal: () =>
        enqueueRustAction((live) => live.actions.handleOpenWhatsNewFromModal()),
      handleLaunchPlannedBlock: (block) =>
        enqueuePlannerAction((live) => live.plannerActions.handleLaunchPlannedBlock(block)),
      handleStartQuickSprint: (mins) =>
        enqueuePlannerAction((live) => live.plannerActions.handleStartQuickSprint(mins)),
      handleOpenPlanTab: openPlannerDrawer,
      handleToggleMute1h: () =>
        enqueuePlannerAction((live) => live.plannerActions.handleToggleMute1h()),
      handleTriggerNotificationAction: (action, toastId) =>
        enqueuePlannerAction((live) => live.plannerActions.handleTriggerNotificationAction(action, toastId)),
      handleOpenAbandonPrompt: openAbandonPrompt,
      handleStayFocused: stayFocused,
      handleConfirmBreakLockIn: confirmBreakLockIn,
      handleResetAllStoredProgressWithPlanner: () =>
        enqueueRustAction((live) => live.actions.handleResetAllStoredProgressWithPlanner()),
    },
  };
}
