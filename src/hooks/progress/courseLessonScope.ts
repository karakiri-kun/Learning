import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { IEEE_STANDALONE_LESSON_IDS } from '../../data/courseCatalog.ts';
import { evaluateCurriculumGates } from '../../utils/masteryEngine.ts';
import type { CourseId } from '../../types/course.ts';
import type {
  CurriculumGateSnapshot,
  LessonSpec,
  MasteryStats,
  PredictQuestion,
} from '../../types/workbench.ts';

export const IEEE_STANDALONE_LESSONS: readonly LessonSpec[] = DEFAULT_LESSONS.filter((l) =>
  IEEE_STANDALONE_LESSON_IDS.includes(l.id)
);

/**
 * Returns the ordered lesson array belonging to a code-lab course.
 * - `'ieee754'`: Standalone 4-lesson IEEE Std 754-2019 course starting at Lesson 11 (IEEE Lesson 1)
 *   with zero Rust prerequisites.
 * - `'rust'` (and fallback): Full code-lab curriculum preserving existing numeric IDs & E2E contracts.
 */
export function getLessonsForCodeCourse(courseId: CourseId): readonly LessonSpec[] {
  if (courseId === 'ieee754') {
    return IEEE_STANDALONE_LESSONS;
  }
  return DEFAULT_LESSONS;
}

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

export interface CodeCourseGateBundle {
  fullGateSnapshot: CurriculumGateSnapshot;
  ieeeGateSnapshot: CurriculumGateSnapshot;
  activeGateSnapshot: CurriculumGateSnapshot;
}

export function evaluateCodeCourseGates(params: {
  activeCourseId: CourseId;
  completedTaskIds: string[];
  staleTaskIds: string[];
  masteryStats: MasteryStats;
  aiPredictQuestions: PredictQuestion[];
}): CodeCourseGateBundle {
  const fullGateSnapshot = evaluateCurriculumGates({
    lessons: DEFAULT_LESSONS,
    completedTaskIds: params.completedTaskIds,
    staleTaskIds: params.staleTaskIds,
    masteryStats: params.masteryStats,
    aiPredictQuestions: params.aiPredictQuestions,
  });

  const ieeeGateSnapshot = evaluateCurriculumGates({
    lessons: IEEE_STANDALONE_LESSONS,
    completedTaskIds: params.completedTaskIds,
    staleTaskIds: params.staleTaskIds,
    masteryStats: params.masteryStats,
    aiPredictQuestions: params.aiPredictQuestions,
  });

  return {
    fullGateSnapshot,
    ieeeGateSnapshot,
    activeGateSnapshot: params.activeCourseId === 'ieee754' ? ieeeGateSnapshot : fullGateSnapshot,
  };
}

export interface CourseProgressViewModel {
  progressText: string;
  progressByCourse: {
    rust: { done: number; total: number };
    ieee754: { done: number; total: number };
    probability: { done: number; total: number };
    'linear-algebra'?: { done: number; total: number };
    'signals-systems': { done: number; total: number };
  };
}

interface MathProgressCountSlice {
  completedProblemIds: readonly string[];
  passedTrapIds: readonly string[];
}

