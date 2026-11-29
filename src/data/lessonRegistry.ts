import { DEFAULT_LESSONS } from './curriculum.ts';
import type { CurriculumTrackId, LessonSpec, MiniTask } from '../types/workbench.ts';

/**
 * Single Source of Truth registry derived dynamically from `DEFAULT_LESSONS`.
 *
 * Adding, removing, or reordering a lesson in `src/data/curriculumBundles.ts` automatically
 * updates all lookups (by numeric ID or immutable semantic slug), API lessonId validators,
 * prev/next navigation, cross-lesson keyword retrieval, and topic relevance guards across
 * both frontend and backend.
 */
export const LESSON_BY_ID: ReadonlyMap<number, LessonSpec> = new Map(
  DEFAULT_LESSONS.map((lesson) => [lesson.id, lesson])
);

export const LESSON_BY_SLUG: ReadonlyMap<string, LessonSpec> = new Map(
  DEFAULT_LESSONS.map((lesson) => [lesson.slug, lesson])
);

export const LESSON_SLUG_BY_ID: ReadonlyMap<number, string> = new Map(
  DEFAULT_LESSONS.map((lesson) => [lesson.id, lesson.slug])
);

export const TASK_BY_ID: ReadonlyMap<string, { lessonId: number; task: MiniTask }> = new Map(
  DEFAULT_LESSONS.flatMap((lesson) =>
    lesson.miniTasks.map((task) => [task.id, { lessonId: lesson.id, task }] as const)
  )
);

export const TASK_SLUG_BY_ID: ReadonlyMap<string, string> = new Map(
  DEFAULT_LESSONS.flatMap((lesson) =>
    lesson.miniTasks
      .filter((task): task is MiniTask & { slug: string } => Boolean(task.slug))
      .map((task) => [task.id, task.slug] as const)
  )
);

export const TASK_ID_BY_SLUG: ReadonlyMap<string, string> = new Map(
  DEFAULT_LESSONS.flatMap((lesson) =>
    lesson.miniTasks
      .filter((task): task is MiniTask & { slug: string } => Boolean(task.slug))
      .map((task) => [task.slug, task.id] as const)
  )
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

export const CURRICULUM_TRACK_ORDER: readonly CurriculumTrackId[] = [
  'rust-core',
  'expressions-bits',
  'ieee-754',
];

export const TRACK_META: Record<
  CurriculumTrackId,
  {
    id: CurriculumTrackId;
    badgeLabel: string;
    shortTitle: string;
    heading: string;
    subtitle: string;
    specReference: string;
  }
> = {
  'rust-core': {
    id: 'rust-core',
    badgeLabel: 'Track I · Core Types',
    shortTitle: 'Track I: Core Types',
    heading: 'Track I — Core Values & Compound Types',
    subtitle:
      'Rust Reference Ch. 8 & 10 fundamentals: bindings, shadowing, bool, fixed-width numbers, 4-byte Unicode char, tuples, and fixed-size arrays.',
    specReference: 'Rust Ref §10.1.1–§10.1.7',
  },
  'expressions-bits': {
    id: 'expressions-bits',
    badgeLabel: 'Track II · Ops & Bits',
    shortTitle: 'Track II: Ops & Bits',
    heading: 'Track II — Expressions, Conversions & Bit Representation',
    subtitle:
      'Explicit `as` casts, comparison & logical operators, nibble-to-hex grouping, binary fractions, shifts/masks, and `.to_bits()` X-rays.',
    specReference: 'Rust Ref §8.2 & Bit Foundations',
  },
  'ieee-754': {
    id: 'ieee-754',
    badgeLabel: 'Track III · IEEE 754',
    shortTitle: 'Track III: IEEE 754',
    heading: 'Track III — IEEE Std 754-2019 Clause 3',
    subtitle:
      'Formal floating-point specification: 4 abstraction levels, quantum/ULP precision, `(S, E, T)` bit layouts, subnormals, signed zeros, Inf/NaN payloads, and decimal cohorts.',
    specReference: 'IEEE Std 754-2019 §3.1–§3.7',
  },
};

export function getLessonTrack(lesson: Pick<LessonSpec, 'track'>): CurriculumTrackId {
  return lesson.track ?? 'rust-core';
}

export function getTrackBadgeLabel(track: CurriculumTrackId): string {
  return TRACK_META[track]?.badgeLabel ?? 'Track I · Core Types';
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

export function getLessonBySlug(
  slug: string,
  lessons?: readonly LessonSpec[]
): LessonSpec | undefined {
  if (!lessons) return LESSON_BY_SLUG.get(slug);
  return lessons.find((lesson) => lesson.slug === slug);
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
 * e.g. `"1 to 14"` when contiguous, or `"1, 2, 4, 6"` when non-contiguous during restructuring.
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
