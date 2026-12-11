/**
 * Curated 1-Day Exam Cram data for IEEE Std 754-2019 (Pure Mathematical Concepts):
 * 1. The 5-Stage Survival Spine compressing Modules 1–4 + Timed Mock Exam
 * 2. The Interactive IEEE 754 Classification & Arithmetic Decision Tree
 */

import type {
  DecisionTreeNode,
  ProbabilityCramStage,
} from '../probability/cramData.ts';

export const IEEE754_CRAM_STAGES: readonly ProbabilityCramStage[] = [
  {
    id: 'ieee-cram-s1',
    stageNumber: 1,
    timeWindow: 'Hour 0:00 – 1:15',
    durationMinutes: 75,
    title: 'Representation, Sign, Exponent Bias & Normalization',
    moduleIds: ['ieee-m1'],
    mentalModel:
      'Every normal IEEE 754 binary float is scientific notation in base 2: (−1)^s × (1 + f) × 2^(E − B). Bias B = 2^(w−1) − 1 shifts negative exponents into positive unsigned integers so hardware can compare floats cleanly, and the hidden leading 1 buys one free bit of precision (p = t + 1).',
    keyFormulaId: 'ieee-m1-f1',
    keyFormulaFallback: 'x = (−1)^s · (1 + f) · 2^(E − B),   B = 2^(w−1) − 1',
    anchors: [
      { moduleId: 'ieee-m1', itemId: 'ieee-m1-p1', kind: 'problem', label: 'Biased Exponent Encoding for 0.375' },
      { moduleId: 'ieee-m1', itemId: 'ieee-m1-p2', kind: 'problem', label: 'Decoding Sign, Bias & Hidden Bit' },
      { moduleId: 'ieee-m1', itemId: 'ieee-m1-p3', kind: 'problem', label: 'binary16 Maximum Finite Value' },
    ],
    examTrapIds: ['ieee-m1-t1', 'ieee-m1-t2'],
  },
  {
    id: 'ieee-cram-s2',
    stageNumber: 2,
    timeWindow: 'Hour 1:15 – 2:30',
    durationMinutes: 75,
    title: 'binary32 & binary64 Encoding, Hex & Exactness',
    moduleIds: ['ieee-m2'],
    mentalModel:
      'Memorize (1, 8, 23, B=127) for binary32 and (1, 11, 52, B=1023) for binary64. Only dyadic fractions m/2^a terminate in base 2 (so 0.1 repeats infinitely!), and consecutive integers remain exact up to 2^p before ULP jumps to 2.',
    keyFormulaId: 'ieee-m2-f3',
    keyFormulaFallback: 'binary32: (1,8,23) p=24  |  binary64: (1,11,52) p=53  |  N_exact = 2^p',
    anchors: [
      { moduleId: 'ieee-m2', itemId: 'ieee-m2-p1', kind: 'problem', label: 'Decoding binary32 Hex 0xC1280000' },
      { moduleId: 'ieee-m2', itemId: 'ieee-m2-p2', kind: 'problem', label: 'First Unrepresentable Integer 2²⁴ + 1' },
      { moduleId: 'ieee-m2', itemId: 'ieee-m2-p3', kind: 'problem', label: 'Exact Dyadic vs. Repeating Decimal Fractions' },
    ],
    examTrapIds: ['ieee-m2-t1', 'ieee-m2-t2'],
  },
  {
    id: 'ieee-cram-s3',
    stageNumber: 3,
    timeWindow: 'Hour 2:45 – 4:00',
    durationMinutes: 75,
    title: 'Subnormals, Gradual Underflow, ULP & Machine Epsilon',
    moduleIds: ['ieee-m3'],
    mentalModel:
      'When stored exponent E = 0 and f ≠ 0, drop the hidden 1 and lock the exponent at e_min = 1 − B (−126 for binary32, NEVER −127!). ULP spacing equals 2^(e − t) and doubles every power of 2; machine epsilon ε = ulp(1) = 2^(1−p) measures relative precision near 1.',
    keyFormulaId: 'ieee-m3-f3',
    keyFormulaFallback: 'ulp(x) = 2^(e − t),   ε_mach = 2^(1 − p),   x_sub = (−1)^s · f · 2^(1 − B)',
    anchors: [
      { moduleId: 'ieee-m3', itemId: 'ieee-m3-p1', kind: 'problem', label: 'ULP Spacing in Binade [2^25, 2^26)' },
      { moduleId: 'ieee-m3', itemId: 'ieee-m3-p2', kind: 'problem', label: 'Subnormal Exponent Trap (e_min = −126)' },
      { moduleId: 'ieee-m3', itemId: 'ieee-m3-p3', kind: 'problem', label: 'Smallest Positive binary64 Subnormal 2^(−1074)' },
    ],
    examTrapIds: ['ieee-m3-t1', 'ieee-m3-t2'],
  },
  {
    id: 'ieee-cram-s4',
    stageNumber: 4,
    timeWindow: 'Hour 4:00 – 5:15',
    durationMinutes: 75,
    title: 'Rounding Modes, ±∞, NaN, −0 & Decimal Formats',
    moduleIds: ['ieee-m4'],
    mentalModel:
      'Exact half-ULP ties always round toward LSB = 0 (roundTiesToEven). All-1 exponent E = 2^w − 1 encodes ±∞ when f = 0 and NaN when f ≠ 0. Signed zero compares equal (+0 == −0) yet distinguishes 1/(+0) = +∞ from 1/(−0) = −∞; decimal64 uses β = 10 (p = 16) for exact financial math.',
    keyFormulaId: 'ieee-m4-f2',
    keyFormulaFallback: 'E = 2^w − 1: (f = 0 → ±∞, f ≠ 0 → NaN)  |  roundTiesToEven → LSB = 0',
    anchors: [
      { moduleId: 'ieee-m4', itemId: 'ieee-m4-p1', kind: 'problem', label: 'Round-Ties-to-Even at 2²⁴ + 1' },
      { moduleId: 'ieee-m4', itemId: 'ieee-m4-p2', kind: 'problem', label: 'Signed Zero & ∞ − ∞ Arithmetic' },
      { moduleId: 'ieee-m4', itemId: 'ieee-m4-p3', kind: 'problem', label: 'IEEE 754 decimal64 Precision (p = 16)' },
    ],
    examTrapIds: ['ieee-m4-t1', 'ieee-m4-t2'],
  },
  {
    id: 'ieee-cram-s5',
    stageNumber: 5,
    timeWindow: 'Hour 5:30 – 6:30',
    durationMinutes: 60,
    title: 'Cross-Clause Traps & Timed No-Hints Mock Exam',
    moduleIds: ['ieee-m1', 'ieee-m2', 'ieee-m3', 'ieee-m4'],
    mentalModel:
      'On an exam without section headers, inspect the exponent field E FIRST: E = 0 → zero/subnormal (e = 1 − B, no hidden 1); 1 ≤ E ≤ 2^w − 2 → normal (hidden 1, e = E − B); E = all 1s → ±∞ (f = 0) or NaN (f ≠ 0). Then check ULP, tie-to-even, and non-associativity.',
    keyFormulaId: 'ieee-m4-f1',
    keyFormulaFallback: 'Check E first: 0 (subnormal/zero) | 1..2^w−2 (normal) | 2^w−1 (±∞ / NaN)',
    anchors: [
      { moduleId: 'ieee-m1', itemId: 'ieee-m1-p3', kind: 'problem', label: 'binary16 Max Value Formula' },
      { moduleId: 'ieee-m2', itemId: 'ieee-m2-p1', kind: 'problem', label: 'Hex Pattern Decoding' },
      { moduleId: 'ieee-m3', itemId: 'ieee-m3-p2', kind: 'problem', label: 'Subnormal Exponent Invariant' },
      { moduleId: 'ieee-m4', itemId: 'ieee-m4-p1', kind: 'problem', label: 'Round-Ties-to-Even Midpoint' },
    ],
    examTrapIds: ['ieee-m1-t1', 'ieee-m2-t1', 'ieee-m3-t1', 'ieee-m4-t1', 'ieee-m4-t2'],
  },
];

