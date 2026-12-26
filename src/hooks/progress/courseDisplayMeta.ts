import {
  CATALOG_MATH_COURSE_IDS,
  COURSE_CATALOG,
  getMathCourseTotalItems,
  IEEE_STANDALONE_LESSON_IDS,
  isCatalogMathCourseId,
} from '../../data/courseSummaryCatalog.ts';
import { getCachedCourseModuleCatalog } from '../../data/courseModuleCatalogCache.ts';
import type { CourseId, MathCourseId } from '../../types/course.ts';

const RUST_TOTAL_LESSONS =
  COURSE_CATALOG.find((c) => c.id === 'rust')?.codeLessonIds?.length ?? 14;

/**
 * Maps an internal lesson ID to its 1-based display number within the active course.
 * For `'ieee754'`, Lesson 11 -> 1, Lesson 12 -> 2, Lesson 13 -> 3, Lesson 14 -> 4.
 */
export function getCourseDisplayLessonNumber(lessonId: number, courseId: CourseId): number {
  if (courseId === 'ieee754') {
    const idx = IEEE_STANDALONE_LESSON_IDS.indexOf(lessonId);
    if (idx >= 0) return idx + 1;
  }
  return lessonId;
}

/**
 * Formats an internal Knowledge Component code (e.g. `KC 11.1`) into its course-relative
 * display code (`KC 1.1` for `ieee754`, unchanged for `rust`).
 */
export function formatCourseDisplayKcCode(kcCode: string, courseId: CourseId): string {
  if (courseId !== 'ieee754') return kcCode;
  return kcCode.replace(/\bKC\s*(1[1-4])\./i, (_match, num) => `KC ${Number(num) - 10}.`);
}

export interface CourseProgressViewModel {
  progressText: string;
  progressByCourse: Record<CourseId, { done: number; total: number }>;
}

interface MathProgressCountSlice {
  completedProblemIds: readonly string[];
  passedTrapIds: readonly string[];
}

function countMathProgress(
  curatedIndex: { has(id: string): boolean } | undefined,
  progress: MathProgressCountSlice | undefined,
  total: number
): { curatedDone: number; personalDone: number } {
  if (!progress) {
    return { curatedDone: 0, personalDone: 0 };
  }
  if (!curatedIndex) {
    return {
      curatedDone: Math.min(total, progress.completedProblemIds.length + progress.passedTrapIds.length),
      personalDone: 0,
    };
  }
  const curatedDone =
    progress.completedProblemIds.filter((id) => curatedIndex.has(id)).length +
    progress.passedTrapIds.filter((id) => curatedIndex.has(id)).length;
  const personalDone = progress.completedProblemIds.filter((id) => !curatedIndex.has(id)).length;
  return { curatedDone, personalDone };
}

export function selectCourseProgressViewModel(params: {
  activeCourseId: CourseId;
  activeCourseLabMode: string;
  activeCourseCode: string;
  completedCount: number;
  totalLessons: number;
  rustCompletedCount: number;
  ieeeCompletedCount: number;
  mathProgressByCourse?: Partial<Record<MathCourseId, MathProgressCountSlice>>;
  probCuratedIndex?: { has(id: string): boolean };
  probTotal?: number;
  probabilityProgress?: MathProgressCountSlice;
  snsCuratedIndex?: { has(id: string): boolean };
  snsTotal?: number;
  signalsProgress?: MathProgressCountSlice;
  linalgCuratedIndex?: { has(id: string): boolean };
  linalgTotal?: number;
  linalgProgress?: MathProgressCountSlice;
  ieeeMathCuratedIndex?: { has(id: string): boolean };
  ieeeMathTotal?: number;
  ieeeMathProgress?: MathProgressCountSlice;
}): CourseProgressViewModel {
  const legacyProgress: Partial<Record<MathCourseId, MathProgressCountSlice>> = {
    probability: params.probabilityProgress,
    'signals-systems': params.signalsProgress,
    'linear-algebra': params.linalgProgress,
    ieee754: params.ieeeMathProgress,
  };
  const overrideIndex: Partial<Record<MathCourseId, { has(id: string): boolean }>> = {
    probability: params.probCuratedIndex,
    'signals-systems': params.snsCuratedIndex,
    'linear-algebra': params.linalgCuratedIndex,
    ieee754: params.ieeeMathCuratedIndex,
  };
  const overrideTotal: Partial<Record<MathCourseId, number>> = {
    probability: params.probTotal,
    'signals-systems': params.snsTotal,
    'linear-algebra': params.linalgTotal,
    ieee754: params.ieeeMathTotal,
  };

  const fmtMath = (done: number, total: number, personal: number) =>
    `${done}/${total} verified${personal > 0 ? ` (+${personal})` : ''}`;

  const progressByCourse = {
    rust: { done: params.rustCompletedCount, total: RUST_TOTAL_LESSONS },
  } as Record<CourseId, { done: number; total: number }>;

  const countsByCourse = {} as Record<
    MathCourseId,
    { curatedDone: number; personalDone: number; total: number }
  >;

  for (const courseId of CATALOG_MATH_COURSE_IDS) {
    const prog = params.mathProgressByCourse?.[courseId] ?? legacyProgress[courseId];
    const index =
      overrideIndex[courseId] ??
      getCachedCourseModuleCatalog()?.getMathCuratedItemIdSet(courseId);
    const total = overrideTotal[courseId] ?? getMathCourseTotalItems(courseId);
    if (courseId === 'ieee754' && !prog) {
      progressByCourse.ieee754 = {
        done: params.ieeeCompletedCount,
        total: IEEE_STANDALONE_LESSON_IDS.length,
      };
      countsByCourse.ieee754 = {
        curatedDone: params.ieeeCompletedCount,
        personalDone: 0,
        total: IEEE_STANDALONE_LESSON_IDS.length,
      };
      continue;
    }
    const counted = countMathProgress(index, prog, total);
    countsByCourse[courseId] = { ...counted, total };
    progressByCourse[courseId] = { done: counted.curatedDone, total };
  }

  let progressText: string;
  if (isCatalogMathCourseId(params.activeCourseId)) {
    const activeMathProg =
      params.mathProgressByCourse?.[params.activeCourseId] ?? legacyProgress[params.activeCourseId];
    if (params.activeCourseId === 'ieee754' && !activeMathProg) {
      progressText = `${params.completedCount}/${params.totalLessons} verified`;
    } else {
      const c = countsByCourse[params.activeCourseId];
      progressText = fmtMath(c.curatedDone, c.total, c.personalDone);
    }
  } else if (params.activeCourseLabMode === 'coming-soon') {
    progressText = params.activeCourseCode;
  } else {
    progressText = `${params.completedCount}/${params.totalLessons} verified`;
  }

  return {
    progressText,
    progressByCourse,
  };
}
