import type { CompactFsrsCard, FsrsCardState, FsrsRating } from '../../types/fsrs.ts';

export const MS_PER_DAY = 86_400_000;
const MS_PER_MINUTE = 60_000;

/**
 * Official Open-Spaced-Repetition FSRS-6 default 21-parameter genome (w0..w20).
 * Includes native same-day review stability parameters (w17..w19) and power-law decay (w20).
 */
const FSRS6_DEFAULT_WEIGHTS: readonly number[] = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001,
  1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014,
  1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
];

const DECAY = -FSRS6_DEFAULT_WEIGHTS[20];
const FACTOR = Math.pow(0.9, 1 / DECAY) - 1;
const MIN_STABILITY = 0.01;
const MAX_STABILITY = 365;
const MIN_DIFFICULTY = 1;
const MAX_DIFFICULTY = 10;
const MIN_STABILITY_SCALE = 0.65;
const MAX_STABILITY_SCALE = 1.5;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * Computes current recall probability R(t, S) in [0, 1] using the FSRS-6 power forgetting curve.
 */
export function computeRetrievability(elapsedDays: number, stabilityDays: number): number {
  if (stabilityDays <= 0) return 0;
  if (elapsedDays <= 0) return 1;
  return clamp(Math.pow(1 + (FACTOR * elapsedDays) / stabilityDays, DECAY), 0, 1);
}

/**
 * Computes interval in days until recall probability drops to `desiredRetention`.
 */
export function computeIntervalDays(
  stabilityDays: number,
  desiredRetention = 0.9
): number {
  const r = clamp(desiredRetention, 0.7, 0.98);
  const raw = (stabilityDays / FACTOR) * (Math.pow(r, 1 / DECAY) - 1);
  return clamp(raw, 1 / 144, MAX_STABILITY); // >= 10 minutes, <= 1 year
}

/**
 * Smoothly tightens desired retention as an exam date approaches (no sudden step cliffs):
 * continuous exponential ramp from 0.90 (far away) up to 0.96 (exam day).
 */
export function computeExamAwareRetention(daysUntilExam?: number | null): number {
  if (daysUntilExam == null || !Number.isFinite(daysUntilExam) || daysUntilExam < 0) {
    return 0.9;
  }
  if (daysUntilExam >= 30) return 0.9;
  const smooth = 0.9 + 0.06 * Math.exp(-daysUntilExam / 8);
  return Math.round(clamp(smooth, 0.9, 0.96) * 1000) / 1000;
}

function initialDifficulty(rating: FsrsRating, w = FSRS6_DEFAULT_WEIGHTS): number {
  return clamp(w[4] - Math.exp(w[5] * (rating - 1)) + 1, MIN_DIFFICULTY, MAX_DIFFICULTY);
}

function initialStability(rating: FsrsRating, w = FSRS6_DEFAULT_WEIGHTS): number {
  return clamp(w[rating - 1], MIN_STABILITY, MAX_STABILITY);
}

function nextDifficulty(d: number, rating: FsrsRating, w = FSRS6_DEFAULT_WEIGHTS): number {
  const deltaD = -w[6] * (rating - 3);
  const damped = d + (deltaD * (10 - d)) / 9;
  const meanReverted = w[7] * initialDifficulty(4, w) + (1 - w[7]) * damped;
  return clamp(meanReverted, MIN_DIFFICULTY, MAX_DIFFICULTY);
}

function sameDayStability(
  s: number,
  rating: FsrsRating,
  w = FSRS6_DEFAULT_WEIGHTS
): number {
  const factor = Math.exp(w[17] * (rating - 3 + w[18])) * Math.pow(Math.max(s, MIN_STABILITY), -w[19]);
  const updated = s * factor;
  if (rating >= 3) {
    return clamp(Math.max(s, updated), MIN_STABILITY, MAX_STABILITY);
  }
  return clamp(updated, MIN_STABILITY, MAX_STABILITY);
}

function nextRecallStability(
  d: number,
  s: number,
  r: number,
  rating: FsrsRating,
  w = FSRS6_DEFAULT_WEIGHTS
): number {
  const hardPenalty = rating === 2 ? w[15] : 1;
  const easyBonus = rating === 4 ? w[16] : 1;
  const growth =
    Math.exp(w[8]) *
    (11 - d) *
    Math.pow(Math.max(s, MIN_STABILITY), -w[9]) *
    (Math.exp(w[10] * (1 - r)) - 1) *
    hardPenalty *
    easyBonus;
  return clamp(s * (1 + Math.max(0, growth)), MIN_STABILITY, MAX_STABILITY);
}

