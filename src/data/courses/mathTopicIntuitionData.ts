export interface MathTopicIntuition {
  readonly coreIdea: string;
  readonly variables: readonly { readonly symbol: string; readonly meaning: string }[];
  readonly workedRecipe: {
    readonly example: string;
    readonly result: string;
  };
  readonly visualPrompt: string;
}

export const MATH_TOPIC_INTUITION_BY_MODULE: Readonly<Record<string, MathTopicIntuition>> = {
  // === IEEE Std 754-2019 ===
  'ieee-m1': {
    coreIdea:
      'Floating-point stores numbers like binary scientific notation: a sign bit s, a shifted exponent E = e + B (adding a bias B avoids negative exponent bits), and trailing fraction bits f after an implicit leading 1.',
    variables: [
      { symbol: 's', meaning: 'sign bit (0 = positive, 1 = negative)' },
      { symbol: 'E = e + B', meaning: 'stored exponent with bias B = 2^(w−1) − 1 (127 in binary32)' },
      { symbol: '1 + f', meaning: 'full significand: hidden leading 1 plus stored bits f' },
    ],
    workedRecipe: {
      example: 'Halve 6.0 until it lands in [1, 2): 6.0 → 3.0 → 1.5 (2 halvings), so 6.0 = 1.5 × 2² (e = +2, bias B = 127)',
      result: 'E = 2 + 127 = 129 (significand 1 + 0.5 = 1.5)',
    },
    visualPrompt:
      'Flip an amber Exponent bit in the Bit-Flipper below and watch 2^(E−127) double or halve immediately.',
  },
  'ieee-m2': {
    coreIdea:
      'Just as 1/3 repeats forever in decimal, 1/10 = 0.000110011... repeats infinitely in base 2 — only fractions whose reduced denominator is a power of 2 are exact. Integers stay exact until 2^p, where spacing jumps from 1 to 2.',
    variables: [
      { symbol: 'binary32', meaning: '1 sign + 8 exp + 23 frac (p = 24 exact bits)' },
      { symbol: 'binary64', meaning: '1 sign + 11 exp + 52 frac (p = 53 exact bits)' },
      { symbol: '2^p', meaning: 'largest integer threshold before odd integers drop out' },
    ],
    workedRecipe: {
      example: '0x40A00000 → expand top 4 hex digits: 0100 0000 1010 0000₂ → split 0 | 10000001 (128+1=129, e=2) | 010... (f = ¼ = 0.25)',
      result: 'x = +(1 + 0.25) × 2² = 5.0',
    },
    visualPrompt:
      'Notice the repeating ...10011001... pattern in the blue Fraction bits for 0.1, or type a hex code to decode it live.',
  },
  'ieee-m3': {
    coreIdea:
      'As floating-point numbers grow larger, the gap between neighboring representable values doubles at every power of 2 (called 1 ULP, ulp(x) = 2^(e−t)). Near zero (E = 0), hardware switches to subnormal mode — dropping the hidden leading 1 so values step smoothly down to zero instead of falling off a cliff.',
    variables: [
      { symbol: 'ulp(x)', meaning: '2^(e−t), exact gap to the next representable float' },
      { symbol: 'ε_mach', meaning: 'ulp(1) = 2^(1−p), spacing right at 1.0' },
      { symbol: 'e_min', meaning: '1 − B (−126 in binary32), fixed exponent for E = 0 subnormals' },
    ],
    workedRecipe: {
      example: 'In binary32 (t = 23) at x = 2^26 (e = 26): ulp(x) = 2^(26−23)',
      result: 'Spacing = 2³ = 8; min subnormal uses 2^(−126) × 2^(−23) = 2^(−149)',
    },
    visualPrompt:
      'Inspect the Subnormal badge below (E = 0, fixed exponent −126) and compare ULP spacing as you flip higher bits.',
  },
  'ieee-m4': {
    coreIdea:
      'To stop rounding sums from drifting upward over millions of operations, IEEE 754 defaults to roundTiesToEven: exact half-ULP ties always round toward the neighbor whose last bit is 0. All-1 exponent bits encode ±∞ (f = 0) or NaN (f ≠ 0).',
    variables: [
      { symbol: 'LSB = 0', meaning: 'even tie-breaking target when distance is exactly 0.5 ulp' },
      { symbol: 'E = max', meaning: 'f = 0 means ±∞; f ≠ 0 means quiet/signaling NaN' },
      { symbol: 'decimal64', meaning: 'base-10 format storing p = 16 exact decimal digits' },
    ],
    workedRecipe: {
      example: 'Halfway tie between 2^25 (LSB = 0) and 2^25 + 4 (LSB = 1)',
      result: 'Rounds to even neighbor 2^25 = 33,554,432; ∞ − ∞ → NaN',
    },
    visualPrompt:
      'Switch presets between qNaN, +Inf, and -0.0 below to inspect how sign, all-1 exponent, and payload bits change.',
  },

  // === Probability & Stochastics ===
  'prob-m1': {
    coreIdea:
      'Conditioning on event B discards every outcome outside B and rescales remaining probabilities by P(B). Bayes’ Theorem flips P(A | B) into P(B | A) so rare priors are never ignored.',
    variables: [
      { symbol: 'P(A | B)', meaning: 'share of event B where A also holds: P(A ∩ B) / P(B)' },
      { symbol: 'P(B)', meaning: 'total probability across disjoint partition branches' },
      { symbol: 'P(A ∩ B)', meaning: 'both events happen together; equals P(A)P(B) only when independent' },
    ],
    workedRecipe: {
      example: '10% defect rate (so 90% good = 1 − 10%), 90% detection on defects, 5% false alarm on good units',
      result: 'P(Defect | +) = (0.90 × 0.10) / (0.90 × 0.10 + 0.05 × 0.90) = 0.09 / (0.09 + 0.045) = 0.09 / 0.135 = 2/3',
    },
    visualPrompt:
      'Adjust the prior and likelihood sliders below to watch posterior probability shift as the green overlap (the intersection P(A ∩ B), i.e., true positives) shrinks.',
  },
  'prob-m2': {
    coreIdea:
      'Counting decides numerator/denominator sizes: permutations count ordered lists while combinations count unordered subsets. A discrete random variable maps each outcome to a numeric score x with probability jumps in its CDF F(x).',
    variables: [
      { symbol: 'C(n, k)', meaning: 'n! / (k!(n−k)!), ways to pick k items when order does not matter' },
      { symbol: 'P_X(x)', meaning: 'Probability Mass Function (PMF): jump height at value x (CDF F(x) = Cumulative Distribution Function)' },
      { symbol: 'E[X]', meaning: 'expected value (probability-weighted average ∑ x · P_X(x))' },
    ],
    workedRecipe: {
      example: 'Choose 2 servers from 5 (order ignored): C(5, 2) = (5 × 4) / 2',
      result: '10 subsets; CDF F(x) jumps up by P_X(x) at each possible value',
    },
    visualPrompt:
      'Step through the discrete staircase CDF below to see how PMF spikes translate into cumulative jumps.',
  },
  'prob-m3': {
    coreIdea:
      'Binomial(n, p) counts successes in n fixed trials, Geometric(p) counts trials until the first success (memoryless!), and Poisson(λ) models rare independent arrivals over time or space.',
    variables: [
      { symbol: 'Binomial', meaning: 'fixed n trials → E = np, Var = np(1−p)' },
      { symbol: 'Geometric', meaning: 'wait for 1st hit → E = 1/p, P(X > k) = (1−p)^k' },
      { symbol: 'Poisson', meaning: 'rare event rate λ → P(k) = e^(−λ) λ^k / k! (e^(−λ) is the chance of 0 arrivals, from (1 − λ/n)^n → e^(−λ) as n → ∞)' },
    ],
    workedRecipe: {
      example: 'n = 100 trials with success p = 0.02 → λ = np = 2',
      result: 'P(0 hits) ≈ e^(−2) ≈ 0.1353 via Poisson approximation',
    },
    visualPrompt:
      'Sweep trials n while holding λ = np fixed below to see Binomial bars converge onto Poisson.',
  },
  'prob-m4': {
    coreIdea:
      'When measuring a smooth quantity like wait time or voltage, hitting one exact number has zero chance — probability is the shaded area under a density curve f(x). Exponential curves model memoryless waits, while bell curves standardize to Z = (x − μ)/σ so any interval reads straight from Φ(z) and Q(z).',
    variables: [
      { symbol: 'f_X(x)', meaning: 'lowercase f(x) = Probability Density Function (PDF, curve height); uppercase F(x) = Cumulative Distribution Function (CDF, shaded area to the left)' },
      { symbol: 'Exp(λ)', meaning: 'mean wait 1/λ; memoryless survival P(T > t) = e^(−λt)' },
      { symbol: 'Φ(z) & Q(z)', meaning: 'Φ(z) = P(Z ≤ z) left area and Q(z) = P(Z > z) = 1 − Φ(z) right tail, where z = (x − μ)/σ' },
    ],
    workedRecipe: {
      example: 'Normal with μ = 10, σ = 2 → find P(X > 13): z = (13 − 10) / 2 = 1.5',
      result: 'P(X > 13) = 1 − Φ(1.5) = Q(1.5) ≈ 0.0668',
    },
    visualPrompt:
      'Drag bounds or switch between Exponential and Gaussian curves below to watch shaded probability area update live.',
  },
  'prob-m5': {
    coreIdea:
      'With two random variables (X, Y), probability lives on a 2D support region (such as a triangle). Finding marginal densities or CDFs F(x, y) means integrating only where the query box {u ≤ x, v ≤ y} intersects the valid support.',
    variables: [
      { symbol: 'f_{X,Y}(x,y)', meaning: 'joint height on valid 2D support (integrates to 1)' },
      { symbol: 'f_X(x)', meaning: 'marginal PDF found by integrating out y across its valid bounds' },
      { symbol: 'Independent', meaning: 'requires rectangular support AND f_{X,Y}(x,y) = f_X(x)f_Y(y)' },
    ],
    workedRecipe: {
      example: 'Support 0 ≤ y ≤ x ≤ 1: integrate dy from 0 to x to get marginal f_X(x)',
      result: 'Bounds depend on x, so X and Y cannot be independent',
    },
    visualPrompt:
      'Move x and y sliders below to see Zone A (full triangle) switch into Zone B (clipped trapezoid).',
  },
  'prob-m6': {
    coreIdea:
      'Expectation always adds linearly (E[X + Y] = E[X] + E[Y]), even when variables are correlated. Variance, however, picks up a 2·Cov(X, Y) cross-term whenever X and Y move together.',
    variables: [
      { symbol: 'Cov(X, Y)', meaning: 'E[XY] − E[X]E[Y], measures linear co-movement' },
      { symbol: 'ρ_{X,Y}', meaning: 'Cov / (σ_X σ_Y), normalized correlation in [−1, +1]' },
      { symbol: 'Var(X + Y)', meaning: 'Var(X) + Var(Y) + 2·Cov(X, Y)' },
    ],
    workedRecipe: {
      example: 'Var(X)=4 (σ_X = √4 = 2), Var(Y)=9 (σ_Y = √9 = 3), ρ = −0.5 ⇒ Cov = −0.5(2)(3) = −3',
      result: 'Var(X + Y) = 4 + 9 + 2(−3) = 7',
    },
    visualPrompt:
      'Drag correlation ρ below to tilt the scatter ellipse and see how Var(X + Y) reacts.',
  },
  'prob-m7': {
    coreIdea:
      'When an average depends on a hidden random stage (like how many shoppers walk in), break the calculation in two: find the average for a fixed stage first, then average over all stages (Law of Total Expectation E[X] = E[E[X | Y]]). Total variance splits the same way via EVE’s Law.',
    variables: [
      { symbol: 'Tower Law', meaning: 'E[X] = E[E[X | Y]]' },
      { symbol: 'EVE’s Law', meaning: 'Var(X) = E[Var(X | Y)] + Var(E[X | Y])' },
      { symbol: 'f_{X|Y}', meaning: 'slice of joint PDF divided by marginal f_Y(y)' },
    ],
    workedRecipe: {
      example: 'N ~ Poisson(3) shoppers, each spends X_i with mean 10: E[Total | N] = 10N',
      result: 'E[Total] = E[10N] = 10 · 3 = 30',
    },
    visualPrompt:
      'Use the derived & conditional lab below to watch conditional means combine into overall mean and variance.',
  },
  'prob-m8': {
    coreIdea:
      'To predict an unseen measurement X from a noisy clue Y using a straight line a + bY, the best linear estimator (LMMSE) picks slope Cov(X, Y) / Var(Y). That choice makes the leftover prediction error completely uncorrelated with your clue Y.',
    variables: [
      { symbol: 'X̂_L(Y)', meaning: 'μ_X + ρ(σ_X/σ_Y)(Y − μ_Y), best linear predictor' },
      { symbol: 'MMSE', meaning: '(1 − ρ²) Var(X), leftover prediction error variance' },
      { symbol: 'C_X', meaning: 'covariance matrix with variances on the diagonal' },
    ],
    workedRecipe: {
      example: 'μ_X = 0, μ_Y = 0, Var(X) = 16, ρ = 0.5 ⇒ error variance = (1 − 0.25) × 16',
      result: 'LMMSE error variance = 12 (25% variance reduction)',
    },
    visualPrompt:
      'Vary correlation ρ below to see the regression line tighten onto the data cloud and shrink MMSE.',
  },
  'prob-m9': {
    coreIdea:
      'Averaging n independent samples shrinks variance by 1/n (standard deviation shrinks by 1/√n), which drives the sample mean toward μ (Law of Large Numbers). By the Central Limit Theorem, standardized sums look Gaussian for large n.',
    variables: [
      { symbol: 'Var(M_n)', meaning: 'σ² / n, so Std(M_n) = σ / √n' },
      { symbol: 'Chebyshev', meaning: 'P(|X − μ| ≥ c) ≤ Var(X) / c² (needs no distribution shape)' },
      { symbol: 'CLT', meaning: '(S_n − nμ) / (σ√n) → Normal(0, 1)' },
    ],
    workedRecipe: {
      example: 'n = 100 samples with μ = 50, σ = 10: Std(M_100) = 10 / √100 = 1',
      result: 'Z-score for M_100 ≥ 52 is (52 − 50) / 1 = 2 → Q(2)',
    },
    visualPrompt:
      'Increase sample size n below to watch sample-mean spread narrow and CLT approximation sharpen.',
  },
  'prob-m10': {
    coreIdea:
      'A Markov chain moves step-by-step according to transition probabilities P_ij that depend only on the current state, not past history. Multiplying probability row vectors by P (or solving πP = π) reveals long-run steady-state fractions.',
    variables: [
      { symbol: 'P_{ij}', meaning: 'probability of stepping from state i to state j next step' },
      { symbol: 'P^n', meaning: 'n-step transition matrix (rows always sum to 1)' },
      { symbol: 'πP = π', meaning: 'stationary balance equations with ∑ π_i = 1' },
    ],
    workedRecipe: {
      example: '2 states with p_12 = 0.3, p_21 = 0.6: balance 0.3·π₁ = 0.6·π₂ with π₁ + π₂ = 1',
      result: 'π₁ = 2/3, π₂ = 1/3',
    },
    visualPrompt:
      'Step n forward in the Markov power simulator below to watch state occupancy converge toward π.',
  },

  // === Linear Algebra (VMLS) ===
  'la-m1': {
    coreIdea:
      'A vector packs related measurements into an ordered list so scaling and adding operate entry-by-entry. The inner product a^T b multiplies matching components and sums them — powering weighted sums, cash-flow NPV, and flop counts (~2n ops).',
    variables: [
      { symbol: 'αx + βy', meaning: 'linear combination (entry-wise weighted sum of two vectors)' },
      { symbol: 'a^T b', meaning: 'inner product ∑ a_i b_i (~2n flops: n multiplies + n adds)' },
      { symbol: 'nnz(x)', meaning: 'count of nonzero entries in sparse vector x' },
    ],
    workedRecipe: {
      example: 'c = (−10, 11), discount d = (1, 1/1.1) → d^T c = 1(−10) + (1/1.1)(11)',
      result: 'NPV = −10 + 10 = 0',
    },
    visualPrompt:
      'Drag the vectors in the geometry plane below to inspect how combinations and inner products respond.',
  },
  'la-m2': {
    coreIdea:
      'A function f is linear if scaling/adding inputs scales/adds outputs directly (f(0) = 0); affine functions shift a linear map by a constant offset (f(x) = Ax + b). Taylor approximations linearize curved functions around a point z using the gradient.',
    variables: [
      { symbol: 'f(αx + βy)', meaning: 'αf(x) + βf(y) for linear maps (always f(0) = 0)' },
      { symbol: 'Ax + b', meaning: 'affine map (adds nonzero offset b at x = 0)' },
      { symbol: '∇f(z)^T(x−z)', meaning: 'first-order linear tangent approximation near z' },
    ],
    workedRecipe: {
      example: 'f(x) = 3x₁ − 2x₂ + 5 at x = 0 gives f(0) = 5 ≠ 0',
      result: 'Affine (not linear) with linear part a = (3, −2) and offset b = 5',
    },
    visualPrompt:
      'Compare how linear maps keep the origin fixed while affine shifts translate vectors in space.',
  },
  'la-m3': {
    coreIdea:
      'Euclidean norm ‖x‖ = √(x^T x) measures total vector length, while rms(x) = ‖x‖/√n gives typical entry size regardless of dimension. Correlation ρ takes the cosine similarity of DE-MEANED vectors (after subtracting each vector’s average).',
    variables: [
      { symbol: '‖x‖', meaning: '√(∑ x_i²), Euclidean length (distance is ‖x − y‖)' },
      { symbol: 'rms(x)', meaning: '‖x‖ / √n, root-mean-square magnitude per entry' },
      { symbol: 'ρ', meaning: 'cosine angle between centered vectors (a − avg(a)) and (b − avg(b))' },
    ],
    workedRecipe: {
      example: 'a = (1, 3, 5) has avg = 3 → centered vector ã = (−2, 0, 2)',
      result: 'If a^T b = 0, de-meaned ã^T b̃ can still be nonzero so ρ ≠ 0!',
    },
    visualPrompt:
      'Change vector angles below to watch the inner product, projection, and cosine angle track alignment.',
  },
  'la-m4': {
    coreIdea:
      'Matrix-vector multiplication y = Ax mixes columns of A weighted by entries of x. In graph incidence matrices A, Ax measures net flow conservation at nodes while A^T v measures potential differences across every edge.',
    variables: [
      { symbol: 'y = Ax', meaning: 'linear combination of A’s columns (cost 2mn dense flops)' },
      { symbol: 'Ax = 0', meaning: 'flow conservation at graph nodes (inflow = outflow)' },
      { symbol: '‖A^T v‖²', meaning: 'Dirichlet smoothness energy across graph edges' },
    ],
    workedRecipe: {
      example: 'Matrix A (3×2) times x = (2, −1): y = 2·col₁(A) − 1·col₂(A)',
      result: 'Multiply each column by x_j and sum; dense cost = 2(3)(2) = 12 flops',
    },
    visualPrompt:
      'Inspect how applying matrix A transforms vectors and powers over time in the matrix lab below.',
  },
  'la-m5': {
    coreIdea:
      'Any linear transformation is completely revealed by where it sends the unit basis arrows — those outputs become the columns of its matrix A. The exact same matrix-vector rule powers price elasticity, local nonlinear Jacobians Df(z), batch regression, and chemical equation balancing.',
    variables: [
      { symbol: 'A[:, j] = f(e_j)', meaning: 'j-th column is the output on unit basis vector e_j' },
      { symbol: 'Df(z)', meaning: 'Jacobian matrix of partial derivatives ∂f_i/∂x_j at z' },
      { symbol: '[R −P]x = 0', meaning: 'stoichiometric atom-conservation nullspace equation' },
    ],
    workedRecipe: {
      example: 'Map f(x) = (2x₁ − x₂, x₁ + 3x₂): evaluate on e₁ = (1, 0) and e₂ = (0, 1)',
      result: 'Columns are f(e₁) = (2, 1) and f(e₂) = (−1, 3) ⇒ A = [[2, −1], [1, 3]]',
    },
    visualPrompt:
      'Drag the 2×2 matrix entries in the transform lab below to watch unit basis vectors e₁ and e₂ map to the columns of A.',
  },
  'la-m6': {
    coreIdea:
      'Time-varying systems follow x_{t+1} = A x_t (+ B u_t), unrolling simply as repeated matrix powers A^t x_0. Markov transitions, population Leslie models, and epidemic SIR flows all evolve via this single matrix-step update.',
    variables: [
      { symbol: 'x_{t+1}', meaning: 'next state vector = A x_t + B u_t' },
      { symbol: 'A^t x_0', meaning: 'state after t steps without control input' },
      { symbol: 'Spectral', meaning: 'growth or decay depends on whether magnitudes |λ| exceed 1' },
    ],
    workedRecipe: {
      example: 'x_0 = (100, 0) with 20% moving 1→2 and 50% staying in 2',
      result: 'x_1 = (80, 20), next step multiplies x_1 by the same matrix A',
    },
    visualPrompt:
      'Run time steps in the dynamical system simulator below to see trajectories converge or oscillate.',
  },
  'la-m7': {
    coreIdea:
      'When an overdetermined system Ax ≈ b has more equations than unknowns (no exact solution), Least Squares picks x̂ minimizing the sum of squared residuals ‖Ax − b‖². Geometrically, the residual r = Ax̂ − b stands strictly perpendicular to every column of A (A^T r = 0).',
    variables: [
      { symbol: 'A^T A x̂ = A^T b', meaning: 'Normal Equations for best-fit estimate x̂ (multiplying by A^T turns tall A into square A^T A)' },
      { symbol: 'r̂ = Ax̂ − b', meaning: 'optimal residual vector orthogonal to A (A^T r̂ = 0); ‖Ax − b‖² = sum of squared errors' },
      { symbol: '2mn²', meaning: 'QR factorization flops (linear in data rows m, quadratic in features n)' },
    ],
    workedRecipe: {
      example: 'Fit constant c to (1, 5, 9) → minimize (c−1)² + (c−5)² + (c−9)²',
      result: 'A = 1_3 ⇒ ĉ = (1 + 5 + 9)/3 = 5 (the sample mean!)',
    },
    visualPrompt:
      'Look at the red vertical residual bars and Pareto curve below to see Least Squares minimize squared vertical misses.',
  },
  'la-m8': {
    coreIdea:
      'You can fit curves, polynomials, or classifiers using Least Squares as long as the model stays linear in the weights θ: ŷ = θ₁f₁(x) + ··· + θ_p f_p(x). Always evaluate models on held-out test data and watch class precision/recall trade-offs.',
    variables: [
      { symbol: 'A_{ij}', meaning: 'basis feature f_j evaluated on data sample x^(i)' },
      { symbol: 'RMS error', meaning: '√(‖Aθ − y‖² / m), typical prediction miss' },
      { symbol: 'TPR / FPR', meaning: 'true-positive vs false-positive rates across thresholds' },
    ],
    workedRecipe: {
      example: 'Straight-line fit ŷ = α + βx: A has column 1 = [1...1] and column 2 = x',
      result: 'Normal equations give slope β = Cov(x, y) / Var(x)',
    },
    visualPrompt:
      'Adjust the regularization parameter below to compare best-fit data tracking against flatter smoother slopes.',
  },
  'la-m9': {
    coreIdea:
      'Multi-objective Least Squares balances competing goals (like matching data J₁ while keeping weights small J₂) by minimizing J₁ + λ J₂, which cleanly stacks into one single Least Squares matrix using √λ weights (Tikhonov / ridge regularization).',
    variables: [
      { symbol: 'λ ≥ 0', meaning: 'trade-off weight penalizing large parameters ‖θ‖²' },
      { symbol: '√λ·I', meaning: 'stacked matrix block turning J₁ + λ‖θ‖² into ordinary LS' },
      { symbol: 'Pareto', meaning: 'optimal curve trading lower residual J₁ vs smaller norm J₂' },
    ],
    workedRecipe: {
      example: 'Stack [A ; √λ I] θ ≈ [b ; 0] ⇒ [A^T, √λ I][A ; √λ I] = A^T A + (√λ)² I = A^T A + λ I',
      result: 'Guaranteed invertible even when columns of A are nearly collinear!',
    },
    visualPrompt:
      'Slide λ below and watch the amber dot ride along the green Pareto curve between OLS fit and weight shrinkage.',
  },
  'la-m10': {
    coreIdea:
      'Constrained Least Squares minimizes ‖Ax − b‖² while forcing linear constraints Cx = d to hold exactly. By KKT optimality, the objective gradient 2A^T(Ax̂ − b) points perpendicular to the constraint surface via Lagrange multipliers z.',
    variables: [
      { symbol: 'Cx = d', meaning: 'hard linear equality constraints (0 tolerance)' },
      { symbol: 'z ∈ R^p', meaning: 'Lagrange multiplier vector in the (n+p)×(n+p) KKT block system' },
      { symbol: 'Least Norm', meaning: 'special case A = I, b = 0: x̂ = C^T (CC^T)⁻¹ d' },
    ],
    workedRecipe: {
      example: 'Closest point to (0, 0) on line 3x₁ + 4x₂ = 10 → C = [3 4], CC^T = 3² + 4² = 25',
      result: 'x̂ = (10/25)·(3, 4) = (1.2, 1.6), shortest distance √(1.2² + 1.6²) = 2',
    },
    visualPrompt:
      'Expand the distance circle from target b below until it kisses the amber constraint line at the perpendicular KKT point.',
  },

  // === Signals & Systems ===
  'sns-m1': {
    coreIdea:
      'Any recording splits cleanly into a mirror-symmetric (even) half and a sign-flipped (odd) half. When sketching a shifted and stretched wave x(at − b), always shift in time first (+b) and stretch or compress horizontally second (by 1/a).',
    variables: [
      { symbol: 'x_e(t)', meaning: 'even mirror ½[x(t) + x(−t)] (cosine-like symmetry)' },
      { symbol: 'x(at − b)', meaning: 'shift right by b first, then scale time axis by 1/a' },
      { symbol: 'N₀', meaning: 'smallest integer period where Ω/(2π) = m/N₀ in lowest terms' },
    ],
    workedRecipe: {
      example: 'x[n] = e^(j(π/3)n): Ω/(2π) = (π/3)/(2π) = 1/6',
      result: 'Fundamental period N₀ = 6 samples',
    },
    visualPrompt:
      'Experiment with time shift, scaling, and even/odd folding right in the Signal Operations lab below.',
  },
  'sns-m2': {
    coreIdea:
      'Systems are classified by 5 concrete tests: Linearity (superposition), Time-Invariance (shift commutes), Causality (depends only on present/past), Memorylessness (depends only on current t), and BIBO Stability (bounded input guarantees bounded output).',
    variables: [
      { symbol: 'LTI', meaning: 'Linear + Time-Invariant → completely specified by impulse response h' },
      { symbol: 'Causal', meaning: 'output y(t₀) never reads input x(t) for t > t₀' },
      { symbol: 'BIBO', meaning: '∫|h(t)|dt < ∞ (CT) or ∑|h[n]| < ∞ (DT)' },
    ],
    workedRecipe: {
      example: 'System y(t) = x(2t) evaluated at t = 1 reads x(2) from the future',
      result: 'Non-causal (reads ahead of current time for t > 0)',
    },
    visualPrompt:
      'Test shifting and scaling transformations in the signal canvas below to inspect time-invariance and causality.',
  },
  'sns-m3': {
    coreIdea:
      'A digital feedback loop remembers its previous output; writing a 1-sample delay as operator ℛ turns recursive loops into ordinary fractions H(ℛ). The roots of the denominator (poles) immediately reveal whether the loop fades smoothly (|p_k| < 1) or explodes.',
    variables: [
      { symbol: 'ℛ', meaning: 'unit right-shift operator (delays signal by 1 sample)' },
      { symbol: 'H(ℛ)', meaning: 'numerator(ℛ) / denominator(ℛ) rational system filter' },
      { symbol: '|p_k| < 1', meaning: 'pole inside unit circle ⇒ decaying stable mode p_k^n' },
    ],
    workedRecipe: {
      example: 'y[n] − 0.8 y[n−1] = x[n] ⇒ (1 − 0.8ℛ)Y = X ⇒ pole at z = 0.8',
      result: '|0.8| < 1 ⇒ causal system is stable and decays smoothly',
    },
    visualPrompt:
      'Drag poles inside and outside the z-plane unit circle below to hear/see stability and ringing change.',
  },
  'sns-m4': {
    coreIdea:
      'Replacing delay ℛ by 1/z translates operator fractions directly into the z-plane transfer function H(z). Pole locations inside |z| = 1 yield decaying natural modes, poles near the angle θ oscillate faster, and zeros notch out matching frequencies.',
    variables: [
      { symbol: 'ℛ → 1/z', meaning: 'direct map from delay operator to transfer function H(z)' },
      { symbol: 'Poles ×', meaning: 'denominator roots determining modes & stability' },
      { symbol: 'Zeros ○', meaning: 'numerator roots attenuating frequencies near |z| = 1' },
    ],
    workedRecipe: {
      example: 'H(z) = z / (z − 0.5) has 1 pole at z = 0.5 and 1 zero at z = 0',
      result: 'Causal response h[n] = (0.5)^n u[n] is stable (|0.5| < 1)',
    },
    visualPrompt:
      'Move poles and zeros around the unit circle below and watch the frequency response peak near poles and dip near zeros.',
  },
  'sns-m5': {
    coreIdea:
      'Two completely different digital signals can share the exact same Z-transform fraction X(z) — the Region of Convergence (ROC) ring tells them apart. Causal signals converge outside their outermost pole, and a causal filter is stable whenever that ring covers the unit circle |z| = 1.',
    variables: [
      { symbol: 'Causal ROC', meaning: '|z| > max |p_k| (outside outermost pole)' },
      { symbol: 'Two-sided ROC', meaning: 'ring r₁ < |z| < r₂ between inner and outer poles' },
      { symbol: 'BIBO test', meaning: 'ROC contains the unit circle |z| = 1' },
    ],
    workedRecipe: {
      example: 'Causal x[n] = (0.6)^n u[n] has pole at 0.6 → ROC is |z| > 0.6',
      result: 'Unit circle |z| = 1 > 0.6 lies in ROC ⇒ DTFT exists & sequence is summable',
    },
    visualPrompt:
      'Drag a pole across |z| = 1 in the z-plane below to inspect when the ROC contains the unit circle.',
  },
  'sns-m6': {
    coreIdea:
      'Sampling at rate f_s copies a signal’s spectrum every f_s Hz. To reconstruct the original waveform without high frequencies folding back as fake low-frequency aliases, sample strictly faster than Nyquist: f_s > 2 f_max.',
    variables: [
      { symbol: 'f_Nyq = 2f_max', meaning: 'minimum threshold rate to avoid spectral overlap' },
      { symbol: 'f_alias', meaning: '|f_in − k·f_s| folded inside [−f_s/2, f_s/2]' },
      { symbol: 'SNR_q', meaning: '≈ 6.02·B + 1.76 dB — each extra bit doubles resolution (+20 log₁₀ 2 ≈ 6.02 dB), plus 1.76 dB for a full-scale sine wave' },
    ],
    workedRecipe: {
      example: 'Input f₀ = 70 Hz sampled at f_s = 100 Hz → nearest integer k=1 gives |70 − 100|',
      result: 'Apparent aliased frequency = 30 Hz (phase-inverted)',
    },
    visualPrompt:
      'Lower sampling rate f_s below 2 f_max in the ADC sampler below to watch spectral copies overlap and create an alias.',
  },
  'sns-m7': {
    coreIdea:
      'Real circuits and mechanical systems both vibrate (ω) and decay or grow (σ) at the same time. The Laplace transform packs both into s = σ + jω so differential equations become algebra — and a causal system stays stable whenever every pole sits in the left half-plane (Re(s) < 0).',
    variables: [
      { symbol: 'LHP', meaning: 'Re(s) < 0, exponential decay e^(σt) → 0 as t → ∞' },
      { symbol: 'ROC', meaning: 'vertical strip α < Re(s) < β bounded by poles' },
      { symbol: 'FVT', meaning: 'lim_{t→∞} x(t) = lim_{s→0} sX(s) ONLY if all poles of sX(s) have Re < 0' },
    ],
    workedRecipe: {
      example: 'H(s) = 1 / (s + 4) has pole at s = −4 in LHP, ROC Re(s) > −4',
      result: 'Includes jω-axis (Re(s) = 0) ⇒ BIBO stable',
    },
    visualPrompt:
      'Drag s-plane poles left and right of the imaginary axis below to see transient decay turn into exponential blow-up.',
  },
  'sns-m8': {
    coreIdea:
      'Any LTI system responds to an arbitrary input x via Convolution (x * h): flip h, slide it step by step past x, multiply overlaps, and sum/integrate. Lengths add cleanly in discrete time (L + M − 1), while Laplace/Fourier turns convolution into plain multiplication!',
    variables: [
      { symbol: 'y[n]', meaning: '∑_k x[k] h[n − k], flip-shift-multiply-sum overlap' },
      { symbol: 'Length', meaning: 'L-length * M-length produces L + M − 1 output samples' },
      { symbol: 'H(s)X(s)', meaning: 'time-domain convolution becomes frequency multiplication' },
    ],
    workedRecipe: {
      example: 'x[n] length 3 convolved with h[n] length 4 ⇒ 3 + 4 − 1',
      result: 'Output span has 6 nonzero samples max',
    },
    visualPrompt:
      'Slide lag index k in the Convolution lab below to watch the flipped kernel overlap the input and trace y.',
  },
  'sns-m9': {
    coreIdea:
      'Periodic signals break down into discrete harmonic frequencies kω₀ with weights a_k. Passing a periodic wave through an LTI filter simply multiplies each harmonic coefficient a_k by H(jkω₀) — attenuating harmonics above the filter cutoff ω_c.',
    variables: [
      { symbol: 'a_k', meaning: 'harmonic amplitude at frequency kω₀ (a₀ = average DC value)' },
      { symbol: '|H(jω)|', meaning: 'filter gain scaling each harmonic; dB measures power |H|², so 10·log₁₀(|H|²) = 20·log₁₀|H|' },
      { symbol: '−3 dB', meaning: 'cutoff where power drops by half (|H| = 1/√2 ⇒ 10·log₁₀(0.5) ≈ −3 dB)' },
    ],
    workedRecipe: {
      example: '1st-order lowpass H(s) = ω_c / (s + ω_c) rolls off above ω_c at −20 dB/dec (1 decade = 10× higher frequency)',
      result: 'At ω = 10ω_c, magnitude drops ≈ 10× (−20 dB)',
    },
    visualPrompt:
      'Switch between the Asymptotic Bode gain/phase plot and Square-Wave RC harmonics below to watch high harmonics get smoothed.',
  },
  'sns-m10': {
    coreIdea:
      'When a signal isn’t periodic (like a finite pulse), its spectrum becomes continuous: the Fourier Transform X(jω). Narrower pulses in time stretch wider in frequency — a rectangle pulse transforms into a sinc function and vice versa.',
    variables: [
      { symbol: 'rect ↔ sinc', meaning: 'finite pulse duration T ↔ bandwidth ~ 2π/T (duality)' },
      { symbol: 'Parseval', meaning: 'total energy ∫|x(t)|² dt = (1/2π) ∫|X(jω)|² dω' },
      { symbol: 'Modulation', meaning: 'multiplying by cos(ω_c t) shifts spectrum to ±ω_c' },
    ],
    workedRecipe: {
      example: 'Rectangular pulse of width T = 2 and height 1: X(0) = ∫ x(t) dt = area',
      result: 'DC value X(0) = 2; first spectral zero sits at ω = π',
    },
    visualPrompt:
      'Widen or narrow the pulse duration T below and observe the inverse stretch in its sinc spectrum.',
  },
  'sns-m11': {
    coreIdea:
      'Real computers evaluate finite sampled blocks using the N-point DFT (accelerated by FFT in O(N log N) operations). Because the DFT treats every length-N block as circularly periodic, computing linear convolution with FFTs requires zero-padding to N ≥ L + M − 1.',
    variables: [
      { symbol: 'Δf = f_s / N', meaning: 'DFT frequency bin spacing; zero-padding interpolates bins' },
      { symbol: 'N ≥ L+M−1', meaning: 'minimum zero-padded DFT size to prevent circular wrap-around' },
      { symbol: 'Twiddle W_N', meaning: 'clock-hand rotation by 1/N of a full circle (e^(−j2π/N)) used to spin DFT samples' },
    ],
    workedRecipe: {
      example: 'f_s = 1000 Hz with N = 200 samples → bin spacing Δf = 1000 / 200',
      result: 'Δf = 5 Hz per DFT bin; index k=10 reads 50 Hz',
    },
    visualPrompt:
      'Adjust sample count N and zero-padding in the DFT/FFT analyzer below to see spectral resolution and leakage.',
  },
  // === Microprocessor Systems (EL3012) ===
  'mp-m1': {
    coreIdea:
      'A microcontroller (MCU) like ESP32 or ATmega328 packs a CPU, volatile SRAM, non-volatile Flash/EEPROM, and hardware peripherals onto one chip so embedded systems can meet strict real-time deadlines.',
    variables: [
      { symbol: '2^k', meaning: 'byte-addressable memory locations for a k-bit address bus' },
      { symbol: 'T_clk = 1/f', meaning: 'single clock cycle period (12.5 ns at 80 MHz ESP32 APB)' },
      { symbol: 'SRAM vs Flash', meaning: 'volatile fast runtime RAM vs non-volatile software-writable storage' },
    ],
    workedRecipe: {
      example: '14-bit address bus (byte-addressable): 2^14 = 16,384 bytes → divide by 1024',
      result: '16 KiB directly addressable memory',
    },
    visualPrompt:
      'Toggle the 8-bit register switches below to see how hardware bits map directly to binary weights and hex.',
  },
  'mp-m2': {
    coreIdea:
      'Microcontrollers bundle 8 physical pins into a single byte in memory so software can flip one pin without disturbing its neighbors. On ATmega328, DDRx picks Input vs. Output, PORTx drives HIGH/LOW (or enables a pull-up), and PINx reads the live voltage.',
    variables: [
      { symbol: 'DDRx[k]', meaning: '1 = Output pin, 0 = Input pin' },
      { symbol: 'PORTx[k]', meaning: 'Output HIGH/LOW or Internal Pull-Up ON/OFF when DDRx=0' },
      { symbol: '(1 << k)', meaning: 'bitmask selecting pin k without touching other pins' },
    ],
    workedRecipe: {
      example: 'Outputs PC4, PC5, PC6 → DDRC = 2^4 + 2^5 + 2^6 = 16 + 32 + 64',
      result: 'DDRC = 112 (0b01110000 = 0x70)',
    },
    visualPrompt:
      'Click D (DDR) and P (PORT) buttons for pins P7..P0 below to inspect each pin’s live mode and hex value.',
  },
  'mp-m3': {
    coreIdea:
      'MCU GPIO pins are low-power logic signals (3.3 V, ≤ 40 mA on ESP32). LEDs need a series resistor to cap current, relays/motors need a BJT or H-Bridge driver plus a flyback diode to absorb inductive spikes.',
    variables: [
      { symbol: 'R_LED', meaning: '(V_GPIO − V_F) / I_LED current-limiting resistor' },
      { symbol: 'I_coil', meaning: 'V_coil / R_coil; if > 40 mA, an NPN BJT switch is mandatory' },
      { symbol: 'V_avg = D·V_s', meaning: 'average motor voltage under PWM duty cycle D' },
    ],
    workedRecipe: {
      example: 'ESP32 V_GPIO = 3.0 V driving LED (V_F = 2.0 V, I = 10 mA): R = (3.0 − 2.0) / 0.01',
      result: 'R = 100 Ω',
    },
    visualPrompt:
      'Use the GPIO Register Lab below to check output pin states driving LEDs, BJT bases, or H-Bridge inputs.',
  },
  'mp-m4': {
    coreIdea:
      'Sensors speak continuous voltages while microcontrollers speak binary integers. An M-bit ADC slices the voltage range E_FSR into 2^M equal steps of size Q = E_FSR / 2^M: Flash ADCs finish in 1 cycle with 2^M − 1 comparators, while SAR ADCs take M cycles using just 1 comparator.',
    variables: [
      { symbol: 'Q = E_FSR/2^M', meaning: 'quantization step size per LSB (0.806 mV on 12-bit 3.3 V ESP32)' },
      { symbol: '2^M − 1', meaning: 'exact number of comparators in an M-bit Flash ADC' },
      { symbol: 'V_ref·D/2^N', meaning: 'ideal analog output voltage of an N-bit R-2R DAC' },
    ],
    workedRecipe: {
      example: '4-bit R-2R DAC with V_ref = 5.0 V and code D = 10 (1010₂): 5.0 × 10 / 16',
      result: 'V_out = 3.125 V',
    },
    visualPrompt:
      'Slide resolution M and input voltage V_in in the ADC/DAC Lab below to watch Q and digital code D update live.',
  },
  'mp-m5': {
    coreIdea:
      'Hardware timers count divided clock ticks in silicon and trigger short Interrupt Service Routines (ISRs), freeing the CPU from blocking delay() loops. On ESP32, prescaler P = 80 turns 80 MHz into 1 µs per tick.',
    variables: [
      { symbol: 'f_tick = f_APB/P', meaning: 'timer tick frequency after prescaler division' },
      { symbol: 'N_alarm', meaning: 'f_tick · T_target ticks until compare-match interrupt' },
      { symbol: 'volatile', meaning: 'required C qualifier for variables shared between ISR and main loop' },
    ],
    workedRecipe: {
      example: 'ESP32 80 MHz timer with P = 80 (1 MHz = 1 µs/tick) for T = 25 ms',
      result: 'N_alarm = 25,000 ticks',
    },
    visualPrompt:
      'Switch to Timer 80 MHz mode below and vary prescaler P and period T to compute N_alarm.',
  },
  'mp-m6': {
    coreIdea:
      'Asynchronous UART frames every byte with start and stop bits (8N1 = 10 bits/byte), capping byte rate at Baud / 10. I²C shares 2 addressed open-drain wires with pull-ups, while SPI runs full-duplex with 3 shared wires plus 1 CS pin per slave.',
    variables: [
      { symbol: 'L_frame', meaning: '1 start + N_data + N_parity + N_stop (10 for 8N1, 11 for 8E1)' },
      { symbol: 'T_tx', meaning: '(N_bytes · L_frame) / Baud minimum transmission time' },
      { symbol: '3 + N_slaves', meaning: 'total SPI GPIO pins (MOSI, MISO, SCK + N CS lines)' },
    ],
    workedRecipe: {
      example: '1000 ASCII chars at 9600 bps (8N1 → 10 bits/char): 10,000 / 9600',
      result: 'T_tx ≈ 1.042 s',
    },
    visualPrompt:
      'Explore timing budgets in the RTOS & Timing Lab below while keeping UART frame overhead in mind.',
  },
  'mp-m7': {
    coreIdea:
      'Raw sensor readings jitter with noise, and blocking delay() freezes firmware. The Bilinear Transform turns a smooth analog low-pass filter into 1 line of C code using the previous sample (z⁻¹ = x_prev), while Extended FSMs pair states with tick counters for non-blocking timing.',
    variables: [
      { symbol: 'α = ω_c T_s / 2', meaning: 'dimensionless bilinear frequency parameter for 1st-order LPF' },
      { symbol: 'b_0 = α/(1+α)', meaning: 'feedforward gain of 1st-order bilinear digital low-pass filter' },
      { symbol: 'f_s > 2 f_max', meaning: 'Nyquist anti-aliasing condition before ADC sampling' },
    ],
    workedRecipe: {
      example: 'ω_c = 100 rad/s, T_s = 0.01 s → α = 0.5 → b_0 = 0.5 / 1.5',
      result: 'b_0 = 1/3 ≈ 0.333',
    },
    visualPrompt:
      'Use the ADC & Timer Lab below to verify sampling period T_s and timer tick counts for Extended FSM transitions.',
  },
  'mp-m8': {
    coreIdea:
      'When one chip must run both a fast sensor loop and a slow logger without missing deadlines, FreeRTOS preempts lower-priority tasks automatically. Check total CPU load U = Σ C_i/T_i against the Rate-Monotonic bound, use vTaskDelayUntil() to prevent drift, and lock shared buses with a Mutex.',
    variables: [
      { symbol: 'U = Σ C_i/T_i', meaning: 'total CPU utilization (RM guaranteed bound = 0.828 for n = 2)' },
      { symbol: 'H = LCM(T_i)', meaning: 'hyperperiod after which the periodic schedule repeats' },
      { symbol: 'Mutex', meaning: 'mutual exclusion lock with priority inheritance for shared UART/LCD' },
    ],
    workedRecipe: {
      example: 'Task 1 (C₁=2, T₁=10) + Task 2 (C₂=6, T₂=20): U = 0.2 + 0.3',
      result: 'U = 0.50 ≤ 0.828 (schedulable), H = 20 ms',
    },
    visualPrompt:
      'Slide C₁, T₁, C₂, T₂ in the FreeRTOS Lab below to see CPU utilization cross the RM bound and compute LCM hyperperiods.',
  },
};
