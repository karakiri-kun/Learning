import { useCallback, useMemo, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { parseRustcStderr } from '../utils/rustcParser';
import { runDeterministicDrillPreChecks } from '../utils/drillVerifier';
import { normalizeRustCacheKey } from '../utils/codeCacheKey';
import { playTactileCue } from '../utils/audioChime';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  LessonSpec,
  MiniTask,
  RustExecuteResult,
  RustRuntimeInfo,
  TaskIndependenceLevel,
  TaskVerificationResult,
  TutorResponse,
} from '../types/workbench';

interface UsePostRunVerifierParams {
  activeLesson: LessonSpec;
  activeTaskId: string | null;
  activeDrill: ActiveDrillContext | null;
  taskAttemptsById: Record<string, number>;
  syntaxHintUsedTaskIds: string[];
  setRustRuntime: Dispatch<SetStateAction<RustRuntimeInfo>>;
  incrementTaskAttempt: (taskId: string) => void;
  markSyntaxHintUsed: (taskId: string) => void;
  clearTaskAttemptMeta: (taskId: string) => void;
  recordDiagnosticsForAdaptiveDrills: (stderr: string) => void;
  decayResolvedErrorCounts: (resolvedCodes: string[]) => void;
  markTaskAndLessonPassed: (
    taskId: string,
    evidence: {
      independence: TaskIndependenceLevel;
      attempts: number;
      hintsUsed: number;
    },
    passingCode?: string
  ) => void;
  onPrefetchScratchDrill: () => void;
  onSetDrillCheckResult: (resp: TutorResponse | null) => void;
  onCheckDrillAfterRun: (
    codeRan: string,
    result: RustExecuteResult,
    drill: ActiveDrillContext
  ) => void;
}

