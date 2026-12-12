import { useCallback, useMemo, useState } from 'react';
import { getCourseById, isValidCourseId } from '../data/courseCatalog';
import { MATH_COURSE_IDS } from '../data/courses/mathCourses';
import type {
  CourseId,
  MathConfidenceRating,
  MathCourseId,
  MathCourseProgress,
  MathCramMilestoneField,
  MathMasteryTier,
} from '../types/course';
import { useDebouncedLocalStorage } from './useDebouncedStorage';
import { deriveMathFsrsRating } from '../utils/fsrs/fsrsGradeMapper';
import { recordFsrsReviewEvent } from '../utils/fsrs/fsrsRuntime';
import {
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

export const COURSE_HUB_STORAGE_KEYS = {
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

const parseProb = (raw: unknown) => parseMathCourseProgressOrFallback(raw, 'probability');
const parseSignals = (raw: unknown) => parseMathCourseProgressOrFallback(raw, 'signals-systems');
const parseLinalg = (raw: unknown) => parseMathCourseProgressOrFallback(raw, 'linear-algebra');
const parseIeee = (raw: unknown) => parseMathCourseProgressOrFallback(raw, 'ieee754');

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
      { delayMs: 120, parse: parseProb }
    );

  const [signalsProgress, setSignalsProgress] =
    useDebouncedLocalStorage<MathCourseProgress>(
      COURSE_HUB_STORAGE_KEYS.signalsProgress,
      DEFAULT_SIGNALS_PROGRESS,
      { delayMs: 120, parse: parseSignals }
    );

  const [linalgProgress, setLinalgProgress] =
    useDebouncedLocalStorage<MathCourseProgress>(
      COURSE_HUB_STORAGE_KEYS.linalgProgress,
      DEFAULT_LINALG_PROGRESS,
      { delayMs: 120, parse: parseLinalg }
    );

  const [ieee754Progress, setIeee754Progress] =
    useDebouncedLocalStorage<MathCourseProgress>(
      COURSE_HUB_STORAGE_KEYS.ieee754Progress,
      DEFAULT_IEEE754_PROGRESS,
      { delayMs: 120, parse: parseIeee }
    );

  const [mathLaunchIntent, setMathLaunchIntent] = useState<MathLaunchIntent | null>(null);
  const activeCourse = useMemo(() => getCourseById(activeCourseId), [activeCourseId]);

  const mathProgressByCourse = useMemo<Record<MathCourseId, MathCourseProgress>>(
    () => ({
      probability: probabilityProgress,
      'signals-systems': signalsProgress,
      'linear-algebra': linalgProgress,
      ieee754: ieee754Progress,
    }),
    [probabilityProgress, signalsProgress, linalgProgress, ieee754Progress]
  );

  const settersByCourse = useMemo(
    () =>
      ({
        probability: setProbabilityProgress,
        'signals-systems': setSignalsProgress,
        'linear-algebra': setLinalgProgress,
        ieee754: setIeee754Progress,
      }) as const,
    [setProbabilityProgress, setSignalsProgress, setLinalgProgress, setIeee754Progress]
  );

  const selectCourse = useCallback(
    (nextCourseId: CourseId) => {
      if (!isValidCourseId(nextCourseId)) return;
      setActiveCourseId(nextCourseId);
    },
    [setActiveCourseId]
  );

  const updateMathCourse = useCallback(
    (courseId: ActiveMathCourseId, updater: (prev: MathCourseProgress) => MathCourseProgress) => {
      settersByCourse[courseId](updater);
    },
    [settersByCourse]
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
      recordFsrsReviewEvent({
        courseId,
        itemId: problemId,
        rating: deriveMathFsrsRating({ passed: true, tier }),
      });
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
      recordFsrsReviewEvent({
        courseId,
        itemId: trapId,
        rating: deriveMathFsrsRating({ passed: true, tier }),
      });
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
        recordFsrsReviewEvent({
          courseId,
          itemId,
          rating: deriveMathFsrsRating({ passed: true, tier, confidence: rating }),
          force: true,
        });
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
  const selectProbabilityModule = useCallback(
    (moduleId: string) => selectMathModule('probability', moduleId),
    [selectMathModule]
  );
  const markProbabilityProblemPassed = useCallback(
    (problemId: string) => markMathProblemPassed('probability', problemId),
    [markMathProblemPassed]
  );
  const markProbabilityTrapPassed = useCallback(
    (trapId: string) => markMathTrapPassed('probability', trapId),
    [markMathTrapPassed]
  );
  const recordProbabilityAttempt = useCallback(
    (itemId: string) => recordMathAttempt('probability', itemId),
    [recordMathAttempt]
  );

  const selectSignalsModule = useCallback(
    (moduleId: string) => selectMathModule('signals-systems', moduleId),
    [selectMathModule]
  );
  const markSignalsProblemPassed = useCallback(
    (problemId: string) => markMathProblemPassed('signals-systems', problemId),
    [markMathProblemPassed]
  );
  const markSignalsTrapPassed = useCallback(
    (trapId: string) => markMathTrapPassed('signals-systems', trapId),
    [markMathTrapPassed]
  );
  const recordSignalsAttempt = useCallback(
    (itemId: string) => recordMathAttempt('signals-systems', itemId),
    [recordMathAttempt]
  );

  const syncCoursesFromBundle = useCallback(
    (
      payload: {
        activeCourseId?: CourseId;
        mathProgress?: CloudMathProgressBundle;
        probabilityProgress?: MathCourseProgress;
        signalsProgress?: MathCourseProgress;
        linalgProgress?: MathCourseProgress;
        ieee754Progress?: MathCourseProgress;
      },
      mode: 'merge' | 'replace'
    ) => {
      const incomingByCourse: Partial<Record<MathCourseId, MathCourseProgress | undefined>> = {
        probability: payload.mathProgress?.probability ?? payload.probabilityProgress,
        'signals-systems': payload.mathProgress?.signals ?? payload.signalsProgress,
        'linear-algebra': payload.mathProgress?.['linear-algebra'] ?? payload.linalgProgress,
        ieee754: payload.mathProgress?.ieee754 ?? payload.ieee754Progress,
      };
      for (const courseId of MATH_COURSE_IDS) {
        const incoming = incomingByCourse[courseId];
        if (!incoming) continue;
        const spec = MATH_PROGRESS_SPEC_BY_COURSE[courseId];
        const parsed = parseMathCourseProgressOrFallback(incoming, courseId);
        if (mode === 'replace') {
          settersByCourse[courseId](parsed);
        } else {
          settersByCourse[courseId](
            (prev) =>
              mergeMathCourseProgress(prev, parsed, spec.validModuleSet, spec.defaultModuleId) ??
              parsed
          );
        }
      }
      if (payload.activeCourseId && isValidCourseId(payload.activeCourseId)) {
        setActiveCourseId(
          mode === 'replace' ? payload.activeCourseId : (prev) => prev || payload.activeCourseId!
        );
      }
    },
    [setActiveCourseId, settersByCourse]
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
    for (const courseId of MATH_COURSE_IDS) {
      settersByCourse[courseId](MATH_PROGRESS_SPEC_BY_COURSE[courseId].defaultProgress);
    }
    setMathLaunchIntent(null);
  }, [settersByCourse]);

  return {
    activeCourseId,
    activeCourse,
    selectCourse,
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
    probabilityProgress,
    selectProbabilityModule,
    markProbabilityProblemPassed,
    markProbabilityTrapPassed,
    recordProbabilityAttempt,
    signalsProgress,
    selectSignalsModule,
    markSignalsProblemPassed,
    markSignalsTrapPassed,
    recordSignalsAttempt,
    linalgProgress,
    ieee754Progress,
    applyMergedCloudCourseState,
    applyImportedCourseState,
    resetMathProgress,
  };
}
