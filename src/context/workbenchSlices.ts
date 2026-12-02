import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { DEFAULT_LESSONS } from '../data/curriculum';
import type { useTutorCoach } from '../hooks/useTutorCoach';
import type { useWorkbenchProgress } from '../hooks/useWorkbenchProgress';
import type { useRustRunner } from '../hooks/useRustRunner';
import type { useMasteryMentor } from '../hooks/useMasteryMentor';
import type { usePostRunVerifier } from '../hooks/usePostRunVerifier';
import type { useWorkbenchNavigation } from '../hooks/useWorkbenchNavigation';
import type { useStudyPlanner } from '../hooks/useStudyPlanner';
import type { LeftPaneTab } from '../components/LessonPane';
import type { MentorLearnerSnapshot, MentorNudge } from '../utils/mentorEngine';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import type { ForbiddenMatch } from '../utils/specGuard';
import type {
  CurriculumUpgradeRecommendation,
  MiniTask,
  NotificationAction,
  RustcDiagnostic,
  RustRuntimeInfo,
  ScheduledStudyBlock,
} from '../types/workbench';
import type { useWorkbenchLayout } from './useWorkbenchLayout';
import type { useWorkbenchHandlers } from './useWorkbenchHandlers';
import { createShallowSelectorSnapshot, type WorkbenchStore } from './workbenchStore';

export interface WorkbenchRootState {
  progress: ReturnType<typeof useWorkbenchProgress>;
  layout: ReturnType<typeof useWorkbenchLayout>;
  nav: ReturnType<typeof useWorkbenchNavigation>;
  verifier: ReturnType<typeof usePostRunVerifier>;
  runner: ReturnType<typeof useRustRunner>;
  coach: ReturnType<typeof useTutorCoach>;
  mentor: ReturnType<typeof useMasteryMentor>;
  planner: ReturnType<typeof useStudyPlanner>;
  handlers: ReturnType<typeof useWorkbenchHandlers>;
  rustRuntime: RustRuntimeInfo;
  isRulesModalOpen: boolean;
  isMentorOpen: boolean;
  isAbandonPromptOpen: boolean;
  jumpRequest: { line: number; seq: number } | null;
  editorResetEpoch: number;
  modifiedLessonIds: ReadonlySet<number>;
  specWarnings: ForbiddenMatch[];
  diagnostics: RustcDiagnostic[];
  isOutputStale: boolean;
  canRestoreLastPass: boolean;
  nextTaskInLesson: MiniTask | null;
  nextLessonLabel: string | null;
  mentorSnapshot: MentorLearnerSnapshot;
  mentorNudge: MentorNudge | null;
  exportProgressWithMentor: () => WorkbenchProgressBackup;
  handleSelectLesson: (id: number) => void;
  handleGuardedLeftPaneTabChange: (tab: LeftPaneTab) => void;
  handleLoadMiniTask: (task: MiniTask) => void;
  handleLoadPracticeCode: (code: string, title: string) => void;
  handleApplyUpgradeRecommendation: (rec: CurriculumUpgradeRecommendation) => void;
  handleOpenUpgradeChecklist: () => void;
  handleOpenWhatsNewFromModal: () => void;
  handleLaunchPlannedBlock: (block: ScheduledStudyBlock) => void;
  handleStartQuickSprint: (minutes: number) => void;
  handleOpenPlanTab: () => void;
  handleToggleMute1h: () => void;
  handleTriggerNotificationAction: (action: NotificationAction, toastId?: string) => void;
  handleOpenAbandonPrompt: () => void;
  handleStayFocused: () => void;
  handleConfirmBreakLockIn: (reason: string) => void;
}

export const WorkbenchStoreContext =
  createContext<WorkbenchStore<WorkbenchRootState> | null>(null);

const NOOP_SUBSCRIBE = () => () => {};

export function useRequiredSlice<S extends object>(
  hookName: string,
  selector: (state: WorkbenchRootState) => S
): S {
  const store = useContext(WorkbenchStoreContext);
  if (!store) {
    throw new Error(`${hookName} must be used inside a WorkbenchProvider`);
  }
  const getSnapshot = useMemo(
    () => createShallowSelectorSnapshot(store, selector),
    [store, selector]
  );
  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
}

