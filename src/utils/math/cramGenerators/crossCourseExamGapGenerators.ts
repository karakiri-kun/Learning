import { buildShuffledChoices, createSeededRng, roundTo, type ProceduralConceptFamily } from './types.ts';

function comb(n: number, k: number): number {
  let res = 1;
  for (let i = 1; i <= k; i++) res = (res * (n - i + 1)) / i;
  return Math.round(res);
}

/**
 * 7 high-yield exam families filling the top cross-course Cram gaps:
 * - IEEE 754 S3: Machine Epsilon exponent 1 - p (ieee-m3-p2)
 * - Probability S1: Multinomial / C(n,k) counting (prob-m2-p1)
 * - Probability S4: 2x2 Quadratic Form Var(a1 X1 + a2 X2) = a^T C a (prob-m8-p1)
 * - Linear Algebra S3: 1D Least-Squares Min Residual ||A x_hat - b||^2 (la-m7-p2)
 * - Linear Algebra S4: Least-Norm Right Inverse ||x_hat||^2 = d^2 / ||c||^2 (la-m10-p1)
 * - Signals S1: Discrete-Time Complex Exponential Fundamental Period N (sns-m1-p3)
 * - Signals S4: RC Low-Pass Filter -3 dB Cutoff Frequency w_c = 1/(RC) (sns-m9-p3)
 */
