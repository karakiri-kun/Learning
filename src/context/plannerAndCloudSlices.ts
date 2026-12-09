import type { WorkbenchRootState } from './workbenchSlices';

export const selectPlannerState = (s: WorkbenchRootState) => ({
  state: s.planner.state,
  blocks: s.planner.blocks,
  metrics: s.planner.metrics,
  activeLessonId: s.progress.activeLesson.id,
  activeLessonLabel: s.progress.activeLesson.shortLabel,
  browserPermission: s.planner.browserPermission,
  onSavePlan: s.planner.createOrUpdatePlan,
  onResetPlanner: s.planner.resetPlanner,
  onApplyMaxVelocityAutopilot: s.planner.applyMaxVelocityAutopilot,
  onRebalanceOverdue: s.planner.rebalanceOverdue,
  onLaunchBlock: s.actions.handleLaunchPlannedBlock,
  onStartQuickSprint: s.actions.handleStartQuickSprint,
  onStartFocusBlock: s.planner.startFocusBlock,
  onPauseTimer: s.planner.pauseTimer,
  onResumeTimer: s.planner.resumeTimer,
  onCompleteActiveBlock: s.planner.completeActiveBlock,
  onOpenAbandonPrompt: s.actions.handleOpenAbandonPrompt,
  onStartBreak: s.planner.startBreakTimer,
  onToggleBlockComplete: s.planner.toggleBlockComplete,
  onUpdateNotificationPrefs: s.planner.updateNotificationPrefs,
  onRequestBrowserPermission: s.planner.requestBrowserNotificationPermission,
  onSendTestNotification: s.planner.sendTestNotification,
  onExportIcs: s.planner.downloadIcsCalendar,
  onExportMarkdown: s.planner.downloadMarkdownChecklist,
  onExportJson: s.planner.downloadJsonSchedule,
});

export const selectGoogleCalendarState = (s: WorkbenchRootState) => ({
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

export const selectPlannerTopBarState = (s: WorkbenchRootState) => ({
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
  onOpenPlanTab: s.actions.handleOpenPlanTab,
  onApplyMaxVelocityAutopilot: s.planner.applyMaxVelocityAutopilot,
  onLaunchPlannedBlock: s.actions.handleLaunchPlannedBlock,
  onStartQuickSprint: s.actions.handleStartQuickSprint,
  onPauseTimer: s.planner.pauseTimer,
  onResumeTimer: s.planner.resumeTimer,
  onMarkRead: s.planner.markNotificationRead,
  onMarkAllRead: s.planner.markAllNotificationsRead,
  onClearAll: s.planner.clearNotifications,
  onToggleMute1h: s.actions.handleToggleMute1h,
  onTriggerAction: s.actions.handleTriggerNotificationAction,
});

export const selectPlannerOverlayState = (s: WorkbenchRootState) => ({
  toasts: s.planner.activeToasts,
  onDismissToast: s.planner.dismissToast,
  onTriggerNotificationAction: s.actions.handleTriggerNotificationAction,
  lockInModalMode: (s.planner.lockInViolation
    ? 'violation'
    : s.ui.isAbandonPromptOpen
      ? 'abandon'
      : null) as 'violation' | 'abandon' | null,
  lockInViolation: s.planner.lockInViolation,
  activeBlockTitle: s.planner.state.timer.activeBlockTitle,
  onStayFocused: s.actions.handleStayFocused,
  onConfirmBreakLockIn: s.actions.handleConfirmBreakLockIn,
});

export const selectCloudAccountState = (s: WorkbenchRootState) => ({
  user: s.cloud.user,
  isBusy: s.cloud.isBusy,
  authError: s.cloud.authError,
  signIn: s.cloud.signIn,
  signOut: s.cloud.signOut,
});

export const selectProblemBankCloudState = (s: WorkbenchRootState) => ({
  isCloudSignedIn: Boolean(s.cloud.user),
  customProblems: s.cloud.customProblems,
  recentAttempts: s.cloud.recentAttempts,
  saveCustomProblem: s.cloud.saveCustomProblem,
  deleteCustomProblem: s.cloud.deleteCustomProblem,
  recordCloudAttempt: s.cloud.recordCloudAttempt,
});

export const selectLessonNavigationSlice = (s: WorkbenchRootState) => ({
  paneTab: s.nav.leftPaneTab,
  onPaneTabChange: s.actions.handleGuardedLeftPaneTabChange,
  lesson: s.progress.activeLesson,
  lessons: s.progress.scopedLessons,
  totalLessons: s.progress.scopedLessons.length,
  completedLessons: s.progress.completedLessons,
  gateSnapshot: s.progress.gateSnapshot,
  isPaneExpanded: s.layout.focusMode === 'focus-left',
  onToggleExpandPane: s.layout.toggleLeftFocus,
  onSelectLesson: s.actions.handleSelectLesson,
  onPrefetchLesson: s.handlers.handlePrefetchLesson,
});

export const selectLessonTaskProgressSlice = (s: WorkbenchRootState) => ({
  lesson: s.progress.activeLesson,
  activeLessonGateStatus: s.progress.activeLessonGateStatus,
  completedTaskIds: s.progress.completedTaskIds,
  staleTaskIds: s.progress.staleTaskIds,
  activeTaskId: s.progress.activeTaskMeta.id,
  masteryStats: s.progress.masteryStats,
  taskAttemptsById: s.progress.taskAttemptsById,
  syntaxHintUsedTaskIds: s.progress.syntaxHintUsedTaskIds,
  onLoadMiniTask: s.actions.handleLoadMiniTask,
  onLoadLessonStarter: s.handlers.handleLoadLessonStarter,
  onPrefetchCode: s.handlers.handlePrefetchCode,
  onSyntaxHintRevealed: s.verifier.handleSyntaxHintRevealed,
});

export const selectLessonMasteryActionsSlice = (s: WorkbenchRootState) => ({
  nextLessonLabel: s.derived.nextLessonLabel,
  nextBestAction: s.nav.nextBestAction,
  onNextLesson: s.nav.handleNextLesson,
  onVerifyLessonMastery: s.nav.handleVerifyLessonMastery,
  onStartLessonMasteryPredict: s.nav.handleStartLessonMasteryPredict,
  onStartLessonMasteryDrill: s.nav.handleStartLessonMasteryDrill,
  onStartSynthesisSprint: s.nav.handleStartSynthesisSprint,
  onStartSynthesisDrill: s.nav.handleStartSynthesisDrill,
  onReviewMissedQueue: s.nav.handleReviewMissedQueue,
  onExecuteNextBestAction: s.nav.handleExecuteNextBestAction,
});
