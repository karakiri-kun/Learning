import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCourseById, isValidCourseId } from '../data/courseSummaryCatalog';
import { MATH_COURSE_IDS } from '../data/courses/mathCourseMeta';
import type {
  CourseId,
  MathConfidenceRating,
  MathCourseId,
  MathCourseProgress,
  MathCramMilestoneField,
  MathMasteryTier,
} from '../types/course';
import { useDebouncedLocalStorage } from './useDebouncedStorage';
import {
  ENROLLED_COURSES_STORAGE_KEY,
  mergeEnrolledCourseIds,
  readStoredRustCompletedLessons,
  resolveInitialEnrolledCourseIds,
  sanitizeEnrolledCourseIds,
} from '../utils/courseEnrollment';
import {
  MATH_COURSE_PROGRESS_SPECS,
  MATH_PROGRESS_SPEC_BY_COURSE,
  mergeMathCourseProgress,
  parseMathCourseProgressOrFallback,
  type CloudMathProgressBundle,
} from '../utils/math/mathProgressMerge';

export type ActiveMathCourseId = MathCourseId;

export interface MathLaunchIntent {
  courseId: ActiveMathCourseId;
  moduleId: string;
  itemKind?: 'problem' | 'trap';
  itemId?: string;
  seq: number;
}

const COURSE_HUB_STORAGE_KEYS = {
  activeCourseId: 'rbw.activeCourseId.v1',
  probabilityProgress: MATH_PROGRESS_SPEC_BY_COURSE.probability.storageKey,
  signalsProgress: MATH_PROGRESS_SPEC_BY_COURSE['signals-systems'].storageKey,
  linalgProgress: MATH_PROGRESS_SPEC_BY_COURSE['linear-algebra'].storageKey,
  ieee754Progress: MATH_PROGRESS_SPEC_BY_COURSE.ieee754.storageKey,
} as const;

export const DEFAULT_PROBABILITY_PROGRESS =
  MATH_PROGRESS_SPEC_BY_COURSE.probability.defaultProgress;
export const DEFAULT_SIGNALS_PROGRESS =
  MATH_PROGRESS_SPEC_BY_COURSE['signals-systems'].defaultProgress;
export const DEFAULT_LINALG_PROGRESS =
  MATH_PROGRESS_SPEC_BY_COURSE['linear-algebra'].defaultProgress;
export const DEFAULT_IEEE754_PROGRESS =
  MATH_PROGRESS_SPEC_BY_COURSE.ieee754.defaultProgress;

function parseStoredCourseId(raw: unknown): CourseId {
  return isValidCourseId(raw) ? raw : 'rust';
}

function loadInitialMathProgressMap(): Record<MathCourseId, MathCourseProgress> {
  const map = {} as Record<MathCourseId, MathCourseProgress>;
  for (const courseId of MATH_COURSE_IDS) {
    const spec = MATH_PROGRESS_SPEC_BY_COURSE[courseId];
    if (typeof window === 'undefined') {
      map[courseId] = spec.defaultProgress;
      continue;
    }
    try {
      const raw = window.localStorage.getItem(spec.storageKey);
      map[courseId] = raw ? parseMathCourseProgressOrFallback(JSON.parse(raw), courseId) : spec.defaultProgress;
    } catch {
      map[courseId] = spec.defaultProgress;
    }
  }
  return map;
}

