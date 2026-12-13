import type { CourseId } from '../../types/course.ts';
import { hasMathCramPack } from '../../data/courseCatalog.ts';
import type { FsrsDeck, FsrsRating } from '../../types/fsrs.ts';
import { scheduleFsrsCard } from './fsrsEngine.ts';
import { deriveCodeFsrsRating, makeFsrsCardKey } from './fsrsGradeMapper.ts';
import {
  FSRS_DEDUPE_WINDOW_MS,
  loadFsrsDeckFromStorage,
  saveFsrsDeckToStorage,
} from './fsrsStorage.ts';

type DeckListener = (deck: FsrsDeck) => void;

const listeners = new Set<DeckListener>();

export function subscribeFsrsDeck(listener: DeckListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitFsrsDeckUpdated(deck: FsrsDeck): void {
  for (const listener of listeners) {
    listener(deck);
  }
}

export function replaceFsrsDeck(nextDeck: FsrsDeck): void {
  saveFsrsDeckToStorage(nextDeck);
  emitFsrsDeckUpdated(nextDeck);
}

/**
 * Records an implicit or explicit FSRS-6 review for `${courseId}:${itemId}`,
 * deduplicating rapid repeated clicks within `FSRS_DEDUPE_WINDOW_MS` (unless it's a lapse).
 */
export function recordFsrsReviewEvent(params: {
  courseId: CourseId;
  itemId: string;
  rating: FsrsRating;
  desiredRetention?: number;
  nowMs?: number;
  force?: boolean;
}): FsrsDeck {
  const nowMs = params.nowMs ?? Date.now();
  const deck = loadFsrsDeckFromStorage();
  const key = makeFsrsCardKey(params.courseId, params.itemId);
  const existing = deck[key];

  // Prevent spam clicks on the same card from artificially inflating reps
  if (
    !params.force &&
    existing &&
    params.rating !== 1 &&
    nowMs - existing.last < FSRS_DEDUPE_WINDOW_MS
  ) {
    return deck;
  }

  const nextCard = scheduleFsrsCard(
    existing,
    params.rating,
    nowMs,
    params.desiredRetention ?? 0.9
  );
  const nextDeck: FsrsDeck = { ...deck, [key]: nextCard };
  saveFsrsDeckToStorage(nextDeck);
  emitFsrsDeckUpdated(nextDeck);
  return nextDeck;
}

/**
 * Translates a generic workbench attempt log into an FSRS review event
 * (failed Math attempts -> Lapse; Rust/IEEE attempts -> atomic KC review).
 */
export function recordFsrsFromAttempt(attempt: {
  courseId?: CourseId;
  problemId: string;
  microSkillId: string;
  lessonId: number;
  passed: boolean;
}): void {
  const courseId: CourseId =
    attempt.courseId ?? (attempt.lessonId >= 11 ? 'ieee754' : 'rust');
  if (hasMathCramPack(courseId) && !attempt.microSkillId) {
    if (!attempt.passed && attempt.problemId) {
      recordFsrsReviewEvent({ courseId, itemId: attempt.problemId, rating: 1 });
    }
    return;
  }
  if (attempt.microSkillId) {
    recordFsrsReviewEvent({
      courseId,
      itemId: attempt.microSkillId,
      rating: deriveCodeFsrsRating({ passed: attempt.passed }),
    });
  }
}
