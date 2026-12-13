import type { MathVisualizerKind } from '../../../types/course';

export interface FormulaDecoderToken {
  readonly symbol: string;
  readonly label: string;
  readonly meaning: string;
  readonly examTrap: string;
}

export interface GuidedStageLessonSpec {
  readonly stageId: string;
  readonly stageNumber: number;
  readonly title: string;
  readonly visualizerKind: MathVisualizerKind;
  readonly visualizerTabs?: ReadonlyArray<{
    readonly kind: MathVisualizerKind;
    readonly label: string;
  }>;
  readonly intuitionPrimer?: {
    readonly coreIdea: string;
    readonly quickLegend?: ReadonlyArray<{
      readonly symbol: string;
      readonly meaning: string;
    }>;
    readonly sandboxGuide: string;
  };
  readonly predictPrompt: string;
  readonly predictChoices: ReadonlyArray<{ readonly id: string; readonly label: string }>;
  readonly correctPredictId: string;
  readonly intuitionReveal: string;
  readonly formulaId: string;
  readonly formulaFallback: string;
  readonly decoderTokens: readonly FormulaDecoderToken[];
  readonly fadedExample: {
    readonly title: string;
    readonly scenario: string;
    readonly givenSteps: readonly string[];
    readonly fadedPrompt: string;
    readonly placeholder: string;
    readonly expected: number;
    readonly tolerance: number;
    readonly canonicalAnswer: string;
    readonly explanation: string;
  };
}

export interface DistributionBlitzItem {
  readonly id: string;
  readonly prompt: string;
  readonly correctModel: string;
  readonly choices: readonly string[];
  readonly cueWords: readonly string[];
  readonly formulaId: string;
  readonly formulaFallback: string;
  readonly why: string;
}