function nextForgetStability(
  d: number,
  s: number,
  r: number,
  w = FSRS6_DEFAULT_WEIGHTS
): number {
  const sPost =
    w[11] *
    Math.pow(d, -w[12]) *
    (Math.pow(Math.max(s, MIN_STABILITY) + 1, w[13]) - 1) *
    Math.exp(w[14] * (1 - r));
  return clamp(Math.min(s, sPost), MIN_STABILITY, MAX_STABILITY);
}

/**
 * Schedules the next FSRS-6 state for a card given a review outcome at `nowMs`.
 * Optional `stabilityScale` (clamped to `[0.65, 1.50]`, default `1.0`) applies
 * a learner's personalized FSRS-6 calibration multiplier proportionally to stability.
 */
export function scheduleFsrsCard(
  existing: CompactFsrsCard | undefined,
  rating: FsrsRating,
  nowMs: number,
  desiredRetention = 0.9,
  stabilityScale = 1.0
): CompactFsrsCard {
  const scale = Number.isFinite(stabilityScale)
    ? clamp(stabilityScale, MIN_STABILITY_SCALE, MAX_STABILITY_SCALE)
    : 1.0;

  // First review ever (New card)
  if (!existing || existing.r === 0) {
    const s = clamp(initialStability(rating) * scale, MIN_STABILITY, MAX_STABILITY);
    const d = initialDifficulty(rating);
    const nextState: FsrsCardState = rating === 1 ? 1 : 2;
    const intervalMs =
      rating === 1
        ? 15 * MS_PER_MINUTE
        : rating === 2
          ? Math.min(computeIntervalDays(s, desiredRetention), 0.5) * MS_PER_DAY
          : computeIntervalDays(s, desiredRetention) * MS_PER_DAY;
    return {
      s: round2(s),
      d: round2(d),
      due: Math.round(nowMs + intervalMs),
      last: nowMs,
      r: 1,
      l: rating === 1 ? 1 : 0,
      st: nextState,
    };
  }

  const elapsedDays = Math.max(0, (nowMs - existing.last) / MS_PER_DAY);
  const dNext = nextDifficulty(existing.d, rating);

  let sNext: number;
  if (elapsedDays < 1) {
    sNext = sameDayStability(existing.s, rating);
  } else {
    const r = computeRetrievability(elapsedDays, existing.s);
    sNext =
      rating === 1
        ? nextForgetStability(existing.d, existing.s, r)
        : nextRecallStability(existing.d, existing.s, r, rating);
  }
  if (scale !== 1.0) {
    sNext = clamp(sNext * scale, MIN_STABILITY, MAX_STABILITY);
  }

  const isLapse = rating === 1;
  const nextState: FsrsCardState = isLapse ? 3 : 2;
  const intervalMs = isLapse
    ? 15 * MS_PER_MINUTE
    : computeIntervalDays(sNext, desiredRetention) * MS_PER_DAY;

  return {
    s: round2(sNext),
    d: round2(dNext),
    due: Math.round(nowMs + intervalMs),
    last: nowMs,
    r: existing.r + 1,
    l: existing.l + (isLapse ? 1 : 0),
    st: nextState,
  };
}

/**
 * Returns live retrievability [0, 1] for an existing card at `nowMs`.
 */
export function getCardRetrievability(card: CompactFsrsCard, nowMs: number): number {
  const elapsedDays = Math.max(0, (nowMs - card.last) / MS_PER_DAY);
  return computeRetrievability(elapsedDays, card.s);
}

/**
 * Formats a learner-friendly memory health label (avoids exposing raw S/D jargon).
 */
export function formatFsrsStatusLabel(card: CompactFsrsCard, nowMs: number): string {
  const diffMs = card.due - nowMs;
  if (diffMs <= 0) {
    const overdueDays = Math.floor(Math.abs(diffMs) / MS_PER_DAY);
    return overdueDays >= 1 ? `Overdue ${overdueDays}d` : 'Due now';
  }
  const hoursLeft = diffMs / (60 * MS_PER_MINUTE);
  if (hoursLeft < 24) {
    return `Due in ${Math.max(1, Math.round(hoursLeft))}h`;
  }
  const daysLeft = Math.round(diffMs / MS_PER_DAY);
  return `Solid · ${daysLeft}d`;
}
