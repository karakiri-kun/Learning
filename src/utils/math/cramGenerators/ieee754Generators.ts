/**
 * On-Site Procedural Concept Families for IEEE Std 754-2019 (Pure Mathematical Concepts).
 * Covers Stages 1–5 (16 distinct procedural families, Tiers 1–3) with deterministic seeded math,
 * diagnostic distractors, and zero coding/Rust dependencies.
 */

import {
  buildShuffledChoices,
  createSeededRng,
  type ProceduralConceptFamily,
} from './types.ts';
import { floatToIeee32Parts } from '../../seededPrimitives.ts';
import { IEEE754_GENERATORS_ADVANCED } from './ieee754GeneratorsAdvanced.ts';
import { IEEE754_GENERATORS_EXTENDED } from './ieee754GeneratorsExtended.ts';

const toHex32 = (val: number): string => floatToIeee32Parts(val).hex;

const IEEE754_GENERATORS_CORE: readonly ProceduralConceptFamily[] = [
  // Stage 1: Representation, Sign, Bias & Normalization
  {
    conceptId: 'ieee-s1-bias-encode',
    stageId: 'ieee-cram-s1',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m1-p1',
    title: 'Biased Exponent Encoding (E = e + B)',
    shortTag: 'Bias E = e + B',
    lesson: {
      plainEnglish:
        'To store negative and positive powers of 2 as simple unsigned bits, IEEE 754 adds a constant bias B = 2^(w−1) − 1 to the true exponent e.',
      formula: String.raw`E = e + B,\qquad B = 2^{w-1} - 1`,
      symbolGlossary: [
        { symbol: 'w', meaning: 'exponent field width (8 for binary32, 11 for binary64)' },
        { symbol: 'B', meaning: 'exponent bias (127 for binary32, 1023 for binary64)' },
        { symbol: 'e', meaning: 'true unbiased exponent after normalizing significand into [1, 2)' },
        { symbol: 'E', meaning: 'stored unsigned exponent integer in [1, 2^w − 2]' },
      ],
      workedExample:
        'For 0.375 = 1.5 × 2^(−2) in binary32 (B = 127): true exponent e = −2 ⇒ stored E = −2 + 127 = 125.',
      examTrap: 'Always normalize the significand into [1, 2) BEFORE reading e, and never use B = 128.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed);
      const isF64 = tier === 3 || (tier === 2 && rng.int(0, 1) === 1);
      const fmt = isF64 ? 'binary64' : 'binary32';
      const bias = isF64 ? 1023 : 127;
      const e = rng.pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
      const sigFrac = rng.pick([1.25, 1.5, 1.75]);
      const exactVal = sigFrac * Math.pow(2, e);
      const ans = e + bias;
      const valStr = exactVal >= 1 ? `${exactVal}` : `${sigFrac} × 2^(${e})`;
      const prompt = `In IEEE 754 ${fmt} (bias B = ${bias}), what unsigned stored exponent integer E encodes x = ${valStr}?`;
      const steps = [
        `Normalized form: x = ${sigFrac} × 2^(${e}), so true exponent e = ${e}.`,
        `Add ${fmt} bias B = ${bias}: E = ${e} + ${bias} = ${ans}.`,
      ];
      if (tier === 1) {
        const offByTwo = bias + e + (e > 0 ? 2 : -2);
        const { choices, correctChoiceId } = buildShuffledChoices(rng, [
          { label: `${ans}`, isCorrect: true },
          { label: `${bias - e}`, isCorrect: false, diagnosticBug: 'You flipped the sign of e before adding the bias.' },
          { label: `${ans + 1}`, isCorrect: false, diagnosticBug: `Check the bias formula B = 2^(w−1) − 1 = ${bias} (not ${bias + 1}).` },
          { label: `${offByTwo}`, isCorrect: false, diagnosticBug: `Recheck normalized exponent e = ${e} before adding bias B = ${bias}.` },
        ]);
        return {
          seed, conceptId: 'ieee-s1-bias-encode', stageId: 'ieee-cram-s1', tier, inputMode: 'choice',
          tag: 'Exponent Bias', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
          stepByStepSolution: steps, why: `Stored exponent E = e + B = ${e} + ${bias} = ${ans}.`,
        };
      }
      return {
        seed, conceptId: 'ieee-s1-bias-encode', stageId: 'ieee-cram-s1', tier, inputMode: 'numeric',
        tag: 'Exponent Bias', prompt, expectedNumeric: ans, tolerance: 0.01,
        numericPlaceholder: isF64 ? 'e.g. 1025' : 'e.g. 125', canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `E = e + B = ${e} + ${bias} = ${ans}.`,
      };
    },
  },
  {
    conceptId: 'ieee-s1-normal-decode',
    stageId: 'ieee-cram-s1',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m1-p2',
    title: 'Decoding Normal Sign, Exponent & Hidden Bit',
    shortTag: 'Normal Decode',
    lesson: {
      plainEnglish:
        'A normal binary float reconstructs its exact real value by combining its sign bit, hidden leading 1 plus fraction bits, and power of 2.',
      formula: String.raw`x = (-1)^s \cdot (1 + f) \cdot 2^{E - B}`,
      symbolGlossary: [
        { symbol: 's', meaning: 'sign bit: 0 ⇒ +, 1 ⇒ −' },
        { symbol: '1 + f', meaning: 'normal significand with implicit leading 1' },
        { symbol: 'E − B', meaning: 'unbiased integer exponent e' },
      ],
      workedExample:
        'With s = 1, E = 130 (e = 3), f = 0.101₂ = 0.625: x = −(1.625) × 8 = −13.',
      examTrap: 'Forgetting the implicit leading 1 drops 2^e from the magnitude!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed);
      const s = rng.int(0, 1);
      const e = rng.pick([1, 2, 3, 4]);
      const E = 127 + e;
      const fracCases = [
        { bits: '1000...', f: 0.5 },
        { bits: '0100...', f: 0.25 },
        { bits: '1100...', f: 0.75 },
        { bits: '0010...', f: 0.125 },
        { bits: '1010...', f: 0.625 },
        { bits: '0110...', f: 0.375 },
      ];
      const fc = rng.pick(fracCases);
      const signMul = s === 1 ? -1 : 1;
      const ans = signMul * (1 + fc.f) * Math.pow(2, e);
      const prompt = `A binary32 number has sign s = ${s}, stored exponent E = ${E} (B = 127), and trailing fraction bits ${fc.bits} (f = ${fc.f}). What is its exact decimal value?`;
      const steps = [
        `Sign: (−1)^${s} = ${signMul > 0 ? '+1' : '−1'}.`,
        `Unbiased exponent: e = ${E} − 127 = ${e}, so 2^e = ${Math.pow(2, e)}.`,
        `Normal significand (with hidden 1): 1 + ${fc.f} = ${1 + fc.f}.`,
        `Value: ${signMul} × ${1 + fc.f} × ${Math.pow(2, e)} = ${ans}.`,
      ];
      if (tier === 1) {
        const noHidden = signMul * fc.f * Math.pow(2, e);
        const { choices, correctChoiceId } = buildShuffledChoices(rng, [
          { label: `${ans}`, isCorrect: true },
          { label: `${-ans}`, isCorrect: false, diagnosticBug: `Check sign bit s = ${s}: (−1)^${s} = ${signMul}.` },
          { label: `${noHidden}`, isCorrect: false, diagnosticBug: 'You omitted the implicit hidden leading 1 in (1 + f)!' },
          { label: `${ans * 2}`, isCorrect: false, diagnosticBug: `Unbiased exponent is E − 127 = ${e}, not ${e + 1}.` },
        ]);
        return {
          seed, conceptId: 'ieee-s1-normal-decode', stageId: 'ieee-cram-s1', tier, inputMode: 'choice',
          tag: 'Normal Decode', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
          stepByStepSolution: steps, why: `x = (${signMul}) · (1 + ${fc.f}) · 2^${e} = ${ans}.`,
        };
      }
      return {
        seed, conceptId: 'ieee-s1-normal-decode', stageId: 'ieee-cram-s1', tier, inputMode: 'numeric',
        tag: 'Normal Decode', prompt, expectedNumeric: ans, tolerance: 0.001,
        numericPlaceholder: 'e.g. -13', canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `x = (${signMul}) · ${1 + fc.f} · ${Math.pow(2, e)} = ${ans}.`,
      };
    },
  },
  {
    conceptId: 'ieee-s1-custom-format',
    stageId: 'ieee-cram-s1',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m1-p3',
    title: 'Custom Format Bias, Precision & Max Finite Value',
    shortTag: 'Format Limits',
    lesson: {
      plainEnglish:
        'Any IEEE 754 binary format with w exponent bits and t trailing fraction bits has bias B = 2^(w−1) − 1, precision p = t + 1, and max finite value (2 − 2^(−t)) · 2^B.',
      formula: String.raw`B = 2^{w-1} - 1,\quad p = t + 1,\quad x_{\max} = (2 - 2^{-t}) \cdot 2^{B}`,
      symbolGlossary: [
        { symbol: 'w', meaning: 'exponent width in bits' },
        { symbol: 't', meaning: 'stored trailing fraction bits' },
        { symbol: 'p = t + 1', meaning: 'total significand precision including hidden bit' },
      ],
      workedExample: 'For w = 4, t = 3 (8-bit minifloat): B = 7, x_max = (2 − 1/8) × 128 = 240.',
      examTrap: 'Max significand is 2 − 2^(−t), NOT 2! Using 2 gives the overflow threshold 2^(B+1).',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed);
      const specs = [
        { name: 'FP8 (E4M3-style IEEE)', w: 4, t: 3 },
        { name: 'FP8 (E5M2)', w: 5, t: 2 },
        { name: 'Custom 10-bit (E4M5)', w: 4, t: 5 },
        { name: 'binary16 (Half)', w: 5, t: 10 },
      ];
      const sp = rng.pick(specs);
      const B = Math.pow(2, sp.w - 1) - 1;
      const ans = (2 - Math.pow(2, -sp.t)) * Math.pow(2, B);
      const prompt = `A custom IEEE-style binary format (${sp.name}) has 1 sign bit, w = ${sp.w} exponent bits, and t = ${sp.t} trailing fraction bits. What is its largest finite value x_max?`;
      const steps = [
        `Bias and maximum exponent: B = e_max = 2^(${sp.w} − 1) − 1 = ${B}.`,
        `Maximum significand: 2 − 2^(−${sp.t}).`,
        `x_max = (2 − 2^(−${sp.t})) × 2^${B} = ${ans}.`,
      ];
      if (tier === 1) {
        const { choices, correctChoiceId } = buildShuffledChoices(rng, [
          { label: `${ans}`, isCorrect: true },
          { label: `${Math.pow(2, B + 1)}`, isCorrect: false, diagnosticBug: '2^(B+1) is the overflow threshold; max significand is 2 − 2^(−t), not 2.' },
          { label: `${Math.pow(2, B)}`, isCorrect: false, diagnosticBug: '2^B has fraction f = 0; set all t fraction bits to 1 for x_max.' },
          { label: `${ans / 2}`, isCorrect: false, diagnosticBug: `Check e_max = 2^(w−1) − 1 = ${B}.` },
        ]);
        return {
          seed, conceptId: 'ieee-s1-custom-format', stageId: 'ieee-cram-s1', tier, inputMode: 'choice',
          tag: 'Format x_max', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
          stepByStepSolution: steps, why: `x_max = (2 − 2^(−${sp.t})) · 2^${B} = ${ans}.`,
        };
      }
      return {
        seed, conceptId: 'ieee-s1-custom-format', stageId: 'ieee-cram-s1', tier, inputMode: 'numeric',
        tag: 'Format x_max', prompt, expectedNumeric: ans, tolerance: 0.5,
        numericPlaceholder: 'e.g. 240', canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `x_max = ${ans}.`,
      };
    },
  },

  // Stage 2: binary32 & binary64 Encoding, Hex & Exactness
  {
    conceptId: 'ieee-s2-hex-decode',
    stageId: 'ieee-cram-s2',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m2-p1',
    title: 'binary32 Hexadecimal Bit-Pattern Decoding',
    shortTag: 'Hex → Decimal',
    lesson: {
      plainEnglish:
        'Convert the leading hex nibbles to binary, peel off 1 sign bit and 8 exponent bits, then evaluate (−1)^s × (1 + f) × 2^(E − 127).',
      formula: String.raw`\text{Hex}_{32} \;\longrightarrow\; s\,(1\text{b}) \mid E\,(8\text{b}) \mid f\,(23\text{b})`,
      symbolGlossary: [
        { symbol: 's', meaning: 'MSB of first hex digit (≥ 8 means negative)' },
        { symbol: 'E', meaning: 'next 8 bits spanning nibbles 0, 1, and MSB of nibble 2' },
        { symbol: 'f', meaning: 'remaining 23 fraction bits' },
      ],
      workedExample: '0xC1280000 = 1 | 10000010 (130) | 01010... ⇒ −(1 + 5/16) × 2^3 = −10.5.',
      examTrap: 'Remember the exponent spans 7 bits of the first two nibbles PLUS the MSB of the 3rd hex digit!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed);
      const val = rng.pick([-12.5, -10.5, -6.75, -5.5, -3.25, -2.5, 3.5, 5.25, 6.5, 9.5, 11.25, 14.5]);
      const hex = toHex32(val);
      const absV = Math.abs(val);
      const e = Math.floor(Math.log2(absV));
      const E = 127 + e;
      const frac = absV / Math.pow(2, e) - 1;
      const top16Hex = hex.slice(2, 6);
      const top16Nibbles = top16Hex
        .split('')
        .map((ch) => parseInt(ch, 16).toString(2).padStart(4, '0'));
      const top16Bits = top16Nibbles.join('');
      const sBit = top16Bits[0];
      const expBits = top16Bits.slice(1, 9);
      const fracBits = top16Bits.slice(9, 16);
      const prompt = `Decode the IEEE 754 binary32 hexadecimal pattern ${hex} into its exact decimal value.`;
      const steps = [
        `Expand top 4 hex digits 0x${top16Hex} into 4-bit groups: ${top16Nibbles.join(' ')}₂.`,
        `Slice 1 | 8 | 23 bits → s = ${sBit} (${val < 0 ? 'negative' : 'positive'}), E = ${expBits}₂ = ${E}, f = 0.${fracBits}…₂.`,
        `Unbiased exponent e = E − 127 = ${E} − 127 = ${e}.`,
        `Trailing fraction f = ${frac} ⇒ significand 1 + f = ${1 + frac}.`,
        `Value = ${val < 0 ? '−' : '+'}(${1 + frac}) × 2^${e} = ${val}.`,
      ];
      if (tier === 1) {
        const { choices, correctChoiceId } = buildShuffledChoices(rng, [
          { label: `${val}`, isCorrect: true },
          { label: `${-val}`, isCorrect: false, diagnosticBug: 'Check the sign bit (MSB of the leading hex digit: 8..F means negative).' },
          { label: `${(val < 0 ? -1 : 1) * frac * Math.pow(2, e)}`, isCorrect: false, diagnosticBug: 'You omitted the implicit hidden leading 1!' },
          { label: `${val / 2}`, isCorrect: false, diagnosticBug: `Recheck the 8-bit exponent field E = ${E} (note its LSB sits in the 3rd hex digit!).` },
        ]);
        return {
          seed, conceptId: 'ieee-s2-hex-decode', stageId: 'ieee-cram-s2', tier, inputMode: 'choice',
          tag: 'Hex Decode', prompt, choices, correctChoiceId, canonicalAnswer: `${val}`,
          stepByStepSolution: steps, why: `${hex} decodes to ${val}.`,
        };
      }
      return {
        seed, conceptId: 'ieee-s2-hex-decode', stageId: 'ieee-cram-s2', tier, inputMode: 'numeric',
        tag: 'Hex Decode', prompt, expectedNumeric: val, tolerance: 0.001,
        numericPlaceholder: 'e.g. -10.5', canonicalAnswer: `${val}`,
        stepByStepSolution: steps, why: `${hex} = ${val}.`,
      };
    },
  },
  {
    conceptId: 'ieee-s2-exact-int',
    stageId: 'ieee-cram-s2',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m2-p2',
    title: 'Exact Integer Ceiling & Dyadic Fraction Exactness',
    shortTag: 'Exactness & 2^p',
    lesson: {
      plainEnglish:
        'A format with p significand bits represents every integer in [−2^p, 2^p] exactly, and skips 2^p + 1 because ULP doubles to 2. Fractions are exact in base 2 iff their reduced denominator is a pure power of 2.',
      formula: String.raw`N_{\text{exact}} = 2^p,\qquad \text{first skipped} = 2^p + 1`,
      symbolGlossary: [
        { symbol: 'p', meaning: 'total significand bits (11 for binary16, 24 for binary32, 53 for binary64)' },
        { symbol: '2^p', meaning: 'exact consecutive integer ceiling' },
      ],
      workedExample: 'For binary16 (p = 11), every integer up to 2^11 = 2048 is exact; 2049 is the first skipped integer.',
      examTrap: '2^p itself IS exact (1.0 × 2^p); the first missing integer is 2^p + 1.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed);
      const cases = [
        { label: 'binary16 (t = 10)', p: 11 },
        { label: 'bfloat16 (t = 7)', p: 8 },
        { label: 'custom FP12 (t = 6)', p: 7 },
        { label: 'binary32 (t = 23)', p: 24 },
      ];
      const picked = rng.pick(cases);
      const exactCeil = Math.pow(2, picked.p);
      const ans = exactCeil + 1;
      const prompt = `In ${picked.label} (total precision p = ${picked.p} bits), what is the smallest positive integer that CANNOT be represented exactly?`;
      const steps = [
        `Total significand precision is p = t + 1 = ${picked.p}.`,
        `All integers up to 2^${picked.p} = ${exactCeil} are exact.`,
        `At e = ${picked.p}, ULP jumps to 2, so the first skipped integer is 2^${picked.p} + 1 = ${ans}.`,
      ];
      if (tier === 1) {
        const { choices, correctChoiceId } = buildShuffledChoices(rng, [
          { label: `${ans}`, isCorrect: true },
          { label: `${exactCeil}`, isCorrect: false, diagnosticBug: `2^${picked.p} = ${exactCeil} IS exact (1.0 × 2^${picked.p}); the first missing integer is 2^p + 1.` },
          { label: `${exactCeil / 2 + 1}`, isCorrect: false, diagnosticBug: `Remember the hidden leading 1: precision is p = ${picked.p}, not t = ${picked.p - 1}.` },
          { label: `${exactCeil + 2}`, isCorrect: false, diagnosticBug: `${exactCeil + 2} is even and representable; odd integer ${ans} is skipped first.` },
        ]);
        return {
          seed, conceptId: 'ieee-s2-exact-int', stageId: 'ieee-cram-s2', tier, inputMode: 'choice',
          tag: 'First Missing Int', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
          stepByStepSolution: steps, why: `First unrepresentable positive integer is 2^${picked.p} + 1 = ${ans}.`,
        };
      }
      return {
        seed, conceptId: 'ieee-s2-exact-int', stageId: 'ieee-cram-s2', tier, inputMode: 'numeric',
        tag: 'First Missing Int', prompt, expectedNumeric: ans, tolerance: 0.5,
        numericPlaceholder: 'e.g. 2049', canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `2^${picked.p} + 1 = ${ans}.`,
      };
    },
  },
];

export const IEEE754_GENERATORS: readonly ProceduralConceptFamily[] = [
  ...IEEE754_GENERATORS_CORE,
  ...IEEE754_GENERATORS_ADVANCED,
  ...IEEE754_GENERATORS_EXTENDED,
];
