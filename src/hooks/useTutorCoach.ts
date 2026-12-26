import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { useDrillGenerator } from './tutor/useDrillGenerator';
import { useQuirkCoach, type AskQuirkOptions } from './tutor/useQuirkCoach';
import {
  useTutorStreamSession,
  type CheckCodeOverride,
} from './tutor/useTutorStreamSession';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  CurriculumRules,
  DrillConfig,
  LearnerProgressContext,
  LessonSpec,
  QuirkQAItem,
  RustExecuteResult,
  TutorMode,
  TutorResponse,
} from '../types/workbench';

export type { AskQuirkOptions, CheckCodeOverride };

interface UseTutorCoachParams {
  activeLesson: LessonSpec;
  rules: CurriculumRules;
  rulesFingerprint: string;
  latestCodeRef: MutableRefObject<string>;
  executeResult: RustExecuteResult | null;
  lastCompiledCode: string | null;
  isOutputStale: boolean;
  activeDrill: ActiveDrillContext | null;
  activeTaskSpec: ActiveTaskSpecContext | null;
  weakErrorCodes: string[];
  errorCountsByLesson: Record<number, Record<string, number>>;
  recentDrillTitlesByLesson: Record<number, string[]>;
  learnerProgress: LearnerProgressContext;
  onSetDrillResponse: (resp: TutorResponse | null, lessonIds?: number | number[]) => void;
  onAddQuirkQA: (lessonId: number, item: QuirkQAItem) => void;
  onRecordDrillTitle: (lessonIds: number | number[], title: string) => void;
  onDrillPassed?: (drill: ActiveDrillContext, codeChecked: string) => void;
  onExecStreamEvent: (codeRan: string, result: RustExecuteResult) => void;
}

export function useTutorCoach({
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
  onSetDrillResponse,
  onAddQuirkQA,
  onRecordDrillTitle,
  onDrillPassed,
  onExecStreamEvent,
}: UseTutorCoachParams) {
  const [isTutorLoading, setIsTutorLoading] = useState<boolean>(false);
  const [tutorLoadingMode, setTutorLoadingMode] = useState<TutorMode | null>(null);
  const [tutorStatusText, setTutorStatusText] = useState<string>('');
  const [tutorError, setTutorError] = useState<string | null>(null);

  const tutorAbortRef = useRef<AbortController | null>(null);
  const prevRulesFingerprintRef = useRef<string>(rulesFingerprint);

  const ctxRef = useRef({
    activeLesson,
    rules,
    rulesFingerprint,
    executeResult,
    lastCompiledCode,
    isOutputStale,
    activeDrill,
    activeTaskSpec,
    weakErrorCodes,
    recentDrillTitlesByLesson,
    learnerProgress,
    onSetDrillResponse,
    onRecordDrillTitle,
    onDrillPassed,
    onExecStreamEvent,
  });
  ctxRef.current = {
    activeLesson,
    rules,
    rulesFingerprint,
    executeResult,
    lastCompiledCode,
    isOutputStale,
    activeDrill,
    activeTaskSpec,
    weakErrorCodes,
    recentDrillTitlesByLesson,
    learnerProgress,
    onSetDrillResponse,
    onRecordDrillTitle,
    onDrillPassed,
    onExecStreamEvent,
  };

  // Channel 1: SSE streaming coach (`explain-error`, `check-code`)
  const {
    streamingText,
    setStreamingText,
    errorExplanation,
    setErrorExplanation,
    drillCheckResult,
    setDrillCheckResult,
    callTutorStream,
    clearStreamCaches,
  } = useTutorStreamSession({
    ctxRef,
    latestCodeRef,
    tutorAbortRef,
    setIsTutorLoading,
    setTutorLoadingMode,
    setTutorStatusText,
    setTutorError,
  });

  // Channel 2: Independent Ask-a-Quirk SSE channel
  const {
    isQuirkLoading,
    quirkStreamingText,
    quirkStatusText,
    pendingQuirkQuestion,
    quirkError,
    setQuirkError,
    askQuirk,
    abortQuirk,
    clearQuirkCache,
  } = useQuirkCoach({
    activeLesson,
    rules,
    rulesFingerprint,
    latestCodeRef,
    executeResult,
    activeDrill,
    activeTaskSpec,
    learnerProgress,
    onAddQuirkQA,
  });

  // Channel 3: Structured JSON drill generator, prefetcher & Predict-rustc quiz generator
  const {
    generateCodingDrill,
    prefetchSingleDrill,
    clearPrefetchQueue,
    abortInFlightPrefetch,
    generatePredictQuiz,
  } = useDrillGenerator({
    activeLesson,
    rules,
    rulesFingerprint,
    weakErrorCodes,
    errorCountsByLesson,
    recentDrillTitlesByLesson,
    learnerProgress,
    ctxRef,
    latestCodeRef,
    tutorAbortRef,
    setIsTutorLoading,
    setTutorLoadingMode,
    setTutorStatusText,
    setTutorError,
    setDrillCheckResult,
  });

  // Invalidate drill, explain, check, & quirk caches whenever Curriculum Rules change
  useEffect(() => {
    if (prevRulesFingerprintRef.current === rulesFingerprint) return;
    prevRulesFingerprintRef.current = rulesFingerprint;
    clearPrefetchQueue(rulesFingerprint);
    clearStreamCaches();
    clearQuirkCache();
  }, [clearPrefetchQueue, clearQuirkCache, clearStreamCaches, rulesFingerprint]);

  useEffect(() => {
    return () => {
      tutorAbortRef.current?.abort();
    };
  }, []);

  const abortTutor = useCallback(() => {
    if (tutorAbortRef.current) {
      tutorAbortRef.current.abort();
      tutorAbortRef.current = null;
    }
    abortInFlightPrefetch();
    setIsTutorLoading(false);
    setTutorLoadingMode(null);
    setStreamingText('');
    setTutorStatusText('');
  }, [abortInFlightPrefetch, setStreamingText]);

  const abortAllTutor = useCallback(() => {
    abortTutor();
    abortQuirk();
  }, [abortTutor, abortQuirk]);

  const callTutor = useCallback(
    async (mode: TutorMode, drillConfig?: DrillConfig) => {
      if (mode === 'explain-error' || mode === 'check-code') {
        await callTutorStream(mode);
        return;
      }
      if (mode === 'scratch-challenge' || mode === 'fix-bug') {
        await generateCodingDrill(mode, drillConfig);
      }
    },
    [callTutorStream, generateCodingDrill]
  );

  return useMemo(() => ({
    isTutorLoading, tutorLoadingMode, streamingText, tutorStatusText, tutorError,
    errorExplanation, drillCheckResult, isQuirkLoading, quirkStreamingText, quirkStatusText,
    pendingQuirkQuestion, quirkError, setTutorError, setQuirkError, setErrorExplanation,
    setDrillCheckResult, callTutor, callTutorStream, askQuirk, generatePredictQuiz,
    abortTutor, abortQuirk, abortAllTutor, prefetchSingleDrill,
  }), [
    isTutorLoading, tutorLoadingMode, streamingText, tutorStatusText, tutorError,
    errorExplanation, drillCheckResult, isQuirkLoading, quirkStreamingText, quirkStatusText,
    pendingQuirkQuestion, quirkError, setTutorError, setQuirkError, setErrorExplanation,
    setDrillCheckResult, callTutor, callTutorStream, askQuirk, generatePredictQuiz,
    abortTutor, abortQuirk, abortAllTutor, prefetchSingleDrill,
  ]);
}
