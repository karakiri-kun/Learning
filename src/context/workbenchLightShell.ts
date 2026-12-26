import { IEEE_STANDALONE_LESSON_IDS } from '../data/courseSummaryCatalog';
import type { CourseId } from '../types/course';
import type {
  CurriculumGateSnapshot,
  CurriculumRules,
  LessonMasteryGateStatus,
  LessonSpec,
} from '../types/workbench';
import type { WorkbenchRootState } from './workbenchSlices';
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
}): WorkbenchRootState['progress'] {
  const { activeCourseId, summary, editorSplitPct, setEditorSplitPct, ensureFullCurriculumLoaded } =
    params;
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
    exportProgress: async () => {
      throw new Error('Progress runtime not yet loaded');
    },
    applyImportedProgress: EMPTY_NOOP,
    applyMergedCloudState: EMPTY_NOOP,
    resetAllStoredProgress: EMPTY_NOOP,
  };
}

export function createLightPlannerSlice(params: {
  summary: LightPlannerSummary;
  requestPlannerRuntime: () => void;
}): WorkbenchRootState['planner'] {
  const { summary, requestPlannerRuntime } = params;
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
    createOrUpdatePlan: () => {
      requestPlannerRuntime();
    },
    applyMaxVelocityAutopilot: () => {
      requestPlannerRuntime();
    },
    rebalanceOverdue: () => {
      requestPlannerRuntime();
      return 0;
    },
    toggleBlockComplete: () => {
      requestPlannerRuntime();
    },
    downloadIcsCalendar: () => {
      requestPlannerRuntime();
      return '';
    },
    downloadMarkdownChecklist: () => {
      requestPlannerRuntime();
      return '';
    },
    downloadJsonSchedule: () => {
      requestPlannerRuntime();
      return '';
    },
    startFocusBlock: () => {
      requestPlannerRuntime();
    },
    pauseTimer: () => {
      requestPlannerRuntime();
    },
    resumeTimer: () => {
      requestPlannerRuntime();
    },
    completeActiveBlock: () => {
      requestPlannerRuntime();
    },
    abandonActiveBlock: () => {
      requestPlannerRuntime();
    },
    startBreakTimer: () => {
      requestPlannerRuntime();
    },
    dismissToast: EMPTY_NOOP,
    markNotificationRead: EMPTY_NOOP,
    markAllNotificationsRead: EMPTY_NOOP,
    clearNotifications: EMPTY_NOOP,
    updateNotificationPrefs: EMPTY_NOOP,
    requestBrowserNotificationPermission: async () => 'default',
    sendTestNotification: EMPTY_NOOP,
    restorePlannerFromBackup: async () => {
      requestPlannerRuntime();
    },
    resetPlanner: EMPTY_NOOP,
  };
}

export function createLightRustDomains(params: {
  activeLessonId: number;
  requestRustRuntime: () => void;
  requestPlannerRuntime: () => void;
  openRulesModal: () => void;
  closeRulesModal: () => void;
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
    requestRustRuntime,
    requestPlannerRuntime,
    openRulesModal,
    closeRulesModal,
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
      handleLeftPaneTabChange: () => requestRustRuntime(),
      handleRunDrill: () => requestRustRuntime(),
      handleNextLesson: () => requestRustRuntime(),
      handleVerifyLessonMastery: () => requestRustRuntime(),
      handleStartLessonMasteryPredict: () => requestRustRuntime(),
      handleStartLessonMasteryDrill: () => requestRustRuntime(),
      handleStartSynthesisSprint: () => requestRustRuntime(),
      handleStartSynthesisDrill: () => requestRustRuntime(),
      handleReviewMissedQueue: () => requestRustRuntime(),
      handleExecuteNextBestAction: () => requestRustRuntime(),
      handleOpenQuirkChat: () => requestRustRuntime(),
      handleExecuteMentorAction: () => requestRustRuntime(),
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
      handleToggleMentor: () => requestRustRuntime(),
      handleCloseMentor: EMPTY_NOOP,
      handleSelectActiveDrillPreview: EMPTY_NOOP,
      handleEscalateQuirkToMentor: EMPTY_NOOP,
      handleImportProgress: EMPTY_NOOP,
      handleResetAllProgress: EMPTY_NOOP,
      handleAskCoachFromEditor: EMPTY_NOOP,
      handleLoadNextTask: EMPTY_NOOP,
      handleExplainError: EMPTY_NOOP,
      handleCheckDrillCode: EMPTY_NOOP,
    },
    actions: {
      exportProgressWithMentor: async () => {
        throw new Error('Progress runtime not yet loaded');
      },
      handleSelectLesson: () => requestRustRuntime(),
      handleGuardedLeftPaneTabChange: () => requestRustRuntime(),
      handleGuardedSelectCourse: guardedSelectCourse,
      handleGuardedSelectMathModule: guardedSelectMathModule,
      handleLoadMiniTask: () => requestRustRuntime(),
      handleLoadPracticeCode: () => requestRustRuntime(),
      handleApplyUpgradeRecommendation: () => requestRustRuntime(),
      handleOpenUpgradeChecklist: () => requestRustRuntime(),
      handleOpenWhatsNewFromModal: () => requestRustRuntime(),
      handleLaunchPlannedBlock: () => requestPlannerRuntime(),
      handleStartQuickSprint: () => requestPlannerRuntime(),
      handleOpenPlanTab: openPlannerDrawer,
      handleToggleMute1h: () => requestPlannerRuntime(),
      handleTriggerNotificationAction: () => requestPlannerRuntime(),
      handleOpenAbandonPrompt: openAbandonPrompt,
      handleStayFocused: stayFocused,
      handleConfirmBreakLockIn: confirmBreakLockIn,
      handleResetAllStoredProgressWithPlanner: EMPTY_NOOP,
    },
  };
}
