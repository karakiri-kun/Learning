import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { DEFAULT_LESSONS } from '../data/curriculum';
import { formatRustCode } from '../utils/rustFormatter';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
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
  setActiveTaskByLesson: Dispatch<
    SetStateAction<Record<number, { id: string | null; label: string }>>
  >;
  setActiveDrill: (drill: ActiveDrillContext | null, targetLessonIds?: number | number[]) => void;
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
  resetTaskRunTracking: (taskId: string) => void;
  resetAllRunTracking: () => void;
  warmSnippetsOnServer: (snippets: string[]) => void;
  abortTutor: () => void;
  abortAllTutor: () => void;
  callTutorStream: (mode: 'explain-error' | 'check-code') => Promise<void>;
  sendMentorMessage: (message: string) => Promise<void>;
  clearMentorHistory: () => void;
  replaceMentorHistory: (messages: NonNullable<WorkbenchProgressBackup['mentorHistory']>) => void;
  applyImportedProgress: (backup: WorkbenchProgressBackup) => void;
  resetAllStoredProgress: () => void;
  handleLoadMiniTask: (task: MiniTask) => void;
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
    setActiveTaskByLesson,
    setActiveDrill,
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
    resetTaskRunTracking,
    resetAllRunTracking,
    warmSnippetsOnServer,
    abortTutor,
    abortAllTutor,
    callTutorStream,
    sendMentorMessage,
    clearMentorHistory,
    replaceMentorHistory,
    applyImportedProgress,
    resetAllStoredProgress,
    handleLoadMiniTask,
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
      const target = DEFAULT_LESSONS.find((l) => l.id === lessonId);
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

  const handleResetEditor = useCallback(() => {
    clearExecution();
    const matchedTask = activeTaskMeta.id
      ? activeLesson.miniTasks.find((t) => t.id === activeTaskMeta.id)
      : null;
    const fallbackStarter =
      !activeTaskMeta.id && activeDrill?.starterCode
        ? activeDrill.starterCode
        : activeLesson.starterCode;
    const resetCode = matchedTask ? matchedTask.starterCode : fallbackStarter;
    latestCodeRef.current = resetCode;
    setCodeByLesson((prev) => ({
      ...prev,
      [activeLesson.id]: resetCode,
    }));
    if (matchedTask) {
      setCodeByTaskId((prev) => ({
        ...prev,
        [matchedTask.id]: matchedTask.starterCode,
      }));
      resetTaskRunTracking(matchedTask.id);
    }
    setEditorResetEpoch((prev) => prev + 1);
    clearTransientCoachState();
  }, [
    activeDrill,
    activeLesson,
    activeTaskMeta.id,
    clearExecution,
    clearTransientCoachState,
    resetTaskRunTracking,
    setCodeByLesson,
    setCodeByTaskId,
    setEditorResetEpoch,
  ]);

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

  const handleLoadLessonStarter = useCallback(() => {
    abortTutor();
    clearExecution();
    latestCodeRef.current = activeLesson.starterCode;
    setCodeByLesson((prev) => ({
      ...prev,
      [activeLesson.id]: activeLesson.starterCode,
    }));
    setActiveTaskByLesson((prev) => ({
      ...prev,
      [activeLesson.id]: {
        id: null,
        label: `Lesson ${activeLesson.id} Example (${activeLesson.sections[0]})`,
      },
    }));
    setActiveDrill(null);
    setEditorResetEpoch((prev) => prev + 1);
    clearTransientCoachState();
    onEnsureSplitVisible();
    setMobilePane('editor');
  }, [
    abortTutor,
    activeLesson,
    clearExecution,
    clearTransientCoachState,
    onEnsureSplitVisible,
    setActiveDrill,
    setActiveTaskByLesson,
    setCodeByLesson,
    setEditorResetEpoch,
    setMobilePane,
  ]);

  const handleLoadDrillCode = useCallback(
    (code: string, title: string, drillContext?: ActiveDrillContext) => {
      abortTutor();
      clearExecution();
      const formatted = formatRustCode(code);
      latestCodeRef.current = formatted;
      setCodeByLesson((prev) => ({
        ...prev,
        [activeLesson.id]: formatted,
      }));
      setActiveTaskByLesson((prev) => ({
        ...prev,
        [activeLesson.id]: { id: null, label: `AI Drill: ${title}` },
      }));
      if (drillContext) {
        const targetLessonIds = Array.from(
          new Set([activeLesson.id, ...(drillContext.lessonIds ?? [])])
        );
        setActiveDrill({ ...drillContext, starterCode: formatted }, targetLessonIds);
      }
      setEditorResetEpoch((prev) => prev + 1);
      clearTransientCoachState();
      onEnsureSplitVisible();
      setMobilePane('editor');
    },
    [
      abortTutor,
      activeLesson.id,
      clearExecution,
      clearTransientCoachState,
      onEnsureSplitVisible,
      setActiveDrill,
      setActiveTaskByLesson,
      setCodeByLesson,
      setEditorResetEpoch,
      setMobilePane,
    ]
  );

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
  const handleToggleMentor = useCallback(
    () => setIsMentorOpen((open) => !open),
    [setIsMentorOpen]
  );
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
      setIsMentorOpen(true);
      void sendMentorMessage(prompt);
    },
    [sendMentorMessage, setIsMentorOpen]
  );

  const handleImportProgress = useCallback(
    (backup: WorkbenchProgressBackup) => {
      clearExecution();
      abortAllTutor();
      applyImportedProgress(backup);
      clearTransientCoachState();
      setQuirkError(null);
      resetAllRunTracking();
      setMasteryNavRequest(null);
      setEditorResetEpoch((n) => n + 1);
      replaceMentorHistory(backup.mentorHistory ?? []);
    },
    [
      abortAllTutor,
      applyImportedProgress,
      clearExecution,
      clearTransientCoachState,
      replaceMentorHistory,
      resetAllRunTracking,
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

  return {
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
  };
}