function useOptionalSlice<S extends object>(
  selector: (state: WorkbenchRootState) => S,
  fallback: S
): S {
  const store = useContext(WorkbenchStoreContext);
  const getSnapshot = useMemo(
    () => (store ? createShallowSelectorSnapshot(store, selector) : () => fallback),
    [store, selector, fallback]
  );
  return useSyncExternalStore(
    store ? store.subscribe : NOOP_SUBSCRIBE,
    getSnapshot,
    getSnapshot
  );
}

/**
 * Single-definition slice selectors — each exported slice type is derived directly via
 * `ReturnType<typeof select...>` so adding UI state requires editing only one place.
 */
const selectShellState = (s: WorkbenchRootState) => ({
  totalLessons: DEFAULT_LESSONS.length,
  completedLessonsCount: s.progress.completedLessons.length,
  unlockedLessonsCount: s.progress.gateSnapshot.unlockedLessonIds.length,
  pendingUpgradeCount: s.progress.pendingUpgradeCount,
  staleTaskCount: s.progress.staleTaskIds.length,
  onOpenUpgradeChecklist: s.handleOpenUpgradeChecklist,
  isMentorOpen: s.isMentorOpen,
  isRulesModalOpen: s.isRulesModalOpen,
  isDesktop: s.layout.isDesktop,
  isLgDesktop: s.layout.isLgDesktop,
  mobilePane: s.nav.mobilePane,
  setMobilePane: s.nav.setMobilePane,
  focusMode: s.layout.focusMode,
  leftPanePct: s.layout.leftPanePct,
  setLeftPanePct: s.layout.setLeftPanePct,
  resetLeftPanePct: s.layout.resetLeftPanePct,
  mentorWidthPx: s.layout.mentorWidthPx,
  setMentorWidthPx: s.layout.setMentorWidthPx,
  resetMentorWidthPx: s.layout.resetMentorWidthPx,
  editorSplitPct: s.progress.editorSplitPct,
  setEditorSplitPct: s.progress.setEditorSplitPct,
  activeDragHandle: s.layout.activeDragHandle,
  setActiveDragHandle: s.layout.setActiveDragHandle,
  desktopGridLayout: s.layout.desktopGridLayout,
  handleToggleMentor: s.handlers.handleToggleMentor,
  handleOpenRulesModal: s.handlers.handleOpenRulesModal,
});

const selectLessonPaneState = (s: WorkbenchRootState) => ({
  paneTab: s.nav.leftPaneTab,
  onPaneTabChange: s.handleGuardedLeftPaneTabChange,
  lesson: s.progress.activeLesson,
  lessons: DEFAULT_LESSONS,
  completedLessons: s.progress.completedLessons,
  gateSnapshot: s.progress.gateSnapshot,
  activeLessonGateStatus: s.progress.activeLessonGateStatus,
  totalLessons: DEFAULT_LESSONS.length,
  nextLessonLabel: s.nextLessonLabel,
  customNote: s.progress.rules.lessonNotes[s.progress.activeLesson.id] ?? '',
  isLessonCompleted: s.progress.completedLessons.includes(s.progress.activeLesson.id),
  completedTaskIds: s.progress.completedTaskIds,
  staleTaskIds: s.progress.staleTaskIds,
  activeTaskId: s.progress.activeTaskMeta.id,
  modifiedLessonIds: s.modifiedLessonIds,
  errorCountsByLesson: s.progress.errorCountsByLesson,
  lessonErrorCounts: s.progress.activeLessonErrorCounts,
  masteryStats: s.progress.masteryStats,
  taskAttemptsById: s.progress.taskAttemptsById,
  syntaxHintUsedTaskIds: s.progress.syntaxHintUsedTaskIds,
  nextBestAction: s.nav.nextBestAction,
  onSelectLesson: s.handleSelectLesson,
  onPrefetchLesson: s.handlers.handlePrefetchLesson,
  onClearErrorCounts: s.progress.clearErrorCounts,
  onToggleLessonComplete: s.progress.toggleLessonComplete,
  onToggleTaskComplete: s.progress.toggleTaskComplete,
  onLoadMiniTask: s.handleLoadMiniTask,
  onLoadLessonStarter: s.handlers.handleLoadLessonStarter,
  onPrefetchCode: s.handlers.handlePrefetchCode,
  onNextLesson: s.nav.handleNextLesson,
  onVerifyLessonMastery: s.nav.handleVerifyLessonMastery,
  onStartLessonMasteryPredict: s.nav.handleStartLessonMasteryPredict,
  onStartLessonMasteryDrill: s.nav.handleStartLessonMasteryDrill,
  onStartSynthesisSprint: s.nav.handleStartSynthesisSprint,
  onStartSynthesisDrill: s.nav.handleStartSynthesisDrill,
  onReviewMissedQueue: s.nav.handleReviewMissedQueue,
  onExecuteNextBestAction: s.nav.handleExecuteNextBestAction,
  onSyntaxHintRevealed: s.verifier.handleSyntaxHintRevealed,
  upgradeReport: s.progress.upgradeReport,
  isUpgradeBannerMinimized: s.progress.isUpgradeBannerMinimized,
  onToggleMinimizeUpgradeBanner: s.progress.toggleUpgradeBannerMinimized,
  onApplyUpgradeRecommendation: s.handleApplyUpgradeRecommendation,
  onDismissUpgradeReport: s.progress.dismissUpgradeReport,
  onOpenWhatsNewReport: s.progress.openWhatsNewReport,
  isPaneExpanded: s.layout.focusMode === 'focus-left',
  onToggleExpandPane: s.layout.toggleLeftFocus,
  isPlanConfigured: s.planner.state.isConfigured,
  planDailyMinutes: s.planner.state.config.dailyMinutes,
  planEnforcementMode: s.planner.state.config.enforcementMode,
  todayFocusedMinutes: s.planner.metrics.todayFocusedMinutes,
  todayCompletedBlocks: s.planner.metrics.todayCompletedCount,
  todayTotalBlocks: s.planner.blocks.filter((b) => b.date === s.planner.metrics.todayKey).length,
  nextTodayBlock:
    s.planner.blocks.find(
      (b) => b.date === s.planner.metrics.todayKey && b.status !== 'completed'
    ) ?? null,
  timerPhase: s.planner.state.timer.phase,
  timerRemainingSeconds: s.planner.state.timer.remainingSeconds,
  timerIsRunning: s.planner.state.timer.isRunning,
  onOpenPlanTab: s.handleOpenPlanTab,
  onLaunchPlannedBlock: s.handleLaunchPlannedBlock,
  onApplyMaxVelocityAutopilot: s.planner.applyMaxVelocityAutopilot,
});

