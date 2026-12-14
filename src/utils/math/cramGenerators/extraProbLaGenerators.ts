import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

/**
 * Procedural concept families closing previously uncovered modules prob-m2 and la-m6.
 */
export const EXTRA_PROB_LA_GENERATORS: readonly ProceduralConceptFamily[] = [
  // 1. prob-m2: Discrete PMF Normalization & Expectation
  {
    conceptId: 'prob-s1-pmf-norm',
    stageId: 'cram-s1',
    courseId: 'probability',
    relatedItemId: 'prob-m2-p1',
    title: 'Discrete PMF Normalization (∑ P_X(k) = 1)',
    shortTag: 'PMF Normalization',
    lesson: {
      plainEnglish:
        'Every valid discrete PMF must sum to 1 across its entire support. When P_X(k) = c·k for k = 1, …, n, sum the weights S = 1 + 2 + … + n = n(n+1)/2 first, then set c = 1 / S.',
      formula: '∑_{k=1}^{n} c·k = 1   ⇒   c = 2 / [n(n+1)]',
      symbolGlossary: [
        { symbol: 'c', meaning: 'Normalizing constant that makes all probabilities sum to 1.' },
        { symbol: 'S', meaning: 'Sum of unnormalized weights: 1 + 2 + … + n = n(n+1)/2.' },
      ],
      workedExample:
        'If P_X(k) = c·k for k ∈ {1, 2, 3, 4}, sum = 1+2+3+4 = 10, so c = 1/10 = 0.1 and P(X ≥ 3) = (3+4)/10 = 0.7.',
      examTrap: 'Dividing by n instead of the sum of weights n(n+1)/2, or forgetting to include the boundary value k = m in P(X ≥ m).',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const n = rng.pick([4, 5, 7, 8]);
      const sumWeights = (n * (n + 1)) / 2;
      const threshold = rng.int(2, n - 1);
      let fav = 0;
      for (let k = threshold; k <= n; k++) fav += k;
      const ans = roundTo(fav / sumWeights, 4);
      const prompt = `A discrete RV X has PMF P_X(k) = c·k for k ∈ {1, 2, …, ${n}} (0 otherwise). Find P(X ≥ ${threshold}).`;
      const steps = [
        `Sum the weights: S = 1 + 2 + … + ${n} = ${n}(${n + 1})/2 = ${sumWeights}, so c = 1/${sumWeights}.`,
        `Favorable weights for k ≥ ${threshold}: sum = ${fav}.`,
        `P(X ≥ ${threshold}) = ${fav}/${sumWeights} ≈ ${ans}.`,
      ];
      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Discrete PMF',
          prompt: `${prompt} Enter as a decimal or fraction.`,
          expectedNumeric: ans,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 0.7',
          canonicalAnswer: `${fav}/${sumWeights} ≈ ${ans}`,
          stepByStepSolution: steps,
          why: `Normalizing ∑ c·k = 1 gives c = 1/${sumWeights}, so P(X ≥ ${threshold}) = ${fav}/${sumWeights} ≈ ${ans}.`,
        };
      }
      const strictWrong = roundTo((fav - threshold) / sumWeights, 4);
      const uniformWrong = roundTo((n - threshold + 1) / n, 4);
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${fav}/${sumWeights} ≈ ${ans}`, isCorrect: true },
        {
          label: `${fav - threshold}/${sumWeights} ≈ ${strictWrong}`,
          isCorrect: false,
          diagnosticBug: `You computed P(X > ${threshold}) instead of P(X ≥ ${threshold}) — include k = ${threshold}!`,
        },
        {
          label: `${n - threshold + 1}/${n} ≈ ${uniformWrong}`,
          isCorrect: false,
          diagnosticBug: 'That assumes a uniform PMF! Here P_X(k) = c·k weights larger k more heavily.',
        },
      ]);
      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Discrete PMF' : 'Applied Trap · Discrete PMF',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${fav}/${sumWeights} ≈ ${ans}`,
        stepByStepSolution: steps,
        why: `P(X ≥ ${threshold}) = ${fav}/${sumWeights} ≈ ${ans}.`,
      };
    },
  },

  // 2. la-m6: Linear Dynamical Systems (State Transition x_{t+1} = A x_t) — belongs in Stage 2 (m4–m6)
  {
    conceptId: 'la-s3-dynamical-step',
    stageId: 'la-cram-s2',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m6-p1',
    title: 'Linear Dynamical System Update (x_{t+1} = A x_t)',
    shortTag: 'State Update A·x',
    lesson: {
      plainEnglish:
        'A discrete linear dynamical system advances state x_t to x_{t+1} = A·x_t. Each entry of x_{t+1} is the inner product of the corresponding row of A with the current state vector x_t.',
      formula: 'x_{t+1} = A x_t   ⇒   (x_{t+1})_1 = a_{11} x_1 + a_{12} x_2',
      symbolGlossary: [
        { symbol: 'A', meaning: 'State transition (or Leslie/epidemic) dynamics matrix.' },
        { symbol: 'x_t', meaning: 'State vector at time step t.' },
      ],
      workedExample:
        'With A = [[0.8, 0.5], [0.2, 0.4]] and x_0 = [100, 40]ᵀ, next first state is 0.8(100) + 0.5(40) = 80 + 20 = 100.',
      examTrap: 'Multiplying by a COLUMN of A instead of a ROW of A, or swapping x_1 and x_2.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const a11 = rng.pick([0.5, 0.6, 0.8, 1.2]);
      const a12 = rng.pick([0.2, 0.4, 0.5, 0.3]);
      const a21 = rng.pick([0.3, 0.4, 0.5]);
      const a22 = rng.pick([0.2, 0.5, 0.6]);
      const x1 = rng.pick([10, 20, 40, 50, 100]);
      const x2 = rng.pick([10, 20, 30, 40]);
      const next1 = roundTo(a11 * x1 + a12 * x2, 2);
      const prompt = `A 2-state linear dynamical system x_{t+1} = A x_t has A = [[${a11}, ${a12}], [${a21}, ${a22}]] and x_0 = [${x1}, ${x2}]ᵀ. Compute the first component (x_1)_1.`;
      const steps = [
        `Take Row 1 of A: [${a11}, ${a12}].`,
        `Dot with x_0 = [${x1}, ${x2}]ᵀ: (${a11})(${x1}) + (${a12})(${x2}) = ${roundTo(a11 * x1, 2)} + ${roundTo(a12 * x2, 2)} = ${next1}.`,
      ];
      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Dynamical Update',
          prompt: `${prompt} Enter (x_1)_1.`,
          expectedNumeric: next1,
          tolerance: 0.05,
          numericPlaceholder: 'e.g., 100',
          canonicalAnswer: `${next1}`,
          stepByStepSolution: steps,
          why: `Row 1 · x_0 = ${a11}(${x1}) + ${a12}(${x2}) = ${next1}.`,
        };
      }
      let colWrong = roundTo(a11 * x1 + a21 * x2, 2);
      if (colWrong === next1) colWrong = roundTo(next1 + Math.max(2, x2 * 0.2), 2);
      let swapWrong = roundTo(a11 * x2 + a12 * x1, 2);
      if (swapWrong === next1 || swapWrong === colWrong) {
        swapWrong = roundTo(Math.max(1, next1 - Math.max(2, x1 * 0.15)), 2);
        if (swapWrong === next1 || swapWrong === colWrong) swapWrong = roundTo(next1 + 7, 2);
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${next1}`, isCorrect: true },
        {
          label: `${colWrong}`,
          isCorrect: false,
          diagnosticBug: 'You dotted Column 1 of A instead of Row 1! Matrix-vector product A·x uses ROWS of A.',
        },
        {
          label: `${swapWrong}`,
          isCorrect: false,
          diagnosticBug: 'You swapped x_1 and x_2 when taking the row inner product.',
        },
      ]);
      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Dynamical System' : 'Applied Trap · Dynamical System',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${next1}`,
        stepByStepSolution: steps,
        why: `Row 1 of A dotted with x_0 gives ${next1}.`,
      };
    },
  },
];
