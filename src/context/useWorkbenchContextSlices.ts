import { useMemo } from 'react';
import { DEFAULT_LESSONS } from '../data/curriculum';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import type { ForbiddenMatch } from '../utils/specGuard';
import type { MentorLearnerSnapshot, MentorNudge } from '../utils/mentorEngine';
import type {
  MiniTask,
  RustcDiagnostic,
  RustRuntimeInfo,
} from '../types/workbench';
import type { useWorkbenchProgress } from '../hooks/useWorkbenchProgress';
import type { useRustRunner } from '../hooks/useRustRunner';
import type { useTutorCoach } from '../hooks/useTutorCoach';
import type { useMasteryMentor } from '../hooks/useMasteryMentor';
import type { usePostRunVerifier } from '../hooks/usePostRunVerifier';
import type { useWorkbenchNavigation } from '../hooks/useWorkbenchNavigation';
import type { useWorkbenchLayout } from './useWorkbenchLayout';
import type { useWorkbenchHandlers } from './useWorkbenchHandlers';
import type {
  CoachOutputStateValue,
  EditorPaneStateValue,
  LessonPaneStateValue,
  MasteryPaneStateValue,
  MentorDrawerStateValue,
  MentorStreamContextValue,
  QuirkPaneStateValue,
  QuirkStreamContextValue,
  RulesModalStateValue,
  ShellStateValue,
  TutorStreamContextValue,
} from './workbenchSlices';

type ProgressReturn = ReturnType<typeof useWorkbenchProgress>;

export interface UseWorkbenchContextSlicesParams {
  activeLesson: ProgressReturn['activeLesson'];
  completedLessons: ProgressReturn['completedLessons'];
  completedTaskIds: ProgressReturn['completedTaskIds'];
  activeTaskMeta: ProgressReturn['activeTaskMeta'];
  currentCode: ProgressReturn['currentCode'];
  modifiedLessonIds: ReadonlySet<number>;
  errorCountsByLesson: ProgressReturn['errorCountsByLesson'];
  activeLessonErrorCounts: ProgressReturn['activeLessonErrorCounts'];
  masteryStats: ProgressReturn['masteryStats'];
  setMasteryStats: ProgressReturn['setMasteryStats'];
  campFrontier: ProgressReturn['campFrontier'];
  setCampFrontier: ProgressReturn['setCampFrontier'];
  aiPredictQuestions: ProgressReturn['aiPredictQuestions'];
  addAiPredictQuestion: ProgressReturn['addAiPredictQuestion'];
  taskAttemptsById: ProgressReturn['taskAttemptsById'];
  syntaxHintUsedTaskIds: ProgressReturn['syntaxHintUsedTaskIds'];
  rules: ProgressReturn['rules'];
  setRules: ProgressReturn['setRules'];
  editorSplitPct: ProgressReturn['editorSplitPct'];
  setEditorSplitPct: ProgressReturn['setEditorSplitPct'];
  quirkHistory: ProgressReturn['quirkHistory'];
  allQuirkHistory: ProgressReturn['allQuirkHistory'];
  clearQuirkHistory: ProgressReturn['clearQuirkHistory'];
  clearErrorCounts: ProgressReturn['clearErrorCounts'];
  toggleLessonComplete: ProgressReturn['toggleLessonComplete'];
  toggleTaskComplete: ProgressReturn['toggleTaskComplete'];
  progressSummary: ProgressReturn['progressSummary'];
  exportProgressWithMentor: () => WorkbenchProgressBackup;
  activeDrill: ProgressReturn['activeDrill'];
  drillResponse: ProgressReturn['drillResponse'];
  rustRuntime: RustRuntimeInfo;
  isRulesModalOpen: boolean;
  isMentorOpen: boolean;
  jumpRequest: { line: number; seq: number } | null;
  editorResetEpoch: number;
  specWarnings: ForbiddenMatch[];
  diagnostics: RustcDiagnostic[];
  isOutputStale: boolean;
  canRestoreLastPass: boolean;
  nextTaskInLesson: MiniTask | null;
  nextLessonLabel: string | null;
  mentorSnapshot: MentorLearnerSnapshot;
  mentorNudge: MentorNudge | null;
  layout: ReturnType<typeof useWorkbenchLayout>;
  handlers: ReturnType<typeof useWorkbenchHandlers>;
  handleSelectLesson: (id: number) => void;
  handleLoadMiniTask: (task: MiniTask) => void;
  handleLoadPracticeCode: (code: string, title: string) => void;
  nav: ReturnType<typeof useWorkbenchNavigation>;
  verifier: ReturnType<typeof usePostRunVerifier>;
  runner: ReturnType<typeof useRustRunner>;
  coach: ReturnType<typeof useTutorCoach>;
  mentor: ReturnType<typeof useMasteryMentor>;
}

