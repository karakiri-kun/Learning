import {
  useCallback,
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
import { buildMentorLearnerSnapshot, computeMentorNudge } from '../utils/mentorEngine';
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
import { useWorkbenchLayout } from './useWorkbenchLayout';
import { useWorkbenchHandlers } from './useWorkbenchHandlers';
import { useWorkbenchContextSlices } from './useWorkbenchContextSlices';
import {
  CoachOutputContext,
  EditorPaneContext,
  LessonPaneContext,
  MasteryPaneContext,
  MentorDrawerContext,
  MentorStreamContext,
  QuirkPaneContext,
  QuirkStreamContext,
  RulesModalContext,
  ShellStateContext,
  TutorStreamContext,
  useCoachOutputState,
  useEditorPaneState,
  useLessonPaneState,
  useMasteryPaneState,
  useMentorDrawerState,
  useMentorStream,
  useQuirkPaneState,
  useQuirkStream,
  useRulesModalState,
  useShellState,
  useTutorStream,
  type CoachOutputStateValue,
  type EditorPaneStateValue,
  type LessonPaneStateValue,
  type MasteryPaneStateValue,
  type MentorDrawerStateValue,
  type MentorStreamContextValue,
  type QuirkPaneStateValue,
  type QuirkStreamContextValue,
  type RulesModalStateValue,
  type ShellStateValue,
  type TutorStreamContextValue,
} from './workbenchSlices';

export {
  useCoachOutputState,
  useEditorPaneState,
  useLessonPaneState,
  useMasteryPaneState,
  useMentorDrawerState,
  useMentorStream,
  useQuirkPaneState,
  useQuirkStream,
  useRulesModalState,
  useShellState,
  useTutorStream,
  type CoachOutputStateValue,
  type EditorPaneStateValue,
  type LessonPaneStateValue,
  type MasteryPaneStateValue,
  type MentorDrawerStateValue,
  type MentorStreamContextValue,
  type QuirkPaneStateValue,
  type QuirkStreamContextValue,
  type RulesModalStateValue,
  type ShellStateValue,
  type TutorStreamContextValue,
};

export function WorkbenchProvider({ children }: { children: ReactNode }) {
  const progress = useWorkbenchProgress();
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
    campFrontier,
    setCampFrontier,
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
  } = progress;

  const [rustRuntime, setRustRuntime] = useState<RustRuntimeInfo>(DEFAULT_RUST_RUNTIME);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState<boolean>(false);
  const [isMentorOpen, setIsMentorOpen] = useState<boolean>(false);
  const [jumpRequest, setJumpRequest] = useState<{ line: number; seq: number } | null>(null);
  const [editorResetEpoch, setEditorResetEpoch] = useState<number>(0);

  const layout = useWorkbenchLayout({
    isMentorOpen,
    isRulesModalOpen,
    setEditorSplitPct,
  });

  useEffect(() => {
    let cancelled = false;
    void fetchRustRuntimeInfo().then((info) => {
      if (!cancelled) setRustRuntime(info);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const warmedLessonsRef = useRef<Set<number>>(new Set());
  const latestCodeRef = useRef<string>(currentCode);
  latestCodeRef.current = currentCode;
  const codeByTaskIdRef = useRef<Record<string, string>>(codeByTaskId);
  codeByTaskIdRef.current = codeByTaskId;

  const deferredCode = useDeferredValue(currentCode);
  const specWarnings = useMemo(() => detectForbiddenRustConcepts(deferredCode), [deferredCode]);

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

  const verifier = usePostRunVerifier({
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
    verifier.setTaskVerification(null);
    tutorBridgeRef.current.clearCoachUiOnRun();
  }, [verifier]);

  const runner = useRustRunner({
    latestCodeRef,
    rustEdition: rustRuntime.rustEdition,
    onBeforeRun: handleBeforeRustRun,
    onAfterRun: verifier.applyPostRunVerification,
  });

  const diagnostics = useMemo(
    () => (runner.executeResult?.stderr ? parseRustcStderr(runner.executeResult.stderr) : []),
    [runner.executeResult]
  );

  const isOutputStale = useMemo(() => {
    if (!runner.executeResult || runner.lastCompiledCode === null) return false;
    return normalizeRustCacheKey(deferredCode) !== normalizeRustCacheKey(runner.lastCompiledCode);
  }, [runner.executeResult, runner.lastCompiledCode, deferredCode]);

  const handleDrillPassed = useCallback(
    (drill: ActiveDrillContext, codeChecked: string) => {
      recordDrillPass(drill);
      if (codeChecked && codeChecked.trim()) {
        recordPassingSnippet(buildDrillPassingKey(drill), codeChecked);
      }
    },
    [recordDrillPass, recordPassingSnippet]
  );

  const coach = useTutorCoach({
    activeLesson,
    rules,
    rulesFingerprint,
    latestCodeRef,
    executeResult: runner.executeResult,
    lastCompiledCode: runner.lastCompiledCode,
    isOutputStale,
    activeDrill,
    activeTaskSpec: verifier.activeTaskSpec,
    weakErrorCodes,
    errorCountsByLesson,
    recentDrillTitlesByLesson,
    learnerProgress,
    onSetDrillResponse: setDrillResponse,
    onAddQuirkQA: addQuirkQA,
    onRecordDrillTitle: recordDrillTitle,
    onDrillPassed: handleDrillPassed,
    onExecStreamEvent: runner.applyExternalExecResult,
  });

  tutorBridgeRef.current = {
    prefetchScratch: () => coach.prefetchSingleDrill('scratch-challenge'),
    setDrillCheckResult: coach.setDrillCheckResult,
    checkDrillAfterRun: (codeRan, result, drill) => {
      void coach.callTutorStream('check-code', {
        code: codeRan,
        execResult: result,
        activeDrill: drill,
      });
    },
    clearCoachUiOnRun: () => {
      coach.setErrorExplanation(null);
      coach.setDrillCheckResult(null);
      coach.setTutorError(null);
    },
  };

  useEffect(() => {
    if ((!coach.isTutorLoading && !coach.isQuirkLoading) || isRulesModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') coach.abortAllTutor();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [coach.isTutorLoading, coach.isQuirkLoading, isRulesModalOpen, coach.abortAllTutor]);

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

  useEffect(() => {
    if (warmedLessonsRef.current.has(activeLesson.id)) return;
    const timer = window.setTimeout(() => {
      warmedLessonsRef.current.add(activeLesson.id);
      runner.warmSnippetsOnServer([
        activeLesson.starterCode,
        ...activeLesson.miniTasks.map((t) => t.starterCode),
      ]);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [activeLesson, runner.warmSnippetsOnServer]);

  const clearTransientCoachState = useCallback(() => {
    coach.setErrorExplanation(null);
    coach.setDrillCheckResult(null);
    coach.setTutorError(null);
    verifier.setTaskVerification(null);
    verifier.clearLastFailedErrorCodes();
  }, [coach, verifier]);

  const handleSelectLesson = useCallback(
    (id: number) => {
      runner.clearExecution();
      coach.abortAllTutor();
      setActiveLessonId(id);
      clearTransientCoachState();
      coach.setQuirkError(null);
    },
    [clearTransientCoachState, coach, runner, setActiveLessonId]
  );

  const handleLoadTaskForLesson = useCallback(
    (task: MiniTask, targetLessonId: number = activeLesson.id) => {
      if (targetLessonId !== activeLesson.id) {
        coach.abortAllTutor();
        coach.setQuirkError(null);
        setActiveLessonId(targetLessonId);
      } else {
        coach.abortTutor();
      }
      runner.clearExecution();
      const restoredCode = codeByTaskIdRef.current[task.id] ?? task.starterCode;
      setCodeByLesson((prev) => ({ ...prev, [targetLessonId]: restoredCode }));
      setActiveTaskByLesson((prev) => ({
        ...prev,
        [targetLessonId]: { id: task.id, label: `Step ${task.stepNumber}: ${task.title}` },
      }));
      setActiveDrill(null, targetLessonId);
      clearTransientCoachState();
      layout.ensureSplitVisible();
      mobilePaneSetterRef.current('editor');
    },
    [
      activeLesson.id,
      clearTransientCoachState,
      coach,
      layout.ensureSplitVisible,
      runner,
      setActiveDrill,
      setActiveLessonId,
      setActiveTaskByLesson,
      setCodeByLesson,
    ]
  );

  const handleLoadMiniTask = useCallback(
    (task: MiniTask) => handleLoadTaskForLesson(task, activeLesson.id),
    [activeLesson.id, handleLoadTaskForLesson]
  );

  const handleLoadPracticeCode = useCallback(
    (code: string, title: string) => {
      coach.abortTutor();
      runner.clearExecution();
      const formatted = formatRustCode(code);
      setCodeByLesson((prev) => ({ ...prev, [activeLesson.id]: formatted }));
      setActiveTaskByLesson((prev) => ({
        ...prev,
        [activeLesson.id]: { id: null, label: title },
      }));
      setActiveDrill(null);
      clearTransientCoachState();
      layout.ensureSplitVisible();
      mobilePaneSetterRef.current('editor');
    },
    [
      activeLesson.id,
      clearTransientCoachState,
      coach,
      layout.ensureSplitVisible,
      runner,
      setActiveDrill,
      setActiveTaskByLesson,
      setCodeByLesson,
    ]
  );

  const handleClearTutorAndQuirkErrors = useCallback(() => {
    coach.setTutorError(null);
    coach.setQuirkError(null);
  }, [coach]);

  const handleClearQuirkError = useCallback(() => {
    coach.setQuirkError(null);
  }, [coach]);

  const nav = useWorkbenchNavigation({
    activeLesson,
    completedLessons,
    completedTaskIds,
    errorCountsByLesson,
    masteryStats,
    onSelectLesson: handleSelectLesson,
    onLoadTaskForLesson: handleLoadTaskForLesson,
    onLoadPracticeCode: handleLoadPracticeCode,
    onCallTutor: (mode, cfg) => {
      void coach.callTutor(mode, cfg);
    },
    onClearTutorAndQuirkErrors: handleClearTutorAndQuirkErrors,
    onClearQuirkError: handleClearQuirkError,
  });

  mobilePaneSetterRef.current = nav.setMobilePane;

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

  const nextTaskInLesson = useMemo<MiniTask | null>(() => {
    if (!activeTaskMeta.id) return null;
    const idx = activeLesson.miniTasks.findIndex((t) => t.id === activeTaskMeta.id);
    if (idx === -1 || idx + 1 >= activeLesson.miniTasks.length) return null;
    return activeLesson.miniTasks[idx + 1];
  }, [activeLesson, activeTaskMeta.id]);

  const nextLessonLabel = useMemo(() => {
    const { next, crossesTrackBoundary } = getAdjacentLessons(activeLesson.id);
    if (!next) return null;
    return crossesTrackBoundary
      ? `Track II (IEEE 754-2019) · Lesson ${next.id}: ${next.title}`
      : `Lesson ${next.id}: ${next.title}`;
  }, [activeLesson.id]);

  const mentorSnapshot = useMemo(
    () =>
      buildMentorLearnerSnapshot({
        lessons: DEFAULT_LESSONS,
        activeLesson,
        completedLessons,
        completedTaskIds,
        activeTaskSpec: verifier.activeTaskSpec,
        activeDrill,
        taskAttemptsById,
        syntaxHintUsedTaskIds,
        errorCountsByLesson,
        masteryStats,
        executeResult: runner.executeResult,
        isOutputStale,
        allQuirkHistory,
      }),
    [
      activeDrill,
      activeLesson,
      allQuirkHistory,
      completedLessons,
      completedTaskIds,
      errorCountsByLesson,
      isOutputStale,
      masteryStats,
      runner.executeResult,
      syntaxHintUsedTaskIds,
      taskAttemptsById,
      verifier.activeTaskSpec,
    ]
  );

  const mentorNudge = useMemo(() => computeMentorNudge(mentorSnapshot), [mentorSnapshot]);

  const mentor = useMasteryMentor({
    snapshot: mentorSnapshot,
    rules,
    latestCodeRef,
  });

  const exportProgressWithMentor = useCallback((): WorkbenchProgressBackup => {
    const base = exportProgress();
    return mentor.messages.length > 0 ? { ...base, mentorHistory: mentor.messages } : base;
  }, [exportProgress, mentor.messages]);

  const handlers = useWorkbenchHandlers({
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
    setMobilePane: nav.setMobilePane,
    setJumpRequest,
    setIsRulesModalOpen,
    setIsMentorOpen,
    setMasteryNavRequest: nav.setMasteryNavRequest,
    setEditorResetEpoch,
    setQuirkError: coach.setQuirkError,
    clearExecution: runner.clearExecution,
    clearTransientCoachState,
    resetTaskRunTracking: verifier.resetTaskRunTracking,
    resetAllRunTracking: verifier.resetAllRunTracking,
    warmSnippetsOnServer: runner.warmSnippetsOnServer,
    abortTutor: coach.abortTutor,
    abortAllTutor: coach.abortAllTutor,
    callTutorStream: coach.callTutorStream,
    sendMentorMessage: mentor.sendMessage,
    clearMentorHistory: mentor.clearHistory,
    replaceMentorHistory: mentor.replaceHistory,
    applyImportedProgress,
    resetAllStoredProgress,
    handleLoadMiniTask,
    onEnsureSplitVisible: layout.ensureSplitVisible,
  });

  const {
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
  } = useWorkbenchContextSlices({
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
  });

  return (
    <ShellStateContext.Provider value={shellState}>
      <LessonPaneContext.Provider value={lessonPaneState}>
        <MasteryPaneContext.Provider value={masteryPaneState}>
          <QuirkPaneContext.Provider value={quirkPaneState}>
            <EditorPaneContext.Provider value={editorPaneState}>
              <CoachOutputContext.Provider value={coachOutputState}>
                <MentorDrawerContext.Provider value={mentorDrawerState}>
                  <RulesModalContext.Provider value={rulesModalState}>
                    <TutorStreamContext.Provider value={tutorStream}>
                      <QuirkStreamContext.Provider value={quirkStream}>
                        <MentorStreamContext.Provider value={mentorStream}>
                          {children}
                        </MentorStreamContext.Provider>
                      </QuirkStreamContext.Provider>
                    </TutorStreamContext.Provider>
                  </RulesModalContext.Provider>
                </MentorDrawerContext.Provider>
              </CoachOutputContext.Provider>
            </EditorPaneContext.Provider>
          </QuirkPaneContext.Provider>
        </MasteryPaneContext.Provider>
      </LessonPaneContext.Provider>
    </ShellStateContext.Provider>
  );
}
