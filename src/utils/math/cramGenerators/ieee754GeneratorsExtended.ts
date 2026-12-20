/**
 * On-Site Procedural Concept Families for IEEE Std 754-2019 — Extended (Clauses 5–11).
 * Covers NaN Payloads & totalOrder (M5), FMA / scaleB / Pmin (M6), Sticky Exceptions (M7),
 * Decimal Cohorts & DPD (M8), 2019 Ops (M9), and Reproducibility / Clause 10.4 (M10).
 * Pure mathematical concepts only — zero Rust/coding syntax.
 */

import { buildShuffledChoices, createSeededRng, type ProceduralConceptFamily } from './types.ts';

interface ChoiceScenario {
  readonly prompt: string;
  readonly ans: string;
  readonly bugs: readonly [string, string, string];
  readonly why: string;
}

function buildChoiceDrill(
  seed: number,
  conceptId: string,
  stageId: string,
  tier: 1 | 2 | 3,
  tag: string,
  sc: ChoiceScenario,
  step0: string,
  rng: ReturnType<typeof createSeededRng>
) {
  const { choices, correctChoiceId } = buildShuffledChoices(rng, [
    { label: sc.ans, isCorrect: true },
    { label: sc.bugs[0], isCorrect: false, diagnosticBug: sc.why },
    { label: sc.bugs[1], isCorrect: false, diagnosticBug: sc.why },
    { label: sc.bugs[2], isCorrect: false, diagnosticBug: sc.why },
  ]);
  return {
    seed, conceptId, stageId, tier, inputMode: 'choice' as const, tag,
    prompt: sc.prompt, choices, correctChoiceId, canonicalAnswer: sc.ans,
    stepByStepSolution: [step0, sc.why], why: sc.why,
  };
}

