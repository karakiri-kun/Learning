import { isValidCourseId } from '../data/courseSummaryCatalog.ts';
import { MATH_COURSE_IDS } from '../data/courses/mathCourseMeta.ts';
import type { CourseId, MathCourseId, MathCourseProgress } from '../types/course.ts';

export const ENROLLED_COURSES_STORAGE_KEY = 'rbw.enrolledCourses.v1';

const RUST_COMPLETED_LESSONS_KEYS = [
  'rbw.completedLessons.v1',
  'rbw.completedLessons',
  'completedLessons',
] as const;

/**
 * Validates and deduplicates raw enrolled course IDs while preserving order.
 */
export function sanitizeEnrolledCourseIds(raw: unknown): CourseId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<CourseId>();
  const out: CourseId[] = [];
  for (const entry of raw) {
    if (isValidCourseId(entry) && !seen.has(entry)) {
      seen.add(entry);
      out.push(entry);
    }
  }
  return out;
}

/**
 * Returns every course where the learner already has saved progress.
 */
export function deriveProgressCourseIds(
  completedRustLessons: readonly number[],
  mathProgressByCourse: Partial<Record<MathCourseId, MathCourseProgress>>
): CourseId[] {
  const out: CourseId[] = [];
  if (completedRustLessons.length > 0) {
    out.push('rust');
  }
  for (const courseId of MATH_COURSE_IDS) {
    const prog = mathProgressByCourse[courseId];
    if (!prog) continue;
    if (prog.completedProblemIds.length + prog.passedTrapIds.length > 0) {
      out.push(courseId);
    }
  }
  return out;
}

/**
 * Reads persisted Rust completed lessons from localStorage for initial enrollment seeding.
 */
export function readStoredRustCompletedLessons(): number[] {
  if (typeof window === 'undefined') return [];
  for (const key of RUST_COMPLETED_LESSONS_KEYS) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((id): id is number => typeof id === 'number' && Number.isInteger(id));
      }
    } catch {
      // ignore malformed storage entry
    }
  }
  return [];
}

/**
 * Resolves initial enrolled courses:
 * - If `rbw.enrolledCourses.v1` exists in storage, honors the explicit list (including `[]`).
 * - If absent (first load for existing or brand-new user), auto-seeds from saved progress.
 */
export function resolveInitialEnrolledCourseIds(
  rawStored: string | null,
  completedRustLessons: readonly number[],
  mathProgressByCourse: Partial<Record<MathCourseId, MathCourseProgress>>
): CourseId[] {
  if (rawStored !== null) {
    try {
      return sanitizeEnrolledCourseIds(JSON.parse(rawStored));
    } catch {
      // Fall back to progress derivation if storage is corrupted
    }
  }
  return deriveProgressCourseIds(completedRustLessons, mathProgressByCourse);
}

/**
 * Union-merges local and remote enrolled course lists for cloud sync.
 */
export function mergeEnrolledCourseIds(
  local?: readonly CourseId[],
  remote?: readonly CourseId[]
): CourseId[] {
  return sanitizeEnrolledCourseIds([...(local ?? []), ...(remote ?? [])]);
}
