import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { DEFAULT_LESSONS } from '../data/curriculum';
import type { LeftPaneTab } from '../components/LessonPane';
import type { AskQuirkOptions, useTutorCoach } from '../hooks/useTutorCoach';
import type { useWorkbenchProgress } from '../hooks/useWorkbenchProgress';
import type { useRustRunner } from '../hooks/useRustRunner';
import type { useMasteryMentor } from '../hooks/useMasteryMentor';
import type { usePostRunVerifier } from '../hooks/usePostRunVerifier';
import type { useWorkbenchNavigation } from '../hooks/useWorkbenchNavigation';
import type { NextBestAction } from '../utils/learningCompass';
import type { CampFrontierProgress } from '../utils/masteryEngine';
import type {
  MentorAction,
  MentorLearnerSnapshot,
  MentorMessage,
  MentorNudge,
} from '../utils/mentorEngine';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import type { ForbiddenMatch } from '../utils/specGuard';
import type {
  ActiveDragHandle,
  ResolvedDesktopGridLayout,
  WorkspaceFocusMode,
} from '../utils/workspaceLayout';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  CurriculumRules,
  DrillConfig,
  LessonSpec,
  MasteryNavigationRequest,
  MasteryStats,
  MiniTask,
  PredictQuestion,
  QuirkQAItem,
  RustcDiagnostic,
  RustExecuteResult,
  RustRuntimeInfo,
  TaskVerificationResult,
  TutorMode,
  TutorResponse,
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
  handlers: ReturnType<typeof useWorkbenchHandlers>;
  rustRuntime: RustRuntimeInfo;
  isRulesModalOpen: boolean;
  isMentorOpen: boolean;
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
  handleLoadMiniTask: (task: MiniTask) => void;
  handleLoadPracticeCode: (code: string, title: string) => void;
}

export interface ShellStateValue {
  totalLessons: number;
  completedLessonsCount: number;
  isMentorOpen: boolean;
  isRulesModalOpen: boolean;
  isDesktop: boolean;
  isLgDesktop: boolean;
  mobilePane: 'lesson' | 'editor' | 'output';
  setMobilePane: Dispatch<SetStateAction<'lesson' | 'editor' | 'output'>>;
  focusMode: WorkspaceFocusMode;
  leftPanePct: number;
  setLeftPanePct: Dispatch<SetStateAction<number>>;
  resetLeftPanePct: () => void;
  mentorWidthPx: number;
  setMentorWidthPx: Dispatch<SetStateAction<number>>;
  resetMentorWidthPx: () => void;
  editorSplitPct: number;
  setEditorSplitPct: Dispatch<SetStateAction<number>>;
  activeDragHandle: ActiveDragHandle;
  setActiveDragHandle: Dispatch<SetStateAction<ActiveDragHandle>>;
  desktopGridLayout: ResolvedDesktopGridLayout;
  handleToggleMentor: () => void;
  handleOpenRulesModal: () => void;
}

export interface LessonPaneStateValue {
  paneTab: LeftPaneTab;
  onPaneTabChange: (tab: LeftPaneTab) => void;
  lesson: LessonSpec;
  lessons: LessonSpec[];
  completedLessons: number[];
  totalLessons: number;
  nextLessonLabel: string | null;
  customNote: string;
  isLessonCompleted: boolean;
  completedTaskIds: string[];
  activeTaskId: string | null;
  modifiedLessonIds: ReadonlySet<number>;
  errorCountsByLesson: Record<number, Record<string, number>>;
  lessonErrorCounts: Record<string, number>;
  masteryStats: MasteryStats;
  taskAttemptsById: Record<string, number>;
  syntaxHintUsedTaskIds: string[];
  nextBestAction: NextBestAction | null;
  onSelectLesson: (id: number) => void;
  onPrefetchLesson: (id: number) => void;
  onClearErrorCounts: () => void;
  onToggleLessonComplete: (lessonId?: number) => void;
  onToggleTaskComplete: (taskId: string) => void;
  onLoadMiniTask: (task: MiniTask) => void;
  onLoadLessonStarter: () => void;
  onPrefetchCode: (code: string) => void;
  onNextLesson: () => void;
  onVerifyLessonMastery: () => void;
  onExecuteNextBestAction: (action: NextBestAction) => void;
  onSyntaxHintRevealed: (taskId: string) => void;
  isPaneExpanded: boolean;
  onToggleExpandPane: () => void;
}

