/**
 * Interactive Guided Stage Lessons & 60-Second "Spot the VMLS Tool" Blitz
 * for Linear Algebra (VMLS · EE-ALIN) 1-Day Cram.
 */

import type {
  DistributionBlitzItem,
  GuidedStageLessonSpec,
} from '../probability/cramLessonsData.ts';

export const LINALG_GUIDED_STAGE_LESSONS: Readonly<Record<string, GuidedStageLessonSpec>> = {
  'la-cram-s1': {
    stageId: 'la-cram-s1',
    stageNumber: 1,
    title: 'Vectors, Affine Maps, RMS Identity & Correlation',
    visualizerKind: 'la-vector-geometry',
    intuitionPrimer: {
      coreIdea:
        'A vector is just an arrow (or a list of numbers). Two arrows at 90° are called orthogonal — their dot product (inner product) is zero because they point sideways from each other. Correlation asks a slightly different question: after subtracting each list’s own average, do their ups and downs move together or opposite? That is why two orthogonal arrows can actually have −100% correlation!',
      quickLegend: [
        { symbol: 'aᵀb', meaning: 'dot product — multiply matching entries and add them up (0 = 90°)' },
        { symbol: 'ã (de-meaned)', meaning: 'subtract the average from every entry so the list centers at 0' },
        { symbol: 'ρ (correlation)', meaning: 'pattern match after centering (+1 identical, −1 opposite)' },
      ],
      sandboxGuide:
        'Click "Orthogonal Trap" below: arrows a=(1,0) and b=(0,1) meet at 90° (dot product = 0), yet when one goes up the other goes down, giving correlation ρ = −1!',
    },
    predictPrompt:
      'Two vectors a = (1, 0) and b = (0, 1) satisfy aᵀb = 0 (orthogonal). What is their correlation coefficient ρ?',
    predictChoices: [
      { id: 'a', label: 'ρ = 0, because orthogonal vectors are always uncorrelated' },
      { id: 'b', label: 'ρ = −1, because their de-meaned vectors ã = (0.5, −0.5) and b̃ = (−0.5, 0.5) point in opposite directions' },
      { id: 'c', label: 'ρ = +1, because both have norm 1' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'Correlation is cos ∠(ã, b̃) AFTER subtracting each vector’s mean! Here ã = −b̃, so ρ = −1 even though aᵀb = 0.',
    formulaId: 'la-m3-f3',
    formulaFallback: 'rms(x)² = avg(x)² + std(x)²,   ρ = (ãᵀb̃)/(‖ã‖‖b̃‖)',
    decoderTokens: [
      { symbol: 'aᵀx + b', label: 'Affine Map', meaning: 'Linear part aᵀx plus constant offset b = f(0)', examTrap: 'Calling f(x) = aᵀx + b linear when b ≠ 0; affine superposition only holds when α + β = 1.' },
      { symbol: 'rms² = avg² + std²', label: 'Pythagorean RMS', meaning: 'Total mean-square power splits into constant average² (DC) plus wiggle variance (AC)', examTrap: 'Assuming rms(x) = std(x) when avg(x) ≠ 0.' },
      { symbol: 'ã = a − avg(a)1', label: 'De-Meaned Vector', meaning: 'Zero-mean version of a used for std and correlation ρ', examTrap: 'Computing aᵀb/(‖a‖‖b‖) without de-meaning gives cos ∠(a, b), NOT correlation ρ!' },
    ],
    fadedExample: {
      title: 'RMS from Mean and Standard Deviation',
      scenario: 'A sensor signal x ∈ R^50 has avg(x) = 6 and std(x) = 8. Find rms(x).',
      givenSteps: [
        'Step 1: Because the centered vector x̃ is perpendicular to the all-ones vector 1 (their dot product is 0), rms(x)² = avg(x)² + std(x)².',
        'Step 2: Substitute avg(x) = 6 and std(x) = 8: rms(x)² = 36 + 64 = 100.',
      ],
      fadedPrompt: 'Compute rms(x) = √100',
      placeholder: 'e.g. 10',
      expected: 10,
      tolerance: 0.01,
      canonicalAnswer: '10',
      explanation: '√(6² + 8²) = √100 = 10, independent of vector dimension n = 50.',
    },
  },
  'la-cram-s2': {
    stageId: 'la-cram-s2',
    stageNumber: 2,
    title: 'Incidence Matrices, Jacobians & SIRD Dynamics',
    visualizerKind: 'la-matrix-dynamics',
    intuitionPrimer: {
      coreIdea:
        'A matrix is a machine that transforms one list of numbers into tomorrow’s list of numbers. In an epidemic model (Healthy, Infected, Recovered, Deceased), each column of the matrix shows how 100% of one group splits up tomorrow — so if nobody disappears from the town, every column must add up to 1 (100%).',
      quickLegend: [
        { symbol: 'xₜ → xₜ₊₁', meaning: 'today’s counts multiplied by matrix A to get tomorrow’s counts' },
        { symbol: 'Column sum = 1', meaning: '100% of every group is accounted for tomorrow (no one vanishes)' },
        { symbol: 'Dirichlet energy', meaning: 'how bumpy values are across a network (sum of squared drops)' },
      ],
      sandboxGuide:
        'Adjust infection and recovery rates in the SIRD epidemic chart below and watch the 4 population groups shift day by day while always totaling 100%.',
    },
    predictPrompt:
      'In a column-vector epidemic LDS x_{t+1} = Ax_t where total population 1ᵀx_t is conserved every day, what must equal 1?',
    predictChoices: [
      { id: 'a', label: 'Every row sum of A must equal 1' },
      { id: 'b', label: 'Every column sum of A must equal 1 (1ᵀA = 1ᵀ)' },
      { id: 'c', label: 'The trace of A must equal 1' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      '1ᵀx_{t+1} = (1ᵀA)x_t equals 1ᵀx_t for all state vectors x_t iff 1ᵀA = 1ᵀ, i.e., every COLUMN of A sums to 1.',
    formulaId: 'la-m4-f4',
    formulaFallback: 'u = Aᵀv,  D(v) = ‖Aᵀv‖²,  x_{t+1} = Ax_t',
    decoderTokens: [
      { symbol: 'Aᵀv', label: 'Edge Differences', meaning: 'Potential drop (v_head − v_tail) across every directed edge', examTrap: 'Confusing Ax (node net outflow) with Aᵀv (edge potential differences).' },
      { symbol: 'Df(z)_{ij}', label: 'Jacobian Entry', meaning: 'Partial derivative ∂fᵢ/∂xⱼ (row = output i, col = input j)', examTrap: 'Transposing row and column indices when assembling Df(z).' },
      { symbol: '1ᵀA = 1ᵀ', label: 'Column Conservation', meaning: 'Every column of SIRD transition matrix A sums to 1', examTrap: 'Mixing up column-stochastic LDS (x_{t+1} = Ax_t) with row-stochastic Markov p(n+1) = p(n)P.' },
    ],
    fadedExample: {
      title: 'Dirichlet Energy on a 2-Edge Path',
      scenario: 'Node potentials v = (0, 3, 7) sit on a path 1→2→3. Compute Dirichlet energy D(v) = ‖Aᵀv‖².',
      givenSteps: [
        'Step 1: Edge differences u = Aᵀv = (v₂ − v₁, v₃ − v₂) = (3 − 0, 7 − 3) = (3, 4).',
        'Step 2: Square and sum: 3² + 4².',
      ],
      fadedPrompt: 'Compute D(v) = 3² + 4²',
      placeholder: 'e.g. 25',
      expected: 25,
      tolerance: 0.01,
      canonicalAnswer: '25',
      explanation: 'Dirichlet energy is the SQUARED norm ‖Aᵀv‖² = 9 + 16 = 25 (not √25 = 5).',
    },
  },
  'la-cram-s3': {
    stageId: 'la-cram-s3',
    stageNumber: 3,
    title: 'Least Squares, Normal Equations, QR & Classification',
    visualizerKind: 'la-ls-regularization',
    visualizerTabs: [
      { kind: 'la-ls-regularization', label: 'Least Squares & Ridge' },
      { kind: 'la-vector-geometry', label: 'Orthogonal Projection' },
    ],
    intuitionPrimer: {
      coreIdea:
        'When you have more noisy data points than line knobs (e.g., 5 scattered dots and 1 straight line), no line can hit every single dot. Least Squares picks the single best-fit line that makes the total squared vertical miss (the red error bars) as small as possible — which geometrically means dropping a 90° shadow straight onto the space of possible predictions.',
      quickLegend: [
        { symbol: 'Residual r', meaning: 'vertical miss r = Ax̂ − b between each real data dot and your fitted line' },
        { symbol: 'Aᵀr = 0', meaning: 'orthogonal projection / Normal Equations — at the best fit, errors cannot lean along any feature' },
        { symbol: 'λ (ridge penalty)', meaning: 'Tikhonov (ridge) regularization brake pedal keeping weights small so noise cannot pull the fit wild' },
      ],
      sandboxGuide:
        'Drag the penalty slider λ below from 0.01 to 50: watch the purple line flatten out as you trade a little extra error (red bars) for simpler, smaller weights.',
    },
    predictPrompt:
      'For a tall matrix A ∈ R^{10×3}, if the 3rd column equals the sum of the first 2 columns, is AᵀA invertible?',
    predictChoices: [
      { id: 'a', label: 'Yes, because m = 10 > n = 3' },
      { id: 'b', label: 'No — A has linearly dependent columns, so AᵀA is singular' },
      { id: 'c', label: 'Yes, whenever b ≠ 0' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'AᵀA is invertible iff A has linearly independent columns. Because col₃ = col₁ + col₂, x = (1, 1, −1) gives Ax = 0 ⇒ AᵀAx = 0 — a nonzero vector mapped to 0 means AᵀA cannot be uniquely inverted (singular).',
    formulaId: 'la-m7-f3',
    formulaFallback: '(AᵀA)x̂ = Aᵀb,  Aᵀ(Ax̂ − b) = 0,  QR: 2mn² flops',
    decoderTokens: [
      { symbol: 'Aᵀ(Ax̂ − b) = 0', label: 'Orthogonal Residual', meaning: 'Optimal residual r̂ is perpendicular to range(A)', examTrap: 'Forgetting to verify Aᵀr̂ = 0 as a 5-second exam sanity check!' },
      { symbol: 'A† = (AᵀA)⁻¹Aᵀ', label: 'Left Pseudo-Inverse', meaning: 'Satisfies A†A = I_n for tall A with independent columns', examTrap: 'Claiming AA† = I_m (false for tall matrices!).' },
      { symbol: 'Recall = N_tp / N_p', label: 'True Positive Rate', meaning: 'Fraction of actual +1 cases caught by the classifier', examTrap: 'Dividing by predicted positives (Precision) instead of actual positives (N_tp + N_fn).' },
    ],
    fadedExample: {
      title: '1D Orthogonal Projection (Least Squares)',
      scenario: 'Find x̂ minimizing ‖a x − b‖² for a = (1, 1, 2) and b = (2, 4, 3).',
      givenSteps: [
        'Step 1: Compute aᵀa = 1² + 1² + 2² = 6.',
        'Step 2: Compute aᵀb = 1(2) + 1(4) + 2(3) = 12.',
      ],
      fadedPrompt: 'Compute x̂ = (aᵀb) / (aᵀa)',
      placeholder: 'e.g. 2',
      expected: 2,
      tolerance: 0.01,
      canonicalAnswer: '2',
      explanation: 'x̂ = 12 / 6 = 2. Sanity check: r̂ = 2a − b = (0, −2, 1), and aᵀr̂ = 0 − 2 + 2 = 0!',
    },
  },
  'la-cram-s4': {
    stageId: 'la-cram-s4',
    stageNumber: 4,
    title: 'Multi-Objective Regularization, CLS & KKT Systems',
    visualizerKind: 'la-ls-regularization',
    visualizerTabs: [
      { kind: 'la-ls-regularization', label: 'Stacked √λ & Pareto' },
      { kind: 'la-cls-kkt', label: 'CLS & KKT Tangency' },
    ],
    intuitionPrimer: {
      coreIdea:
        'Real engineering always balances competing goals — like fitting data accurately while keeping controls smooth, or obeying a strict budget/rule you cannot break. A soft trade-off adds a penalty knob λ (Tikhonov regularization, tracing a Pareto curve), while a hard linear equality constraint Cx = d (Constrained Least Squares, CLS) forces your answer onto the boundary line where the smallest error circle kisses it.',
      quickLegend: [
        { symbol: 'Pareto curve', meaning: 'best possible trade-off menu between lower error and simpler weights' },
        { symbol: '√λ stacking', meaning: 'multiply the 2nd goal by √λ so squaring its error restores weight λ' },
        { symbol: 'KKT point', meaning: 'Constrained Least Squares (CLS) optimum solved via Lagrange multipliers z where error circle kisses Cx = d' },
      ],
      sandboxGuide:
        'Slide λ below to move the amber dot along the green trade-off curve, then switch to "CLS & KKT Tangency" to see the error circle kiss the hard amber constraint line.',
    },
    predictPrompt:
      'To rewrite minimize ‖A₁x − b₁‖² + 16‖A₂x − b₂‖² as a single stacked least squares problem ‖Ãx − b̃‖², what factor multiplies A₂ inside Ã?',
    predictChoices: [
      { id: 'a', label: '16' },
      { id: 'b', label: '4 (= √16)' },
      { id: 'c', label: '256 (= 16²)' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'Squaring the stacked block gives ‖c A₂x − c b₂‖² = c²‖A₂x − b₂‖², so you MUST stack c = √16 = 4!',
    formulaId: 'la-m10-f3',
    formulaFallback: '[2AᵀA  Cᵀ; C  0][x̂; z] = [2Aᵀb; d],  x̂_LN = Cᵀ(CCᵀ)⁻¹d',
    decoderTokens: [
      { symbol: '√λ', label: 'Stacking Factor', meaning: 'Square root of weight λ when stacking multi-objective blocks', examTrap: 'Stacking λ instead of √λ squares the penalty to λ²!' },
      { symbol: 'Cᵀ(CCᵀ)⁻¹d', label: 'Least Norm', meaning: 'Minimum-norm solution to wide Cx = d (right inverse CC† = I)', examTrap: 'Using (CᵀC)⁻¹Cᵀd on a wide matrix C — CᵀC is singular!' },
      { symbol: '(n + p) × (n + p)', label: 'KKT Matrix Size', meaning: 'n primal unknowns x̂ plus p dual multipliers z', examTrap: 'Thinking A alone must have independent columns; KKT only needs C ind. rows AND [A; C] ind. cols!' },
    ],
    fadedExample: {
      title: 'Least-Norm Solution to a Single Hyperplane',
      scenario: 'Find x̂₁ for the minimum-norm vector solving x₁ + 2x₂ = 10.',
      givenSteps: [
        'Step 1: Here C = [1, 2], so CCᵀ = 1² + 2² = 5.',
        'Step 2: x̂ = (d / CCᵀ) c = (10 / 5) · (1, 2) = (2, 4).',
      ],
      fadedPrompt: 'Enter x̂₁',
      placeholder: 'e.g. 2',
      expected: 2,
      tolerance: 0.01,
      canonicalAnswer: '2  (x̂ = (2, 4))',
      explanation: 'x̂ = (2, 4) satisfies 2 + 2(4) = 10 and has minimum norm² = 20.',
    },
  },
  'la-cram-s5': {
    stageId: 'la-cram-s5',
    stageNumber: 5,
    title: 'Exam Synthesis: Tall LS vs. Wide Least Norm vs. KKT',
    visualizerKind: 'la-cls-kkt',
    visualizerTabs: [
      { kind: 'la-cls-kkt', label: 'KKT & Least Norm' },
      { kind: 'la-ls-regularization', label: 'Tall LS & Ridge' },
    ],
    intuitionPrimer: {
      coreIdea:
        'Every optimization problem in this course boils down to the shape of your system: (1) Too many equations for your knobs (tall table) → find the closest compromise (Least Squares); (2) Too few equations (wide table, infinitely many exact solutions) → pick the shortest, lowest-energy solution (Least Norm); (3) Closest fit WITH mandatory hard rules → solve the combined KKT system.',
      quickLegend: [
        { symbol: 'Tall (more rows)', meaning: 'impossible to hit every point → Least Squares best compromise' },
        { symbol: 'Wide (more knobs)', meaning: 'many exact answers → Least Norm picks the shortest vector' },
        { symbol: 'KKT system', meaning: 'best compromise while obeying exact linear rules Cx = d' },
      ],
      sandboxGuide:
        'Click "Least Norm Preset" vs. "CLS Preset" below to watch the smallest circle centered at the target kiss the amber rule line at the optimal point.',
    },
    predictPrompt:
      'On the final exam, a system has A ∈ R^{30×8} and C ∈ R^{3×8}. What is the size of the KKT matrix, and does A alone need independent columns?',
    predictChoices: [
      { id: 'a', label: '33 × 33, and A must have independent columns' },
      { id: 'b', label: '11 × 11 (n + p), and only C (ind. rows) + stacked [A; C] (ind. cols) are required' },
      { id: 'c', label: '38 × 38, and C must be square' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'The KKT block matrix [[2AᵀA, Cᵀ], [C, 0]] has size (n + p) × (n + p) = 11 × 11 (independent of m = 30!), and is invertible iff C has independent rows and [A; C] has independent columns.',
    formulaId: 'la-m10-f4',
    formulaFallback: 'KKT size = (n+p)×(n+p); invertible ⇔ C ind. rows ∧ [A; C] ind. cols',
    decoderTokens: [
      { symbol: '(AᵀA)⁻¹Aᵀb', label: 'Tall LS (Left Inverse)', meaning: 'm ≥ n over-determined least squares', examTrap: 'Never use on wide matrices (AᵀA is singular when m < n!).' },
      { symbol: 'Cᵀ(CCᵀ)⁻¹d', label: 'Wide Least Norm (Right Inverse)', meaning: 'p ≤ n under-determined minimum-norm solve', examTrap: 'Never use on tall matrices (CCᵀ is singular when p > n!).' },
    ],
    fadedExample: {
      title: 'KKT Dimension Speed Check',
      scenario: 'A CLS problem has m = 200 measurements, n = 15 variables, and p = 5 linear equality constraints. Find the KKT matrix size (n + p).',
      givenSteps: [
        'Step 1: Ignore m = 200 (AᵀA compresses all m rows into an n × n block).',
        'Step 2: Sum primal variables n = 15 and dual multipliers p = 5.',
      ],
      fadedPrompt: 'Enter KKT matrix dimension (n + p)',
      placeholder: 'e.g. 20',
      expected: 20,
      tolerance: 0.01,
      canonicalAnswer: '20  (20 × 20 KKT matrix)',
      explanation: 'n + p = 15 + 5 = 20.',
    },
  },
};

export const LINALG_BLITZ_ITEMS: readonly DistributionBlitzItem[] = [
  {
    id: 'la-b1',
    prompt: 'A cash-flow vector c and discount vector d_t = (1+r)^{-(t-1)} are combined into Net Present Value.',
    correctModel: 'Inner product dᵀc',
    choices: ['Inner product dᵀc', 'Frobenius norm', 'Toeplitz convolution', 'KKT system'],
    cueWords: ['cash-flow', 'discount vector', 'Net Present Value'],
    formulaId: 'la-m1-f3',
    formulaFallback: 'NPV = dᵀc = Σ d_t c_t',
    why: 'NPV is literally the inner product dᵀc = Σ d_t c_t.',
  },
  {
    id: 'la-b2',
    prompt: 'A function satisfies f(αx + βy) = αf(x) + βf(y) ONLY when α + β = 1, and f(0) = 5.',
    correctModel: 'Affine function f(x) = aᵀx + b',
    choices: ['Strictly linear map', 'Affine function f(x) = aᵀx + b', 'Quadratic form', 'Orthogonal projection'],
    cueWords: ['α + β = 1', 'f(0) = 5'],
    formulaId: 'la-m2-f3',
    formulaFallback: 'f(x) = aᵀx + b  (α + β = 1)',
    why: 'Nonzero f(0) with restricted superposition (α + β = 1) is the exact VMLS characterization of an affine function.',
  },
  {
    id: 'la-b3',
    prompt: 'You know avg(x) = 3 and std(x) = 4 for a 1000-entry vector and need rms(x) immediately.',
    correctModel: 'Pythagorean identity rms² = avg² + std²',
    choices: ['Chebyshev inequality', 'Pythagorean identity rms² = avg² + std²', 'Cauchy–Schwarz', 'Normal equations'],
    cueWords: ['avg(x)', 'std(x)', 'rms(x)'],
    formulaId: 'la-m3-f3',
    formulaFallback: 'rms(x)² = avg(x)² + std(x)²',
    why: 'Because x̃ ⊥ 1, rms(x) = √(avg(x)² + std(x)²) = 5 regardless of n.',
  },
  {
    id: 'la-b4',
    prompt: 'Without knowing any probability distribution, bound the maximum fraction of entries in x with |xᵢ| ≥ 3·rms(x).',
    correctModel: 'Chebyshev inequality k/n ≤ (rms/a)² = 1/9',
    choices: ['Chebyshev inequality k/n ≤ (rms/a)² = 1/9', 'Cauchy–Schwarz', 'Leslie matrix', 'QR factorization'],
    cueWords: ['maximum fraction', '|xᵢ| ≥', 'rms(x)'],
    formulaId: 'la-m3-f2',
    formulaFallback: 'k/n ≤ (rms(x) / a)²',
    why: 'Vector Chebyshev bounds the fraction of entries exceeding a by (rms(x)/a)² = (1/3)² = 1/9.',
  },
  {
    id: 'la-b5',
    prompt: 'Two vectors satisfy aᵀb = 0, and you need to know if they are uncorrelated (ρ = 0).',
    correctModel: 'Subtract means first and check ãᵀb̃ = 0',
    choices: ['Automatically ρ = 0', 'Subtract means first and check ãᵀb̃ = 0', 'Check ‖a‖ = ‖b‖', 'Compute det(A)'],
    cueWords: ['aᵀb = 0', 'uncorrelated', 'ρ = 0'],
    formulaId: 'la-m3-f5',
    formulaFallback: 'ρ = (ãᵀb̃) / (‖ã‖ ‖b̃‖)',
    why: 'Correlation ρ uses the DE-MEANED vectors ã and b̃; orthogonal raw vectors can have ρ = −1!',
  },
  {
    id: 'la-b6',
    prompt: 'Given directed-graph incidence matrix A (nodes × edges) and node potentials v, compute total roughness across edges.',
    correctModel: 'Dirichlet energy ‖Aᵀv‖²',
    choices: ['‖Av‖²', 'Dirichlet energy ‖Aᵀv‖²', 'AᵀA', 'Tr(A)'],
    cueWords: ['incidence matrix', 'node potentials', 'roughness'],
    formulaId: 'la-m4-f4',
    formulaFallback: 'D(v) = ‖Aᵀv‖²',
    why: 'Aᵀv computes potential differences across every edge; its squared norm ‖Aᵀv‖² is the Dirichlet energy.',
  },
  {
    id: 'la-b7',
    prompt: 'Multiply two polynomials of degrees 3 and 2 (vectors of lengths 4 and 3) using a single matrix-vector product.',
    correctModel: 'Toeplitz convolution matrix T(b)a (length 6)',
    choices: ['Leslie matrix', 'Toeplitz convolution matrix T(b)a (length 6)', 'Incidence matrix', 'Jacobian matrix'],
    cueWords: ['polynomials', 'matrix-vector product'],
    formulaId: 'la-m4-f5',
    formulaFallback: 'c = a * b = T(b)a ∈ R^{n+m−1}',
    why: 'Polynomial multiplication is discrete convolution c = a * b = T(b)a of length n + m − 1 = 4 + 3 − 1 = 6.',
  },
  {
    id: 'la-b8',
    prompt: 'Linearize a smooth vector-valued function f: R^n → R^m around an operating point z.',
    correctModel: 'First-order Taylor with Jacobian Df(z)',
    choices: ['First-order Taylor with Jacobian Df(z)', 'Normal equations', 'Tikhonov ridge', 'Least norm'],
    cueWords: ['Linearize', 'vector-valued', 'operating point z'],
    formulaId: 'la-m5-f3',
    formulaFallback: 'f̂(x) = f(z) + Df(z)(x − z)',
    why: 'f̂(x) = f(z) + Df(z)(x − z) where Df(z)_{ij} = ∂fᵢ/∂xⱼ.',
  },
  {
    id: 'la-b9',
    prompt: 'Balance a redox chemical reaction with ions (Cr₂O₇²⁻ + Fe²⁺ + H⁺ → …) using a linear system.',
    correctModel: '[R −P][a; b] = 0 with charge row + a₁ = 1',
    choices: ['[R −P][a; b] = 0 with charge row + a₁ = 1', 'Tikhonov regularization', 'QR decomposition', 'Leslie matrix'],
    cueWords: ['redox', 'chemical reaction', 'ions'],
    formulaId: 'la-m5-f5',
    formulaFallback: '[R  −P][a; b] = 0,  a₁ = 1',
    why: 'Include atom counts AND electric charge as rows of [R −P], plus normalization a₁ = 1.',
  },
  {
    id: 'la-b10',
    prompt: 'Model an epidemic with Susceptible, Infected, Recovered, and Deceased fractions updating daily via x_{t+1} = Ax_t.',
    correctModel: 'Column-conserving SIRD dynamics matrix (1ᵀA = 1ᵀ)',
    choices: ['Row-stochastic matrix', 'Column-conserving SIRD dynamics matrix (1ᵀA = 1ᵀ)', 'Toeplitz matrix', 'Vandermonde matrix'],
    cueWords: ['epidemic', 'Susceptible', 'x_{t+1} = Ax_t'],
    formulaId: 'la-m6-f5',
    formulaFallback: 'x_{t+1} = A x_t,  1ᵀA = 1ᵀ',
    why: 'In column-vector LDS x_{t+1} = Ax_t, conserving total population requires every COLUMN of A to sum to 1.',
  },
  {
    id: 'la-b11',
    prompt: 'Convert a 2nd-order scalar recurrence y_{t+1} = 0.7 y_t − 0.1 y_{t−1} into a 1st-order LDS.',
    correctModel: 'State augmentation z_t = (y_t, y_{t−1})',
    choices: ['State augmentation z_t = (y_t, y_{t−1})', 'Normal equations', 'Least norm', 'Chebyshev bound'],
    cueWords: ['2nd-order', 'y_{t−1}', '1st-order LDS'],
    formulaId: 'la-m6-f3',
    formulaFallback: 'z_t = (y_t, y_{t−1})  ⇒  z_{t+1} = Ã z_t',
    why: 'Stacking K lagged values turns any K-Markov / AR(K) recursion into a 1st-order LDS.',
  },
  {
    id: 'la-b12',
    prompt: 'Over-determined tall matrix A ∈ R^{500×10} with independent columns: solve min ‖Ax − b‖² accurately.',
    correctModel: 'QR factorization R x̂ = Qᵀb (2mn² flops)',
    choices: ['Right inverse Cᵀ(CCᵀ)⁻¹', 'QR factorization R x̂ = Qᵀb (2mn² flops)', 'KKT system', 'State augmentation'],
    cueWords: ['Over-determined', 'tall matrix', 'independent columns'],
    formulaId: 'la-m7-f4',
    formulaFallback: 'A = QR  ⇒  R x̂ = Qᵀb  (2mn² flops)',
    why: 'QR solves over-determined least squares in 2mn² flops with much better numerical stability than forming AᵀA.',
  },
  {
    id: 'la-b13',
    prompt: 'Verify in 5 seconds whether a candidate vector x̂ is truly the global least-squares minimizer of ‖Ax − b‖².',
    correctModel: 'Check residual orthogonality Aᵀ(Ax̂ − b) = 0',
    choices: ['Check ‖x̂‖ = 1', 'Check residual orthogonality Aᵀ(Ax̂ − b) = 0', 'Check Ax̂ = b', 'Check det(A) ≠ 0'],
    cueWords: ['Verify', 'global least-squares minimizer'],
    formulaId: 'la-m7-f2',
    formulaFallback: 'Aᵀ(Ax̂ − b) = 0',
    why: 'x̂ minimizes ‖Ax − b‖² iff the residual r̂ = Ax̂ − b is orthogonal to every column of A: Aᵀr̂ = 0.',
  },
  {
    id: 'la-b14',
    prompt: 'A degree-12 polynomial gets 0.001 training RMS on 13 noisy points, while a degree-2 polynomial gets 0.15.',
    correctModel: 'Use held-out validation / K-fold CV (degree 12 is overfitting)',
    choices: ['Pick degree 12 immediately', 'Use held-out validation / K-fold CV (degree 12 is overfitting)', 'Add a₁ = 1', 'Switch to Least Norm'],
    cueWords: ['degree-12', 'training RMS', 'noisy points'],
    formulaId: 'la-m8-f3',
    formulaFallback: 'Select degree p by validation / test RMS',
    why: 'Interpolating noisy points drives training RMS to ~0 while ruining out-of-sample generalization.',
  },
  {
    id: 'la-b15',
    prompt: 'In a skewed Boolean classifier sign(f̃(x) − α), you increase α to reduce false alarms.',
    correctModel: 'FPR drops and TPR drops',
    choices: ['FPR drops and TPR drops', 'FPR drops and TPR rises', 'Both FPR and TPR rise', 'No effect on confusion matrix'],
    cueWords: ['skewed', 'increase α', 'false alarms'],
    formulaId: 'la-m8-f4',
    formulaFallback: 'f̂(x) = sign(f̃(x) − α)',
    why: 'A higher threshold α makes +1 harder to trigger, lowering both false positive rate and recall (TPR).',
  },
  {
    id: 'la-b16',
    prompt: 'Rewrite minimize ‖A₁x − b₁‖² + 25‖A₂x − b₂‖² as a single stacked least squares matrix Ã.',
    correctModel: 'Stack [A₁ ; 5 A₂] (using √λ = √25 = 5)',
    choices: ['Stack [A₁ ; 25 A₂]', 'Stack [A₁ ; 5 A₂] (using √λ = √25 = 5)', 'Stack [A₁ ; 625 A₂]', 'Use KKT matrix'],
    cueWords: ['+ 25‖A₂x − b₂‖²', 'stacked'],
    formulaId: 'la-m9-f2',
    formulaFallback: 'Ã = [ √λ₁ A₁ ; √λ₂ A₂ ]',
    why: 'Always stack √λ_i so that squaring the norm recovers λ_i ‖A_i x − b_i‖².',
  },
  {
    id: 'la-b17',
    prompt: 'Wide matrix C ∈ R^{3×12} with independent rows: find the shortest vector x satisfying Cx = d.',
    correctModel: 'Least Norm right pseudo-inverse Cᵀ(CCᵀ)⁻¹d',
    choices: ['(CᵀC)⁻¹Cᵀd', 'Least Norm right pseudo-inverse Cᵀ(CCᵀ)⁻¹d', 'Tikhonov with λ = 1', 'QR of C'],
    cueWords: ['Wide matrix', 'shortest vector', 'Cx = d'],
    formulaId: 'la-m10-f2',
    formulaFallback: 'x̂ = Cᵀ(CCᵀ)⁻¹d = C†d',
    why: 'For wide C, CCᵀ is small and invertible; x̂ = Cᵀ(CCᵀ)⁻¹d minimizes ‖x‖² subject to Cx = d.',
  },
  {
    id: 'la-b18',
    prompt: 'Fit a piecewise cubic spline with smooth value and slope continuity at interior knots while minimizing data error.',
    correctModel: 'Constrained Least Squares (KKT system of size (n+p)×(n+p))',
    choices: ['Unconstrained LS', 'Constrained Least Squares (KKT system of size (n+p)×(n+p))', 'Leslie population matrix', 'Boolean classification'],
    cueWords: ['cubic spline', 'continuity', 'interior knots'],
    formulaId: 'la-m10-f5',
    formulaFallback: 'p(a_k) = q(a_k),  p′(a_k) = q′(a_k)',
    why: 'Knot continuity p(a)=q(a), p′(a)=q′(a) forms linear equality constraints Cx = 0 solved via KKT.',
  },
];
