import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { formatRustCode } from '../utils/rustFormatter';
import {
  buildCheckCodeCacheKey,
  buildExplainCacheKey,
  buildQuirkCacheKey,
  simpleHash,
} from '../utils/codeCacheKey';
import { isContextDependentQuirk } from '../utils/specGuard';
import { drainSseRemainder, extractSseEvents } from '../utils/sseParser';
import {
  buildClientOfflineCheckCodeFallback,
  buildClientOfflineExplainFallback,
  fetchTutorWithRetry,
} from '../utils/tutorClientResilience';
import { sanitizeLessonIdList } from '../data/lessonRegistry';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  CurriculumRules,
  DrillConfig,
  LearnerProgressContext,
  LessonSpec,
  PredictQuestion,
  QuirkQAItem,
  RustExecuteResult,
  TutorMode,
  TutorResponse,
} from '../types/workbench';

function normalizeConfigLessonIds(drillConfig: DrillConfig | undefined, fallbackLessonId: number): number[] {
  return sanitizeLessonIdList(drillConfig?.lessonIds, fallbackLessonId);
}

function buildDrillConfigPrefetchKey(
  fallbackLessonId: number,
  mode: 'scratch-challenge' | 'fix-bug',
  drillConfig?: DrillConfig
): string {
  const lessonIds = normalizeConfigLessonIds(drillConfig, fallbackLessonId);
  const difficulty = drillConfig?.difficulty ?? 'standard';
  const skillFocus = drillConfig?.skillFocus ?? 'auto';
  return `${lessonIds.join(',')}:${difficulty}:${skillFocus}:${mode}`;
}

const PREFETCH_SESSION_KEY = 'rbw.prefetchQueue.v3';
const MAX_CLIENT_EXPLAIN_CACHE = 40;
const MAX_CLIENT_QUIRK_CACHE = 40;
const MAX_CLIENT_CHECK_CACHE = 40;

function loadPrefetchQueueFromSession(expectedFingerprint: string): Map<string, TutorResponse> {
  const map = new Map<string, TutorResponse>();
  try {
    const raw = window.sessionStorage.getItem(PREFETCH_SESSION_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw) as {
      fingerprint?: string;
      entries?: Array<[string, TutorResponse]>;
    };
    if (parsed.fingerprint !== expectedFingerprint || !Array.isArray(parsed.entries)) {
      return map;
    }
    for (const [k, v] of parsed.entries) {
      if (typeof k === 'string' && v && typeof v.title === 'string') {
        map.set(k, v);
      }
    }
  } catch {
    // ignore storage errors
  }
  return map;
}

function savePrefetchQueueToSession(fingerprint: string, map: Map<string, TutorResponse>): void {
  try {
    window.sessionStorage.setItem(
      PREFETCH_SESSION_KEY,
      JSON.stringify({ fingerprint, entries: [...map.entries()] })
    );
  } catch {
    // QuotaExceededError recovery: drop oldest prefetched drill and retry once
    if (map.size > 0) {
      const oldestKey = map.keys().next().value;
      if (oldestKey !== undefined) {
        map.delete(oldestKey);
        try {
          window.sessionStorage.setItem(
            PREFETCH_SESSION_KEY,
            JSON.stringify({ fingerprint, entries: [...map.entries()] })
          );
        } catch {
          // ignore persistent storage failures
        }
      }
    }
  }
}

