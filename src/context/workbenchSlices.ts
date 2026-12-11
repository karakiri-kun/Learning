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
import type { useCloudSync } from '../hooks/useCloudSync';
import type { RustcDiagnostic, RustRuntimeInfo } from '../types/workbench';
import type { useWorkbenchLayout } from './useWorkbenchLayout';
import type { useWorkbenchHandlers } from './useWorkbenchHandlers';
import type { useWorkbenchDerivedState } from './useWorkbenchDerivedState';
import type { useWorkbenchCoordinatorActions } from './useWorkbenchCoordinatorActions';
import { createShallowSelectorSnapshot, type WorkbenchStore } from './workbenchStore';
import {
  selectCloudAccountState,
  selectGoogleCalendarState,
  selectLessonMasteryActionsSlice,
  selectLessonNavigationSlice,
  selectLessonTaskProgressSlice,
  selectPlannerOverlayState,
  selectPlannerState,
  selectPlannerTopBarState,
  selectProblemBankCloudState,
} from './plannerAndCloudSlices';

export interface WorkbenchUiSliceState {
  rustRuntime: RustRuntimeInfo;
  isRulesModalOpen: boolean;
  isMentorOpen: boolean;
  isAbandonPromptOpen: boolean;
  jumpRequest: { line: number; seq: number } | null;
  editorResetEpoch: number;
  diagnostics: RustcDiagnostic[];
  isOutputStale: boolean;
}

