import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const SIGNALS_GENERATORS_A: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'sns-s1-shift-scale',
    stageId: 'sns-cram-s1',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m1-p2',
    title: 'Time Shift-Then-Scale (x(at + b))',
    shortTag: 'Shift Then Scale',
    lesson: {
      plainEnglish:
        'To find where any landmark t₀ of signal x(t) moves inside y(t) = x(a·t + b), just set the inside equal to t₀ and solve for t: a·t + b = t₀ ⇒ t = (t₀ − b) / a! That automatically shifts FIRST (subtract b) and scales SECOND (divide by a) with zero guesswork.',
      formula: 'a · t_new + b = t₀   ⇒   t_new = (t₀ − b) / a',
      symbolGlossary: [
        { symbol: 't₀', meaning: 'Original landmark time on x(t) (e.g., peak or start).' },
        { symbol: 'a·t + b', meaning: 'Transformed inside argument; solve a·t + b = t₀ directly!' },
      ],
      workedExample:
        'Peak of x(t) is at t₀ = 2. For y(t) = x(2t − 6), solve 2t − 6 = 2 ⇒ 2t = 8 ⇒ t = 4.',
      examTrap: 'Dividing by a BEFORE shifting by b! Always check your answer by plugging t_new back into a·t + b.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const a = rng.pick([2, 3, 4]);
      const tNew = rng.int(-4, 6);
      const b = rng.pick([-6, -4, -2, 2, 4, 6]);
      const t0 = a * tNew + b;
      const bStr = b > 0 ? `+ ${b}` : `− ${Math.abs(b)}`;
      const prompt = `Original pulse x(t) has its peak at t₀ = ${t0}. Where does that peak land in y(t) = x(${a}t ${bStr})?`;
      const steps = [
        `Set the inside argument equal to the original peak: ${a}t ${bStr} = ${t0}.`,
        `Move ${bStr}: ${a}t = ${t0 - b}.`,
        `Divide by ${a}: t = ${t0 - b} / ${a} = ${tNew}. (Check: ${a}(${tNew}) ${bStr} = ${t0} ✓)`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Shift & Scale',
          prompt: `${prompt} Enter the new time t.`,
          expectedNumeric: tNew,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 4',
          canonicalAnswer: `t = ${tNew}`,
          stepByStepSolution: steps,
          why: `Solving ${a}t ${bStr} = ${t0} gives t = ${tNew}.`,
        };
      }

      const wrongOrder = roundTo(t0 / a - b, 2);
      const wrongSign = roundTo((t0 + b) / a, 2);
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `t = ${tNew} (solve ${a}t ${bStr} = ${t0})`, isCorrect: true },
        {
          label: `t = ${wrongOrder} (scaled by ÷${a} BEFORE shifting)`,
          isCorrect: false,
          diagnosticBug: `Wrong order! Always shift FIRST, scale SECOND — or simply solve ${a}t ${bStr} = ${t0}.`,
        },
        {
          label: `t = ${wrongSign} (flipped sign of ${bStr})`,
          isCorrect: false,
          diagnosticBug: `Sign error! Plug t = ${wrongSign} back into ${a}t ${bStr} — it does not equal ${t0}!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Shift & Scale' : 'Applied Trap · Shift & Scale',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `t = ${tNew}`,
        stepByStepSolution: steps,
        why: `Solve ${a}t ${bStr} = ${t0} ⇒ t = ${tNew}.`,
      };
    },
  },

  {
    conceptId: 'sns-s1-bibo-even',
    stageId: 'sns-cram-s1',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m2-p1',
    title: 'BIBO Geometric Sum & Even/Odd Split',
    shortTag: 'BIBO & Even/Odd',
    lesson: {
      plainEnglish:
        'A discrete LTI system is BIBO stable if the absolute sum of its echoes ∑ |h[n]| is finite! For causal geometric decay h[n] = rⁿ (|r| < 1), that exact sum is 1 / (1 − |r|). And any signal splits into Even = ½[x(t) + x(−t)] plus Odd = ½[x(t) − x(−t)].',
      formula: 'BIBO Sum = ∑_{n=0}^∞ |r|ⁿ = 1 / (1 − |r|)   (when |r| < 1)',
      symbolGlossary: [
        { symbol: '|r| < 1', meaning: 'Decays to 0 → finite BIBO sum → stable!' },
        { symbol: '1 / (1 − |r|)', meaning: 'Exact maximum gain bound on any bounded input.' },
      ],
      workedExample:
        'h[n] = (−0.5)ⁿ for n ≥ 0: |r| = 0.5 < 1 → BIBO sum = 1 / (1 − 0.5) = 2 (stable!).',
      examTrap: 'Forgetting the absolute value on negative r (using 1/(1 − (−0.5)) = 2/3 instead of 1/(1 − 0.5) = 2)!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const rMag = rng.pick([0.5, 0.6, 0.75, 0.8]);
      const sign = tier >= 2 ? rng.pick([-1, 1]) : 1;
      const r = rMag * sign;
      const sum = roundTo(1 / (1 - rMag), 2);

      const prompt = `A causal discrete filter has impulse response h[n] = (${r})ⁿ for n ≥ 0. What is its BIBO stability sum ∑_{n=0}^∞ |h[n]|?`;
      const steps = [
        `Take absolute values first: |h[n]| = |${r}|ⁿ = (${rMag})ⁿ.`,
        `Since ${rMag} < 1, geometric sum = 1 / (1 − ${rMag}) = 1 / ${roundTo(1 - rMag, 2)} = ${sum} (< ∞ → BIBO stable!).`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · BIBO Sum',
          prompt: `${prompt} Enter the exact sum.`,
          expectedNumeric: sum,
          tolerance: 0.03,
          numericPlaceholder: 'e.g., 4',
          canonicalAnswer: `${sum}`,
          stepByStepSolution: steps,
          why: `∑ |${r}|ⁿ = 1 / (1 − ${rMag}) = ${sum}.`,
        };
      }

      const wrongNoAbs = roundTo(1 / (1 - r), 2);
      const altWrong = wrongNoAbs !== sum ? wrongNoAbs : roundTo(sum - 1, 2);
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${sum} (< ∞ → BIBO stable!)`, isCorrect: true },
        {
          label: `${altWrong}`,
          isCorrect: false,
          diagnosticBug:
            r < 0
              ? `You forgot the absolute value |${r}| = ${rMag}! BIBO sums |h[n]|, not raw alternating h[n].`
              : `Don't forget the n = 0 term (1): geometric series starts at 1, giving 1/(1 − ${rMag}) = ${sum}!`,
        },
        {
          label: `∞ (unstable)`,
          isCorrect: false,
          diagnosticBug: `Because |${r}| = ${rMag} < 1, echoes shrink exponentially and sum to finite ${sum}!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · BIBO Sum' : 'Applied Trap · BIBO Sum',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${sum}`,
        stepByStepSolution: steps,
        why: `1 / (1 − ${rMag}) = ${sum}.`,
      };
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 2: Z-Transform, Poles, ROC & DC Steady Gain
  // ═══════════════════════════════════════════════════════════════════════════
  {
    conceptId: 'sns-s2-dc-gain',
    stageId: 'sns-cram-s2',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m5-p2',
    title: 'Discrete DC Steady Gain H(z = 1)',
    shortTag: 'DC Gain H(1)',
    lesson: {
      plainEnglish:
        'When a stable causal filter y[n] = b·x[n] + a·y[n−1] (with |a| < 1) receives a constant input x[n] = 1 forever, the output settles to a constant Y. Just plug y[n] = y[n−1] = Y (or plug z = 1 into H(z) = b / (1 − az⁻¹)) to get Y = b / (1 − a)!',
      formula: 'H(z = 1) = b / (1 − a)   (valid when |a| < 1)',
      symbolGlossary: [
        { symbol: 'a', meaning: 'Feedback echo weight (must satisfy |a| < 1 to settle!).' },
        { symbol: 'b', meaning: 'Input gain multiplier on x[n].' },
        { symbol: 'H(1)', meaning: 'Steady-state DC output for constant unit input x[n] = 1.' },
      ],
      workedExample:
        'y[n] = 2x[n] + 0.5y[n−1] → Y = 2 + 0.5Y ⇒ 0.5Y = 2 ⇒ Y = 4.',
      examTrap: 'Adding b + a instead of dividing b / (1 − a)!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const cfg = rng.pick([
        { b: 1, a: 0.5 },  // 2
        { b: 1, a: 0.75 }, // 4
        { b: 1, a: 0.8 },  // 5
        { b: 2, a: 0.5 },  // 4
        { b: 3, a: 0.5 },  // 6
        { b: 2, a: 0.75 }, // 8
        { b: 3, a: 0.4 },  // 5
      ]);
      const dcGain = roundTo(cfg.b / (1 - cfg.a), 2);
      const prompt = `A stable causal filter follows y[n] = ${cfg.b}·x[n] + ${cfg.a}·y[n−1]. If you feed constant x[n] = 1 forever, what steady-state value does y[n] settle to?`;
      const steps = [
        `In steady state, y[n] = y[n−1] = Y and x[n] = 1.`,
        `Plug in: Y = ${cfg.b} + ${cfg.a}Y ⇒ (1 − ${cfg.a})Y = ${cfg.b} ⇒ ${roundTo(1 - cfg.a, 2)}Y = ${cfg.b}.`,
        `Divide: Y = ${cfg.b} / ${roundTo(1 - cfg.a, 2)} = ${dcGain}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · DC Gain',
          prompt: `${prompt} Enter Y.`,
          expectedNumeric: dcGain,
          tolerance: 0.05,
          numericPlaceholder: 'e.g., 4',
          canonicalAnswer: `${dcGain}`,
          stepByStepSolution: steps,
          why: `H(1) = ${cfg.b} / (1 − ${cfg.a}) = ${dcGain}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${dcGain} (= ${cfg.b} / (1 − ${cfg.a}))`, isCorrect: true },
        {
          label: `${roundTo(cfg.b + cfg.a, 2)} (= ${cfg.b} + ${cfg.a})`,
          isCorrect: false,
          diagnosticBug: `Echoes keep accumulating across steps! Solve Y = ${cfg.b} + ${cfg.a}Y → Y = ${dcGain}.`,
        },
        {
          label: `${roundTo(cfg.b / cfg.a, 2)} (= ${cfg.b} / ${cfg.a})`,
          isCorrect: false,
          diagnosticBug: `Divide by (1 − ${cfg.a}), not by ${cfg.a}!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · DC Gain' : 'Applied Variation · DC Gain',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${dcGain}`,
        stepByStepSolution: steps,
        why: `H(z = 1) = ${cfg.b} / (1 − ${cfg.a}) = ${dcGain}.`,
      };
    },
  },

  {
    conceptId: 'sns-s2-roc-stability',
    stageId: 'sns-cram-s2',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m5-p1',
    title: 'Z-Plane ROC & Unit-Circle Stability Fence',
    shortTag: 'Z-ROC Stability',
    lesson: {
      plainEnglish:
        'A discrete system is BIBO STABLE if and only if its Region of Convergence (ROC) CONTAINS the unit circle |z| = 1! And it is CAUSAL if its ROC extends outward to ∞ (|z| > max pole). A ring ROC (r₁ < |z| < r₂) is ALWAYS two-sided (non-causal), and is stable iff r₁ < 1 < r₂!',
      formula: 'Stable ⇔ |z| = 1 ∈ ROC   |   Causal ⇔ ROC is |z| > r_max',
      symbolGlossary: [
        { symbol: '|z| = 1', meaning: 'The unit circle — discrete stability fence!' },
        { symbol: 'r₁ < |z| < r₂', meaning: 'Annular (ring) ROC → two-sided (non-causal).' },
      ],
      workedExample:
        'ROC 0.3 < |z| < 2.0: ring → non-causal, and 0.3 < 1 < 2.0 → CONTAINS |z|=1 → BIBO STABLE!',
      examTrap: 'Using the continuous Laplace rule (Re < 0) in the discrete z-plane! In z-plane, z = −2 has |−2| = 2 > 1 → UNSTABLE!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const r1 = rng.pick([0.2, 0.3, 0.4, 0.5]);
      const r2 = rng.pick([0.8, 0.9, 1.5, 2.0, 2.5]);
      const stable = r1 < 1 && 1 < r2;
      const prompt = `A Z-transform X(z) has poles at |z| = ${r1} and |z| = ${r2}, with Region of Convergence (ROC) ${r1} < |z| < ${r2}. What are its causality and BIBO stability?`;
      const steps = [
        `Ring ROC (${r1} < |z| < ${r2}) does not reach ∞ → two-sided (NON-CAUSAL).`,
        `Check if the unit circle |z| = 1 sits strictly inside (${r1}, ${r2}): ${r1} < 1 < ${r2} is ${stable ? 'TRUE → BIBO STABLE' : 'FALSE → UNSTABLE'}!`,
      ];

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        {
          label: stable
            ? `Non-causal (two-sided) AND BIBO STABLE (|z| = 1 sits inside the ring!)`
            : `Non-causal (two-sided) AND UNSTABLE (|z| = 1 lies OUTSIDE ${r1} < |z| < ${r2}!)`,
          isCorrect: true,
        },
        {
          label: stable
            ? `Causal and BIBO stable`
            : `Non-causal and BIBO stable (because both poles are < 1)`,
          isCorrect: false,
          diagnosticBug: stable
            ? `A ring ROC is NEVER causal — causal ROCs must reach ∞ (|z| > ${r2})!`
            : `Poles inside 1 only guarantee stability if the ROC is outward (|z| > ${r2}); here 1 is OUTSIDE the ring!`,
        },
        {
          label: `Causal and unstable`,
          isCorrect: false,
          diagnosticBug: `A ring ROC r₁ < |z| < r₂ is always two-sided (non-causal).`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 3 ? 'Cold Exam Proof · Z-ROC' : 'Core Intuition · Z-ROC',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: stable ? 'Non-causal & Stable' : 'Non-causal & Unstable',
        stepByStepSolution: steps,
        why: `Ring ROC ⇒ non-causal; |z| = 1 ${stable ? '∈' : '∉'} (${r1}, ${r2}) ⇒ ${stable ? 'stable' : 'unstable'}.`,
      };
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 3: Sampling (Nyquist) & Laplace Final Value Theorem
  // ═══════════════════════════════════════════════════════════════════════════
];
