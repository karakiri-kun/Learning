import {
  createContext,
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_LESSONS } from '../data/curriculum';
import { getAdjacentLessons } from '../data/lessonRegistry';
import { detectForbiddenRustConcepts } from '../utils/specGuard';
import { parseRustcStderr } from '../utils/rustcParser';
import { formatRustCode } from '../utils/rustFormatter';
import { buildDrillPassingKey, normalizeRustCacheKey } from '../utils/codeCacheKey';
import {
  buildMentorLearnerSnapshot,
  computeMentorNudge,
} from '../utils/mentorEngine';
import { DEFAULT_RUST_RUNTIME, fetchRustRuntimeInfo } from '../utils/rustExecuteClient';
import { useWorkbenchProgress } from '../hooks/useWorkbenchProgress';
import { useRustRunner } from '../hooks/useRustRunner';
import { useTutorCoach } from '../hooks/useTutorCoach';
import { useMasteryMentor } from '../hooks/useMasteryMentor';
import { usePostRunVerifier } from '../hooks/usePostRunVerifier';
import { useWorkbenchNavigation } from '../hooks/useWorkbenchNavigation';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import type {
  ActiveDrillContext,
  MiniTask,
  RustExecuteResult,
  RustRuntimeInfo,
  TutorResponse,
} from '../types/workbench';

