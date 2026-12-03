import { useCallback, useEffect, useRef } from 'react';
import { gatewayFetch } from '../../utils/apiGateway';
import { formatRustCode } from '../../utils/rustFormatter';
import { fetchTutorWithRetry } from '../../utils/tutorClientResilience';
import { sanitizeLessonIdList } from '../../data/lessonRegistry';
import type {
  CurriculumRules,
  DrillConfig,
  LearnerProgressContext,
  LessonSpec,
  PredictQuestion,
  TutorResponse,
} from '../../types/workbench';

const PREFETCH_SESSION_KEY = 'rbw.prefetchQueue.v3';

export function normalizeConfigLessonIds(
  drillConfig: DrillConfig | undefined,
  fallbackLessonId: number
): number[] {
  return sanitizeLessonIdList(drillConfig?.lessonIds, fallbackLessonId);
}

export function buildDrillConfigPrefetchKey(
  fallbackLessonId: number,
  mode: 'scratch-challenge' | 'fix-bug',
  drillConfig?: DrillConfig
): string {
  const lessonIds = normalizeConfigLessonIds(drillConfig, fallbackLessonId);
  const difficulty = drillConfig?.difficulty ?? 'standard';
  const skillFocus = drillConfig?.skillFocus ?? 'auto';
  const microSkillSuffix = drillConfig?.microSkillId ? `:${drillConfig.microSkillId}` : '';
  return `${lessonIds.join(',')}:${difficulty}:${skillFocus}:${mode}${microSkillSuffix}`;
}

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

interface UseDrillPrefetchAndQuizParams {
  activeLesson: LessonSpec;
  rules: CurriculumRules;
  rulesFingerprint: string;
  weakErrorCodes: string[];
  errorCountsByLesson: Record<number, Record<string, number>>;
  recentDrillTitlesByLesson: Record<number, string[]>;
  learnerProgress: LearnerProgressContext;
}

export function useDrillPrefetchAndQuiz({
  activeLesson,
  rules,
  rulesFingerprint,
  weakErrorCodes,
  errorCountsByLesson,
  recentDrillTitlesByLesson,
  learnerProgress,
}: UseDrillPrefetchAndQuizParams) {
  const prefetchAbortRef = useRef<AbortController | null>(null);
  const predictAbortRef = useRef<AbortController | null>(null);
  const prefetchQueueRef = useRef<Map<string, TutorResponse> | null>(null);
  const getPrefetchQueue = (): Map<string, TutorResponse> => {
    if (!prefetchQueueRef.current) {
      prefetchQueueRef.current = loadPrefetchQueueFromSession(rulesFingerprint);
    }
    return prefetchQueueRef.current;
  };
  const prefetchInFlightRef = useRef<Map<string, Promise<TutorResponse | null>>>(new Map());
  const activeFingerprintRef = useRef<string>(rulesFingerprint);
  activeFingerprintRef.current = rulesFingerprint;

  const ctxRef = useRef({
    activeLesson,
    rules,
    rulesFingerprint,
    weakErrorCodes,
    errorCountsByLesson,
    recentDrillTitlesByLesson,
    learnerProgress,
  });
  ctxRef.current = {
    activeLesson,
    rules,
    rulesFingerprint,
    weakErrorCodes,
    errorCountsByLesson,
    recentDrillTitlesByLesson,
    learnerProgress,
  };

  useEffect(() => {
    return () => {
      prefetchAbortRef.current?.abort();
      predictAbortRef.current?.abort();
    };
  }, []);

  const clearPrefetchQueue = useCallback((fingerprint: string) => {
    prefetchAbortRef.current?.abort();
    prefetchAbortRef.current = null;
    prefetchInFlightRef.current.clear();
    const queue = getPrefetchQueue();
    queue.clear();
    savePrefetchQueueToSession(fingerprint, queue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const abortInFlightPrefetch = useCallback(() => {
    prefetchAbortRef.current?.abort();
    prefetchAbortRef.current = null;
    prefetchInFlightRef.current.clear();
  }, []);

  const takePrefetchedDrill = useCallback((key: string, fingerprint: string): TutorResponse | null => {
    const queue = getPrefetchQueue();
    const prefetched = queue.get(key);
    if (!prefetched) return null;
    queue.delete(key);
    savePrefetchQueueToSession(fingerprint, queue);
    return prefetched;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const awaitInFlightPrefetch = useCallback(
    async (key: string, fingerprint: string): Promise<TutorResponse | null> => {
      const inFlight = prefetchInFlightRef.current.get(key);
      if (!inFlight) return null;
      const awaited = await inFlight;
      if (awaited) {
        const queue = getPrefetchQueue();
        queue.delete(key);
        savePrefetchQueueToSession(fingerprint, queue);
      }
      return awaited;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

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
        const response = await gatewayFetch(
          '/api/tutor',
          {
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
          },
          {
            expectedContentType: 'application/json',
            retryDelaysMs: [],
            timeoutMs: 12_000,
          }
        );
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
      const queue = getPrefetchQueue();
      const key = buildDrillConfigPrefetchKey(lessonId, mode, drillConfig);
      if (queue.has(key) || prefetchInFlightRef.current.has(key)) {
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
          activeFingerprintRef.current === expectedFingerprint
        ) {
          const activeQueue = getPrefetchQueue();
          if (activeQueue.size >= 16) {
            const oldest = activeQueue.keys().next().value;
            if (oldest !== undefined) activeQueue.delete(oldest);
          }
          activeQueue.set(key, result);
          savePrefetchQueueToSession(expectedFingerprint, activeQueue);
        }
        return result;
      });
      prefetchInFlightRef.current.set(key, promise);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fetchDrillFromServer]
  );

  const prefetchSingleDrill = useCallback(
    (mode: 'scratch-challenge' | 'fix-bug', drillConfig?: DrillConfig) => {
      prefetchDrill(ctxRef.current.activeLesson.id, mode, drillConfig);
    },
    [prefetchDrill]
  );

  const generatePredictQuiz = useCallback(
    async (
      drillConfig: DrillConfig,
      previousTitles: string[] = []
    ): Promise<{ question: PredictQuestion | null; error: string | null }> => {
      const {
        activeLesson: lesson,
        rules: currRules,
        weakErrorCodes: activeWeakCodes,
        errorCountsByLesson: errMap,
        learnerProgress: progress,
      } = ctxRef.current;

      predictAbortRef.current?.abort();
      const controller = new AbortController();
      predictAbortRef.current = controller;

      try {
        const targetLessonIds = normalizeConfigLessonIds(drillConfig, lesson.id);
        const primaryLessonId = targetLessonIds[0] ?? lesson.id;
        const aggregatedErrors: Record<string, number> = {};
        for (const lid of targetLessonIds) {
          const counts = errMap[lid] ?? {};
          for (const [code, cnt] of Object.entries(counts)) {
            aggregatedErrors[code] = (aggregatedErrors[code] ?? 0) + cnt;
          }
        }
        const scopedWeakCodes = Object.entries(aggregatedErrors)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([c]) => c);
        const weakCodes = scopedWeakCodes.length > 0 ? scopedWeakCodes : activeWeakCodes;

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
              previousDrillTitles: previousTitles.slice(-18),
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
            error:
              'The backend AI Coach service is temporarily waking up. Please retry in a moment.',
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
    prefetchSingleDrill,
    takePrefetchedDrill,
    awaitInFlightPrefetch,
    clearPrefetchQueue,
    abortInFlightPrefetch,
    generatePredictQuiz,
  };
}