const selectMasteryPaneState = (s: WorkbenchRootState) => ({
  activeLesson: s.progress.activeLesson,
  lessons: DEFAULT_LESSONS,
  completedLessons: s.progress.completedLessons,
  gateSnapshot: s.progress.gateSnapshot,
  errorCountsByLesson: s.progress.errorCountsByLesson,
  masteryStats: s.progress.masteryStats,
  onUpdateMasteryStats: s.progress.setMasteryStats,
  campFrontier: s.progress.campFrontier,
  onUpdateCampFrontier: s.progress.setCampFrontier,
  aiPredictQuestions: s.progress.aiPredictQuestions,
  onAddAiPredictQuestion: s.progress.addAiPredictQuestion,
  drillConfig: s.nav.drillConfig,
  isTutorLoading: s.coach.isTutorLoading,
  tutorLoadingMode: s.coach.tutorLoadingMode,
  tutorError: s.coach.tutorError,
  drillResponse: s.progress.drillResponse,
  drillCheckResult: s.coach.drillCheckResult,
  activeDrill: s.progress.activeDrill,
  activeTaskSpec: s.verifier.activeTaskSpec,
  onDrillConfigChange: s.nav.setDrillConfig,
  onRunDrill: s.nav.handleRunDrill,
  onPrefetchSingleDrill: s.coach.prefetchSingleDrill,
  onCancelTutor: s.coach.abortTutor,
  onLoadDrillCode: s.handlers.handleLoadDrillCode,
  onSelectActiveDrillPreview: s.handlers.handleSelectActiveDrillPreview,
  onLoadPracticeCode: s.handleLoadPracticeCode,
  onGeneratePredictQuiz: s.coach.generatePredictQuiz,
  navigationRequest: s.nav.masteryNavRequest,
});

const selectQuirkPaneState = (s: WorkbenchRootState) => ({
  lesson: s.progress.activeLesson,
  isQuirkLoading: s.coach.isQuirkLoading,
  pendingQuirkQuestion: s.coach.pendingQuirkQuestion,
  quirkError: s.coach.quirkError,
  quirkHistory: s.progress.quirkHistory,
  allQuirkHistory: s.progress.allQuirkHistory,
  prefillRequest: s.nav.quirkPrefillRequest,
  onAskQuirk: s.coach.askQuirk,
  onClearQuirkHistory: s.progress.clearQuirkHistory,
  onCancelQuirk: s.coach.abortQuirk,
  onEscalateToMentor: s.handlers.handleEscalateQuirkToMentor,
});

