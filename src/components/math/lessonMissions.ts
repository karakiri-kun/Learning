import {
  decodeBitsToNumber,
  getBitAt,
  type DecodedIeee754,
} from '../../utils/visualizers/ieee754Bits';
import type { IeeeFieldRole } from './mathLessonFlow';

export interface BayesPreset {
  readonly id: 'rare' | 'spam' | 'high';
  readonly label: string;
  readonly prevalence: number;
  readonly sensitivity: number;
  readonly falsePos: number;
}

export const BAYES_PRESETS: readonly BayesPreset[] = [
  { id: 'rare', label: 'Rare Disease (1%)', prevalence: 1, sensitivity: 95, falsePos: 5 },
  { id: 'spam', label: 'Spam Filter (20%)', prevalence: 20, sensitivity: 92, falsePos: 4 },
  { id: 'high', label: 'High Risk (40%)', prevalence: 40, sensitivity: 90, falsePos: 10 },
];

export interface BayesLiveState {
  readonly prevalencePct: number;
  readonly sensitivityPct: number;
  readonly falsePosPct: number;
  readonly posterior: number;
  readonly tpCount: number;
  readonly fpCount: number;
}

export interface IeeeDiscoveryMission {
  readonly id: string;
  readonly prompt: string;
  readonly highlightRole: IeeeFieldRole;
  readonly revealBits32: bigint;
  readonly ahaText: string;
  readonly check: (decoded: DecodedIeee754) => boolean;
}

export interface BayesDiscoveryMission {
  readonly id: string;
  readonly prompt: string;
  readonly revealState: {
    readonly prevalence: number;
    readonly sensitivity: number;
    readonly falsePos: number;
  };
  readonly ahaText: string;
  readonly check: (state: BayesLiveState) => boolean;
}

export interface HeroChamberBit {
  readonly bitIndex: number;
  readonly value: 0 | 1;
  readonly weightLabel: string;
}

export interface IeeeHeroChamberView {
  readonly signBit: 0 | 1;
  readonly signSymbol: '+' | '−';
  readonly expBits: readonly HeroChamberBit[];
  readonly topFracBits: readonly HeroChamberBit[];
  readonly lowFracBits: readonly HeroChamberBit[];
  readonly lowFracNonZeroCount: number;
  readonly leadingBitLabel: '1' | '0' | 'special';
  readonly expScaleLabel: string;
  readonly significandLabel: string;
}

const EXP_WEIGHT_LABELS = ['128', '64', '32', '16', '8', '4', '2', '1'] as const;
const TOP_FRAC_WEIGHT_LABELS = [
  '½',
  '¼',
  '⅛',
  '¹⁄₁₆',
  '¹⁄₃₂',
  '¹⁄₆₄',
  '¹⁄₁₂₈',
  '¹⁄₂₅₆',
] as const;

export function getIeeeMissionsForModule(moduleId: string): readonly IeeeDiscoveryMission[] {
  switch (moduleId) {
    case 'ieee-m1':
      return [
        {
          id: 'm1-sign',
          prompt: 'Flip the rose Sign bit once to turn −6.5 positive (+6.5).',
          highlightRole: 'sign',
          revealBits32: 0x40d0_0000n, // +6.5
          ahaText: 'Sign bit s = 0 flips −6.5 to +6.5 without touching the other 31 bits.',
          check: (d) => d.sign === 0,
        },
        {
          id: 'm1-exp',
          prompt: 'Lower Exponent E from 129 to 128 (e = +1) so 2^(E−127) drops from 4× to 2×.',
          highlightRole: 'exp',
          revealBits32: 0x4050_0000n, // +3.25
          ahaText: 'Adding 127 is called exponent biasing — storing the biased exponent E = e + 127 lets hardware encode negative and positive exponents in 0–255 (where 127 means 0).',
          check: (d) => d.exponentRaw === 128,
        },
        {
          id: 'm1-six',
          prompt: 'Keep E = 129 (or +½ ON) and clear the +⅛ Fraction bit to land on ±6.0 (1.5 × 2²).',
          highlightRole: 'frac',
          revealBits32: 0x40c0_0000n, // +6.0
          ahaText: 'The implicit leading 1 + ½ = 1.5 is called the significand (also called the mantissa) — times 2^(129−127) = 4, it gives magnitude 6.0.',
          check: (d) => Math.abs(decodeBitsToNumber(d.bits, d.format)) === 6,
        },
      ];
    case 'ieee-m2':
      return [
        {
          id: 'm2-exact-half',
          prompt: 'Turn on only the +½ bit (with E = 127) to build an exact power-of-2 fraction (dyadic): 1.5.',
          highlightRole: 'frac',
          revealBits32: 0x3fc0_0000n, // 1.5
          ahaText: 'Fractions with power-of-2 denominators terminate cleanly in binary with zero rounding error.',
          check: (d) => Math.abs(decodeBitsToNumber(d.bits, d.format) - 1.5) < 1e-9,
        },
        {
          id: 'm2-repeating',
          prompt: 'Inspect 0.1 — notice its repeating ...1001... tail causes ~0.10000000149.',
          highlightRole: 'frac',
          revealBits32: 0x3dcc_cccdn, // 0.1f32
          ahaText: '1/10 repeats forever in base 2 just like 1/3 repeats in base 10, forcing a tiny rounding error.',
          check: (d) => d.hex === '0x3DCCCCCD',
        },
      ];
    case 'ieee-m3':
      return [
        {
          id: 'm3-subnormal',
          prompt: 'Set Exponent E = 0 with a tiny fraction bit to enter the Subnormal zone.',
          highlightRole: 'exp',
          revealBits32: 0x0000_0001n, // min subnormal
          ahaText: 'At E = 0, dropping the hidden 1 lets subnormal (denormal) floats step smoothly to zero — a feature called gradual underflow.',
          check: (d) => d.classification === 'Subnormal',
        },
        {
          id: 'm3-binade',
          prompt: 'Step Exponent E up to 128 (e = +1) and compare the ULP spacing.',
          highlightRole: 'exp',
          revealBits32: 0x4000_0000n, // 2.0
          ahaText: 'Each power-of-2 range [2^e, 2^(e+1)) is called a binade — stepping up one binade doubles 1 ULP (Unit in the Last Place), 2^(e−23).',
          check: (d) => d.exponentRaw >= 128 && d.classification === 'Normal',
        },
      ];
    case 'ieee-m4':
      return [
        {
          id: 'm4-inf',
          prompt: 'Set all Exponent bits to 1 (E = 255) with Fraction = 0 to create Infinity.',
          highlightRole: 'exp',
          revealBits32: 0x7f80_0000n, // +Infinity
          ahaText: 'All-1s exponent (E = 255) with zero fraction reserves ±∞ for overflow and division by zero.',
          check: (d) => d.classification === '+Infinity' || d.classification === '-Infinity',
        },
        {
          id: 'm4-nan',
          prompt: 'Keep E = 255 and flip any Fraction bit to turn Infinity into NaN.',
          highlightRole: 'frac',
          revealBits32: 0x7fc0_0000n, // qNaN
          ahaText: 'With E = 255, any nonzero fraction bit encodes NaN (Not a Number) — a sentinel for invalid operations like ∞ − ∞.',
          check: (d) => d.classification === 'qNaN' || d.classification === 'sNaN',
        },
      ];
    default:
      return [];
  }
}

