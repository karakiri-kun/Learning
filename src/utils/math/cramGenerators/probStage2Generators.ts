import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const PROB_STAGE2_GENERATORS: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'prob-s2-binomial',
    stageId: 'cram-s2',
    courseId: 'probability',
    relatedItemId: 'prob-m3-p4',
    title: 'Binomial Mean & Variance',
    shortTag: 'Binomial(n, p)',
    lesson: {
      plainEnglish:
        'Use Binomial(n, p) whenever you run a FIXED number of independent yes/no tries (n) with the same success chance (p) and count TOTAL successes. Its average is simply n·p and its variance is n·p·(1 − p).',
      formula: 'E[X] = n·p   |   Var(X) = n·p·(1 − p)',
      symbolGlossary: [
        { symbol: 'n', meaning: 'Fixed total number of tries decided BEFORE you start.' },
        { symbol: 'p', meaning: 'Success probability on each single independent try.' },
        { symbol: '1 − p', meaning: 'Failure probability q on each try.' },
      ],
      workedExample:
        'Flip a biased coin (p = 0.2) n = 25 times: E[X] = 25 × 0.2 = 5 heads, Var(X) = 25 × 0.2 × 0.8 = 4 (std σ = √4 = 2).',
      examTrap: 'Don’t confuse Binomial (fixed n tries) with Geometric (no fixed n — stop on 1st success)! And don’t forget the (1 − p) factor in variance.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const cfg = rng.pick([
        { n: 20, p: 0.5 },  // E=10, Var=5
        { n: 25, p: 0.2 },  // E=5, Var=4
        { n: 40, p: 0.25 }, // E=10, Var=7.5
        { n: 50, p: 0.2 },  // E=10, Var=8
        { n: 100, p: 0.1 }, // E=10, Var=9
        { n: 100, p: 0.2 }, // E=20, Var=16
        { n: 36, p: 0.5 },  // E=18, Var=9
      ]);
      const mean = roundTo(cfg.n * cfg.p, 2);
      const variance = roundTo(cfg.n * cfg.p * (1 - cfg.p), 2);
      const story = rng.pick(['packet transmissions', 'free throws', 'quality checks', 'ad clicks']);
      const askVar = tier >= 2;

      const prompt = askVar
        ? `You run n = ${cfg.n} independent ${story}, each succeeding with probability p = ${cfg.p}. What is the VARIANCE Var(X) of the total number of successes?`
        : `You run n = ${cfg.n} independent ${story} (fixed count before starting), each succeeding with p = ${cfg.p}. Which model fits, and what is the expected number of successes E[X]?`;
      const steps = [
        `Fixed n = ${cfg.n} independent yes/no trials → Binomial(n = ${cfg.n}, p = ${cfg.p}).`,
        `Mean E[X] = n·p = ${cfg.n} × ${cfg.p} = ${mean}.`,
        `Variance Var(X) = n·p·(1 − p) = ${mean} × ${roundTo(1 - cfg.p, 2)} = ${variance}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Binomial Var',
          prompt: `${prompt} Enter the exact number.`,
          expectedNumeric: variance,
          tolerance: 0.05,
          numericPlaceholder: 'e.g., 8',
          canonicalAnswer: `${variance}`,
          stepByStepSolution: steps,
          why: `Var(X) = n·p·(1 − p) = ${cfg.n} × ${cfg.p} × ${roundTo(1 - cfg.p, 2)} = ${variance}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(
        rng,
        askVar
          ? [
              { label: `${variance} (= ${cfg.n} × ${cfg.p} × ${roundTo(1 - cfg.p, 2)})`, isCorrect: true },
              {
                label: `${mean} (= n·p)`,
                isCorrect: false,
                diagnosticBug: `n·p = ${mean} is the MEAN (or Poisson variance) — for Binomial you MUST multiply by (1 − p) = ${roundTo(1 - cfg.p, 2)}!`,
              },
              {
                label: `${roundTo(cfg.p * (1 - cfg.p), 3)} (= p(1 − p))`,
                isCorrect: false,
                diagnosticBug: `That is the variance of ONE single trial; multiply by n = ${cfg.n}!`,
              },
            ]
          : [
              { label: `Binomial(${cfg.n}, ${cfg.p}) with E[X] = ${mean}`, isCorrect: true },
              {
                label: `Geometric(${cfg.p}) with E[X] = ${roundTo(1 / cfg.p, 1)}`,
                isCorrect: false,
                diagnosticBug: `Geometric waits until the 1st success with NO fixed n. Here n = ${cfg.n} is fixed upfront!`,
              },
              {
                label: `Binomial(${cfg.n}, ${cfg.p}) with E[X] = ${variance}`,
                isCorrect: false,
                diagnosticBug: `${variance} is the variance n·p·(1−p), whereas expected value is simply n·p = ${mean}!`,
              },
            ]
      );

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Binomial' : 'Applied Variation · Binomial',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: askVar ? `${variance}` : `Binomial, E[X] = ${mean}`,
        stepByStepSolution: steps,
        why: askVar ? `Var(X) = n·p·(1 − p) = ${variance}.` : `Fixed n tries → Binomial with E[X] = n·p = ${mean}.`,
      };
    },
  },

  {
    conceptId: 'prob-s2-geometric',
    stageId: 'cram-s2',
    courseId: 'probability',
    relatedItemId: 'prob-m3-p1',
    title: 'Geometric Waiting Time',
    shortTag: 'Geometric(p)',
    lesson: {
      plainEnglish:
        'Geometric(p) counts how many tries you need UNTIL your FIRST success (no fixed n!). If each try succeeds with chance p, on average you need 1/p tries. Watch wording carefully: if the problem gives the FAILURE chance q, convert to success chance p = 1 − q first!',
      formula: 'E[K] = 1 / p   |   P(K > k) = (1 − p)^k',
      symbolGlossary: [
        { symbol: 'K', meaning: 'Number of tries up to and including the 1st success.' },
        { symbol: 'p', meaning: 'Probability of SUCCESS on one try (NOT failure!).' },
        { symbol: '(1 − p)^k', meaning: 'Chance of failing k times in a row (waiting more than k tries).' },
      ],
      workedExample:
        'Each Wi-Fi packet has p = 0.25 chance of getting through → expected transmissions until 1st success = 1 / 0.25 = 4 tries.',
      examTrap: 'Exams love saying "fails with prob 0.2" and asking for tries until 1st SUCCESS — success prob is p = 0.8 (E[K] = 1.25), NOT 0.2!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const giveFailProb = tier >= 2;
      const pSuccess = rng.pick([0.1, 0.2, 0.25, 0.4, 0.8]);
      const pFail = roundTo(1 - pSuccess, 2);
      const expected = roundTo(1 / pSuccess, 2);
      const story = rng.pick(['network packets', 'sales calls', 'robot bolt pickups', 'login retries']);

      const prompt = giveFailProb
        ? `Independent ${story} FAIL with probability ${pFail} each try. You keep repeating until your FIRST success. What is the expected number of tries E[K]?`
        : `Independent ${story} SUCCEED with probability p = ${pSuccess} each try. You stop on the very first success. What is the expected number of tries E[K]?`;
      const steps = [
        giveFailProb
          ? `Convert fail prob (${pFail}) to success prob: p = 1 − ${pFail} = ${pSuccess}.`
          : `Success prob on each try is p = ${pSuccess}.`,
        `Repeating until 1st success → Geometric(p = ${pSuccess}).`,
        `Expected tries E[K] = 1 / p = 1 / ${pSuccess} = ${expected}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Geometric',
          prompt: `${prompt} Enter the exact number (e.g., 2.5).`,
          expectedNumeric: expected,
          tolerance: 0.03,
          numericPlaceholder: 'e.g., 2.5',
          canonicalAnswer: `${expected}`,
          stepByStepSolution: steps,
          why: `Success prob p = ${pSuccess} gives E[K] = 1 / ${pSuccess} = ${expected} tries.`,
        };
      }

      const wrongInvFail = roundTo(1 / pFail, 2);
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${expected} tries (1 ÷ ${pSuccess})`, isCorrect: true },
        {
          label: `${wrongInvFail} tries (1 ÷ ${pFail})`,
          isCorrect: false,
          diagnosticBug: `You plugged in the FAILURE probability (${pFail}) instead of SUCCESS probability p = ${pSuccess}!`,
        },
        {
          label: `${pSuccess} tries`,
          isCorrect: false,
          diagnosticBug: `E[K] is the reciprocal 1/p, not p itself — you must do at least 1 try!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Geometric' : 'Applied Trap · Geometric',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${expected}`,
        stepByStepSolution: steps,
        why: `Geometric(p = ${pSuccess}) has expected wait E[K] = 1/${pSuccess} = ${expected}.`,
      };
    },
  },

  {
    conceptId: 'prob-s2-poisson',
    stageId: 'cram-s2',
    courseId: 'probability',
    relatedItemId: 'prob-m4-p1',
    title: 'Poisson Window Scaling & Zero Arrivals',
    shortTag: 'Poisson(λt)',
    lesson: {
      plainEnglish:
        'A Poisson process counts random arrivals over continuous time (emails, customers, hits) at an average rate λ per hour. For ANY time window t, ALWAYS multiply first to get the expected count μ = λ·t in that window! And the chance of ZERO arrivals in window t is always e^(−μ) — identical to waiting more than t for the 1st arrival.',
      formula: 'μ = λ·t   |   P(N(t) = 0) = P(T₁ > t) = e^(−λt)',
      symbolGlossary: [
        { symbol: 'λ', meaning: 'Arrival rate per 1 unit of time (e.g. per hour).' },
        { symbol: 't', meaning: 'Length of your window in the SAME time units as λ.' },
        { symbol: 'μ = λt', meaning: 'Expected count AND variance inside window t.' },
      ],
      workedExample:
        'Rate λ = 6 calls/hour. In 20 minutes (t = 1/3 hr), expected count μ = 6 × (1/3) = 2 calls, and P(0 calls) = e^(−2).',
      examTrap: 'Never mix minutes with per-hour rates! Convert 15 min → 1/4 hr, 20 min → 1/3 hr, 30 min → 1/2 hr before multiplying.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const win = rng.pick([
        { label: '10 minutes', frac: 1 / 6, rateMult: 6 },
        { label: '15 minutes', frac: 1 / 4, rateMult: 4 },
        { label: '20 minutes', frac: 1 / 3, rateMult: 3 },
        { label: '30 minutes', frac: 1 / 2, rateMult: 2 },
      ]);
      const mu = rng.int(1, 5);
      const lambda = mu * win.rateMult;
      const story = rng.pick(['customers', 'support tickets', 'server pings', 'deliveries']);

      const prompt = `Random ${story} arrive as a Poisson process at an average rate of λ = ${lambda} per hour. What is the expected count μ in a ${win.label} window (and the exponent in P(0 arrivals) = e^(−μ))?`;
      const steps = [
        `Convert ${win.label} to hours: t = 1/${win.rateMult} hour.`,
        `Scale the rate to match the window: μ = λ·t = ${lambda} × (1/${win.rateMult}) = ${mu}.`,
        `So E[N(t)] = Var(N(t)) = ${mu}, and P(0 arrivals) = e^(−${mu}).`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Poisson μ = λt',
          prompt: `${prompt} Enter μ as a number.`,
          expectedNumeric: mu,
          tolerance: 0.02,
          numericPlaceholder: 'e.g., 2',
          canonicalAnswer: `μ = ${mu}`,
          stepByStepSolution: steps,
          why: `Always match units: ${lambda}/hr × (1/${win.rateMult} hr) = ${mu}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `μ = ${mu} (so P(0) = e^(−${mu}))`, isCorrect: true },
        {
          label: `μ = ${lambda} (the hourly rate stays unchanged)`,
          isCorrect: false,
          diagnosticBug: `You forgot to scale λ = ${lambda}/hr down to the ${win.label} window!`,
        },
        {
          label: `μ = ${lambda * (60 / win.rateMult)} (multiplying by minutes directly)`,
          isCorrect: false,
          diagnosticBug: `Unit mismatch! You multiplied a per-HOUR rate by MINUTES instead of fraction of an hour.`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Poisson Scaling' : 'Applied Variation · Poisson Scaling',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `μ = ${mu}`,
        stepByStepSolution: steps,
        why: `${win.label} is 1/${win.rateMult} hour → μ = ${lambda}/${win.rateMult} = ${mu}.`,
      };
    },
  },

  {
    conceptId: 'prob-s2-normal-z-exp',
    stageId: 'cram-s2',
    courseId: 'probability',
    relatedItemId: 'prob-m4-p3',
    title: 'Normal N(μ, σ²) Z-Score & Memoryless Exp',
    shortTag: 'Normal z & Exp',
    lesson: {
      plainEnglish:
        'In Normal notation N(μ, σ²), the SECOND number is VARIANCE (σ²), NOT standard deviation (σ)! Always take the square root first: σ = √(σ²), then compute z = (x − μ) / σ. Also remember: Exponential waiting times are MEMORYLESS — past waiting never makes the next arrival "due."',
      formula: 'z = (x − μ) / σ   where σ = √(σ²)',
      symbolGlossary: [
        { symbol: 'μ', meaning: 'Center (mean) of the bell curve.' },
        { symbol: 'σ²', meaning: 'Variance — squared spread! Take √σ² to get standard deviation σ.' },
        { symbol: 'z', meaning: 'How many standard deviations x sits above (or below) the mean μ.' },
      ],
      workedExample:
        'For N(μ = 50, σ² = 25), σ = √25 = 5. Score x = 60 has z = (60 − 50)/5 = +2.0.',
      examTrap: 'Dividing (x − μ) by σ² (25) instead of σ (5) is the #1 bell-curve exam blunder!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const sigma = rng.pick([2, 3, 4, 5, 6, 8]);
      const variance = sigma * sigma;
      const mu = rng.pick([10, 20, 50, 70, 100]);
      const zTrue = rng.pick([-2, -1.5, -1, 1, 1.5, 2, 2.5, 3]);
      const x = roundTo(mu + zTrue * sigma, 1);

      const prompt = `A measurement follows Normal N(μ = ${mu}, σ² = ${variance}). What is the standardized z-score for x = ${x}?`;
      const steps = [
        `Read N(μ = ${mu}, σ² = ${variance}) carefully: variance is σ² = ${variance}, so standard deviation σ = √${variance} = ${sigma}.`,
        `Subtract the mean: x − μ = ${x} − ${mu} = ${roundTo(x - mu, 1)}.`,
        `Divide by σ = ${sigma}: z = ${roundTo(x - mu, 1)} / ${sigma} = ${zTrue}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Normal Z-Score',
          prompt: `${prompt} Enter z as a number (include minus sign if negative).`,
          expectedNumeric: zTrue,
          tolerance: 0.02,
          numericPlaceholder: 'e.g., 2.0',
          canonicalAnswer: `z = ${zTrue}`,
          stepByStepSolution: steps,
          why: `σ = √${variance} = ${sigma}, so z = (${x} − ${mu}) / ${sigma} = ${zTrue}.`,
        };
      }

      const wrongDivVar = roundTo((x - mu) / variance, 3);
      const wrongSign = -zTrue;
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `z = ${zTrue} (dividing by σ = √${variance} = ${sigma})`, isCorrect: true },
        {
          label: `z = ${wrongDivVar} (dividing by ${variance})`,
          isCorrect: false,
          diagnosticBug: `Classic N(μ, σ²) trap! ${variance} is VARIANCE — you must take √${variance} = ${sigma} first!`,
        },
        {
          label: `z = ${wrongSign} (flipped sign μ − x)`,
          isCorrect: false,
          diagnosticBug: `Sign flipped! Always compute (x − μ), not (μ − x).`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Normal Z-Score' : 'Applied Trap · Normal Z-Score',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `z = ${zTrue}`,
        stepByStepSolution: steps,
        why: `Always take √(σ²) = ${sigma} before dividing: z = (${x} − ${mu})/${sigma} = ${zTrue}.`,
      };
    },
  },
];