export const GUIDED_STAGE_LESSONS: Readonly<Record<string, GuidedStageLessonSpec>> = {
  'cram-s1': {
    stageId: 'cram-s1',
    stageNumber: 1,
    title: 'Foundations: Bayes & Counting',
    visualizerKind: 'bayes-tree',
    intuitionPrimer: {
      coreIdea:
        'Imagine a rare disease that only 1 in 100 people actually have. Even a very accurate test makes occasional mistakes on healthy people. Because there are 99 times more healthy people than sick people, those rare false alarms easily outnumber the real cases — so getting a positive test often still means you are healthy!',
      quickLegend: [
        { symbol: 'P(Sick | +)', meaning: 'posterior probability: chance you are sick GIVEN a positive test ("|" = "given"; P(+ | Sick) is the likelihood)' },
        { symbol: 'D vs. ¬D', meaning: 'D = has the condition; ¬D (or Dᶜ) = complement ("not D", healthy)' },
        { symbol: 'Prior', meaning: 'starting rarity P(D) before taking any test' },
      ],
      sandboxGuide:
        'Click "Rare Disease (1%)" below. Start with 1,000 people on the left, then look at the bar on the right: once you keep ONLY positive tests, ~50 false alarms swamp the ~10 real cases.',
    },
    predictPrompt:
      'A rare flaw occurs in 1% of chips. A scanner catches 99% of bad chips, but falsely flags 5% of good chips. If a chip is flagged, is P(Bad | Flagged) closest to:',
    predictChoices: [
      { id: 'a', label: 'About 95% — the scanner is 99% accurate' },
      { id: 'b', label: 'About 50% — half real, half false alarm' },
      { id: 'c', label: 'About 17% — false alarms outnumber rare flaws' },
    ],
    correctPredictId: 'c',
    intuitionReveal:
      'Out of 10,000 chips, ~100 are bad (99 flagged) while ~9,900 are good (~495 falsely flagged). So 99 / (99 + 495) ≈ 16.7% — base rates dominate!',
    formulaId: 'm1-f3',
    formulaFallback: 'P(A_i | B) = P(B | A_i) P(A_i) / sum_j P(B | A_j) P(A_j)',
    decoderTokens: [
      {
        symbol: 'P(A_i | B)',
        label: 'Posterior',
        meaning: 'Updated probability of cause A_i AFTER observing evidence B.',
        examTrap: 'Never swap P(A | B) with P(B | A) — that is the Prosecutor’s Fallacy.',
      },
      {
        symbol: 'P(B | A_i)',
        label: 'Likelihood',
        meaning: 'How likely evidence B is if cause A_i is true (e.g. test sensitivity).',
        examTrap: 'Exams give you this number directly; it is NOT the final answer.',
      },
      {
        symbol: 'P(A_i)',
        label: 'Prior',
        meaning: 'Base-rate probability of cause A_i before seeing any evidence.',
        examTrap: 'Forgetting to multiply by a tiny base rate inflates the answer 5×–10×.',
      },
      {
        symbol: 'Σ P(B|A_j)P(A_j)',
        label: 'Total P(B)',
        meaning: 'Law of Total Probability summing EVERY path that leads to evidence B.',
        examTrap: 'Always include BOTH true-positive AND false-positive branches in the denominator.',
      },
    ],
    fadedExample: {
      title: 'Quick Faded Bayes Update',
      scenario: 'Factory A makes 40% of bolts (5% defective); Factory B makes 60% (2% defective). You pick a defective bolt. Find P(Factory A | Defective).',
      givenSteps: [
        'True-path numerator: P(Def | A)·P(A) = 0.05 × 0.40 = 0.020.',
        'Other-path branch: P(Def | B)·P(B) = 0.02 × 0.60 = 0.012, so P(Def) = 0.020 + 0.012 = 0.032.',
      ],
      fadedPrompt: 'Now finish Step 3: compute P(A | Def) = 0.020 / 0.032 (enter decimal or fraction):',
      placeholder: 'e.g. 0.50 or 5/8',
      expected: 0.625,
      tolerance: 0.005,
      canonicalAnswer: '0.020 / 0.032 = 5/8 = 0.625',
      explanation: 'Dividing Factory A’s defective share (0.020) by total defective probability (0.032) gives 0.625 (62.5%).',
    },
  },
  'cram-s2': {
    stageId: 'cram-s2',
    stageNumber: 2,
    title: 'Core Discrete & Continuous Models',
    visualizerKind: 'continuous-curves',
    visualizerTabs: [
      { kind: 'continuous-curves', label: 'Exponential & Normal' },
      { kind: 'binomial-poisson', label: 'Binomial vs. Poisson' },
      { kind: 'discrete-cdf-steps', label: 'Discrete PMF/CDF' },
    ],
    intuitionPrimer: {
      coreIdea:
        'Picture random emails popping into your inbox at a steady average speed — say 2 per minute, with no schedule. You can ask two questions about the exact same stream: "How many arrive in the next 5 minutes?" (a whole-number count, called Poisson) or "How long do I wait until the very next one?" (a continuous wait time, called Exponential). Waiting 5 minutes with zero emails is the exact same event as the first email taking more than 5 minutes!',
      quickLegend: [
        { symbol: 'λ (lambda)', meaning: 'average speed of arrivals (e.g., 2 emails per minute)' },
        { symbol: 'Poisson', meaning: 'counts HOW MANY random events happen in a fixed time window' },
        { symbol: 'Exponential', meaning: 'measures HOW LONG you wait until the next event (memoryless)' },
      ],
      sandboxGuide:
        'Drag the arrival speed λ faster and slower below: green shaded area = chance an arrival happens BEFORE your cutoff time; amber area = chance you are still waiting.',
    },
    predictPrompt:
      'Requests arrive as a Poisson process at λ = 2/min. You already waited 3 minutes with zero arrivals. How does the expected remaining wait compare to a fresh start?',
    predictChoices: [
      { id: 'a', label: 'Shorter — an arrival is "overdue" now' },
      { id: 'b', label: 'Identical — Exponential waiting times are memoryless' },
      { id: 'c', label: 'Longer — the rate must have slowed down' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'Exponential (and discrete Geometric) waiting times are strictly memoryless: P(T > s + t | T > s) = P(T > t). Past waiting never makes an arrival "due".',
    formulaId: 'm4-f3',
    formulaFallback: 'P(N(t) = k) = e^{-λt} (λt)^k / k!',
    decoderTokens: [
      {
        symbol: 'λt',
        label: 'Mean Count μ',
        meaning: 'Expected arrivals in window t (rate λ times duration t).',
        examTrap: 'Exams often give λ per minute and ask about a 5-minute window — always scale μ = λt!',
      },
      {
        symbol: 'k',
        label: 'Event Count',
        meaning: 'Exact integer number of arrivals (0, 1, 2, ...).',
        examTrap: 'For "at least 1", use the complement 1 − P(N = 0) = 1 − e^{-λt}.',
      },
      {
        symbol: 'e^{-λt}',
        label: 'Zero-Arrival Prob',
        meaning: 'Probability of 0 arrivals in [0, t] — identically P(T₁ > t) for Exponential!',
        examTrap: 'Poisson(0 in t) = Exponential(wait > t) is the #1 Poisson–Exponential bridge.',
      },
      {
        symbol: 'Φ(z)',
        label: 'Standard Normal CDF',
        meaning: 'Area left of z = (x − μ) / σ under N(0, 1).',
        examTrap: 'Always divide by σ (std dev), NEVER by σ² (variance)!',
      },
    ],
    fadedExample: {
      title: 'Poisson Window Scaling',
      scenario: 'Emails arrive as a Poisson process at λ = 0.5 per minute. Find P(at least 1 email in 4 minutes).',
      givenSteps: [
        'Scale the rate to the 4-minute window: μ = λt = 0.5 × 4 = 2.',
        'Compute the zero-arrival complement: P(N = 0) = e^{-2} ≈ 0.1353.',
      ],
      fadedPrompt: 'Now finish Step 3: compute P(N ≥ 1) = 1 − e^{-2} (enter 1 - exp(-2) or decimal):',
      placeholder: 'e.g. 0.75 or 1 - exp(-2)',
      expected: 1 - Math.exp(-2),
      tolerance: 0.005,
      canonicalAnswer: '1 − e⁻² ≈ 0.8647',
      explanation: 'Using the complement 1 − P(N = 0) avoids summing infinitely many terms k = 1, 2, 3, ...',
    },
  },
  'cram-s3': {
    stageId: 'cram-s3',
    stageNumber: 3,
    title: 'Joint PDFs, Covariance & Tower Law',
    visualizerKind: 'correlation-sum',
    visualizerTabs: [
      { kind: 'correlation-sum', label: 'Covariance & Var(X+Y)' },
      { kind: 'bivariate-support', label: '2D Triangle Support' },
      { kind: 'derived-tower', label: 'Tower & Jensen' },
    ],
    intuitionPrimer: {
      coreIdea:
        'When you add two random quantities together (like two stocks in a portfolio), their combined swing depends on whether they move in sync. If they rise and fall together, swings amplify each other; if one rises when the other drops, they cancel out and calm the total down! Watch out: zero linear tilt (correlation = 0) only means no straight-line pattern — a U-shaped curve can still link them 100%.',
      quickLegend: [
        { symbol: 'ρ (rho)', meaning: 'correlation coefficient: how strongly two numbers tilt together (−1 opposite, 0 flat, +1 in sync)' },
        { symbol: 'σ (sigma)', meaning: 'standard deviation: typical spread ("swing size") around the average' },
        { symbol: 'Var = σ²', meaning: 'variance (squared spread) — variances add cleanly, standard deviations do not' },
      ],
      sandboxGuide:
        'Drag Correlation ρ from −0.9 to +0.9 below: watch the dot cloud tilt on the left while the green total bell curve stretches wider (more risk) or pinches narrower (cancellations) on the right.',
    },
    predictPrompt:
      'If Cov(X, Y) = 0 for two random variables X and Y, are X and Y guaranteed to be independent?',
    predictChoices: [
      { id: 'a', label: 'Yes — zero covariance always implies independence' },
      { id: 'b', label: 'No — only for Jointly Gaussian RVs; nonlinear dependence can have Cov = 0' },
      { id: 'c', label: 'Only if E[X] = E[Y] = 0' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'Classic example: X ~ Uniform(-1, 1) and Y = X². Clearly Y is completely determined by X, yet Cov(X, Y) = E[X³] = 0! Uncorrelated ⇏ Independent (except Jointly Gaussian).',
    formulaId: 'm6-f3',
    formulaFallback: 'Var(X + Y) = Var(X) + Var(Y) + 2 Cov(X, Y)',
    decoderTokens: [
      {
        symbol: 'Var(X) + Var(Y)',
        label: 'Independent Sum',
        meaning: 'Baseline sum of variances if X and Y were uncorrelated.',
        examTrap: 'Std deviations NEVER add linearly: σ(X+Y) ≠ σ_X + σ_Y!',
      },
      {
        symbol: '+ 2 Cov(X, Y)',
        label: 'Cross-Term',
        meaning: 'Captures how X and Y move together; equals 2ρ σ_X σ_Y.',
        examTrap: 'For Var(aX + bY), coefficients square on variances (a², b²) and multiply on cross-term (2ab).',
      },
      {
        symbol: 'E[E[Y|X]]',
        label: 'Tower Law',
        meaning: 'Iterated expectation: average Y inside each X-slice, then average over X.',
        examTrap: 'For Var(Y), remember BOTH terms of EVE’s Law: E[Var(Y|X)] + Var(E[Y|X]).',
      },
      {
        symbol: '∬ f(x,y) dx dy',
        label: '2D Support',
        meaning: 'Integrate over the exact region (e.g. triangle 0 ≤ y ≤ x ≤ 1), not a full box.',
        examTrap: 'Sketch the boundary lines first — wrong limits on triangles are the #1 M5 error.',
      },
    ],
    fadedExample: {
      title: 'Correlated Sum Variance → Std Dev',
      scenario: 'Let σ_X = 3, σ_Y = 4, and correlation ρ = 0.5. Find the standard deviation σ(X + Y).',
      givenSteps: [
        'Compute Cov(X, Y) = ρ·σ_X·σ_Y = 0.5 × 3 × 4 = 6.',
        'Compute Var(X + Y) = 3² + 4² + 2(6) = 9 + 16 + 12 = 37.',
      ],
      fadedPrompt: 'Now finish Step 3: take the square root to get σ(X + Y) = sqrt(37):',
      placeholder: 'e.g. sqrt(37) or 6.08',
      expected: Math.sqrt(37),
      tolerance: 0.05,
      canonicalAnswer: '√37 ≈ 6.0828',
      explanation: 'Always check whether the exam asks for Var(X+Y) = 37 or σ(X+Y) = √37 ≈ 6.08!',
    },
  },
  'cram-s4': {
    stageId: 'cram-s4',
    stageNumber: 4,
    title: 'LMMSE, CLT & Markov Chains',
    visualizerKind: 'lln-clt-bounds',
    visualizerTabs: [
      { kind: 'lln-clt-bounds', label: 'CLT & Chebyshev' },
      { kind: 'random-vector-mmse', label: 'Linear MMSE' },
      { kind: 'markov-powers', label: 'Markov Steady State' },
    ],
    intuitionPrimer: {
      coreIdea:
        'Three big real-world superpowers live here: (1) Averaging more independent measurements shrinks noise like 1/√n and turns almost any sum into a smooth bell curve (CLT); (2) Linear MMSE draws the single best straight prediction line through noisy data; (3) Markov chains model systems that hop between states (like Sunny/Rainy or Idle/Busy) until they settle into stable long-run percentages.',
      quickLegend: [
        { symbol: 'CLT', meaning: 'Central Limit Theorem — sums of many random pieces look like a bell curve' },
        { symbol: 'MMSE', meaning: 'best straight-line guess of an unknown score from a clue you observed' },
        { symbol: 'π (pi)', meaning: 'long-run percentage of time a system spends in each state' },
      ],
      sandboxGuide:
        'Slide Sample Size n up in the first tab to watch measurement error shrink, then flip to Linear MMSE and Markov Steady State to see each idea visually.',
    },
    predictPrompt:
      'When approximating a discrete Binomial sum P(S_30 ≤ 18) with the continuous Central Limit Theorem, why do we evaluate Φ at 18.5 instead of 18?',
    predictChoices: [
      { id: 'a', label: 'To include the upper half of the discrete histogram bar centered at 18' },
      { id: 'b', label: 'Because Binomial always has p = 0.5' },
      { id: 'c', label: 'It is optional and barely changes the probability' },
    ],
    correctPredictId: 'a',
    intuitionReveal:
      'Each integer k occupies [k − 0.5, k + 0.5] on the continuous axis. Skipping +0.5 clips half the bar at k = 18 and creates a ~3.6% error!',
    formulaId: 'm8-f5',
    formulaFallback: 'a^* = C_{XX}^{-1} c_{XY}, \\quad \\text{MSE}^* = \\sigma_Y^2 - c_{XY}^T a^*',
    decoderTokens: [
      {
        symbol: 'C_{XX}^{-1} c_{XY}',
        label: 'Optimal Weights a*',
        meaning: 'Linear MMSE weights solving the orthogonality condition C_XX a = c_XY.',
        examTrap: 'Scalar case reduces to a = Cov(X,Y) / Var(X) = ρ (σ_Y / σ_X).',
      },
      {
        symbol: 'σ_Y² − c^T a*',
        label: 'Minimum MSE*',
        meaning: 'Residual prediction error after subtracting the variance explained by X.',
        examTrap: 'Scalar case: MSE* = σ_Y² (1 − ρ²). Always ≤ σ_Y²!',
      },
      {
        symbol: 'π P = π',
        label: 'Markov Balance',
        meaning: 'Stationary distribution invariant under one transition step, plus Σ π_i = 1.',
        examTrap: 'Rows of P sum to 1, so π is a LEFT eigenvector (π P = π), not P π = π.',
      },
      {
        symbol: '±0.5',
        label: 'Continuity Fix',
        meaning: 'Half-unit shift when applying continuous CLT to integer sums.',
        examTrap: 'P(S ≤ k) uses k + 0.5; P(S ≥ k) uses k − 0.5.',
      },
    ],
    fadedExample: {
      title: '2-State Markov Steady State',
      scenario: 'A server transitions Up→Down with prob 0.2 and Down→Up with prob 0.6. Find steady-state π_Up.',
      givenSteps: [
        'Use 2-state detailed balance: π_Up · P(Up→Down) = π_Down · P(Down→Up) ⇒ 0.2 π_Up = 0.6 π_Down.',
        'Substitute π_Down = 1 − π_Up: 0.2 π_Up = 0.6(1 − π_Up) ⇒ 0.8 π_Up = 0.6.',
      ],
      fadedPrompt: 'Now finish Step 3: solve for π_Up = 0.6 / 0.8:',
      placeholder: 'e.g. 0.75 or 3/4',
      expected: 0.75,
      tolerance: 0.005,
      canonicalAnswer: '0.6 / 0.8 = 0.75 (75%)',
      explanation: 'For any 2-state chain with leaving rates α and β, π₁ = β / (α + β) = 0.6 / (0.2 + 0.6) = 0.75.',
    },
  },
  'cram-s5': {
    stageId: 'cram-s5',
    stageNumber: 5,
    title: 'Exam Simulation & Trap Blitz',
    visualizerKind: 'markov-powers',
    visualizerTabs: [
      { kind: 'markov-powers', label: 'Markov Chains' },
      { kind: 'lln-clt-bounds', label: 'Chebyshev & CLT' },
      { kind: 'bayes-tree', label: 'Bayes Area' },
    ],
    intuitionPrimer: {
      coreIdea:
        'Real exams mix every topic together with no chapter labels. Before writing a single number, spend 15 seconds spotting the story type: updating odds after a clue or test → Bayes; waiting for the 1st event → Geometric or Exponential; safety bound with no bell-curve info → Chebyshev; long-run state percentages → Markov Chain.',
      quickLegend: [
        { symbol: '"Given / flagged"', meaning: 'update your odds using Bayes’ Rule' },
        { symbol: '"Until 1st / rate"', meaning: 'waiting time (Exponential) or arrival count (Poisson)' },
        { symbol: '"Long-run share"', meaning: 'Markov steady-state balance (inflow = outflow)' },
      ],
      sandboxGuide:
        'Flip through the 3 tabs below (Markov Chains, Chebyshev & CLT, Bayes Area) to refresh the visual picture behind each exam story type.',
    },
    predictPrompt:
      'In a real exam with NO chapter headers, what is the single highest-ROI first step before writing any numbers?',
    predictChoices: [
      { id: 'a', label: 'Start integrating or plugging numbers into the first formula you remember' },
      { id: 'b', label: 'Identify discrete vs continuous + cue words to lock the exact model/theorem' },
      { id: 'c', label: 'Always assume Gaussian approximation' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      '80% of exam mistakes happen in the first 15 seconds (picking the wrong distribution or flipping a conditional). Lock the model first using the Decision Tree cues!',
    formulaId: 'm10-f2',
    formulaFallback: '\\pi P = \\pi, \\quad \\sum_i \\pi_i = 1',
    decoderTokens: [
      {
        symbol: 'Given / If',
        label: 'Bayes Cue',
        meaning: 'Signals conditional probability or updating a prior with evidence.',
        examTrap: 'Always write down WHICH event is after the vertical bar "|".',
      },
      {
        symbol: 'First / Until',
        label: 'Waiting Cue',
        meaning: 'Geometric (discrete trials) or Exponential/Erlang (continuous time).',
        examTrap: 'Check whether it asks for 1st arrival (Exponential) or k-th arrival (Erlang).',
      },
      {
        symbol: 'Rate λ',
        label: 'Poisson Cue',
        meaning: 'Counting arrivals in a fixed interval t with parameter μ = λt.',
        examTrap: 'Counts in fixed time = Poisson; time until arrival = Exponential/Erlang.',
      },
      {
        symbol: 'Long-run / Steady',
        label: 'Markov Cue',
        meaning: 'Solve π P = π with Σ π_i = 1 for irreducible aperiodic chains.',
        examTrap: 'Check for absorbing states before assuming a unique stationary vector!',
      },
    ],
    fadedExample: {
      title: 'Rapid Sanity Check: Chebyshev Bound',
      scenario: 'A dataset has μ = 50 and σ = 5 (unknown distribution). Using Chebyshev’s inequality, what is the upper bound on P(|X − 50| ≥ 15)?',
      givenSteps: [
        'Find how many standard deviations away c = 15 is: k = c / σ = 15 / 5 = 3.',
        'Chebyshev’s inequality states P(|X − μ| ≥ kσ) ≤ 1 / k².',
      ],
      fadedPrompt: 'Now finish Step 3: compute 1 / 3² (enter fraction 1/9 or decimal):',
      placeholder: 'e.g. 1/9 or 0.1111',
      expected: 1 / 9,
      tolerance: 0.005,
      canonicalAnswer: '1/9 ≈ 0.1111',
      explanation: 'Chebyshev works for ANY distribution with finite variance — no Gaussian assumption needed!',
    },
  },
};

export const DISTRIBUTION_BLITZ_ITEMS: readonly DistributionBlitzItem[] = [
  {
    id: 'blitz-bayes',
    prompt: 'A sensor has 98% sensitivity and 4% false alarm rate; 0.5% of parts are faulty. Given an alarm, find the probability the part is faulty.',
    correctModel: 'Bayes’ Theorem',
    choices: ['Bayes’ Theorem', 'Binomial', 'Poisson', 'CLT'],
    cueWords: ['sensitivity', 'false alarm', 'Given an alarm'],
    formulaId: 'm1-f3',
    formulaFallback: 'P(A|B) = P(B|A)P(A) / P(B)',
    why: '"Given an alarm" + prior base rate + sensitivity/false-alarm rates is a textbook Bayes posterior update.',
  },
  {
    id: 'blitz-binomial',
    prompt: 'Each of 12 independent packets is corrupted with probability 0.1. Find the probability that exactly 3 packets are corrupted.',
    correctModel: 'Binomial',
    choices: ['Binomial', 'Geometric', 'Poisson', 'Exponential'],
    cueWords: ['12 independent', 'probability 0.1', 'exactly 3'],
    formulaId: 'm3-f3',
    formulaFallback: 'P(X=k) = C(n,k) p^k (1-p)^{n-k}',
    why: 'Fixed n = 12 independent Bernoulli trials counting exact successes k = 3 ⇒ Binomial(12, 0.1).',
  },
  {
    id: 'blitz-poisson',
    prompt: 'Cars pass a toll booth at an average rate of 4 per minute. Find the probability that exactly 6 cars pass in the next 2 minutes.',
    correctModel: 'Poisson',
    choices: ['Poisson', 'Exponential', 'Binomial', 'Erlang'],
    cueWords: ['average rate', 'exactly 6', 'next 2 minutes'],
    formulaId: 'm4-f3',
    formulaFallback: 'P(N(t)=k) = e^{-λt}(λt)^k / k!',
    why: 'Counting random arrivals in a fixed time window (t = 2 min, μ = λt = 8) ⇒ Poisson.',
  },
  {
    id: 'blitz-geometric',
    prompt: 'You repeatedly ping a noisy server (success probability 0.2 per try) until the first acknowledgment arrives. Find the expected number of pings.',
    correctModel: 'Geometric',
    choices: ['Geometric', 'Binomial', 'Exponential', 'Poisson'],
    cueWords: ['repeatedly', 'until the first', 'per try'],
    formulaId: 'm3-f4',
    formulaFallback: 'P(K=k) = (1-p)^{k-1} p, E[K] = 1/p',
    why: 'Discrete trials repeated until the FIRST success ⇒ Geometric(p = 0.2), E[K] = 1/p = 5.',
  },
  {
    id: 'blitz-exponential',
    prompt: 'A component fails at a constant hazard rate λ = 0.02/hour. Given it survived 50 hours, find the probability it lasts at least 30 more hours.',
    correctModel: 'Exponential',
    choices: ['Exponential', 'Erlang', 'Gaussian', 'Poisson'],
    cueWords: ['constant hazard rate', 'survived 50 hours', 'at least 30 more'],
    formulaId: 'm4-f2',
    formulaFallback: 'P(T > s+t | T > s) = e^{-λt}',
    why: 'Continuous waiting time with constant rate / memorylessness ⇒ Exponential(λ).',
  },
  {
    id: 'blitz-erlang',
    prompt: 'Jobs arrive as a Poisson process at λ = 3/hour. Find the probability that the 4th job arrives within 2 hours.',
    correctModel: 'Erlang',
    choices: ['Erlang', 'Exponential', 'Geometric', 'CLT'],
    cueWords: ['Poisson process', '4th job arrives', 'within 2 hours'],
    formulaId: 'm4-f4',
    formulaFallback: 'P(S_k ≤ t) = P(N(t) ≥ k)',
    why: 'Continuous waiting time until the k-th (k = 4) Poisson arrival ⇒ Erlang(k, λ) via Poisson duality.',
  },
  {
    id: 'blitz-joint-pdf',
    prompt: 'Continuous random variables (X, Y) have joint density f(x, y) = 8xy on the triangle 0 ≤ y ≤ x ≤ 1. Find P(Y ≤ 0.5).',
    correctModel: 'Joint PDF Integration',
    choices: ['Joint PDF Integration', 'LMMSE', 'Tower / EVE', 'CLT'],
    cueWords: ['joint density', 'triangle 0 ≤ y ≤ x ≤ 1'],
    formulaId: 'm5-f2',
    formulaFallback: 'P((X,Y) ∈ A) = ∬_A f_{X,Y}(x,y) dx dy',
    why: '2D continuous density over a coupled region requires double integration over the sketched support.',
  },
  {
    id: 'blitz-tower',
    prompt: 'A server receives a random number N ~ Poisson(5) of jobs, and each job takes independent time T_i with mean 2s. Find the overall expected total time.',
    correctModel: 'Tower / EVE Law',
    choices: ['Tower / EVE Law', 'Bayes’ Theorem', 'Markov Chain', 'LMMSE'],
    cueWords: ['random number N', 'each job', 'overall expected'],
    formulaId: 'm7-f3',
    formulaFallback: 'E[Y] = E[E[Y|N]]',
    why: 'Random sum / hierarchical 2-stage model ⇒ condition on N and apply Tower Law E[E[Y|N]].',
  },
  {
    id: 'blitz-lmmse',
    prompt: 'Given covariance matrix C_XX and cross-covariance vector c_XY, find the optimal linear predictor coefficients a* that minimize E[(Y − aᵀX)²].',
    correctModel: 'LMMSE',
    choices: ['LMMSE', 'Covariance Sum', 'Markov Chain', 'Joint PDF Integration'],
    cueWords: ['covariance matrix', 'optimal linear predictor', 'minimize E[(Y − aᵀX)²]'],
    formulaId: 'm8-f5',
    formulaFallback: 'a^* = C_{XX}^{-1} c_{XY}',
    why: 'Minimizing mean-squared error with a linear combination of observations ⇒ LMMSE.',
  },
  {
    id: 'blitz-clt',
    prompt: 'You sum 64 i.i.d. measurements (each with μ = 10, σ = 4). Approximate the probability that the sample mean exceeds 11.',
    correctModel: 'CLT',
    choices: ['CLT', 'Chebyshev Bound', 'Binomial', 'LMMSE'],
    cueWords: ['sum 64 i.i.d.', 'Approximate', 'sample mean exceeds'],
    formulaId: 'm9-f4',
    formulaFallback: 'Z = (X̄_n − μ) / (σ / √n) ≈ N(0, 1)',
    why: 'Approximating the probability of a sum/average of many i.i.d. RVs with known μ, σ ⇒ CLT.',
  },
  {
    id: 'blitz-markov',
    prompt: 'A 3-state router switches between Idle, Busy, and Congested each second according to transition matrix P. Find the long-run fraction of time in Busy.',
    correctModel: 'Markov Chain',
    choices: ['Markov Chain', 'Poisson', 'Bayes’ Theorem', 'Tower / EVE Law'],
    cueWords: ['3-state', 'transition matrix P', 'long-run fraction'],
    formulaId: 'm10-f2',
    formulaFallback: 'π P = π, Σ π_i = 1',
    why: 'Discrete-time state transitions + "long-run fraction" ⇒ Markov Chain stationary distribution π P = π.',
  },
  {
    id: 'blitz-cov-sum',
    prompt: 'Two portfolio assets have standard deviations σ_X = 6, σ_Y = 8, and correlation ρ = −0.25. Find the standard deviation of X + Y.',
    correctModel: 'Covariance Sum',
    choices: ['Covariance Sum', 'LMMSE', 'CLT', 'Joint PDF Integration'],
    cueWords: ['standard deviations', 'correlation ρ', 'X + Y'],
    formulaId: 'm6-f3',
    formulaFallback: 'Var(X+Y) = σ_X² + σ_Y² + 2ρσ_Xσ_Y',
    why: 'Variance/std-dev of a correlated linear combination ⇒ Var(X+Y) = σ_X² + σ_Y² + 2ρσ_Xσ_Y.',
  },
];