export function getBayesMissionsForModule(moduleId: string): readonly BayesDiscoveryMission[] {
  if (moduleId !== 'prob-m1') return [];
  return [
    {
      id: 'bayes-rare',
      prompt: 'Slide "How common is it?" down to 1% (rare condition) and check the positive pool.',
      revealState: { prevalence: 1, sensitivity: 95, falsePos: 5 },
      ahaText: 'At 1% prevalence (prior / base rate), false positives swamp true positives 99-to-1 — this is called the base-rate fallacy.',
      check: (s) => s.prevalencePct <= 1.5,
    },
    {
      id: 'bayes-common',
      prompt: 'Now raise prevalence to 30% or higher and watch the posterior bar flip.',
      revealState: { prevalence: 35, sensitivity: 95, falsePos: 5 },
      ahaText: 'Same test accuracy — totally different updated odds (called the posterior probability P(Condition | Positive)) once the prior is high!',
      check: (s) => s.prevalencePct >= 30,
    },
  ];
}

export function formatIeeeHeroBreakdown(decoded: DecodedIeee754): IeeeHeroChamberView {
  const expBits: HeroChamberBit[] = [];
  for (let offset = 0; offset < 8; offset += 1) {
    const bitIndex = 30 - offset;
    expBits.push({
      bitIndex,
      value: getBitAt(decoded.bits, bitIndex),
      weightLabel: EXP_WEIGHT_LABELS[offset],
    });
  }

  const topFracBits: HeroChamberBit[] = [];
  for (let offset = 0; offset < 8; offset += 1) {
    const bitIndex = 22 - offset;
    topFracBits.push({
      bitIndex,
      value: getBitAt(decoded.bits, bitIndex),
      weightLabel: TOP_FRAC_WEIGHT_LABELS[offset],
    });
  }

  const lowFracBits: HeroChamberBit[] = [];
  let lowFracNonZeroCount = 0;
  for (let bitIndex = 14; bitIndex >= 0; bitIndex -= 1) {
    const val = getBitAt(decoded.bits, bitIndex);
    if (val === 1) lowFracNonZeroCount += 1;
    lowFracBits.push({
      bitIndex,
      value: val,
      weightLabel: `2^−${23 - bitIndex}`,
    });
  }

  const maxExp = (1 << decoded.expBitCount) - 1;
  const leadingBitLabel: '1' | '0' | 'special' =
    decoded.exponentRaw === maxExp ? 'special' : decoded.exponentRaw === 0 ? '0' : '1';

  const expScaleLabel =
    decoded.exponentRaw === maxExp
      ? 'E = 255 (special)'
      : decoded.exponentRaw === 0
        ? `2^(${1 - decoded.bias})`
        : `2^(${decoded.unbiasedExponent >= 0 ? `+${decoded.unbiasedExponent}` : decoded.unbiasedExponent})`;

  let significandLabel: string;
  if (decoded.exponentRaw === maxExp) {
    significandLabel = decoded.fractionBits === 0n ? 'f = 0 → ∞' : 'f ≠ 0 → NaN';
  } else {
    const leading = decoded.exponentRaw === 0 ? 0 : 1;
    const fracVal = Number(decoded.fractionBits) / Math.pow(2, decoded.fracBitCount);
    const total = leading + fracVal;
    significandLabel =
      total > 0 && total < 1e-4
        ? total.toExponential(2)
        : lowFracNonZeroCount === 0
          ? Number.isInteger(total)
            ? `${total}.0`
            : String(Number(total.toFixed(6)))
          : total.toFixed(5);
  }

  return {
    signBit: decoded.sign,
    signSymbol: decoded.sign === 1 ? '−' : '+',
    expBits,
    topFracBits,
    lowFracBits,
    lowFracNonZeroCount,
    leadingBitLabel,
    expScaleLabel,
    significandLabel,
  };
}