export function usePostRunVerifier({
  activeLesson,
  activeTaskId,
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
}: UsePostRunVerifierParams) {
  const [bugExerciseRunsByKey, setBugExerciseRunsByKey] = useState<Record<string, number>>({});
  const [taskVerification, setTaskVerification] = useState<TaskVerificationResult | null>(null);

  const lastFailedErrorCodesRef = useRef<Set<string>>(new Set());
  const taskAttemptsRef = useRef<Record<string, number>>(taskAttemptsById);
  taskAttemptsRef.current = taskAttemptsById;
  const syntaxHintUsedByTaskIdRef = useRef<Set<string>>(new Set(syntaxHintUsedTaskIds));
  syntaxHintUsedByTaskIdRef.current = new Set(syntaxHintUsedTaskIds);

  const callbacksRef = useRef({
    onPrefetchScratchDrill,
    onSetDrillCheckResult,
    onCheckDrillAfterRun,
  });
  callbacksRef.current = {
    onPrefetchScratchDrill,
    onSetDrillCheckResult,
    onCheckDrillAfterRun,
  };

  const activeMiniTask = useMemo<MiniTask | null>(() => {
    if (!activeTaskId) return null;
    return activeLesson.miniTasks.find((t) => t.id === activeTaskId) ?? null;
  }, [activeLesson.miniTasks, activeTaskId]);

  const activeBugExerciseKey = useMemo<string | null>(() => {
    if (activeMiniTask?.level === 'Fix the Error') {
      return `task:${activeMiniTask.id}`;
    }
    if (!activeTaskId && activeDrill?.mode === 'fix-bug') {
      return `drill:${activeLesson.id}:${activeDrill.title}`;
    }
    return null;
  }, [activeDrill, activeLesson.id, activeMiniTask, activeTaskId]);

  const preFlightSuppression = useMemo<'none' | 'quick-fixes' | 'all'>(() => {
    if (!activeBugExerciseKey) return 'none';
    return (bugExerciseRunsByKey[activeBugExerciseKey] ?? 0) === 0 ? 'all' : 'quick-fixes';
  }, [activeBugExerciseKey, bugExerciseRunsByKey]);

  const activeTaskSpec = useMemo<ActiveTaskSpecContext | null>(() => {
    if (!activeTaskId) return null;
    const task = activeLesson.miniTasks.find((t) => t.id === activeTaskId);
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
  }, [activeLesson.miniTasks, activeTaskId, taskVerification]);

  const clearLastFailedErrorCodes = useCallback(() => {
    lastFailedErrorCodesRef.current = new Set();
  }, []);

  const resetTaskRunTracking = useCallback(
    (taskId: string) => {
      clearTaskAttemptMeta(taskId);
      syntaxHintUsedByTaskIdRef.current.delete(taskId);
      setBugExerciseRunsByKey((prev) => {
        const key = `task:${taskId}`;
        if (!(key in prev)) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    [clearTaskAttemptMeta]
  );

  const resetAllRunTracking = useCallback(() => {
    taskAttemptsRef.current = {};
    setBugExerciseRunsByKey({});
    syntaxHintUsedByTaskIdRef.current.clear();
  }, []);

  const handleSyntaxHintRevealed = useCallback(
    (taskId: string) => {
      syntaxHintUsedByTaskIdRef.current.add(taskId);
      markSyntaxHintUsed(taskId);
    },
    [markSyntaxHintUsed]
  );

  const applyPostRunVerification = useCallback(
    (codeRan: string, result: RustExecuteResult, meta?: { external?: boolean }) => {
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

      let currentTaskAttemptCount = activeTaskId
        ? taskAttemptsRef.current[activeTaskId] ?? 0
        : 0;
      if (!meta?.external) {
        if (activeTaskId) {
          currentTaskAttemptCount += 1;
          const tid = activeTaskId;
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

      const normalizedRan = normalizeRustCacheKey(codeRan);
      const isIntentionalStarterBug =
        (activeMiniTask?.level === 'Fix the Error' &&
          normalizedRan === normalizeRustCacheKey(activeMiniTask.starterCode)) ||
        (!activeTaskId &&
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

      if (!activeTaskId) {
        setTaskVerification(null);

        if (!meta?.external && activeDrill && !result.error && result.success) {
          const preChecks = runDeterministicDrillPreChecks({
            activeDrill,
            code: codeRan,
            result,
          });
          if (preChecks.isUnmodifiedStarter) {
            callbacksRef.current.onSetDrillCheckResult({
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
            callbacksRef.current.onCheckDrillAfterRun(codeRan, result, activeDrill);
          }
        }
        return;
      }

      const taskIdToVerify = activeTaskId;
      const attemptCountSnapshot = Math.max(1, currentTaskAttemptCount);
      void import('../utils/taskVerifier').then(({ verifyMiniTask }) => {
        const verification = verifyMiniTask(taskIdToVerify, codeRan, result);
        setTaskVerification(verification);

        if (verification?.status === 'pass') {
          playTactileCue('pass');
          callbacksRef.current.onPrefetchScratchDrill();
          const usedSyntaxHint = syntaxHintUsedByTaskIdRef.current.has(verification.taskId);
          markTaskAndLessonPassed(
            verification.taskId,
            {
              independence: usedSyntaxHint ? 'hint-assisted' : 'independent',
              attempts: attemptCountSnapshot,
              hintsUsed: usedSyntaxHint ? 1 : 0,
            },
            codeRan
          );
        }
      });
    },
    [
      activeBugExerciseKey,
      activeDrill,
      activeLesson,
      activeMiniTask,
      activeTaskId,
      decayResolvedErrorCounts,
      incrementTaskAttempt,
      markTaskAndLessonPassed,
      recordDiagnosticsForAdaptiveDrills,
      setRustRuntime,
    ]
  );

  return useMemo(
    () => ({
      activeMiniTask,
      preFlightSuppression,
      activeTaskSpec,
      taskVerification,
      setTaskVerification,
      clearLastFailedErrorCodes,
      resetTaskRunTracking,
      resetAllRunTracking,
      handleSyntaxHintRevealed,
      applyPostRunVerification,
    }),
    [
      activeMiniTask,
      preFlightSuppression,
      activeTaskSpec,
      taskVerification,
      clearLastFailedErrorCodes,
      resetTaskRunTracking,
      resetAllRunTracking,
      handleSyntaxHintRevealed,
      applyPostRunVerification,
    ]
  );
}