export const CROSS_COURSE_EXAM_GAP_GENERATORS: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'ieee-s3-eps-mach',
    stageId: 'ieee-cram-s3',
    courseId: 'ieee754',
    relatedItemId: 'ieee-m3-p2',
    title: 'Machine Epsilon ε_mach = 2^(1 − p)',
    shortTag: 'Machine Epsilon',
    lesson: {
      plainEnglish: 'Machine epsilon ε_mach is the gap between 1.0 and the very next representable float: 2^(1 − p) = 2^(−t).',
      formula: '\\varepsilon_mach = 2^{1 - p} = 2^{-t}',
      symbolGlossary: [
        { symbol: 'p', meaning: 'Total significand precision bits (t + 1, e.g. 24 for binary32)' },
        { symbol: 't', meaning: 'Stored trailing fraction bits (e.g. 10, 23, 52)' },
      ],
      workedExample: 'binary32 has p = 24 (t = 23) → ε_mach = 2^(−23), so the exponent is −23.',
      examTrap: 'Unit roundoff u = 2^(−p) is HALF of machine epsilon ε_mach = 2^(1 − p)!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 131 + tier * 7);
      const formats = [
        { name: 'binary16', p: 11, t: 10 },
        { name: 'binary32', p: 24, t: 23 },
        { name: 'binary64', p: 53, t: 52 },
        { name: 'binary128', p: 113, t: 112 },
      ];
      const fmt = rng.pick(formats);
      const expected = -fmt.t;
      const prompt = `For IEEE 754 ${fmt.name} (total precision p = ${fmt.p}, stored fraction t = ${fmt.t}), machine epsilon is ε_mach = 2^k. What is the integer exponent k?`;
      const steps = [
        `ε_mach = 2^(1 − p) = 2^(1 − ${fmt.p}) = 2^(${expected}).`,
        `Thus k = ${expected}.`,
      ];
      if (tier === 3) {
        return {
          seed, conceptId: 'ieee-s3-eps-mach', stageId: 'ieee-cram-s3', tier, inputMode: 'numeric',
          tag: 'Machine Epsilon', prompt, expectedNumeric: expected, tolerance: 0.01,
          numericPlaceholder: 'e.g. -23', canonicalAnswer: `${expected}`,
          stepByStepSolution: steps, why: `ε_mach = 2^(1 − p) = 2^(${expected}).`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${expected}`, isCorrect: true },
        { label: `${-fmt.p}`, isCorrect: false, diagnosticBug: `−p = −${fmt.p} is unit roundoff u = ε_mach / 2, not ε_mach.` },
        { label: `${expected + 1}`, isCorrect: false, diagnosticBug: 'Off by 1 bit: ε_mach = 2^(−t) = 2^(1 − p).' },
        { label: `${-fmt.p - 1}`, isCorrect: false, diagnosticBug: 'Check p = t + 1 so 1 − p = −t.' },
      ]);
      return {
        seed, conceptId: 'ieee-s3-eps-mach', stageId: 'ieee-cram-s3', tier, inputMode: 'choice',
        tag: 'Machine Epsilon', prompt, choices, correctChoiceId, canonicalAnswer: `${expected}`,
        stepByStepSolution: steps, why: `ε_mach = 2^(1 − p) = 2^(${expected}).`,
      };
    },
  },
  {
    conceptId: 'prob-s1-multinomial',
    stageId: 'cram-s1',
    courseId: 'probability',
    relatedItemId: 'prob-m2-p1',
    title: 'Multinomial Partitioning & C(n, k)',
    shortTag: 'Multinomial',
    lesson: {
      plainEnglish: 'Count ways to split n distinct items into labeled groups of sizes n₁, n₂, n₃ using n! / (n₁! n₂! n₃!).',
      formula: 'N = n! / (n_1! \\, n_2! \\, n_3!)',
      symbolGlossary: [
        { symbol: 'n!', meaning: 'Total permutations of n distinct items' },
        { symbol: 'n_k!', meaning: 'Divides out internal orderings inside group k' },
      ],
      workedExample: 'Split 6 items into (3, 2, 1): 6!/(3!2!1!) = 720 / 12 = 60.',
      examTrap: 'Divide by every group factorial n_k!, not just the largest group.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 137 + tier * 5);
      const splits: readonly (readonly [number, number, number])[] = [
        [3, 2, 1],
        [4, 2, 1],
        [3, 3, 1],
        [4, 2, 2],
        [3, 2, 2],
      ];
      const [a, b, c] = rng.pick(splits);
      const n = a + b + c;
      const expected = comb(n, a) * comb(n - a, b);
      const onlyC = comb(n, a);
      const dbl = expected * 2;
      const half = Math.max(1, Math.round(expected / 2));
      const prompt = `How many distinct ways can ${n} labeled jobs be partitioned into 3 servers receiving ${a}, ${b}, and ${c} jobs respectively?`;
      const steps = [
        `Apply multinomial coefficient ${n}! / (${a}! ${b}! ${c}!) = C(${n},${a}) × C(${n - a},${b}).`,
        `= ${comb(n, a)} × ${comb(n - a, b)} = ${expected}.`,
      ];
      if (tier === 3) {
        return {
          seed, conceptId: 'prob-s1-multinomial', stageId: 'cram-s1', tier, inputMode: 'numeric',
          tag: 'Multinomial', prompt, expectedNumeric: expected, tolerance: 0.01,
          numericPlaceholder: 'e.g. 60', canonicalAnswer: `${expected}`,
          stepByStepSolution: steps, why: `Multinomial count is ${n}! / (${a}! ${b}! ${c}!) = ${expected}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${expected}`, isCorrect: true },
        { label: `${onlyC}`, isCorrect: false, diagnosticBug: `Only chose the first group C(${n},${a}) without partitioning the remaining ${n - a} items.` },
        { label: `${dbl}`, isCorrect: false, diagnosticBug: 'Forgot to divide by one of the 2! internal group orderings.' },
        { label: `${half}`, isCorrect: false, diagnosticBug: 'Over-divided by an extra factor of 2.' },
      ]);
      return {
        seed, conceptId: 'prob-s1-multinomial', stageId: 'cram-s1', tier, inputMode: 'choice',
        tag: 'Multinomial', prompt, choices, correctChoiceId, canonicalAnswer: `${expected}`,
        stepByStepSolution: steps, why: `C(${n},${a}) × C(${n - a},${b}) = ${expected}.`,
      };
    },
  },
  {
    conceptId: 'prob-s4-quad-form',
    stageId: 'cram-s4',
    courseId: 'probability',
    relatedItemId: 'prob-m8-p1',
    title: 'Covariance Quadratic Form Var(aᵀX) = aᵀ C a',
    shortTag: 'Quadratic Form',
    lesson: {
      plainEnglish: 'For random vector X with covariance matrix C, the variance of a linear combination aᵀX is a₁²C₁₁ + 2a₁a₂C₁₂ + a₂²C₂₂.',
      formula: '\\operatorname{Var}(a^\\top X) = a^\\top C_X a = a_1^2 C_{11} + 2 a_1 a_2 C_{12} + a_2^2 C_{22}',
      symbolGlossary: [
        { symbol: 'C_X', meaning: 'Symmetric positive semidefinite covariance matrix' },
        { symbol: '2a₁a₂C₁₂', meaning: 'Cross-covariance term from both off-diagonal entries' },
      ],
      workedExample: 'a = (2, −1), C = [[4, 1], [1, 9]] → 4(4) + 2(2)(−1)(1) + 1(9) = 16 − 4 + 9 = 21.',
      examTrap: 'Include the factor of 2 on the off-diagonal covariance C₁₂ (and square a₁, a₂)!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 139 + tier * 11);
      const a1 = rng.pick([1, 2, 3]);
      const a2 = rng.pick([-2, -1, 1, 2]);
      const c11 = rng.pick([4, 9]);
      const c22 = rng.pick([4, 9]);
      const c12 = rng.pick([1, 2]);
      const expected = a1 * a1 * c11 + 2 * a1 * a2 * c12 + a2 * a2 * c22;
      const noCross = a1 * a1 * c11 + a2 * a2 * c22;
      const singleCross = a1 * a1 * c11 + a1 * a2 * c12 + a2 * a2 * c22;
      const flippedCross = a1 * a1 * c11 - 2 * a1 * a2 * c12 + a2 * a2 * c22;
      const prompt = `Random vector X has covariance matrix C = [[${c11}, ${c12}], [${c12}, ${c22}]]. Compute Var(${a1}X₁ ${a2 >= 0 ? `+ ${a2}` : `− ${Math.abs(a2)}`}X₂) = aᵀ C a.`;
      const steps = [
        `a₁²C₁₁ + a₂²C₂₂ = (${a1})²(${c11}) + (${a2})²(${c22}) = ${noCross}.`,
        `Cross term = 2(${a1})(${a2})(${c12}) = ${2 * a1 * a2 * c12}.`,
        `Total variance = ${noCross} + (${2 * a1 * a2 * c12}) = ${expected}.`,
      ];
      if (tier === 3) {
        return {
          seed, conceptId: 'prob-s4-quad-form', stageId: 'cram-s4', tier, inputMode: 'numeric',
          tag: 'Quadratic Form', prompt, expectedNumeric: expected, tolerance: 0.01,
          numericPlaceholder: 'e.g. 21', canonicalAnswer: `${expected}`,
          stepByStepSolution: steps, why: `aᵀ C a = ${expected}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${expected}`, isCorrect: true },
        { label: `${noCross}`, isCorrect: false, diagnosticBug: 'Dropped the off-diagonal covariance term 2a₁a₂C₁₂.' },
        { label: `${singleCross}`, isCorrect: false, diagnosticBug: 'Included C₁₂ only once instead of 2a₁a₂C₁₂.' },
        { label: `${flippedCross}`, isCorrect: false, diagnosticBug: 'Flipped the sign on the cross-covariance term.' },
      ]);
      return {
        seed, conceptId: 'prob-s4-quad-form', stageId: 'cram-s4', tier, inputMode: 'choice',
        tag: 'Quadratic Form', prompt, choices, correctChoiceId, canonicalAnswer: `${expected}`,
        stepByStepSolution: steps, why: `aᵀ C a = ${expected}.`,
      };
    },
  },
  {
    conceptId: 'la-s3-normal-eq-resid',
    stageId: 'la-cram-s3',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m7-p2',
    title: 'Least-Squares Minimum Residual ‖Ax̂ − b‖²',
    shortTag: 'LS Residual',
    lesson: {
      plainEnglish: 'For 1-column A = [1, 1, 1]ᵀ, the least-squares solution is the sample mean x̂ = mean(b), and minimum squared residual is Σ (b_i − x̂)².',
      formula: 'x̂ = (a^\\top b)/(a^\\top a),   \\|a x̂ - b\\|^2 = \\sum (x̂ - b_i)^2',
      symbolGlossary: [
        { symbol: 'x̂', meaning: 'Optimal least-squares scalar minimizing ‖a·x − b‖²' },
        { symbol: 'r = ax̂ − b', meaning: 'Residual vector strictly orthogonal to a (aᵀr = 0)' },
      ],
      workedExample: 'a = (1, 1, 1), b = (2, 4, 6) → x̂ = 4, r = (−2, 0, 2) → ‖r‖² = 8.',
      examTrap: 'Sum the SQUARES of the residuals (not absolute values, and remember r sums to 0).',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 149 + tier * 13);
      const mean = rng.pick([3, 4, 5, 6]);
      const d = rng.pick([1, 2, 3]);
      const b1 = mean - d;
      const b2 = mean;
      const b3 = mean + d;
      const expected = 2 * d * d;
      const sumAbs = 2 * d;
      const wrongSq = expected + d * d;
      const normB = b1 * b1 + b2 * b2 + b3 * b3;
      const prompt = `Let a = (1, 1, 1)ᵀ and b = (${b1}, ${b2}, ${b3})ᵀ. Compute the minimum squared residual ‖a·x̂ − b‖² at the least-squares optimum x̂.`;
      const steps = [
        `x̂ = (aᵀb)/(aᵀa) = (${b1} + ${b2} + ${b3}) / 3 = ${mean}.`,
        `Residual r = (${mean - b1}, ${mean - b2}, ${mean - b3}) = (${d}, 0, −${d}).`,
        `‖r‖² = ${d}² + 0² + (−${d})² = ${expected}.`,
      ];
      if (tier === 3) {
        return {
          seed, conceptId: 'la-s3-normal-eq-resid', stageId: 'la-cram-s3', tier, inputMode: 'numeric',
          tag: 'LS Residual', prompt, expectedNumeric: expected, tolerance: 0.01,
          numericPlaceholder: 'e.g. 8', canonicalAnswer: `${expected}`,
          stepByStepSolution: steps, why: `Minimum squared residual is ${d}² + (−${d})² = ${expected}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${expected}`, isCorrect: true },
        { label: `${sumAbs === expected ? expected + 4 : sumAbs}`, isCorrect: false, diagnosticBug: 'Summed |r_i| instead of squared residuals r_i².' },
        { label: `${wrongSq}`, isCorrect: false, diagnosticBug: 'Added an extra d² term; the middle residual is 0.' },
        { label: `${normB}`, isCorrect: false, diagnosticBug: 'Computed ‖b‖² instead of ‖a·x̂ − b‖².' },
      ]);
      return {
        seed, conceptId: 'la-s3-normal-eq-resid', stageId: 'la-cram-s3', tier, inputMode: 'choice',
        tag: 'LS Residual', prompt, choices, correctChoiceId, canonicalAnswer: `${expected}`,
        stepByStepSolution: steps, why: `‖r‖² = ${expected}.`,
      };
    },
  },
  {
    conceptId: 'la-s4-least-norm',
    stageId: 'la-cram-s4',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m10-p1',
    title: 'Least-Norm Solution ‖x̂‖² = d² / ‖c‖²',
    shortTag: 'Least-Norm',
    lesson: {
      plainEnglish: 'For a single underdetermined constraint cᵀx = d, the minimum-norm solution is x̂ = (d / ‖c‖²)·c, with ‖x̂‖² = d² / ‖c‖².',
      formula: 'x̂ = C^\\top (C C^\\top)^{-1} d   \\Rightarrow   \\|x̂\\|^2 = d^2 / \\|c\\|^2',
      symbolGlossary: [
        { symbol: 'Cᵀ(CCᵀ)⁻¹', meaning: 'Right pseudo-inverse for wide matrices' },
        { symbol: '‖c‖²', meaning: 'Squared Euclidean norm c₁² + c₂² + …' },
      ],
      workedExample: 'c = (3, 4), d = 10 → ‖c‖² = 25 → ‖x̂‖² = 100 / 25 = 4.',
      examTrap: 'Divide d² by ‖c‖² (not ‖c‖), because x̂ = (d/‖c‖²)c has norm |d|/‖c‖.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 151 + tier * 7);
      const triples: readonly { c1: number; c2: number; normSq: number; d: number }[] = [
        { c1: 3, c2: 4, normSq: 25, d: 10 },
        { c1: 3, c2: 4, normSq: 25, d: 15 },
        { c1: 1, c2: 2, normSq: 5, d: 5 },
        { c1: 2, c2: 2, normSq: 8, d: 4 },
        { c1: 1, c2: 3, normSq: 10, d: 10 },
      ];
      const sc = rng.pick(triples);
      const expected = roundTo((sc.d * sc.d) / sc.normSq, 2);
      const normOnly = roundTo(Math.sqrt(expected), 2);
      const noSqD = roundTo(sc.d / sc.normSq, 2);
      const dbl = roundTo(expected * 2, 2);
      const prompt = `Minimize ‖x‖² subject to the single linear constraint ${sc.c1}x₁ + ${sc.c2}x₂ = ${sc.d}. Compute the optimal squared norm ‖x̂‖².`;
      const steps = [
        `‖c‖² = ${sc.c1}² + ${sc.c2}² = ${sc.normSq}.`,
        `‖x̂‖² = d² / ‖c‖² = ${sc.d}² / ${sc.normSq} = ${expected}.`,
      ];
      if (tier === 3) {
        return {
          seed, conceptId: 'la-s4-least-norm', stageId: 'la-cram-s4', tier, inputMode: 'numeric',
          tag: 'Least-Norm', prompt, expectedNumeric: expected, tolerance: 0.02,
          numericPlaceholder: 'e.g. 4', canonicalAnswer: `${expected}`,
          stepByStepSolution: steps, why: `‖x̂‖² = d² / ‖c‖² = ${expected}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${expected}`, isCorrect: true },
        { label: `${normOnly === expected ? expected + 2 : normOnly}`, isCorrect: false, diagnosticBug: 'Computed ‖x̂‖ instead of squared norm ‖x̂‖².' },
        { label: `${noSqD === expected ? expected + 1 : noSqD}`, isCorrect: false, diagnosticBug: 'Computed d / ‖c‖² instead of d² / ‖c‖².' },
        { label: `${dbl}`, isCorrect: false, diagnosticBug: 'Off by a factor of 2 in ‖x̂‖².' },
      ]);
      return {
        seed, conceptId: 'la-s4-least-norm', stageId: 'la-cram-s4', tier, inputMode: 'choice',
        tag: 'Least-Norm', prompt, choices, correctChoiceId, canonicalAnswer: `${expected}`,
        stepByStepSolution: steps, why: `‖x̂‖² = ${expected}.`,
      };
    },
  },
  {
    conceptId: 'sns-s1-dt-period',
    stageId: 'sns-cram-s1',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m1-p3',
    title: 'DT Complex Exponential Fundamental Period N',
    shortTag: 'DT Period N',
    lesson: {
      plainEnglish: 'A discrete-time sinusoid e^(jΩn) is periodic iff Ω/(2π) = m/N is rational; reduce m/N to lowest terms to read off the fundamental period N.',
      formula: '\\Omega / (2\\pi) = m / N   (\\gcd(m, N) = 1)',
      symbolGlossary: [
        { symbol: 'Ω', meaning: 'Discrete-time angular frequency (rad/sample)' },
        { symbol: 'N', meaning: 'Smallest positive integer period in samples' },
      ],
      workedExample: 'Ω = 3π/4 → Ω/(2π) = 3/8 (reduced) → N = 8 samples.',
      examTrap: 'Always reduce m/N to lowest terms AND divide Ω by 2π (not π)!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 157 + tier * 5);
      const cases = [
        { num: 3, den: 4, N: 8 },
        { num: 5, den: 6, N: 12 },
        { num: 2, den: 5, N: 5 },
        { num: 3, den: 5, N: 10 },
        { num: 4, den: 7, N: 7 },
      ];
      const sc = rng.pick(cases);
      const expected = sc.N;
      const halfN = Math.max(2, Math.round(sc.N / 2));
      const dblN = sc.N * 2;
      const rawDen = sc.den === expected ? sc.den + 3 : sc.den;
      const prompt = `Find the fundamental period N (in samples) of the discrete-time signal x[n] = cos((${sc.num}π/${sc.den}) n).`;
      const steps = [
        `Compute Ω / (2π) = (${sc.num}π/${sc.den}) / (2π) = ${sc.num} / ${2 * sc.den}.`,
        `Reduce to lowest terms: denominator is N = ${expected} samples.`,
      ];
      if (tier === 3) {
        return {
          seed, conceptId: 'sns-s1-dt-period', stageId: 'sns-cram-s1', tier, inputMode: 'numeric',
          tag: 'DT Period', prompt, expectedNumeric: expected, tolerance: 0.01,
          numericPlaceholder: 'e.g. 8', numericUnit: 'samples', canonicalAnswer: `${expected}`,
          stepByStepSolution: steps, why: `Reduced denominator of Ω/(2π) is N = ${expected}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${expected}`, isCorrect: true },
        { label: `${rawDen}`, isCorrect: false, diagnosticBug: 'Divided Ω by π instead of 2π.' },
        { label: `${dblN}`, isCorrect: false, diagnosticBug: 'Forgot to reduce m/N to lowest terms.' },
        { label: `${halfN === rawDen ? expected + 2 : halfN}`, isCorrect: false, diagnosticBug: 'Check the reduced denominator of Ω / (2π).' },
      ]);
      return {
        seed, conceptId: 'sns-s1-dt-period', stageId: 'sns-cram-s1', tier, inputMode: 'choice',
        tag: 'DT Period', prompt, choices, correctChoiceId, canonicalAnswer: `${expected}`,
        stepByStepSolution: steps, why: `Fundamental period N = ${expected}.`,
      };
    },
  },
  {
    conceptId: 'sns-s4-rc-cutoff',
    stageId: 'sns-cram-s4',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m9-p3',
    title: '1st-Order RC Low-Pass −3 dB Cutoff ω_c = 1/(RC)',
    shortTag: 'RC Cutoff ω_c',
    lesson: {
      plainEnglish: 'A 1st-order RC low-pass filter has cutoff frequency ω_c = 1/(RC) rad/s where |H(jω_c)| = 1/√2 (−3 dB) and phase = −45°.',
      formula: '\\omega_c = 1 / (R C),   |H(j\\omega_c)| = 1/\\sqrt{2} \\approx 0.707',
      symbolGlossary: [
        { symbol: 'R, C', meaning: 'Resistance (Ω) and capacitance (F)' },
        { symbol: 'ω_c', meaning: 'Corner / −3 dB cutoff frequency in rad/s' },
      ],
      workedExample: 'R = 1 kΩ, C = 2 µF → RC = 0.002 s → ω_c = 500 rad/s.',
      examTrap: 'Watch units: kΩ × µF = 10³ × 10⁻⁶ = 10⁻³ s (ms), so 1/(RC) is in rad/s!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 163 + tier * 11);
      const rKohm = rng.pick([1, 2, 4, 5, 10]);
      const cUf = rng.pick([1, 2, 5, 10]);
      const expected = roundTo(1000 / (rKohm * cUf), 2);
      const fHz = roundTo(expected / (2 * Math.PI), 2);
      const half = roundTo(expected / 2, 2);
      const dbl = roundTo(expected * 2, 2);
      const prompt = `A 1st-order RC low-pass filter uses R = ${rKohm} kΩ and C = ${cUf} µF. Compute its −3 dB angular cutoff frequency ω_c = 1/(RC) in rad/s.`;
      const steps = [
        `RC = (${rKohm} × 10³ Ω) × (${cUf} × 10⁻⁶ F) = ${rKohm * cUf} × 10⁻³ s.`,
        `ω_c = 1 / (RC) = 1000 / ${rKohm * cUf} = ${expected} rad/s.`,
      ];
      if (tier === 3) {
        return {
          seed, conceptId: 'sns-s4-rc-cutoff', stageId: 'sns-cram-s4', tier, inputMode: 'numeric',
          tag: 'RC Cutoff', prompt, expectedNumeric: expected, tolerance: 0.5,
          numericPlaceholder: 'e.g. 500', numericUnit: 'rad/s', canonicalAnswer: `${expected} rad/s`,
          stepByStepSolution: steps, why: `ω_c = 1/(RC) = ${expected} rad/s.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${expected} rad/s`, isCorrect: true },
        { label: `${fHz} rad/s`, isCorrect: false, diagnosticBug: 'Divided by 2π (giving f_c in Hz) when the question asked for ω_c in rad/s.' },
        { label: `${half} rad/s`, isCorrect: false, diagnosticBug: 'Off by a factor of 2 in 1/(RC).' },
        { label: `${dbl} rad/s`, isCorrect: false, diagnosticBug: 'Doubled the cutoff frequency; check RC product.' },
      ]);
      return {
        seed, conceptId: 'sns-s4-rc-cutoff', stageId: 'sns-cram-s4', tier, inputMode: 'choice',
        tag: 'RC Cutoff', prompt, choices, correctChoiceId, canonicalAnswer: `${expected} rad/s`,
        stepByStepSolution: steps, why: `ω_c = 1/(RC) = ${expected} rad/s.`,
      };
    },
  },
];
