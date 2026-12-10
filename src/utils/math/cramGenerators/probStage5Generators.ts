import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const PROB_STAGE5_GENERATORS: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'prob-s5-chebyshev',
    stageId: 'cram-s5',
    courseId: 'probability',
    relatedItemId: 'prob-m9-p1',
    title: 'Chebyshev Distribution-Free Bound',
    shortTag: 'Chebyshev 1/k²',
    lesson: {
      plainEnglish:
        'When an exam gives ONLY mean μ and standard deviation σ ("nothing else known about the distribution shape"), you CANNOT use a Normal bell curve! Count how many standard deviations away the threshold is (k = distance / σ), then Chebyshev guarantees tail chance ≤ 1/k².',
      formula: 'P(|X − μ| ≥ k·σ) ≤ 1 / k²',
      symbolGlossary: [
        { symbol: 'k', meaning: 'Distance from mean measured in standard deviations: k = d / σ.' },
        { symbol: '1 / k²', meaning: 'Guaranteed worst-case upper bound for ANY distribution shape.' },
      ],
      workedExample:
        'Mean = 50, σ = 5, threshold distance = 15 → k = 15/5 = 3 std devs → P(|X − 50| ≥ 15) ≤ 1/3² = 1/9 ≈ 11.1%.',
      examTrap: 'Dividing by k instead of k², or using the Normal 95% rule when the problem never said X is Normal!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const k = rng.pick([2, 3, 4, 5]);
      const sigma = rng.pick([2, 4, 5, 10]);
      const mu = rng.pick([40, 50, 80, 100]);
      const dist = k * sigma;
      const bound = roundTo(1 / (k * k), 4);
      const boundPct = roundTo(bound * 100, 1);

      const prompt = `A metric has mean μ = ${mu} and σ = ${sigma}, with NOTHING known about its distribution shape. What is Chebyshev’s guaranteed upper bound on P(|X − ${mu}| ≥ ${dist})?`;
      const steps = [
        `Find how many standard deviations away: k = ${dist} / ${sigma} = ${k}.`,
        `Apply Chebyshev: P(|X − μ| ≥ ${k}σ) ≤ 1 / ${k}² = 1/${k * k} (${boundPct}%).`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Chebyshev',
          prompt: `${prompt} Enter as a fraction or decimal (e.g., 1/4 or 0.25).`,
          expectedNumeric: bound,
          tolerance: 0.005,
          numericPlaceholder: 'e.g., 1/9 or 0.111',
          canonicalAnswer: `1/${k * k} (${boundPct}%)`,
          stepByStepSolution: steps,
          why: `k = ${dist}/${sigma} = ${k}, giving Chebyshev bound 1/${k * k} (${boundPct}%).`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `1/${k * k} (${boundPct}%) — since k = ${dist}/${sigma} = ${k}, bound is 1/k²`, isCorrect: true },
        {
          label: `1/${k} (${roundTo(100 / k, 1)}%) — using 1/k without squaring`,
          isCorrect: false,
          diagnosticBug: `Chebyshev squares k: use 1/k² = 1/${k * k}, NOT 1/k!`,
        },
        {
          label: `Cannot be bounded without knowing the distribution is Normal`,
          isCorrect: false,
          diagnosticBug: `Chebyshev’s superpower is working for ANY distribution with finite μ and σ!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Chebyshev' : 'Applied Variation · Chebyshev',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `1/${k * k}`,
        stepByStepSolution: steps,
        why: `k = ${k} → Chebyshev upper bound is 1/${k}² = 1/${k * k}.`,
      };
    },
  },

  {
    conceptId: 'prob-s5-clt-continuity',
    stageId: 'cram-s5',
    courseId: 'probability',
    relatedItemId: 'prob-m9-p2',
    title: 'CLT Continuity Correction (±0.5)',
    shortTag: 'CLT ±0.5 Shift',
    lesson: {
      plainEnglish:
        'Each integer k on a discrete histogram is a bar spanning [k − 0.5, k + 0.5]. When approximating a discrete count with a smooth Normal bell curve (CLT), shift by ±0.5 so you capture the FULL bar of every included integer: "≤ k" stops at k + 0.5; "≥ k" starts at k − 0.5; "< k" stops at k − 0.5; "> k" starts at k + 0.5.',
      formula: 'P(S ≤ k) → k + 0.5   |   P(S ≥ k) → k − 0.5',
      symbolGlossary: [
        { symbol: '[k − 0.5, k + 0.5]', meaning: 'The full width of integer k’s histogram bar.' },
        { symbol: 'Include k?', meaning: 'Expand outward by 0.5 to swallow bar k; shrink inward by 0.5 to exclude bar k!' },
      ],
      workedExample:
        'For P(S_100 ≤ 40), include all of bar 40 ([39.5, 40.5]) → use cutoff 40.5. For P(S_100 ≥ 40), start at left edge → 39.5.',
      examTrap: 'Shifting in the wrong direction (using 39.5 for "≤ 40" accidentally throws away integer 40 itself!).',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const k = rng.int(12, 85);
      const op = rng.pick([
        { sym: '≤', ans: k + 0.5, wrong: k - 0.5, rule: `include the whole bar [${k - 0.5}, ${k + 0.5}]` },
        { sym: '≥', ans: k - 0.5, wrong: k + 0.5, rule: `start at the left edge of bar [${k - 0.5}, ${k + 0.5}]` },
        { sym: '<', ans: k - 0.5, wrong: k + 0.5, rule: `exclude bar ${k} by stopping at its left edge ${k - 0.5}` },
        { sym: '>', ans: k + 0.5, wrong: k - 0.5, rule: `exclude bar ${k} by starting at its right edge ${k + 0.5}` },
      ]);

      const prompt = `Using a Normal CLT approximation for a discrete integer count P(S_n ${op.sym} ${k}), what continuity-corrected cutoff should you plug into the z-score?`;
      const steps = [
        `Integer ${k} occupies histogram bar [${k - 0.5}, ${k + 0.5}].`,
        `For "${op.sym} ${k}", you must ${op.rule} → cutoff = ${op.ans}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Continuity ±0.5',
          prompt: `${prompt} Enter the exact cutoff (e.g., 42.5).`,
          expectedNumeric: op.ans,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 20.5',
          canonicalAnswer: `${op.ans}`,
          stepByStepSolution: steps,
          why: `Bar ${k} spans [${k - 0.5}, ${k + 0.5}], so "${op.sym} ${k}" uses ${op.ans}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${op.ans} — to ${op.rule}`, isCorrect: true },
        {
          label: `${op.wrong} — shifted the opposite direction`,
          isCorrect: false,
          diagnosticBug: `Wrong shift direction! Visualize bar ${k} spanning [${k - 0.5}, ${k + 0.5}]: "${op.sym} ${k}" needs ${op.ans}.`,
        },
        {
          label: `${k}.0 — no continuity shift needed`,
          isCorrect: false,
          diagnosticBug: `Using ${k}.0 slices bar ${k} right in half, losing half of its probability!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · CLT ±0.5' : 'Applied Trap · CLT ±0.5',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${op.ans}`,
        stepByStepSolution: steps,
        why: `To ${op.rule}, plug ${op.ans} into the z-score.`,
      };
    },
  },

  {
    conceptId: 'prob-s5-jensen-e2',
    stageId: 'cram-s5',
    courseId: 'probability',
    relatedItemId: 'prob-m7-p1',
    title: 'Second Moment E[X²] & Jensen Nonlinearity',
    shortTag: 'E[X²] & Jensen',
    lesson: {
      plainEnglish:
        'Averages NEVER pass straight through curved functions like X² or 1/X! Specifically, E[X²] is ALWAYS bigger than (E[X])² whenever X varies — by the exact amount Var(X): E[X²] = (E[X])² + Var(X)!',
      formula: 'E[X²] = Var(X) + (E[X])²   ≥   (E[X])²',
      symbolGlossary: [
        { symbol: 'E[X²]', meaning: 'Average of the SQUARED values (e.g., average power).' },
        { symbol: '(E[X])²', meaning: 'Square of the average — ALWAYS ≤ E[X²]!' },
        { symbol: 'Var(X)', meaning: 'The exact gap E[X²] − (E[X])² ≥ 0.' },
      ],
      workedExample:
        'Mean E[X] = 5 and spread σ = 3 (Var = 9) → E[X²] = 5² + 9 = 34 (NOT 5² = 25!).',
      examTrap: 'Writing E[X²] = (E[X])² or E[1/X] = 1/E[X] — guaranteed lost exam points!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const mean = rng.pick([2, 3, 4, 5, 6, 8, 10]);
      const sigma = rng.pick([1, 2, 3, 4, 5]);
      const variance = sigma * sigma;
      const eSq = mean * mean + variance;

      const prompt = `A random signal X has mean E[X] = ${mean} and standard deviation σ = ${sigma}. What is its second moment E[X²]?`;
      const steps = [
        `Recall Var(X) = E[X²] − (E[X])², so E[X²] = (E[X])² + Var(X).`,
        `Compute (E[X])² = ${mean}² = ${mean * mean}, and Var(X) = σ² = ${sigma}² = ${variance}.`,
        `Add them: E[X²] = ${mean * mean} + ${variance} = ${eSq}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · E[X²]',
          prompt: `${prompt} Enter E[X²].`,
          expectedNumeric: eSq,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 34',
          canonicalAnswer: `${eSq}`,
          stepByStepSolution: steps,
          why: `E[X²] = ${mean}² + ${sigma}² = ${mean * mean} + ${variance} = ${eSq}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${eSq} (= ${mean}² + ${sigma}² = ${mean * mean} + ${variance})`, isCorrect: true },
        {
          label: `${mean * mean} (= (E[X])²)`,
          isCorrect: false,
          diagnosticBug: `Jensen trap! E[X²] is strictly larger than (E[X])² by +Var(X) = +${variance}.`,
        },
        {
          label: `${mean * mean + sigma} (= ${mean}² + σ without squaring σ)`,
          isCorrect: false,
          diagnosticBug: `Add VARIANCE σ² = ${variance}, not standard deviation σ = ${sigma}!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · E[X²]' : 'Applied Trap · E[X²]',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${eSq}`,
        stepByStepSolution: steps,
        why: `E[X²] = (E[X])² + Var(X) = ${mean * mean} + ${variance} = ${eSq}.`,
      };
    },
  },
];
