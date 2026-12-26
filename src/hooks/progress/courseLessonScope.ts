import { getCachedFullLessons } from '../../data/curriculumLoader.ts';
import { PLACEHOLDER_LESSON_SPECS } from '../../data/lessonMetaIndex.ts';
import { IEEE_STANDALONE_LESSON_IDS } from '../../data/courseSummaryCatalog.ts';
import { evaluateCurriculumGates } from '../../utils/mastery/masteryGate.ts';
import type { CourseId } from '../../types/course.ts';
import type {
  CurriculumGateSnapshot,
  LessonSpec,
  MasteryStats,
  PredictQuestion,
} from '../../types/workbench.ts';

export {
  formatCourseDisplayKcCode,
  getCourseDisplayLessonNumber,
  selectCourseProgressViewModel,
  type CourseProgressViewModel,
} from './courseDisplayMeta.ts';

/**
 * Returns the ordered lesson array belonging to a code-lab course.
 * - `'ieee754'`: Standalone 4-lesson IEEE Std 754-2019 course starting at Lesson 11 (IEEE Lesson 1)
 *   with zero Rust prerequisites.
 * - `'rust'` (and fallback): Full code-lab curriculum preserving existing numeric IDs & E2E contracts.
 */
export function getLessonsForCodeCourse(
  courseId: CourseId,
  allLessons: readonly LessonSpec[] = getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS
): readonly LessonSpec[] {
  if (courseId === 'ieee754') {
    return allLessons.filter((l) => IEEE_STANDALONE_LESSON_IDS.includes(l.id));
  }
  return allLessons;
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
  const allLessons = getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS;
  const ieeeLessons = allLessons.filter((l) => IEEE_STANDALONE_LESSON_IDS.includes(l.id));

  const fullGateSnapshot = evaluateCurriculumGates({
    lessons: allLessons,
    completedTaskIds: params.completedTaskIds,
    staleTaskIds: params.staleTaskIds,
    masteryStats: params.masteryStats,
    aiPredictQuestions: params.aiPredictQuestions,
  });

  const ieeeGateSnapshot = evaluateCurriculumGates({
    lessons: ieeeLessons,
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