function useWorkbenchController() {
  const {
    setActiveLessonId,
    activeLesson,
    completedLessons,
    completedTaskIds,
    codeByLesson,
    setCodeByLesson,
    codeByTaskId,
    setCodeByTaskId,
    currentCode,
    setActiveTaskByLesson,
    activeTaskMeta,
    activeDrill,
    setActiveDrill,
    drillResponse,
    setDrillResponse,
    errorCountsByLesson,
    activeLessonErrorCounts,
    weakErrorCodes,
    rules,
    setRules,
    rulesFingerprint,
    editorSplitPct,
    setEditorSplitPct,
    quirkHistory,
    allQuirkHistory,
    recentDrillTitlesByLesson,
    masteryStats,
    setMasteryStats,
    aiPredictQuestions,
    addAiPredictQuestion,
    syntaxHintUsedTaskIds,
    taskAttemptsById,
    lastPassingCodeByTaskId,
    learnerProgress,
    progressSummary,
    addQuirkQA,
    clearQuirkHistory,
    recordDrillTitle,
    recordDrillPass,
    recordPassingSnippet,
    markSyntaxHintUsed,
    incrementTaskAttempt,
    clearTaskAttemptMeta,
    recordDiagnosticsForAdaptiveDrills,
    decayResolvedErrorCounts,
    clearErrorCounts,
    toggleLessonComplete,
    toggleTaskComplete,
    markTaskAndLessonPassed,
    exportProgress,
    applyImportedProgress,
    resetAllStoredProgress,
  } = useWorkbenchProgress();

  const [rustRuntime, setRustRuntime] = useState<RustRuntimeInfo>(DEFAULT_RUST_RUNTIME);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );
  const [isRulesModalOpen, setIsRulesModalOpen] = useState<boolean>(false);
  const [isMentorOpen, setIsMentorOpen] = useState<boolean>(false);
  const [isDraggingSplit, setIsDraggingSplit] = useState<boolean>(false);
  const [jumpRequest, setJumpRequest] = useState<{ line: number; seq: number } | null>(null);
  const [editorResetEpoch, setEditorResetEpoch] = useState<number>(0);

  // Fetch honest active rustc edition and execution backend (local rustc vs Rust Playground)
  useEffect(() => {
    let cancelled = false;
    void fetchRustRuntimeInfo().then((info) => {
      if (!cancelled) {
        setRustRuntime(info);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const handleChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const warmedLessonsRef = useRef<Set<number>>(new Set());
  const latestCodeRef = useRef<string>(currentCode);
  latestCodeRef.current = currentCode;
  const codeByTaskIdRef = useRef<Record<string, string>>(codeByTaskId);
  codeByTaskIdRef.current = codeByTaskId;

  // Defer live specGuard analysis so typing in CodeMirror 6 stays buttery at 60fps
  const deferredCode = useDeferredValue(currentCode);
  const specWarnings = useMemo(() => detectForbiddenRustConcepts(deferredCode), [deferredCode]);

  // Reference-stable set of modified lesson IDs so LessonPane skips re-renders on every keystroke
  const modifiedLessonIdsKey = useMemo(() => {
    const ids: number[] = [];
    for (const lesson of DEFAULT_LESSONS) {
      const candidate = lesson.id === activeLesson.id ? deferredCode : codeByLesson[lesson.id];
      if (
        typeof candidate === 'string' &&
        normalizeRustCacheKey(candidate) !== normalizeRustCacheKey(lesson.starterCode)
      ) {
        ids.push(lesson.id);
      }
    }
    return ids.join(',');
  }, [activeLesson.id, codeByLesson, deferredCode]);

  const modifiedLessonIds = useMemo<ReadonlySet<number>>(
    () => new Set(modifiedLessonIdsKey ? modifiedLessonIdsKey.split(',').map(Number) : []),
    [modifiedLessonIdsKey]
  );

  const tutorBridgeRef = useRef<{
    prefetchScratch: () => void;
    setDrillCheckResult: (resp: TutorResponse | null) => void;
    checkDrillAfterRun: (
      codeRan: string,
      result: RustExecuteResult,
      drill: ActiveDrillContext
    ) => void;
    clearCoachUiOnRun: () => void;
  }>({
    prefetchScratch: () => {},
    setDrillCheckResult: () => {},
    checkDrillAfterRun: () => {},
    clearCoachUiOnRun: () => {},
  });

  const {
    preFlightSuppression,
    activeTaskSpec,
    taskVerification,
    setTaskVerification,
    clearLastFailedErrorCodes,
    resetTaskRunTracking,
    resetAllRunTracking,
    handleSyntaxHintRevealed,
    applyPostRunVerification,
  } = usePostRunVerifier({
    activeLesson,
    activeTaskId: activeTaskMeta.id,
    activeDrill,
    taskAttemptsById,
    syntaxHintUsedTaskIds,
    setRustRuntime,
    incrementTaskAttempt,
    markSyntaxHintUsed,
    clearTaskAttemptMeta,
    recordDiagnosticsForAdaptiveDrills,
    decayResolvedErrorCounts,
    markTaskAndLessonPassed,
    onPrefetchScratchDrill: () => tutorBridgeRef.current.prefetchScratch(),
    onSetDrillCheckResult: (resp) => tutorBridgeRef.current.setDrillCheckResult(resp),
    onCheckDrillAfterRun: (codeRan, result, drill) =>
      tutorBridgeRef.current.checkDrillAfterRun(codeRan, result, drill),
  });

  const mobilePaneSetterRef = useRef<(pane: 'lesson' | 'editor' | 'output') => void>(() => {});

  const handleBeforeRustRun = useCallback(() => {
    mobilePaneSetterRef.current('output');
    setTaskVerification(null);
    tutorBridgeRef.current.clearCoachUiOnRun();
  }, [setTaskVerification]);

  const {
    executeResult,
    lastCompiledCode,
    isRunningRust,
    runSeq,
    runRust,
    clearExecution,
    applyExternalExecResult,
    warmSnippetsOnServer,
  } = useRustRunner({
    latestCodeRef,
    rustEdition: rustRuntime.rustEdition,
    onBeforeRun: handleBeforeRustRun,
    onAfterRun: applyPostRunVerification,
  });

  const diagnostics = useMemo(
    () => (executeResult?.stderr ? parseRustcStderr(executeResult.stderr) : []),
    [executeResult]
  );

  const isOutputStale = useMemo(() => {
    if (!executeResult || lastCompiledCode === null) return false;
    return normalizeRustCacheKey(deferredCode) !== normalizeRustCacheKey(lastCompiledCode);
  }, [executeResult, lastCompiledCode, deferredCode]);

  const handleDrillPassed = useCallback(
    (drill: ActiveDrillContext, codeChecked: string) => {
      recordDrillPass(drill);
      if (codeChecked && codeChecked.trim()) {
        recordPassingSnippet(buildDrillPassingKey(drill), codeChecked);
      }
    },
    [recordDrillPass, recordPassingSnippet]
  );

  const {
    isTutorLoading,
    tutorLoadingMode,
    streamingText,
    tutorStatusText,
    tutorError,
    errorExplanation,
    drillCheckResult,
    isQuirkLoading,
    quirkStreamingText,
    quirkStatusText,
    pendingQuirkQuestion,
    quirkError,
    setTutorError,
    setQuirkError,
    setErrorExplanation,
    setDrillCheckResult,
    callTutor,
    callTutorStream,
    askQuirk,
    generatePredictQuiz,
    abortTutor,
    abortQuirk,
    abortAllTutor,
    prefetchSingleDrill,
  } = useTutorCoach({
    activeLesson,
    rules,
    rulesFingerprint,
    latestCodeRef,
    executeResult,
    lastCompiledCode,
    isOutputStale,
    activeDrill,
    activeTaskSpec,
    weakErrorCodes,
    errorCountsByLesson,
    recentDrillTitlesByLesson,
    learnerProgress,
    onSetDrillResponse: setDrillResponse,
    onAddQuirkQA: addQuirkQA,
    onRecordDrillTitle: recordDrillTitle,
    onDrillPassed: handleDrillPassed,
    onExecStreamEvent: applyExternalExecResult,
  });

  tutorBridgeRef.current = {
    prefetchScratch: () => prefetchSingleDrill('scratch-challenge'),
    setDrillCheckResult,
    checkDrillAfterRun: (codeRan, result, drill) => {
      void callTutorStream('check-code', {
        code: codeRan,
        execResult: result,
        activeDrill: drill,
      });
    },
    clearCoachUiOnRun: () => {
      setErrorExplanation(null);
      setDrillCheckResult(null);
      setTutorError(null);
    },
  };

  // Global Esc shortcut cancels an in-flight AI Coach stream/generation cleanly (unless modal is open)
  useEffect(() => {
    if ((!isTutorLoading && !isQuirkLoading) || isRulesModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        abortAllTutor();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTutorLoading, isQuirkLoading, isRulesModalOpen, abortAllTutor]);

  // Global Ctrl+Shift+M / Cmd+Shift+M keyboard shortcut to toggle the AI Mentor drawer from anywhere in the IDE
  useEffect(() => {
    if (isRulesModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setIsMentorOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isRulesModalOpen]);

  // Idle server-side rustc cache pre-warming for built-in unmodified lesson snippets
  useEffect(() => {
    if (warmedLessonsRef.current.has(activeLesson.id)) return;
    const timer = window.setTimeout(() => {
      warmedLessonsRef.current.add(activeLesson.id);
      warmSnippetsOnServer([
        activeLesson.starterCode,
        ...activeLesson.miniTasks.map((t) => t.starterCode),
      ]);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [activeLesson, warmSnippetsOnServer]);

  const clearTransientCoachState = useCallback(() => {
    setErrorExplanation(null);
    setDrillCheckResult(null);
    setTutorError(null);
    setTaskVerification(null);
    clearLastFailedErrorCodes();
  }, [
    clearLastFailedErrorCodes,
    setDrillCheckResult,
    setErrorExplanation,
    setTaskVerification,
    setTutorError,
  ]);

  const activePassingKey = useMemo(() => {
    if (activeTaskMeta.id) return activeTaskMeta.id;
    if (activeDrill) return buildDrillPassingKey(activeDrill);
    return null;
  }, [activeDrill, activeTaskMeta.id]);

  const lastPassingCodeForActiveContext = activePassingKey
    ? lastPassingCodeByTaskId[activePassingKey] ?? null
    : null;

  const canRestoreLastPass = useMemo(() => {
    if (!lastPassingCodeForActiveContext) return false;
    return (
      normalizeRustCacheKey(deferredCode) !==
      normalizeRustCacheKey(lastPassingCodeForActiveContext)
    );
  }, [deferredCode, lastPassingCodeForActiveContext]);

  const handleRestoreLastPassingCode = useCallback(() => {
    if (!lastPassingCodeForActiveContext) return;
    clearExecution();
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

  const handleSelectLesson = useCallback(
    (id: number) => {
      clearExecution();
      abortAllTutor();
      setActiveLessonId(id);
      clearTransientCoachState();
      setQuirkError(null);
    },
    [
      abortAllTutor,
      clearExecution,
      clearTransientCoachState,
      setActiveLessonId,
      setQuirkError,
    ]
  );

  const handleLoadTaskForLesson = useCallback(
    (task: MiniTask, targetLessonId: number = activeLesson.id) => {
      if (targetLessonId !== activeLesson.id) {
        abortAllTutor();
        setQuirkError(null);
        setActiveLessonId(targetLessonId);
      } else {
        abortTutor();
      }
      clearExecution();
      const restoredCode = codeByTaskIdRef.current[task.id] ?? task.starterCode;
      setCodeByLesson((prev) => ({
        ...prev,
        [targetLessonId]: restoredCode,
      }));
      setActiveTaskByLesson((prev) => ({
        ...prev,
        [targetLessonId]: { id: task.id, label: `Step ${task.stepNumber}: ${task.title}` },
      }));
      setActiveDrill(null, targetLessonId);
      clearTransientCoachState();
      mobilePaneSetterRef.current('editor');
    },
    [
      abortAllTutor,
      abortTutor,
      activeLesson.id,
      clearExecution,
      clearTransientCoachState,
      setActiveDrill,
      setActiveLessonId,
      setActiveTaskByLesson,
      setCodeByLesson,
      setQuirkError,
    ]
  );

  const handleLoadMiniTask = useCallback(
    (task: MiniTask) => {
      handleLoadTaskForLesson(task, activeLesson.id);
    },
    [activeLesson.id, handleLoadTaskForLesson]
  );

  const handleLoadPracticeCode = useCallback(
    (code: string, title: string) => {
      abortTutor();
      clearExecution();
      const formatted = formatRustCode(code);
      setCodeByLesson((prev) => ({
        ...prev,
        [activeLesson.id]: formatted,
      }));
      setActiveTaskByLesson((prev) => ({
        ...prev,
        [activeLesson.id]: { id: null, label: title },
      }));
      setActiveDrill(null);
      clearTransientCoachState();
      mobilePaneSetterRef.current('editor');
    },
    [
      abortTutor,
      activeLesson.id,
      clearExecution,
      clearTransientCoachState,
      setActiveDrill,
      setActiveTaskByLesson,
      setCodeByLesson,
    ]
  );

  const handleClearTutorAndQuirkErrors = useCallback(() => {
    setTutorError(null);
    setQuirkError(null);
  }, [setQuirkError, setTutorError]);

  const handleClearQuirkError = useCallback(() => {
    setQuirkError(null);
  }, [setQuirkError]);

  const {
    leftPaneTab,
    mobilePane,
    setMobilePane,
    masteryNavRequest,
    setMasteryNavRequest,
    quirkPrefillRequest,
    drillConfig,
    setDrillConfig,
    nextBestAction,
    handleRunDrill,
    handleVerifyLessonMastery,
    handleExecuteNextBestAction,
    handleExecuteMentorAction,
    handleNextLesson,
    handleLeftPaneTabChange,
    handleOpenQuirkChat,
  } = useWorkbenchNavigation({
    activeLesson,
    completedLessons,
    completedTaskIds,
    errorCountsByLesson,
    masteryStats,
    onSelectLesson: handleSelectLesson,
    onLoadTaskForLesson: handleLoadTaskForLesson,
    onLoadPracticeCode: handleLoadPracticeCode,
    onCallTutor: (mode, cfg) => {
      void callTutor(mode, cfg);
    },
    onClearTutorAndQuirkErrors: handleClearTutorAndQuirkErrors,
    onClearQuirkError: handleClearQuirkError,
  });

  mobilePaneSetterRef.current = setMobilePane;

  const nextTaskInLesson = useMemo<MiniTask | null>(() => {
    if (!activeTaskMeta.id) return null;
    const idx = activeLesson.miniTasks.findIndex((t) => t.id === activeTaskMeta.id);
    if (idx === -1 || idx + 1 >= activeLesson.miniTasks.length) return null;
    return activeLesson.miniTasks[idx + 1];
  }, [activeLesson, activeTaskMeta.id]);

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
    [activeLesson.id, activeTaskMeta.id, setCodeByLesson, setCodeByTaskId]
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
  ]);

  const handleFormatEditor = useCallback(() => {
    const formatted = formatRustCode(latestCodeRef.current);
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
  }, [activeLesson.id, activeTaskMeta.id, setCodeByLesson, setCodeByTaskId]);

  const handleLoadLessonStarter = useCallback(() => {
    abortTutor();
    clearExecution();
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
    clearTransientCoachState();
    setMobilePane('editor');
  }, [
    abortTutor,
    activeLesson,
    clearExecution,
    clearTransientCoachState,
    setActiveDrill,
    setActiveTaskByLesson,
    setCodeByLesson,
    setMobilePane,
  ]);

  const handleLoadDrillCode = useCallback(
    (code: string, title: string, drillContext?: ActiveDrillContext) => {
      abortTutor();
      clearExecution();
      const formatted = formatRustCode(code);
      setCodeByLesson((prev) => ({
        ...prev,
        [activeLesson.id]: formatted,
      }));
      setActiveTaskByLesson((prev) => ({
        ...prev,
        [activeLesson.id]: { id: null, label: `AI Drill: ${title}` },
      }));
      if (drillContext) {
        const targetLessonIds =
          drillContext.lessonIds && drillContext.lessonIds.length > 0
            ? drillContext.lessonIds
            : activeLesson.id;
        setActiveDrill(
          {
            ...drillContext,
            starterCode: formatted,
          },
          targetLessonIds
        );
      }
      clearTransientCoachState();
      setMobilePane('editor');
    },
    [
      abortTutor,
      activeLesson.id,
      clearExecution,
      clearTransientCoachState,
      setActiveDrill,
      setActiveTaskByLesson,
      setCodeByLesson,
      setMobilePane,
    ]
  );

  const handleJumpToLine = useCallback(
    (line: number) => {
      setMobilePane('editor');
      setJumpRequest({ line, seq: Date.now() });
    },
    [setMobilePane]
  );

  const handleOpenRulesModal = useCallback(() => setIsRulesModalOpen(true), []);
  const handleCloseRulesModal = useCallback(() => setIsRulesModalOpen(false), []);

  const handleSelectActiveDrillPreview = useCallback(() => {
    if (!activeDrill) return;
    setDrillResponse(
      {
        mode: activeDrill.mode,
        title: activeDrill.title,
        explanation: activeDrill.explanation,
        requirements: activeDrill.requirements,
        starterCode: activeDrill.starterCode,
        specCitations: activeLesson.sections,
        hints: [],
        verdict: 'info',
      },
      activeLesson.id
    );
  }, [activeDrill, activeLesson.id, activeLesson.sections, setDrillResponse]);

  const mentorSnapshot = useMemo(
    () =>
      buildMentorLearnerSnapshot({
        lessons: DEFAULT_LESSONS,
        activeLesson,
        completedLessons,
        completedTaskIds,
        activeTaskSpec,
        activeDrill,
        taskAttemptsById,
        syntaxHintUsedTaskIds,
        errorCountsByLesson,
        masteryStats,
        executeResult,
        isOutputStale,
        allQuirkHistory,
      }),
    [
      activeDrill,
      activeLesson,
      activeTaskSpec,
      allQuirkHistory,
      completedLessons,
      completedTaskIds,
      errorCountsByLesson,
      executeResult,
      isOutputStale,
      masteryStats,
      syntaxHintUsedTaskIds,
      taskAttemptsById,
    ]
  );

  const mentorNudge = useMemo(() => computeMentorNudge(mentorSnapshot), [mentorSnapshot]);

  const {
    messages: mentorMessages,
    isLoading: isMentorLoading,
    streamingText: mentorStreamingText,
    statusText: mentorStatusText,
    error: mentorError,
    lastFailedPrompt: mentorLastFailedPrompt,
    sendMessage: sendMentorMessage,
    cancelMentor,
    clearHistory: clearMentorHistory,
    replaceHistory: replaceMentorHistory,
    retryLastPrompt: retryMentorLastPrompt,
  } = useMasteryMentor({
    snapshot: mentorSnapshot,
    rules,
    latestCodeRef,
  });

  const handleEscalateQuirkToMentor = useCallback(
    (prompt: string) => {
      setIsMentorOpen(true);
      void sendMentorMessage(prompt);
    },
    [sendMentorMessage]
  );

  const exportProgressWithMentor = useCallback((): WorkbenchProgressBackup => {
    const base = exportProgress();
    return mentorMessages.length > 0
      ? { ...base, mentorHistory: mentorMessages }
      : base;
  }, [exportProgress, mentorMessages]);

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
    setMasteryNavRequest,
    setQuirkError,
  ]);

  const handleToggleMentor = useCallback(() => setIsMentorOpen((open) => !open), []);
  const handleCloseMentor = useCallback(() => setIsMentorOpen(false), []);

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

  // Throttle split-bar dragging via requestAnimationFrame + live CSS custom property
  // so pointermove causes zero React re-renders and commits state once on pointerup.
  useEffect(() => {
    if (!isDraggingSplit) return;
    let rafId: number | null = null;
    let pendingPct: number | null = null;

    const handlePointerMove = (e: PointerEvent) => {
      const workspace = document.getElementById('right-ide-stack');
      if (!workspace) return;
      const rect = workspace.getBoundingClientRect();
      if (rect.height <= 0) return;
      const rawPct = ((e.clientY - rect.top) / rect.height) * 100;
      const clamped = Math.min(76, Math.max(28, rawPct));
      pendingPct = clamped;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          if (pendingPct !== null) {
            workspace.style.setProperty('--editor-split-pct', `${pendingPct}%`);
          }
        });
      }
    };
    const handlePointerUp = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (pendingPct !== null) {
        setEditorSplitPct(pendingPct);
      }
      setIsDraggingSplit(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDraggingSplit, setEditorSplitPct]);

  const nextLessonLabel = useMemo(() => {
    const { next } = getAdjacentLessons(activeLesson.id);
    return next ? `Lesson ${next.id}: ${next.title}` : null;
  }, [activeLesson.id]);

  const main = useMemo(
    () => ({
      activeLesson,
      completedLessons,
      completedTaskIds,
      codeByLesson,
      modifiedLessonIds,
      currentCode,
      activeTaskMeta,
      activeDrill,
      drillResponse,
      errorCountsByLesson,
      activeLessonErrorCounts,
      rules,
      setRules,
      editorSplitPct,
      setEditorSplitPct,
      quirkHistory,
      allQuirkHistory,
      masteryStats,
      setMasteryStats,
      aiPredictQuestions,
      addAiPredictQuestion,
      syntaxHintUsedTaskIds,
      taskAttemptsById,
      lastPassingCodeByTaskId,
      canRestoreLastPass,
      progressSummary,
      clearQuirkHistory,
      clearErrorCounts,
      toggleLessonComplete,
      toggleTaskComplete,
      exportProgress: exportProgressWithMentor,
      leftPaneTab,
      mobilePane,
      setMobilePane,
      isDesktop,
      isRulesModalOpen,
      isMentorOpen,
      isDraggingSplit,
      setIsDraggingSplit,
      rustRuntime,
      preFlightSuppression,
      activeTaskSpec,
      taskVerification,
      nextTaskInLesson,
      nextLessonLabel,
      jumpRequest,
      editorResetEpoch,
      drillConfig,
      setDrillConfig,
      masteryNavRequest,
      quirkPrefillRequest,
      nextBestAction,
      specWarnings,
      executeResult,
      isRunningRust,
      runSeq,
      runRust,
      diagnostics,
      isOutputStale,
      isTutorLoading,
      tutorLoadingMode,
      tutorError,
      errorExplanation,
      drillCheckResult,
      isQuirkLoading,
      pendingQuirkQuestion,
      quirkError,
      askQuirk,
      generatePredictQuiz,
      abortTutor,
      abortQuirk,
      prefetchSingleDrill,
      mentorSnapshot,
      mentorNudge,
      mentorMessages,
      isMentorLoading,
      mentorError,
      mentorLastFailedPrompt,
      sendMentorMessage,
      cancelMentor,
      clearMentorHistory,
      retryMentorLastPrompt,
      handleSelectLesson,
      handlePrefetchLesson,
      handlePrefetchCode,
      handleCodeChange,
      handleResetEditor,
      handleRestoreLastPassingCode,
      handleFormatEditor,
      handleLoadMiniTask,
      handleLoadLessonStarter,
      handleLoadDrillCode,
      handleLoadPracticeCode,
      handleRunDrill,
      handleJumpToLine,
      handleOpenRulesModal,
      handleCloseRulesModal,
      handleSelectActiveDrillPreview,
      handleImportProgress,
      handleResetAllProgress,
      handleSyntaxHintRevealed,
      handleVerifyLessonMastery,
      handleExecuteNextBestAction,
      handleExecuteMentorAction,
      handleEscalateQuirkToMentor,
      handleToggleMentor,
      handleCloseMentor,
      handleNextLesson,
      handleAskCoachFromEditor,
      handleLeftPaneTabChange,
      handleOpenQuirkChat,
      handleLoadNextTask,
      handleExplainError,
      handleCheckDrillCode,
    }),
    [
      activeLesson,
      completedLessons,
      completedTaskIds,
      codeByLesson,
      modifiedLessonIds,
      currentCode,
      activeTaskMeta,
      activeDrill,
      drillResponse,
      errorCountsByLesson,
      activeLessonErrorCounts,
      rules,
      setRules,
      editorSplitPct,
      setEditorSplitPct,
      quirkHistory,
      allQuirkHistory,
      masteryStats,
      setMasteryStats,
      aiPredictQuestions,
      addAiPredictQuestion,
      syntaxHintUsedTaskIds,
      taskAttemptsById,
      lastPassingCodeByTaskId,
      canRestoreLastPass,
      progressSummary,
      clearQuirkHistory,
      clearErrorCounts,
      toggleLessonComplete,
      toggleTaskComplete,
      exportProgressWithMentor,
      leftPaneTab,
      mobilePane,
      setMobilePane,
      isDesktop,
      isRulesModalOpen,
      isMentorOpen,
      isDraggingSplit,
      setIsDraggingSplit,
      rustRuntime,
      preFlightSuppression,
      activeTaskSpec,
      taskVerification,
      nextTaskInLesson,
      nextLessonLabel,
      jumpRequest,
      editorResetEpoch,
      drillConfig,
      setDrillConfig,
      masteryNavRequest,
      quirkPrefillRequest,
      nextBestAction,
      specWarnings,
      executeResult,
      isRunningRust,
      runSeq,
      runRust,
      diagnostics,
      isOutputStale,
      isTutorLoading,
      tutorLoadingMode,
      tutorError,
      errorExplanation,
      drillCheckResult,
      isQuirkLoading,
      pendingQuirkQuestion,
      quirkError,
      askQuirk,
      generatePredictQuiz,
      abortTutor,
      abortQuirk,
      prefetchSingleDrill,
      mentorSnapshot,
      mentorNudge,
      mentorMessages,
      isMentorLoading,
      mentorError,
      mentorLastFailedPrompt,
      sendMentorMessage,
      cancelMentor,
      clearMentorHistory,
      retryMentorLastPrompt,
      handleSelectLesson,
      handlePrefetchLesson,
      handlePrefetchCode,
      handleCodeChange,
      handleResetEditor,
      handleRestoreLastPassingCode,
      handleFormatEditor,
      handleLoadMiniTask,
      handleLoadLessonStarter,
      handleLoadDrillCode,
      handleLoadPracticeCode,
      handleRunDrill,
      handleJumpToLine,
      handleOpenRulesModal,
      handleCloseRulesModal,
      handleSelectActiveDrillPreview,
      handleImportProgress,
      handleResetAllProgress,
      handleSyntaxHintRevealed,
      handleVerifyLessonMastery,
      handleExecuteNextBestAction,
      handleExecuteMentorAction,
      handleEscalateQuirkToMentor,
      handleToggleMentor,
      handleCloseMentor,
      handleNextLesson,
      handleAskCoachFromEditor,
      handleLeftPaneTabChange,
      handleOpenQuirkChat,
      handleLoadNextTask,
      handleExplainError,
      handleCheckDrillCode,
    ]
  );

  const tutorStream = useMemo(
    () => ({ streamingText, tutorStatusText }),
    [streamingText, tutorStatusText]
  );

  const quirkStream = useMemo(
    () => ({ quirkStreamingText, quirkStatusText }),
    [quirkStreamingText, quirkStatusText]
  );

  const mentorStream = useMemo(
    () => ({ mentorStreamingText, mentorStatusText }),
    [mentorStreamingText, mentorStatusText]
  );

  return { main, tutorStream, quirkStream, mentorStream };
}

export type WorkbenchContextValue = ReturnType<typeof useWorkbenchController>['main'];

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

const DEFAULT_TUTOR_STREAM: TutorStreamContextValue = {
  streamingText: '',
  tutorStatusText: '',
};
const DEFAULT_QUIRK_STREAM: QuirkStreamContextValue = {
  quirkStreamingText: '',
  quirkStatusText: '',
};
const DEFAULT_MENTOR_STREAM: MentorStreamContextValue = {
  mentorStreamingText: '',
  mentorStatusText: '',
};

const WorkbenchContext = createContext<WorkbenchContextValue | null>(null);
const TutorStreamContext = createContext<TutorStreamContextValue>(DEFAULT_TUTOR_STREAM);
const QuirkStreamContext = createContext<QuirkStreamContextValue>(DEFAULT_QUIRK_STREAM);
const MentorStreamContext = createContext<MentorStreamContextValue>(DEFAULT_MENTOR_STREAM);

export function WorkbenchProvider({ children }: { children: ReactNode }) {
  const controller = useWorkbenchController();
  return (
    <WorkbenchContext.Provider value={controller.main}>
      <TutorStreamContext.Provider value={controller.tutorStream}>
        <QuirkStreamContext.Provider value={controller.quirkStream}>
          <MentorStreamContext.Provider value={controller.mentorStream}>
            {children}
          </MentorStreamContext.Provider>
        </QuirkStreamContext.Provider>
      </TutorStreamContext.Provider>
    </WorkbenchContext.Provider>
  );
}

export function useWorkbench(): WorkbenchContextValue {
  const ctx = useContext(WorkbenchContext);
  if (!ctx) {
    throw new Error('useWorkbench must be used inside a WorkbenchProvider');
  }
  return ctx;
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