export function useWorkbenchContextSlices(params: UseWorkbenchContextSlicesParams) {
  const {
    activeLesson,
    completedLessons,
    completedTaskIds,
    activeTaskMeta,
    currentCode,
    modifiedLessonIds,
    errorCountsByLesson,
    activeLessonErrorCounts,
    masteryStats,
    setMasteryStats,
    campFrontier,
    setCampFrontier,
    aiPredictQuestions,
    addAiPredictQuestion,
    taskAttemptsById,
    syntaxHintUsedTaskIds,
    rules,
    setRules,
    editorSplitPct,
    setEditorSplitPct,
    quirkHistory,
    allQuirkHistory,
    clearQuirkHistory,
    clearErrorCounts,
    toggleLessonComplete,
    toggleTaskComplete,
    progressSummary,
    exportProgressWithMentor,
    activeDrill,
    drillResponse,
    rustRuntime,
    isRulesModalOpen,
    isMentorOpen,
    jumpRequest,
    editorResetEpoch,
    specWarnings,
    diagnostics,
    isOutputStale,
    canRestoreLastPass,
    nextTaskInLesson,
    nextLessonLabel,
    mentorSnapshot,
    mentorNudge,
    layout,
    handlers,
    handleSelectLesson,
    handleLoadMiniTask,
    handleLoadPracticeCode,
    nav,
    verifier,
    runner,
    coach,
    mentor,
  } = params;

  const shellState = useMemo<ShellStateValue>(
    () => ({
      totalLessons: DEFAULT_LESSONS.length,
      completedLessonsCount: completedLessons.length,
      isMentorOpen,
      isRulesModalOpen,
      isDesktop: layout.isDesktop,
      isLgDesktop: layout.isLgDesktop,
      mobilePane: nav.mobilePane,
      setMobilePane: nav.setMobilePane,
      focusMode: layout.focusMode,
      leftPanePct: layout.leftPanePct,
      setLeftPanePct: layout.setLeftPanePct,
      resetLeftPanePct: layout.resetLeftPanePct,
      mentorWidthPx: layout.mentorWidthPx,
      setMentorWidthPx: layout.setMentorWidthPx,
      resetMentorWidthPx: layout.resetMentorWidthPx,
      editorSplitPct,
      setEditorSplitPct,
      activeDragHandle: layout.activeDragHandle,
      setActiveDragHandle: layout.setActiveDragHandle,
      desktopGridLayout: layout.desktopGridLayout,
      handleToggleMentor: handlers.handleToggleMentor,
      handleOpenRulesModal: handlers.handleOpenRulesModal,
    }),
    [
      completedLessons.length,
      editorSplitPct,
      handlers.handleOpenRulesModal,
      handlers.handleToggleMentor,
      isMentorOpen,
      isRulesModalOpen,
      layout.activeDragHandle,
      layout.desktopGridLayout,
      layout.focusMode,
      layout.isDesktop,
      layout.isLgDesktop,
      layout.leftPanePct,
      layout.mentorWidthPx,
      layout.resetLeftPanePct,
      layout.resetMentorWidthPx,
      layout.setActiveDragHandle,
      layout.setLeftPanePct,
      layout.setMentorWidthPx,
      nav.mobilePane,
      nav.setMobilePane,
      setEditorSplitPct,
    ]
  );

  const lessonPaneState = useMemo<LessonPaneStateValue>(
    () => ({
      paneTab: nav.leftPaneTab,
      onPaneTabChange: nav.handleLeftPaneTabChange,
      lesson: activeLesson,
      lessons: DEFAULT_LESSONS,
      completedLessons,
      totalLessons: DEFAULT_LESSONS.length,
      nextLessonLabel,
      customNote: rules.lessonNotes[activeLesson.id] ?? '',
      isLessonCompleted: completedLessons.includes(activeLesson.id),
      completedTaskIds,
      activeTaskId: activeTaskMeta.id,
      modifiedLessonIds,
      errorCountsByLesson,
      lessonErrorCounts: activeLessonErrorCounts,
      masteryStats,
      taskAttemptsById,
      syntaxHintUsedTaskIds,
      nextBestAction: nav.nextBestAction,
      onSelectLesson: handleSelectLesson,
      onPrefetchLesson: handlers.handlePrefetchLesson,
      onClearErrorCounts: clearErrorCounts,
      onToggleLessonComplete: toggleLessonComplete,
      onToggleTaskComplete: toggleTaskComplete,
      onLoadMiniTask: handleLoadMiniTask,
      onLoadLessonStarter: handlers.handleLoadLessonStarter,
      onPrefetchCode: handlers.handlePrefetchCode,
      onNextLesson: nav.handleNextLesson,
      onVerifyLessonMastery: nav.handleVerifyLessonMastery,
      onExecuteNextBestAction: nav.handleExecuteNextBestAction,
      onSyntaxHintRevealed: verifier.handleSyntaxHintRevealed,
      isPaneExpanded: layout.focusMode === 'focus-left',
      onToggleExpandPane: layout.toggleLeftFocus,
    }),
    [
      activeLesson,
      activeLessonErrorCounts,
      activeTaskMeta.id,
      clearErrorCounts,
      completedLessons,
      completedTaskIds,
      errorCountsByLesson,
      handleLoadMiniTask,
      handleSelectLesson,
      handlers.handleLoadLessonStarter,
      handlers.handlePrefetchCode,
      handlers.handlePrefetchLesson,
      layout.focusMode,
      layout.toggleLeftFocus,
      masteryStats,
      modifiedLessonIds,
      nav.handleExecuteNextBestAction,
      nav.handleLeftPaneTabChange,
      nav.handleNextLesson,
      nav.handleVerifyLessonMastery,
      nav.leftPaneTab,
      nav.nextBestAction,
      nextLessonLabel,
      rules.lessonNotes,
      syntaxHintUsedTaskIds,
      taskAttemptsById,
      toggleLessonComplete,
      toggleTaskComplete,
      verifier.handleSyntaxHintRevealed,
    ]
  );

  const masteryPaneState = useMemo<MasteryPaneStateValue>(
    () => ({
      activeLesson,
      lessons: DEFAULT_LESSONS,
      completedLessons,
      errorCountsByLesson,
      masteryStats,
      onUpdateMasteryStats: setMasteryStats,
      campFrontier,
      onUpdateCampFrontier: setCampFrontier,
      aiPredictQuestions,
      onAddAiPredictQuestion: addAiPredictQuestion,
      drillConfig: nav.drillConfig,
      isTutorLoading: coach.isTutorLoading,
      tutorLoadingMode: coach.tutorLoadingMode,
      tutorError: coach.tutorError,
      drillResponse,
      drillCheckResult: coach.drillCheckResult,
      activeDrill,
      activeTaskSpec: verifier.activeTaskSpec,
      onDrillConfigChange: nav.setDrillConfig,
      onRunDrill: nav.handleRunDrill,
      onPrefetchSingleDrill: coach.prefetchSingleDrill,
      onCancelTutor: coach.abortTutor,
      onLoadDrillCode: handlers.handleLoadDrillCode,
      onSelectActiveDrillPreview: handlers.handleSelectActiveDrillPreview,
      onLoadPracticeCode: handleLoadPracticeCode,
      onGeneratePredictQuiz: coach.generatePredictQuiz,
      navigationRequest: nav.masteryNavRequest,
    }),
    [
      activeDrill,
      activeLesson,
      addAiPredictQuestion,
      aiPredictQuestions,
      campFrontier,
      coach.abortTutor,
      coach.drillCheckResult,
      coach.generatePredictQuiz,
      coach.isTutorLoading,
      coach.prefetchSingleDrill,
      coach.tutorError,
      coach.tutorLoadingMode,
      completedLessons,
      drillResponse,
      errorCountsByLesson,
      handleLoadPracticeCode,
      handlers.handleLoadDrillCode,
      handlers.handleSelectActiveDrillPreview,
      masteryStats,
      nav.drillConfig,
      nav.handleRunDrill,
      nav.masteryNavRequest,
      nav.setDrillConfig,
      setCampFrontier,
      setMasteryStats,
      verifier.activeTaskSpec,
    ]
  );

  const quirkPaneState = useMemo<QuirkPaneStateValue>(
    () => ({
      lesson: activeLesson,
      isQuirkLoading: coach.isQuirkLoading,
      pendingQuirkQuestion: coach.pendingQuirkQuestion,
      quirkError: coach.quirkError,
      quirkHistory,
      allQuirkHistory,
      prefillRequest: nav.quirkPrefillRequest,
      onAskQuirk: coach.askQuirk,
      onClearQuirkHistory: clearQuirkHistory,
      onCancelQuirk: coach.abortQuirk,
      onEscalateToMentor: handlers.handleEscalateQuirkToMentor,
    }),
    [
      activeLesson,
      allQuirkHistory,
      clearQuirkHistory,
      coach.abortQuirk,
      coach.askQuirk,
      coach.isQuirkLoading,
      coach.pendingQuirkQuestion,
      coach.quirkError,
      handlers.handleEscalateQuirkToMentor,
      nav.quirkPrefillRequest,
      quirkHistory,
    ]
  );

  const editorPaneState = useMemo<EditorPaneStateValue>(
    () => ({
      sessionKey: `${activeLesson.id}:${activeTaskMeta.id ?? activeTaskMeta.label}`,
      code: currentCode,
      activeContextLabel: activeTaskMeta.label,
      isRunning: runner.isRunningRust,
      diagnostics,
      specWarnings,
      jumpRequest,
      resetEpoch: editorResetEpoch,
      rustRuntime,
      preFlightSuppression: verifier.preFlightSuppression,
      canRestoreLastPass,
      onChange: handlers.handleCodeChange,
      onRun: runner.runRust,
      onFormat: handlers.handleFormatEditor,
      onReset: handlers.handleResetEditor,
      onRestoreLastPass: handlers.handleRestoreLastPassingCode,
      onAskCoach: handlers.handleAskCoachFromEditor,
      isEditorExpanded: layout.focusMode === 'focus-editor',
      onToggleExpandEditor: layout.toggleEditorFocus,
    }),
    [
      activeLesson.id,
      activeTaskMeta.id,
      activeTaskMeta.label,
      canRestoreLastPass,
      currentCode,
      diagnostics,
      editorResetEpoch,
      handlers.handleAskCoachFromEditor,
      handlers.handleCodeChange,
      handlers.handleFormatEditor,
      handlers.handleResetEditor,
      handlers.handleRestoreLastPassingCode,
      jumpRequest,
      layout.focusMode,
      layout.toggleEditorFocus,
      runner.isRunningRust,
      runner.runRust,
      rustRuntime,
      specWarnings,
      verifier.preFlightSuppression,
    ]
  );

  const coachOutputState = useMemo<CoachOutputStateValue>(
    () => ({
      lesson: activeLesson,
      rustRuntime,
      isRunningRust: runner.isRunningRust,
      runSeq: runner.runSeq,
      executeResult: runner.executeResult,
      isOutputStale,
      diagnostics,
      taskVerification: verifier.taskVerification,
      hasNextTaskInLesson: Boolean(nextTaskInLesson),
      onLoadNextTask: handlers.handleLoadNextTask,
      onVerifyLessonMastery: nav.handleVerifyLessonMastery,
      isTutorLoading: coach.isTutorLoading,
      tutorLoadingMode: coach.tutorLoadingMode,
      tutorError: coach.tutorError,
      errorExplanation: coach.errorExplanation,
      drillCheckResult: coach.drillCheckResult,
      activeDrill,
      onExplainError: handlers.handleExplainError,
      onCheckDrillCode: handlers.handleCheckDrillCode,
      onOpenQuirkChat: nav.handleOpenQuirkChat,
      onCancelTutor: coach.abortTutor,
      onJumpToLine: handlers.handleJumpToLine,
    }),
    [
      activeDrill,
      activeLesson,
      coach.abortTutor,
      coach.drillCheckResult,
      coach.errorExplanation,
      coach.isTutorLoading,
      coach.tutorError,
      coach.tutorLoadingMode,
      diagnostics,
      handlers.handleCheckDrillCode,
      handlers.handleExplainError,
      handlers.handleJumpToLine,
      handlers.handleLoadNextTask,
      isOutputStale,
      nav.handleOpenQuirkChat,
      nav.handleVerifyLessonMastery,
      nextTaskInLesson,
      runner.executeResult,
      runner.isRunningRust,
      runner.runSeq,
      rustRuntime,
      verifier.taskVerification,
    ]
  );

  const mentorDrawerState = useMemo<MentorDrawerStateValue>(
    () => ({
      isOpen: isMentorOpen,
      onClose: handlers.handleCloseMentor,
      snapshot: mentorSnapshot,
      nudge: mentorNudge,
      messages: mentor.messages,
      isLoading: mentor.isLoading,
      error: mentor.error,
      lastFailedPrompt: mentor.lastFailedPrompt,
      onSendMessage: mentor.sendMessage,
      onCancel: mentor.cancelMentor,
      onClearHistory: mentor.clearHistory,
      onRetry: mentor.retryLastPrompt,
      onExecuteAction: nav.handleExecuteMentorAction,
    }),
    [
      handlers.handleCloseMentor,
      isMentorOpen,
      mentor.cancelMentor,
      mentor.clearHistory,
      mentor.error,
      mentor.isLoading,
      mentor.lastFailedPrompt,
      mentor.messages,
      mentor.retryLastPrompt,
      mentor.sendMessage,
      mentorNudge,
      mentorSnapshot,
      nav.handleExecuteMentorAction,
    ]
  );

  const rulesModalState = useMemo<RulesModalStateValue>(
    () => ({
      isOpen: isRulesModalOpen,
      rules,
      progressSummary,
      onExportProgress: exportProgressWithMentor,
      onImportProgress: handlers.handleImportProgress,
      onResetAllProgress: handlers.handleResetAllProgress,
      onSave: setRules,
      onClose: handlers.handleCloseRulesModal,
    }),
    [
      exportProgressWithMentor,
      handlers.handleCloseRulesModal,
      handlers.handleImportProgress,
      handlers.handleResetAllProgress,
      isRulesModalOpen,
      progressSummary,
      rules,
      setRules,
    ]
  );

  const tutorStream = useMemo<TutorStreamContextValue>(
    () => ({ streamingText: coach.streamingText, tutorStatusText: coach.tutorStatusText }),
    [coach.streamingText, coach.tutorStatusText]
  );
  const quirkStream = useMemo<QuirkStreamContextValue>(
    () => ({
      quirkStreamingText: coach.quirkStreamingText,
      quirkStatusText: coach.quirkStatusText,
    }),
    [coach.quirkStreamingText, coach.quirkStatusText]
  );
  const mentorStream = useMemo<MentorStreamContextValue>(
    () => ({
      mentorStreamingText: mentor.streamingText,
      mentorStatusText: mentor.statusText,
    }),
    [mentor.streamingText, mentor.statusText]
  );

  return {
    shellState,
    lessonPaneState,
    masteryPaneState,
    quirkPaneState,
    editorPaneState,
    coachOutputState,
    mentorDrawerState,
    rulesModalState,
    tutorStream,
    quirkStream,
    mentorStream,
  };
}
