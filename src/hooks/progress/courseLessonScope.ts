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