export const IEEE754_GENERATORS_EXTENDED: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'ieee-s5-nan-totalorder',
    stageId: 'ieee-cram-s4',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m5-p1',
    title: 'qNaN vs. sNaN Quiet Bit, Comparisons & totalOrder',
    shortTag: 'NaN & totalOrder',
    lesson: {
      plainEnglish:
        'For E = all 1s and f ≠ 0, the leading fraction bit d₁ distinguishes quiet NaN (d₁ = 1) from signaling NaN (d₁ = 0). Ordered comparisons (<, ≤, >, ≥) signal Invalid on qNaN, while totalOrder imposes a strict chain across every bit pattern.',
      formula: String.raw`-\mathrm{qNaN} < -\mathrm{sNaN} < -\infty < -0 < +0 < +\infty < +\mathrm{sNaN} < +\mathrm{qNaN}`,
      symbolGlossary: [
        { symbol: 'd₁ = 1 / 0', meaning: 'MSB of fraction (binary32 bit 22): 1 ⇒ qNaN, 0 ⇒ sNaN (payload ≠ 0)' },
        { symbol: 'totalOrder', meaning: 'Clause 5.10 reflexive, antisymmetric, non-signaling total ordering' },
      ],
      workedExample: '0xFF800001 has s = 1, E = 255, d₁ = 0, payload = 1 ⇒ −sNaN, which precedes −∞ in totalOrder.',
      examTrap: '!(x < y) is NOT equivalent to (x >= y) when either operand can be NaN.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 29 + tier * 7);
      const sc = rng.pick<ChoiceScenario>([
        { prompt: 'In binary32 (E = 255, f ≠ 0), classify 0x7F800001 (s = 0, quiet bit d₁ = 0, payload = 1).', ans: 'Positive signaling NaN (+sNaN)', bugs: ['Positive quiet NaN (+qNaN)', 'Positive infinity (+∞)', 'Positive subnormal'], why: 'd₁ = 0 with nonzero payload defines a signaling NaN (+sNaN).' },
        { prompt: 'In binary32 (E = 255, f ≠ 0), classify 0xFF800001 (s = 1, quiet bit d₁ = 0, payload = 1).', ans: 'Negative signaling NaN (−sNaN)', bugs: ['Negative quiet NaN (−qNaN)', 'Negative infinity (−∞)', 'Negative zero (−0.0)'], why: 's = 1, E = 255, d₁ = 0, payload = 1 encodes −sNaN.' },
        { prompt: 'In binary32 (E = 255, f ≠ 0), classify 0xFFC00001 (s = 1, quiet bit d₁ = 1, payload = 1).', ans: 'Negative quiet NaN (−qNaN)', bugs: ['Negative signaling NaN (−sNaN)', 'Negative infinity (−∞)', 'Positive quiet NaN (+qNaN)'], why: 's = 1, E = 255, and leading fraction bit d₁ = 1 encode −qNaN.' },
        { prompt: 'Under IEEE 754-2019 Clause 5.10, which comparison evaluates to TRUE?', ans: 'totalOrder(−qNaN, −∞)', bugs: ['totalOrder(+0.0, −0.0)', 'totalOrder(+qNaN, +sNaN)', 'totalOrder(+∞, −∞)'], why: 'Clause 5.10 orders −qNaN < −sNaN < −∞ < −0 < +0 < +∞ < +sNaN < +qNaN.' },
        { prompt: 'Under Clause 5.11, which predicate raises Invalid Operation when given a quiet NaN (qNaN)?', ans: 'compareSignalingLess (<)', bugs: ['compareQuietEqual (==)', 'compareQuietNotEqual (!=)', 'totalOrder(x, y)'], why: 'Signaling ordered predicates (<, ≤, >, ≥) raise Invalid even on qNaN; == and totalOrder do not.' },
      ]);
      return buildChoiceDrill(seed, 'ieee-s5-nan-totalorder', 'ieee-cram-s4', tier, 'NaN & totalOrder', sc, 'Check sign bit s, exponent E, and quiet bit d₁ (bit 22 in binary32).', rng);
    },
  },
  {
    conceptId: 'ieee-s6-fma-pmin',
    stageId: 'ieee-cram-s3',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m6-p3',
    title: 'FMA Single Rounding, scaleB/logB & Pmin Round-Trip',
    shortTag: 'FMA & Pmin',
    lesson: {
      plainEnglish:
        'Single-rounded fma(x, y, z) avoids double-rounding cancellation; scaleB/logB shift exponents losslessly; Pmin = 1 + ⌈p·log₁₀(2)⌉ gives the minimum decimal digits for exact binary round-trip.',
      formula: String.raw`P_{\min}(\text{bf}) = 1 + \lceil p \cdot \log_{10}(2) \rceil,\qquad \operatorname{fma}(x,y,z) = \operatorname{round}(xy + z)`,
      symbolGlossary: [
        { symbol: 'Pmin', meaning: 'binary16→5, binary32→9, binary64→17, binary128→36 decimal digits' },
        { symbol: 'scaleB(x, N)', meaning: 'exact x · 2^N exponent shift; logB(x) = ⌊log₂|x|⌋' },
      ],
      workedExample: 'For binary64 (p = 53): 53 × 0.30103 ≈ 15.95 → ⌈15.95⌉ = 16 → Pmin = 17.',
      examTrap: 'Always add +1 to ⌈p · log₁₀(2)⌉ for round-trip uniqueness (9 for binary32, 17 for binary64).',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 37 + tier * 11);
      if (tier === 3 || rng.int(0, 1) === 0) {
        const f = rng.pick([
          { name: 'binary16', p: 11, pmin: 5 },
          { name: 'binary32', p: 24, pmin: 9 },
          { name: 'binary64', p: 53, pmin: 17 },
          { name: 'binary128', p: 113, pmin: 36 },
        ]);
        const ceilVal = Math.ceil(f.p * Math.log10(2));
        const prompt = `Using IEEE 754-2019 Clause 5.12.2, what is the minimum decimal precision Pmin(bf) = 1 + ⌈p·log₁₀(2)⌉ for exact round-trip of ${f.name} (p = ${f.p})?`;
        const steps = [`${f.p} × log₁₀(2) ≈ ${(f.p * Math.log10(2)).toFixed(4)}, so ceiling is ${ceilVal}.`, `Add 1: Pmin(${f.name}) = 1 + ${ceilVal} = ${f.pmin}.`];
        if (tier === 1) {
          const { choices, correctChoiceId } = buildShuffledChoices(rng, [
            { label: `${f.pmin}`, isCorrect: true },
            { label: `${f.pmin - 1}`, isCorrect: false, diagnosticBug: 'Forgot the +1 term in Pmin = 1 + ⌈p·log₁₀(2)⌉.' },
            { label: `${f.pmin - 2}`, isCorrect: false, diagnosticBug: 'That is the decimal→binary→decimal floor, not Pmin.' },
            { label: `${f.pmin + 1}`, isCorrect: false, diagnosticBug: `Ceiling is ${ceilVal}, so 1 + ${ceilVal} = ${f.pmin}.` },
          ]);
          return { seed, conceptId: 'ieee-s6-fma-pmin', stageId: 'ieee-cram-s3', tier, inputMode: 'choice', tag: 'Pmin Round-Trip', prompt, choices, correctChoiceId, canonicalAnswer: `${f.pmin}`, stepByStepSolution: steps, why: `Pmin(${f.name}) = ${f.pmin}.` };
        }
        return { seed, conceptId: 'ieee-s6-fma-pmin', stageId: 'ieee-cram-s3', tier, inputMode: 'numeric', tag: 'Pmin Round-Trip', prompt, expectedNumeric: f.pmin, tolerance: 0.01, numericPlaceholder: 'e.g. 17', canonicalAnswer: `${f.pmin}`, stepByStepSolution: steps, why: `Pmin(${f.name}) = 1 + ${ceilVal} = ${f.pmin}.` };
      }
      const sc = rng.pick<ChoiceScenario>([
        { prompt: 'Why does fma(1 + 2^(−27), 1 − 2^(−27), −1) in binary64 return −2^(−54) instead of 0.0?', ans: 'FMA computes the exact product before adding −1, rounding only ONCE', bugs: ['FMA forces roundTowardZero on the product', 'FMA widens the final return type to binary128', 'FMA ignores the sign bit of the third operand'], why: 'Single rounding preserves the −2^(−54) term that separate multiplication would round away.' },
        { prompt: 'For finite nonzero x in a binary format, what exact operation computes logB(x) and scaleB(x, N)?', ans: 'logB(x) = ⌊log₂|x|⌋ and scaleB(x, N) = x · 2^N', bugs: ['logB(x) = ⌈log₁₀|x|⌉ and scaleB(x, N) = x · 10^N', 'logB(x) = |x| and scaleB(x, N) = x + N', 'logB(x) = round(x) and scaleB(x, N) = x · N'], why: 'Clause 5.3.3 defines logB/scaleB using radix b = 2 for exact lossless exponent manipulation.' },
        { prompt: 'What is the exact IEEE 754 value of remainder(9, 6) using ties-to-even quotient rounding?', ans: '−3 (since roundTiesToEven(1.5) = 2)', bugs: ['3 (truncated modulo)', '1.5 (raw quotient)', '0 (exact multiple)'], why: 'remainder(9, 6) = 9 − 6 × 2 = −3, whereas fmod gives +3.' },
      ]);
      return buildChoiceDrill(seed, 'ieee-s6-fma-pmin', 'ieee-cram-s3', tier, 'FMA / scaleB', sc, 'Apply IEEE 754-2019 Clauses 5.3–5.4.', rng);
    },
  },
  {
    conceptId: 'ieee-s7-exceptions',
    stageId: 'ieee-cram-s4',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m7-p1',
    title: 'Sticky FPU Exception Flags, RTZ Overflow & Exact Underflow',
    shortTag: 'Sticky Exceptions',
    lesson: {
      plainEnglish:
        'IEEE 754 defines 5 sticky OR-accumulated flags: invalid, divideByZero, overflow, underflow, and inexact. Any single standard op raises at most 2 flags ({OFL, INX} or {UFL, INX}).',
      formula: String.raw`\text{Flags} = \{\mathrm{INV},\mathrm{DZ},\mathrm{OFL},\mathrm{UFL},\mathrm{INX}\},\quad |\mathrm{raised}(op)| \le 2`,
      symbolGlossary: [
        { symbol: 'OFL + RTZ', meaning: 'overflow saturates to ±maxFinite and always raises {OFL, INX}' },
        { symbol: 'UFL', meaning: 'default gradual underflow raises UFL iff tiny AND inexact' },
      ],
      workedExample: '2^(−126) / 2 = 2^(−127) is an exact binary32 subnormal ⇒ 0 flags raised!',
      examTrap: '1 / (−0) = −∞ raises divideByZero (NOT invalid); 0 / 0 = qNaN raises invalid (NOT divideByZero).',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 43 + tier * 13);
      if (tier === 3) {
        const q = rng.pick([
          { prompt: 'Out of the 5 sticky status flags in Clause 7.1, what is the MAXIMUM number raised simultaneously by one basic arithmetic operation?', ans: 2, why: 'Only {OFL, INX} or {UFL, INX} can fire together.' },
          { prompt: 'How many sticky status flags are raised by exact subnormal 2^(−126) / 2 in binary32 under default gradual underflow?', ans: 0, why: 'Exact subnormals raise 0 flags (neither underflow nor inexact).' },
          { prompt: 'How many total sticky status flags does IEEE Std 754-2019 Clause 7.1 define?', ans: 5, why: 'The 5 flags are invalid, divideByZero, overflow, underflow, and inexact.' },
        ]);
        return { seed, conceptId: 'ieee-s7-exceptions', stageId: 'ieee-cram-s4', tier, inputMode: 'numeric', tag: 'Exception Flags', prompt: q.prompt, expectedNumeric: q.ans, tolerance: 0.01, numericPlaceholder: 'e.g. 2', canonicalAnswer: `${q.ans}`, stepByStepSolution: ['Check Clause 7.1–7.5 flag exclusivity rules.', q.why], why: q.why };
      }
      const sc = rng.pick<ChoiceScenario>([
        { prompt: 'Evaluate (+maxFinite) × 2 in binary32 under roundTowardZero (RTZ). What result and sticky flags occur?', ans: '+maxFinite with overflow + inexact', bugs: ['+∞ with overflow only', '+∞ with overflow + inexact', '+maxFinite with no flags'], why: 'Under RTZ, positive overflow saturates at +maxFinite and always raises {OFL, INX}.' },
        { prompt: 'Under default gradual underflow, which sticky flags are raised by the exact subnormal 2^(−126) / 2 in binary32?', ans: 'No flags raised (0 flags)', bugs: ['underflow only', 'underflow + inexact', 'inexact only'], why: 'Clause 7.5 raises underflow only when tiny AND inexact; exact subnormals stay silent.' },
        { prompt: 'Which sticky flag does 1.0 / (−0.0) raise under IEEE Std 754-2019?', ans: 'divideByZero only (result −∞)', bugs: ['invalid only (result qNaN)', 'divideByZero + overflow + inexact', 'inexact only'], why: 'Finite nonzero / ±0 is an exact pole: returns ±∞ with divideByZero alone.' },
        { prompt: 'After operation 1 sets overflow and operation 2 computes 2.0 + 3.0 = 5.0 cleanly, what is the overflow flag?', ans: 'Still set (1) — flags are sticky until explicitly cleared', bugs: ['Cleared to 0 by the clean operation', 'Reset to inexact only', 'Undefined without a trap'], why: 'Clause 7.1 flags OR-accumulate and never auto-clear on clean operations.' },
      ]);
      return buildChoiceDrill(seed, 'ieee-s7-exceptions', 'ieee-cram-s4', tier, 'Sticky Flags', sc, 'Apply IEEE 754-2019 Clause 7.1–7.5.', rng);
    },
  },
  {
    conceptId: 'ieee-s8-decimal-cohort',
    stageId: 'ieee-cram-s5',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m8-p1',
    title: 'Decimal Cohorts, Table 3.6 Bias, quantize & DPD Declets',
    shortTag: 'Decimal Cohorts',
    lesson: {
      plainEnglish:
        'Decimal formats store (−1)^s · c · 10^q with cohorts of trailing zeros (max size p − n + 1), Table 3.6 bias B = emax + p − 2, and 3 digits packed into a 10-bit DPD declet (1000 canonical + 24 non-canonical).',
      formula: String.raw`\text{cohort} = p - n + 1,\quad B = e_{\max} + p - 2,\quad Q_{\text{pref}}(x \pm y) = \min(Q(x), Q(y))`,
      symbolGlossary: [
        { symbol: 'decimal32 / 64 / 128', meaning: 'p = 7 / 16 / 34, bias B = 101 / 398 / 6176' },
        { symbol: 'quantize(x, y)', meaning: 'rounds x to quantum Q(y); returns qNaN + INV if coefficient > 10^p − 1' },
      ],
      workedExample: '1.2 (n = 2 digits) in decimal32 (p = 7) has 7 − 2 + 1 = 6 cohort encodings.',
      examTrap: 'Preferred exponent of addition is min(Q(x), Q(y)), whereas multiplication adds Q(x) + Q(y).',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 53 + tier * 17);
      if (tier === 3 || rng.int(0, 1) === 0) {
        if (rng.int(0, 1) === 0) {
          const dec = rng.pick([
            { name: 'decimal32', p: 7, emax: 96, bias: 101 },
            { name: 'decimal64', p: 16, emax: 384, bias: 398 },
            { name: 'decimal128', p: 34, emax: 6144, bias: 6176 },
          ]);
          const prompt = `Using Table 3.6 formula B = emax + p − 2, what is the exponent bias B of IEEE 754 ${dec.name} (p = ${dec.p}, emax = ${dec.emax})?`;
          const steps = ['Apply IEEE 754 Table 3.6.', `B = ${dec.emax} + ${dec.p} − 2 = ${dec.bias}.`];
          if (tier === 1) {
            const { choices, correctChoiceId } = buildShuffledChoices(rng, [
              { label: `${dec.bias}`, isCorrect: true },
              { label: `${dec.emax}`, isCorrect: false, diagnosticBug: `emax = ${dec.emax}; add (p − 2) = ${dec.p - 2}.` },
              { label: `${dec.bias + 2}`, isCorrect: false, diagnosticBug: 'Do not forget the −2 in B = emax + p − 2.' },
              { label: `${dec.bias - 1}`, isCorrect: false, diagnosticBug: `Compute ${dec.emax} + ${dec.p} − 2 = ${dec.bias}.` },
            ]);
            return { seed, conceptId: 'ieee-s8-decimal-cohort', stageId: 'ieee-cram-s5', tier, inputMode: 'choice', tag: 'Decimal Bias', prompt, choices, correctChoiceId, canonicalAnswer: `${dec.bias}`, stepByStepSolution: steps, why: `${dec.name} bias B = ${dec.bias}.` };
          }
          return { seed, conceptId: 'ieee-s8-decimal-cohort', stageId: 'ieee-cram-s5', tier, inputMode: 'numeric', tag: 'Decimal Bias', prompt, expectedNumeric: dec.bias, tolerance: 0.01, numericPlaceholder: 'e.g. 398', canonicalAnswer: `${dec.bias}`, stepByStepSolution: steps, why: `B = ${dec.bias}.` };
        }
        const nDigits = rng.int(1, 5);
        const cohort = 7 - nDigits + 1;
        const prompt = `In IEEE 754 decimal32 (precision p = 7), a nonzero value has n = ${nDigits} minimum significant digits. How many distinct cohort encodings represent it?`;
        const steps = ['Apply Clause 3.5.1 cohort formula.', `max cohort size = p − n + 1 = 7 − ${nDigits} + 1 = ${cohort}.`];
        if (tier === 1) {
          const { choices, correctChoiceId } = buildShuffledChoices(rng, [
            { label: `${cohort}`, isCorrect: true },
            { label: `${cohort - 1}`, isCorrect: false, diagnosticBug: 'Include the minimal representation itself: p − n + 1.' },
            { label: '7', isCorrect: false, diagnosticBug: `Minimum coefficient uses ${nDigits} digits out of p = 7.` },
            { label: `${cohort + 1}`, isCorrect: false, diagnosticBug: `7 − ${nDigits} + 1 = ${cohort}.` },
          ]);
          return { seed, conceptId: 'ieee-s8-decimal-cohort', stageId: 'ieee-cram-s5', tier, inputMode: 'choice', tag: 'Cohort Size', prompt, choices, correctChoiceId, canonicalAnswer: `${cohort}`, stepByStepSolution: steps, why: `Cohort size = ${cohort}.` };
        }
        return { seed, conceptId: 'ieee-s8-decimal-cohort', stageId: 'ieee-cram-s5', tier, inputMode: 'numeric', tag: 'Cohort Size', prompt, expectedNumeric: cohort, tolerance: 0.01, numericPlaceholder: 'e.g. 6', canonicalAnswer: `${cohort}`, stepByStepSolution: steps, why: `Cohort size = ${cohort}.` };
      }
      const sc = rng.pick<ChoiceScenario>([
        { prompt: 'A 10-bit DPD declet holds 1024 patterns for 3 decimal digits (1000 values). How many patterns are non-canonical?', ans: '24 non-canonical patterns', bugs: ['0 — all patterns are canonical', '128 non-canonical patterns', '256 non-canonical patterns'], why: '1024 − 1000 = 24 non-canonical declet encodings.' },
        { prompt: 'In decimal32 (p = 7), what does quantize(12345.0, 0.001) return when 12,345,000 exceeds 7 digits?', ans: 'qNaN with Invalid Operation (INV)', bugs: ['12345.00 truncated to 7 digits', '+∞ with overflow + inexact', '12345 with inexact only'], why: 'Clause 5.3.2 forbids changing the requested quantum; oversized coefficient yields qNaN + INV.' },
        { prompt: 'Given x = 1.20 (Q = −2) and y = 0.5 (Q = −1), what is the preferred exponent Q_pref(x + y)?', ans: '−2 (min of −2 and −1)', bugs: ['−1 (max of −2 and −1)', '−3 (sum of −2 and −1)', '0 (integer quantum)'], why: 'Clause 5.2 sets Q_pref(x ± y) = min(Q(x), Q(y)) = −2.' },
      ]);
      return buildChoiceDrill(seed, 'ieee-s8-decimal-cohort', 'ieee-cram-s5', tier, 'DPD & quantize', sc, 'Apply IEEE 754-2019 Clauses 3.5 & 5.2–5.3.2.', rng);
    },
  },
  {
    conceptId: 'ieee-s9-2019-ops',
    stageId: 'ieee-cram-s5',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m9-p1',
    title: '2019 minimum/minimumNumber, sinPi/cosPi, pow/powr & augmentedAddition',
    shortTag: '2019 New Ops',
    lesson: {
      plainEnglish:
        'IEEE 754-2019 added error-free augmentedAddition (roundTiesTowardZero), NaN-propagating minimum vs. minimumNumber (both ordering −0 < +0), exact half-turn sinPi/cosPi, and strict powr vs. legacy pow.',
      formula: String.raw`\mathrm{minimum}(\mathrm{qNaN}, 1) = \mathrm{qNaN},\quad \mathrm{powr}(0,0)=\mathrm{qNaN},\quad \mathrm{cosPi}(n+\tfrac{1}{2})=+0`,
      symbolGlossary: [
        { symbol: 'augmentedAddition', meaning: 'returns (head, tail) using roundTiesTowardZero with head + tail = x + y' },
        { symbol: 'getPayload(non-NaN)', meaning: 'returns −1.0 without raising Invalid' },
      ],
      workedExample: 'pow(1, qNaN) = 1 (legacy C rule), whereas powr(1, qNaN) = qNaN (strict analytic rule).',
      examTrap: 'Clause 9.6 strictly orders −0.0 < +0.0 across ALL minimum/maximum variants.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 61 + tier * 19);
      const sc = rng.pick<ChoiceScenario>([
        { prompt: 'Under IEEE 754-2019 Clause 9.6, compare (minimum(qNaN, 5.0), minimumNumber(qNaN, 5.0)).', ans: '(qNaN, 5.0)', bugs: ['(5.0, qNaN)', '(5.0, 5.0)', '(qNaN, qNaN)'], why: 'minimum propagates qNaN, while minimumNumber returns the numeric operand 5.0.' },
        { prompt: 'Under IEEE 754-2019 Clause 9.6, what does minimum(+0.0, −0.0) return?', ans: '−0.0 (strictly orders −0 < +0)', bugs: ['+0.0 (preserves first operand)', 'qNaN + Invalid', 'Implementation-defined zero'], why: '2019 Clause 9.6 removed 2008 ambiguity by ordering −0.0 < +0.0.' },
        { prompt: 'Compare (pow(1, qNaN), powr(1, qNaN)) under Clause 9.2.1.', ans: '(1, qNaN)', bugs: ['(1, 1)', '(qNaN, qNaN)', '(qNaN, 1)'], why: 'pow(1, qNaN) = 1 (legacy C rule); powr(1, qNaN) = exp(qNaN · 0) = qNaN.' },
        { prompt: 'Which rounding direction attribute does Clause 9.5 mandate for head in augmentedAddition(x, y)?', ans: 'roundTiesTowardZero', bugs: ['roundTiesToEven', 'roundTowardZero', 'roundTiesToAway'], why: 'augmentedAddition specifically uses the 2019 roundTiesTowardZero attribute.' },
        { prompt: 'Under Clause 9.2.1, what exact value does cosPi(3.5) + sinPi(2.0) return?', ans: '+0 (exact zero, zero π-reduction error)', bugs: ['1.0', '−1.0', 'qNaN'], why: 'cosPi(n + 1/2) = +0 and sinPi(n) = ±0 with zero π approximation error.' },
      ]);
      return buildChoiceDrill(seed, 'ieee-s9-2019-ops', 'ieee-cram-s5', tier, '2019 New Ops', sc, 'Apply IEEE Std 754-2019 Clause 9.', rng);
    },
  },
  {
    conceptId: 'ieee-s10-repro',
    stageId: 'ieee-cram-s5',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m10-p2',
    title: 'Reproducible Formats/Flags (Clause 11) & Clause 10.4 Optimizations',
    shortTag: 'Reproducibility',
    lesson: {
      plainEnglish:
        'Clause 11 reproducibility requires Arithmetic ∩ Interchange formats, literal evaluation (no value-changing rewrites), no sNaN or fma(0, ∞, qNaN), and relies only on {INV, DZ, OFL} flags.',
      formula: String.raw`\text{Repro Flags} = \{\mathrm{INV}, \mathrm{DZ}, \mathrm{OFL}\},\quad (+0) + (-0) = +0 \neq -0`,
      symbolGlossary: [
        { symbol: 'Non-repro flags', meaning: 'underflow (tininess before vs after rounding) and inexact' },
        { symbol: 'Clause 10.4', meaning: 'forbids reassociation, implicit FMA contraction, and 0 + x → x' },
      ],
      workedExample: 'x87 80-bit extended is NOT an interchange format, so it fails Clause 11 reproducibility.',
      examTrap: 'Only 3 of the 5 status flags ({INV, DZ, OFL}) are reproducible across conformant CPUs.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 71 + tier * 23);
      if (tier === 3) {
        const q = rng.pick([
          { prompt: 'Out of the 5 IEEE 754 sticky flags, how many are guaranteed reproducible under Clause 11?', ans: 3, why: 'Only {INV, DZ, OFL} (3 flags); UFL and INX are not reproducible.' },
          { prompt: 'How many of the 5 IEEE 754 sticky flags are EXCLUDED from Clause 11 reproducibility guarantees?', ans: 2, why: 'Underflow (before/after rounding tininess) and inexact (2 flags) are excluded.' },
          { prompt: 'In Clause 11, how many binary interchange formats among {binary32, binary64, binary128, x87-ext80} are reproducible?', ans: 3, why: 'binary32, binary64, and binary128 are interchange formats; x87-ext80 is not.' },
        ]);
        return { seed, conceptId: 'ieee-s10-repro', stageId: 'ieee-cram-s5', tier, inputMode: 'numeric', tag: 'Reproducibility', prompt: q.prompt, expectedNumeric: q.ans, tolerance: 0.01, numericPlaceholder: 'e.g. 3', canonicalAnswer: `${q.ans}`, stepByStepSolution: ['Check IEEE 754-2019 Clause 11 requirements.', q.why], why: q.why };
      }
      const sc = rng.pick<ChoiceScenario>([
        { prompt: 'Under default roundTiesToEven, for which operand x does folding `0.0 + x → x` fail Clause 10.4?', ans: 'x = −0.0 ((+0.0) + (−0.0) = +0.0)', bugs: ['x = +0.0', 'x = −1.0', 'x = −∞'], why: 'Exact zero cancellation yields +0.0 under RNE, flipping the sign bit of −0.0.' },
        { prompt: 'Why is underflow excluded from Clause 11 reproducible status flags?', ans: 'Clause 7.5 allows tininess detection either BEFORE or AFTER rounding', bugs: ['Subnormals are optional in IEEE 754-2019', 'Overflow and underflow share one bit', 'Underflow clears automatically'], why: 'Before- vs. after-rounding tininess legitimately disagrees at the normal threshold.' },
        { prompt: 'Which set of status flags is guaranteed reproducible across Clause 11 conformant platforms?', ans: '{invalid, divideByZero, overflow}', bugs: ['{invalid, divideByZero, overflow, underflow, inexact}', '{underflow, inexact}', '{invalid, overflow, underflow}'], why: 'Clause 11 guarantees {INV, DZ, OFL} only.' },
        { prompt: 'Why does Clause 11 forbid executing fma(0.0, +∞, qNaN) in a reproducible program?', ans: 'Raising Invalid Operation (INV) is implementation-defined for fma(0, ∞, qNaN)', bugs: ['One CPU returns +0 and another returns +∞', 'fma is never reproducible on finite values', 'It overflows the exponent field'], why: 'Both return qNaN, yet whether INV is raised differs across valid hardware.' },
      ]);
      return buildChoiceDrill(seed, 'ieee-s10-repro', 'ieee-cram-s5', tier, 'Clause 10 & 11', sc, 'Apply IEEE Std 754-2019 Clauses 10.4 & 11.', rng);
    },
  },
];
