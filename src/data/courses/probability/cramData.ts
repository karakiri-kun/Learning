/**
 * Curated 1-Day Exam Cram data for Probability & Stochastics (ENCE605020):
 * 1. The 5-Stage 8-Hour Survival Spine compressing all 10 modules (M1–M10)
 * 2. The Interactive Distribution & Theorem Decision Tree (15 leaf outcomes)
 */

export interface CramStageAnchor {
  readonly moduleId: string;
  readonly itemId: string;
  readonly kind: 'problem' | 'trap';
  readonly label: string;
}

export interface ProbabilityCramStage {
  readonly id: string;
  readonly stageNumber: number;
  readonly timeWindow: string;
  readonly durationMinutes: number;
  readonly title: string;
  readonly moduleIds: readonly string[];
  readonly mentalModel: string;
  readonly keyFormulaId: string;
  readonly keyFormulaFallback: string;
  readonly anchors: readonly CramStageAnchor[];
  readonly examTrapIds: readonly string[];
}

export interface DecisionTreeBranch {
  readonly label: string;
  readonly hint: string;
  readonly nextNodeId: string;
}

export interface DecisionTreeQuestionNode {
  readonly kind: 'question';
  readonly id: string;
  readonly prompt: string;
  readonly helper: string;
  readonly branches: readonly DecisionTreeBranch[];
}

export interface DecisionTreeLeafNode {
  readonly kind: 'leaf';
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly cueWords: readonly string[];
  readonly formulaId: string;
  readonly formulaFallback: string;
  readonly trapWarning: string;
  readonly practiceModuleId: string;
  readonly practiceItemId: string;
  readonly practiceKind: 'problem' | 'trap';
  readonly practiceLabel: string;
}

export type DecisionTreeNode = DecisionTreeQuestionNode | DecisionTreeLeafNode;