export interface WorkbenchRootState {
  progress: ReturnType<typeof useWorkbenchProgress>;
  cloud: ReturnType<typeof useCloudSync>;
  layout: ReturnType<typeof useWorkbenchLayout>;
  nav: ReturnType<typeof useWorkbenchNavigation>;
  verifier: ReturnType<typeof usePostRunVerifier>;
  runner: ReturnType<typeof useRustRunner>;
  coach: ReturnType<typeof useTutorCoach>;
  mentor: ReturnType<typeof useMasteryMentor>;
  planner: ReturnType<typeof useStudyPlanner>;
  handlers: ReturnType<typeof useWorkbenchHandlers>;
  derived: ReturnType<typeof useWorkbenchDerivedState>;
  actions: ReturnType<typeof useWorkbenchCoordinatorActions>;
  ui: WorkbenchUiSliceState;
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
 * `ReturnType<typeof select...>` from domain-grouped root sub-objects.
 */
const selectShellState = (s: WorkbenchRootState) => ({
  totalLessons: s.progress.scopedLessons.length,
  completedLessonsCount: s.progress.completedLessons.length,
  rustCompletedLessonsCount: s.progress.rustCompletedLessonsCount,
  ieeeCompletedLessonsCount: s.progress.ieeeCompletedLessonsCount,
  unlockedLessonsCount: s.progress.gateSnapshot.unlockedLessonIds.length,
  pendingUpgradeCount: s.progress.pendingUpgradeCount,
  staleTaskCount: s.progress.staleTaskIds.length,
  onOpenUpgradeChecklist: s.actions.handleOpenUpgradeChecklist,
  isMentorOpen: s.ui.isMentorOpen,
  isRulesModalOpen: s.ui.isRulesModalOpen,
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
  onGuardedSelectCourse: s.actions.handleGuardedSelectCourse,
  onGuardedSelectMathModule: s.actions.handleGuardedSelectMathModule,
});

const selectLessonPaneState = (s: WorkbenchRootState) => ({
  paneTab: s.nav.leftPaneTab,
  onPaneTabChange: s.actions.handleGuardedLeftPaneTabChange,
  lesson: s.progress.activeLesson,
  lessons: s.progress.scopedLessons as typeof DEFAULT_LESSONS,
  completedLessons: s.progress.completedLessons,
  gateSnapshot: s.progress.gateSnapshot,
  activeLessonGateStatus: s.progress.activeLessonGateStatus,
  totalLessons: s.progress.scopedLessons.length,
  nextLessonLabel: s.derived.nextLessonLabel,
  customNote: s.progress.rules.lessonNotes[s.progress.activeLesson.id] ?? '',
  isLessonCompleted: s.progress.completedLessons.includes(s.progress.activeLesson.id),
  completedTaskIds: s.progress.completedTaskIds,
  staleTaskIds: s.progress.staleTaskIds,
  activeTaskId: s.progress.activeTaskMeta.id,
  modifiedLessonIds: s.derived.modifiedLessonIds,
  errorCountsByLesson: s.progress.errorCountsByLesson,
  lessonErrorCounts: s.progress.activeLessonErrorCounts,
  masteryStats: s.progress.masteryStats,
  taskAttemptsById: s.progress.taskAttemptsById,
  syntaxHintUsedTaskIds: s.progress.syntaxHintUsedTaskIds,
  nextBestAction: s.nav.nextBestAction,
  onSelectLesson: s.actions.handleSelectLesson,
  onPrefetchLesson: s.handlers.handlePrefetchLesson,
  onClearErrorCounts: s.progress.clearErrorCounts,
  onToggleLessonComplete: s.progress.toggleLessonComplete,
  onToggleTaskComplete: s.progress.toggleTaskComplete,
  onLoadMiniTask: s.actions.handleLoadMiniTask,
  onLoadLessonStarter: s.handlers.handleLoadLessonStarter,
  onLoadPracticeCode: s.actions.handleLoadPracticeCode,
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
  onApplyUpgradeRecommendation: s.actions.handleApplyUpgradeRecommendation,
  onDismissUpgradeReport: s.progress.dismissUpgradeReport,
  onOpenWhatsNewReport: s.progress.openWhatsNewReport,
  isPaneExpanded: s.layout.focusMode === 'focus-left',
  onToggleExpandPane: s.layout.toggleLeftFocus,
});

const selectMasteryPaneState = (s: WorkbenchRootState) => ({
  activeLesson: s.progress.activeLesson,
  lessons: s.progress.scopedLessons as typeof DEFAULT_LESSONS,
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
  onLoadPracticeCode: s.actions.handleLoadPracticeCode,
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
  diagnostics: s.ui.diagnostics,
  specWarnings: s.derived.specWarnings,
  jumpRequest: s.ui.jumpRequest,
  resetEpoch: s.ui.editorResetEpoch,
  rustRuntime: s.ui.rustRuntime,
  preFlightSuppression: s.verifier.preFlightSuppression,
  canRestoreLastPass: s.derived.canRestoreLastPass,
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
  rustRuntime: s.ui.rustRuntime,
  isRunningRust: s.runner.isRunningRust,
  runSeq: s.runner.runSeq,
  executeResult: s.runner.executeResult,
  isOutputStale: s.ui.isOutputStale,
  diagnostics: s.ui.diagnostics,
  taskVerification: s.verifier.taskVerification,
  hasNextTaskInLesson: Boolean(s.derived.nextTaskInLesson),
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
  isOpen: s.ui.isMentorOpen,
  onClose: s.handlers.handleCloseMentor,
  snapshot: s.derived.mentorSnapshot,
  nudge: s.derived.mentorNudge,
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
  isOpen: s.ui.isRulesModalOpen,
  rules: s.progress.rules,
  progressSummary: s.progress.progressSummary,
  plannerIsConfigured: s.planner.state.isConfigured,
  plannerDailyMinutes: s.planner.state.config.dailyMinutes,
  plannerScheduledBlocks: s.planner.blocks.length,
  plannerTotalFocusedMinutes: s.planner.metrics.totalFocusedMinutes,
  onExportProgress: s.actions.exportProgressWithMentor,
  onImportProgress: s.handlers.handleImportProgress,
  onResetAllProgress: s.handlers.handleResetAllProgress,
  onOpenWhatsNew: s.actions.handleOpenWhatsNewFromModal,
  onSave: s.progress.setRules,
  onClose: s.handlers.handleCloseRulesModal,
});

const selectWorkbenchUrlRouteSlice = (s: WorkbenchRootState) => ({
  lesson: s.progress.activeLesson,
  paneTab: s.nav.leftPaneTab,
  gateSnapshot: s.progress.gateSnapshot,
  onSelectLesson: s.actions.handleSelectLesson,
  onPaneTabChange: s.actions.handleGuardedLeftPaneTabChange,
});

const selectLeftPaneExpandState = (s: WorkbenchRootState) => ({
  isPaneExpanded: s.layout.focusMode === 'focus-left',
  onToggleExpandPane: s.layout.toggleLeftFocus,
});

const selectPlannerBlocksForGovernance = (s: WorkbenchRootState) => ({
  blocks: s.planner.blocks,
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

export type ShellStateValue = ReturnType<typeof selectShellState>;
export type LessonPaneStateValue = ReturnType<typeof selectLessonPaneState>;
export type LessonNavigationSliceValue = ReturnType<typeof selectLessonNavigationSlice>;
export type LessonTaskProgressSliceValue = ReturnType<typeof selectLessonTaskProgressSlice>;
export type LessonMasteryActionsSliceValue = ReturnType<typeof selectLessonMasteryActionsSlice>;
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

const createRequiredSliceHook = <S extends object>(
  hookName: string,
  selector: (state: WorkbenchRootState) => S
): (() => S) => () => useRequiredSlice(hookName, selector);

const createOptionalSliceHook = <S extends object>(
  selector: (state: WorkbenchRootState) => S,
  fallback: S
): (() => S) => () => useOptionalSlice(selector, fallback);

export const useShellState = createRequiredSliceHook('useShellState', selectShellState);
export const useLessonPaneState = createRequiredSliceHook('useLessonPaneState', selectLessonPaneState);
export const useLessonNavigationSlice = createRequiredSliceHook(
  'useLessonNavigationSlice',
  selectLessonNavigationSlice
);
export const useLessonTaskProgressSlice = createRequiredSliceHook(
  'useLessonTaskProgressSlice',
  selectLessonTaskProgressSlice
);
export const useLessonMasteryActionsSlice = createRequiredSliceHook(
  'useLessonMasteryActionsSlice',
  selectLessonMasteryActionsSlice
);
export const useMasteryPaneState = createRequiredSliceHook('useMasteryPaneState', selectMasteryPaneState);
export const useQuirkPaneState = createRequiredSliceHook('useQuirkPaneState', selectQuirkPaneState);
export const useEditorPaneState = createRequiredSliceHook('useEditorPaneState', selectEditorPaneState);
export const useCoachOutputState = createRequiredSliceHook('useCoachOutputState', selectCoachOutputState);
export const useMentorDrawerState = createRequiredSliceHook('useMentorDrawerState', selectMentorDrawerState);
export const useRulesModalState = createRequiredSliceHook('useRulesModalState', selectRulesModalState);
export const useWorkbenchUrlRouteSlice = createRequiredSliceHook(
  'useWorkbenchUrlRouteSlice',
  selectWorkbenchUrlRouteSlice
);
export const useLeftPaneExpandState = createRequiredSliceHook(
  'useLeftPaneExpandState',
  selectLeftPaneExpandState
);
export const usePlannerBlocksForGovernance = createRequiredSliceHook(
  'usePlannerBlocksForGovernance',
  selectPlannerBlocksForGovernance
);
export const usePlannerState = createRequiredSliceHook('usePlannerState', selectPlannerState);
export const useGoogleCalendarSlice = createRequiredSliceHook('useGoogleCalendarSlice', selectGoogleCalendarState);
export const usePlannerTopBarState = createRequiredSliceHook('usePlannerTopBarState', selectPlannerTopBarState);
export const usePlannerOverlayState = createRequiredSliceHook('usePlannerOverlayState', selectPlannerOverlayState);
export const useCloudAccountState = createRequiredSliceHook('useCloudAccountState', selectCloudAccountState);
export const useProblemBankCloudState = createRequiredSliceHook('useProblemBankCloudState', selectProblemBankCloudState);

export const useTutorStream = createOptionalSliceHook(selectTutorStream, DEFAULT_TUTOR_STREAM);
export const useQuirkStream = createOptionalSliceHook(selectQuirkStream, DEFAULT_QUIRK_STREAM);
export const useMentorStream = createOptionalSliceHook(selectMentorStream, DEFAULT_MENTOR_STREAM);