const selectEditorPaneState = (s: WorkbenchRootState) => ({
  sessionKey: `${s.progress.activeLesson.id}:${s.progress.activeTaskMeta.id ?? s.progress.activeTaskMeta.label}`,
  code: s.progress.currentCode,
  activeContextLabel: s.progress.activeTaskMeta.label,
  isRunning: s.runner.isRunningRust,
  diagnostics: s.diagnostics,
  specWarnings: s.specWarnings,
  jumpRequest: s.jumpRequest,
  resetEpoch: s.editorResetEpoch,
  rustRuntime: s.rustRuntime,
  preFlightSuppression: s.verifier.preFlightSuppression,
  canRestoreLastPass: s.canRestoreLastPass,
  onChange: s.handlers.handleCodeChange,
  onRun: s.runner.runRust,
  onFormat: s.handlers.handleFormatEditor,
  onReset: s.handlers.handleResetEditor,
  onRestoreLastPass: s.handlers.handleRestoreLastPassingCode,
  onAskCoach: s.handlers.handleAskCoachFromEditor,
  isEditorExpanded: s.layout.focusMode === 'focus-editor',
  onToggleExpandEditor: s.layout.toggleEditorFocus,
});

const selectCoachOutputState = (s: WorkbenchRootState) => ({
  lesson: s.progress.activeLesson,
  rustRuntime: s.rustRuntime,
  isRunningRust: s.runner.isRunningRust,
  runSeq: s.runner.runSeq,
  executeResult: s.runner.executeResult,
  isOutputStale: s.isOutputStale,
  diagnostics: s.diagnostics,
  taskVerification: s.verifier.taskVerification,
  hasNextTaskInLesson: Boolean(s.nextTaskInLesson),
  onLoadNextTask: s.handlers.handleLoadNextTask,
  onVerifyLessonMastery: s.nav.handleVerifyLessonMastery,
  isTutorLoading: s.coach.isTutorLoading,
  tutorLoadingMode: s.coach.tutorLoadingMode,
  tutorError: s.coach.tutorError,
  errorExplanation: s.coach.errorExplanation,
  drillCheckResult: s.coach.drillCheckResult,
  activeDrill: s.progress.activeDrill,
  onExplainError: s.handlers.handleExplainError,
  onCheckDrillCode: s.handlers.handleCheckDrillCode,
  onOpenQuirkChat: s.nav.handleOpenQuirkChat,
  onCancelTutor: s.coach.abortTutor,
  onJumpToLine: s.handlers.handleJumpToLine,
});

const selectMentorDrawerState = (s: WorkbenchRootState) => ({
  isOpen: s.isMentorOpen,
  onClose: s.handlers.handleCloseMentor,
  snapshot: s.mentorSnapshot,
  nudge: s.mentorNudge,
  messages: s.mentor.messages,
  isLoading: s.mentor.isLoading,
  error: s.mentor.error,
  lastFailedPrompt: s.mentor.lastFailedPrompt,
  onSendMessage: s.mentor.sendMessage,
  onCancel: s.mentor.cancelMentor,
  onClearHistory: s.mentor.clearHistory,
  onRetry: s.mentor.retryLastPrompt,
  onExecuteAction: s.nav.handleExecuteMentorAction,
});

const selectRulesModalState = (s: WorkbenchRootState) => ({
  isOpen: s.isRulesModalOpen,
  rules: s.progress.rules,
  progressSummary: s.progress.progressSummary,
  plannerSummary: {
    isConfigured: s.planner.state.isConfigured,
    dailyMinutes: s.planner.state.config.dailyMinutes,
    scheduledBlocks: s.planner.blocks.length,
    totalFocusedMinutes: s.planner.metrics.totalFocusedMinutes,
  },
  onExportProgress: s.exportProgressWithMentor,
  onImportProgress: s.handlers.handleImportProgress,
  onResetAllProgress: s.handlers.handleResetAllProgress,
  onOpenWhatsNew: s.handleOpenWhatsNewFromModal,
  onSave: s.progress.setRules,
  onClose: s.handlers.handleCloseRulesModal,
});

