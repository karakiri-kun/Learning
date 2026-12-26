import type { MathDerivationCheckpoint } from '../../types/course.ts';
import { formatEvalNumber } from './safeMathEvaluator.ts';

export type FadeLevel = 'guided' | 'half' | 'unassisted';

export interface RecommendFadeLevelParams {
  totalSteps: number;
  bktMasteryP?: number | null;
  priorAttempts?: number;
  noHintsMode?: boolean;
}

export interface FadeLevelOption {
  readonly level: FadeLevel;
  readonly label: string;
  readonly summary: string;
}

export const FADE_LEVEL_OPTIONS: readonly FadeLevelOption[] = [
  {
    level: 'guided',
    label: 'Worked Fade',
    summary: 'Study earlier worked steps, solve the final step',
  },
  {
    level: 'half',
    label: 'Half Fade',
    summary: 'Study the first half, complete the second half',
  },
  {
    level: 'unassisted',
    label: 'Full Solo',
    summary: 'Solve every intermediate step from scratch',
  },
] as const;

/**
 * Recommends a backward-fading scaffold level based on step count and BKT mastery.
 *
 * - `guided` (First Encounter): pre-reveals steps `0 .. N-2`, leaving only final step `N-1`.
 * - `half` (Developing): pre-reveals steps `0 .. floor(N/2) - 1`, learner solves second half.
 * - `unassisted` (Mastery Verification): `0` pre-revealed steps; learner solves all `N` steps.
 */
export function recommendFadeLevel({
  totalSteps,
  bktMasteryP,
  priorAttempts,
  noHintsMode = false,
}: RecommendFadeLevelParams): FadeLevel {
  if (noHintsMode || totalSteps <= 1) {
    return 'unassisted';
  }
  if (bktMasteryP != null && Number.isFinite(bktMasteryP) && bktMasteryP >= 0.78) {
    return 'unassisted';
  }
  if (
    (bktMasteryP != null && Number.isFinite(bktMasteryP) && bktMasteryP >= 0.45) ||
    (priorAttempts ?? 0) >= 1
  ) {
    return 'half';
  }
  return 'guided';
}

/**
 * Computes how many leading steps (`0 .. count - 1`) are pre-revealed as worked examples.
 * Guarantees that for any `totalSteps >= 1`, at least 1 final step remains for the learner.
 */
export function computeRevealedStepCount(totalSteps: number, level: FadeLevel): number {
  const safeTotal = Math.max(0, Math.floor(totalSteps));
  if (safeTotal <= 1 || level === 'unassisted') {
    return 0;
  }
  if (level === 'guided') {
    return safeTotal - 1;
  }
  return Math.min(safeTotal - 1, Math.floor(safeTotal / 2));
}

/**
 * Formats the canonical worked value of a checkpoint for display in a pre-revealed worked card.
 */
export function formatWorkedCheckpointValue(checkpoint: MathDerivationCheckpoint): string {
  const formatted = formatEvalNumber(checkpoint.expected);
  return checkpoint.unit ? `${formatted} ${checkpoint.unit}` : formatted;
}

/**
 * Produces a concise learner-facing summary of the active scaffold mode.
 */
export function describeFadeScaffoldState(totalSteps: number, level: FadeLevel): string {
  const safeTotal = Math.max(0, Math.floor(totalSteps));
  const revealed = computeRevealedStepCount(safeTotal, level);
  const remaining = Math.max(0, safeTotal - revealed);

  if (revealed === 0) {
    return remaining === 1
      ? 'Full solo · Solve step 1 from scratch.'
      : `Full solo · Solve all ${remaining} intermediate steps from scratch.`;
  }

  const firstLearnerStep = revealed + 1;
  const workedPhrase =
    revealed === 1 ? 'Step 1 worked' : `Steps 1–${revealed} worked`;
  const learnerPhrase =
    remaining === 1
      ? `solve final step ${safeTotal}`
      : `solve steps ${firstLearnerStep}–${safeTotal}`;

  return `${workedPhrase} · ${learnerPhrase}.`;
}
