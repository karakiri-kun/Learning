import type { CourseId } from '../../types/course.ts';
import { hasMathCramPack } from '../../data/courseSummaryCatalog.ts';
import type { FsrsDeck, FsrsRating } from '../../types/fsrs.ts';
import { loadFsrsCalibrationProfile } from './fsrsCalibration.ts';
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

function emitFsrsDeckUpdated(deck: FsrsDeck): void {
  for (const listener of listeners) {
    listener(deck);
  }
}

export function replaceFsrsDeck(
  nextDeck: FsrsDeck,
  source: 'local' | 'cloud' = 'local'
): void {
  saveFsrsDeckToStorage(nextDeck, source);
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
  stabilityScale?: number;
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

  const calibration = loadFsrsCalibrationProfile();
  const desiredRetention = params.desiredRetention ?? calibration.targetRetention;
  const stabilityScale =
    params.stabilityScale ?? (calibration.isCalibrated ? calibration.fittedStabilityScale : 1.0);

  const nextCard = scheduleFsrsCard(
    existing,
    params.rating,
    nowMs,
    desiredRetention,
    stabilityScale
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

const MS_PER_DAY = 86_400_000;

/**
 * Suspends (dismisses) a single FSRS card by setting `st: 4` and bumping `last`
 * so LWW cloud merge always propagates the suspension across devices.
 */
export function suspendFsrsCard(cardKey: string, nowMs = Date.now()): FsrsDeck {
  const deck = loadFsrsDeckFromStorage();
  const existing = deck[cardKey];
  if (!existing) return deck;
  const nextDeck: FsrsDeck = {
    ...deck,
    [cardKey]: {
      ...existing,
      st: 4,
      last: Math.max(nowMs, existing.last + 1),
    },
  };
  saveFsrsDeckToStorage(nextDeck);
  emitFsrsDeckUpdated(nextDeck);
  return nextDeck;
}

/**
 * Snoozes a single FSRS card by pushing `due` forward by `days` (default 7)
 * and bumping `last` so LWW cloud merge propagates the snooze.
 */
export function snoozeFsrsCard(cardKey: string, days = 7, nowMs = Date.now()): FsrsDeck {
  const deck = loadFsrsDeckFromStorage();
  const existing = deck[cardKey];
  if (!existing) return deck;
  const nextDeck: FsrsDeck = {
    ...deck,
    [cardKey]: {
      ...existing,
      due: Math.round(nowMs + days * MS_PER_DAY),
      last: Math.max(nowMs, existing.last + 1),
    },
  };
  saveFsrsDeckToStorage(nextDeck);
  emitFsrsDeckUpdated(nextDeck);
  return nextDeck;
}

/**
 * Suspends all active (`st !== 4`) FSRS cards belonging to `courseId`.
 */
export function suspendCourseFsrsCards(courseId: CourseId, nowMs = Date.now()): FsrsDeck {
  const deck = loadFsrsDeckFromStorage();
  const prefix = `${courseId}:`;
  let changed = false;
  const nextDeck: FsrsDeck = { ...deck };

  for (const [key, card] of Object.entries(deck)) {
    if (key.startsWith(prefix) && card.st !== 4) {
      nextDeck[key] = {
        ...card,
        st: 4,
        last: Math.max(nowMs, card.last + 1),
      };
      changed = true;
    }
  }

  if (!changed) return deck;
  saveFsrsDeckToStorage(nextDeck);
  emitFsrsDeckUpdated(nextDeck);
  return nextDeck;
}

/**
 * Restores all suspended (`st === 4`) FSRS cards for `courseId` back to active Review (`st: 2`).
 */
export function restoreCourseFsrsCards(courseId: CourseId, nowMs = Date.now()): FsrsDeck {
  const deck = loadFsrsDeckFromStorage();
  const prefix = `${courseId}:`;
  let changed = false;
  const nextDeck: FsrsDeck = { ...deck };

  for (const [key, card] of Object.entries(deck)) {
    if (key.startsWith(prefix) && card.st === 4) {
      nextDeck[key] = {
        ...card,
        st: 2,
        last: Math.max(nowMs, card.last + 1),
      };
      changed = true;
    }
  }

  if (!changed) return deck;
  saveFsrsDeckToStorage(nextDeck);
  emitFsrsDeckUpdated(nextDeck);
  return nextDeck;
}

/**
 * Restores all suspended (`st === 4`) FSRS cards across all courses back to active Review (`st: 2`).
 */
export function restoreAllSuspendedFsrsCards(nowMs = Date.now()): FsrsDeck {
  const deck = loadFsrsDeckFromStorage();
  let changed = false;
  const nextDeck: FsrsDeck = { ...deck };

  for (const [key, card] of Object.entries(deck)) {
    if (card.st === 4) {
      nextDeck[key] = {
        ...card,
        st: 2,
        last: Math.max(nowMs, card.last + 1),
      };
      changed = true;
    }
  }

  if (!changed) return deck;
  saveFsrsDeckToStorage(nextDeck);
  emitFsrsDeckUpdated(nextDeck);
  return nextDeck;
}
