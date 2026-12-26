import {
  useCallback,
  useMemo,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import { getCachedFullLessons } from '../data/curriculumLoader';
import { formatRustCode } from '../utils/rustFormatter';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import { replaceFsrsDeck } from '../utils/fsrs/fsrsRuntime';
import { saveCramBktStore } from '../utils/math/cramBktMastery';
import type {
  ActiveDrillContext,
  LessonSpec,
  MasteryNavigationRequest,
  MiniTask,
  TutorResponse,
} from '../types/workbench';

export interface UseWorkbenchHandlersParams {
  activeLesson: LessonSpec;
  activeTaskMeta: { id: string | null; label: string };
  activeDrill: ActiveDrillContext | null;
  nextTaskInLesson: MiniTask | null;
  latestCodeRef: MutableRefObject<string>;
  lastPassingCodeForActiveContext: string | null;
  setCodeByLesson: Dispatch<SetStateAction<Record<number, string>>>;
  setCodeByTaskId: Dispatch<SetStateAction<Record<string, string>>>;
  setDrillResponse: (resp: TutorResponse | null, targetLessonIds?: number | number[]) => void;
  setMobilePane: Dispatch<SetStateAction<'lesson' | 'editor' | 'output'>>;
  setJumpRequest: Dispatch<SetStateAction<{ line: number; seq: number } | null>>;
  setIsRulesModalOpen: Dispatch<SetStateAction<boolean>>;
  setIsMentorOpen: Dispatch<SetStateAction<boolean>>;
  setMasteryNavRequest: Dispatch<SetStateAction<MasteryNavigationRequest | null>>;
  setEditorResetEpoch: Dispatch<SetStateAction<number>>;
  setQuirkError: Dispatch<SetStateAction<string | null>>;
  clearExecution: () => void;
  clearTransientCoachState: () => void;
  resetAllRunTracking: () => void;
  warmSnippetsOnServer: (snippets: string[]) => void;
  abortAllTutor: () => void;
  callTutorStream: (mode: 'explain-error' | 'check-code') => Promise<void>;
  sendMentorMessage: (message: string) => Promise<void>;
  clearMentorHistory: () => void;
  replaceMentorHistory: (messages: NonNullable<WorkbenchProgressBackup['mentorHistory']>) => void;
  applyImportedProgress: (backup: WorkbenchProgressBackup) => void;
  applyImportedCourseState: (imported: {
    activeCourseId?: WorkbenchProgressBackup['activeCourseId'];
    mathProgress?: WorkbenchProgressBackup['mathProgress'];
  }) => void;
  restorePlannerFromBackup: (backup: WorkbenchProgressBackup) => void | Promise<void>;
  resetAllStoredProgress: () => void;
  handleLoadMiniTask: (task: MiniTask) => void;
  onResetActiveBuffer: () => void;
  onLoadLessonStarter: () => void;
  onLoadDrillCode: (code: string, title: string, drillContext?: ActiveDrillContext) => void;
  onEnsureSplitVisible: () => void;
}

export function useWorkbenchHandlers(params: UseWorkbenchHandlersParams) {
  const {
    activeLesson,
    activeTaskMeta,
    activeDrill,
    nextTaskInLesson,
    latestCodeRef,
    lastPassingCodeForActiveContext,
    setCodeByLesson,
    setCodeByTaskId,
    setDrillResponse,
    setMobilePane,
    setJumpRequest,
    setIsRulesModalOpen,
    setIsMentorOpen,
    setMasteryNavRequest,
    setEditorResetEpoch,
    setQuirkError,
    clearExecution,
    clearTransientCoachState,
    resetAllRunTracking,
    warmSnippetsOnServer,
    abortAllTutor,
    callTutorStream,
    sendMentorMessage,
    clearMentorHistory,
    replaceMentorHistory,
    applyImportedProgress,
    applyImportedCourseState,
    restorePlannerFromBackup,
    resetAllStoredProgress,
    handleLoadMiniTask,
    onResetActiveBuffer,
    onLoadLessonStarter,
    onLoadDrillCode,
    onEnsureSplitVisible,
  } = params;

  const handleRestoreLastPassingCode = useCallback(() => {
    if (!lastPassingCodeForActiveContext) return;
    clearExecution();
    latestCodeRef.current = lastPassingCodeForActiveContext;
    setCodeByLesson((prev) => ({
      ...prev,
      [activeLesson.id]: lastPassingCodeForActiveContext,
    }));
    if (activeTaskMeta.id) {
      const taskId = activeTaskMeta.id;
      setCodeByTaskId((prev) => ({
        ...prev,
        [taskId]: lastPassingCodeForActiveContext,
      }));
    }
    clearTransientCoachState();
  }, [
    activeLesson.id,
    activeTaskMeta.id,
    clearExecution,
    clearTransientCoachState,
    lastPassingCodeForActiveContext,
    setCodeByLesson,
    setCodeByTaskId,
  ]);

  const handlePrefetchLesson = useCallback(
    (lessonId: number) => {
      const target = getCachedFullLessons()?.find((l) => l.id === lessonId);
      if (!target) return;
      warmSnippetsOnServer(
        [target.starterCode, target.miniTasks[0]?.starterCode ?? ''].filter(Boolean)
      );
    },
    [warmSnippetsOnServer]
  );

  const handlePrefetchCode = useCallback(
    (snippet: string) => {
      warmSnippetsOnServer([snippet]);
    },
    [warmSnippetsOnServer]
  );

  const handleCodeChange = useCallback(
    (nextCode: string) => {
      latestCodeRef.current = nextCode;
      setCodeByLesson((prev) => ({
        ...prev,
        [activeLesson.id]: nextCode,
      }));
      if (activeTaskMeta.id) {
        const taskId = activeTaskMeta.id;
        setCodeByTaskId((prev) => ({
          ...prev,
          [taskId]: nextCode,
        }));
      }
    },
    [activeLesson.id, activeTaskMeta.id, latestCodeRef, setCodeByLesson, setCodeByTaskId]
  );

  const handleResetEditor = onResetActiveBuffer;

  const handleFormatEditor = useCallback(() => {
    const formatted = formatRustCode(latestCodeRef.current);
    latestCodeRef.current = formatted;
    setCodeByLesson((prev) => ({
      ...prev,
      [activeLesson.id]: formatted,
    }));
    if (activeTaskMeta.id) {
      const taskId = activeTaskMeta.id;
      setCodeByTaskId((prev) => ({
        ...prev,
        [taskId]: formatted,
      }));
    }
  }, [activeLesson.id, activeTaskMeta.id, latestCodeRef, setCodeByLesson, setCodeByTaskId]);

  const handleLoadLessonStarter = onLoadLessonStarter;

  const handleLoadDrillCode = onLoadDrillCode;

  const handleJumpToLine = useCallback(
    (line: number) => {
      onEnsureSplitVisible();
      setMobilePane('editor');
      setJumpRequest({ line, seq: Date.now() });
    },
    [onEnsureSplitVisible, setJumpRequest, setMobilePane]
  );

  const handleOpenRulesModal = useCallback(
    () => setIsRulesModalOpen(true),
    [setIsRulesModalOpen]
  );
  const handleCloseRulesModal = useCallback(
    () => setIsRulesModalOpen(false),
    [setIsRulesModalOpen]
  );
  const handleToggleMentor = useCallback(() => {
    onEnsureSplitVisible();
    setMobilePane('lesson');
    setIsMentorOpen(false);
    void import('../utils/guideSpotlight').then((m) => m.focusUnifiedGuideComposer());
  }, [onEnsureSplitVisible, setIsMentorOpen, setMobilePane]);
  const handleCloseMentor = useCallback(
    () => setIsMentorOpen(false),
    [setIsMentorOpen]
  );

  const handleSelectActiveDrillPreview = useCallback(() => {
    if (!activeDrill) return;
    setDrillResponse(
      {
        mode: activeDrill.mode,
        title: activeDrill.title,
        explanation: activeDrill.explanation,
        requirements: activeDrill.requirements,
        starterCode: activeDrill.starterCode,
        ...(activeDrill.verificationHarness
          ? { verificationHarness: activeDrill.verificationHarness }
          : {}),
        specCitations: activeLesson.sections,
        hints: [],
        verdict: 'info',
      },
      activeLesson.id
    );
  }, [activeDrill, activeLesson.id, activeLesson.sections, setDrillResponse]);

  const handleEscalateQuirkToMentor = useCallback(
    (prompt: string) => {
      onEnsureSplitVisible();
      setMobilePane('lesson');
      setIsMentorOpen(false);
      void import('../utils/guideSpotlight').then((m) => m.focusUnifiedGuideComposer());
      void sendMentorMessage(prompt);
    },
    [onEnsureSplitVisible, sendMentorMessage, setIsMentorOpen, setMobilePane]
  );

  const handleImportProgress = useCallback(
    (backup: WorkbenchProgressBackup) => {
      clearExecution();
      abortAllTutor();
      applyImportedProgress(backup);
      if (backup.activeCourseId || backup.mathProgress) {
        applyImportedCourseState({
          activeCourseId: backup.activeCourseId,
          mathProgress: backup.mathProgress,
        });
      }
      void restorePlannerFromBackup(backup);
      if (backup.fsrsDeck) replaceFsrsDeck(backup.fsrsDeck);
      if (backup.cramBkt) saveCramBktStore(backup.cramBkt);
      clearTransientCoachState();
      setQuirkError(null);
      resetAllRunTracking();
      setMasteryNavRequest(null);
      setEditorResetEpoch((n) => n + 1);
      replaceMentorHistory(backup.mentorHistory ?? []);
    },
    [
      abortAllTutor,
      applyImportedCourseState,
      applyImportedProgress,
      clearExecution,
      clearTransientCoachState,
      replaceMentorHistory,
      resetAllRunTracking,
      restorePlannerFromBackup,
      setEditorResetEpoch,
      setMasteryNavRequest,
      setQuirkError,
    ]
  );

  const handleResetAllProgress = useCallback(() => {
    clearExecution();
    abortAllTutor();
    resetAllStoredProgress();
    clearTransientCoachState();
    setQuirkError(null);
    resetAllRunTracking();
    setMasteryNavRequest(null);
    setEditorResetEpoch((n) => n + 1);
    clearMentorHistory();
  }, [
    abortAllTutor,
    clearExecution,
    clearMentorHistory,
    clearTransientCoachState,
    resetAllRunTracking,
    resetAllStoredProgress,
    setEditorResetEpoch,
    setMasteryNavRequest,
    setQuirkError,
  ]);

  const handleAskCoachFromEditor = useCallback(() => {
    setMobilePane('output');
    void callTutorStream('explain-error');
  }, [callTutorStream, setMobilePane]);

  const handleLoadNextTask = useCallback(() => {
    if (nextTaskInLesson) handleLoadMiniTask(nextTaskInLesson);
  }, [handleLoadMiniTask, nextTaskInLesson]);

  const handleExplainError = useCallback(() => {
    void callTutorStream('explain-error');
  }, [callTutorStream]);

  const handleCheckDrillCode = useCallback(() => {
    setMobilePane('output');
    void callTutorStream('check-code');
  }, [callTutorStream, setMobilePane]);

  return useMemo(
    () => ({
      handleRestoreLastPassingCode,
      handlePrefetchLesson,
      handlePrefetchCode,
      handleCodeChange,
      handleResetEditor,
      handleFormatEditor,
      handleLoadLessonStarter,
      handleLoadDrillCode,
      handleJumpToLine,
      handleOpenRulesModal,
      handleCloseRulesModal,
      handleToggleMentor,
      handleCloseMentor,
      handleSelectActiveDrillPreview,
      handleEscalateQuirkToMentor,
      handleImportProgress,
      handleResetAllProgress,
      handleAskCoachFromEditor,
      handleLoadNextTask,
      handleExplainError,
      handleCheckDrillCode,
    }),
    [
      handleRestoreLastPassingCode,
      handlePrefetchLesson,
      handlePrefetchCode,
      handleCodeChange,
      handleResetEditor,
      handleFormatEditor,
      handleLoadLessonStarter,
      handleLoadDrillCode,
      handleJumpToLine,
      handleOpenRulesModal,
      handleCloseRulesModal,
      handleToggleMentor,
      handleCloseMentor,
      handleSelectActiveDrillPreview,
      handleEscalateQuirkToMentor,
      handleImportProgress,
      handleResetAllProgress,
      handleAskCoachFromEditor,
      handleLoadNextTask,
      handleExplainError,
      handleCheckDrillCode,
    ]
  );
}
