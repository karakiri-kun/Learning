import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const PROB_STAGE3_GENERATORS: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'prob-s3-sum-spread',
    stageId: 'cram-s3',
    courseId: 'probability',
    relatedItemId: 'prob-m6-p2',
    title: 'Adding & Subtracting Independent Spreads',
    shortTag: 'Sum Variance',
    lesson: {
      plainEnglish:
        'Standard deviations NEVER add directly! Square them first into VARIANCES, add the variances together (even when SUBTRACTING independent variables, because (−1)² = +1!), and take the square root at the end.',
      formula: 'Var(X ± Y) = Var(X) + Var(Y)   ⇒   σ(X ± Y) = √(σ_X² + σ_Y²)',
      symbolGlossary: [
        { symbol: 'σ_X, σ_Y', meaning: 'Individual standard deviations (spreads).' },
        { symbol: 'Var(X) = σ_X²', meaning: 'Squared spread — the quantity that actually adds!' },
        { symbol: 'X − Y', meaning: 'Subtracting two independent noisy readings STILL ADDS their variances!' },
      ],
      workedExample:
        'Independent σ_X = 3 and σ_Y = 4: Var(X − Y) = 3² + 4² = 25, so σ(X − Y) = √25 = 5 (NOT 4 − 3 = 1 and NOT 3 + 4 = 7!).',
      examTrap: 'Never subtract variances when computing Var(X − Y), and never add σ_X + σ_Y without squaring first!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const triple = rng.pick([
        { a: 3, b: 4, c: 5 },
        { a: 6, b: 8, c: 10 },
        { a: 5, b: 12, c: 13 },
        { a: 8, b: 15, c: 17 },
        { a: 9, b: 12, c: 15 },
      ]);
      const isDiff = tier >= 2 || rng.next() < 0.5;
      const op = isDiff ? 'X − Y' : 'X + Y';
      const prompt = `Independent sensors X and Y have noise standard deviations σ_X = ${triple.a} and σ_Y = ${triple.b}. What is the standard deviation σ(${op})?`;
      const steps = [
        `Square each standard deviation into variance: Var(X) = ${triple.a}² = ${triple.a * triple.a}, Var(Y) = ${triple.b}² = ${triple.b * triple.b}.`,
        `Because X and Y are independent, variances ADD${isDiff ? ' even for X − Y (since (−1)² = +1)' : ''}: Var(${op}) = ${triple.a * triple.a} + ${triple.b * triple.b} = ${triple.c * triple.c}.`,
        `Take the square root: σ(${op}) = √${triple.c * triple.c} = ${triple.c}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Sum/Diff Spread',
          prompt: `${prompt} Enter σ(${op}).`,
          expectedNumeric: triple.c,
          tolerance: 0.05,
          numericPlaceholder: 'e.g., 5',
          canonicalAnswer: `${triple.c}`,
          stepByStepSolution: steps,
          why: `Variances add into ${triple.c * triple.c}, so σ(${op}) = √${triple.c * triple.c} = ${triple.c}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${triple.c} (= √(${triple.a}² + ${triple.b}²))`, isCorrect: true },
        {
          label: `${triple.a + triple.b} (adding ${triple.a} + ${triple.b} directly)`,
          isCorrect: false,
          diagnosticBug: `Standard deviations don't add directly — square them into variances first!`,
        },
        {
          label: `${triple.c * triple.c} (${triple.a}² + ${triple.b}² without square root)`,
          isCorrect: false,
          diagnosticBug: `${triple.c * triple.c} is the VARIANCE — remember to take the square root to get standard deviation σ!`,
        },
        {
          label: `${Math.abs(triple.b - triple.a)} (subtracting spreads)`,
          isCorrect: false,
          diagnosticBug: `Subtracting independent random variables STILL ADDS uncertainty: (−1)² = +1!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Sum Spread' : 'Applied Trap · Diff Spread',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${triple.c}`,
        stepByStepSolution: steps,
        why: `√(${triple.a}² + ${triple.b}²) = √${triple.c * triple.c} = ${triple.c}.`,
      };
    },
  },

  {
    conceptId: 'prob-s3-cov-hedge',
    stageId: 'cram-s3',
    courseId: 'probability',
    relatedItemId: 'prob-m6-p3',
    title: 'Correlated Variance & Hedging (+2 Cov)',
    shortTag: 'Covariance Hedge',
    lesson: {
      plainEnglish:
        'When X and Y move together (positive covariance), adding them amplifies swings. When they move OPPOSITE (negative covariance), swings partially cancel and SHRINK combined variance! Never forget the factor of 2 in front of Cov(X, Y).',
      formula: 'Var(X + Y) = Var(X) + Var(Y) + 2·Cov(X, Y)',
      symbolGlossary: [
        { symbol: 'Cov(X, Y) > 0', meaning: 'Move together → adds risk (+2·Cov).' },
        { symbol: 'Cov(X, Y) < 0', meaning: 'Move opposite (hedge!) → subtracts risk.' },
        { symbol: '2·Cov', meaning: 'Cross-term factor of 2 (from expanding (X + Y)² = X² + 2XY + Y²).' },
      ],
      workedExample:
        'Var(X)=25, Var(Y)=25, Cov(X,Y)=−10 → Var(X+Y) = 25 + 25 + 2(−10) = 30.',
      examTrap: 'Forgetting the factor of 2 in +2·Cov(X, Y), or forgetting that Var(X − Y) flips the sign to −2·Cov(X, Y)!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const vx = rng.pick([16, 20, 25, 30, 36]);
      const vy = rng.pick([16, 20, 25, 30]);
      const cov = rng.pick([-12, -10, -8, -5, 5, 8, 10]);
      const ans = vx + vy + 2 * cov;

      const prompt = `Two assets have Var(X) = ${vx}, Var(Y) = ${vy}, and Cov(X, Y) = ${cov}. What is the combined portfolio variance Var(X + Y)?`;
      const steps = [
        `Use Var(X + Y) = Var(X) + Var(Y) + 2·Cov(X, Y).`,
        `Plug in: ${vx} + ${vy} + 2(${cov}) = ${vx + vy} ${cov < 0 ? '−' : '+'} ${Math.abs(2 * cov)} = ${ans}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Correlated Var',
          prompt: `${prompt} Enter Var(X + Y).`,
          expectedNumeric: ans,
          tolerance: 0.05,
          numericPlaceholder: 'e.g., 30',
          canonicalAnswer: `${ans}`,
          stepByStepSolution: steps,
          why: `Var(X + Y) = ${vx} + ${vy} + 2(${cov}) = ${ans}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${ans} (= ${vx} + ${vy} + 2×(${cov}))`, isCorrect: true },
        {
          label: `${vx + vy + cov} (forgetting the factor of 2 on Cov)`,
          isCorrect: false,
          diagnosticBug: `You used +1·Cov instead of +2·Cov(X, Y)!`,
        },
        {
          label: `${vx + vy} (ignoring covariance completely)`,
          isCorrect: false,
          diagnosticBug: `You only drop +2·Cov when X and Y are uncorrelated (Cov = 0)!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Covariance' : 'Applied Variation · Covariance',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${ans}`,
        stepByStepSolution: steps,
        why: `Include the +2·Cov cross-term: ${vx} + ${vy} + 2(${cov}) = ${ans}.`,
      };
    },
  },

  {
    conceptId: 'prob-s3-support-cov',
    stageId: 'cram-s3',
    courseId: 'probability',
    relatedItemId: 'prob-m5-p3',
    title: 'Rectangle Support Test & Cov = 0 Trap',
    shortTag: 'Indep vs Cov=0',
    lesson: {
      plainEnglish:
        'Two 2-second exam shortcuts: (1) If the allowed (x, y) region is a triangle, circle, or diamond (NOT a rectangle), X and Y can NEVER be independent because knowing x restricts y’s range! (2) Cov(X, Y) = 0 only means no straight-line tilt — curved links like Y = X² have Cov = 0 yet are 100% dependent!',
      formula: 'Independent ⇒ Rectangular Support & Cov = 0   (Converse is FALSE!)',
      symbolGlossary: [
        { symbol: 'Support', meaning: 'The 2D region of (x, y) pairs where density f(x, y) > 0.' },
        { symbol: 'Cov = 0', meaning: 'Uncorrelated (no linear tilt) — does NOT prove independence (except Jointly Gaussian!).' },
      ],
      workedExample:
        'Dart uniform on unit circle x² + y² ≤ 1: Cov = 0 by symmetry, yet if x = 0.99 then |y| ≤ 0.14 → NOT independent!',
      examTrap: 'Assuming Cov(X, Y) = 0 implies independence! Only Jointly Gaussian pairs turn Cov = 0 into independence.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const scenarios = [
        {
          prompt: `A pair (X, Y) is uniform on the triangle 0 ≤ y ≤ x ≤ ${rng.pick([1, 2, 4])}. Are X and Y independent?`,
          yes: false,
          why: 'The upper bound of y depends directly on x (non-rectangular triangle support) → immediately NOT independent!',
        },
        {
          prompt: `A dart lands uniformly inside the disk x² + y² ≤ ${rng.pick([1, 4, 9])}. Even though Cov(X, Y) = 0, are X and Y independent?`,
          yes: false,
          why: 'A circle is NOT a rectangle: knowing x is near the edge forces y near 0 → strongly dependent despite Cov = 0!',
        },
        {
          prompt: `Let X be uniform on {−${rng.pick([1, 2, 3])}, 0, +${rng.pick([1, 2, 3])}} and set Y = X². Here Cov(X, Y) = 0. Are X and Y independent?`,
          yes: false,
          why: 'Y is 100% determined by X! Cov = 0 only misses symmetric curved patterns like Y = X².',
        },
        {
          prompt: `Joint density f(x, y) = c·e^(−x)·e^(−2y) on the rectangle x ≥ 0, y ≥ 0. Are X and Y independent?`,
          yes: true,
          why: 'Rectangular support (x ≥ 0, y ≥ 0) AND f(x, y) factors cleanly into g(x)·h(y) → 100% independent!',
        },
      ];
      const sc = rng.pick(scenarios);
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        {
          label: sc.yes
            ? 'YES — rectangular support AND f(x, y) splits into g(x)·h(y)'
            : 'NO — non-rectangular support or curved functional link breaks independence',
          isCorrect: true,
        },
        {
          label: sc.yes
            ? 'NO — exponentials can never be independent'
            : 'YES — constant density or Cov = 0 guarantees independence',
          isCorrect: false,
          diagnosticBug: sc.yes
            ? 'Any factorable g(x)·h(y) on a rectangle is independent!'
            : 'Neither flat density nor Cov = 0 guarantees independence — check if x restricts y!',
        },
        {
          label: 'Cannot be determined without integrating the marginals first',
          isCorrect: false,
          diagnosticBug: 'You can spot this in 2 seconds using the Rectangle Support + Factorization test!',
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 3 ? 'Cold Exam Proof · Support & Cov' : 'Exam Trap · Support & Cov',
        prompt: sc.prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: sc.yes ? 'YES (Independent)' : 'NO (Dependent)',
        stepByStepSolution: [
          'Check 1: Is the allowed (x, y) region a pure rectangle (limits of y never mention x)?',
          'Check 2: Does f(x, y) factor cleanly as g(x)·h(y)?',
          sc.why,
        ],
        why: sc.why,
      };
    },
  },

  {
    conceptId: 'prob-s3-tower-law',
    stageId: 'cram-s3',
    courseId: 'probability',
    relatedItemId: 'prob-m7-p2',
    title: 'Tower Law (Iterated Expectation)',
    shortTag: 'Tower Law',
    lesson: {
      plainEnglish:
        'When a total depends on TWO layers of randomness (random # of customers N, each spending a random amount), freeze N first to get the conditional average E[Total | N] = N·E[Spend], then average over N! That yields the clean shortcut E[Total] = E[N]·E[Spend].',
      formula: 'E[Y] = E[ E[Y | X] ]   ⇒   E[∑₁ᴺ Xᵢ] = E[N] · E[Xᵢ]',
      symbolGlossary: [
        { symbol: 'E[Y | X]', meaning: 'Inner expectation: pretend X is a fixed constant first.' },
        { symbol: 'E[N]·E[Xᵢ]', meaning: 'Wald’s identity: average count × average per item (when independent).' },
      ],
      workedExample:
        'Average 12 customers/hr, each spends $8 on average → E[Revenue] = 12 × $8 = $96/hr, regardless of the exact customer distribution!',
      examTrap: 'Adding E[N] + E[X] instead of multiplying, or thinking you need the full distribution of N when you only need E[N]!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const meanN = rng.pick([4, 6, 8, 10, 12, 15, 20]);
      const meanPer = rng.pick([3, 5, 6, 7, 9, 12]);
      const total = meanN * meanPer;
      const story = rng.pick([
        { nUnit: 'customers per hour', perUnit: 'dollars each', totalLabel: 'hourly revenue ($)' },
        { nUnit: 'trucks per day', perUnit: 'tons each', totalLabel: 'daily cargo (tons)' },
        { nUnit: 'bursts per second', perUnit: 'packets each', totalLabel: 'packets per second' },
      ]);

      const prompt = `A system receives a random number N of ${story.nUnit} (with E[N] = ${meanN}), and each independently brings an average of ${meanPer} ${story.perUnit}. By the Tower Law, what is the expected ${story.totalLabel}?`;
      const steps = [
        `Freeze N first: E[Total | N] = ${meanPer}·N.`,
        `Take the outer expectation over N: E[${meanPer}·N] = ${meanPer}·E[N] = ${meanPer} × ${meanN} = ${total}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Tower Law',
          prompt: `${prompt} Enter the exact number.`,
          expectedNumeric: total,
          tolerance: 0.05,
          numericPlaceholder: 'e.g., 60',
          canonicalAnswer: `${total}`,
          stepByStepSolution: steps,
          why: `Tower Law multiplies the two averages: ${meanN} × ${meanPer} = ${total}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${total} (= E[N] × E[per item] = ${meanN} × ${meanPer})`, isCorrect: true },
        {
          label: `${meanN + meanPer} (= ${meanN} + ${meanPer})`,
          isCorrect: false,
          diagnosticBug: `You added instead of multiplying E[N] · E[per item]!`,
        },
        {
          label: 'Impossible without knowing the exact distribution of N',
          isCorrect: false,
          diagnosticBug: `Tower Law only needs E[N], never the full distribution shape!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Tower Law' : 'Applied Variation · Tower Law',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${total}`,
        stepByStepSolution: steps,
        why: `E[E[Total | N]] = ${meanPer}·E[N] = ${total}.`,
      };
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 4: CLT, LMMSE & Markov Chains
  // ═══════════════════════════════════════════════════════════════════════════
];