const selectTutorStream = (s: WorkbenchRootState) => ({
  streamingText: s.coach.streamingText,
  tutorStatusText: s.coach.tutorStatusText,
});

const selectQuirkStream = (s: WorkbenchRootState) => ({
  quirkStreamingText: s.coach.quirkStreamingText,
  quirkStatusText: s.coach.quirkStatusText,
});

const selectMentorStream = (s: WorkbenchRootState) => ({
  mentorStreamingText: s.mentor.streamingText,
  mentorStatusText: s.mentor.statusText,
});

const selectPlannerState = (s: WorkbenchRootState) => ({
  state: s.planner.state,
  blocks: s.planner.blocks,
  metrics: s.planner.metrics,
  activeLessonId: s.progress.activeLesson.id,
  activeLessonLabel: s.progress.activeLesson.shortLabel,
  browserPermission: s.planner.browserPermission,
  onSavePlan: s.planner.createOrUpdatePlan,
  onApplyMaxVelocityAutopilot: s.planner.applyMaxVelocityAutopilot,
  onRebalanceOverdue: s.planner.rebalanceOverdue,
  onLaunchBlock: s.handleLaunchPlannedBlock,
  onStartQuickSprint: s.handleStartQuickSprint,
  onPauseTimer: s.planner.pauseTimer,
  onResumeTimer: s.planner.resumeTimer,
  onCompleteActiveBlock: s.planner.completeActiveBlock,
  onOpenAbandonPrompt: s.handleOpenAbandonPrompt,
  onStartBreak: s.planner.startBreakTimer,
  onToggleBlockComplete: s.planner.toggleBlockComplete,
  onUpdateNotificationPrefs: s.planner.updateNotificationPrefs,
  onRequestBrowserPermission: s.planner.requestBrowserNotificationPermission,
  onSendTestNotification: s.planner.sendTestNotification,
  onExportIcs: s.planner.downloadIcsCalendar,
  onExportMarkdown: s.planner.downloadMarkdownChecklist,
  onExportJson: s.planner.downloadJsonSchedule,
});

const selectGoogleCalendarState = (s: WorkbenchRootState) => ({
  blocks: s.planner.blocks,
  user: s.planner.googleCalendarUser,
  isConnected: s.planner.isGoogleCalendarConnected,
  isBusy: s.planner.isGoogleCalendarBusy,
  error: s.planner.googleCalendarError,
  lastSync: s.planner.googleCalendarLastSync,
  syncProgress: s.planner.googleCalendarProgress,
  onConnect: s.planner.connectGoogleCalendar,
  onDisconnect: s.planner.disconnectGoogleCalendar,
  onSync: s.planner.syncToGoogleCalendar,
  onRemoveSynced: s.planner.removeSyncedGoogleCalendarEvents,
});

const selectPlannerTopBarState = (s: WorkbenchRootState) => ({
  isConfigured: s.planner.state.isConfigured,
  dailyMinutes: s.planner.state.config.dailyMinutes,
  focusBlockMinutes: s.planner.state.config.focusBlockMinutes,
  todayFocusedMinutes: s.planner.metrics.todayFocusedMinutes,
  todayCompletedCount: s.planner.metrics.todayCompletedCount,
  todayTotalBlocks: s.planner.blocks.filter((b) => b.date === s.planner.metrics.todayKey).length,
  nextTodayBlock:
    s.planner.blocks.find(
      (b) => b.date === s.planner.metrics.todayKey && b.status !== 'completed'
    ) ?? null,
  activePaneTab: s.nav.leftPaneTab,
  timer: s.planner.state.timer,
  enforcementMode: s.planner.state.config.enforcementMode,
  notifications: s.planner.state.notifications,
  unreadCount: s.planner.unreadCount,
  notificationPrefs: s.planner.state.notificationPrefs,
  onOpenPlanTab: s.handleOpenPlanTab,
  onApplyMaxVelocityAutopilot: s.planner.applyMaxVelocityAutopilot,
  onLaunchPlannedBlock: s.handleLaunchPlannedBlock,
  onStartQuickSprint: s.handleStartQuickSprint,
  onPauseTimer: s.planner.pauseTimer,
  onResumeTimer: s.planner.resumeTimer,
  onMarkRead: s.planner.markNotificationRead,
  onMarkAllRead: s.planner.markAllNotificationsRead,
  onClearAll: s.planner.clearNotifications,
  onToggleMute1h: s.handleToggleMute1h,
  onTriggerAction: s.handleTriggerNotificationAction,
});