export function useCourseHub() {
  const [activeCourseId, setActiveCourseId] = useDebouncedLocalStorage<CourseId>(
    COURSE_HUB_STORAGE_KEYS.activeCourseId,
    'rust',
    { delayMs: 150, parse: parseStoredCourseId }
  );

  const [mathProgressByCourse, setMathProgressByCourse] = useState<
    Record<MathCourseId, MathCourseProgress>
  >(loadInitialMathProgressMap);
  const [enrolledCourseIds, setEnrolledCourseIds] = useState<CourseId[]>(() => {
    if (typeof window === 'undefined') return [];
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(ENROLLED_COURSES_STORAGE_KEY);
    } catch {
      raw = null;
    }
    return resolveInitialEnrolledCourseIds(raw, readStoredRustCompletedLessons(), mathProgressByCourse);
  });

  const persistEnrolledCourseIds = useCallback((next: readonly CourseId[]) => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(ENROLLED_COURSES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota / private mode errors
    }
  }, []);

  const enrollCourse = useCallback(
    (courseId: CourseId) => {
      if (!isValidCourseId(courseId)) return;
      setEnrolledCourseIds((prev) => {
        if (prev.includes(courseId)) return prev;
        const next = [...prev, courseId];
        persistEnrolledCourseIds(next);
        return next;
      });
    },
    [persistEnrolledCourseIds]
  );

  const unenrollCourse = useCallback(
    (courseId: CourseId) => {
      setEnrolledCourseIds((prev) => {
        if (!prev.includes(courseId)) return prev;
        const next = prev.filter((id) => id !== courseId);
        persistEnrolledCourseIds(next);
        return next;
      });
    },
    [persistEnrolledCourseIds]
  );

  const isCourseEnrolled = useCallback(
    (courseId: CourseId) => enrolledCourseIds.includes(courseId),
    [enrolledCourseIds]
  );
  const dirtyCoursesRef = useRef<Set<MathCourseId>>(new Set());
  const flushTimerRef = useRef<number | null>(null);

  const schedulePersistMathProgress = useCallback(
    (nextMap: Record<MathCourseId, MathCourseProgress>, touched: readonly MathCourseId[]) => {
      if (typeof window === 'undefined') return;
      for (const cid of touched) dirtyCoursesRef.current.add(cid);
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
      }
      flushTimerRef.current = window.setTimeout(() => {
        flushTimerRef.current = null;
        for (const cid of dirtyCoursesRef.current) {
          const spec = MATH_PROGRESS_SPEC_BY_COURSE[cid];
          try {
            window.localStorage.setItem(spec.storageKey, JSON.stringify(nextMap[cid]));
          } catch {
            // ignore storage quota / private mode errors
          }
        }
        dirtyCoursesRef.current.clear();
      }, 120);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (flushTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(flushTimerRef.current);
      }
    };
  }, []);

  const [mathLaunchIntent, setMathLaunchIntent] = useState<MathLaunchIntent | null>(null);
  const activeCourse = useMemo(() => getCourseById(activeCourseId), [activeCourseId]);

  const selectCourse = useCallback(
    (nextCourseId: CourseId) => {
      if (!isValidCourseId(nextCourseId)) return;
      setActiveCourseId(nextCourseId);
      enrollCourse(nextCourseId);
    },
    [enrollCourse, setActiveCourseId]
  );

  const updateMathCourse = useCallback(
    (courseId: ActiveMathCourseId, updater: (prev: MathCourseProgress) => MathCourseProgress) => {
      setMathProgressByCourse((prevMap) => {
        const prevCourse = prevMap[courseId];
        const nextCourse = updater(prevCourse);
        if (nextCourse === prevCourse) return prevMap;
        const nextMap = { ...prevMap, [courseId]: nextCourse };
        schedulePersistMathProgress(nextMap, [courseId]);
        return nextMap;
      });
    },
    [schedulePersistMathProgress]
  );

  const selectMathModule = useCallback(
    (courseId: ActiveMathCourseId, moduleId: string) => {
      updateMathCourse(courseId, (prev) =>
        prev.activeModuleId === moduleId ? prev : { ...prev, activeModuleId: moduleId }
      );
    },
    [updateMathCourse]
  );

  const markMathProblemPassed = useCallback(
    (courseId: ActiveMathCourseId, problemId: string, tier: MathMasteryTier = 'verified') => {
      void Promise.all([
        import('../utils/fsrs/fsrsGradeMapper'),
        import('../utils/fsrs/fsrsRuntime'),
      ])
        .then(([{ deriveMathFsrsRating }, { recordFsrsReviewEvent }]) => {
          recordFsrsReviewEvent({
            courseId,
            itemId: problemId,
            rating: deriveMathFsrsRating({ passed: true, tier }),
          });
        })
        .catch(() => {});
      updateMathCourse(courseId, (prev) => {
        const alreadyCompleted = prev.completedProblemIds.includes(problemId);
        const existingTier = prev.masteryTierByItemId?.[problemId];
        // Never downgrade a verified mastery back to assisted
        const nextTier: MathMasteryTier =
          existingTier === 'verified' || tier === 'verified' ? 'verified' : 'assisted';
        if (alreadyCompleted && existingTier === nextTier) return prev;
        return {
          ...prev,
          completedProblemIds: alreadyCompleted
            ? prev.completedProblemIds
            : [...prev.completedProblemIds, problemId],
          masteryTierByItemId: {
            ...(prev.masteryTierByItemId ?? {}),
            [problemId]: nextTier,
          },
        };
      });
    },
    [updateMathCourse]
  );

  const markMathTrapPassed = useCallback(
    (courseId: ActiveMathCourseId, trapId: string, tier: MathMasteryTier = 'verified') => {
      void Promise.all([
        import('../utils/fsrs/fsrsGradeMapper'),
        import('../utils/fsrs/fsrsRuntime'),
      ])
        .then(([{ deriveMathFsrsRating }, { recordFsrsReviewEvent }]) => {
          recordFsrsReviewEvent({
            courseId,
            itemId: trapId,
            rating: deriveMathFsrsRating({ passed: true, tier }),
          });
        })
        .catch(() => {});
      updateMathCourse(courseId, (prev) => {
        const alreadyPassed = prev.passedTrapIds.includes(trapId);
        const existingTier = prev.masteryTierByItemId?.[trapId];
        const nextTier: MathMasteryTier =
          existingTier === 'verified' || tier === 'verified' ? 'verified' : 'assisted';
        if (alreadyPassed && existingTier === nextTier) return prev;
        return {
          ...prev,
          passedTrapIds: alreadyPassed ? prev.passedTrapIds : [...prev.passedTrapIds, trapId],
          masteryTierByItemId: {
            ...(prev.masteryTierByItemId ?? {}),
            [trapId]: nextTier,
          },
        };
      });
    },
    [updateMathCourse]
  );

  const setMathItemConfidence = useCallback(
    (courseId: ActiveMathCourseId, itemId: string, rating: MathConfidenceRating) => {
      updateMathCourse(courseId, (prev) => {
        const tier = prev.masteryTierByItemId?.[itemId];
        void Promise.all([
          import('../utils/fsrs/fsrsGradeMapper'),
          import('../utils/fsrs/fsrsRuntime'),
        ])
          .then(([{ deriveMathFsrsRating }, { recordFsrsReviewEvent }]) => {
            recordFsrsReviewEvent({
              courseId,
              itemId,
              rating: deriveMathFsrsRating({ passed: true, tier, confidence: rating }),
              force: true,
            });
          })
          .catch(() => {});
        return {
          ...prev,
          confidenceByItemId: {
            ...(prev.confidenceByItemId ?? {}),
            [itemId]: rating,
          },
        };
      });
    },
    [updateMathCourse]
  );

  const markMathCramMilestone = useCallback(
    (courseId: ActiveMathCourseId, field: MathCramMilestoneField, milestoneId: string) => {
      updateMathCourse(courseId, (prev) => {
        const current = prev[field] ?? [];
        if (current.includes(milestoneId)) return prev;
        return { ...prev, [field]: [...current, milestoneId] };
      });
    },
    [updateMathCourse]
  );

  const recordMathAttempt = useCallback(
    (courseId: ActiveMathCourseId, itemId: string) => {
      updateMathCourse(courseId, (prev) => ({
        ...prev,
        attemptsByItemId: {
          ...prev.attemptsByItemId,
          [itemId]: (prev.attemptsByItemId[itemId] ?? 0) + 1,
        },
      }));
    },
    [updateMathCourse]
  );

  const launchMathModuleItem = useCallback(
    (intent: Omit<MathLaunchIntent, 'seq'>) => {
      selectMathModule(intent.courseId, intent.moduleId);
      setMathLaunchIntent({ ...intent, seq: Date.now() });
    },
    [selectMathModule]
  );

  const clearMathLaunchIntent = useCallback(() => {
    setMathLaunchIntent(null);
  }, []);

  // Backward-compatible bound aliases
  const syncCoursesFromBundle = useCallback(
    (
      payload: {
        activeCourseId?: CourseId;
        enrolledCourseIds?: CourseId[];
        mathProgress?: CloudMathProgressBundle;
        probabilityProgress?: MathCourseProgress;
        signalsProgress?: MathCourseProgress;
        linalgProgress?: MathCourseProgress;
        ieee754Progress?: MathCourseProgress;
      },
      mode: 'merge' | 'replace'
    ) => {
      const legacyByCourse: Partial<Record<MathCourseId, MathCourseProgress | undefined>> = {
        probability: payload.probabilityProgress,
        'signals-systems': payload.signalsProgress,
        'linear-algebra': payload.linalgProgress,
        ieee754: payload.ieee754Progress,
      };
      const incomingByCourse: Partial<Record<MathCourseId, MathCourseProgress | undefined>> = {};
      const bundleMap = payload.mathProgress as Record<string, MathCourseProgress | undefined> | undefined;
      for (const spec of MATH_COURSE_PROGRESS_SPECS) {
        let fromBundle = payload.mathProgress?.[spec.bundleKey];
        if (!fromBundle && spec.aliasBundleKeys && bundleMap) {
          for (const alias of spec.aliasBundleKeys) {
            if (bundleMap[alias]) {
              fromBundle = bundleMap[alias];
              break;
            }
          }
        }
        incomingByCourse[spec.courseId] = fromBundle ?? legacyByCourse[spec.courseId];
      }
      const touched: MathCourseId[] = [];
      setMathProgressByCourse((prevMap) => {
        const nextMap = { ...prevMap };
        for (const courseId of MATH_COURSE_IDS) {
          const incoming = incomingByCourse[courseId];
          if (!incoming) continue;
          const spec = MATH_PROGRESS_SPEC_BY_COURSE[courseId];
          const parsed = parseMathCourseProgressOrFallback(incoming, courseId);
          nextMap[courseId] =
            mode === 'replace'
              ? parsed
              : mergeMathCourseProgress(
                  prevMap[courseId],
                  parsed,
                  spec.validModuleSet,
                  spec.defaultModuleId
                ) ?? parsed;
          touched.push(courseId);
        }
        if (touched.length > 0) {
          schedulePersistMathProgress(nextMap, touched);
          return nextMap;
        }
        return prevMap;
      });
      if (payload.activeCourseId && isValidCourseId(payload.activeCourseId)) {
        setActiveCourseId(
          mode === 'replace' ? payload.activeCourseId : (prev) => prev || payload.activeCourseId!
        );
      }
      if (Array.isArray(payload.enrolledCourseIds)) {
        const incoming = sanitizeEnrolledCourseIds(payload.enrolledCourseIds);
        setEnrolledCourseIds((prev) => {
          const next = mode === 'replace' ? incoming : mergeEnrolledCourseIds(prev, incoming);
          persistEnrolledCourseIds(next);
          return next;
        });
      }
    },
    [persistEnrolledCourseIds, schedulePersistMathProgress, setActiveCourseId]
  );

  const applyMergedCloudCourseState = useCallback(
    (merged: Parameters<typeof syncCoursesFromBundle>[0]) =>
      syncCoursesFromBundle(merged, 'merge'),
    [syncCoursesFromBundle]
  );

  const applyImportedCourseState = useCallback(
    (imported: Parameters<typeof syncCoursesFromBundle>[0]) =>
      syncCoursesFromBundle(imported, 'replace'),
    [syncCoursesFromBundle]
  );

  const resetMathProgress = useCallback(() => {
    const nextMap = {} as Record<MathCourseId, MathCourseProgress>;
    for (const courseId of MATH_COURSE_IDS) {
      nextMap[courseId] = MATH_PROGRESS_SPEC_BY_COURSE[courseId].defaultProgress;
    }
    setMathProgressByCourse(nextMap);
    schedulePersistMathProgress(nextMap, MATH_COURSE_IDS);
    setMathLaunchIntent(null);
  }, [schedulePersistMathProgress]);

  return useMemo(
    () => ({
      activeCourseId,
      activeCourse,
      selectCourse,
      enrolledCourseIds,
      enrollCourse,
      unenrollCourse,
      isCourseEnrolled,
      mathProgressByCourse,
      selectMathModule,
      markMathProblemPassed,
      markMathTrapPassed,
      setMathItemConfidence,
      markMathCramMilestone,
      recordMathAttempt,
      mathLaunchIntent,
      launchMathModuleItem,
      clearMathLaunchIntent,
      probabilityProgress: mathProgressByCourse.probability,
      signalsProgress: mathProgressByCourse['signals-systems'],
      linalgProgress: mathProgressByCourse['linear-algebra'],
      ieee754Progress: mathProgressByCourse.ieee754,
      applyMergedCloudCourseState,
      applyImportedCourseState,
      resetMathProgress,
    }),
    [
      activeCourseId,
      activeCourse,
      selectCourse,
      enrolledCourseIds,
      enrollCourse,
      unenrollCourse,
      isCourseEnrolled,
      mathProgressByCourse,
      selectMathModule,
      markMathProblemPassed,
      markMathTrapPassed,
      setMathItemConfidence,
      markMathCramMilestone,
      recordMathAttempt,
      mathLaunchIntent,
      launchMathModuleItem,
      clearMathLaunchIntent,
      applyMergedCloudCourseState,
      applyImportedCourseState,
      resetMathProgress,
    ]
  );
}
