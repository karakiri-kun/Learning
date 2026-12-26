import { useCallback, useEffect, useRef } from 'react';
import { formatRustCode } from '../../utils/rustFormatter';
import { sanitizeLessonMetaIdList as sanitizeLessonIdList } from '../../data/lessonMetaIndex';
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
        rulesFingerprint: expectedFingerprint,
      } = ctxRef.current;

      const targetLessonIds = normalizeConfigLessonIds(drillConfig, lessonId);
      const combinedRecent = [
        ...new Set([
          ...targetLessonIds.flatMap((id) => recentMap[id] ?? []),
          ...extraExcludedTitles,
        ]),
      ].slice(-10);

      const promise: Promise<TutorResponse | null> = import(
        '../../data/mastery/camp/campCuratedCodingDrills'
      )
        .then(({ pickCuratedOfflineDrill, toOfflineTutorDrillResponse }) => {
          const offlineDrill = pickCuratedOfflineDrill({
            mode,
            lessonIds: targetLessonIds,
            skillFocus: drillConfig?.skillFocus,
            microSkillId: drillConfig?.microSkillId,
            excludedTitles: combinedRecent,
          });
          const result: TutorResponse = {
            ...toOfflineTutorDrillResponse(offlineDrill),
            starterCode: offlineDrill.starterCode
              ? formatRustCode(offlineDrill.starterCode)
              : undefined,
          };
          if (activeFingerprintRef.current === expectedFingerprint) {
            if (queue.size >= 16) {
              const oldest = queue.keys().next().value;
              if (oldest !== undefined) queue.delete(oldest);
            }
            queue.set(key, result);
            savePrefetchQueueToSession(expectedFingerprint, queue);
          }
          return result;
        })
        .catch(() => null)
        .finally(() => {
          prefetchInFlightRef.current.delete(key);
        });

      prefetchInFlightRef.current.set(key, promise);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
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
      const { activeLesson: lesson } = ctxRef.current;
      const targetLessonIds = normalizeConfigLessonIds(drillConfig, lesson.id);
      const excluded = new Set(previousTitles.map((t) => t.trim().toLowerCase()));
      const { MASTERY_PREDICT_BANK } = await import('../../data/masteryBank');

      const matching = MASTERY_PREDICT_BANK.filter((q) => {
        const inLesson = q.lessons.some((lid) => targetLessonIds.includes(lid));
        if (!inLesson) return false;
        if (drillConfig.microSkillId && q.microSkillId !== drillConfig.microSkillId) {
          return false;
        }
        if (drillConfig.skillFocus && drillConfig.skillFocus !== 'auto' && q.skillFocus !== drillConfig.skillFocus) {
          return false;
        }
        return true;
      });

      const lessonPool =
        matching.length > 0
          ? matching
          : MASTERY_PREDICT_BANK.filter((q) =>
              q.lessons.some((lid) => targetLessonIds.includes(lid))
            );
      const pool = lessonPool.length > 0 ? lessonPool : MASTERY_PREDICT_BANK;
      const unseen = pool.filter((q) => !excluded.has(q.title.trim().toLowerCase()));
      const candidates = unseen.length > 0 ? unseen : pool;
      const picked = candidates[Math.floor(Math.random() * candidates.length)];

      if (!picked) {
        return {
          question: null,
          error: 'No curated prediction questions are available for this lesson.',
        };
      }

      return {
        question: {
          ...picked,
          code: formatRustCode(picked.code),
        },
        error: null,
      };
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