export interface AskQuirkOptions {
  threadId?: string;
  threadHistory?: Array<{ question: string; answer: string }>;
}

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
  onDrillPassed?: (drill: ActiveDrillContext) => void;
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

  // Channel 2: Independent Ask a Quirk channel (never silently killed by explain-error or auto drill checks)
  const [isQuirkLoading, setIsQuirkLoading] = useState<boolean>(false);
  const [quirkStreamingText, setQuirkStreamingText] = useState<string>('');
  const [quirkStatusText, setQuirkStatusText] = useState<string>('');
  const [pendingQuirkQuestion, setPendingQuirkQuestion] = useState<string>('');
  const [quirkError, setQuirkError] = useState<string | null>(null);

  const tutorAbortRef = useRef<AbortController | null>(null);
  const quirkAbortRef = useRef<AbortController | null>(null);
  const prefetchAbortRef = useRef<AbortController | null>(null);
  const predictAbortRef = useRef<AbortController | null>(null);
  const prefetchQueueRef = useRef<Map<string, TutorResponse>>(
    loadPrefetchQueueFromSession(rulesFingerprint)
  );
  const prefetchInFlightRef = useRef<Map<string, Promise<TutorResponse | null>>>(new Map());
  const explainCacheRef = useRef<Map<string, TutorResponse>>(new Map());
  const quirkCacheRef = useRef<Map<string, TutorResponse>>(new Map());
  const checkCodeCacheRef = useRef<Map<string, TutorResponse>>(new Map());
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
    errorCountsByLesson,
    recentDrillTitlesByLesson,
    learnerProgress,
    onSetDrillResponse,
    onAddQuirkQA,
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
    errorCountsByLesson,
    recentDrillTitlesByLesson,
    learnerProgress,
    onSetDrillResponse,
    onAddQuirkQA,
    onRecordDrillTitle,
    onDrillPassed,
    onExecStreamEvent,
  };

  // Invalidate drill, explain, check, & quirk caches whenever Curriculum Rules change
  useEffect(() => {
    if (prevRulesFingerprintRef.current === rulesFingerprint) return;
    prevRulesFingerprintRef.current = rulesFingerprint;
    prefetchAbortRef.current?.abort();
    prefetchAbortRef.current = null;
    prefetchInFlightRef.current.clear();
    prefetchQueueRef.current.clear();
    explainCacheRef.current.clear();
    quirkCacheRef.current.clear();
    checkCodeCacheRef.current.clear();
    savePrefetchQueueToSession(rulesFingerprint, prefetchQueueRef.current);
  }, [rulesFingerprint]);

  useEffect(() => {
    return () => {
      tutorAbortRef.current?.abort();
      quirkAbortRef.current?.abort();
      prefetchAbortRef.current?.abort();
      predictAbortRef.current?.abort();
    };
  }, []);

  const abortTutor = useCallback(() => {
    if (tutorAbortRef.current) {
      tutorAbortRef.current.abort();
      tutorAbortRef.current = null;
    }
    setIsTutorLoading(false);
    setTutorLoadingMode(null);
    setStreamingText('');
    setTutorStatusText('');
  }, []);

  const abortQuirk = useCallback(() => {
    if (quirkAbortRef.current) {
      quirkAbortRef.current.abort();
      quirkAbortRef.current = null;
    }
    setIsQuirkLoading(false);
    setQuirkStreamingText('');
    setQuirkStatusText('');
    setPendingQuirkQuestion('');
  }, []);

  const abortAllTutor = useCallback(() => {
    abortTutor();
    abortQuirk();
  }, [abortTutor, abortQuirk]);

  const fetchDrillFromServer = useCallback(
    async (
      lessonId: number,
      mode: 'scratch-challenge' | 'fix-bug',
      previousTitles: string[],
      weakCodes: string[],
      signal?: AbortSignal,
      drillConfig?: DrillConfig
    ): Promise<TutorResponse | null> => {
      const { rules: currRules, learnerProgress: currProgress } = ctxRef.current;
      try {
        const response = await fetch('/api/tutor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          signal,
          body: JSON.stringify({
            mode,
            lessonId,
            code: '',
            compilerStderr: '',
            compilerStdout: '',
            previousDrillTitles: previousTitles,
            weakErrorCodes: weakCodes,
            learnerProgress: currProgress,
            rules: currRules,
            drillConfig,
          }),
        });
        const contentType = response.headers.get('content-type') ?? '';
        if (!response.ok || !contentType.includes('application/json')) return null;
        const data = (await response.json()) as TutorResponse & { error?: string };
        if (data.error) return null;
        return {
          ...data,
          starterCode: data.starterCode ? formatRustCode(data.starterCode) : undefined,
        };
      } catch {
        return null;
      }
    },
    []
  );

  const prefetchDrill = useCallback(
    (
      lessonId: number,
      mode: 'scratch-challenge' | 'fix-bug',
      drillConfig?: DrillConfig,
      extraExcludedTitles: string[] = []
    ) => {
      const key = buildDrillConfigPrefetchKey(lessonId, mode, drillConfig);
      if (prefetchQueueRef.current.has(key) || prefetchInFlightRef.current.has(key)) {
        return;
      }
      const {
        recentDrillTitlesByLesson: recentMap,
        errorCountsByLesson: errMap,
        rulesFingerprint: expectedFingerprint,
      } = ctxRef.current;

      const targetLessonIds = normalizeConfigLessonIds(drillConfig, lessonId);
      const primaryLessonId = targetLessonIds[0] ?? lessonId;
      const combinedRecent = [
        ...new Set([
          ...targetLessonIds.flatMap((id) => recentMap[id] ?? []),
          ...extraExcludedTitles,
        ]),
      ].slice(-10);

      const counts = errMap[primaryLessonId] ?? {};
      const weakCodes = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([c]) => c);

      if (!prefetchAbortRef.current || prefetchAbortRef.current.signal.aborted) {
        prefetchAbortRef.current = new AbortController();
      }
      const signal = prefetchAbortRef.current.signal;

      const promise = fetchDrillFromServer(
        primaryLessonId,
        mode,
        combinedRecent,
        weakCodes,
        signal,
        drillConfig
      ).then((result) => {
        prefetchInFlightRef.current.delete(key);
        if (
          result &&
          !signal.aborted &&
          prevRulesFingerprintRef.current === expectedFingerprint
        ) {
          if (prefetchQueueRef.current.size >= 16) {
            const oldest = prefetchQueueRef.current.keys().next().value;
            if (oldest !== undefined) prefetchQueueRef.current.delete(oldest);
          }
          prefetchQueueRef.current.set(key, result);
          savePrefetchQueueToSession(expectedFingerprint, prefetchQueueRef.current);
        }
        return result;
      });
      prefetchInFlightRef.current.set(key, promise);
    },
    [fetchDrillFromServer]
  );

  // Config-aware single-mode prefetch (supports multi-lesson synthesis & custom difficulty)
  const prefetchSingleDrill = useCallback(
    (mode: 'scratch-challenge' | 'fix-bug', drillConfig?: DrillConfig) => {
      prefetchDrill(ctxRef.current.activeLesson.id, mode, drillConfig);
    },
    [prefetchDrill]
  );

  /**
   * Independent Ask-a-Quirk streaming channel with multi-turn thread continuity.
   */
  const askQuirk = useCallback(
    async (question: string, options?: AskQuirkOptions) => {
      const {
        activeLesson: lesson,
        rules: currRules,
        rulesFingerprint: currFingerprint,
        executeResult: execRes,
        activeDrill: drill,
        activeTaskSpec: taskSpec,
        learnerProgress: progress,
        onAddQuirkQA: addQuirkQA,
      } = ctxRef.current;

      const cleanQuestion = question.trim();
      if (cleanQuestion.length < 2) return;

      const rulesHash = simpleHash(currFingerprint);
      const threadTurns = (options?.threadHistory ?? []).slice(-6);
      const threadId =
        options?.threadId || `thread-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const codeForRequest = latestCodeRef.current;
      const stderrForRequest = execRes?.stderr ?? '';
      const stdoutForRequest = execRes?.stdout ?? '';

      const contextDependent = isContextDependentQuirk(cleanQuestion);
      const quirkKey = buildQuirkCacheKey({
        lessonId: lesson.id,
        question: cleanQuestion,
        code: codeForRequest,
        compilerStderr: stderrForRequest,
        rulesHash,
        contextDependent,
        historyLength: threadTurns.length,
      });

      if (quirkKey) {
        const cachedQuirk = quirkCacheRef.current.get(quirkKey);
        if (cachedQuirk) {
          quirkAbortRef.current?.abort();
          quirkAbortRef.current = null;
          setIsQuirkLoading(false);
          setQuirkStreamingText('');
          setQuirkStatusText('');
          setPendingQuirkQuestion('');
          quirkCacheRef.current.delete(quirkKey);
          quirkCacheRef.current.set(quirkKey, cachedQuirk);
          setQuirkError(null);
          addQuirkQA(lesson.id, {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            threadId,
            question: cleanQuestion,
            title: cachedQuirk.title,
            answer: cachedQuirk.explanation,
            specCitations: cachedQuirk.specCitations,
            hints: cachedQuirk.hints,
            followUpSuggestions: cachedQuirk.followUpSuggestions,
            compilerVerified: cachedQuirk.compilerVerified,
            fallback: cachedQuirk.fallback,
            createdAt: Date.now(),
          });
          return;
        }
      }

      quirkAbortRef.current?.abort();
      const controller = new AbortController();
      quirkAbortRef.current = controller;

      setIsQuirkLoading(true);
      setQuirkError(null);
      setQuirkStreamingText('');
      setQuirkStatusText('');
      setPendingQuirkQuestion(cleanQuestion);

      try {
        const response = await fetchTutorWithRetry(
          '/api/tutor/stream',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
            signal: controller.signal,
            body: JSON.stringify({
              mode: 'ask-quirk',
              lessonId: lesson.id,
              code: codeForRequest,
              compilerStderr: stderrForRequest,
              compilerStdout: stdoutForRequest,
              activeDrill: drill,
              activeTask: taskSpec,
              userQuestion: cleanQuestion,
              quirkHistory: threadTurns,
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
            setQuirkError(errJson.error || `AI Coding Coach returned HTTP ${response.status}.`);
          } else {
            setQuirkError(
              'The backend AI Coach service returned an unexpected response. Refresh and try again.'
            );
          }
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';
        const streamState: {
          finalResponse: TutorResponse | null;
          streamError: string | null;
        } = {
          finalResponse: null,
          streamError: null,
        };

        const handleQuirkPayload = (payloadStr: string): boolean => {
          try {
            const payload = JSON.parse(payloadStr) as {
              type: 'status' | 'reset' | 'chunk' | 'done' | 'error';
              message?: string;
              text?: string;
              response?: TutorResponse;
              error?: string;
            };
            if (payload.type === 'status' && payload.message) {
              setQuirkStatusText(payload.message);
            } else if (payload.type === 'reset') {
              accumulated = '';
              setQuirkStreamingText('');
            } else if (payload.type === 'chunk' && payload.text) {
              accumulated += payload.text;
              setQuirkStreamingText(accumulated);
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

        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            if (controller.signal.aborted) return;

            buffer += decoder.decode(value, { stream: true });
            const { events, remainder } = extractSseEvents(buffer);
            buffer = remainder;

            for (const payloadStr of events) {
              if (handleQuirkPayload(payloadStr)) {
                setQuirkError(streamState.streamError);
                return;
              }
            }
          }

          buffer += decoder.decode();
          for (const payloadStr of drainSseRemainder(buffer)) {
            if (handleQuirkPayload(payloadStr)) {
              setQuirkError(streamState.streamError);
              return;
            }
          }
        } finally {
          void reader.cancel().catch(() => {});
        }

        if (controller.signal.aborted) return;
        const finalResponse = streamState.finalResponse;
        if (finalResponse) {
          if (quirkKey && !finalResponse.fallback) {
            const qMap = quirkCacheRef.current;
            qMap.set(quirkKey, finalResponse);
            if (qMap.size > MAX_CLIENT_QUIRK_CACHE) {
              const oldest = qMap.keys().next().value;
              if (oldest !== undefined) qMap.delete(oldest);
            }
          }
          addQuirkQA(lesson.id, {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            threadId,
            question: cleanQuestion,
            title: finalResponse.title,
            answer: finalResponse.explanation,
            specCitations: finalResponse.specCitations,
            hints: finalResponse.hints,
            followUpSuggestions: finalResponse.followUpSuggestions,
            compilerVerified: finalResponse.compilerVerified,
            fallback: finalResponse.fallback,
            createdAt: Date.now(),
          });
        } else if (accumulated.trim()) {
          addQuirkQA(lesson.id, {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            threadId,
            question: cleanQuestion,
            title: 'Rust Quirk Explained',
            answer: accumulated.trim(),
            specCitations: lesson.sections,
            hints: [],
            createdAt: Date.now(),
          });
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setQuirkError(
          err instanceof Error
            ? `Failed to contact AI Coding Coach: ${err.message}`
            : 'Failed to contact AI Coding Coach.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsQuirkLoading(false);
          setQuirkStreamingText('');
          setQuirkStatusText('');
          setPendingQuirkQuestion('');
        }
      }
    },
    [latestCodeRef]
  );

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
        const cached = explainCacheRef.current.get(explainKey);
        if (cached) {
          tutorAbortRef.current?.abort();
          tutorAbortRef.current = null;
          setIsTutorLoading(false);
          setTutorLoadingMode(null);
          setStreamingText('');
          setTutorStatusText('');
          explainCacheRef.current.delete(explainKey);
          explainCacheRef.current.set(explainKey, cached);
          setTutorError(null);
          setErrorExplanation(cached);
          return;
        }
      }

      // 0 ms client cache hit for identical check-code requests when we already have fresh compiler output
      const targetSpecId = taskSpec
        ? `task:${taskSpec.id}`
        : drill
          ? `drill:${drill.mode}:${drill.title}:${(drill.requirements ?? []).join('|')}`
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
        const cachedCheck = checkCodeCacheRef.current.get(checkKey);
        if (cachedCheck) {
          tutorAbortRef.current?.abort();
          tutorAbortRef.current = null;
          setIsTutorLoading(false);
          setTutorLoadingMode(null);
          setStreamingText('');
          setTutorStatusText('');
          checkCodeCacheRef.current.delete(checkKey);
          checkCodeCacheRef.current.set(checkKey, cachedCheck);
          setTutorError(null);
          setDrillCheckResult(cachedCheck);
          if (cachedCheck.verdict === 'pass' && drill) {
            notifyDrillPassed?.(drill);
          }
          return;
        }
      }

      tutorAbortRef.current?.abort();
      const controller = new AbortController();
      tutorAbortRef.current = controller;

      setIsTutorLoading(true);
      setTutorLoadingMode(mode);
      setTutorError(null);
      setStreamingText('');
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
                notifyDrillPassed?.(drill);
              }
            }
            return;
          }
          setTutorError(
            'The backend AI Coach service is temporarily waking up. Please retry in a moment.'
          );
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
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
              setStreamingText('');
            } else if (payload.type === 'exec' && payload.result) {
              streamState.freshExecFromStream = payload.result;
              onExecEvent(codeForRequest, payload.result);
            } else if (payload.type === 'chunk' && payload.text) {
              accumulated += payload.text;
              setStreamingText(accumulated);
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

        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            if (controller.signal.aborted) return;

            buffer += decoder.decode(value, { stream: true });
            const { events, remainder } = extractSseEvents(buffer);
            buffer = remainder;

            for (const payloadStr of events) {
              if (handleTutorPayload(payloadStr)) {
                setTutorError(streamState.streamError);
                return;
              }
            }
          }

          buffer += decoder.decode();
          for (const payloadStr of drainSseRemainder(buffer)) {
            if (handleTutorPayload(payloadStr)) {
              setTutorError(streamState.streamError);
              return;
            }
          }
        } finally {
          void reader.cancel().catch(() => {});
        }

        if (controller.signal.aborted) return;
        const finalResponse = streamState.finalResponse;
        const freshExecFromStream = streamState.freshExecFromStream;
        if (finalResponse) {
          if (mode === 'explain-error') {
            if (explainKey && !finalResponse.fallback) {
              const map = explainCacheRef.current;
              map.set(explainKey, finalResponse);
              if (map.size > MAX_CLIENT_EXPLAIN_CACHE) {
                const oldest = map.keys().next().value;
                if (oldest !== undefined) map.delete(oldest);
              }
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
              const cMap = checkCodeCacheRef.current;
              cMap.set(finalCheckKey, finalResponse);
              if (cMap.size > MAX_CLIENT_CHECK_CACHE) {
                const oldest = cMap.keys().next().value;
                if (oldest !== undefined) cMap.delete(oldest);
              }
            }
            setDrillCheckResult(finalResponse);
            if (finalResponse.verdict === 'pass' && drill) {
              notifyDrillPassed?.(drill);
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
              notifyDrillPassed?.(drill);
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
      const prefetched = prefetchQueueRef.current.get(key);
      if (prefetched) {
        prefetchQueueRef.current.delete(key);
        savePrefetchQueueToSession(currFingerprint, prefetchQueueRef.current);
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
        const inFlight = prefetchInFlightRef.current.get(key);
        if (inFlight) {
          const awaited = await inFlight;
          if (controller.signal.aborted) return;
          if (awaited) {
            prefetchQueueRef.current.delete(key);
            savePrefetchQueueToSession(currFingerprint, prefetchQueueRef.current);
            setDrillCheckResult(null);
            setDrillResp(awaited, syncLessonIds);
            recordTitle(syncLessonIds, awaited.title);
            return;
          }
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
          setTutorError(
            'The backend AI Coach service is temporarily waking up. Please retry in a moment.'
          );
          return;
        }

        const data = (await response.json()) as TutorResponse & { error?: string };
        if (controller.signal.aborted) return;
        if (!response.ok || data.error) {
          setTutorError(data.error || `AI Coding Coach returned HTTP ${response.status}.`);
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
        setTutorError(
          err instanceof Error
            ? `Failed to contact AI Coding Coach: ${err.message}`
            : 'Failed to contact AI Coding Coach.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsTutorLoading(false);
          setTutorLoadingMode(null);
          setTutorStatusText('');
        }
      }
    },
    [callTutorStream, latestCodeRef]
  );

  /**
   * Independent compiler-verified Predict-rustc quiz generator for the Mastery Center.
   */
  const generatePredictQuiz = useCallback(
    async (
      drillConfig: DrillConfig,
      previousTitles: string[] = []
    ): Promise<{ question: PredictQuestion | null; error: string | null }> => {
      const {
        activeLesson: lesson,
        rules: currRules,
        weakErrorCodes: weakCodes,
        learnerProgress: progress,
      } = ctxRef.current;

      predictAbortRef.current?.abort();
      const controller = new AbortController();
      predictAbortRef.current = controller;

      try {
        const primaryLessonId = drillConfig.lessonIds[0] ?? lesson.id;
        const response = await fetchTutorWithRetry(
          '/api/tutor',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              mode: 'predict-quiz',
              lessonId: primaryLessonId,
              code: '',
              compilerStderr: '',
              compilerStdout: '',
              previousDrillTitles: previousTitles.slice(-12),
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
          return {
            question: null,
            error: 'The backend AI Coach service is temporarily waking up. Please retry in a moment.',
          };
        }

        const data = (await response.json()) as TutorResponse & { error?: string };
        if (controller.signal.aborted) {
          return { question: null, error: null };
        }
        if (!response.ok || data.error) {
          return {
            question: null,
            error: data.error || `Quiz generator returned HTTP ${response.status}.`,
          };
        }
        if (!data.predictQuestion) {
          return {
            question: null,
            error: 'Quiz generator did not return a structured prediction question.',
          };
        }

        return {
          question: {
            ...data.predictQuestion,
            code: formatRustCode(data.predictQuestion.code),
          },
          error: null,
        };
      } catch (err) {
        if (controller.signal.aborted) {
          return { question: null, error: null };
        }
        return {
          question: null,
          error:
            err instanceof Error
              ? `Failed to generate quiz: ${err.message}`
              : 'Failed to generate quiz.',
        };
      }
    },
    []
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
