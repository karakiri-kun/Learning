import { useCallback, useMemo, useState } from 'react';
import {
  getCourseById,
  IEEE754_MODULE_IDS,
  isValidCourseId,
  LINALG_MODULE_IDS,
  PROBABILITY_MODULE_IDS,
  SIGNALS_MODULE_IDS,
} from '../data/courseCatalog';
import type {
  CourseId,
  MathConfidenceRating,
  MathCourseProgress,
  MathCramMilestoneField,
  MathMasteryTier,
} from '../types/course';
import { useDebouncedLocalStorage } from './useDebouncedStorage';
import { deriveMathFsrsRating } from '../utils/fsrs/fsrsGradeMapper';
import { recordFsrsReviewEvent } from '../utils/fsrs/fsrsRuntime';

export type ActiveMathCourseId = 'probability' | 'signals-systems' | 'linear-algebra' | 'ieee754';

export interface MathLaunchIntent {
  courseId: ActiveMathCourseId;
  moduleId: string;
  itemKind?: 'problem' | 'trap';
  itemId?: string;
  seq: number;
}

export const COURSE_HUB_STORAGE_KEYS = {
  activeCourseId: 'rbw.activeCourseId.v1',
  probabilityProgress: 'rbw.courseProgress.probability.v1',
  signalsProgress: 'rbw.courseProgress.signals.v1',
  linalgProgress: 'rbw.courseProgress.linalg.v1',
  ieee754Progress: 'rbw.courseProgress.ieee754.v1',
} as const;

export const DEFAULT_PROBABILITY_PROGRESS: MathCourseProgress = {
  activeModuleId: PROBABILITY_MODULE_IDS[0] ?? 'prob-m1',
  completedProblemIds: [],
  passedTrapIds: [],
  attemptsByItemId: {},
};

export const DEFAULT_SIGNALS_PROGRESS: MathCourseProgress = {
  activeModuleId: SIGNALS_MODULE_IDS[0] ?? 'sns-m1',
  completedProblemIds: [],
  passedTrapIds: [],
  attemptsByItemId: {},
};

export const DEFAULT_LINALG_PROGRESS: MathCourseProgress = {
  activeModuleId: LINALG_MODULE_IDS[0] ?? 'la-m1',
  completedProblemIds: [],
  passedTrapIds: [],
  attemptsByItemId: {},
};

export const DEFAULT_IEEE754_PROGRESS: MathCourseProgress = {
  activeModuleId: IEEE754_MODULE_IDS[0] ?? 'ieee-m1',
  completedProblemIds: [],
  passedTrapIds: [],
  attemptsByItemId: {},
};

const VALID_PROBABILITY_MODULE_IDS = new Set<string>(PROBABILITY_MODULE_IDS);
const VALID_SIGNALS_MODULE_IDS = new Set<string>(SIGNALS_MODULE_IDS);
const VALID_LINALG_MODULE_IDS = new Set<string>(LINALG_MODULE_IDS);
const VALID_IEEE754_MODULE_IDS = new Set<string>(IEEE754_MODULE_IDS);

function parseStoredCourseId(raw: unknown): CourseId {
  return isValidCourseId(raw) ? raw : 'rust';
}

function parseMathProgressForCourse(
  raw: unknown,
  validModuleIds: ReadonlySet<string>,
  fallback: MathCourseProgress
): MathCourseProgress {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const activeModuleId =
    typeof obj.activeModuleId === 'string' && validModuleIds.has(obj.activeModuleId)
      ? obj.activeModuleId
      : fallback.activeModuleId;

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

  const masteryTierByItemId: Record<string, MathMasteryTier> = {};
  if (obj.masteryTierByItemId && typeof obj.masteryTierByItemId === 'object') {
    for (const [k, v] of Object.entries(obj.masteryTierByItemId as Record<string, unknown>)) {
      if (v === 'assisted' || v === 'verified') masteryTierByItemId[k] = v;
    }
  }

  const confidenceByItemId: Record<string, MathConfidenceRating> = {};
  if (obj.confidenceByItemId && typeof obj.confidenceByItemId === 'object') {
    for (const [k, v] of Object.entries(obj.confidenceByItemId as Record<string, unknown>)) {
      if (v === 'guessed' || v === 'shaky' || v === 'solid') confidenceByItemId[k] = v;
    }
  }

  const parseIdList = (rawList: unknown): string[] =>
    Array.isArray(rawList) ? [...new Set(rawList.filter((v): v is string => typeof v === 'string'))] : [];
  const completedGuidedStageIds = parseIdList(obj.completedGuidedStageIds);
  const clearedRecallStageIds = parseIdList(obj.clearedRecallStageIds);
  const pulsedStageIds = parseIdList(obj.pulsedStageIds);

  return {
    activeModuleId,
    completedProblemIds,
    passedTrapIds,
    attemptsByItemId,
    ...(Object.keys(masteryTierByItemId).length > 0 ? { masteryTierByItemId } : {}),
    ...(Object.keys(confidenceByItemId).length > 0 ? { confidenceByItemId } : {}),
    ...(completedGuidedStageIds.length > 0 ? { completedGuidedStageIds } : {}),
    ...(clearedRecallStageIds.length > 0 ? { clearedRecallStageIds } : {}),
    ...(pulsedStageIds.length > 0 ? { pulsedStageIds } : {}),
  };
}

