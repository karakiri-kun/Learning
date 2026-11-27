import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { BookOpen, Code2, Terminal } from 'lucide-react';
import { DEFAULT_LESSONS } from './data/curriculum';
import { getAdjacentLessons } from './data/lessonRegistry';
import { SKILL_FOCUS_META } from './data/masteryBank';
import { TopBar } from './components/TopBar';
import { LessonPane, type LeftPaneTab } from './components/LessonPane';
import { RustEditorPane } from './components/RustEditorPane';
import { CoachOutputPane } from './components/CoachOutputPane';
import { MasteryMentorDrawer } from './components/MasteryMentorDrawer';
import { detectForbiddenRustConcepts } from './utils/specGuard';
import { parseRustcStderr } from './utils/rustcParser';
import { formatRustCode } from './utils/rustFormatter';
import { verifyMiniTask } from './utils/taskVerifier';
import { runDeterministicDrillPreChecks } from './utils/drillVerifier';
import { normalizeRustCacheKey } from './utils/codeCacheKey';
import { reconcileDrillConfigForLessons } from './utils/masteryEngine';
import { computeNextBestAction, type NextBestAction } from './utils/learningCompass';
import {
  buildMentorLearnerSnapshot,
  computeMentorNudge,
  type MentorAction,
} from './utils/mentorEngine';
import { DEFAULT_RUST_RUNTIME, fetchRustRuntimeInfo } from './utils/rustExecuteClient';
import { useWorkbenchProgress } from './hooks/useWorkbenchProgress';
import { useRustRunner } from './hooks/useRustRunner';
import { useTutorCoach } from './hooks/useTutorCoach';
import { useMasteryMentor } from './hooks/useMasteryMentor';
import type { WorkbenchProgressBackup } from './utils/progressBackup';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  DrillConfig,
  MasteryNavigationRequest,
  MiniTask,
  RustExecuteResult,
  RustRuntimeInfo,
  TaskVerificationResult,
  TutorResponse,
} from './types/workbench';

const loadCurriculumRulesModal = () =>
  import('./components/CurriculumRulesModal').then((m) => ({
    default: m.CurriculumRulesModal,
  }));

const CurriculumRulesModal = lazy(loadCurriculumRulesModal);

