/**
 * Procedural Quick-ID / Recognition Blitz templates for IEEE Std 754-2019 (Pure Math).
 */

import type { BlitzTemplateSpec } from './proceduralBlitzTemplatesProb.ts';

export const IEEE754_BLITZ_TEMPLATES: readonly BlitzTemplateSpec[] = [
  {
    courseId: 'ieee754',
    idPrefix: 'ieee-b-bias',
    conceptId: 'ieee-s1-bias-encode',
    stageId: 'ieee-cram-s1',
    correctModel: 'Exponent Bias (E = e + B)',
    distractors: ['Subnormal / Gradual Underflow', 'ULP Spacing', 'roundTiesToEven', 'Quiet NaN'],
    formulaId: 'ieee-m1-f4',
    formulaFallback: 'E = e + B,  B = 2^(w−1) − 1',
    build: (rng) => {
      const fmt = rng.pick(['binary32 (w=8)', 'binary64 (w=11)', 'binary16 (w=5)']);
      const e = rng.pick([-5, -3, -2, 4, 7]);
      return {
        prompt: `You normalize a nonzero ${fmt} value to true exponent e = ${e} and need the unsigned integer stored in its exponent field.`,
        cueWords: ['true exponent', 'unsigned integer', 'exponent field'],
        why: 'Adding B = 2^(w−1) − 1 shifts signed exponents e into unsigned stored integers E = e + B.',
      };
    },
  },
  {
    courseId: 'ieee754',
    idPrefix: 'ieee-b-hidden',
    conceptId: 'ieee-s1-normal-decode',
    stageId: 'ieee-cram-s1',
    correctModel: 'Hidden Leading Bit (1 + f)',
    distractors: ['Subnormal / Gradual Underflow', 'Signed Zero', 'Decimal64 Format', 'ULP Spacing'],
    formulaId: 'ieee-m1-f1',
    formulaFallback: 'x = (−1)^s · (1 + f) · 2^(E − B)',
    build: (rng) => {
      const bits = rng.pick(['23 stored fraction bits', '52 stored fraction bits']);
      const p = bits.startsWith('23') ? 24 : 53;
      return {
        prompt: `A normal float only stores ${bits}, yet achieves p = ${p} bits of significand precision without spending an extra bit.`,
        cueWords: ['normal float', 'significand precision'],
        why: 'Normal numbers always start with binary 1., so IEEE 754 omits it from storage and gains p = t + 1 precision.',
      };
    },
  },
  {
    courseId: 'ieee754',
    idPrefix: 'ieee-b-dyadic',
    conceptId: 'ieee-s2-exact-int',
    stageId: 'ieee-cram-s2',
    correctModel: 'Dyadic Rational Exactness',
    distractors: ['Machine Epsilon', 'roundTiesToEven', 'Subnormal / Gradual Underflow', 'Signed Zero'],
    formulaId: 'ieee-m2-f4',
    formulaFallback: 'Exact in base 2 ⟺ reduced denominator = 2^a',
    build: (rng) => {
      const dec = rng.pick(['0.1', '0.2', '0.3', '0.7']);
      return {
        prompt: `Why does the short decimal literal ${dec} repeat infinitely in binary32 and binary64 while 0.375 = 3/8 is stored with zero error?`,
        cueWords: ['repeat infinitely', 'zero error'],
        why: 'Only fractions whose reduced denominator is a pure power of 2 terminate in radix-2 floating-point.',
      };
    },
  },
  {
    courseId: 'ieee754',
    idPrefix: 'ieee-b-int-ceil',
    conceptId: 'ieee-s2-exact-int',
    stageId: 'ieee-cram-s2',
    correctModel: 'Consecutive Integer Ceiling (2^p)',
    distractors: ['Exponent Bias (E = e + B)', 'Quiet NaN', 'Subnormal / Gradual Underflow', 'Decimal64 Format'],
    formulaId: 'ieee-m2-f3',
    formulaFallback: 'N_exact = 2^p (first skipped = 2^p + 1)',
    build: (rng) => {
      const is32 = rng.int(0, 1) === 0;
      const val = is32 ? '16,777,217 (2^24 + 1)' : '9,007,199,254,740,993 (2^53 + 1)';
      return {
        prompt: `You increment an integer counter stored in ${is32 ? 'binary32' : 'binary64'} and it suddenly skips ${val}.`,
        cueWords: ['integer counter', 'skips'],
        why: 'Above 2^p, ULP spacing becomes 2, so odd integers starting at 2^p + 1 cannot be represented.',
      };
    },
  },
  {
    courseId: 'ieee754',
    idPrefix: 'ieee-b-ulp',
    conceptId: 'ieee-s3-ulp-spacing',
    stageId: 'ieee-cram-s3',
    correctModel: 'ULP Spacing',
    distractors: ['Machine Epsilon', 'Exponent Bias (E = e + B)', 'Signed Zero', 'Quiet NaN'],
    formulaId: 'ieee-m3-f3',
    formulaFallback: 'ulp(x) = 2^(e − t)',
    build: (rng) => {
      const e = rng.pick([20, 25, 28, 30]);
      return {
        prompt: `Find the exact gap between x = 2^${e} and the very next representable binary32 number above it.`,
        cueWords: ['exact gap', 'next representable'],
        why: 'ULP spacing ulp(x) = 2^(e − t) measures the step between adjacent floats in binade [2^e, 2^(e+1)).',
      };
    },
  },
  {
    courseId: 'ieee754',
    idPrefix: 'ieee-b-eps',
    conceptId: 'ieee-s3-ulp-spacing',
    stageId: 'ieee-cram-s3',
    correctModel: 'Machine Epsilon (ε = 2^(1−p))',
    distractors: ['Subnormal / Gradual Underflow', 'Consecutive Integer Ceiling (2^p)', 'Signed Zero', 'Decimal64 Format'],
    formulaId: 'ieee-m3-f4',
    formulaFallback: 'ε_mach = ulp(1) = 2^(1 − p)',
    build: (rng) => {
      const fmt = rng.pick(['binary32', 'binary64']);
      return {
        prompt: `Determine the smallest positive increment δ such that 1.0 + δ > 1.0 in ${fmt} arithmetic.`,
        cueWords: ['1.0 + δ > 1.0', 'smallest positive increment'],
        why: 'Machine epsilon ε_mach = ulp(1) = 2^(1−p) is the gap from 1.0 to the next float.',
      };
    },
  },
  {
    courseId: 'ieee754',
    idPrefix: 'ieee-b-subnormal',
    conceptId: 'ieee-s3-subnormal-exp',
    stageId: 'ieee-cram-s3',
    correctModel: 'Subnormal / Gradual Underflow',
    distractors: ['Hidden Leading Bit (1 + f)', 'Signed Zero', 'Quiet NaN', 'roundTiesToEven'],
    formulaId: 'ieee-m3-f1',
    formulaFallback: 'x = (−1)^s · f · 2^(1 − B)  (E = 0, f ≠ 0)',
    build: (rng) => {
      const fmt = rng.pick(['binary32', 'binary64']);
      return {
        prompt: `A ${fmt} word has stored exponent E = 0 and nonzero fraction bits, keeping x − y ≠ 0 whenever x ≠ y near zero.`,
        cueWords: ['E = 0', 'nonzero fraction', 'x − y ≠ 0'],
        why: 'Subnormals (E = 0, f ≠ 0) drop the hidden 1 and fix e = 1 − B to guarantee gradual underflow.',
      };
    },
  },
  {
    courseId: 'ieee754',
    idPrefix: 'ieee-b-ties',
    conceptId: 'ieee-s4-ties-to-even',
    stageId: 'ieee-cram-s4',
    correctModel: 'roundTiesToEven',
    distractors: ['ULP Spacing', 'Subnormal / Gradual Underflow', 'Quiet NaN', 'Decimal64 Format'],
    formulaId: 'ieee-m4-f1',
    formulaFallback: 'Exact midpoint → neighbor with LSB = 0',
    build: (rng) => {
      const half = rng.pick(['halfway', 'equidistant']);
      return {
        prompt: `An exact sum lands ${half} between two representable floats; default IEEE 754 selects the neighbor with LSB = 0 to avoid drift.`,
        cueWords: [half, 'LSB = 0', 'drift'],
        why: 'roundTiesToEven breaks exact midpoints toward the even significand (LSB = 0).',
      };
    },
  },
  {
    courseId: 'ieee754',
    idPrefix: 'ieee-b-nan',
    conceptId: 'ieee-s4-special-laws',
    stageId: 'ieee-cram-s4',
    correctModel: 'Invalid Operation (qNaN)',
    distractors: ['Signed Zero', 'roundTiesToEven', 'Subnormal / Gradual Underflow', 'ULP Spacing'],
    formulaId: 'ieee-m4-f4',
    formulaFallback: '0/0, ∞ − ∞, 0 × ∞ → qNaN (NaN == NaN is false)',
    build: (rng) => {
      const expr = rng.pick(['(+∞) − (+∞)', '0.0 / 0.0', '0.0 × (+∞)', '(+∞) / (+∞)']);
      return {
        prompt: `An IEEE 754 hardware unit evaluates the indeterminate expression ${expr} and sets all exponent bits to 1 with nonzero payload.`,
        cueWords: ['indeterminate', 'exponent bits to 1', 'nonzero payload'],
        why: 'Indeterminate forms raise Invalid Operation and return a quiet NaN (E = all 1s, f ≠ 0).',
      };
    },
  },
  {
    courseId: 'ieee754',
    idPrefix: 'ieee-b-decimal',
    conceptId: 'ieee-s4-special-laws',
    stageId: 'ieee-cram-s4',
    correctModel: 'Decimal64 Format (β = 10)',
    distractors: ['Dyadic Rational Exactness', 'Subnormal / Gradual Underflow', 'Machine Epsilon (ε = 2^(1−p))', 'Exponent Bias (E = e + B)'],
    formulaId: 'ieee-m4-f5',
    formulaFallback: 'x = (−1)^s · c · 10^q (decimal64: p = 16)',
    build: (rng) => {
      const domain = rng.pick(['banking ledger', 'tax invoice', 'currency settlement']);
      return {
        prompt: `A ${domain} requires 0.10 + 0.20 = 0.30 with zero base-conversion error and 16 exact decimal digits in 64 bits.`,
        cueWords: ['zero base-conversion error', '16 exact decimal digits'],
        why: 'IEEE 754 decimal64 uses radix β = 10 with p = 16 exact decimal digits so tenths never repeat.',
      };
    },
  },
];
