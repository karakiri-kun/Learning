import { DEFAULT_LESSONS } from './curriculum.ts';
import type { CurriculumTrackId, LessonSpec } from '../types/workbench.ts';

/**
 * Single Source of Truth registry derived dynamically from `DEFAULT_LESSONS`.
 *
 * Adding, removing, or reordering a lesson in `src/data/curriculum.ts` automatically
 * updates all lookups, API lessonId validators, prev/next navigation, cross-lesson
 * keyword retrieval, and topic relevance guards across both frontend and backend.
 */
export const LESSON_BY_ID: ReadonlyMap<number, LessonSpec> = new Map(
  DEFAULT_LESSONS.map((lesson) => [lesson.id, lesson])
);

export const ALL_LESSON_IDS: readonly number[] = DEFAULT_LESSONS.map((lesson) => lesson.id);

export const VALID_LESSON_IDS: ReadonlySet<number> = new Set(ALL_LESSON_IDS);

export const VALID_TASK_IDS: ReadonlySet<string> = new Set(
  DEFAULT_LESSONS.flatMap((lesson) => lesson.miniTasks.map((task) => task.id))
);

export const TOTAL_LESSONS: number = DEFAULT_LESSONS.length;

export const TOTAL_MINI_TASKS: number = DEFAULT_LESSONS.reduce(
  (sum, lesson) => sum + lesson.miniTasks.length,
  0
);

export function getLessonTrack(lesson: Pick<LessonSpec, 'track'>): CurriculumTrackId {
  return lesson.track ?? 'rust-core';
}

export function getTrackBadgeLabel(track: CurriculumTrackId): string {
  return track === 'ieee-754' ? 'Track II · IEEE 754' : 'Track I · Rust Ref';
}

export function getLessonsByTrack(
  track: CurriculumTrackId,
  lessons: readonly LessonSpec[] = DEFAULT_LESSONS
): LessonSpec[] {
  return lessons.filter((lesson) => getLessonTrack(lesson) === track);
}

export function getDefaultLesson(lessons: readonly LessonSpec[] = DEFAULT_LESSONS): LessonSpec {
  return lessons[0];
}

export function isValidLessonId(
  id: unknown,
  lessons?: readonly LessonSpec[]
): id is number {
  if (typeof id !== 'number' || !Number.isInteger(id)) return false;
  if (!lessons) return VALID_LESSON_IDS.has(id);
  return lessons.some((lesson) => lesson.id === id);
}

export function getLessonById(
  id: number,
  lessons?: readonly LessonSpec[]
): LessonSpec | undefined {
  if (!lessons) return LESSON_BY_ID.get(id);
  return lessons.find((lesson) => lesson.id === id);
}

/**
 * Returns the 0-based position and adjacent previous/next lessons in curriculum order,
 * along with `crossesTrackBoundary` when `next` transitions into a new curriculum track.
 * Safe even when lessons are reordered or temporarily have non-contiguous IDs during restructuring.
 */
export function getAdjacentLessons(
  lessonId: number,
  lessons: readonly LessonSpec[] = DEFAULT_LESSONS
): {
  index: number;
  prev: LessonSpec | null;
  next: LessonSpec | null;
  crossesTrackBoundary: boolean;
} {
  const index = lessons.findIndex((lesson) => lesson.id === lessonId);
  if (index === -1) {
    return { index: -1, prev: null, next: null, crossesTrackBoundary: false };
  }
  const current = lessons[index];
  const prev = index > 0 ? lessons[index - 1] : null;
  const next = index < lessons.length - 1 ? lessons[index + 1] : null;
  const crossesTrackBoundary =
    next !== null && getLessonTrack(current) !== getLessonTrack(next);
  return {
    index,
    prev,
    next,
    crossesTrackBoundary,
  };
}

/**
 * Deduplicates and filters a lesson ID array against the live curriculum,
 * preserving curriculum order (or falling back to a valid default lesson ID).
 */
export function sanitizeLessonIdList(
  rawIds: unknown,
  fallbackLessonId?: number,
  lessons: readonly LessonSpec[] = DEFAULT_LESSONS
): number[] {
  const validOrder = new Map<number, number>(lessons.map((l, idx) => [l.id, idx]));
  const list = Array.isArray(rawIds) ? rawIds : [];
  const cleaned = [
    ...new Set(
      list
        .map((n) => Number(n))
        .filter((id) => Number.isInteger(id) && validOrder.has(id))
    ),
  ].sort((a, b) => (validOrder.get(a) ?? 0) - (validOrder.get(b) ?? 0));

  if (cleaned.length > 0) return cleaned;
  if (fallbackLessonId !== undefined && validOrder.has(fallbackLessonId)) {
    return [fallbackLessonId];
  }
  const first = lessons[0];
  return first ? [first.id] : [];
}

/**
 * Formats the active curriculum's valid lesson IDs for API/validation messages:
 * e.g. `"1 to 8"` when contiguous, or `"1, 2, 4, 6"` when non-contiguous during restructuring.
 */
export function formatValidLessonRange(
  lessons: readonly LessonSpec[] = DEFAULT_LESSONS
): string {
  if (lessons.length === 0) return 'none';
  if (lessons.length === 1) return String(lessons[0].id);
  const sorted = [...new Set(lessons.map((l) => l.id))].sort((a, b) => a - b);
  const isContiguous = sorted.every((id, idx) => idx === 0 || id === sorted[idx - 1] + 1);
  return isContiguous
    ? `${sorted[0]} to ${sorted[sorted.length - 1]}`
    : sorted.join(', ');
}