export interface MasteryPaneStateValue {
  activeLesson: LessonSpec;
  lessons: LessonSpec[];
  completedLessons: number[];
  errorCountsByLesson: Record<number, Record<string, number>>;
  masteryStats: MasteryStats;
  onUpdateMasteryStats: Dispatch<SetStateAction<MasteryStats>>;
  campFrontier: CampFrontierProgress;
  onUpdateCampFrontier: Dispatch<SetStateAction<CampFrontierProgress>>;
  aiPredictQuestions: PredictQuestion[];
  onAddAiPredictQuestion: (question: PredictQuestion) => void;
  drillConfig: DrillConfig;
  isTutorLoading: boolean;
  tutorLoadingMode: TutorMode | null;
  tutorError: string | null;
  drillResponse: TutorResponse | null;
  drillCheckResult: TutorResponse | null;
  activeDrill: ActiveDrillContext | null;
  activeTaskSpec: ActiveTaskSpecContext | null;
  onDrillConfigChange: Dispatch<SetStateAction<DrillConfig>>;
  onRunDrill: (
    mode: 'scratch-challenge' | 'fix-bug' | 'check-code',
    configOverride?: DrillConfig
  ) => void;
  onPrefetchSingleDrill: (
    mode: 'scratch-challenge' | 'fix-bug',
    config?: DrillConfig
  ) => void;
  onCancelTutor: () => void;
  onLoadDrillCode: (code: string, title: string, drillContext?: ActiveDrillContext) => void;
  onSelectActiveDrillPreview: () => void;
  onLoadPracticeCode: (code: string, title: string) => void;
  onGeneratePredictQuiz: (
    config: DrillConfig,
    previousTitles: string[]
  ) => Promise<{ question: PredictQuestion | null; error: string | null }>;
  navigationRequest: MasteryNavigationRequest | null;
}

export interface QuirkPaneStateValue {
  lesson: LessonSpec;
  isQuirkLoading: boolean;
  pendingQuirkQuestion: string;
  quirkError: string | null;
  quirkHistory: QuirkQAItem[];
  allQuirkHistory: QuirkQAItem[];
  prefillRequest: { text: string; seq: number } | null;
  onAskQuirk: (question: string, options?: AskQuirkOptions) => void;
  onClearQuirkHistory: (scope?: 'lesson' | 'all') => void;
  onCancelQuirk: () => void;
  onEscalateToMentor: (prompt: string) => void;
}

export interface EditorPaneStateValue {
  sessionKey: string;
  code: string;
  activeContextLabel: string;
  isRunning: boolean;
  diagnostics: RustcDiagnostic[];
  specWarnings: ForbiddenMatch[];
  jumpRequest: { line: number; seq: number } | null;
  resetEpoch: number;
  rustRuntime: RustRuntimeInfo;
  preFlightSuppression: 'none' | 'quick-fixes' | 'all';
  canRestoreLastPass: boolean;
  onChange: (nextCode: string) => void;
  onRun: () => void;
  onFormat: () => void;
  onReset: () => void;
  onRestoreLastPass: () => void;
  onAskCoach: () => void;
  isEditorExpanded: boolean;
  onToggleExpandEditor: () => void;
}

export interface CoachOutputStateValue {
  lesson: LessonSpec;
  rustRuntime: RustRuntimeInfo;
  isRunningRust: boolean;
  runSeq: number;
  executeResult: RustExecuteResult | null;
  isOutputStale: boolean;
  diagnostics: RustcDiagnostic[];
  taskVerification: TaskVerificationResult | null;
  hasNextTaskInLesson: boolean;
  onLoadNextTask: () => void;
  onVerifyLessonMastery: () => void;
  isTutorLoading: boolean;
  tutorLoadingMode: TutorMode | null;
  tutorError: string | null;
  errorExplanation: TutorResponse | null;
  drillCheckResult: TutorResponse | null;
  activeDrill: ActiveDrillContext | null;
  onExplainError: () => void;
  onCheckDrillCode: () => void;
  onOpenQuirkChat: (prefillQuestion: string) => void;
  onCancelTutor: () => void;
  onJumpToLine: (line: number) => void;
}

export interface MentorDrawerStateValue {
  isOpen: boolean;
  onClose: () => void;
  snapshot: MentorLearnerSnapshot;
  nudge: MentorNudge | null;
  messages: MentorMessage[];
  isLoading: boolean;
  error: string | null;
  lastFailedPrompt: string | null;
  onSendMessage: (message: string) => void;
  onCancel: () => void;
  onClearHistory: () => void;
  onRetry: () => void;
  onExecuteAction: (action: MentorAction) => void;
}

export interface RulesModalStateValue {
  isOpen: boolean;
  rules: CurriculumRules;
  progressSummary: {
    completedLessons: number;
    totalLessons: number;
    completedTasks: number;
    totalTasks: number;
    savedQuirks: number;
  };
  onExportProgress: () => WorkbenchProgressBackup;
  onImportProgress: (backup: WorkbenchProgressBackup) => void;
  onResetAllProgress: () => void;
  onSave: Dispatch<SetStateAction<CurriculumRules>>;
  onClose: () => void;
}

export interface TutorStreamContextValue {
  streamingText: string;
  tutorStatusText: string;
}

export interface QuirkStreamContextValue {
  quirkStreamingText: string;
  quirkStatusText: string;
}