const parseStoredProbabilityProgress = (raw: unknown) =>
  parseMathProgressForCourse(raw, VALID_PROBABILITY_MODULE_IDS, DEFAULT_PROBABILITY_PROGRESS);
const parseStoredSignalsProgress = (raw: unknown) =>
  parseMathProgressForCourse(raw, VALID_SIGNALS_MODULE_IDS, DEFAULT_SIGNALS_PROGRESS);
const parseStoredLinalgProgress = (raw: unknown) =>
  parseMathProgressForCourse(raw, VALID_LINALG_MODULE_IDS, DEFAULT_LINALG_PROGRESS);
const parseStoredIeee754Progress = (raw: unknown) =>
  parseMathProgressForCourse(raw, VALID_IEEE754_MODULE_IDS, DEFAULT_IEEE754_PROGRESS);

function mergeMathProgressState(
  prev: MathCourseProgress,
  clean: MathCourseProgress
): MathCourseProgress {
  const attemptsByItemId: Record<string, number> = { ...prev.attemptsByItemId };
  for (const [k, v] of Object.entries(clean.attemptsByItemId)) {
    attemptsByItemId[k] = Math.max(attemptsByItemId[k] ?? 0, v);
  }
  const masteryTierByItemId: Record<string, MathMasteryTier> = {
    ...(prev.masteryTierByItemId ?? {}),
  };
  for (const [k, v] of Object.entries(clean.masteryTierByItemId ?? {})) {
    if (masteryTierByItemId[k] !== 'verified' || v === 'verified') {
      masteryTierByItemId[k] = v;
    }
  }
  const confidenceByItemId: Record<string, MathConfidenceRating> = {
    ...(prev.confidenceByItemId ?? {}),
    ...(clean.confidenceByItemId ?? {}),
  };
  const unionIds = (a?: string[], b?: string[]): string[] => [...new Set([...(a ?? []), ...(b ?? [])])];
  const completedGuidedStageIds = unionIds(prev.completedGuidedStageIds, clean.completedGuidedStageIds);
  const clearedRecallStageIds = unionIds(prev.clearedRecallStageIds, clean.clearedRecallStageIds);
  const pulsedStageIds = unionIds(prev.pulsedStageIds, clean.pulsedStageIds);
  return {
    activeModuleId: clean.activeModuleId || prev.activeModuleId,
    completedProblemIds: [...new Set([...prev.completedProblemIds, ...clean.completedProblemIds])],
    passedTrapIds: [...new Set([...prev.passedTrapIds, ...clean.passedTrapIds])],
    attemptsByItemId,
    ...(Object.keys(masteryTierByItemId).length > 0 ? { masteryTierByItemId } : {}),
    ...(Object.keys(confidenceByItemId).length > 0 ? { confidenceByItemId } : {}),
    ...(completedGuidedStageIds.length > 0 ? { completedGuidedStageIds } : {}),
    ...(clearedRecallStageIds.length > 0 ? { clearedRecallStageIds } : {}),
    ...(pulsedStageIds.length > 0 ? { pulsedStageIds } : {}),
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
      { delayMs: 120, parse: parseStoredProbabilityProgress }
    );

  const [signalsProgress, setSignalsProgress] =
    useDebouncedLocalStorage<MathCourseProgress>(
      COURSE_HUB_STORAGE_KEYS.signalsProgress,
      DEFAULT_SIGNALS_PROGRESS,
      { delayMs: 120, parse: parseStoredSignalsProgress }
    );

  const [linalgProgress, setLinalgProgress] = useDebouncedLocalStorage<MathCourseProgress>(
    COURSE_HUB_STORAGE_KEYS.linalgProgress, DEFAULT_LINALG_PROGRESS, { delayMs: 120, parse: parseStoredLinalgProgress }
  );
  const [ieee754Progress, setIeee754Progress] = useDebouncedLocalStorage<MathCourseProgress>(
    COURSE_HUB_STORAGE_KEYS.ieee754Progress, DEFAULT_IEEE754_PROGRESS, { delayMs: 120, parse: parseStoredIeee754Progress }
  );

  const [mathLaunchIntent, setMathLaunchIntent] = useState<MathLaunchIntent | null>(null);
  const activeCourse = useMemo(() => getCourseById(activeCourseId), [activeCourseId]);

  const mathProgressByCourse = useMemo<Record<ActiveMathCourseId, MathCourseProgress>>(
    () => ({
      probability: probabilityProgress,
      'signals-systems': signalsProgress,
      'linear-algebra': linalgProgress,
      ieee754: ieee754Progress,
    }),
    [probabilityProgress, signalsProgress, linalgProgress, ieee754Progress]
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
      if (courseId === 'signals-systems') setSignalsProgress(updater);
      else if (courseId === 'linear-algebra') setLinalgProgress(updater);
      else if (courseId === 'ieee754') setIeee754Progress(updater);
      else setProbabilityProgress(updater);
    },
    [setProbabilityProgress, setSignalsProgress, setLinalgProgress, setIeee754Progress]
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

  const applyMergedCloudCourseState = useCallback(
    (merged: {
      activeCourseId?: CourseId;
      probabilityProgress?: MathCourseProgress;
      signalsProgress?: MathCourseProgress;
      linalgProgress?: MathCourseProgress;
      ieee754Progress?: MathCourseProgress;
    }) => {
      if (merged.probabilityProgress) setProbabilityProgress((p) => mergeMathProgressState(p, parseStoredProbabilityProgress(merged.probabilityProgress)));
      if (merged.signalsProgress) setSignalsProgress((p) => mergeMathProgressState(p, parseStoredSignalsProgress(merged.signalsProgress)));
      if (merged.linalgProgress) setLinalgProgress((p) => mergeMathProgressState(p, parseStoredLinalgProgress(merged.linalgProgress)));
      if (merged.ieee754Progress) setIeee754Progress((p) => mergeMathProgressState(p, parseStoredIeee754Progress(merged.ieee754Progress)));
      if (merged.activeCourseId && isValidCourseId(merged.activeCourseId)) setActiveCourseId((prev) => prev || merged.activeCourseId!);
    },
    [setActiveCourseId, setProbabilityProgress, setSignalsProgress, setLinalgProgress, setIeee754Progress]
  );

  const applyImportedCourseState = useCallback(
    (imported: {
      activeCourseId?: CourseId;
      probabilityProgress?: MathCourseProgress;
      signalsProgress?: MathCourseProgress;
      linalgProgress?: MathCourseProgress;
      ieee754Progress?: MathCourseProgress;
    }) => {
      if (imported.probabilityProgress) setProbabilityProgress(parseStoredProbabilityProgress(imported.probabilityProgress));
      if (imported.signalsProgress) setSignalsProgress(parseStoredSignalsProgress(imported.signalsProgress));
      if (imported.linalgProgress) setLinalgProgress(parseStoredLinalgProgress(imported.linalgProgress));
      if (imported.ieee754Progress) setIeee754Progress(parseStoredIeee754Progress(imported.ieee754Progress));
      if (imported.activeCourseId && isValidCourseId(imported.activeCourseId)) setActiveCourseId(imported.activeCourseId);
    },
    [setActiveCourseId, setProbabilityProgress, setSignalsProgress, setLinalgProgress, setIeee754Progress]
  );

  const resetMathProgress = useCallback(() => {
    setProbabilityProgress(DEFAULT_PROBABILITY_PROGRESS);
    setSignalsProgress(DEFAULT_SIGNALS_PROGRESS);
    setLinalgProgress(DEFAULT_LINALG_PROGRESS);
    setIeee754Progress(DEFAULT_IEEE754_PROGRESS);
    setMathLaunchIntent(null);
  }, [setProbabilityProgress, setSignalsProgress, setLinalgProgress, setIeee754Progress]);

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
