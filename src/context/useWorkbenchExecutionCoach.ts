import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import { parseRustcStderr } from '../utils/rustcParser';
import { buildDrillPassingKey, normalizeRustCacheKey } from '../utils/codeCacheKey';
import { useRustRunner } from '../hooks/useRustRunner';
import { useTutorCoach } from '../hooks/useTutorCoach';
import { usePostRunVerifier } from '../hooks/usePostRunVerifier';
import type { useWorkbenchProgress } from '../hooks/useWorkbenchProgress';
import type {
  ActiveDrillContext,
  RustExecuteResult,
  RustRuntimeInfo,
  TutorResponse,
} from '../types/workbench';

interface UseWorkbenchExecutionCoachParams {
  progress: ReturnType<typeof useWorkbenchProgress>;
  deferredCode: string;
  latestCodeRef: MutableRefObject<string>;
  rustRuntime: RustRuntimeInfo;
  setRustRuntime: Dispatch<SetStateAction<RustRuntimeInfo>>;
  isRulesModalOpen: boolean;
  onFocusMobileOutput: () => void;
}

/**
 * Cohesive domain hook owning the compile -> verify -> AI coach pipeline:
 * encapsulates `usePostRunVerifier`, `useRustRunner`, and `useTutorCoach` so
 * `WorkbenchProvider` no longer juggles circular execution/coach refs directly.
 */
export function useWorkbenchExecutionCoach({
  progress,
  deferredCode,
  latestCodeRef,
  rustRuntime,
  setRustRuntime,
  isRulesModalOpen,
  onFocusMobileOutput,
}: UseWorkbenchExecutionCoachParams) {
  const {
    activeLesson,
    activeTaskMeta,
    activeDrill,
    setDrillResponse,
    errorCountsByLesson,
    weakErrorCodes,
    rules,
    rulesFingerprint,
    recentDrillTitlesByLesson,
    syntaxHintUsedTaskIds,
    taskAttemptsById,
    learnerProgress,
    addQuirkQA,
    recordDrillTitle,
    recordDrillPass,
    recordPassingSnippet,
    markSyntaxHintUsed,
    incrementTaskAttempt,
    clearTaskAttemptMeta,
    recordDiagnosticsForAdaptiveDrills,
    decayResolvedErrorCounts,
    markTaskAndLessonPassed,
  } = progress;

  const warmedLessonsRef = useRef<Set<number>>(new Set());
  const coachDispatchRef = useRef<{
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

  const onPrefetchScratchDrill = useCallback(() => {
    coachDispatchRef.current.prefetchScratch();
  }, []);
  const onSetDrillCheckResult = useCallback((resp: TutorResponse | null) => {
    coachDispatchRef.current.setDrillCheckResult(resp);
  }, []);
  const onCheckDrillAfterRun = useCallback(
    (codeRan: string, result: RustExecuteResult, drill: ActiveDrillContext) => {
      coachDispatchRef.current.checkDrillAfterRun(codeRan, result, drill);
    },
    []
  );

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
    onPrefetchScratchDrill,
    onSetDrillCheckResult,
    onCheckDrillAfterRun,
  });

  const handleBeforeRustRun = useCallback(() => {
    onFocusMobileOutput();
    verifier.setTaskVerification(null);
    coachDispatchRef.current.clearCoachUiOnRun();
  }, [onFocusMobileOutput, verifier]);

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

  coachDispatchRef.current = {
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

  return useMemo(
    () => ({
      verifier,
      runner,
      coach,
      diagnostics,
      isOutputStale,
      clearTransientCoachState,
    }),
    [verifier, runner, coach, diagnostics, isOutputStale, clearTransientCoachState]
  );
}