export const PROBABILITY_CRAM_STAGES: readonly ProbabilityCramStage[] = [
  {
    id: 'cram-s1',
    stageNumber: 1,
    timeWindow: 'Hour 0:00 – 1:30',
    durationMinutes: 90,
    title: 'Foundations, Bayes & Discrete Mechanics',
    moduleIds: ['prob-m1', 'prob-m2'],
    mentalModel:
      'Every probability problem starts with the full menu of possible outcomes (called the sample space). Seeing a clue — like a positive test — throws away every outcome that disagrees and zooms into ONLY the matching group, so Bayes’ Rule is simply True Positives ÷ (True Positives + False Alarms).',
    keyFormulaId: 'm1-f5',
    keyFormulaFallback: 'P(B_i | A) = P(A | B_i)P(B_i) / ∑ P(A | B_j)P(B_j)',
    anchors: [
      { moduleId: 'prob-m1', itemId: 'prob-m1-p2', kind: 'problem', label: 'Bayes False-Positive Update' },
      { moduleId: 'prob-m1', itemId: 'prob-m1-p3', kind: 'problem', label: 'Two-Dice Overlap Independence Proof' },
      { moduleId: 'prob-m2', itemId: 'prob-m2-p1', kind: 'problem', label: 'Multinomial Packet Partitioning' },
      { moduleId: 'prob-m2', itemId: 'prob-m2-p3', kind: 'problem', label: 'Shortcut Variance E[X²] − (E[X])²' },
    ],
    examTrapIds: ['prob-m1-t1', 'prob-m1-t2', 'prob-m2-t1', 'prob-m2-t2'],
  },
  {
    id: 'cram-s2',
    stageNumber: 2,
    timeWindow: 'Hour 1:30 – 3:00',
    durationMinutes: 90,
    title: 'Named Discrete & Continuous Stories',
    moduleIds: ['prob-m3', 'prob-m4'],
    mentalModel:
      'Every named distribution is just a reusable real-world story: fixed number of tries (Binomial), repeating until the 1st hit (Geometric), random event counts in a window (Poisson), memoryless wait time until the next hit (Exponential), or a smooth bell curve standardized by dividing by σ (Normal).',
    keyFormulaId: 'm4-f5',
    keyFormulaFallback: 'P(X ≤ x) = Φ((x − μ) / σ)',
    anchors: [
      { moduleId: 'prob-m3', itemId: 'prob-m3-p4', kind: 'problem', label: 'Discrete Distribution Selection' },
      { moduleId: 'prob-m3', itemId: 'prob-m3-p2', kind: 'problem', label: 'Binomial Exact & Cumulative Trials' },
      { moduleId: 'prob-m3', itemId: 'prob-m3-p3', kind: 'problem', label: 'Poisson Rare-Event Rate' },
      { moduleId: 'prob-m4', itemId: 'prob-m4-p1', kind: 'problem', label: 'Exponential Memoryless Tail' },
      { moduleId: 'prob-m4', itemId: 'prob-m4-p2', kind: 'problem', label: 'Erlang–Poisson Waiting Duality' },
      { moduleId: 'prob-m4', itemId: 'prob-m4-p3', kind: 'problem', label: 'Gaussian Standardization Φ(z)' },
    ],
    examTrapIds: ['prob-m3-t1', 'prob-m3-t2', 'prob-m4-t1', 'prob-m4-t2'],
  },
  {
    id: 'cram-s3',
    stageNumber: 3,
    timeWindow: 'Hour 3:00 – 4:45',
    durationMinutes: 105,
    title: 'Joint PDFs, Covariance & Tower Conditioning',
    moduleIds: ['prob-m5', 'prob-m6', 'prob-m7'],
    mentalModel:
      'Always sketch the allowed 2D region first — if the shape is a triangle instead of a rectangle, X and Y cannot be independent. Remember variances add with a cross-term (+2·Cov), zero straight-line correlation does NOT rule out curved dependence, and the Tower Law averages one stage at a time.',
    keyFormulaId: 'm6-f4',
    keyFormulaFallback: 'Independent ⇒ Cov = 0 (Converse holds ONLY for Joint Gaussian)',
    anchors: [
      { moduleId: 'prob-m5', itemId: 'prob-m5-p3', kind: 'problem', label: 'Joint Region Integration Limits' },
      { moduleId: 'prob-m6', itemId: 'prob-m6-p2', kind: 'problem', label: 'Std Dev of Correlated Sum σ(X+Y)' },
      { moduleId: 'prob-m7', itemId: 'prob-m7-p2', kind: 'problem', label: 'Tower Property on Random Sum' },
      { moduleId: 'prob-m7', itemId: 'prob-m7-p3', kind: 'problem', label: 'Exact E[S/B] vs Jensen Trap' },
    ],
    examTrapIds: [
      'prob-m5-t1',
      'prob-m5-t2',
      'prob-m6-t1',
      'prob-m6-t2',
      'prob-m6-t3',
      'prob-m7-t1',
      'prob-m7-t2',
      'prob-m7-t3',
    ],
  },
  {
    id: 'cram-s4',
    stageNumber: 4,
    timeWindow: 'Hour 4:45 – 6:15',
    durationMinutes: 90,
    title: 'LMMSE Prediction, Limits (LLN/CLT) & Markov Chains',
    moduleIds: ['prob-m8', 'prob-m9', 'prob-m10'],
    mentalModel:
      'Averaging n independent measurements shrinks random noise by 1/√n (but never fixes a shared bias). Best straight-line prediction (LMMSE) cuts error to (1 − ρ²)σ_Y². For Markov chains, multiply your row of state probabilities on the LEFT (p(0)·P) and balance inflow = outflow for long-run percentages.',
    keyFormulaId: 'm10-f6',
    keyFormulaFallback: 'π = πP,  ∑ πᵢ = 1',
    anchors: [
      { moduleId: 'prob-m8', itemId: 'prob-m8-p2', kind: 'problem', label: 'Linear MMSE Predictor MSE' },
      { moduleId: 'prob-m9', itemId: 'prob-m9-p2', kind: 'problem', label: 'CLT with Continuity Correction' },
      { moduleId: 'prob-m9', itemId: 'prob-m9-p4', kind: 'problem', label: 'Shared Calibration Drift Trap' },
      { moduleId: 'prob-m10', itemId: 'prob-m10-p4', kind: 'problem', label: 'Left-Multiply p(1) = p(0)P' },
      { moduleId: 'prob-m10', itemId: 'prob-m10-p5', kind: 'problem', label: 'Stationary Distribution π = πP' },
    ],
    examTrapIds: [
      'prob-m8-t1',
      'prob-m8-t2',
      'prob-m8-t3',
      'prob-m9-t1',
      'prob-m9-t2',
      'prob-m9-t3',
      'prob-m10-t1',
      'prob-m10-t2',
      'prob-m10-t3',
      'prob-m10-t4',
    ],
  },
  {
    id: 'cram-s5',
    stageNumber: 5,
    timeWindow: 'Hour 6:15 – 8:00',
    durationMinutes: 105,
    title: '26-Trap Blitz & No-Hints Mock Exam',
    moduleIds: ['prob-m1', 'prob-m2', 'prob-m3', 'prob-m4', 'prob-m5', 'prob-m6', 'prob-m7', 'prob-m8', 'prob-m9', 'prob-m10'],
    mentalModel:
      'Real exams hide chapter names. Spend your first 15 seconds spotting the story (updating odds → Bayes, wait time → Exponential, unknown shape → Chebyshev, long-run states → Markov), then drill out every remaining trap before your timed mock.',
    keyFormulaId: 'm9-f4',
    keyFormulaFallback: 'Z_n = (S_n − nμ) / (σ√n) → N(0, 1)',
    anchors: [
      { moduleId: 'prob-m1', itemId: 'prob-m1-t1', kind: 'trap', label: 'Disjoint ≠ Independent Check' },
      { moduleId: 'prob-m6', itemId: 'prob-m6-t1', kind: 'trap', label: 'Cov = 0 ≠ Independent Check' },
      { moduleId: 'prob-m9', itemId: 'prob-m9-t1', kind: 'trap', label: 'Shared Bias Breaks LLN Check' },
      { moduleId: 'prob-m10', itemId: 'prob-m10-t2', kind: 'trap', label: 'Row-Vector Multiplication Side' },
    ],
    examTrapIds: [],
  },
];

