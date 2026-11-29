import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { pickCuratedOfflineDrill } from '../data/mastery/camp/campCuratedCodingDrills';
import { formatRustCode } from '../utils/rustFormatter';
import {
  buildCheckCodeCacheKey,
  buildExplainCacheKey,
  simpleHash,
} from '../utils/codeCacheKey';
import { LruCache } from '../utils/lruCache';
import { consumeSseStream, createRafTextFlusher } from '../utils/sseParser';
import {
  buildClientOfflineCheckCodeFallback,
  buildClientOfflineExplainFallback,
  fetchTutorWithRetry,
} from '../utils/tutorClientResilience';
import {
  buildDrillConfigPrefetchKey,
  normalizeConfigLessonIds,
  useDrillPrefetchAndQuiz,
} from './tutor/useDrillPrefetchAndQuiz';
import { useQuirkCoach, type AskQuirkOptions } from './tutor/useQuirkCoach';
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

export type { AskQuirkOptions };

const MAX_CLIENT_EXPLAIN_CACHE = 40;
const MAX_CLIENT_CHECK_CACHE = 40;

export interface CheckCodeOverride {
  code: string;
  execResult: RustExecuteResult;
  activeDrill?: ActiveDrillContext | null;
}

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
  // Channel 1: Compiler Output / AI Drill Lab (explain-error, check-code, scratch-challenge, fix-bug)
  const [isTutorLoading, setIsTutorLoading] = useState<boolean>(false);
  const [tutorLoadingMode, setTutorLoadingMode] = useState<TutorMode | null>(null);
  const [streamingText, setStreamingText] = useState<string>('');
  const [tutorStatusText, setTutorStatusText] = useState<string>('');
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [errorExplanation, setErrorExplanation] = useState<TutorResponse | null>(null);
  const [drillCheckResult, setDrillCheckResult] = useState<TutorResponse | null>(null);

  const tutorAbortRef = useRef<AbortController | null>(null);
  const explainCacheRef = useRef<LruCache<string, TutorResponse> | null>(null);
  if (!explainCacheRef.current) {
    explainCacheRef.current = new LruCache({ maxSize: MAX_CLIENT_EXPLAIN_CACHE });
  }
  const checkCodeCacheRef = useRef<LruCache<string, TutorResponse> | null>(null);
  if (!checkCodeCacheRef.current) {
    checkCodeCacheRef.current = new LruCache({ maxSize: MAX_CLIENT_CHECK_CACHE });
  }
  const prevRulesFingerprintRef = useRef<string>(rulesFingerprint);

  // Channel 2: Independent Ask-a-Quirk coach channel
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

  // Channel 3: Session-cached drill prefetcher & Predict-rustc quiz generator
  const {
    prefetchSingleDrill,
    takePrefetchedDrill,
    awaitInFlightPrefetch,
    clearPrefetchQueue,
    abortInFlightPrefetch,
    generatePredictQuiz,
  } = useDrillPrefetchAndQuiz({
    activeLesson,
    rules,
    rulesFingerprint,
    weakErrorCodes,
    errorCountsByLesson,
    recentDrillTitlesByLesson,
    learnerProgress,
  });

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

  // Invalidate drill, explain, check, & quirk caches whenever Curriculum Rules change
  useEffect(() => {
    if (prevRulesFingerprintRef.current === rulesFingerprint) return;
    prevRulesFingerprintRef.current = rulesFingerprint;
    clearPrefetchQueue(rulesFingerprint);
    explainCacheRef.current?.clear();
    checkCodeCacheRef.current?.clear();
    clearQuirkCache();
  }, [clearPrefetchQueue, clearQuirkCache, rulesFingerprint]);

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
  }, [abortInFlightPrefetch]);

  const abortAllTutor = useCallback(() => {
    abortTutor();
    abortQuirk();
  }, [abortTutor, abortQuirk]);

  /**
   * Streaming coach channel for `explain-error` and `check-code`.
   * Stores `check-code` verdicts in dedicated `drillCheckResult` (never overwriting active drill prompt/starterCode!).
   */
  const callTutorStream = useCallback(
    async (mode: 'explain-error' | 'check-code', override?: CheckCodeOverride) => {
      const {
        activeLesson: lesson,
        rules: currRules,
        rulesFingerprint: currFingerprint,
        executeResult: stateExecRes,
        lastCompiledCode: lastCode,
        isOutputStale: stale,
        activeDrill: stateDrill,
        activeTaskSpec: taskSpec,
        learnerProgress: progress,
        onDrillPassed: notifyDrillPassed,
        onExecStreamEvent: onExecEvent,
      } = ctxRef.current;

      const rulesHash = simpleHash(currFingerprint);
      const execRes = override?.execResult ?? stateExecRes;
      const drill = override?.activeDrill !== undefined ? override.activeDrill : stateDrill;

      const codeForRequest =
        override?.code ??
        (mode === 'explain-error' && lastCode !== null ? lastCode : latestCodeRef.current);
      const stderrForRequest = execRes?.stderr ?? '';
      const stdoutForRequest = execRes?.stdout ?? '';
      const needsCompile =
        mode === 'check-code' && !override && (!execRes || stale);

      // 0 ms client cache hit for identical explain-error requests
      const explainKey =
        mode === 'explain-error'
          ? buildExplainCacheKey({
              lessonId: lesson.id,
              code: codeForRequest,
              compilerStderr: stderrForRequest,
              rulesHash,
            })
          : null;

      if (explainKey) {
        const cached = explainCacheRef.current?.get(explainKey);
        if (cached) {
          tutorAbortRef.current?.abort();
          tutorAbortRef.current = null;
          setIsTutorLoading(false);
          setTutorLoadingMode(null);
          setStreamingText('');
          setTutorStatusText('');
          setTutorError(null);
          setErrorExplanation(cached);
          return;
        }
      }

      // 0 ms client cache hit for identical check-code requests when we already have fresh compiler output
      const targetSpecId = taskSpec
        ? `task:${taskSpec.id}`
        : drill
          ? `drill:${drill.mode}:${drill.title}:${(drill.requirements ?? []).join('|')}:${drill.verificationHarness?.signature ?? ''}`
          : `lesson:${lesson.id}`;

      const checkKey =
        mode === 'check-code' && !needsCompile && execRes
          ? buildCheckCodeCacheKey({
              lessonId: lesson.id,
              code: codeForRequest,
              compilerStdout: stdoutForRequest,
              compilerStderr: stderrForRequest,
              rulesHash,
              targetSpecId,
            })
          : null;

      if (checkKey) {
        const cachedCheck = checkCodeCacheRef.current?.get(checkKey);
        if (cachedCheck) {
          tutorAbortRef.current?.abort();
          tutorAbortRef.current = null;
          setIsTutorLoading(false);
          setTutorLoadingMode(null);
          setStreamingText('');
          setTutorStatusText('');
          setTutorError(null);
          setDrillCheckResult(cachedCheck);
          if (cachedCheck.verdict === 'pass' && drill) {
            notifyDrillPassed?.(drill, codeForRequest);
          }
          return;
        }
      }

      tutorAbortRef.current?.abort();
      const controller = new AbortController();
      tutorAbortRef.current = controller;

      const streamFlusher = createRafTextFlusher(setStreamingText);

      setIsTutorLoading(true);
      setTutorLoadingMode(mode);
      setTutorError(null);
      streamFlusher.flushNow('');
      setTutorStatusText('');

      try {
        const response = await fetchTutorWithRetry(
          '/api/tutor/stream',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
            signal: controller.signal,
            body: JSON.stringify({
              mode,
              lessonId: lesson.id,
              code: codeForRequest,
              compilerStderr: needsCompile ? '' : stderrForRequest,
              compilerStdout: needsCompile ? '' : stdoutForRequest,
              compiledCleanly: needsCompile ? undefined : execRes?.success,
              needsCompile,
              activeDrill: mode === 'check-code' ? drill : null,
              activeTask: taskSpec,
              learnerProgress: progress,
              rules: currRules,
            }),
          },
          'text/event-stream'
        );

        const contentType = response.headers.get('content-type') ?? '';
        if (!response.ok || !contentType.includes('text/event-stream') || !response.body) {
          if (contentType.includes('application/json')) {
            const errJson = (await response.json().catch(() => ({}))) as { error?: string };
            setTutorError(errJson.error || `AI Coding Coach returned HTTP ${response.status}.`);
            return;
          }
          const offlineFallback =
            mode === 'explain-error'
              ? buildClientOfflineExplainFallback(lesson, stderrForRequest)
              : buildClientOfflineCheckCodeFallback({
                  lesson,
                  code: codeForRequest,
                  activeTask: taskSpec,
                  activeDrill: drill,
                  executeResult: execRes,
                });
          if (offlineFallback) {
            if (mode === 'explain-error') setErrorExplanation(offlineFallback);
            else {
              setDrillCheckResult(offlineFallback);
              if (offlineFallback.verdict === 'pass' && drill) {
                notifyDrillPassed?.(drill, codeForRequest);
              }
            }
            return;
          }
          setTutorError(
            'The backend AI Coach service is temporarily waking up. Please retry in a moment.'
          );
          return;
        }

        let accumulated = '';
        const streamState: {
          finalResponse: TutorResponse | null;
          freshExecFromStream: RustExecuteResult | null;
          streamError: string | null;
        } = {
          finalResponse: null,
          freshExecFromStream: null,
          streamError: null,
        };

        const handleTutorPayload = (payloadStr: string): boolean => {
          try {
            const payload = JSON.parse(payloadStr) as {
              type: 'status' | 'reset' | 'exec' | 'chunk' | 'done' | 'error';
              message?: string;
              result?: RustExecuteResult;
              text?: string;
              response?: TutorResponse;
              error?: string;
            };
            if (payload.type === 'status' && payload.message) {
              setTutorStatusText(payload.message);
            } else if (payload.type === 'reset') {
              accumulated = '';
              streamFlusher.flushNow('');
            } else if (payload.type === 'exec' && payload.result) {
              streamState.freshExecFromStream = payload.result;
              onExecEvent(codeForRequest, payload.result);
            } else if (payload.type === 'chunk' && payload.text) {
              accumulated += payload.text;
              streamFlusher.schedule(accumulated);
            } else if (payload.type === 'done' && payload.response) {
              streamState.finalResponse = payload.response;
            } else if (payload.type === 'error' && payload.error) {
              streamState.streamError = payload.error;
              return true;
            }
          } catch {
            // ignore partial JSON chunks
          }
          return false;
        };

        await consumeSseStream({
          body: response.body,
          signal: controller.signal,
          onFrame: (payloadStr) => {
            if (handleTutorPayload(payloadStr)) {
              setTutorError(streamState.streamError);
              return true;
            }
            return false;
          },
        });
        if (streamState.streamError) return;

        if (controller.signal.aborted) return;
        const finalResponse = streamState.finalResponse;
        const freshExecFromStream = streamState.freshExecFromStream;
        if (finalResponse) {
          if (mode === 'explain-error') {
            if (explainKey && !finalResponse.fallback) {
              explainCacheRef.current?.set(explainKey, finalResponse);
            }
            setErrorExplanation(finalResponse);
          } else {
            const effectiveOut = freshExecFromStream?.stdout ?? stdoutForRequest;
            const effectiveErr = freshExecFromStream?.stderr ?? stderrForRequest;
            const finalCheckKey = buildCheckCodeCacheKey({
              lessonId: lesson.id,
              code: codeForRequest,
              compilerStdout: effectiveOut,
              compilerStderr: effectiveErr,
              rulesHash,
              targetSpecId,
            });
            if (!finalResponse.fallback) {
              checkCodeCacheRef.current?.set(finalCheckKey, finalResponse);
            }
            setDrillCheckResult(finalResponse);
            if (finalResponse.verdict === 'pass' && drill) {
              notifyDrillPassed?.(drill, codeForRequest);
            }
          }
        } else if (accumulated.trim()) {
          const fallbackRes: TutorResponse = {
            mode,
            title: mode === 'explain-error' ? 'Beginner Error Breakdown' : 'Code Review',
            explanation: accumulated.trim(),
            specCitations: lesson.sections,
            hints: [],
            verdict: 'info',
          };
          if (mode === 'explain-error') setErrorExplanation(fallbackRes);
          else setDrillCheckResult(fallbackRes);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const offlineFallback =
          mode === 'explain-error'
            ? buildClientOfflineExplainFallback(lesson, stderrForRequest)
            : buildClientOfflineCheckCodeFallback({
                lesson,
                code: codeForRequest,
                activeTask: taskSpec,
                activeDrill: drill,
                executeResult: execRes,
              });
        if (offlineFallback) {
          if (mode === 'explain-error') setErrorExplanation(offlineFallback);
          else {
            setDrillCheckResult(offlineFallback);
            if (offlineFallback.verdict === 'pass' && drill) {
              notifyDrillPassed?.(drill, codeForRequest);
            }
          }
          return;
        }
        setTutorError(
          err instanceof Error
            ? `Failed to contact AI Coding Coach: ${err.message}`
            : 'Failed to contact AI Coding Coach.'
        );
      } finally {
        streamFlusher.cancel();
        if (!controller.signal.aborted) {
          setIsTutorLoading(false);
          setTutorLoadingMode(null);
          setStreamingText('');
          setTutorStatusText('');
        }
      }
    },
    [latestCodeRef]
  );

  // Completely stable callback identity across keystrokes
  const callTutor = useCallback(
    async (mode: TutorMode, drillConfig?: DrillConfig) => {
      if (mode === 'explain-error' || mode === 'check-code') {
        await callTutorStream(mode);
        return;
      }
      if (mode === 'ask-quirk' || mode === 'predict-quiz') {
        return;
      }

      const {
        activeLesson: lesson,
        rules: currRules,
        rulesFingerprint: currFingerprint,
        executeResult: execRes,
        weakErrorCodes: weakCodes,
        recentDrillTitlesByLesson: recentMap,
        learnerProgress: progress,
        onSetDrillResponse: setDrillResp,
        onRecordDrillTitle: recordTitle,
      } = ctxRef.current;

      const targetLessonIds = normalizeConfigLessonIds(drillConfig, lesson.id);
      const syncLessonIds = [...new Set([...targetLessonIds, lesson.id])];
      const key = buildDrillConfigPrefetchKey(lesson.id, mode, drillConfig);
      const prefetched = takePrefetchedDrill(key, currFingerprint);
      if (prefetched) {
        setTutorError(null);
        setDrillCheckResult(null);
        setDrillResp(prefetched, syncLessonIds);
        recordTitle(syncLessonIds, prefetched.title);
        return;
      }

      tutorAbortRef.current?.abort();
      const controller = new AbortController();
      tutorAbortRef.current = controller;

      setIsTutorLoading(true);
      setTutorLoadingMode(mode);
      setTutorError(null);
      setTutorStatusText('');

      try {
        const awaited = await awaitInFlightPrefetch(key, currFingerprint);
        if (controller.signal.aborted) return;
        if (awaited) {
          setDrillCheckResult(null);
          setDrillResp(awaited, syncLessonIds);
          recordTitle(syncLessonIds, awaited.title);
          return;
        }

        const primaryLessonId = targetLessonIds[0] ?? lesson.id;
        const combinedPrevTitles = [
          ...new Set(syncLessonIds.flatMap((id) => recentMap[id] ?? [])),
        ].slice(-10);

        const response = await fetchTutorWithRetry(
          '/api/tutor',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              mode,
              lessonId: primaryLessonId,
              code: latestCodeRef.current,
              compilerStderr: execRes?.stderr ?? '',
              compilerStdout: execRes?.stdout ?? '',
              previousDrillTitles: combinedPrevTitles,
              weakErrorCodes: weakCodes,
              learnerProgress: progress,
              rules: currRules,
              drillConfig,
            }),
          },
          'application/json'
        );

        const contentType = response.headers.get('content-type') ?? '';
        if (!contentType.includes('application/json')) {
          const offlineDrill = pickCuratedOfflineDrill({
            mode,
            lessonIds: targetLessonIds,
            skillFocus: drillConfig?.skillFocus,
            excludedTitles: combinedPrevTitles,
          });
          const formattedFallback: TutorResponse = {
            ...offlineDrill,
            starterCode: offlineDrill.starterCode ? formatRustCode(offlineDrill.starterCode) : undefined,
            compilerVerified: true,
            fallback: true,
          };
          setDrillCheckResult(null);
          setDrillResp(formattedFallback, syncLessonIds);
          if (formattedFallback.title) {
            recordTitle(syncLessonIds, formattedFallback.title);
          }
          return;
        }

        const data = (await response.json()) as TutorResponse & { error?: string };
        if (controller.signal.aborted) return;
        if (!response.ok || data.error) {
          const offlineDrill = pickCuratedOfflineDrill({
            mode,
            lessonIds: targetLessonIds,
            skillFocus: drillConfig?.skillFocus,
            excludedTitles: combinedPrevTitles,
          });
          const formattedFallback: TutorResponse = {
            ...offlineDrill,
            starterCode: offlineDrill.starterCode ? formatRustCode(offlineDrill.starterCode) : undefined,
            compilerVerified: true,
            fallback: true,
          };
          setDrillCheckResult(null);
          setDrillResp(formattedFallback, syncLessonIds);
          if (formattedFallback.title) {
            recordTitle(syncLessonIds, formattedFallback.title);
          }
          return;
        }

        const formattedResponse: TutorResponse = {
          ...data,
          starterCode: data.starterCode ? formatRustCode(data.starterCode) : undefined,
        };
        setDrillCheckResult(null);
        setDrillResp(formattedResponse, syncLessonIds);

        if (formattedResponse.title) {
          recordTitle(syncLessonIds, formattedResponse.title);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const combinedPrevTitles = [
          ...new Set(syncLessonIds.flatMap((id) => recentMap[id] ?? [])),
        ].slice(-10);
        const offlineDrill = pickCuratedOfflineDrill({
          mode,
          lessonIds: targetLessonIds,
          skillFocus: drillConfig?.skillFocus,
          excludedTitles: combinedPrevTitles,
        });
        const formattedFallback: TutorResponse = {
          ...offlineDrill,
          starterCode: offlineDrill.starterCode ? formatRustCode(offlineDrill.starterCode) : undefined,
          compilerVerified: true,
          fallback: true,
        };
        setDrillCheckResult(null);
        setDrillResp(formattedFallback, syncLessonIds);
        if (formattedFallback.title) {
          recordTitle(syncLessonIds, formattedFallback.title);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsTutorLoading(false);
          setTutorLoadingMode(null);
          setTutorStatusText('');
        }
      }
    },
    [awaitInFlightPrefetch, callTutorStream, latestCodeRef, takePrefetchedDrill]
  );

  return {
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
  };
}
