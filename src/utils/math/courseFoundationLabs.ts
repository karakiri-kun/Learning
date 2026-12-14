import type { FoundationMission, LessonChapterSpec } from './foundationsEngine';

export interface MarbleChanceState {
  readonly greenCount: number;
  readonly total: number;
  readonly notCount: number;
  readonly pct: number;
  readonly notPct: number;
  readonly decimalText: string;
  readonly notDecimalText: string;
  readonly zoneLabel: string;
}

export function computeMarbleChance(rawGreen: number, total = 10): MarbleChanceState {
  const safeTotal = Math.max(1, Math.trunc(total));
  const greenCount = Math.max(0, Math.min(safeTotal, Math.trunc(rawGreen)));
  const notCount = safeTotal - greenCount;
  const prob = greenCount / safeTotal;
  const notProb = notCount / safeTotal;
  const pct = Math.round(prob * 100);
  const notPct = 100 - pct;

  const zoneLabel =
    greenCount === 0
      ? 'Impossible (never happens)'
      : greenCount === safeTotal
        ? 'Certain (always happens)'
        : pct === 50
          ? '50 / 50 (like a fair coin)'
          : pct < 50
            ? 'Less likely than not'
            : 'More likely than not';

  return {
    greenCount,
    total: safeTotal,
    notCount,
    pct,
    notPct,
    decimalText: prob === 0 ? '0' : prob === 1 ? '1' : prob.toFixed(1),
    notDecimalText: notProb === 0 ? '0' : notProb === 1 ? '1' : notProb.toFixed(1),
    zoneLabel,
  };
}

export const PROB_CHANCE_MISSIONS: readonly FoundationMission<number>[] = [
  {
    id: 'prob-chance-half',
    prompt: 'Tap marbles until 5 of the 10 are green to make a 50/50 chance.',
    ahaText: '5 out of 10 = 0.5 = 50%. Probability is favorable outcomes (an event) divided by all possible outcomes (the sample space).',
    revealValue: 5,
    check: (count) => count === 5,
  },
  {
    id: 'prob-chance-certain',
    prompt: 'Now set all 10 marbles green (or 0 green) to see the two limits of probability.',
    ahaText: 'Every probability lives between 0 (impossible) and 1 (certain) — and the chance of NOT happening (1 − P) is called the complement.',
    revealValue: 10,
    check: (count) => count === 0 || count === 10,
  },
];

export type WeatherFilterMode = 'overview' | 'and' | 'or';

export interface WeatherCell {
  readonly index: number;
  readonly rainy: boolean;
  readonly windy: boolean;
}

export interface WeatherOverlapState {
  readonly total: number;
  readonly rainCount: number;
  readonly windCount: number;
  readonly overlapCount: number;
  readonly eitherCount: number;
  readonly cells: readonly WeatherCell[];
}

export function computeWeatherOverlap(
  rawOverlap: number,
  rainCount = 8,
  windCount = 6,
  total = 20
): WeatherOverlapState {
  const maxOverlap = Math.min(rainCount, windCount);
  const overlapCount = Math.max(0, Math.min(maxOverlap, Math.trunc(rawOverlap)));
  const rainOnly = rainCount - overlapCount;
  const windOnly = windCount - overlapCount;
  const eitherCount = rainCount + windCount - overlapCount;

  const cells: WeatherCell[] = Array.from({ length: total }, (_, index) => {
    if (index < overlapCount) return { index, rainy: true, windy: true };
    if (index < overlapCount + rainOnly) return { index, rainy: true, windy: false };
    if (index < overlapCount + rainOnly + windOnly) return { index, rainy: false, windy: true };
    return { index, rainy: false, windy: false };
  });

  return {
    total,
    rainCount,
    windCount,
    overlapCount,
    eitherCount,
    cells,
  };
}

export interface WeatherMissionState {
  readonly filterMode: WeatherFilterMode;
  readonly overlapCount: number;
}

