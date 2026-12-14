/**
 * On-Site Procedural Concept Families for IEEE Std 754-2019 — Stages 3, 4 & 5.
 * Covers Subnormals, ULP Spacing, roundTiesToEven, Special Values (±∞/NaN/−0),
 * Bit-Pattern Classification, and Decimal vs. Binary Exactness.
 */

import {
  buildShuffledChoices,
  createSeededRng,
  type ProceduralConceptFamily,
} from './types.ts';

export const IEEE754_GENERATORS_ADVANCED: readonly ProceduralConceptFamily[] = [
  // Stage 3: Subnormals, Gradual Underflow, ULP & Machine Epsilon
  {
    conceptId: 'ieee-s3-ulp-spacing',
    stageId: 'ieee-cram-s3',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m3-p1',
    title: 'ULP Spacing Across Binades',
    shortTag: 'ULP Spacing',
    lesson: {
      plainEnglish:
        'Within any binade [2^e, 2^(e+1)), consecutive IEEE 754 floats are spaced uniformly by ulp(x) = 2^(e − t). Every time magnitude crosses a power of 2, the gap doubles.',
      formula: String.raw`\operatorname{ulp}(x) = 2^{e - t},\qquad e = \lfloor \log_2 |x| \rfloor`,
      symbolGlossary: [
        { symbol: 'e', meaning: 'unbiased binade exponent ⌊log₂|x|⌋' },
        { symbol: 't', meaning: 'stored trailing fraction bits (23 in binary32, 52 in binary64)' },
      ],
      workedExample: 'At x = 2^25 in binary32 (t = 23): ulp(2^25) = 2^(25 − 23) = 4.',
      examTrap: 'Do not confuse t (23) with p (24): ulp(1) = 2^(0 − 23) = 2^(1 − p).',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed);
      const delta = rng.int(0, 5);
      const e = 23 + delta;
      const ans = Math.pow(2, delta);
      const prompt = `In IEEE 754 binary32 (t = 23), what is the exact gap ulp(x) between x = 2^${e} and the next larger representable binary32 float?`;
      const steps = [
        `x = 2^${e} lies in binade e = ${e}.`,
        `Apply ulp(x) = 2^(e − t) = 2^(${e} − 23) = 2^${delta} = ${ans}.`,
      ];
      if (tier === 1) {
        const { choices, correctChoiceId } = buildShuffledChoices(rng, [
          { label: `${ans}`, isCorrect: true },
          { label: `${ans * 2}`, isCorrect: false, diagnosticBug: `Check e − t = ${e} − 23 = ${delta}, so 2^${delta} = ${ans}.` },
          { label: `${ans / 2}`, isCorrect: false, diagnosticBug: 'You subtracted p = 24 instead of t = 23!' },
          { label: `${ans * 4}`, isCorrect: false, diagnosticBug: `Check exponent difference e − t = ${delta} (2^${delta} = ${ans}).` },
        ]);
        return {
          seed, conceptId: 'ieee-s3-ulp-spacing', stageId: 'ieee-cram-s3', tier, inputMode: 'choice',
          tag: 'ULP Spacing', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
          stepByStepSolution: steps, why: `ulp(2^${e}) = 2^(${e}−23) = ${ans}.`,
        };
      }
      return {
        seed, conceptId: 'ieee-s3-ulp-spacing', stageId: 'ieee-cram-s3', tier, inputMode: 'numeric',
        tag: 'ULP Spacing', prompt, expectedNumeric: ans, tolerance: 0.001,
        numericPlaceholder: 'e.g. 4', canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `ulp(2^${e}) = ${ans}.`,
      };
    },
  },
  {
    conceptId: 'ieee-s3-subnormal-exp',
    stageId: 'ieee-cram-s3',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m3-p2',
    title: 'Subnormal Value & Exponent Floor (e_min = 1 − B)',
    shortTag: 'Subnormal Floor',
    lesson: {
      plainEnglish:
        'When stored exponent E = 0 and f ≠ 0, drop the hidden 1 and lock the exponent at e_min = 1 − B (NOT −B!). This makes subnormal spacing match the smallest normal binade seamlessly.',
      formula: String.raw`x_{\text{sub}} = (-1)^s \cdot (0 + f) \cdot 2^{1 - B},\qquad x_{\min,\text{sub}} = 2^{1 - B - t}`,
      symbolGlossary: [
        { symbol: '1 − B', meaning: 'fixed subnormal exponent (−126 binary32, −1022 binary64)' },
        { symbol: '0 + f', meaning: 'leading bit is 0 (no hidden 1)' },
      ],
      workedExample: 'In binary32 with E = 0 and bit k = 4 set (f = 2^(−4)): x = 2^(−4) × 2^(−126) = 2^(−130).',
      examTrap: 'Using E − B = −127 instead of e_min = −126 is the #1 IEEE 754 exam error!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed);
      const isF64 = tier === 3 || (tier === 2 && rng.int(0, 1) === 1);
      const fmt = isF64 ? 'binary64' : 'binary32';
      const eMin = isF64 ? -1022 : -126;
      const bitPos = rng.int(2, isF64 ? 12 : 10);
      const ans = eMin - bitPos;
      const prompt = `In ${fmt} (e_min = ${eMin}), a positive subnormal (E = 0) has a single 1-bit in its fraction at weight 2^(−${bitPos}). Express its exact value as 2^k — what is the integer exponent k?`;
      const steps = [
        `Since E = 0 and f ≠ 0, leading bit is 0 and exponent is fixed at e_min = ${eMin}.`,
        `Multiply: x = 2^(−${bitPos}) × 2^(${eMin}) = 2^(${ans}), so k = ${ans}.`,
      ];
      if (tier === 1) {
        const { choices, correctChoiceId } = buildShuffledChoices(rng, [
          { label: `${ans}`, isCorrect: true },
          { label: `${ans - 1}`, isCorrect: false, diagnosticBug: `Subnormals use e_min = ${eMin} (1 − B), NOT ${eMin - 1} (−B)!` },
          { label: `${eMin}`, isCorrect: false, diagnosticBug: `Remember f = 2^(−${bitPos}) multiplies 2^(${eMin}), shifting the exponent by −${bitPos}.` },
          { label: `${ans - 2}`, isCorrect: false, diagnosticBug: `Check the exponent sum: e_min − ${bitPos} = ${ans}.` },
        ]);
        return {
          seed, conceptId: 'ieee-s3-subnormal-exp', stageId: 'ieee-cram-s3', tier, inputMode: 'choice',
          tag: 'Subnormal Exp', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
          stepByStepSolution: steps, why: `2^(−${bitPos}) × 2^(${eMin}) = 2^(${ans}).`,
        };
      }
      return {
        seed, conceptId: 'ieee-s3-subnormal-exp', stageId: 'ieee-cram-s3', tier, inputMode: 'numeric',
        tag: 'Subnormal Exp', prompt, expectedNumeric: ans, tolerance: 0.01,
        numericPlaceholder: isF64 ? 'e.g. -1026' : 'e.g. -130', canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `k = ${eMin} − ${bitPos} = ${ans}.`,
      };
    },
  },

  // Stage 4: Rounding Modes, ±∞, NaN, Signed Zero & Decimal Formats
  {
    conceptId: 'ieee-s4-ties-to-even',
    stageId: 'ieee-cram-s4',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m4-p1',
    title: 'roundTiesToEven Exact Midpoint Tie-Breaking',
    shortTag: 'Ties-to-Even',
    lesson: {
      plainEnglish:
        'When a real number lies exactly halfway between two consecutive representable floats, roundTiesToEven picks the neighbor whose least-significant fraction bit is 0 (even).',
      formula: String.raw`\text{Exact tie } m = x_0 + \tfrac{1}{2}\operatorname{ulp} \;\longrightarrow\; \text{neighbor with }\mathrm{LSB} = 0`,
      symbolGlossary: [
        { symbol: 'LSB = 0', meaning: 'even neighbor in units of ULP (always chosen on exact ties)' },
        { symbol: 'LSB = 1', meaning: 'odd neighbor in units of ULP' },
      ],
      workedExample: 'With ULP = 2, 2^24 + 1 lies halfway between 2^24 (LSB 0) and 2^24 + 2 (LSB 1) ⇒ rounds to 2^24.',
      examTrap: 'Ties-to-even rounds DOWN when the lower neighbor has LSB = 0, and UP when the upper neighbor has LSB = 0!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed);
      const baseEvenIndex = rng.pick([0, 2, 4, 6]);
      const startOdd = rng.int(0, 1) === 1;
      const idxLower = baseEvenIndex + (startOdd ? 1 : 0);
      const ulp = rng.pick([2, 4]);
      const base = Math.pow(2, 23) * ulp;
      const lower = base + idxLower * ulp;
      const upper = lower + ulp;
      const mid = lower + ulp / 2;
      const ans = idxLower % 2 === 0 ? lower : upper;
      const prompt = `In a binade with ulp = ${ulp}, consecutive representable floats are ${lower} (LSB = ${idxLower % 2}) and ${upper} (LSB = ${(idxLower + 1) % 2}). Under IEEE 754 roundTiesToEven, what value is stored for the exact midpoint ${mid}?`;
      const steps = [
        `${mid} is equidistant (${ulp / 2}) from ${lower} and ${upper} — an exact tie.`,
        `${lower} has LSB = ${idxLower % 2}; ${upper} has LSB = ${(idxLower + 1) % 2}.`,
        `roundTiesToEven picks the neighbor with LSB = 0: ${ans}.`,
      ];
      if (tier === 1) {
        const wrong = ans === lower ? upper : lower;
        const { choices, correctChoiceId } = buildShuffledChoices(rng, [
          { label: `${ans}`, isCorrect: true },
          { label: `${wrong}`, isCorrect: false, diagnosticBug: `${wrong} has LSB = 1 (odd); roundTiesToEven always picks the neighbor with LSB = 0.` },
          { label: `${mid}`, isCorrect: false, diagnosticBug: `${mid} is NOT representable because consecutive floats are spaced by ulp = ${ulp}.` },
          { label: `${upper + ulp}`, isCorrect: false, diagnosticBug: 'Rounding must choose one of the two immediately bracketing representable floats.' },
        ]);
        return {
          seed, conceptId: 'ieee-s4-ties-to-even', stageId: 'ieee-cram-s4', tier, inputMode: 'choice',
          tag: 'roundTiesToEven', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
          stepByStepSolution: steps, why: `Exact tie rounds to neighbor with LSB = 0, which is ${ans}.`,
        };
      }
      return {
        seed, conceptId: 'ieee-s4-ties-to-even', stageId: 'ieee-cram-s4', tier, inputMode: 'numeric',
        tag: 'roundTiesToEven', prompt, expectedNumeric: ans, tolerance: 0.5,
        numericPlaceholder: 'e.g. 16777216', canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `LSB = 0 neighbor is ${ans}.`,
      };
    },
  },
  {
    conceptId: 'ieee-s4-special-laws',
    stageId: 'ieee-cram-s4',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m4-p2',
    title: 'Special Values (±∞, NaN, −0) & Indeterminate Operations',
    shortTag: 'Special Values',
    lesson: {
      plainEnglish:
        'IEEE 754 defines exact closure rules for ±∞, signed zero, and NaN so arithmetic never silently produces garbage.',
      formula: String.raw`1/(-0.0) = -\infty,\quad \infty - \infty = \mathrm{qNaN},\quad (\mathrm{NaN} = \mathrm{NaN}) = \text{false}`,
      symbolGlossary: [
        { symbol: '±∞', meaning: 'E = all 1s, f = 0 (overflow or finite nonzero / ±0)' },
        { symbol: 'qNaN', meaning: 'E = all 1s, f ≠ 0 (result of 0/0, ∞−∞, 0×∞, √(−1))' },
      ],
      workedExample: '1.0 / (−0.0) = −∞ (DivideByZero), while 0.0 / 0.0 = qNaN (Invalid Operation).',
      examTrap: 'Do not confuse DivideByZero (1.0 / 0.0 = +∞) with Invalid Operation (0.0 / 0.0 = qNaN).',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed);
      const scenarios = [
        { expr: '(-5.0) / (-0.0)', ans: '+∞', why: 'Negative divided by negative zero yields +∞ (DivideByZero).', bug1: '−∞', bug2: 'qNaN', bug3: '0.0' },
        { expr: '(+3.0) / (-0.0)', ans: '−∞', why: 'Positive divided by negative zero yields −∞ (DivideByZero).', bug1: '+∞', bug2: 'qNaN', bug3: '−0.0' },
        { expr: '0.0 × (+∞)', ans: 'qNaN', why: '0 × ∞ is an indeterminate form and produces quiet NaN (Invalid).', bug1: '0.0', bug2: '+∞', bug3: '−0.0' },
        { expr: '(+∞) + (−∞)', ans: 'qNaN', why: 'Opposite infinities cannot cancel to 0; IEEE 754 returns qNaN.', bug1: '0.0', bug2: '+∞', bug3: '−∞' },
        { expr: '(+∞) / (+∞)', ans: 'qNaN', why: '∞ / ∞ is indeterminate and produces quiet NaN (Invalid).', bug1: '1.0', bug2: '+∞', bug3: '0.0' },
      ];
      const sc = rng.pick(scenarios);
      const prompt = `Under IEEE Std 754-2019 default exception handling, what exact value does ${sc.expr} produce?`;
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: sc.ans, isCorrect: true },
        { label: sc.bug1, isCorrect: false, diagnosticBug: `Watch the IEEE 754 sign and indeterminate rules: ${sc.why}` },
        { label: sc.bug2, isCorrect: false, diagnosticBug: `Distinguish DivideByZero (±∞) from Invalid Operation (qNaN): ${sc.why}` },
        { label: sc.bug3, isCorrect: false, diagnosticBug: sc.why },
      ]);
      return {
        seed, conceptId: 'ieee-s4-special-laws', stageId: 'ieee-cram-s4', tier, inputMode: 'choice',
        tag: 'Special Ops', prompt, choices, correctChoiceId, canonicalAnswer: sc.ans,
        stepByStepSolution: [`Apply IEEE 754 Clause 6.2/6.3/7.2 to ${sc.expr}.`, sc.why],
        why: sc.why,
      };
    },
  },

  // Stage 5: Cross-Clause Synthesis (2 families)
  {
    conceptId: 'ieee-s5-classification',
    stageId: 'ieee-cram-s5',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m4-t2',
    title: 'Bit-Pattern Regime Classification (E = 0 vs Normal vs All-1s)',
    shortTag: 'Regime Classify',
    lesson: {
      plainEnglish:
        'Classify any binary32 or binary64 hex word in 2 seconds by inspecting its exponent field E and fraction field f.',
      formula: String.raw`E=0 \Rightarrow \{0,\text{Subnormal}\},\quad 1\le E\le 2^w-2 \Rightarrow \text{Normal},\quad E=2^w-1 \Rightarrow \{\pm\infty,\mathrm{NaN}\}`,
      symbolGlossary: [
        { symbol: '0x00000000 / 0x80000000', meaning: '+0.0 and −0.0' },
        { symbol: '0x7F800000 / 0xFF800000', meaning: '+∞ and −∞' },
        { symbol: '0x7FC00000', meaning: 'canonical quiet NaN' },
      ],
      workedExample: '0xFF800000 has s = 1, E = 255 (all 1s), f = 0 ⇒ −∞.',
      examTrap: '0x00400000 has E = 0 and f ≠ 0 — it is Subnormal, NOT a tiny normal float!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed);
      const patterns = [
        { hex: '0xFF800000', cls: '−∞ (Negative Infinity)', why: 's = 1, E = 255 (all 1s), f = 0 ⇒ −∞.' },
        { hex: '0x7FC00001', cls: 'Quiet NaN (qNaN)', why: 'E = 255 (all 1s), f ≠ 0 with fraction MSB = 1 ⇒ quiet NaN.' },
        { hex: '0x80000000', cls: '−0.0 (Negative Zero)', why: 's = 1, E = 0, f = 0 ⇒ −0.0.' },
        { hex: '0x00400000', cls: 'Positive Subnormal', why: 's = 0, E = 0, f = 2^(−1) ≠ 0 ⇒ positive subnormal (2^(−127)).' },
        { hex: '0x00800000', cls: 'Smallest Positive Normal (2^(−126))', why: 's = 0, E = 1, f = 0 ⇒ smallest positive normal float 2^(−126).' },
      ];
      const p = rng.pick(patterns);
      const otherPool = patterns.filter((x) => x.cls !== p.cls);
      for (let i = otherPool.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1));
        const tmp = otherPool[i];
        otherPool[i] = otherPool[j];
        otherPool[j] = tmp;
      }
      const others = otherPool.slice(0, 3);
      const prompt = `Classify the IEEE 754 binary32 bit pattern ${p.hex} by inspecting its sign, exponent, and fraction fields:`;
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: p.cls, isCorrect: true },
        ...others.map((o) => ({ label: o.cls, isCorrect: false, diagnosticBug: `Inspect E and f carefully: ${p.why}` })),
      ]);
      return {
        seed, conceptId: 'ieee-s5-classification', stageId: 'ieee-cram-s5', tier, inputMode: 'choice',
        tag: 'Classify Bits', prompt, choices, correctChoiceId, canonicalAnswer: p.cls,
        stepByStepSolution: [`Expand ${p.hex} into 1 sign bit, 8 exponent bits, and 23 fraction bits.`, p.why],
        why: p.why,
      };
    },
  },
  {
    conceptId: 'ieee-s5-radix-exactness',
    stageId: 'ieee-cram-s5',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m4-p3',
    title: 'Binary vs. Decimal Exactness & Format Precision',
    shortTag: 'Radix Exactness',
    lesson: {
      plainEnglish:
        'A fraction terminates in binary floating-point iff its reduced denominator is 2^a; IEEE decimal formats use radix 10 so fractions with factors of 2 and 5 (like 0.1) are exact.',
      formula: String.raw`\text{Exact in base }2 \iff \text{denom} = 2^a,\qquad \text{decimal64: } p = 16,\; \beta = 10`,
      symbolGlossary: [
        { symbol: 'β = 2', meaning: 'binary radix (only dyadic fractions k/2^a terminate)' },
        { symbol: 'β = 10', meaning: 'decimal radix (decimal32 p=7, decimal64 p=16, decimal128 p=34)' },
      ],
      workedExample: '3/16 = 0.1875 is exact in binary32 (16 = 2^4), whereas 1/10 = 0.1 repeats infinitely in base 2.',
      examTrap: 'Even 0.2 = 1/5 repeats in binary because 5 is not a power of 2!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed);
      const exactDyadics = ['3/8', '5/16', '7/32', '9/16', '11/32'];
      const repeating = ['1/10', '1/5', '3/10', '1/6', '7/10', '1/3'];
      const good = rng.pick(exactDyadics);
      const pool = [...repeating];
      const bads: string[] = [];
      while (bads.length < 3 && pool.length > 0) {
        const idx = rng.int(0, pool.length - 1);
        bads.push(pool.splice(idx, 1)[0]);
      }
      const fmt = rng.pick(['binary16', 'binary32', 'binary64', 'binary128']);
      const prompt = `Which rational value is represented with ZERO rounding error in IEEE 754 ${fmt}?`;
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: good, isCorrect: true },
        ...bads.map((b) => ({ label: b, isCorrect: false, diagnosticBug: `${b} has an odd prime factor in its reduced denominator, so it repeats forever in base 2.` })),
      ]);
      return {
        seed, conceptId: 'ieee-s5-radix-exactness', stageId: 'ieee-cram-s5', tier, inputMode: 'choice',
        tag: 'Exactness', prompt, choices, correctChoiceId, canonicalAnswer: good,
        stepByStepSolution: [
          'Reduce each fraction to lowest terms and factor the denominator.',
          `${good} has a pure power-of-2 denominator, so it terminates exactly in ${fmt}.`,
        ],
        why: `${good} is a dyadic rational (denominator 2^a) and is exact in base 2.`,
      };
    },
  },
  {
    conceptId: 'ieee-s5-bias-exp-synthesis',
    stageId: 'ieee-cram-s5',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m4-p1',
    title: 'Cross-Clause Format Exponent & Precision Synthesis',
    shortTag: 'Format Synthesis',
    lesson: {
      plainEnglish:
        'For any IEEE 754 binary format with w exponent bits, bias = 2^(w−1) − 1, max normal exponent = bias, and stored biased field E = e + bias.',
      formula: String.raw`\text{bias} = 2^{w-1} - 1,\qquad E = e + \text{bias}`,
      symbolGlossary: [
        { symbol: 'w', meaning: 'Exponent field width (binary16: 5, binary32: 8, binary64: 11)' },
        { symbol: 'E', meaning: 'Stored unsigned exponent field (1 ≤ E ≤ 2^w − 2 for normals)' },
      ],
      workedExample: 'binary32 (w=8, bias=127) with unbiased e = 5 → stored E = 132.',
      examTrap: 'Never use 2^(w−1) as the bias — always subtract 1 (15, 127, 1023).',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 41 + tier * 17);
      const formats = [
        { name: 'binary16', w: 5, bias: 15, eMin: -10, eMax: 12 },
        { name: 'binary32', w: 8, bias: 127, eMin: -20, eMax: 30 },
        { name: 'binary64', w: 11, bias: 1023, eMin: -25, eMax: 35 },
      ];
      const fmt = rng.pick(formats);
      const rawE = rng.int(fmt.eMin, fmt.eMax);
      const e = Math.abs(rawE) <= 1 ? (rawE >= 0 ? 3 : -3) : rawE;
      const storedE = e + fmt.bias;
      const prompt = `In IEEE 754 ${fmt.name} (w = ${fmt.w} exponent bits, bias = ${fmt.bias}), what unsigned stored exponent field E represents an unbiased normal exponent e = ${e}?`;
      const steps = [
        `Bias for ${fmt.name} is 2^(${fmt.w} − 1) − 1 = ${fmt.bias}.`,
        `Stored exponent E = e + bias = ${e} + ${fmt.bias} = ${storedE}.`,
      ];
      if (tier === 1 || tier === 2) {
        const shiftedTrap = fmt.bias + e + (e > 0 ? 2 : -2);
        const { choices, correctChoiceId } = buildShuffledChoices(rng, [
          { label: `${storedE}`, isCorrect: true },
          { label: `${storedE + 1}`, isCorrect: false, diagnosticBug: 'Used bias = 2^(w−1) instead of 2^(w−1) − 1.' },
          { label: `${fmt.bias - e}`, isCorrect: false, diagnosticBug: 'Subtracted e from the bias instead of computing E = e + bias.' },
          { label: `${shiftedTrap}`, isCorrect: false, diagnosticBug: 'Off by 2 in exponent-bias addition.' },
        ]);
        return {
          seed, conceptId: 'ieee-s5-bias-exp-synthesis', stageId: 'ieee-cram-s5', tier, inputMode: 'choice',
          tag: 'Format Synthesis', prompt, choices, correctChoiceId, canonicalAnswer: `${storedE}`,
          stepByStepSolution: steps, why: `Stored exponent E = e + bias = ${storedE}.`,
        };
      }
      return {
        seed, conceptId: 'ieee-s5-bias-exp-synthesis', stageId: 'ieee-cram-s5', tier, inputMode: 'numeric',
        tag: 'Format Synthesis', prompt, expectedNumeric: storedE, tolerance: 0.01,
        numericPlaceholder: fmt.name === 'binary64' ? 'e.g. 1028' : fmt.name === 'binary16' ? 'e.g. 18' : 'e.g. 132', canonicalAnswer: `${storedE}`,
        stepByStepSolution: steps, why: `Stored exponent E = e + bias = ${storedE}.`,
      };
    },
  },
];
