import { createContext, useContext, type Dispatch, type SetStateAction } from 'react';
import type { LeftPaneTab } from '../components/LessonPane';
import type { AskQuirkOptions } from '../hooks/useTutorCoach';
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

export const ShellStateContext = createContext<ShellStateValue | null>(null);
export const LessonPaneContext = createContext<LessonPaneStateValue | null>(null);
export const MasteryPaneContext = createContext<MasteryPaneStateValue | null>(null);
export const QuirkPaneContext = createContext<QuirkPaneStateValue | null>(null);
export const EditorPaneContext = createContext<EditorPaneStateValue | null>(null);
export const CoachOutputContext = createContext<CoachOutputStateValue | null>(null);
export const MentorDrawerContext = createContext<MentorDrawerStateValue | null>(null);
export const RulesModalContext = createContext<RulesModalStateValue | null>(null);

export const TutorStreamContext = createContext<TutorStreamContextValue>(DEFAULT_TUTOR_STREAM);
export const QuirkStreamContext = createContext<QuirkStreamContextValue>(DEFAULT_QUIRK_STREAM);
export const MentorStreamContext = createContext<MentorStreamContextValue>(DEFAULT_MENTOR_STREAM);

function requireContext<T>(ctx: T | null, name: string): T {
  if (!ctx) {
    throw new Error(`${name} must be used inside a WorkbenchProvider`);
  }
  return ctx;
}

export function useShellState(): ShellStateValue {
  return requireContext(useContext(ShellStateContext), 'useShellState');
}
export function useLessonPaneState(): LessonPaneStateValue {
  return requireContext(useContext(LessonPaneContext), 'useLessonPaneState');
}
export function useMasteryPaneState(): MasteryPaneStateValue {
  return requireContext(useContext(MasteryPaneContext), 'useMasteryPaneState');
}
export function useQuirkPaneState(): QuirkPaneStateValue {
  return requireContext(useContext(QuirkPaneContext), 'useQuirkPaneState');
}
export function useEditorPaneState(): EditorPaneStateValue {
  return requireContext(useContext(EditorPaneContext), 'useEditorPaneState');
}
export function useCoachOutputState(): CoachOutputStateValue {
  return requireContext(useContext(CoachOutputContext), 'useCoachOutputState');
}
export function useMentorDrawerState(): MentorDrawerStateValue {
  return requireContext(useContext(MentorDrawerContext), 'useMentorDrawerState');
}
export function useRulesModalState(): RulesModalStateValue {
  return requireContext(useContext(RulesModalContext), 'useRulesModalState');
}

export function useTutorStream(): TutorStreamContextValue {
  return useContext(TutorStreamContext);
}
export function useQuirkStream(): QuirkStreamContextValue {
  return useContext(QuirkStreamContext);
}
export function useMentorStream(): MentorStreamContextValue {
  return useContext(MentorStreamContext);
}
