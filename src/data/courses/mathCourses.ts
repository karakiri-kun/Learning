import type { CourseId, MathCourseSpec, MathModuleSpec } from '../../types/course.ts';
import { PROBABILITY_COURSE_SPEC } from './probability/index.ts';
import { SIGNALS_COURSE_SPEC } from './signals/index.ts';

export type MathCourseId = 'probability' | 'signals-systems';

export const MATH_COURSE_IDS: readonly MathCourseId[] = [
  'probability',
  'signals-systems',
] as const;

export const MATH_COURSES_BY_ID: Record<MathCourseId, MathCourseSpec> = {
  probability: PROBABILITY_COURSE_SPEC,
  'signals-systems': SIGNALS_COURSE_SPEC,
};

export const ALL_MATH_COURSES: readonly MathCourseSpec[] = MATH_COURSE_IDS.map(
  (id) => MATH_COURSES_BY_ID[id]
);

export const ALL_MATH_MODULES: readonly MathModuleSpec[] = ALL_MATH_COURSES.flatMap(
  (course) => course.modules
);

export function isMathCourseId(courseId: string): courseId is MathCourseId {
  return courseId === 'probability' || courseId === 'signals-systems';
}

export function getMathCourseSpec(courseId: MathCourseId): MathCourseSpec {
  return MATH_COURSES_BY_ID[courseId];
}

export function getMathModuleById(
  courseId: MathCourseId,
  moduleId: string
): MathModuleSpec {
  const modules = MATH_COURSES_BY_ID[courseId].modules;
  return modules.find((m) => m.id === moduleId) ?? modules[0];
}

export function getDefaultMathModuleId(courseId: MathCourseId): string {
  return MATH_COURSES_BY_ID[courseId].modules[0].id;
}

const MODULE_TO_MATH_COURSE_MAP: ReadonlyMap<string, MathCourseId> = new Map(
  MATH_COURSE_IDS.flatMap((courseId) =>
    MATH_COURSES_BY_ID[courseId].modules.map((mod) => [mod.id, courseId] as const)
  )
);

export function resolveMathCourseIdForModule(moduleId: string): MathCourseId {
  return MODULE_TO_MATH_COURSE_MAP.get(moduleId) ?? 'probability';
}

export function isCourseMathLab(courseId: CourseId): courseId is MathCourseId {
  return isMathCourseId(courseId);
}