export function App() {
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
    syntaxHintUsedTaskIds,
    taskAttemptsById,
    learnerProgress,
    progressSummary,
    addQuirkQA,
    clearQuirkHistory,
    recordDrillTitle,
    recordDrillPass,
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

  const [leftPaneTab, setLeftPaneTab] = useState<LeftPaneTab>('lesson');
  const [quirkPrefillRequest, setQuirkPrefillRequest] = useState<{
    text: string;
    seq: number;
  } | null>(null);
  const [masteryNavRequest, setMasteryNavRequest] = useState<MasteryNavigationRequest | null>(null);
  const [rustRuntime, setRustRuntime] = useState<RustRuntimeInfo>(DEFAULT_RUST_RUNTIME);
  const [bugExerciseRunsByKey, setBugExerciseRunsByKey] = useState<Record<string, number>>({});
  const [mobilePane, setMobilePane] = useState<'lesson' | 'editor' | 'output'>('lesson');
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );
  const [isRulesModalOpen, setIsRulesModalOpen] = useState<boolean>(false);
  const [isMentorOpen, setIsMentorOpen] = useState<boolean>(false);
  const [isDraggingSplit, setIsDraggingSplit] = useState<boolean>(false);
  const [taskVerification, setTaskVerification] = useState<TaskVerificationResult | null>(null);
  const [jumpRequest, setJumpRequest] = useState<{ line: number; seq: number } | null>(null);
  const [editorResetEpoch, setEditorResetEpoch] = useState<number>(0);
  const [drillConfig, setDrillConfig] = useState<DrillConfig>(() => ({
    lessonIds: [activeLesson.id],
    difficulty: 'standard',
    skillFocus: 'auto',
  }));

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

  // Keep single-lesson drillConfig aligned when learner switches active lesson, while preserving multi-lesson mixes
  useEffect(() => {
    setDrillConfig((prev) =>
      prev.lessonIds.length === 1 && prev.lessonIds[0] !== activeLesson.id
        ? reconcileDrillConfigForLessons(prev, [activeLesson.id])
        : prev
    );
  }, [activeLesson.id]);

  const warmedLessonsRef = useRef<Set<number>>(new Set());
  const lastFailedErrorCodesRef = useRef<Set<string>>(new Set());
  const taskAttemptsRef = useRef<Record<string, number>>(taskAttemptsById);
  taskAttemptsRef.current = taskAttemptsById;
  const syntaxHintUsedByTaskIdRef = useRef<Set<string>>(new Set(syntaxHintUsedTaskIds));
  syntaxHintUsedByTaskIdRef.current = new Set(syntaxHintUsedTaskIds);
  const latestCodeRef = useRef<string>(currentCode);
  latestCodeRef.current = currentCode;
  const codeByTaskIdRef = useRef<Record<string, string>>(codeByTaskId);
  codeByTaskIdRef.current = codeByTaskId;

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const handleChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const activeMiniTask = useMemo<MiniTask | null>(() => {
    if (!activeTaskMeta.id) return null;
    return activeLesson.miniTasks.find((t) => t.id === activeTaskMeta.id) ?? null;
  }, [activeLesson.miniTasks, activeTaskMeta.id]);

  const activeBugExerciseKey = useMemo<string | null>(() => {
    if (activeMiniTask?.level === 'Fix the Error') {
      return `task:${activeMiniTask.id}`;
    }
    if (!activeTaskMeta.id && activeDrill?.mode === 'fix-bug') {
      return `drill:${activeLesson.id}:${activeDrill.title}`;
    }
    return null;
  }, [activeDrill, activeLesson.id, activeMiniTask, activeTaskMeta.id]);

  const preFlightSuppression = useMemo<'none' | 'quick-fixes' | 'all'>(() => {
    if (!activeBugExerciseKey) return 'none';
    return (bugExerciseRunsByKey[activeBugExerciseKey] ?? 0) === 0 ? 'all' : 'quick-fixes';
  }, [activeBugExerciseKey, bugExerciseRunsByKey]);

  const activeTaskSpec = useMemo<ActiveTaskSpecContext | null>(() => {
    if (!activeTaskMeta.id) return null;
    const task = activeLesson.miniTasks.find((t) => t.id === activeTaskMeta.id);
    if (!task) return null;
    return {
      id: task.id,
      stepNumber: task.stepNumber,
      title: task.title,
      goal: task.goal,
      expectedCue: task.expectedCue,
      checks:
        taskVerification && taskVerification.taskId === task.id
          ? taskVerification.checks
          : undefined,
    };
  }, [activeLesson.miniTasks, activeTaskMeta.id, taskVerification]);

  // Defer live specGuard analysis so typing in CodeMirror 6 stays buttery at 60fps
  const deferredCode = useDeferredValue(currentCode);
  const specWarnings = useMemo(() => detectForbiddenRustConcepts(deferredCode), [deferredCode]);

  // Ref bridges so applyPostRunVerification can trigger drill prefetch & automatic AI Drill spec checks
  const prefetchSingleDrillRef = useRef<(mode: 'scratch-challenge' | 'fix-bug') => void>(() => {});
  const clearCoachUiOnRunRef = useRef<() => void>(() => {});
  const clearMentorHistoryRef = useRef<() => void>(() => {});
  const setDrillCheckResultRef = useRef<(resp: TutorResponse | null) => void>(() => {});
  const checkDrillAfterRunRef = useRef<
    (codeRan: string, result: RustExecuteResult, drill: ActiveDrillContext) => void
  >(() => {});

  const applyPostRunVerification = useCallback(
    (codeRan: string, result: RustExecuteResult, meta?: { external?: boolean }) => {
      // Keep runtime badge honest if an execution response reports edition/backend
      if (result.edition || result.backend) {
        setRustRuntime((prev) => {
          const nextEdition = result.edition ?? prev.rustEdition;
          const nextBackend = result.backend ?? prev.executionBackend;
          if (prev.rustEdition === nextEdition && prev.executionBackend === nextBackend) {
            return prev;
          }
          return { rustEdition: nextEdition, executionBackend: nextBackend };
        });
      }

      // Track learner attempts on tasks & bug exercises (ignore external AI-stream execs)
      let currentTaskAttemptCount = activeTaskMeta.id
        ? taskAttemptsRef.current[activeTaskMeta.id] ?? 0
        : 0;
      if (!meta?.external) {
        if (activeTaskMeta.id) {
          currentTaskAttemptCount += 1;
          const tid = activeTaskMeta.id;
          taskAttemptsRef.current = {
            ...taskAttemptsRef.current,
            [tid]: currentTaskAttemptCount,
          };
          incrementTaskAttempt(tid);
        }
        if (activeBugExerciseKey) {
          const bugKey = activeBugExerciseKey;
          setBugExerciseRunsByKey((prev) => ({
            ...prev,
            [bugKey]: (prev[bugKey] ?? 0) + 1,
          }));
        }
      }

      // Never pollute the learner's weakness profile when running unmodified intentional starter bugs
      const normalizedRan = normalizeRustCacheKey(codeRan);
      const isIntentionalStarterBug =
        (activeMiniTask?.level === 'Fix the Error' &&
          normalizedRan === normalizeRustCacheKey(activeMiniTask.starterCode)) ||
        (!activeTaskMeta.id &&
          activeDrill?.mode === 'fix-bug' &&
          Boolean(activeDrill.starterCode) &&
          normalizedRan === normalizeRustCacheKey(activeDrill.starterCode!));

      const currentErrorCodes = new Set<string>(
        !result.success && result.stderr
          ? parseRustcStderr(result.stderr)
              .filter((d) => d.severity === 'error' && Boolean(d.code))
              .map((d) => d.code as string)
          : []
      );

      // Selectively decay only error codes that actually disappeared compared to the previous failed run
      if (!result.error && lastFailedErrorCodesRef.current.size > 0) {
        const resolvedCodes = [...lastFailedErrorCodesRef.current].filter(
          (code) => !currentErrorCodes.has(code)
        );
        if (resolvedCodes.length > 0) {
          decayResolvedErrorCounts(resolvedCodes);
        }
      }

      if (!result.success && result.stderr) {
        if (!isIntentionalStarterBug) {
          recordDiagnosticsForAdaptiveDrills(result.stderr);
          lastFailedErrorCodesRef.current = currentErrorCodes;
        } else {
          lastFailedErrorCodesRef.current = new Set();
        }
      } else if (result.success && !result.error) {
        lastFailedErrorCodesRef.current = new Set();
      }

      if (!activeTaskMeta.id) {
        setTaskVerification(null);

        // Automatic spec verification for BOTH Write-from-Scratch and Fix-the-Type-Error AI Drills
        if (!meta?.external && activeDrill && !result.error && result.success) {
          const preChecks = runDeterministicDrillPreChecks({
            activeDrill,
            code: codeRan,
            result,
          });
          if (preChecks.isUnmodifiedStarter) {
            setDrillCheckResultRef.current({
              mode: 'check-code',
              title:
                activeDrill.mode === 'scratch-challenge'
                  ? 'Starter Template Still Unmodified'
                  : 'Starter Bug Not Edited Yet',
              explanation:
                activeDrill.mode === 'scratch-challenge'
                  ? 'Your editor still contains the starter // TODO template. Fill in the variables and println! statements listed in the drill requirements, then click Run with rustc to verify your solution.'
                  : 'The code still matches the original buggy starter. Edit the bug inside fn main() and run again to verify your fix against the drill spec.',
              specCitations: activeLesson.sections,
              checks: preChecks.checks,
              hints:
                activeDrill.requirements && activeDrill.requirements.length > 0
                  ? activeDrill.requirements.slice(0, 3)
                  : ['Review the drill prompt in AI Drill Lab and implement each requirement.'],
              verdict: 'needs-work',
            });
          } else {
            checkDrillAfterRunRef.current(codeRan, result, activeDrill);
          }
        }
        return;
      }

      const verification = verifyMiniTask(activeTaskMeta.id, codeRan, result);
      setTaskVerification(verification);

      if (verification?.status === 'pass') {
        prefetchSingleDrillRef.current('scratch-challenge');
        const usedSyntaxHint = syntaxHintUsedByTaskIdRef.current.has(verification.taskId);
        markTaskAndLessonPassed(verification.taskId, {
          independence: usedSyntaxHint ? 'hint-assisted' : 'independent',
          attempts: Math.max(1, currentTaskAttemptCount),
          hintsUsed: usedSyntaxHint ? 1 : 0,
        });
      }
    },
    [
      activeBugExerciseKey,
      activeDrill,
      activeLesson,
      activeMiniTask,
      activeTaskMeta.id,
      decayResolvedErrorCounts,
      incrementTaskAttempt,
      markTaskAndLessonPassed,
      recordDiagnosticsForAdaptiveDrills,
    ]
  );

  const handleBeforeRustRun = useCallback(() => {
    setMobilePane('output');
    setTaskVerification(null);
    clearCoachUiOnRunRef.current();
  }, []);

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
    onDrillPassed: recordDrillPass,
    onExecStreamEvent: applyExternalExecResult,
  });

  prefetchSingleDrillRef.current = prefetchSingleDrill;
  setDrillCheckResultRef.current = setDrillCheckResult;
  checkDrillAfterRunRef.current = (codeRan, result, drill) => {
    void callTutorStream('check-code', {
      code: codeRan,
      execResult: result,
      activeDrill: drill,
    });
  };
  clearCoachUiOnRunRef.current = () => {
    setErrorExplanation(null);
    setDrillCheckResult(null);
    setTutorError(null);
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

  const handlePrefetchRulesModal = useCallback(() => {
    void loadCurriculumRulesModal();
  }, []);

  const clearTransientCoachState = useCallback(() => {
    setErrorExplanation(null);
    setDrillCheckResult(null);
    setTutorError(null);
    setTaskVerification(null);
    lastFailedErrorCodesRef.current = new Set();
  }, [setDrillCheckResult, setErrorExplanation, setTutorError]);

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
      clearTaskAttemptMeta(matchedTask.id);
      syntaxHintUsedByTaskIdRef.current.delete(matchedTask.id);
      setBugExerciseRunsByKey((prev) => {
        const key = `task:${matchedTask.id}`;
        if (!(key in prev)) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    clearTransientCoachState();
  }, [
    activeDrill,
    activeLesson,
    activeTaskMeta.id,
    clearExecution,
    clearTaskAttemptMeta,
    clearTransientCoachState,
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

  const handleLoadMiniTask = useCallback(
    (task: MiniTask) => {
      clearExecution();
      const restoredCode = codeByTaskIdRef.current[task.id] ?? task.starterCode;
      setCodeByLesson((prev) => ({
        ...prev,
        [activeLesson.id]: restoredCode,
      }));
      setActiveTaskByLesson((prev) => ({
        ...prev,
        [activeLesson.id]: { id: task.id, label: `Step ${task.stepNumber}: ${task.title}` },
      }));
      setActiveDrill(null);
      clearTransientCoachState();
      setMobilePane('editor');
    },
    [
      activeLesson.id,
      clearExecution,
      clearTransientCoachState,
      setActiveDrill,
      setActiveTaskByLesson,
      setCodeByLesson,
    ]
  );

  const handleLoadLessonStarter = useCallback(() => {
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
    activeLesson,
    clearExecution,
    clearTransientCoachState,
    setActiveDrill,
    setActiveTaskByLesson,
    setCodeByLesson,
  ]);

  const handleLoadDrillCode = useCallback(
    (code: string, title: string, drillContext?: ActiveDrillContext) => {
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
      activeLesson.id,
      clearExecution,
      clearTransientCoachState,
      setActiveDrill,
      setActiveTaskByLesson,
      setCodeByLesson,
    ]
  );

  const handleLoadPracticeCode = useCallback(
    (code: string, title: string) => {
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
      setMobilePane('editor');
    },
    [
      activeLesson.id,
      clearExecution,
      clearTransientCoachState,
      setActiveDrill,
      setActiveTaskByLesson,
      setCodeByLesson,
    ]
  );

  const handleRunDrill = useCallback(
    (
      mode: 'scratch-challenge' | 'fix-bug' | 'check-code',
      configOverride?: DrillConfig
    ) => {
      const targetConfig = configOverride ?? drillConfig;
      if (configOverride) {
        setDrillConfig(configOverride);
      }
      if (mode === 'check-code') {
        setMobilePane('output');
      }
      void callTutor(mode, targetConfig);
    },
    [callTutor, drillConfig]
  );

  const handleJumpToLine = useCallback((line: number) => {
    setMobilePane('editor');
    setJumpRequest({ line, seq: Date.now() });
  }, []);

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

  const handleImportProgress = useCallback(
    (backup: WorkbenchProgressBackup) => {
      clearExecution();
      abortAllTutor();
      applyImportedProgress(backup);
      clearTransientCoachState();
      setQuirkError(null);
      taskAttemptsRef.current = {};
      setBugExerciseRunsByKey({});
      syntaxHintUsedByTaskIdRef.current.clear();
      setMasteryNavRequest(null);
      setEditorResetEpoch((n) => n + 1);
    },
    [
      abortAllTutor,
      applyImportedProgress,
      clearExecution,
      clearTransientCoachState,
      setQuirkError,
    ]
  );

  const handleResetAllProgress = useCallback(() => {
    clearExecution();
    abortAllTutor();
    resetAllStoredProgress();
    clearTransientCoachState();
    setQuirkError(null);
    taskAttemptsRef.current = {};
    setBugExerciseRunsByKey({});
    syntaxHintUsedByTaskIdRef.current.clear();
    setMasteryNavRequest(null);
    setEditorResetEpoch((n) => n + 1);
    clearMentorHistoryRef.current();
  }, [
    abortAllTutor,
    clearExecution,
    clearTransientCoachState,
    resetAllStoredProgress,
    setQuirkError,
  ]);

  const handleSyntaxHintRevealed = useCallback(
    (taskId: string) => {
      syntaxHintUsedByTaskIdRef.current.add(taskId);
      markSyntaxHintUsed(taskId);
    },
    [markSyntaxHintUsed]
  );

  const handleVerifyLessonMastery = useCallback(() => {
    setLeftPaneTab('mastery');
    setMobilePane('lesson');
    setTutorError(null);
    setQuirkError(null);
    setMasteryNavRequest({
      seq: Date.now(),
      subTab: 'predict',
      lessonIds: [activeLesson.id],
      missedOnly: false,
    });
  }, [activeLesson.id, setQuirkError, setTutorError]);

  const nextBestAction = useMemo(
    () =>
      computeNextBestAction({
        lessons: DEFAULT_LESSONS,
        activeLessonId: activeLesson.id,
        completedLessons,
        completedTaskIds,
        errorCountsByLesson,
        masteryStats,
      }),
    [
      activeLesson.id,
      completedLessons,
      completedTaskIds,
      errorCountsByLesson,
      masteryStats,
    ]
  );

  const handleExecuteNextBestAction = useCallback(
    (action: NextBestAction) => {
      if (action.kind === 'review-missed') {
        setLeftPaneTab('mastery');
        setMobilePane('lesson');
        setMasteryNavRequest({
          seq: Date.now(),
          subTab: 'predict',
          missedOnly: true,
        });
        return;
      }

      if (action.kind === 'reinforce-skill') {
        const targetLessons = action.skillFocus
          ? [...SKILL_FOCUS_META[action.skillFocus].lessons]
          : [action.lessonId];
        setDrillConfig((prev) => ({
          ...prev,
          lessonIds: targetLessons,
          skillFocus: action.skillFocus ?? 'auto',
        }));
        setLeftPaneTab('mastery');
        setMobilePane('lesson');
        setMasteryNavRequest({
          seq: Date.now(),
          subTab: 'drills',
          lessonIds: targetLessons,
          skillFocus: action.skillFocus,
        });
        return;
      }

      if (action.kind === 'verify-lesson-mastery') {
        setLeftPaneTab('mastery');
        setMobilePane('lesson');
        setMasteryNavRequest({
          seq: Date.now(),
          subTab: 'predict',
          lessonIds: [action.lessonId],
          missedOnly: false,
        });
        return;
      }

      if (action.kind === 'continue-task') {
        const targetLesson =
          DEFAULT_LESSONS.find((l) => l.id === action.lessonId) ?? activeLesson;
        if (targetLesson.id !== activeLesson.id) {
          handleSelectLesson(targetLesson.id);
        }
        const targetTask = action.taskId
          ? targetLesson.miniTasks.find((t) => t.id === action.taskId)
          : targetLesson.miniTasks[0];
        if (targetTask && targetLesson.id === activeLesson.id) {
          handleLoadMiniTask(targetTask);
        } else {
          setLeftPaneTab('lesson');
          setMobilePane('lesson');
        }
        return;
      }

      if (action.kind === 'next-lesson') {
        handleSelectLesson(action.lessonId);
        setLeftPaneTab('lesson');
        setMobilePane('lesson');
        return;
      }

      if (action.kind === 'timed-sprint') {
        setLeftPaneTab('mastery');
        setMobilePane('lesson');
        setMasteryNavRequest({
          seq: Date.now(),
          subTab: 'sprint',
        });
      }
    },
    [activeLesson, handleLoadMiniTask, handleSelectLesson]
  );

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
      }),
    [
      activeDrill,
      activeLesson,
      activeTaskSpec,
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
    retryLastPrompt: retryMentorLastPrompt,
  } = useMasteryMentor({
    snapshot: mentorSnapshot,
    rules,
    latestCodeRef,
  });

  clearMentorHistoryRef.current = clearMentorHistory;

  const handleToggleMentor = useCallback(() => setIsMentorOpen((open) => !open), []);
  const handleCloseMentor = useCallback(() => setIsMentorOpen(false), []);

  const handleExecuteMentorAction = useCallback(
    (action: MentorAction) => {
      if (action.kind === 'load-task' && action.taskId) {
        const targetLesson =
          DEFAULT_LESSONS.find((l) => l.miniTasks.some((t) => t.id === action.taskId)) ??
          activeLesson;
        const targetTask = targetLesson.miniTasks.find((t) => t.id === action.taskId);
        if (!targetTask) return;
        if (targetLesson.id !== activeLesson.id) {
          setActiveLessonId(targetLesson.id);
        }
        clearExecution();
        const restoredCode = codeByTaskIdRef.current[targetTask.id] ?? targetTask.starterCode;
        setCodeByLesson((prev) => ({
          ...prev,
          [targetLesson.id]: restoredCode,
        }));
        setActiveTaskByLesson((prev) => ({
          ...prev,
          [targetLesson.id]: {
            id: targetTask.id,
            label: `Step ${targetTask.stepNumber}: ${targetTask.title}`,
          },
        }));
        setActiveDrill(null);
        clearTransientCoachState();
        setLeftPaneTab('lesson');
        setMobilePane('editor');
        return;
      }

      if (action.kind === 'open-lesson' && action.lessonId) {
        handleSelectLesson(action.lessonId);
        setLeftPaneTab('lesson');
        setMobilePane('lesson');
        return;
      }

      if (action.kind === 'open-predict') {
        setLeftPaneTab('mastery');
        setMobilePane('lesson');
        setMasteryNavRequest({
          seq: Date.now(),
          subTab: 'predict',
          lessonIds: action.lessonId ? [action.lessonId] : undefined,
          skillFocus: action.skillFocus,
          missedOnly: Boolean(action.missedOnly),
        });
        return;
      }

      if (action.kind === 'generate-drill') {
        const nextLessonIds =
          action.lessonIds && action.lessonIds.length > 0
            ? action.lessonIds
            : action.skillFocus && action.skillFocus !== 'auto'
              ? [...SKILL_FOCUS_META[action.skillFocus].lessons]
              : [activeLesson.id];
        const nextConfig: DrillConfig = {
          lessonIds: nextLessonIds,
          skillFocus: action.skillFocus ?? 'auto',
          difficulty: action.difficulty ?? 'edge-case',
        };
        setLeftPaneTab('mastery');
        setMobilePane('lesson');
        setMasteryNavRequest({
          seq: Date.now(),
          subTab: 'drills',
          lessonIds: nextLessonIds,
          skillFocus: nextConfig.skillFocus,
        });
        handleRunDrill(action.drillMode ?? 'scratch-challenge', nextConfig);
        return;
      }

      if (action.kind === 'start-sprint') {
        setLeftPaneTab('mastery');
        setMobilePane('lesson');
        setMasteryNavRequest({
          seq: Date.now(),
          subTab: 'sprint',
        });
        return;
      }

      if (action.kind === 'load-code' && action.code) {
        handleLoadPracticeCode(action.code, action.codeTitle ?? 'Mentor Experiment');
      }
    },
    [
      activeLesson,
      clearExecution,
      clearTransientCoachState,
      handleLoadPracticeCode,
      handleRunDrill,
      handleSelectLesson,
      setActiveDrill,
      setActiveLessonId,
      setActiveTaskByLesson,
      setCodeByLesson,
    ]
  );

  const handleNextLesson = useCallback(() => {
    const { next } = getAdjacentLessons(activeLesson.id);
    if (next) {
      handleSelectLesson(next.id);
    }
  }, [activeLesson.id, handleSelectLesson]);

  const handleAskCoachFromEditor = useCallback(() => {
    setMobilePane('output');
    void callTutorStream('explain-error');
  }, [callTutorStream]);

  const handleLeftPaneTabChange = useCallback(
    (tab: LeftPaneTab) => {
      setLeftPaneTab(tab);
      setTutorError(null);
      setQuirkError(null);
    },
    [setQuirkError, setTutorError]
  );

  const handleOpenQuirkChat = useCallback(
    (prefillQuestion: string) => {
      setLeftPaneTab('quirk');
      setMobilePane('lesson');
      setQuirkError(null);
      setQuirkPrefillRequest({ text: prefillQuestion, seq: Date.now() });
    },
    [setQuirkError]
  );

  const handleLoadNextTask = useCallback(() => {
    if (nextTaskInLesson) handleLoadMiniTask(nextTaskInLesson);
  }, [handleLoadMiniTask, nextTaskInLesson]);

  const handleExplainError = useCallback(() => {
    void callTutorStream('explain-error');
  }, [callTutorStream]);

  const handleCheckDrillCode = useCallback(() => {
    setMobilePane('output');
    void callTutorStream('check-code');
  }, [callTutorStream]);

  useEffect(() => {
    if (!isDraggingSplit) return;
    const handlePointerMove = (e: PointerEvent) => {
      const workspace = document.getElementById('right-ide-stack');
      if (!workspace) return;
      const rect = workspace.getBoundingClientRect();
      if (rect.height <= 0) return;
      const rawPct = ((e.clientY - rect.top) / rect.height) * 100;
      setEditorSplitPct(Math.min(76, Math.max(28, rawPct)));
    };
    const handlePointerUp = () => setIsDraggingSplit(false);

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDraggingSplit, setEditorSplitPct]);

  const nextLessonLabel = useMemo(() => {
    const { next } = getAdjacentLessons(activeLesson.id);
    return next ? `Lesson ${next.id}: ${next.title}` : null;
  }, [activeLesson.id]);

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-[#111214] text-[#ECEEF2]">
      <TopBar
        totalLessons={DEFAULT_LESSONS.length}
        completedCount={completedLessons.length}
        isMentorOpen={isMentorOpen}
        onToggleMentor={handleToggleMentor}
        onOpenRulesModal={handleOpenRulesModal}
        onPrefetchRulesModal={handlePrefetchRulesModal}
      />

      {/* Mobile / Narrow Pane Switcher (visible below md / 768px) */}
      <div
        role="tablist"
        aria-label="Workbench panes"
        className="md:hidden flex items-center bg-[#15171B] border-b border-[#2A2D34] px-2 py-1.5 gap-1 shrink-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'lesson'}
          onClick={() => setMobilePane('lesson')}
          className={`flex-1 py-2 text-xs font-medium rounded-[4px] flex items-center justify-center gap-1.5 ${
            mobilePane === 'lesson' ? 'bg-[#262932] text-white' : 'text-[#9CA3AF]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Lesson</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'editor'}
          onClick={() => setMobilePane('editor')}
          className={`flex-1 py-2 text-xs font-medium rounded-[4px] flex items-center justify-center gap-1.5 ${
            mobilePane === 'editor' ? 'bg-[#262932] text-white' : 'text-[#9CA3AF]'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Editor</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'output'}
          onClick={() => setMobilePane('output')}
          className={`flex-1 py-2 text-xs font-medium rounded-[4px] flex items-center justify-center gap-1.5 ${
            mobilePane === 'output' ? 'bg-[#262932] text-white' : 'text-[#9CA3AF]'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Output &amp; Coach</span>
        </button>
      </div>

      {/* Main IDE Workbench: 2-column default, 3-column docked when AI Mentor is open on lg+ */}
      <main
        className={`flex-1 min-h-0 min-w-0 grid grid-cols-1 overflow-hidden ${
          isMentorOpen
            ? 'md:grid-cols-[minmax(320px,38%)_minmax(0,1fr)] lg:grid-cols-[minmax(320px,30%)_minmax(0,1fr)_minmax(340px,380px)]'
            : 'md:grid-cols-[minmax(320px,38%)_minmax(0,1fr)] xl:grid-cols-[minmax(380px,34%)_minmax(0,1fr)]'
        }`}
      >
        {/* Left Pane: Guided Lesson, Glossary & Spec Reference */}
        <div
          className={`${
            isDesktop || mobilePane === 'lesson' ? 'block' : 'hidden'
          } h-full min-h-0 min-w-0 overflow-hidden`}
        >
          <LessonPane
            paneTab={leftPaneTab}
            onPaneTabChange={handleLeftPaneTabChange}
            lesson={activeLesson}
            lessons={DEFAULT_LESSONS}
            completedLessons={completedLessons}
            totalLessons={DEFAULT_LESSONS.length}
            nextLessonLabel={nextLessonLabel}
            customNote={rules.lessonNotes[activeLesson.id] ?? ''}
            isLessonCompleted={completedLessons.includes(activeLesson.id)}
            completedTaskIds={completedTaskIds}
            activeTaskId={activeTaskMeta.id}
            codeByLesson={codeByLesson}
            errorCountsByLesson={errorCountsByLesson}
            lessonErrorCounts={activeLessonErrorCounts}
            onSelectLesson={handleSelectLesson}
            onPrefetchLesson={handlePrefetchLesson}
            onClearErrorCounts={clearErrorCounts}
            onToggleLessonComplete={toggleLessonComplete}
            onToggleTaskComplete={toggleTaskComplete}
            onLoadMiniTask={handleLoadMiniTask}
            onLoadLessonStarter={handleLoadLessonStarter}
            onPrefetchCode={handlePrefetchCode}
            onNextLesson={handleNextLesson}
            onVerifyLessonMastery={handleVerifyLessonMastery}
            nextBestAction={nextBestAction}
            onExecuteNextBestAction={handleExecuteNextBestAction}
            taskAttemptsById={taskAttemptsById}
            syntaxHintUsedTaskIds={syntaxHintUsedTaskIds}
            onSyntaxHintRevealed={handleSyntaxHintRevealed}
            masteryNavRequest={masteryNavRequest}
            masteryStats={masteryStats}
            onUpdateMasteryStats={setMasteryStats}
            drillConfig={drillConfig}
            isTutorLoading={isTutorLoading}
            tutorLoadingMode={tutorLoadingMode}
            streamingText={streamingText}
            tutorStatusText={tutorStatusText}
            tutorError={tutorError}
            drillResponse={drillResponse}
            drillCheckResult={drillCheckResult}
            activeDrill={activeDrill}
            activeTaskSpec={activeTaskSpec}
            onDrillConfigChange={setDrillConfig}
            onRunDrill={handleRunDrill}
            onPrefetchSingleDrill={prefetchSingleDrill}
            onCancelTutor={abortTutor}
            onLoadDrillCode={handleLoadDrillCode}
            onSelectActiveDrillPreview={handleSelectActiveDrillPreview}
            onLoadPracticeCode={handleLoadPracticeCode}
            onGeneratePredictQuiz={generatePredictQuiz}
            isQuirkLoading={isQuirkLoading}
            quirkStreamingText={quirkStreamingText}
            quirkStatusText={quirkStatusText}
            pendingQuirkQuestion={pendingQuirkQuestion}
            quirkError={quirkError}
            quirkHistory={quirkHistory}
            allQuirkHistory={allQuirkHistory}
            quirkPrefillRequest={quirkPrefillRequest}
            onAskQuirk={askQuirk}
            onClearQuirkHistory={clearQuirkHistory}
            onCancelQuirk={abortQuirk}
          />
        </div>

        {/* Right Workspace Stack: Single RustEditorPane (Top) + Single CoachOutputPane (Bottom) */}
        <div
          id="right-ide-stack"
          className={`${
            isDesktop || mobilePane !== 'lesson' ? 'flex' : 'hidden'
          } flex-col h-full min-h-0 min-w-0 overflow-hidden`}
        >
          <div
            className={
              isDesktop
                ? 'min-h-0 min-w-0 overflow-hidden'
                : mobilePane === 'editor'
                  ? 'flex-1 min-h-0 min-w-0 overflow-hidden'
                  : 'hidden'
            }
            style={
              isDesktop
                ? { flexBasis: `${editorSplitPct}%`, flexGrow: 0, flexShrink: 0 }
                : undefined
            }
          >
            <RustEditorPane
              sessionKey={`${activeLesson.id}:${activeTaskMeta.id ?? activeTaskMeta.label}`}
              code={currentCode}
              activeContextLabel={activeTaskMeta.label}
              isRunning={isRunningRust}
              diagnostics={diagnostics}
              specWarnings={specWarnings}
              jumpRequest={jumpRequest}
              resetEpoch={editorResetEpoch}
              rustRuntime={rustRuntime}
              preFlightSuppression={preFlightSuppression}
              onChange={handleCodeChange}
              onRun={runRust}
              onFormat={handleFormatEditor}
              onReset={handleResetEditor}
              onAskCoach={handleAskCoachFromEditor}
            />
          </div>

          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize editor and compiler output panes"
            tabIndex={0}
            onPointerDown={() => setIsDraggingSplit(true)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setEditorSplitPct((p) => Math.max(28, p - 4));
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setEditorSplitPct((p) => Math.min(76, p + 4));
              }
            }}
            className={`hidden md:block h-1.5 shrink-0 cursor-row-resize border-y border-[#2A2D34] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              isDraggingSplit ? 'bg-[#E05A2B]/40' : 'bg-[#15171B] hover:bg-[#2A2E38]'
            }`}
          />

          <div
            className={
              isDesktop
                ? 'flex-1 min-h-0 min-w-0 overflow-hidden'
                : mobilePane === 'output'
                  ? 'flex-1 min-h-0 min-w-0 overflow-hidden'
                  : 'hidden'
            }
          >
            <CoachOutputPane
              lesson={activeLesson}
              rustRuntime={rustRuntime}
              isRunningRust={isRunningRust}
              runSeq={runSeq}
              executeResult={executeResult}
              isOutputStale={isOutputStale}
              diagnostics={diagnostics}
              taskVerification={taskVerification}
              hasNextTaskInLesson={Boolean(nextTaskInLesson)}
              onLoadNextTask={handleLoadNextTask}
              onVerifyLessonMastery={handleVerifyLessonMastery}
              isTutorLoading={isTutorLoading}
              tutorLoadingMode={tutorLoadingMode}
              streamingText={streamingText}
              tutorStatusText={tutorStatusText}
              tutorError={tutorError}
              errorExplanation={errorExplanation}
              drillCheckResult={drillCheckResult}
              activeDrill={activeDrill}
              onExplainError={handleExplainError}
              onCheckDrillCode={handleCheckDrillCode}
              onOpenQuirkChat={handleOpenQuirkChat}
              onCancelTutor={abortTutor}
              onJumpToLine={handleJumpToLine}
            />
          </div>
        </div>

        <MasteryMentorDrawer
          isOpen={isMentorOpen}
          onClose={handleCloseMentor}
          snapshot={mentorSnapshot}
          nudge={mentorNudge}
          messages={mentorMessages}
          isLoading={isMentorLoading}
          streamingText={mentorStreamingText}
          statusText={mentorStatusText}
          error={mentorError}
          lastFailedPrompt={mentorLastFailedPrompt}
          onSendMessage={sendMentorMessage}
          onCancel={cancelMentor}
          onClearHistory={clearMentorHistory}
          onRetry={retryMentorLastPrompt}
          onExecuteAction={handleExecuteMentorAction}
        />
      </main>

      {isRulesModalOpen && (
        <Suspense fallback={null}>
          <CurriculumRulesModal
            isOpen={isRulesModalOpen}
            rules={rules}
            progressSummary={progressSummary}
            onExportProgress={exportProgress}
            onImportProgress={handleImportProgress}
            onResetAllProgress={handleResetAllProgress}
            onSave={setRules}
            onClose={handleCloseRulesModal}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
