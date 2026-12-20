import type { CourseId } from './course.ts';

/** FSRS-6 review rating: 1=Again, 2=Hard, 3=Good, 4=Easy */
export type FsrsRating = 1 | 2 | 3 | 4;

/** 0=New, 1=Learning, 2=Review, 3=Relearning, 4=Suspended/Paused */
export type FsrsCardState = 0 | 1 | 2 | 3 | 4;

/**
 * Compact Firestore-friendly FSRS-6 card (~85 bytes serialized JSON).
 * Keyed in the deck map by `${courseId}:${itemId}`.
 */
export interface CompactFsrsCard {
  /** Memory stability in days (time for R to drop from 100% to 90%). */
  s: number;
  /** Inherent difficulty on [1, 10]. */
  d: number;
  /** Scheduled due timestamp (epoch ms). */
  due: number;
  /** Last review timestamp (epoch ms). */
  last: number;
  /** Total review count. */
  r: number;
  /** Total lapse (Again) count. */
  l: number;
  /** Current FSRS card state (0=New, 1=Learning, 2=Review, 3=Relearning, 4=Suspended). */
  st: FsrsCardState;
}

export type FsrsDeck = Record<string, CompactFsrsCard>;

export interface FsrsReviewQueueItem {
  cardKey: string;
  courseId: CourseId;
  itemId: string;
  title: string;
  subtitle: string;
  moduleId?: string;
  lessonId?: number;
  card: CompactFsrsCard;
  retrievability: number;
  retrievabilityPct: number;
  isDue: boolean;
  overdueDays: number;
  statusLabel: string;
}

export interface FsrsCourseHealthSummary {
  courseId: CourseId;
  trackedCount: number;
  dueCount: number;
  avgRetrievabilityPct: number;
}

export interface FsrsDeckSummary {
  totalTracked: number;
  totalDue: number;
  avgRetrievabilityPct: number;
  byCourse: Partial<Record<CourseId, FsrsCourseHealthSummary>>;
  queue: FsrsReviewQueueItem[];
  suspendedCount?: number;
  suspendedByCourse?: Partial<Record<CourseId, number>>;
}