export const PROBABILITY_DECISION_TREE_ROOT_ID = 'root';

export const PROBABILITY_DECISION_TREE: Readonly<Record<string, DecisionTreeNode>> = {
  root: {
    kind: 'question',
    id: 'root',
    prompt: 'What kind of exam problem are you staring at?',
    helper: 'Pick the structure of the question — ignore the numbers for 5 seconds.',
    branches: [
      {
        label: 'Reverse conditional probability or event tree',
        hint: 'Given an outcome/test result, find probability of hidden cause',
        nextNodeId: 'leaf-bayes',
      },
      {
        label: 'Counting / named discrete random variable',
        hint: 'Integer counts: successes, trials until hit, rare arrivals',
        nextNodeId: 'q-discrete',
      },
      {
        label: 'Continuous random variable (PDF / CDF)',
        hint: 'Waiting times, uniform intervals, Gaussian bell curves',
        nextNodeId: 'q-continuous',
      },
      {
        label: 'Two variables (X, Y), covariance, or linear prediction',
        hint: 'Joint PDF, region limits, ρ, or best predictor Ŷ(X)',
        nextNodeId: 'q-bivariate',
      },
      {
        label: 'Conditioning on hidden stage, bounds, or large-n sums',
        hint: 'E[X|Y], unknown distribution bound, or average of n samples',
        nextNodeId: 'q-limits',
      },
      {
        label: 'State transitions over discrete steps (Markov Chain)',
        hint: 'Matrix P, n-step transitions, or long-run steady state',
        nextNodeId: 'q-markov',
      },
    ],
  },

  'q-discrete': {
    kind: 'question',
    id: 'q-discrete',
    prompt: 'How are the discrete trials or events structured?',
    helper: 'Look for whether the number of trials n is fixed beforehand or stops on a hit.',
    branches: [
      {
        label: 'Fixed n independent Bernoulli(p) trials — count successes',
        hint: 'e.g. "out of 20 packets, how many fail?"',
        nextNodeId: 'leaf-binomial',
      },
      {
        label: 'Repeat until the 1st success (no fixed n)',
        hint: 'e.g. "number of transmissions until first ACK"',
        nextNodeId: 'leaf-geometric',
      },
      {
        label: 'Repeat until the r-th success (r ≥ 2)',
        hint: 'e.g. "total frames needed until 3rd valid decode"',
        nextNodeId: 'leaf-pascal',
      },
      {
        label: 'Rare events occurring in a continuous time/space interval',
        hint: 'Given average rate λ per minute/km (no upper cap n)',
        nextNodeId: 'leaf-poisson',
      },
      {
        label: 'Counting arrangements, subsets, or multi-group partitions',
        hint: 'Order matters (P(n,k)), unordered subsets C(n,k), or k-way multinomial split',
        nextNodeId: 'leaf-counting-multinomial',
      },
    ],
  },

  'q-continuous': {
    kind: 'question',
    id: 'q-continuous',
    prompt: 'Which continuous physical model matches the prompt?',
    helper: 'Check whether you are waiting for Poisson events or given mean μ and σ.',
    branches: [
      {
        label: 'Waiting time until the 1st Poisson arrival (rate λ)',
        hint: 'Memoryless lifetime or inter-arrival gap',
        nextNodeId: 'leaf-exponential',
      },
      {
        label: 'Waiting time until the k-th Poisson arrival (k ≥ 2)',
        hint: 'Sum of k i.i.d. Exponential(λ) waits',
        nextNodeId: 'leaf-erlang',
      },
      {
        label: 'Bell curve given μ and σ (or quantile via Φ⁻¹)',
        hint: 'Voltage noise, measurement errors, z-scores',
        nextNodeId: 'leaf-gaussian',
      },
      {
        label: 'Flat constant density on a finite interval [a, b]',
        hint: 'Equal likelihood over [a, b], quantization error',
        nextNodeId: 'leaf-uniform',
      },
      {
        label: 'Transformed variable Y = g(X) or sum of independent RVs',
        hint: 'Use CDF method F_Y(y) = P(g(X) ≤ y) or MGF/convolution for sums',
        nextNodeId: 'leaf-derived-rv',
      },
    ],
  },

  'q-bivariate': {
    kind: 'question',
    id: 'q-bivariate',
    prompt: 'What is asked about the pair (X, Y)?',
    helper: 'Separate geometric integration from linear prediction.',
    branches: [
      {
        label: 'Marginal PDF or P((X, Y) ∈ A) over a 2D region',
        hint: 'Triangles, strips, or rectangles in the xy-plane',
        nextNodeId: 'leaf-joint-pdf',
      },
      {
        label: 'Test independence or compute Cov(X, Y) / ρ',
        hint: 'Check support rectangle AND factorization',
        nextNodeId: 'leaf-cov-indep',
      },
      {
        label: 'Best linear predictor Ŷ(X) and minimum MSE',
        hint: 'Given means, variances, and ρ or covariance matrix C',
        nextNodeId: 'leaf-lmmse',
      },
      {
        label: 'Variance of linear combination aᵀX from covariance matrix C',
        hint: 'Portfolio / weighted sensor sum Var(aᵀX) = aᵀCa',
        nextNodeId: 'leaf-quadratic-form',
      },
    ],
  },

  'q-limits': {
    kind: 'question',
    id: 'q-limits',
    prompt: 'Are you conditioning on a stage, bounding tails, or taking large n?',
    helper: 'Notice whether the exact distribution shape is known or unknown.',
    branches: [
      {
        label: 'Two-stage randomness or random sum of RVs',
        hint: 'Find E[X] by conditioning on regime Y first',
        nextNodeId: 'leaf-tower',
      },
      {
        label: 'Distribution-FREE tail bound (only μ and σ² known)',
        hint: '"At least 95% probability for ANY distribution"',
        nextNodeId: 'leaf-chebyshev',
      },
      {
        label: 'Approximate P(S_n ≤ t) for large n i.i.d. samples',
        hint: 'Standardize sum/mean with √n and use Φ(z)',
        nextNodeId: 'leaf-clt',
      },
    ],
  },

  'q-markov': {
    kind: 'question',
    id: 'q-markov',
    prompt: 'Do you need a finite n-step probability or the long-run steady state?',
    helper: 'Always verify every ROW of P sums to 1 first.',
    branches: [
      {
        label: 'Finite n-step transition Pⁿ or state vector p(n)',
        hint: 'After 1, 2, or 3 steps from an initial distribution p(0)',
        nextNodeId: 'leaf-markov-nstep',
      },
      {
        label: 'Long-run stationary distribution π as n → ∞',
        hint: 'Steady-state fraction of time spent in each state',
        nextNodeId: 'leaf-markov-stationary',
      },
    ],
  },

  'leaf-bayes': {
    kind: 'leaf',
    id: 'leaf-bayes',
    name: 'Bayes’ Theorem + Law of Total Probability',
    category: 'Module 1 · Foundations',
    cueWords: ['given that it tested positive', 'posterior probability', 'which factory produced it'],
    formulaId: 'm1-f5',
    formulaFallback: 'P(B_i | A) = P(A | B_i)P(B_i) / ∑ P(A | B_j)P(B_j)',
    trapWarning: 'Never confuse P(A|B) with P(B|A), and never claim disjoint events are independent!',
    practiceModuleId: 'prob-m1',
    practiceItemId: 'prob-m1-p2',
    practiceKind: 'problem',
    practiceLabel: 'Practice Bayes Update (M1-P2)',
  },
  'leaf-binomial': {
    kind: 'leaf',
    id: 'leaf-binomial',
    name: 'Binomial(n, p)',
    category: 'Module 3 · Discrete Families',
    cueWords: ['out of n trials', 'fixed sample size', 'exactly k successes'],
    formulaId: 'm3-f2',
    formulaFallback: 'P_X(k) = C(n, k) p^k (1−p)^(n−k), E = np, Var = np(1−p)',
    trapWarning: 'Do not approximate with Poisson unless n is large AND p is small (np² small).',
    practiceModuleId: 'prob-m3',
    practiceItemId: 'prob-m3-p2',
    practiceKind: 'problem',
    practiceLabel: 'Practice Binomial Problem (M3-P2)',
  },
  'leaf-geometric': {
    kind: 'leaf',
    id: 'leaf-geometric',
    name: 'Geometric(p) [k = 1, 2, …]',
    category: 'Module 3 · Discrete Families',
    cueWords: ['first success', 'until first hit', 'memoryless discrete wait'],
    formulaId: 'm3-f1',
    formulaFallback: 'P_X(k) = (1−p)^(k−1) p, E[X] = 1/p, Var(X) = (1−p)/p²',
    trapWarning: 'Yates & Goodman starts Geometric at k = 1 (not k = 0), so E[X] = 1/p.',
    practiceModuleId: 'prob-m3',
    practiceItemId: 'prob-m3-p1',
    practiceKind: 'problem',
    practiceLabel: 'Practice Geometric Wait (M3-P1)',
  },
  'leaf-pascal': {
    kind: 'leaf',
    id: 'leaf-pascal',
    name: 'Pascal / Negative Binomial(r, p)',
    category: 'Module 3 · Discrete Families',
    cueWords: ['until the r-th success', 'total trials for 3rd hit', 'last trial must be a success'],
    formulaId: 'm3-f3',
    formulaFallback: 'P_X(k) = C(k−1, r−1) p^r (1−p)^(k−r), E[X] = r/p',
    trapWarning: 'Use C(k−1, r−1), NOT C(k, r) — the k-th trial is locked as the r-th success!',
    practiceModuleId: 'prob-m3',
    practiceItemId: 'prob-m3-p4',
    practiceKind: 'problem',
    practiceLabel: 'Practice Distribution Selection (M3-P4)',
  },
  'leaf-counting-multinomial': {
    kind: 'leaf',
    id: 'leaf-counting-multinomial',
    name: 'Counting, Permutations & Multinomial Partitioning',
    category: 'Module 2 · Counting & Discrete RVs',
    cueWords: ['partition n items into k groups', 'order matters vs unordered', 'without replacement'],
    formulaId: 'm2-f3',
    formulaFallback: 'n! / (n_0! n_1! ... n_{m-1}!)',
    trapWarning: 'Dividing by n_i! removes identical-group overcounting; check whether order matters before choosing P(n,k) vs C(n,k).',
    practiceModuleId: 'prob-m2',
    practiceItemId: 'prob-m2-p1',
    practiceKind: 'problem',
    practiceLabel: 'Practice Multinomial Partitioning (M2-P1)',
  },
  'leaf-derived-rv': {
    kind: 'leaf',
    id: 'leaf-derived-rv',
    name: 'Derived Continuous RV Y = g(X) (CDF Method)',
    category: 'Module 7 · Derived RVs & Conditioning',
    cueWords: ['find PDF of Y = g(X)', 'transform X² or aX+b', 'CDF method'],
    formulaId: 'm7-f4',
    formulaFallback: 'F_Y(y) = P(g(X) ≤ y),   f_Y(y) = dF_Y(y)/dy',
    trapWarning: 'Always derive the new support of Y first and watch for non-monotone transforms (like Y = X²) that map two x-intervals onto one y!',
    practiceModuleId: 'prob-m7',
    practiceItemId: 'prob-m7-p1',
    practiceKind: 'problem',
    practiceLabel: 'Practice Derived RV Transform (M7-P1)',
  },
  'leaf-poisson': {
    kind: 'leaf',
    id: 'leaf-poisson',
    name: 'Poisson(λ)',
    category: 'Module 3 · Discrete Families',
    cueWords: ['arrivals per minute', 'rare defects per km', 'rate λ over interval T'],
    formulaId: 'm3-f4',
    formulaFallback: 'P_X(k) = λ^k e^(−λ) / k!, E[X] = Var(X) = λ',
    trapWarning: 'Independent Poisson sums stay Poisson: X + Y ~ Poisson(λ₁ + λ₂). Scale λ by interval length T!',
    practiceModuleId: 'prob-m3',
    practiceItemId: 'prob-m3-p3',
    practiceKind: 'problem',
    practiceLabel: 'Practice Poisson Arrivals (M3-P3)',
  },
  'leaf-exponential': {
    kind: 'leaf',
    id: 'leaf-exponential',
    name: 'Exponential(λ)',
    category: 'Module 4 · Continuous RVs',
    cueWords: ['time until first arrival', 'memoryless lifetime', 'P(X > s + t | X > s)'],
    formulaId: 'm4-f3',
    formulaFallback: 'f_X(x) = λ e^(−λx), P(X > x) = e^(−λx), E[X] = 1/λ',
    trapWarning: 'Watch whether the prompt gives rate λ or mean 1/λ! Always verify units.',
    practiceModuleId: 'prob-m4',
    practiceItemId: 'prob-m4-p1',
    practiceKind: 'problem',
    practiceLabel: 'Practice Exponential Tail (M4-P1)',
  },
  'leaf-erlang': {
    kind: 'leaf',
    id: 'leaf-erlang',
    name: 'Erlang(λ, k) via Poisson Duality',
    category: 'Module 4 · Continuous RVs',
    cueWords: ['time until k-th arrival', 'sum of k exponentials', 'P(T_k > x)'],
    formulaId: 'm4-f4',
    formulaFallback: 'P(T_k > x) = P(N(x) ≤ k−1) = ∑_{j=0}^{k−1} (λx)^j e^(−λx) / j!',
    trapWarning: 'Never integrate x^(k−1)e^(−λx) by parts on an exam — flip to Poisson(λx) count N(x) ≤ k−1!',
    practiceModuleId: 'prob-m4',
    practiceItemId: 'prob-m4-p2',
    practiceKind: 'problem',
    practiceLabel: 'Practice Erlang–Poisson Duality (M4-P2)',
  },
  'leaf-gaussian': {
    kind: 'leaf',
    id: 'leaf-gaussian',
    name: 'Gaussian N(μ, σ²)',
    category: 'Module 4 · Continuous RVs',
    cueWords: ['normally distributed', 'z-score', 'threshold for 95%'],
    formulaId: 'm4-f5',
    formulaFallback: 'P(X ≤ x) = Φ((x − μ) / σ),  Φ(−z) = 1 − Φ(z)',
    trapWarning: 'N(μ, σ²) writes VARIANCE σ² as the second parameter — divide by σ = √(σ²), not σ²!',
    practiceModuleId: 'prob-m4',
    practiceItemId: 'prob-m4-p3',
    practiceKind: 'problem',
    practiceLabel: 'Practice Gaussian Φ(z) (M4-P3)',
  },
  'leaf-uniform': {
    kind: 'leaf',
    id: 'leaf-uniform',
    name: 'Continuous Uniform[a, b]',
    category: 'Module 4 · Continuous RVs',
    cueWords: ['equally likely on [a, b]', 'quantization error', 'constant density'],
    formulaId: 'm4-f2',
    formulaFallback: 'f_X(x) = 1/(b−a),  E = (a+b)/2,  Var = (b−a)² / 12',
    trapWarning: 'PDF height 1/(b−a) CAN exceed 1 when b − a < 1 — only the area ∫f(x)dx must equal 1!',
    practiceModuleId: 'prob-m4',
    practiceItemId: 'prob-m4-t1',
    practiceKind: 'trap',
    practiceLabel: 'Check PDF > 1 Exam Trap (M4-T1)',
  },
  'leaf-joint-pdf': {
    kind: 'leaf',
    id: 'leaf-joint-pdf',
    name: 'Joint PDF Marginal & Region Integration',
    category: 'Module 5 · Bivariate Distributions',
    cueWords: ['joint density f_{X,Y}', 'triangular support', 'find marginal f_X(x)'],
    formulaId: 'm5-f3',
    formulaFallback: 'f_X(x) = ∫ f_{X,Y}(x, y) dy',
    trapWarning: 'Outer integral limits must NEVER contain the inner dummy variable! Sketch the region first.',
    practiceModuleId: 'prob-m5',
    practiceItemId: 'prob-m5-p3',
    practiceKind: 'problem',
    practiceLabel: 'Practice Joint Region Limits (M5-P3)',
  },
  'leaf-cov-indep': {
    kind: 'leaf',
    id: 'leaf-cov-indep',
    name: 'Covariance, Correlation ρ & Independence Test',
    category: 'Module 6 · Covariance & Bivariate Gaussian',
    cueWords: ['Cov(X, Y)', 'uncorrelated vs independent', 'Var(aX + bY)'],
    formulaId: 'm6-f3',
    formulaFallback: 'ρ = Cov(X, Y) / (σ_X σ_Y),  |ρ| ≤ 1',
    trapWarning: 'Non-rectangular support immediately disproves independence; Cov = 0 implies independence ONLY for Jointly Gaussian.',
    practiceModuleId: 'prob-m6',
    practiceItemId: 'prob-m6-p2',
    practiceKind: 'problem',
    practiceLabel: 'Practice Correlation & Covariance (M6-P2)',
  },
  'leaf-quadratic-form': {
    kind: 'leaf',
    id: 'leaf-quadratic-form',
    name: 'Random Vector Quadratic Form Var(aᵀX) = aᵀCa',
    category: 'Module 8 · Random Vectors & MMSE',
    cueWords: ['covariance matrix C', 'linear combination aᵀX', 'portfolio / sensor variance'],
    formulaId: 'm8-f2',
    formulaFallback: 'Var(aᵀX) = aᵀ C_X a',
    trapWarning: 'Do NOT ignore off-diagonal covariance terms 2 a_i a_j C_{ij} — correlated components can double or cancel variance!',
    practiceModuleId: 'prob-m8',
    practiceItemId: 'prob-m8-p1',
    practiceKind: 'problem',
    practiceLabel: 'Practice Covariance Matrix Var(aᵀX) (M8-P1)',
  },
  'leaf-lmmse': {
    kind: 'leaf',
    id: 'leaf-lmmse',
    name: 'Linear MMSE Predictor & Residual Variance',
    category: 'Module 8 · Random Vectors & MMSE',
    cueWords: ['best linear estimator', 'minimum mean squared error', 'predict Y from X'],
    formulaId: 'm8-f5',
    formulaFallback: 'Ŷ_L(X) = μ_Y + ρ(σ_Y/σ_X)(X − μ_X),  MSE = (1 − ρ²)σ_Y²',
    trapWarning: 'LMMSE equals the optimal nonlinear MMSE E[Y|X] when (X, Y) are Jointly Gaussian.',
    practiceModuleId: 'prob-m8',
    practiceItemId: 'prob-m8-p2',
    practiceKind: 'problem',
    practiceLabel: 'Practice LMMSE Predictor (M8-P2)',
  },
  'leaf-tower': {
    kind: 'leaf',
    id: 'leaf-tower',
    name: 'Tower Property (Law of Iterated Expectation)',
    category: 'Module 7 · Derived RVs & Conditioning',
    cueWords: ['condition on Y first', 'random number of jobs N', 'expected ratio E[S/B]'],
    formulaId: 'm7-f2',
    formulaFallback: 'E[X] = E[E[X | Y]],   Var(X) = E[Var(X|Y)] + Var(E[X|Y])',
    trapWarning: 'By Jensen’s inequality, E[S/B] ≠ E[S]/E[B] and E[1/B] ≥ 1/E[B] — never plug averages into nonlinear functions!',
    practiceModuleId: 'prob-m7',
    practiceItemId: 'prob-m7-p3',
    practiceKind: 'problem',
    practiceLabel: 'Practice Tower Property (M7-P3)',
  },
  'leaf-chebyshev': {
    kind: 'leaf',
    id: 'leaf-chebyshev',
    name: 'Chebyshev Inequality (Distribution-Free Bound)',
    category: 'Module 9 · LLN & CLT',
    cueWords: ['for any distribution', 'without knowing PDF', 'guaranteed sample size'],
    formulaId: 'm9-f2',
    formulaFallback: 'P(|X − μ| ≥ c) ≤ σ² / c²',
    trapWarning: 'Chebyshev is conservative (larger n than CLT) because it requires ZERO normality assumption.',
    practiceModuleId: 'prob-m9',
    practiceItemId: 'prob-m9-p1',
    practiceKind: 'problem',
    practiceLabel: 'Practice Chebyshev Sizing (M9-P1)',
  },
  'leaf-clt': {
    kind: 'leaf',
    id: 'leaf-clt',
    name: 'Central Limit Theorem (CLT)',
    category: 'Module 9 · LLN & CLT',
    cueWords: ['sum of n i.i.d.', 'sample mean M_n', 'continuity correction ±0.5'],
    formulaId: 'm9-f4',
    formulaFallback: 'Z_n = (S_n − nμ) / (σ√n) → N(0, 1)',
    trapWarning: 'CLT requires independent samples (not merely uncorrelated) — shared calibration bias B NEVER averages out!',
    practiceModuleId: 'prob-m9',
    practiceItemId: 'prob-m9-p2',
    practiceKind: 'problem',
    practiceLabel: 'Practice CLT Continuity Correction (M9-P2)',
  },
  'leaf-markov-nstep': {
    kind: 'leaf',
    id: 'leaf-markov-nstep',
    name: 'Chapman–Kolmogorov Pⁿ & State Vector p(n)',
    category: 'Module 10 · Markov Chains',
    cueWords: ['after n steps', 'initial distribution p(0)', 'transition matrix P'],
    formulaId: 'm10-f3',
    formulaFallback: 'p(n) = p(0) · Pⁿ,   P^(n) = Pⁿ',
    trapWarning: 'Multiply row vector p(0) on the LEFT of P — computing P·p(0)ᵀ breaks probability normalization!',
    practiceModuleId: 'prob-m10',
    practiceItemId: 'prob-m10-p4',
    practiceKind: 'problem',
    practiceLabel: 'Practice State Evolution p(1) (M10-P4)',
  },
  'leaf-markov-stationary': {
    kind: 'leaf',
    id: 'leaf-markov-stationary',
    name: 'Stationary Distribution π = πP',
    category: 'Module 10 · Markov Chains',
    cueWords: ['long-run fraction', 'steady-state probability', 'stationary vector π'],
    formulaId: 'm10-f6',
    formulaFallback: 'π = πP,   ∑ πᵢ = 1',
    trapWarning: 'Replace one redundant balance row with ∑πᵢ = 1, and watch out for multiple absorbing states (non-unique π)!',
    practiceModuleId: 'prob-m10',
    practiceItemId: 'prob-m10-p5',
    practiceKind: 'problem',
    practiceLabel: 'Practice Stationary π = πP (M10-P5)',
  },
};