function countMathProgress(
  curatedIndex: { has(id: string): boolean } | undefined,
  progress: MathProgressCountSlice | undefined
): { curatedDone: number; personalDone: number } {
  if (!curatedIndex || !progress) {
    return { curatedDone: 0, personalDone: 0 };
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
  probCuratedIndex: { has(id: string): boolean };
  probTotal: number;
  probabilityProgress: MathProgressCountSlice;
  snsCuratedIndex: { has(id: string): boolean };
  snsTotal: number;
  signalsProgress: MathProgressCountSlice;
  linalgCuratedIndex?: { has(id: string): boolean };
  linalgTotal?: number;
  linalgProgress?: MathProgressCountSlice;
  ieeeMathCuratedIndex?: { has(id: string): boolean };
  ieeeMathTotal?: number;
  ieeeMathProgress?: MathProgressCountSlice;
}): CourseProgressViewModel {
  const prob = countMathProgress(params.probCuratedIndex, params.probabilityProgress);
  const sns = countMathProgress(params.snsCuratedIndex, params.signalsProgress);
  const linalg = countMathProgress(params.linalgCuratedIndex, params.linalgProgress);
  const hasIeeeMath =
    Boolean(params.ieeeMathCuratedIndex) &&
    typeof params.ieeeMathTotal === 'number' &&
    Boolean(params.ieeeMathProgress);
  const ieeeMath = countMathProgress(params.ieeeMathCuratedIndex, params.ieeeMathProgress);

  const fmtMath = (done: number, total: number, personal: number) =>
    `${done}/${total} verified${personal > 0 ? ` (+${personal})` : ''}`;

  const progressText =
    params.activeCourseId === 'probability'
      ? fmtMath(prob.curatedDone, params.probTotal, prob.personalDone)
      : params.activeCourseId === 'signals-systems'
        ? fmtMath(sns.curatedDone, params.snsTotal, sns.personalDone)
        : params.activeCourseId === 'linear-algebra' && typeof params.linalgTotal === 'number'
          ? fmtMath(linalg.curatedDone, params.linalgTotal, linalg.personalDone)
          : params.activeCourseId === 'ieee754' && hasIeeeMath
            ? fmtMath(ieeeMath.curatedDone, params.ieeeMathTotal!, ieeeMath.personalDone)
            : params.activeCourseLabMode === 'coming-soon'
              ? params.activeCourseCode
              : `${params.completedCount}/${params.totalLessons} verified`;

  return {
    progressText,
    progressByCourse: {
      rust: { done: params.rustCompletedCount, total: DEFAULT_LESSONS.length },
      ieee754: hasIeeeMath
        ? { done: ieeeMath.curatedDone, total: params.ieeeMathTotal! }
        : { done: params.ieeeCompletedCount, total: IEEE_STANDALONE_LESSON_IDS.length },
      probability: { done: prob.curatedDone, total: params.probTotal },
      ...(typeof params.linalgTotal === 'number'
        ? { 'linear-algebra': { done: linalg.curatedDone, total: params.linalgTotal } }
        : {}),
      'signals-systems': { done: sns.curatedDone, total: params.snsTotal },
    },
  };
}

export interface CourseScopedMasteryTotals {
  answered: number;
  correct: number;
  bestSprintPct: number | null;
  missedCount: number;
  solvedDrillsCount: number;
}

export function selectCourseScopedMasteryTotals(params: {
  activeCourseId: CourseId;
  lessons: readonly LessonSpec[];
  stats: MasteryStats;
  aiPredictQuestions: readonly PredictQuestion[];
  gateSnapshot: CurriculumGateSnapshot;
}): CourseScopedMasteryTotals {
  const { activeCourseId, lessons, stats, aiPredictQuestions, gateSnapshot } = params;
  if (activeCourseId !== 'ieee754') {
    return {
      answered: stats.totalAnswered,
      correct: stats.totalCorrect,
      bestSprintPct: stats.bestSprintPct,
      missedCount: stats.missedQuestionIds.length,
      solvedDrillsCount: (stats.solvedDrillIds ?? []).length,
    };
  }

  const courseLessonIdSet = new Set(lessons.map((l) => l.id));
  const courseSkills = new Set(lessons.map((l) => l.primarySkill));
  let answered = 0;
  let correct = 0;
  for (const skill of courseSkills) {
    const entry = stats.bySkill[skill];
    if (entry) {
      answered += entry.answered;
      correct += entry.correct;
    }
  }
  const scopedSprints = (stats.cumulativeSprintHistory ?? []).filter((rec) =>
    rec.lessonIds.some((lid) => courseLessonIdSet.has(lid))
  );
  const bestSprintPct =
    scopedSprints.length > 0 ? Math.max(...scopedSprints.map((rec) => rec.accuracyPct)) : null;
  const missedSet = new Set(stats.missedQuestionIds);
  const aiOverlappingMisses = aiPredictQuestions.filter(
    (q) => missedSet.has(q.id) && q.lessons.some((lid) => courseLessonIdSet.has(lid))
  ).length;
  const gateMisses = Object.values(gateSnapshot.byLessonId).reduce(
    (sum, g) => sum + g.unresolvedLessonMissCount,
    0
  );
  const solvedDrillsCount = (stats.drillPassHistory ?? []).filter(
    (d) => d.compilerVerified && d.lessonIds.some((lid) => courseLessonIdSet.has(lid))
  ).length;

  return {
    answered,
    correct,
    bestSprintPct,
    missedCount: Math.max(gateMisses, aiOverlappingMisses),
    solvedDrillsCount,
  };
}
