import type { InterpretiveCourseSpec } from '../../types/interpretive.ts';

/**
 * Registry of interpretive (reading & reasoning) courses.
 * Intentionally empty until Phase I2 registers the first pilot course.
 */
export const INTERPRETIVE_COURSES: readonly InterpretiveCourseSpec[] = [];

export function getInterpretiveCourse(courseId: string): InterpretiveCourseSpec | null {
  return INTERPRETIVE_COURSES.find((course) => course.courseId === courseId) ?? null;
}
