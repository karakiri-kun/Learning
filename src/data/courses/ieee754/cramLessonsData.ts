/**
 * Interactive Guided Stage Lessons & 60-Second "Spot the IEEE 754 Concept" Blitz
 * for IEEE Std 754-2019 (Pure Mathematical Concepts) 1-Day Cram.
 */

import type {
  DistributionBlitzItem,
  GuidedStageLessonSpec,
} from '../probability/cramLessonsData.ts';

export const IEEE754_GUIDED_STAGE_LESSONS: Readonly<Record<string, GuidedStageLessonSpec>> = {
  'ieee-cram-s1': {
    stageId: 'ieee-cram-s1',
    stageNumber: 1,
    title: 'Sign, Exponent Bias & Hidden Leading 1',
    visualizerKind: 'ieee754-bits',
    intuitionPrimer: {
      coreIdea:
        'A floating-point number is just scientific notation written in binary: a sign bit, a shifted exponent, and fractional bits after the binary point. Because every nonzero binary number can be shifted until its first digit is 1, IEEE 754 doesn’t waste a bit storing that leading 1 — it assumes it automatically for all normal numbers!',
      quickLegend: [
        { symbol: 's', meaning: 'sign bit (0 = positive, 1 = negative)' },
        { symbol: 'E = e + B', meaning: 'unsigned biased exponent (B = 127 for binary32, 1023 for binary64)' },
        { symbol: '1 + f', meaning: 'full significand: hidden leading 1 plus stored fraction bits f' },
      ],
      sandboxGuide:
        'Flip the amber Exponent bits in the interactive Bit-Flipper below and watch the decimal value double or halve while the blue Fraction bits stay untouched.',
    },
    predictPrompt:
      'In binary32 (B = 127), what value does s = 0, E = 128, and all fraction bits f = 0 represent?',
    predictChoices: [
      { id: 'a', label: '0.0, because all fraction bits are zero' },
      { id: 'b', label: '2.0, because (1 + 0) × 2^(128 − 127) = 1 × 2^1 = 2.0' },
      { id: 'c', label: '1.0, because E = 128 is the zero-exponent bias' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'Because 1 ≤ E ≤ 254 is normal, the hidden leading 1 gives significand 1.0, and e = 128 − 127 = +1 gives 1.0 × 2^1 = 2.0!',
    formulaId: 'ieee-m1-f1',
    formulaFallback: 'x = (−1)^s · (1 + f) · 2^(E − B),   B = 2^(w−1) − 1',
    decoderTokens: [
      { symbol: 'B = 2^(w−1) − 1', label: 'Exponent Bias', meaning: 'Shifts signed exponents into unsigned range 1..2^w−2', examTrap: 'Using 128 instead of 127 for binary32 bias.' },
      { symbol: '1 + f', label: 'Hidden Leading Bit', meaning: 'Implicit leading 1 for normal numbers gives p = t + 1 precision bits', examTrap: 'Forgetting the hidden 1 when decoding normal hex bit patterns.' },
      { symbol: 'e ∈ [1−B, B]', label: 'Normal Exponent Range', meaning: 'E = 0 and E = 2^w−1 are reserved for special values', examTrap: 'Treating E = 0 or E = 255 as ordinary normal exponents.' },
    ],
    fadedExample: {
      title: 'Encode 6.0 into binary32 Biased Exponent',
      scenario: 'Write 6.0 = 1.5 × 2^e in normalized binary scientific notation and find its binary32 stored exponent E (B = 127).',
      givenSteps: [
        'Step 1: Normalize 6.0 into [1, 2) × 2^e: 6.0 = 1.5 × 2^2, so e = 2.',
        'Step 2: Apply E = e + B with binary32 bias B = 127.',
      ],
      fadedPrompt: 'Compute stored exponent E = 2 + 127',
      placeholder: 'e.g. 129',
      expected: 129,
      tolerance: 0.01,
      canonicalAnswer: '129',
      explanation: '6.0 = 1.5 × 2^2 ⇒ e = 2 ⇒ E = 2 + 127 = 129 (0b10000001).',
    },
  },
  'ieee-cram-s2': {
    stageId: 'ieee-cram-s2',
    stageNumber: 2,
    title: 'binary32 & binary64 Bit Layouts & Exactness',
    visualizerKind: 'ieee754-bits',
    intuitionPrimer: {
      coreIdea:
        'Just as 1/3 = 0.3333... repeats forever in base 10, 1/10 = 0.000110011... repeats forever in base 2! That is why 0.1 + 0.2 is slightly off from 0.3 in binary floating-point. Meanwhile, integers stay 100% exact until you hit 2^p (16,777,216 in binary32), after which the gap between neighbors grows to 2 and odd integers vanish.',
      quickLegend: [
        { symbol: 'binary32', meaning: '1 sign + 8 exp + 23 frac → p = 24 bits (~7.2 decimal digits)' },
        { symbol: 'binary64', meaning: '1 sign + 11 exp + 52 frac → p = 53 bits (~15.9 decimal digits)' },
        { symbol: '2^p', meaning: 'exact consecutive integer ceiling before ULP jumps from 1 to 2' },
      ],
      sandboxGuide:
        'Click the "0.1" preset in the Bit-Flipper below to see the repeating ...10011001... fraction pattern that causes binary rounding error.',
    },
    predictPrompt:
      'Which decimal number is represented with ZERO rounding error in IEEE 754 binary32?',
    predictChoices: [
      { id: 'a', label: '0.1 (1/10)' },
      { id: 'b', label: '0.375 (3/8)' },
      { id: 'c', label: '0.6 (3/5)' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      '0.375 = 3/8 = 1/4 + 1/8 = 0.011₂ has a pure power-of-2 denominator (2³), so it terminates cleanly in binary!',
    formulaId: 'ieee-m2-f3',
    formulaFallback: 'binary32: p = 24, N_exact = 2^24  |  binary64: p = 53, N_exact = 2^53',
    decoderTokens: [
      { symbol: 'm / 2^a', label: 'Dyadic Rational', meaning: 'Only fractions whose reduced denominator is a power of 2 are exact in base 2', examTrap: 'Assuming short decimal literals like 0.1 or 0.2 are exact in binary32/64.' },
      { symbol: '2^p + 1', label: 'First Skipped Integer', meaning: 'First positive integer that cannot be represented exactly', examTrap: 'Answering 2^p instead of 2^p + 1 (2^p itself is exact!).' },
      { symbol: '0x3F800000', label: 'Landmark +1.0', meaning: 'binary32 bit pattern for +1.0 (E = 127, f = 0)', examTrap: 'Misaligning hex nibbles across the 1-bit sign and 8-bit exponent boundary.' },
    ],
    fadedExample: {
      title: 'Decode binary32 0x40A00000',
      scenario: 'Find the exact decimal value of binary32 hex 0x40A00000.',
      givenSteps: [
        'Step 1: Top 16 bits 0x40A0 = 0 | 10000001 | 0100000₂ ⇒ s = 0, E = 129 (e = 2).',
        'Step 2: Fraction f = 2^(−2) = 0.25, so significand 1 + f = 1.25.',
      ],
      fadedPrompt: 'Compute x = 1.25 × 2^2',
      placeholder: 'e.g. 5',
      expected: 5,
      tolerance: 0.01,
      canonicalAnswer: '5',
      explanation: '1.25 × 4 = 5.0 exactly.',
    },
  },
  'ieee-cram-s3': {
    stageId: 'ieee-cram-s3',
    stageNumber: 3,
    title: 'Subnormals, ULP, FMA, remainder & Pmin',
    visualizerKind: 'ieee754-fma',
    visualizerTabs: [
      { kind: 'ieee754-subnormal', label: 'Subnormals & ULP' },
      { kind: 'ieee754-fma', label: 'FMA & Pmin' },
    ],
    intuitionPrimer: {
      coreIdea:
        'Between 1 and 2, floats are spaced by ε = 2^(−23). Between 2 and 4, that spacing doubles. Near zero, IEEE 754 smoothly fills the gap between 0 and the smallest normal 2^(−126) using equally-spaced "subnormal" numbers (E = 0, leading bit 0) so subtracting two distinct tiny numbers never falsely collapses to zero.',
      quickLegend: [
        { symbol: 'ulp(x)', meaning: '2^(e − t) — exact gap to the next float in binade [2^e, 2^(e+1))' },
        { symbol: 'ε_mach', meaning: 'ulp(1) = 2^(1 − p) — relative precision at 1.0' },
        { symbol: 'e_min = 1 − B', meaning: 'fixed subnormal exponent (−126 for binary32, −1022 for binary64)' },
      ],
      sandboxGuide:
        'Click "Min Subnormal" in the Bit-Flipper below: notice E = 0 (all amber bits 0), LSB = 1, and classification switches to Subnormal with exponent −126.',
    },
    predictPrompt:
      'In binary32 (B = 127), what fixed exponent multiplies the fraction f for a subnormal number (E = 0, f ≠ 0)?',
    predictChoices: [
      { id: 'a', label: '2^(−127), from 0 − 127' },
      { id: 'b', label: '2^(−126) = 2^(e_min), so subnormals connect seamlessly to the smallest normal 2^(−126)' },
      { id: 'c', label: '2^(−149), regardless of which fraction bits are set' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'Subnormals lock the exponent at e_min = 1 − B = −126 and drop the hidden 1 — only when f = 2^(−23) (the single LSB) does the product equal 2^(−149)!',
    formulaId: 'ieee-m3-f1',
    formulaFallback: 'x_sub = (−1)^s · f · 2^(1 − B),   ulp(x) = 2^(e − t)',
    decoderTokens: [
      { symbol: 'e_min = 1 − B', label: 'Subnormal Exponent', meaning: 'Matches smallest normal exponent so ULP stays continuous across 2^(e_min)', examTrap: 'Using E − B = −127 instead of e_min = −126!' },
      { symbol: 'ulp(x) = 2^(e−t)', label: 'Local Spacing', meaning: 'Distance between adjacent normal floats in [2^e, 2^(e+1))', examTrap: 'Assuming floating-point spacing is constant across all magnitudes.' },
      { symbol: 'ε_mach = 2^(1−p)', label: 'Machine Epsilon', meaning: 'ulp(1), NOT the smallest positive float!', examTrap: 'Confusing ε_mach (2^−23) with min subnormal (2^−149).' },
    ],
    fadedExample: {
      title: 'ULP Spacing at x = 2^26 in binary32',
      scenario: 'Compute the exact gap ulp(2^26) between 2^26 and the next larger binary32 float (t = 23).',
      givenSteps: [
        'Step 1: Binade exponent of 2^26 is e = 26.',
        'Step 2: Apply ulp(x) = 2^(e − t) = 2^(26 − 23) = 2^3.',
      ],
      fadedPrompt: 'Compute 2^3',
      placeholder: 'e.g. 8',
      expected: 8,
      tolerance: 0.01,
      canonicalAnswer: '8',
      explanation: 'At e = 26, consecutive binary32 numbers are 2^(26−23) = 8 apart.',
    },
  },
  'ieee-cram-s4': {
    stageId: 'ieee-cram-s4',
    stageNumber: 4,
    title: 'Rounding, NaN Payloads, totalOrder & Sticky Exceptions',
    visualizerKind: 'ieee754-exceptions',
    visualizerTabs: [
      { kind: 'ieee754-special', label: 'NaN & Special' },
      { kind: 'ieee754-exceptions', label: 'Sticky Flags' },
    ],
    intuitionPrimer: {
      coreIdea:
        'When a real answer lands smack halfway between two representable floats, always rounding up would slowly drift sums upward over millions of operations. IEEE 754 solves this with roundTiesToEven: break exact ties toward the neighbor whose last bit is 0. And when math overflows or becomes undefined (like 0/0 or ∞ − ∞), special bit patterns ±∞ and NaN propagate cleanly instead of crashing.',
      quickLegend: [
        { symbol: 'LSB = 0', meaning: 'tie-breaking target of default roundTiesToEven' },
        { symbol: 'E = all 1s', meaning: 'f = 0 encodes ±∞; f ≠ 0 encodes quiet or signaling NaN' },
        { symbol: 'decimal64', meaning: 'base-10 IEEE 754 format with p = 16 exact decimal digits' },
      ],
      sandboxGuide:
        'Test "+Inf", "qNaN", and "-0.0" presets in the Bit-Flipper below to see how all-1 exponent and sign bits map directly to special values.',
    },
    predictPrompt:
      'What does the IEEE 754 expression (+∞) − (+∞) evaluate to?',
    predictChoices: [
      { id: 'a', label: '0.0' },
      { id: 'b', label: 'Quiet NaN (raises Invalid Operation flag)' },
      { id: 'c', label: '+∞' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      '∞ − ∞ is mathematically indeterminate, so IEEE 754 produces a quiet NaN and signals Invalid Operation.',
    formulaId: 'ieee-m4-f2',
    formulaFallback: 'E = 2^w − 1: f = 0 → ±∞, f ≠ 0 → NaN  |  NaN == NaN is false',
    decoderTokens: [
      { symbol: 'roundTiesToEven', label: 'Unbiased Rounding', meaning: 'Exact half-ULP ties round to neighbor with LSB = 0', examTrap: 'Rounding exact midpoints always away from zero (grade-school rounding).' },
      { symbol: 'NaN == NaN → false', label: 'Unordered Law', meaning: 'Every ordered comparison with NaN returns false; NaN != NaN is true', examTrap: 'Assuming reflexive equality x == x holds for all IEEE 754 floats.' },
      { symbol: '1/(−0.0) = −∞', label: 'Signed Zero Pole', meaning: '−0.0 equals +0.0 numerically yet preserves sign under division', examTrap: 'Assuming +0.0 and −0.0 behave identically in all operations.' },
    ],
    fadedExample: {
      title: 'Round-Ties-to-Even on 2^25 + 2 in binary32',
      scenario: 'In [2^25, 2^26), binary32 floats are spaced by ulp = 4: 2^25 (LSB=0) and 2^25 + 4 (LSB=1). What does roundTiesToEven return for the exact midpoint 2^25 + 2 = 33,554,434?',
      givenSteps: [
        'Step 1: Distance to 33,554,432 (LSB=0) is 2; distance to 33,554,436 (LSB=1) is 2 (exact tie).',
        'Step 2: roundTiesToEven selects the neighbor with LSB = 0.',
      ],
      fadedPrompt: 'Enter the rounded value (33554432 or 33554436)',
      placeholder: 'e.g. 33554432',
      expected: 33554432,
      tolerance: 0.5,
      canonicalAnswer: '33,554,432',
      explanation: '2^25 = 33,554,432 has fraction LSB = 0, so the exact midpoint ties to even downward.',
    },
  },
  'ieee-cram-s5': {
    stageId: 'ieee-cram-s5',
    stageNumber: 5,
    title: 'Decimal Cohorts, 2019 Ops, Reproducibility & Mock Readiness',
    visualizerKind: 'ieee754-decimal',
    visualizerTabs: [
      { kind: 'ieee754-decimal', label: 'Decimal Cohorts' },
      { kind: 'ieee754-bits', label: 'Bit-Flipper' },
    ],
    intuitionPrimer: {
      coreIdea:
        'When an exam mixes bit decoding, ULP spacing, subnormals, rounding, and NaN rules without chapter hints, always inspect E first (0 vs. normal vs. all-1s) and separate precision (p, ε_mach) from exponent range (e_min, e_max).',
      quickLegend: [
        { symbol: 'E = 0', meaning: 'zero (f=0) or subnormal (f≠0, e = 1 − B, no hidden 1)' },
        { symbol: '1 ≤ E ≤ 2^w−2', meaning: 'normal ((1+f)·2^(E−B), ulp = 2^(e−t))' },
        { symbol: 'E = 2^w−1', meaning: '±∞ (f=0) or NaN (f≠0)' },
      ],
      sandboxGuide:
        'Use the Bit-Flipper to verify any hex or decimal case before launching the Timed No-Hints Mock Exam.',
    },
    predictPrompt:
      'In binary32, which expression evaluates to true under IEEE 754-2019?',
    predictChoices: [
      { id: 'a', label: 'NaN == NaN' },
      { id: 'b', label: '+0.0 == −0.0' },
      { id: 'c', label: '(1e20 + −1e20) + 1.0 == 1e20 + (−1e20 + 1.0)' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      '+0.0 == −0.0 is true; NaN == NaN is false; and floating-point addition is NOT associative (LHS = 1.0, RHS = 0.0)!',
    formulaId: 'ieee-m4-f3',
    formulaFallback: '+0.0 == −0.0 (true)  |  NaN == NaN (false)  |  ⊕ is NOT associative',
    decoderTokens: [
      { symbol: 'Check E first', label: '3-Way Partition', meaning: 'Separates subnormal/zero, normal, and ±∞/NaN instantly', examTrap: 'Applying the normal formula (1+f)·2^(E−B) when E = 0 or E = 2^w−1.' },
      { symbol: 'Non-Associative ⊕', label: 'Absorption Loss', meaning: 'Adding a small float to a huge float rounds away the small term', examTrap: 'Re-grouping sums in floating-point as if they were exact real numbers.' },
    ],
    fadedExample: {
      title: 'binary32 Machine Epsilon Exponent',
      scenario: 'Machine epsilon in binary32 equals 2^k. What is the integer exponent k?',
      givenSteps: [
        'Step 1: binary32 has total significand precision p = 24 bits (1 hidden + 23 stored).',
        'Step 2: ε_mach = ulp(1) = 2^(1 − p) = 2^(1 − 24).',
      ],
      fadedPrompt: 'Enter integer exponent k',
      placeholder: 'e.g. -23',
      expected: -23,
      tolerance: 0.01,
      canonicalAnswer: '−23',
      explanation: 'ε_mach = 2^(1 − 24) = 2^(−23) ≈ 1.192 × 10^(−7).',
    },
  },
};

export const IEEE754_BLITZ_ITEMS: readonly DistributionBlitzItem[] = [
  {
    id: 'ieee-blitz-1',
    prompt: 'Stored exponent field is E = 0 and the fraction field has a single 1 in its least-significant bit.',
    correctModel: 'Subnormal / Gradual Underflow',
    choices: ['Normal Float Formula', 'Subnormal / Gradual Underflow', 'Signed Zero', 'Quiet NaN'],
    cueWords: ['E = 0', 'fraction field', 'least-significant bit'],
    formulaId: 'ieee-m3-f1',
    formulaFallback: 'x = (−1)^s · f · 2^(1 − B)',
    why: 'E = 0 with f ≠ 0 identifies a subnormal number with no hidden 1 and fixed exponent e_min = 1 − B.',
  },
  {
    id: 'ieee-blitz-2',
    prompt: 'An exact result lands halfway between two representable floats and hardware picks the neighbor with LSB = 0.',
    correctModel: 'roundTiesToEven',
    choices: ['roundTiesToEven', 'Gradual Underflow', 'Decimal64 Format', 'Invalid Operation (NaN)'],
    cueWords: ['halfway', 'LSB = 0'],
    formulaId: 'ieee-m4-f1',
    formulaFallback: 'Exact midpoint → neighbor with LSB = 0',
    why: 'Default IEEE 754 rounding breaks exact ties to the even significand (LSB = 0) to prevent statistical drift.',
  },
  {
    id: 'ieee-blitz-3',
    prompt: 'You need the exact distance between x = 2^28 and the very next representable binary32 float.',
    correctModel: 'ULP Spacing',
    choices: ['ULP Spacing', 'Exponent Bias', 'Subnormal / Gradual Underflow', 'Signed Zero'],
    cueWords: ['distance', 'very next representable'],
    formulaId: 'ieee-m3-f3',
    formulaFallback: 'ulp(x) = 2^(e − t)',
    why: 'Unit in the Last Place ulp(x) = 2^(e − t) gives the exact gap between consecutive floats in binade [2^e, 2^(e+1)).',
  },
  {
    id: 'ieee-blitz-4',
    prompt: 'Compute a · b + c with infinite intermediate precision and only a single rounding step.',
    correctModel: 'Fused Multiply-Add (FMA)',
    choices: ['Fused Multiply-Add (FMA)', 'IEEE Exact Remainder', 'Decimal Cohort', 'Sticky Overflow'],
    cueWords: ['infinite intermediate precision', 'single rounding'],
    formulaId: 'ieee-m6-f1',
    formulaFallback: 'fma(x, y, z) = round(x · y + z)',
    why: 'Clause 5.4.1 FMA avoids intermediate rounding error and rescues catastrophic cancellation.',
  },
  {
    id: 'ieee-blitz-5',
    prompt: 'Under Clause 11, which sticky status flags are guaranteed reproducible across conformant CPUs?',
    correctModel: '{INV, DZ, OFL}',
    choices: ['{INV, DZ, OFL}', 'All 5 flags', '{UFL, INX}', '{OFL, UFL}'],
    cueWords: ['Clause 11', 'reproducible'],
    formulaId: 'ieee-m10-f4',
    formulaFallback: 'Reproducible = {INV, DZ, OFL};  Non-reproducible = {UFL, INX}',
    why: 'Tininess before vs. after rounding makes underflow implementation-dependent, leaving only {INV, DZ, OFL}.',
  },
];
