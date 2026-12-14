import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

/**
 * Additional Signals & Systems procedural concept families covering sns-m3, sns-m4,
 * sns-m8 (previously uncovered) plus thin-module expansions on sns-m1 and sns-m6.
 */
export const SIGNALS_GENERATORS_D: readonly ProceduralConceptFamily[] = [
  // 1. sns-m3: Discrete-Time Difference Equation & Impulse Response
  {
    conceptId: 'sns-s1-dt-difference',
    stageId: 'sns-cram-s1',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m3-p1',
    title: 'DT Difference Equation Impulse Response h[n]',
    shortTag: 'DT Difference Eq',
    lesson: {
      plainEnglish:
        'For a causal first-order difference equation y[n] = a·y[n−1] + b·x[n] starting at rest (y[−1] = 0), feeding an impulse x[n] = δ[n] kicks y[0] = b, and every subsequent step simply multiplies by a: h[n] = b·aⁿ u[n].',
      formula: 'y[n] = a·y[n−1] + b·x[n]   ⇒   h[n] = b · aⁿ · u[n]',
      symbolGlossary: [
        { symbol: 'a', meaning: 'Feedback multiplier on the delayed output y[n−1].' },
        { symbol: 'b', meaning: 'Input gain at n = 0 where δ[0] = 1.' },
      ],
      workedExample:
        'If y[n] = 0.5 y[n−1] + 4 x[n] (at rest), then h[0] = 4, h[1] = 2, h[2] = 1, h[3] = 0.5.',
      examTrap: 'Using a^{n−1} instead of aⁿ, or forgetting that δ[n] = 0 for all n ≥ 1.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const a = rng.pick([0.5, -0.5, 0.25, 2]);
      const b = rng.pick([2, 4, 8]);
      const k = rng.pick([2, 3]);
      const ans = roundTo(b * Math.pow(a, k), 4);
      const prompt = `A causal DT system initially at rest satisfies y[n] = ${a}·y[n−1] + ${b}·x[n]. Compute its impulse response value h[${k}].`;
      const steps = [
        `At n = 0: h[0] = ${a}(0) + ${b}(1) = ${b}.`,
        `For n ≥ 1, δ[n] = 0 so h[n] = ${a}·h[n−1] ⇒ h[n] = ${b}·(${a})ⁿ.`,
        `At n = ${k}: h[${k}] = ${b}·(${a})^${k} = ${ans}.`,
      ];
      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · DT Impulse Response',
          prompt: `${prompt} Enter h[${k}].`,
          expectedNumeric: ans,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 1',
          canonicalAnswer: `h[${k}] = ${ans}`,
          stepByStepSolution: steps,
          why: `h[${k}] = ${b}·(${a})^${k} = ${ans}.`,
        };
      }
      const offByOne = roundTo(b * Math.pow(a, k - 1), 4);
      const addedStep = roundTo(ans + b, 4);
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `h[${k}] = ${ans}`, isCorrect: true },
        {
          label: `h[${k}] = ${offByOne}`,
          isCorrect: false,
          diagnosticBug: `Off-by-one exponent! h[0] = ${b}, so h[${k}] multiplies by (${a}) exactly ${k} times.`,
        },
        {
          label: `h[${k}] = ${addedStep}`,
          isCorrect: false,
          diagnosticBug: 'Impulse δ[n] is ONLY 1 at n = 0 and 0 for all n ≥ 1 (do not keep adding b).',
        },
      ]);
      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · DT Difference Eq' : 'Applied Trap · DT Difference Eq',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `h[${k}] = ${ans}`,
        stepByStepSolution: steps,
        why: `h[n] = ${b}·(${a})ⁿ u[n] ⇒ h[${k}] = ${ans}.`,
      };
    },
  },

  // 2. sns-m4: Feedback Poles & BIBO Stability
  {
    conceptId: 'sns-s2-feedback-pole',
    stageId: 'sns-cram-s2',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m4-p1',
    title: 'Feedback Closed-Loop Pole & Stability Boundary',
    shortTag: 'Feedback Pole',
    lesson: {
      plainEnglish:
        'In a negative-feedback discrete loop y[n] = a·y[n−1] + K·(x[n] − y[n−1]), collect all y[n−1] terms together: y[n] = (a − K)·y[n−1] + K·x[n]. The closed-loop pole is p = a − K, and the system is BIBO stable iff |p| < 1.',
      formula: 'p_cl = a − K   (BIBO stable ⇔ |p_cl| < 1)',
      symbolGlossary: [
        { symbol: 'a', meaning: 'Open-loop pole before feedback is applied.' },
        { symbol: 'K', meaning: 'Feedback gain shifting the pole to a − K.' },
      ],
      workedExample:
        'Open-loop pole a = 1.4 is unstable (|1.4| > 1). With negative feedback K = 0.8, closed-loop pole is p = 1.4 − 0.8 = 0.6, which is stable (|0.6| < 1).',
      examTrap: 'Forgetting the minus sign in negative feedback (computing a + K) or confusing CT stability (Re(p) < 0) with DT stability (|p| < 1).',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const a = rng.pick([1.2, 1.4, 1.5, 0.9]);
      const k = rng.pick([0.6, 0.8, 1.0, 2.2]);
      const p = roundTo(a - k, 2);
      const isStable = Math.abs(p) < 1;
      const prompt = `A causal DT negative-feedback system obeys y[n] = ${a}·y[n−1] + ${k}·(x[n] − y[n−1]). Find the closed-loop pole p_cl.`;
      const steps = [
        `Combine the y[n−1] terms: y[n] = (${a} − ${k})·y[n−1] + ${k}·x[n].`,
        `Closed-loop pole: p_cl = ${a} − ${k} = ${p}.`,
        `Since |${p}| = ${Math.abs(p)} ${isStable ? '< 1' : '≥ 1'}, the closed-loop system is ${isStable ? 'BIBO stable' : 'unstable'}.`,
      ];
      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Feedback Pole',
          prompt: `${prompt} Enter p_cl.`,
          expectedNumeric: p,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 0.6',
          canonicalAnswer: `p_cl = ${p} (${isStable ? 'stable' : 'unstable'})`,
          stepByStepSolution: steps,
          why: `Collecting y[n−1] gives p_cl = ${a} − ${k} = ${p}.`,
        };
      }
      const plusWrong = roundTo(a + k, 2);
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `p_cl = ${p} (${isStable ? 'BIBO stable' : 'unstable'})`, isCorrect: true },
        {
          label: `p_cl = ${p} (${isStable ? 'unstable' : 'BIBO stable'})`,
          isCorrect: false,
          diagnosticBug: `Right pole (${p}), wrong stability verdict! In DT, causal BIBO stability requires |p| < 1.`,
        },
        {
          label: `p_cl = ${plusWrong}`,
          isCorrect: false,
          diagnosticBug: 'Sign error! Negative feedback subtracts K·y[n−1], so p_cl = a − K, not a + K.',
        },
      ]);
      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Feedback Pole' : 'Applied Trap · Feedback Pole',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `p_cl = ${p} (${isStable ? 'BIBO stable' : 'unstable'})`,
        stepByStepSolution: steps,
        why: `p_cl = ${a} − ${k} = ${p}, which is ${isStable ? 'inside' : 'outside/on'} the unit circle.`,
      };
    },
  },

  // 3. sns-m8: Discrete-Time Linear Convolution
  {
    conceptId: 'sns-s3-dt-convolution',
    stageId: 'sns-cram-s3',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m8-p1',
    title: 'Discrete-Time Convolution (Flip & Slide)',
    shortTag: 'DT Convolution',
    lesson: {
      plainEnglish:
        'Linear convolution y[n] = ∑ x[k]·h[n − k] flips h into h[−k], shifts by n, and sums overlapping products. For index n = 1 with causal sequences starting at 0, y[1] = x[0]·h[1] + x[1]·h[0].',
      formula: 'y[n] = ∑_k x[k] · h[n − k]',
      symbolGlossary: [
        { symbol: 'x[k]', meaning: 'Input sequence starting at k = 0.' },
        { symbol: 'h[n−k]', meaning: 'Time-reversed & shifted impulse response.' },
      ],
      workedExample:
        'For x = [2, 3, 1] and h = [1, 4] (starting at n = 0), y[1] = x[0]h[1] + x[1]h[0] = 2(4) + 3(1) = 11.',
      examTrap: 'Forgetting to flip h[k] (computing x[0]h[0] + x[1]h[1] correlation instead of convolution).',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const x0 = rng.int(1, 5);
      let x1 = rng.int(2, 6);
      if (x1 === x0) x1 += 1;
      const x2 = rng.int(1, 4);
      const h0 = rng.int(1, 4);
      let h1 = rng.int(2, 6);
      if (h1 === h0) h1 += 1;
      const y1 = x0 * h1 + x1 * h0;
      const prompt = `Given causal sequences x[n] = [${x0}, ${x1}, ${x2}] and h[n] = [${h0}, ${h1}] (both starting at n = 0), compute the convolution output y[1] = (x * h)[1].`;
      const steps = [
        `Write the convolution sum at n = 1: y[1] = x[0]·h[1] + x[1]·h[0].`,
        `Substitute: (${x0})(${h1}) + (${x1})(${h0}) = ${x0 * h1} + ${x1 * h0} = ${y1}.`,
      ];
      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · DT Convolution',
          prompt: `${prompt} Enter y[1].`,
          expectedNumeric: y1,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 11',
          canonicalAnswer: `y[1] = ${y1}`,
          stepByStepSolution: steps,
          why: `y[1] = x[0]h[1] + x[1]h[0] = ${y1}.`,
        };
      }
      const corrWrong = x0 * h0 + x1 * h1;
      let singleWrong = x1 * h1;
      if (singleWrong === y1 || singleWrong === corrWrong) {
        singleWrong = y1 + x0 + h0;
        if (singleWrong === corrWrong) singleWrong += 1;
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `y[1] = ${y1}`, isCorrect: true },
        {
          label: `y[1] = ${corrWrong}`,
          isCorrect: false,
          diagnosticBug: 'You forgot to FLIP h! Convolution pairs x[0] with h[1] and x[1] with h[0].',
        },
        {
          label: `y[1] = ${singleWrong}`,
          isCorrect: false,
          diagnosticBug: 'Convolution is NOT point-by-point multiplication x[1]·h[1]!',
        },
      ]);
      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · DT Convolution' : 'Applied Trap · DT Convolution',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `y[1] = ${y1}`,
        stepByStepSolution: steps,
        why: `Flip-and-slide gives y[1] = x[0]h[1] + x[1]h[0] = ${y1}.`,
      };
    },
  },

  // 4. Thin Signals Expansion — sns-m1: Even / Odd Decomposition
  {
    conceptId: 'sns-s1-even-odd',
    stageId: 'sns-cram-s1',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m1-p1',
    title: 'Even & Odd Signal Decomposition',
    shortTag: 'Even / Odd Split',
    lesson: {
      plainEnglish:
        'Any signal x(t) splits uniquely into an even part x_e(t) = [x(t) + x(−t)] / 2 (symmetric average) and an odd part x_o(t) = [x(t) − x(−t)] / 2 (anti-symmetric half-difference).',
      formula: 'x_e(t) = (x(t) + x(−t)) / 2,    x_o(t) = (x(t) − x(−t)) / 2',
      symbolGlossary: [
        { symbol: 'x_e(t)', meaning: 'Even component satisfying x_e(−t) = x_e(t).' },
        { symbol: 'x_o(t)', meaning: 'Odd component satisfying x_o(−t) = −x_o(t).' },
      ],
      workedExample:
        'If x(2) = 10 and x(−2) = 4, then x_e(2) = (10 + 4)/2 = 7 and x_o(2) = (10 − 4)/2 = 3 (check: 7 + 3 = 10 ✓).',
      examTrap: 'Forgetting the ÷ 2 factor or reversing the order in x_o(t) to x(−t) − x(t).',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const t0 = rng.int(1, 5);
      const pos = rng.pick([6, 8, 10, 12]);
      const neg = rng.pick([-4, -2, 2, 4]);
      const askOdd = rng.next() > 0.5;
      const ans = askOdd ? (pos - neg) / 2 : (pos + neg) / 2;
      const partName = askOdd ? 'odd part x_o' : 'even part x_e';
      const op = askOdd ? '−' : '+';
      const prompt = `A signal satisfies x(${t0}) = ${pos} and x(−${t0}) = ${neg}. Compute the ${partName}(${t0}).`;
      const steps = [
        `Use ${askOdd ? 'x_o(t) = [x(t) − x(−t)] / 2' : 'x_e(t) = [x(t) + x(−t)] / 2'}.`,
        `Substitute: (${pos} ${op} (${neg})) / 2 = ${ans}.`,
      ];
      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Even/Odd Split',
          prompt: `${prompt} Enter ${askOdd ? `x_o(${t0})` : `x_e(${t0})`}.`,
          expectedNumeric: ans,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 3',
          canonicalAnswer: `${ans}`,
          stepByStepSolution: steps,
          why: `(${pos} ${op} (${neg})) / 2 = ${ans}.`,
        };
      }
      const noDiv2 = askOdd ? pos - neg : pos + neg;
      let otherPart = askOdd ? (pos + neg) / 2 : (pos - neg) / 2;
      if (otherPart === noDiv2 || otherPart === ans) {
        otherPart = ans + 2;
        if (otherPart === noDiv2) otherPart += 2;
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${ans}`, isCorrect: true },
        {
          label: `${noDiv2}`,
          isCorrect: false,
          diagnosticBug: 'You forgot to divide by 2! Both x_e and x_o carry a 1/2 factor.',
        },
        {
          label: `${otherPart}`,
          isCorrect: false,
          diagnosticBug: `You computed the ${askOdd ? 'even' : 'odd'} part instead of the ${askOdd ? 'odd' : 'even'} part!`,
        },
      ]);
      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Even/Odd Split' : 'Applied Trap · Even/Odd Split',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${ans}`,
        stepByStepSolution: steps,
        why: `(${pos} ${op} (${neg})) / 2 = ${ans}.`,
      };
    },
  },

  // 5. Thin Signals Expansion — sns-m6: Aliasing Folded Frequency (belongs in Stage 3: m6–m8)
  {
    conceptId: 'sns-s2-aliasing-fold',
    stageId: 'sns-cram-s3',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m6-p2',
    title: 'Sampling Aliasing & Folded Frequency',
    shortTag: 'Aliasing Fold',
    lesson: {
      plainEnglish:
        'When a real cosine of frequency f₀ is sampled below Nyquist (f_s < 2 f₀), spectral replicas at f₀ ± k·f_s fold into the baseband [0, f_s/2]. Subtract integer multiples of f_s and take the absolute value to get f_alias ∈ [0, f_s/2].',
      formula: 'f_alias = min_k |f₀ − k·f_s|  ∈  [0, f_s/2]',
      symbolGlossary: [
        { symbol: 'f₀', meaning: 'True analog cosine frequency (Hz).' },
        { symbol: 'f_s', meaning: 'Sampling rate (Hz); Nyquist limit is f_s / 2.' },
      ],
      workedExample:
        'A 900 Hz cosine sampled at f_s = 1000 Hz folds to |900 − 1000| = 100 Hz (since 100 ≤ 500 Hz).',
      examTrap: 'Reporting a negative frequency or forgetting that any apparent frequency must satisfy 0 ≤ f_alias ≤ f_s/2.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const fs = rng.pick([800, 1000, 1200, 2000]);
      const delta = rng.pick([100, 150, 200, 250, 300]);
      const k = rng.pick([1, 2]);
      const f0 = k * fs - delta;
      const prompt = `An analog cosine at f₀ = ${f0} Hz is sampled at f_s = ${fs} Hz (Nyquist = ${fs / 2} Hz). What is the apparent aliased frequency f_alias in [0, ${fs / 2}] Hz?`;
      const steps = [
        `Nyquist limit is f_s/2 = ${fs / 2} Hz, and f₀ = ${f0} Hz exceeds it, so aliasing occurs.`,
        `Nearest integer multiple of f_s is ${k} × ${fs} = ${k * fs} Hz.`,
        `f_alias = |${f0} − ${k * fs}| = ${delta} Hz (inside [0, ${fs / 2}] Hz ✓).`,
      ];
      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Aliasing Fold',
          prompt: `${prompt} Enter f_alias in Hz.`,
          expectedNumeric: delta,
          tolerance: 1,
          numericPlaceholder: 'e.g., 200',
          numericUnit: 'Hz',
          canonicalAnswer: `${delta} Hz`,
          stepByStepSolution: steps,
          why: `|${f0} − ${k}·${fs}| = ${delta} Hz.`,
        };
      }
      const nyquist = fs / 2;
      let wrongNyquist = Math.abs(nyquist - delta);
      if (wrongNyquist === delta || wrongNyquist === 0) {
        wrongNyquist = Math.min(nyquist, delta + 50);
      }
      let wrongHalf = Math.round(delta / 2);
      if (wrongHalf === delta || wrongHalf === wrongNyquist || wrongHalf <= 0) {
        wrongHalf = Math.max(50, delta - 50);
      }
      let wrongStep = delta + 50 <= nyquist ? delta + 50 : Math.max(50, delta - 100);
      if (wrongStep === delta || wrongStep === wrongNyquist || wrongStep === wrongHalf) {
        wrongStep = nyquist;
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${delta} Hz`, isCorrect: true },
        {
          label: `${wrongNyquist} Hz`,
          isCorrect: false,
          diagnosticBug: 'Spectral replicas shift by integer multiples of f_s (not f_s/2)!',
        },
        {
          label: `${wrongHalf} Hz`,
          isCorrect: false,
          diagnosticBug: `Check the folding distance |${f0} − ${k}·${fs}| = ${delta} Hz (do not halve the remainder).`,
        },
        {
          label: `${wrongStep} Hz`,
          isCorrect: false,
          diagnosticBug: `Fold directly across the nearest integer multiple ${k}·f_s = ${k * fs} Hz.`,
        },
      ]);
      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Aliasing Fold' : 'Applied Trap · Aliasing Fold',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${delta} Hz`,
        stepByStepSolution: steps,
        why: `f_alias = |${f0} − ${k}·${fs}| = ${delta} Hz.`,
      };
    },
  },
];
