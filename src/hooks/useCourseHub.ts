import { useCallback, useMemo } from 'react';
import {
  getCourseById,
  isValidCourseId,
  PROBABILITY_MODULE_IDS,
} from '../data/courseCatalog';
import type { CourseId, MathCourseProgress } from '../types/course';
import { useDebouncedLocalStorage } from './useDebouncedStorage';

export const COURSE_HUB_STORAGE_KEYS = {
  activeCourseId: 'rbw.activeCourseId.v1',
  probabilityProgress: 'rbw.courseProgress.probability.v1',
} as const;

export const DEFAULT_PROBABILITY_PROGRESS: MathCourseProgress = {
  activeModuleId: PROBABILITY_MODULE_IDS[0] ?? 'prob-m1',
  completedProblemIds: [],
  passedTrapIds: [],
  attemptsByItemId: {},
};

const VALID_PROBABILITY_MODULE_IDS = new Set<string>(PROBABILITY_MODULE_IDS);

function parseStoredCourseId(raw: unknown): CourseId {
  return isValidCourseId(raw) ? raw : 'rust';
}

function parseStoredMathProgress(raw: unknown): MathCourseProgress {
  if (!raw || typeof raw !== 'object') return DEFAULT_PROBABILITY_PROGRESS;
  const obj = raw as Record<string, unknown>;
  const activeModuleId =
    typeof obj.activeModuleId === 'string' && VALID_PROBABILITY_MODULE_IDS.has(obj.activeModuleId)
      ? obj.activeModuleId
      : DEFAULT_PROBABILITY_PROGRESS.activeModuleId;

  const completedProblemIds = Array.isArray(obj.completedProblemIds)
    ? [...new Set(obj.completedProblemIds.filter((v): v is string => typeof v === 'string'))]
    : [];

  const passedTrapIds = Array.isArray(obj.passedTrapIds)
    ? [...new Set(obj.passedTrapIds.filter((v): v is string => typeof v === 'string'))]
    : [];

  const attemptsByItemId: Record<string, number> = {};
  if (obj.attemptsByItemId && typeof obj.attemptsByItemId === 'object') {
    for (const [k, v] of Object.entries(obj.attemptsByItemId as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        attemptsByItemId[k] = Math.floor(v);
      }
    }
  }

  return {
    activeModuleId,
    completedProblemIds,
    passedTrapIds,
    attemptsByItemId,
  };
}

export function useCourseHub() {
  const [activeCourseId, setActiveCourseId] = useDebouncedLocalStorage<CourseId>(
    COURSE_HUB_STORAGE_KEYS.activeCourseId,
    'rust',
    { delayMs: 80, parse: parseStoredCourseId }
  );

  const [probabilityProgress, setProbabilityProgress] =
    useDebouncedLocalStorage<MathCourseProgress>(
      COURSE_HUB_STORAGE_KEYS.probabilityProgress,
      DEFAULT_PROBABILITY_PROGRESS,
      { delayMs: 120, parse: parseStoredMathProgress }
    );

  const activeCourse = useMemo(() => getCourseById(activeCourseId), [activeCourseId]);

  const selectCourse = useCallback(
    (nextCourseId: CourseId) => {
      if (!isValidCourseId(nextCourseId)) return;
      setActiveCourseId(nextCourseId);
    },
    [setActiveCourseId]
  );

  const selectProbabilityModule = useCallback(
    (moduleId: string) => {
      setProbabilityProgress((prev) =>
        prev.activeModuleId === moduleId ? prev : { ...prev, activeModuleId: moduleId }
      );
    },
    [setProbabilityProgress]
  );

  const markProbabilityProblemPassed = useCallback(
    (problemId: string) => {
      setProbabilityProgress((prev) =>
        prev.completedProblemIds.includes(problemId)
          ? prev
          : { ...prev, completedProblemIds: [...prev.completedProblemIds, problemId] }
      );
    },
    [setProbabilityProgress]
  );

  const markProbabilityTrapPassed = useCallback(
    (trapId: string) => {
      setProbabilityProgress((prev) =>
        prev.passedTrapIds.includes(trapId)
          ? prev
          : { ...prev, passedTrapIds: [...prev.passedTrapIds, trapId] }
      );
    },
    [setProbabilityProgress]
  );

  const recordProbabilityAttempt = useCallback(
    (itemId: string) => {
      setProbabilityProgress((prev) => ({
        ...prev,
        attemptsByItemId: {
          ...prev.attemptsByItemId,
          [itemId]: (prev.attemptsByItemId[itemId] ?? 0) + 1,
        },
      }));
    },
    [setProbabilityProgress]
  );

  const applyMergedCloudCourseState = useCallback(
    (merged: {
      activeCourseId?: CourseId;
      probabilityProgress?: MathCourseProgress;
    }) => {
      if (merged.probabilityProgress) {
        const clean = parseStoredMathProgress(merged.probabilityProgress);
        setProbabilityProgress((prev) => {
          const attemptsByItemId: Record<string, number> = { ...prev.attemptsByItemId };
          for (const [k, v] of Object.entries(clean.attemptsByItemId)) {
            attemptsByItemId[k] = Math.max(attemptsByItemId[k] ?? 0, v);
          }
          return {
            activeModuleId: clean.activeModuleId || prev.activeModuleId,
            completedProblemIds: [
              ...new Set([...prev.completedProblemIds, ...clean.completedProblemIds]),
            ],
            passedTrapIds: [...new Set([...prev.passedTrapIds, ...clean.passedTrapIds])],
            attemptsByItemId,
          };
        });
      }
      if (merged.activeCourseId && isValidCourseId(merged.activeCourseId)) {
        setActiveCourseId((prev) => prev || merged.activeCourseId!);
      }
    },
    [setActiveCourseId, setProbabilityProgress]
  );

  const resetMathProgress = useCallback(() => {
    setProbabilityProgress(DEFAULT_PROBABILITY_PROGRESS);
  }, [setProbabilityProgress]);

  return {
    activeCourseId,
    activeCourse,
    selectCourse,
    probabilityProgress,
    selectProbabilityModule,
    markProbabilityProblemPassed,
    markProbabilityTrapPassed,
    recordProbabilityAttempt,
    applyMergedCloudCourseState,
    resetMathProgress,
  };
}