export const IEEE754_DECISION_TREE_ROOT_ID = 'ieee-root';

export const IEEE754_DECISION_TREE: Readonly<Record<string, DecisionTreeNode>> = {
  'ieee-root': {
    id: 'ieee-root',
    kind: 'question',
    prompt: 'Step 1: Inspect the stored exponent field E (or what the problem asks). Which regime are you in?',
    helper:
      'Every IEEE 754 binary encoding partitions cleanly by its exponent field E before you look at any fraction bits.',
    branches: [
      {
        label: '1 ≤ E ≤ 2^w − 2 (Normal float: decode, bias, or exact integers)',
        hint: 'Hidden leading 1 applies; e = E − B.',
        nextNodeId: 'ieee-q-normal',
      },
      {
        label: 'E = 0 (Zero or Subnormal / Gradual Underflow)',
        hint: 'No hidden 1; e = 1 − B for subnormals.',
        nextNodeId: 'ieee-q-subnormal',
      },
      {
        label: 'E = 2^w − 1 (±∞, NaN) or Rounding / Decimal',
        hint: 'Special bit patterns, tie-to-even, or radix-10 formats.',
        nextNodeId: 'ieee-q-special',
      },
    ],
  },
  'ieee-q-normal': {
    id: 'ieee-q-normal',
    kind: 'question',
    prompt: 'Step 2: Are you encoding/decoding bits, or analyzing spacing & integer exactness?',
    helper: 'Normal numbers always include the implicit hidden leading 1.',
    branches: [
      {
        label: 'Encode or decode value ↔ hex/bits',
        hint: 'Compute sign, biased E = e + B, and trailing fraction f.',
        nextNodeId: 'ieee-leaf-normal-decode',
      },
      {
        label: 'Find ULP spacing, machine epsilon, or first skipped integer',
        hint: 'Use ulp(x) = 2^(e − t) and N_exact = 2^p.',
        nextNodeId: 'ieee-leaf-ulp',
      },
    ],
  },
  'ieee-q-subnormal': {
    id: 'ieee-q-subnormal',
    kind: 'question',
    prompt: 'Step 2: When E = 0, is the trailing fraction f all zeros or nonzero?',
    helper: 'This single bit check separates signed zero from subnormal numbers.',
    branches: [
      {
        label: 'f = 0 (Signed Zero: +0.0 or −0.0)',
        hint: 'Sign bit still distinguishes +0 from −0.',
        nextNodeId: 'ieee-leaf-signed-zero',
      },
      {
        label: 'f ≠ 0 (Subnormal / Gradual Underflow)',
        hint: 'Exponent locks at 1 − B, never −B.',
        nextNodeId: 'ieee-leaf-subnormal',
      },
    ],
  },
  'ieee-q-special': {
    id: 'ieee-q-special',
    kind: 'question',
    prompt: 'Step 2: What special rule does the exam prompt test?',
    helper: 'Check whether it involves ±∞/NaN bit patterns, tie-breaking rounding, or radix-10 decimals.',
    branches: [
      {
        label: 'E = all 1s (±∞ vs. qNaN/sNaN & comparison rules)',
        hint: 'f = 0 gives ±∞; f ≠ 0 gives NaN.',
        nextNodeId: 'ieee-leaf-inf-nan',
      },
      {
        label: 'Rounding ties, non-associativity, or decimal64 financials',
        hint: 'Exact midpoints pick LSB = 0; decimal64 uses β = 10.',
        nextNodeId: 'ieee-leaf-rounding',
      },
    ],
  },
  'ieee-leaf-normal-decode': {
    id: 'ieee-leaf-normal-decode',
    kind: 'leaf',
    name: 'Normal Float Value & Bias Formula',
    category: 'M1–M2 · Representation',
    cueWords: ['bias', 'binary32', 'binary64', 'hex', 'hidden 1', 'normalize'],
    formulaId: 'ieee-m1-f1',
    formulaFallback: 'x = (−1)^s · (1 + f) · 2^(E − B),   B = 2^(w−1) − 1',
    trapWarning: 'Never forget the implicit hidden leading 1 when 1 ≤ E ≤ 2^w − 2.',
    practiceModuleId: 'ieee-m2',
    practiceItemId: 'ieee-m2-p1',
    practiceKind: 'problem',
    practiceLabel: 'Decode binary32 Hex 0xC1280000',
  },
  'ieee-leaf-ulp': {
    id: 'ieee-leaf-ulp',
    kind: 'leaf',
    name: 'ULP Spacing, Machine Epsilon & 2^p Ceiling',
    category: 'M2–M3 · Precision',
    cueWords: ['ULP', 'spacing', 'machine epsilon', 'consecutive integer', '2^24', '2^53'],
    formulaId: 'ieee-m3-f3',
    formulaFallback: 'ulp(x) = 2^(e − t),   ε_mach = 2^(1 − p),   N_exact = 2^p',
    trapWarning: '2^p IS exact; 2^p + 1 is the first positive integer skipped when ULP steps to 2.',
    practiceModuleId: 'ieee-m3',
    practiceItemId: 'ieee-m3-p1',
    practiceKind: 'problem',
    practiceLabel: 'ULP Spacing in Binade [2^25, 2^26)',
  },
  'ieee-leaf-signed-zero': {
    id: 'ieee-leaf-signed-zero',
    kind: 'leaf',
    name: 'Signed Zero (+0.0 & −0.0)',
    category: 'M4 · Special Values',
    cueWords: ['signed zero', '-0.0', '1/(-0.0)', '0x80000000', 'branch cut'],
    formulaId: 'ieee-m4-f3',
    formulaFallback: '(+0.0 == −0.0) = true,   1/(+0.0) = +∞,   1/(−0.0) = −∞',
    trapWarning: '+0.0 and −0.0 compare equal numerically, yet 1/(−0.0) yields −∞.',
    practiceModuleId: 'ieee-m4',
    practiceItemId: 'ieee-m4-p2',
    practiceKind: 'problem',
    practiceLabel: 'Signed Zero & ∞ − ∞ Arithmetic',
  },
  'ieee-leaf-subnormal': {
    id: 'ieee-leaf-subnormal',
    kind: 'leaf',
    name: 'Subnormal Numbers & Gradual Underflow',
    category: 'M3 · Underflow',
    cueWords: ['subnormal', 'denormal', 'E = 0', 'e_min', 'gradual underflow', '2^-149'],
    formulaId: 'ieee-m3-f1',
    formulaFallback: 'x = (−1)^s · (0 + f) · 2^(1 − B),   x_min,sub = 2^(1 − B − t)',
    trapWarning: 'Subnormal exponent is 1 − B (−126 for binary32), NOT −B (−127), and has NO hidden 1!',
    practiceModuleId: 'ieee-m3',
    practiceItemId: 'ieee-m3-p2',
    practiceKind: 'problem',
    practiceLabel: 'Subnormal Exponent Trap (e_min = −126)',
  },
  'ieee-leaf-inf-nan': {
    id: 'ieee-leaf-inf-nan',
    kind: 'leaf',
    name: 'Infinities (±∞) & NaN Laws',
    category: 'M4 · Special Values',
    cueWords: ['infinity', 'NaN', 'all 1s', '0/0', '∞ - ∞', 'unordered'],
    formulaId: 'ieee-m4-f2',
    formulaFallback: 'E = 2^w − 1: f = 0 → ±∞, f ≠ 0 → NaN;  (NaN == NaN) = false',
    trapWarning: '∞ − ∞, 0/0, and 0×∞ yield qNaN (Invalid), whereas 1/0 yields +∞ (DivideByZero).',
    practiceModuleId: 'ieee-m4',
    practiceItemId: 'ieee-m4-t2',
    practiceKind: 'trap',
    practiceLabel: 'NaN Equality & Indeterminate Forms Trap',
  },
  'ieee-leaf-rounding': {
    id: 'ieee-leaf-rounding',
    kind: 'leaf',
    name: 'roundTiesToEven & Decimal64 Formats',
    category: 'M4 · Rounding & Decimal',
    cueWords: ['roundTiesToEven', 'halfway', 'LSB = 0', 'associative', 'decimal64'],
    formulaId: 'ieee-m4-f1',
    formulaFallback: 'Tie → neighbor with LSB = 0  |  decimal64: (−1)^s · c · 10^q (p = 16)',
    trapWarning: 'Tie-to-even rounds to LSB = 0 (not always upward), and floating-point + is NOT associative.',
    practiceModuleId: 'ieee-m4',
    practiceItemId: 'ieee-m4-p1',
    practiceKind: 'problem',
    practiceLabel: 'Round-Ties-to-Even at 2²⁴ + 1',
  },
};