const selectPlannerOverlayState = (s: WorkbenchRootState) => ({
  toasts: s.planner.activeToasts,
  onDismissToast: s.planner.dismissToast,
  onTriggerNotificationAction: s.handleTriggerNotificationAction,
  lockInModalMode: (s.planner.lockInViolation
    ? 'violation'
    : s.isAbandonPromptOpen
      ? 'abandon'
      : null) as 'violation' | 'abandon' | null,
  lockInViolation: s.planner.lockInViolation,
  activeBlockTitle: s.planner.state.timer.activeBlockTitle,
  onStayFocused: s.handleStayFocused,
  onConfirmBreakLockIn: s.handleConfirmBreakLockIn,
});

export type ShellStateValue = ReturnType<typeof selectShellState>;
export type LessonPaneStateValue = ReturnType<typeof selectLessonPaneState>;
export type MasteryPaneStateValue = ReturnType<typeof selectMasteryPaneState>;
export type QuirkPaneStateValue = ReturnType<typeof selectQuirkPaneState>;
export type EditorPaneStateValue = ReturnType<typeof selectEditorPaneState>;
export type CoachOutputStateValue = ReturnType<typeof selectCoachOutputState>;
export type MentorDrawerStateValue = ReturnType<typeof selectMentorDrawerState>;
export type RulesModalStateValue = ReturnType<typeof selectRulesModalState>;
export type TutorStreamContextValue = ReturnType<typeof selectTutorStream>;
export type QuirkStreamContextValue = ReturnType<typeof selectQuirkStream>;
export type MentorStreamContextValue = ReturnType<typeof selectMentorStream>;

export const DEFAULT_TUTOR_STREAM: TutorStreamContextValue = {
  streamingText: '',
  tutorStatusText: '',
};
export const DEFAULT_QUIRK_STREAM: QuirkStreamContextValue = {
  quirkStreamingText: '',
  quirkStatusText: '',
};
export const DEFAULT_MENTOR_STREAM: MentorStreamContextValue = {
  mentorStreamingText: '',
  mentorStatusText: '',
};

function createRequiredSliceHook<S extends object>(
  hookName: string,
  selector: (state: WorkbenchRootState) => S
): () => S {
  return function useSliceHook(): S {
    return useRequiredSlice(hookName, selector);
  };
}

function createOptionalSliceHook<S extends object>(
  selector: (state: WorkbenchRootState) => S,
  fallback: S
): () => S {
  return function useOptionalSliceHook(): S {
    return useOptionalSlice(selector, fallback);
  };
}

export const useShellState = createRequiredSliceHook('useShellState', selectShellState);
export const useLessonPaneState = createRequiredSliceHook(
  'useLessonPaneState',
  selectLessonPaneState
);
export const useMasteryPaneState = createRequiredSliceHook(
  'useMasteryPaneState',
  selectMasteryPaneState
);
export const useQuirkPaneState = createRequiredSliceHook(
  'useQuirkPaneState',
  selectQuirkPaneState
);
export const useEditorPaneState = createRequiredSliceHook(
  'useEditorPaneState',
  selectEditorPaneState
);
export const useCoachOutputState = createRequiredSliceHook(
  'useCoachOutputState',
  selectCoachOutputState
);
export const useMentorDrawerState = createRequiredSliceHook(
  'useMentorDrawerState',
  selectMentorDrawerState
);
export const useRulesModalState = createRequiredSliceHook(
  'useRulesModalState',
  selectRulesModalState
);
export const usePlannerState = createRequiredSliceHook('usePlannerState', selectPlannerState);
export const useGoogleCalendarSlice = createRequiredSliceHook(
  'useGoogleCalendarSlice',
  selectGoogleCalendarState
);
export const usePlannerTopBarState = createRequiredSliceHook(
  'usePlannerTopBarState',
  selectPlannerTopBarState
);
export const usePlannerOverlayState = createRequiredSliceHook(
  'usePlannerOverlayState',
  selectPlannerOverlayState
);

export const useTutorStream = createOptionalSliceHook(selectTutorStream, DEFAULT_TUTOR_STREAM);
export const useQuirkStream = createOptionalSliceHook(selectQuirkStream, DEFAULT_QUIRK_STREAM);
export const useMentorStream = createOptionalSliceHook(
  selectMentorStream,
  DEFAULT_MENTOR_STREAM
);