export interface MentorStreamContextValue {
  mentorStreamingText: string;
  mentorStatusText: string;
}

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

export const WorkbenchStoreContext =
  createContext<WorkbenchStore<WorkbenchRootState> | null>(null);

const NOOP_SUBSCRIBE = () => () => {};

function useRequiredSlice<S extends object>(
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

const selectShellState = (s: WorkbenchRootState): ShellStateValue => ({
  totalLessons: DEFAULT_LESSONS.length,
  completedLessonsCount: s.progress.completedLessons.length,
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

const selectLessonPaneState = (s: WorkbenchRootState): LessonPaneStateValue => ({
  paneTab: s.nav.leftPaneTab,
  onPaneTabChange: s.nav.handleLeftPaneTabChange,
  lesson: s.progress.activeLesson,
  lessons: DEFAULT_LESSONS,
  completedLessons: s.progress.completedLessons,
  totalLessons: DEFAULT_LESSONS.length,
  nextLessonLabel: s.nextLessonLabel,
  customNote: s.progress.rules.lessonNotes[s.progress.activeLesson.id] ?? '',
  isLessonCompleted: s.progress.completedLessons.includes(s.progress.activeLesson.id),
  completedTaskIds: s.progress.completedTaskIds,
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
  onExecuteNextBestAction: s.nav.handleExecuteNextBestAction,
  onSyntaxHintRevealed: s.verifier.handleSyntaxHintRevealed,
  isPaneExpanded: s.layout.focusMode === 'focus-left',
  onToggleExpandPane: s.layout.toggleLeftFocus,
});

const selectMasteryPaneState = (s: WorkbenchRootState): MasteryPaneStateValue => ({
  activeLesson: s.progress.activeLesson,
  lessons: DEFAULT_LESSONS,
  completedLessons: s.progress.completedLessons,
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

const selectQuirkPaneState = (s: WorkbenchRootState): QuirkPaneStateValue => ({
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

const selectEditorPaneState = (s: WorkbenchRootState): EditorPaneStateValue => ({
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

const selectCoachOutputState = (s: WorkbenchRootState): CoachOutputStateValue => ({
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

const selectMentorDrawerState = (s: WorkbenchRootState): MentorDrawerStateValue => ({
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

const selectRulesModalState = (s: WorkbenchRootState): RulesModalStateValue => ({
  isOpen: s.isRulesModalOpen,
  rules: s.progress.rules,
  progressSummary: s.progress.progressSummary,
  onExportProgress: s.exportProgressWithMentor,
  onImportProgress: s.handlers.handleImportProgress,
  onResetAllProgress: s.handlers.handleResetAllProgress,
  onSave: s.progress.setRules,
  onClose: s.handlers.handleCloseRulesModal,
});

const selectTutorStream = (s: WorkbenchRootState): TutorStreamContextValue => ({
  streamingText: s.coach.streamingText,
  tutorStatusText: s.coach.tutorStatusText,
});

const selectQuirkStream = (s: WorkbenchRootState): QuirkStreamContextValue => ({
  quirkStreamingText: s.coach.quirkStreamingText,
  quirkStatusText: s.coach.quirkStatusText,
});

const selectMentorStream = (s: WorkbenchRootState): MentorStreamContextValue => ({
  mentorStreamingText: s.mentor.streamingText,
  mentorStatusText: s.mentor.statusText,
});

export function useShellState(): ShellStateValue {
  return useRequiredSlice('useShellState', selectShellState);
}
export function useLessonPaneState(): LessonPaneStateValue {
  return useRequiredSlice('useLessonPaneState', selectLessonPaneState);
}
export function useMasteryPaneState(): MasteryPaneStateValue {
  return useRequiredSlice('useMasteryPaneState', selectMasteryPaneState);
}
export function useQuirkPaneState(): QuirkPaneStateValue {
  return useRequiredSlice('useQuirkPaneState', selectQuirkPaneState);
}
export function useEditorPaneState(): EditorPaneStateValue {
  return useRequiredSlice('useEditorPaneState', selectEditorPaneState);
}
export function useCoachOutputState(): CoachOutputStateValue {
  return useRequiredSlice('useCoachOutputState', selectCoachOutputState);
}
export function useMentorDrawerState(): MentorDrawerStateValue {
  return useRequiredSlice('useMentorDrawerState', selectMentorDrawerState);
}
export function useRulesModalState(): RulesModalStateValue {
  return useRequiredSlice('useRulesModalState', selectRulesModalState);
}

export function useTutorStream(): TutorStreamContextValue {
  return useOptionalSlice(selectTutorStream, DEFAULT_TUTOR_STREAM);
}
export function useQuirkStream(): QuirkStreamContextValue {
  return useOptionalSlice(selectQuirkStream, DEFAULT_QUIRK_STREAM);
}
export function useMentorStream(): MentorStreamContextValue {
  return useOptionalSlice(selectMentorStream, DEFAULT_MENTOR_STREAM);
}