export const PROB_COMBINE_MISSIONS: readonly FoundationMission<WeatherMissionState>[] = [
  {
    id: 'prob-combine-and',
    prompt: 'Tap "Both (AND)" to highlight only the days that are Rainy AND Windy at once.',
    ahaText: 'AND (written A ∩ B) is called the intersection — it keeps only the overlap that belongs to both events at once.',
    revealValue: { filterMode: 'and', overlapCount: 3 },
    check: (s) => s.filterMode === 'and',
  },
  {
    id: 'prob-combine-or',
    prompt: 'Now tap "Either (OR)" and notice why we subtract the green overlap once.',
    ahaText: 'OR (written A ∪ B) is called the union: Rainy + Windy minus the overlap (Inclusion–Exclusion) so overlap days are never counted twice!',
    revealValue: { filterMode: 'or', overlapCount: 3 },
    check: (s) => s.filterMode === 'or',
  },
];

export interface VectorCombineState {
  readonly a: number;
  readonly b: number;
  readonly ux: number;
  readonly uy: number;
  readonly vx: number;
  readonly vy: number;
  readonly x: number;
  readonly y: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly hitTarget: boolean;
}

export function computeVectorCombination(
  rawA: number,
  rawB: number,
  targetOverride?: { x: number; y: number }
): VectorCombineState {
  const a = Math.max(-2, Math.min(3, Math.trunc(rawA)));
  const b = Math.max(-2, Math.min(3, Math.trunc(rawB)));
  const ux = 2 * a;
  const uy = 1 * a;
  const vx = -1 * b;
  const vy = 2 * b;
  const x = ux + vx;
  const y = uy + vy;
  const targetX = targetOverride?.x ?? 3;
  const targetY = targetOverride?.y ?? 4;
  return {
    a,
    b,
    ux,
    uy,
    vx,
    vy,
    x,
    y,
    targetX,
    targetY,
    hitTarget: x === targetX && y === targetY,
  };
}

export const LA_COMBINE_MISSIONS: readonly FoundationMission<{ a: number; b: number }>[] = [
  {
    id: 'la-add-unscaled',
    prompt: 'First, keep a = 1 and slide b to 1 so you add vector v = [−1, 2] tip-to-tail onto u = [2, 1] to reach [1, 3].',
    ahaText: '[2, 1] + [−1, 2] = [1, 3]! Adding two vectors simply walks the second arrow starting from the tip of the first.',
    revealValue: { a: 1, b: 1 },
    check: ({ a, b }) => a === 1 && b === 1,
  },
  {
    id: 'la-combine-target',
    prompt: 'Now adjust both scalars a and b so your blue + green path lands right on the star [3, 4].',
    ahaText: '2×[2, 1] + 1×[−1, 2] = [3, 4]! Stacking scaled arrows tip-to-tail is what linear algebra calls a linear combination.',
    revealValue: { a: 2, b: 1 },
    check: ({ a, b }) => computeVectorCombination(a, b).hitTarget,
  },
];

export interface SignalShiftState {
  readonly shift: number;
  readonly reversed: boolean;
  readonly formulaText: string;
  readonly plainEnglish: string;
  readonly peakAt: number;
}

export function describeTimeTransform(rawShift: number, reversed: boolean): SignalShiftState {
  const shift = Math.max(-3, Math.min(3, Math.trunc(rawShift)));
  const peakAt = reversed ? -shift : shift;
  const absShift = Math.abs(shift);

  let formulaText = 'x(t)';
  if (!reversed) {
    if (shift > 0) formulaText = `x(t − ${absShift})`;
    else if (shift < 0) formulaText = `x(t + ${absShift})`;
  } else {
    if (shift === 0) formulaText = 'x(−t)';
    else if (shift > 0) formulaText = `x(−t − ${absShift})`;
    else formulaText = `x(−t + ${absShift})`;
  }

  let plainEnglish = 'Original pulse centered right at t = 0.';
  if (reversed && shift === 0) {
    plainEnglish = 'Time plays backward: left and right swap across t = 0.';
  } else if (!reversed && shift > 0) {
    plainEnglish = `Delayed by ${absShift}s: the peak arrives later at t = +${absShift}, which is why the formula subtracts ${absShift}.`;
  } else if (!reversed && shift < 0) {
    plainEnglish = `Shifted earlier by ${absShift}s: the peak arrives sooner at t = −${absShift}.`;
  } else if (reversed) {
    plainEnglish = `Reversed and shifted: peak now lands at t = ${peakAt >= 0 ? `+${peakAt}` : peakAt}.`;
  }

  return { shift, reversed, formulaText, plainEnglish, peakAt };
}

