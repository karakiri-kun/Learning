import { useCallback, useEffect, useRef } from 'react';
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
  return `${lessonIds.join(',')}:${difficulty}:${skillFocus}:${mode}`;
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
  const prefetchQueueRef = useRef<Map<string, TutorResponse>>(
    loadPrefetchQueueFromSession(rulesFingerprint)
  );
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
    prefetchQueueRef.current.clear();
    savePrefetchQueueToSession(fingerprint, prefetchQueueRef.current);
  }, []);

  const takePrefetchedDrill = useCallback((key: string, fingerprint: string): TutorResponse | null => {
    const prefetched = prefetchQueueRef.current.get(key);
    if (!prefetched) return null;
    prefetchQueueRef.current.delete(key);
    savePrefetchQueueToSession(fingerprint, prefetchQueueRef.current);
    return prefetched;
  }, []);

  const awaitInFlightPrefetch = useCallback(
    async (key: string, fingerprint: string): Promise<TutorResponse | null> => {
      const inFlight = prefetchInFlightRef.current.get(key);
      if (!inFlight) return null;
      const awaited = await inFlight;
      if (awaited) {
        prefetchQueueRef.current.delete(key);
        savePrefetchQueueToSession(fingerprint, prefetchQueueRef.current);
      }
      return awaited;
    },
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
          activeFingerprintRef.current === expectedFingerprint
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
    generatePredictQuiz,
  };
}