export const SNS_SHIFT_MISSIONS: readonly FoundationMission<{ shift: number; reversed: boolean }>[] = [
  {
    id: 'sns-delay-right',
    prompt: 'Slide the wave 2 seconds later (to the right) and watch the formula write t − 2.',
    ahaText: 'Subtracting 2 from t is called a time delay (a time shift right) — the peak waits until t = 2 for (t − 2) to reach zero!',
    revealValue: { shift: 2, reversed: false },
    check: ({ shift, reversed }) => shift === 2 && !reversed,
  },
  {
    id: 'sns-flip-time',
    prompt: 'Toggle "Reverse Time" to mirror the centered pulse cleanly across t = 0 as x(−t).',
    ahaText: 'Replacing t with −t is called time reversal — playing the recording backward by mirroring across t = 0.',
    revealValue: { shift: 0, reversed: true },
    check: ({ reversed }) => reversed,
  },
];

export function getNonIeeeTopic1FoundationChapters(moduleId: string): LessonChapterSpec[] | null {
  if (moduleId === 'prob-m1') {
    return [
      {
        id: 'found-prob-chance',
        label: 'What Chance Means',
        shortLabel: 'Chance',
        headline: 'What a Probability Really Is',
        subtitle:
          'Before any formulas, probability is just counting: how many outcomes match what you want out of every possible outcome.',
        nextCtaLabel: 'Continue',
      },
      {
        id: 'found-prob-combine',
        label: 'AND vs OR',
        shortLabel: 'AND vs OR',
        headline: 'Combining Two Clues: Both vs. Either',
        subtitle:
          'Two things can happen on the same day. See the difference between requiring both (AND) versus accepting either one (OR).',
        nextCtaLabel: 'Continue',
      },
      {
        id: 'found-primer',
        label: 'Shrinking the World',
        shortLabel: 'Conditioning',
        headline: 'When a New Clue Rules Out Possibilities',
        subtitle:
          'Now imagine 100 equally likely tiles. Learning Clue B happened crosses out tiles outside B — updating odds this way is called conditional probability P(A | B).',
        nextCtaLabel: 'Continue',
      },
    ];
  }

  if (moduleId === 'la-m1') {
    return [
      {
        id: 'found-primer',
        label: 'Arrows & Lists',
        shortLabel: 'Vectors',
        headline: 'Numbers That Point Somewhere',
        subtitle:
          'An ordered list [x, y] with direction is called a vector (with components x, y). Multiplying by a plain number (a scalar) stretches or flips it.',
        nextCtaLabel: 'Continue',
      },
      {
        id: 'found-la-combine',
        label: 'Stacking Moves',
        shortLabel: 'Combining',
        headline: 'Reaching Any Spot by Stacking Two Moves',
        subtitle:
          'Scaling two vectors and placing them tip-to-tail (vector addition) is called a linear combination — all spots you can reach form their span.',
        nextCtaLabel: 'Continue',
      },
    ];
  }

  if (moduleId === 'sns-m1') {
    return [
      {
        id: 'found-primer',
        label: 'Waves & Samples',
        shortLabel: 'Signals',
        headline: 'Smooth Waves and Digital Snapshots',
        subtitle:
          'A smooth real-world wave x(t) is a continuous-time (CT) signal; evenly spaced snapshots x[n] inside a computer form a discrete-time (DT) signal.',
        nextCtaLabel: 'Continue',
      },
      {
        id: 'found-sns-shift',
        label: 'Shifting Time',
        shortLabel: 'Time Shift',
        headline: 'Sliding and Flipping a Signal in Time',
        subtitle:
          'Sliding a pulse earlier/later is a time shift, and mirroring across zero is time reversal. Notice how delaying right writes a minus sign inside x(t − t₀).',
        nextCtaLabel: 'Continue',
      },
    ];
  }

  return null;
}
