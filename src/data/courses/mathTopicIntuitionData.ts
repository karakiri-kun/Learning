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
  'ieee-m5': {
    coreIdea:
      'When E is all ones and f ≠ 0, the leading fraction bit d₁ separates quiet NaN (d₁ = 1) from signaling NaN (d₁ = 0 with nonzero payload). Because NaN is unordered, classical trichotomy breaks — only totalOrder orders every bit pattern cleanly from −qNaN up to +qNaN.',
    variables: [
      { symbol: 'd₁', meaning: 'quiet bit (MSB of fraction): 1 = qNaN, 0 = sNaN' },
      { symbol: 'negate(x)', meaning: 'quiet bit-flip op (distinct from 0 − x on ±0 and sNaN)' },
      { symbol: 'totalOrder', meaning: 'strict canonical chain: −qNaN < −sNaN < −∞ < −0 < +0 < +∞ < +sNaN < +qNaN' },
    ],
    workedRecipe: {
      example: 'Inspect 0xFF800001: s = 1, E = 255, d₁ (bit 22) = 0, payload = 1 ≠ 0',
      result: 'Negative signaling NaN (−sNaN), which sits strictly below −∞ in totalOrder',
    },
    visualPrompt:
      'Toggle d₁ and slide the payload bits above, then pick qNaN and +1 to see !(x < y) diverge from x >= y.',
  },
  'ieee-m6': {
    coreIdea:
      'Separate multiply-then-add rounds twice and can wipe out all significant bits during cancellation. fusedMultiplyAdd computes x·y + z at infinite precision and rounds once; IEEE remainder picks the nearest-even integer multiple; Pmin tells you the fewest decimal digits needed for lossless text round-tripping.',
    variables: [
      { symbol: 'fma(x, y, z)', meaning: 'round(x·y + z) performed with a single final rounding' },
      { symbol: 'remainder', meaning: 'exact x − y·n with n = roundTiesToEven(x/y), bounded by |y|/2' },
      { symbol: 'Pmin(bf)', meaning: '1 + ⌈p·log₁₀(2)⌉ → 5, 9, 17, 36 decimal digits' },
    ],
    workedRecipe: {
      example: 'Let a = 1 + 2^(−27), b = 1 − 2^(−27), c = −1 in binary64 (p = 53)',
      result: 'fl(fl(a·b) + c) = 0, whereas fma(a, b, c) = −2^(−54) exactly',
    },
    visualPrompt:
      'Drag the perturbation slider k past 27 to watch two-step (a×b)−1 collapse to zero while FMA stays exact.',
  },
  'ieee-m7': {
    coreIdea:
      'Instead of halting on arithmetic surprises, IEEE 754 accumulates five sticky status flags (INV, DZ, OFL, UFL, INX) via logical OR. Any single basic operation raises at most two flags, overflow always implies inexact, and exact subnormals raise zero flags unless abruptUnderflow flushes them to zero.',
    variables: [
      { symbol: 'INV / DZ', meaning: 'invalid (0/0 → qNaN) vs divideByZero (1/±0 → ±∞)' },
      { symbol: 'OFL / UFL', meaning: 'overflow and underflow — the only flags that pair with INX' },
      { symbol: 'INX', meaning: 'inexact: rounded result differs from exact real value' },
    ],
    workedRecipe: {
      example: 'Evaluate 2^(−126) / 2 in binary32 with gradual underflow vs abruptUnderflow (FTZ)',
      result: 'Gradual: exact subnormal 2^(−127) with 0 flags; FTZ: +0.0 with UFL + INX',
    },
    visualPrompt:
      'Click operations to watch the 5 sticky bits latch on, then switch rounding mode to RTZ before testing overflow.',
  },
  'ieee-m8': {
    coreIdea:
      'Decimal floating-point stores base-10 integer coefficients c·10^q so values like 1.2 and 1.20 keep distinct trailing-zero precision inside a cohort. Three digits pack into 10 bits using Densely Packed Decimal (DPD), saving 2 bits per triplet over BCD while quantize(x, y) enforces exact quantum alignment.',
    variables: [
      { symbol: 'cohort', meaning: 'all encodings (−1)^s·10^q·c sharing the same numeric value (max p − n + 1)' },
      { symbol: 'b6', meaning: 'DPD indicator bit: 0 iff all 3 digits are in {0..7}; 1 if any is 8 or 9' },
      { symbol: 'quantize(x, y)', meaning: 'round x to quantum Q(y), or return qNaN + INV if coefficient overflows' },
    ],
    workedRecipe: {
      example: 'decimal32 (p = 7) cohort size for 1.2 (n = 2 digits) and decimal64 bias (p = 16, emax = 384)',
      result: 'Cohort size = 7 − 2 + 1 = 6; decimal64 bias = 384 + 16 − 2 = 398',
    },
    visualPrompt:
      'Slide d₁, d₂, d₃ past 7 to watch DPD indicator bit b6 light up, then drag q to inspect quantize(1.2, 10^q).',
  },
  'ieee-m9': {
    coreIdea:
      'IEEE Std 754-2019 added error-free augmentedAddition pairs using roundTiesTowardZero, replaced ambiguous 2008 minNum/maxNum with strict minimum/maximum (NaN-propagating, −0 < +0) and minimumNumber/maximumNumber, and defined exact half-turn trig (sinPi/cosPi), pow/pown/powr distinctions, reductions, and payload accessors.',
    variables: [
      { symbol: 'augmentedAdd', meaning: 'returns exact pair (head, tail) with head = roundTiesTowardZero(x + y)' },
      { symbol: 'min / minNumber', meaning: 'minimum propagates qNaN; minimumNumber skips a single qNaN' },
      { symbol: 'pow vs powr', meaning: 'pow(1, qNaN) = 1 whereas powr(1, qNaN) = qNaN' },
    ],
    workedRecipe: {
      example: 'Compare minimum(+0.0, −0.0) and evaluate cosPi(3.5) + sinPi(2.0)',
      result: 'minimum returns −0.0 strictly; cosPi(3.5) + sinPi(2.0) = +0 exactly',
    },
    visualPrompt:
      'Inspect single-rounded residual error in the FMA lab above, then wire the Clause 9.6 minimum dispatch flowchart.',
  },
  'ieee-m10': {
    coreIdea:
      'Bit-identical cross-platform floating-point requires preserving literal expression meaning: wider intermediates risk double rounding, and algebraic rewrites like reassociation, FMA synthesis, or 0 + x → x break IEEE semantics. Clause 11 defines reproducible formats (arithmetic ∩ interchange) and reproducible flags ({INV, DZ, OFL}).',
    variables: [
      { symbol: 'double rounding', meaning: 'rounding to a wider intermediate then target width can flip a tie' },
      { symbol: 'literal meaning', meaning: 'no reassociation, no implicit FMA contraction, no (+0) + x → x' },
      { symbol: '{INV, DZ, OFL}', meaning: 'the 3 Clause 11 reproducible flags (UFL and INX are excluded)' },
    ],
    workedRecipe: {
      example: 'Fold 0.0 + x → x at x = −0.0 under roundTiesToEven',
      result: 'Literal (+0.0) + (−0.0) = +0.0, which disagrees with −0.0 — rewrite is illegal!',
    },
    visualPrompt:
      'Test overflow/underflow flag behavior in the status register lab, then configure a valid Clause 11 profile below.',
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
  'mp-m9': {
    coreIdea:
      'Connecting an ESP32 sensor node to the real world combines AP setup portals with upstream STA HTTP telemetry, persists user credentials in Flash NVS, offloads interrupts through FreeRTOS queues onto Core 0 without blocking, and relies on the ULP coprocessor during deep sleep.',
    variables: [
      { symbol: 'I_avg', meaning: 'weighted average current across active Wi-Fi TX bursts and microamp ULP sleep' },
      { symbol: 'STA / AP', meaning: 'Station joins router for HTTP telemetry; AP hosts local setup portal' },
      { symbol: 'xQueueFromISR', meaning: 'non-blocking interrupt handoff preventing TCP/HTTP inside ISR context' },
    ],
    workedRecipe: {
      example: '120 mA TX for 1 s, 0.15 mA ULP sleep for 59 s',
      result: 'I_avg = (120 + 8.85) / 60 = 2.15 mA',
    },
    visualPrompt:
      'Click subsystem blocks on the ESP32 SoC map and tune active vs. ULP deep-sleep intervals below.',
  },

  // === Engineering Mathematics IA (MA2072) ===
  'em-m1': {
    coreIdea:
      'Elementary Row Operations (swap, nonzero scale, row replacement) reshape equations into a staircase (RREF) without ever changing the intersection point. Consistency depends strictly on whether any zero row [0 0 0 | c] forces 0 = c ≠ 0.',
    variables: [
      { symbol: 'RREF', meaning: 'Reduced Row Echelon Form with leading 1s and zeros above/below pivots' },
      { symbol: 'rank(A)', meaning: 'count of nonzero pivot rows after row reduction' },
      { symbol: 'SPLH', meaning: 'homogeneous system Ax = 0, always consistent with trivial x = 0' },
    ],
    workedRecipe: {
      example: '[1 2 −1 | 3; 2 5 1 | 7; 1 1 −4 | c] → R₂−2R₁, R₃−R₁, R₃+R₂ gives bottom row [0 0 0 | c − 2]',
      result: 'Consistent iff c − 2 = 0 ⇒ c = 2',
    },
    visualPrompt:
      'Step through the RREF Pivot Matrix Lab below to see how row replacements clear entries under each leading 1.',
  },
  'em-m2': {
    coreIdea:
      'The determinant measures signed area/volume scaling under a square matrix: swapping rows flips the sign, scaling one row scales det by k (so det(kA) = k^n det(A)), and row addition leaves det untouched. When det(A) ≠ 0, A⁻¹ = Cᵀ / det(A).',
    variables: [
      { symbol: 'det(kA)', meaning: 'k^n det(A) for an n×n matrix (all n rows scale by k)' },
      { symbol: 'C_{ij}', meaning: 'signed cofactor (−1)^{i+j} M_{ij} used for expansion and adjugate' },
      { symbol: 'Cᵀ / det(A)', meaning: 'exact adjugate inverse (never forget the transpose on C)' },
    ],
    workedRecipe: {
      example: '4×4 matrix satisfies I + 3A − A² = 0 and det(A) = −1 ⇒ A(3I − A) = −I',
      result: 'det(A)·det(3I − A) = (−1)⁴ = 1 ⇒ det(3I − A) = −1',
    },
    visualPrompt:
      'Switch the Matrix Lab below to Determinant mode and watch row swaps negate det while row additions preserve area.',
  },
  'em-m3': {
    coreIdea:
      'A subspace is a flat slice (line, plane, or space) passing straight through the origin so adding two members or stretching any member never leaves the slice. Column rank counts how many vectors are genuinely independent directions.',
    variables: [
      { symbol: '0 ∈ W', meaning: 'mandatory zero-vector check (affine shifts like x + y = 1 fail immediately)' },
      { symbol: 'u + v ∈ W', meaning: 'closure under addition (unions like xyz = 0 fail this check)' },
      { symbol: 'rank(A)', meaning: 'number of linearly independent columns (equal to pivot count)' },
    ],
    workedRecipe: {
      example: 'S = {(1,1,2), (0,−1,1), (2,3,3)}: row-reduce columns → third row becomes [0, 0, 0]',
      result: 'rank(A) = 2 < 3 ⇒ vectors are linearly dependent',
    },
    visualPrompt:
      'Inspect pivot rows in the RREF Matrix Lab below to distinguish full-rank independent columns from dependent columns.',
  },
  'em-m4': {
    coreIdea:
      'Every m×n matrix partitions its n input dimensions cleanly between independent directions (rank, pivots) and collapsed free parameters (nullity, free variables): rank(A) + nullity(A) = n. Row ops keep Row(A) and Null(A) intact, while Col(A) must always be pulled from the original matrix columns.',
    variables: [
      { symbol: 'rank + nullity', meaning: 'always equals total number of COLUMNS n (input dimension)' },
      { symbol: 'Null(A)', meaning: 'solution space of Ax = 0 with dimension equal to free-variable count' },
      { symbol: 'Col(A)', meaning: 'spanned by the pivot columns of ORIGINAL A, never RREF(A)' },
    ],
    workedRecipe: {
      example: 'A is 3×5 and Ax = b always has solutions with 2 free parameters (nullity = 2)',
      result: 'rank(A) = 5 − 2 = 3',
    },
    visualPrompt:
      'Compare pivot columns against free-parameter columns in the RREF Matrix Lab below to read off rank and nullity.',
  },
  'em-m5': {
    coreIdea:
      'A weighted inner product (RHKD) rescales coordinate directions with positive weights wᵢ > 0, stretching the unit circle into an ellipse and redefining 90° orthogonality. Any linear map T: Rⁿ → Rᵐ is uniquely encoded by the columns T(e₁), …, T(eₙ).',
    variables: [
      { symbol: '⟨u, v⟩', meaning: 'weighted inner product Σ wᵢ uᵢ vᵢ (requires every wᵢ > 0)' },
      { symbol: '‖u‖', meaning: '√⟨u, u⟩, weighted length in the chosen RHKD' },
      { symbol: 'A = [T(e₁) ··· T(eₙ)]', meaning: 'standard representation matrix relative to standard bases' },
    ],
    workedRecipe: {
      example: '⟨u, v⟩ = 2u₁v₁ + 4u₂v₂ with w = (2, −1) ⇒ ⟨w, w⟩ = 2(4) + 4(1) = 12',
      result: '‖w‖ = √12 = 2√3 ≈ 3.464',
    },
    visualPrompt:
      'Toggle Weighted RHKD in the Eigen & Transform Lab below to see the unit ball stretch into an ellipse and watch perpendicular directions tilt.',
  },
  'em-m6': {
    coreIdea:
      'Most vectors turn when multiplied by A, except special eigenvectors that only stretch or flip along their own line (Ax = λx). Diagonalizing A = P D P⁻¹ turns powers like A²⁰²⁵ into fast scalar powers λᵢ²⁰²⁵, while shifting A + sI simply adds s to every eigenvalue.',
    variables: [
      { symbol: 'λ, x', meaning: 'eigenvalue and nonzero eigenvector satisfying (λI − A)x = 0' },
      { symbol: 'A + sI', meaning: 'eigenvalues shift to λ + s with identical eigenvectors x' },
      { symbol: 'P Dⁿ P⁻¹', meaning: 'diagonalization shortcut for high matrix powers Aⁿ' },
    ],
    workedRecipe: {
      example: 'A = [[2,1],[1,2]] has λ = 3, 1 ⇒ shift by +2I',
      result: 'Eigenvalues of A + 2I are 5 and 3',
    },
    visualPrompt:
      'Rotate the probe vector v in the Eigen & Transform Lab below until Av lines up parallel with v to spot real eigenvectors visually.',
  },
  'em-m7': {
    coreIdea:
      'The gradient vector ∇f points strictly perpendicular to level surfaces toward the steepest uphill climb, with slope ‖∇f‖. Moving along any other unit direction u gives slope D_u f = ∇f · u, and along a moving curve r(t) gives rate dT/dt = ∇T · r′(t).',
    variables: [
      { symbol: 'ds = ‖r′(t)‖ dt', meaning: 'arc-length element along parametric curve r(t)' },
      { symbol: '∇f', meaning: 'gradient vector (f_x, f_y, f_z) normal to level surface f = c' },
      { symbol: 'D_u f = ∇f · u', meaning: 'directional derivative using unit vector u = v / ‖v‖' },
    ],
    workedRecipe: {
      example: '∇f(0,1,2) = (2, 2, 1), direction v = (−2, 6, 3) has norm ‖v‖ = 7',
      result: 'D_u f = (2(−2) + 2(6) + 1(3)) / 7 = 11/7',
    },
    visualPrompt:
      'Move the probe point and direction arrow on the contour map in the Vector & Scalar Field Lab below to compare ∇f against D_u f.',
  },
  'em-m8': {
    coreIdea:
      'Divergence (∇·F) is a scalar measuring net outward expansion per unit volume, while Curl (∇×F) is a vector measuring local swirl. When curl(F) = 0 on a hole-free domain, F is conservative (F = ∇f) and admits a scalar potential f.',
    variables: [
      { symbol: 'div(F) = ∇·F', meaning: 'scalar sum ∂F₁/∂x + ∂F₂/∂y + ∂F₃/∂z (0 = solenoidal)' },
      { symbol: 'curl(F) = ∇×F', meaning: 'rotation vector (0 = irrotational; 2D test: ∂N/∂x = ∂M/∂y)' },
      { symbol: 'F = ∇f', meaning: 'conservative field reconstructed by integrating component-by-component' },
    ],
    workedRecipe: {
      example: 'F = (6 − 2xy + y³) i + (px² − 8y + 3xy²) j conservative ⇒ ∂M/∂y = ∂N/∂x',
      result: '−2x + 3y² = 2px + 3y² ⇒ p = −1',
    },
    visualPrompt:
      'Switch between Source, Vortex, and Saddle fields in the Vector & Scalar Field Lab below to inspect live div(F) and curl(F) values.',
  },
  'em-m9': {
    coreIdea:
      'Changing variables from (x, y) to (u, v) distorts rectangles into curved patches whose area scales by the Jacobian |∂(x, y)/∂(u, v)| = |1 / (∂(u, v)/∂(x, y))|. In polar/cylindrical coordinates that area factor is r, and in spherical coordinates volume scales by ρ² sin φ.',
    variables: [
      { symbol: '|∂(x,y)/∂(u,v)|', meaning: 'area stretch factor (reciprocal of |∂(u,v)/∂(x,y)|)' },
      { symbol: 'r dr dθ', meaning: 'polar/cylindrical Jacobian factor r' },
      { symbol: 'ρ² sin φ', meaning: 'spherical coordinate volume Jacobian factor' },
    ],
    workedRecipe: {
      example: 'u = y − x, v = y + x ⇒ ∂(u,v)/∂(x,y) = det [[−1, 1], [1, 1]] = −2',
      result: '|∂(x,y)/∂(u,v)| = |1 / (−2)| = 0.5',
    },
    visualPrompt:
      'Adjust the uv-transformation grid in the Jacobian & Green Lab below to watch how |J| measures deformed parallelogram area.',
  },
  'em-m10': {
    coreIdea:
      'Scalar line integrals ∫ f ds add values weighted by arc length ‖r′(t)‖ dt, whereas vector work ∫ F·dr tracks alignment along the tangent. If F = ∇f, work collapses to f(end) − f(start) (FTLI); for closed planar loops, Green’s Theorem converts circulation or outward flux into a 2D area integral.',
    variables: [
      { symbol: '∫_C f ds', meaning: 'orientation-independent scalar integral with ‖r′(t)‖ dt' },
      { symbol: 'f(B) − f(A)', meaning: 'FTLI shortcut whenever F = ∇f is conservative' },
      { symbol: '∂N/∂x − ∂M/∂y', meaning: 'Green’s Theorem microscopic circulation integrand over D' },
    ],
    workedRecipe: {
      example: '∮_C (4x − 6y) dx + (8x + 5y) dy on radius-2 disk: ∂N/∂x − ∂M/∂y = 8 − (−6) = 14',
      result: 'Circulation = 14 × π(2²) = 56π',
    },
    visualPrompt:
      'Switch to the Closed Loop tab in the Jacobian & Green Lab below to compare direct boundary circulation against ∬_D (N_x − M_y) dA.',
  },
  'em-m11': {
    coreIdea:
      'A tilted surface z = f(x, y) stretches every flat shadow patch dA by √(f_x² + f_y² + 1) to form surface area dS. When computing vector flux ∬ F · n dS, the same square root sits in the denominator of unit normal n and cancels cleanly.',
    variables: [
      { symbol: 'dS', meaning: '√(f_x² + f_y² + 1) dA, tilted surface area element above shadow R' },
      { symbol: 'N = ⟨−f_x, −f_y, 1⟩', meaning: 'unnormalized upward (+k) normal vector to z = f(x, y)' },
      { symbol: '∬_R F · N dA', meaning: 'flux integral after canceling √(f_x² + f_y² + 1)' },
    ],
    workedRecipe: {
      example: 'z = 4 − x − 2y in first octant (Area(R) = 4), F = ⟨3, 0, 5⟩, N = ⟨1, 2, 1⟩',
      result: 'Flux = ∬_R (3 + 0 + 5) dA = 8 × 4 = 32',
    },
    visualPrompt:
      'Tilt the surface plane and change field F in the Surface & 3D Flux Lab below to watch N = ⟨−f_x, −f_y, 1⟩ and total flux update.',
  },
  'em-m12': {
    coreIdea:
      'Gauss’s Divergence Theorem equates total outward flux through a CLOSED 3D shell ∂W to the 3D volume integral of div(F), while Stokes’ Theorem equates curl flux across an open surface S to circulation around its rim ∂S—allowing curved domes to be swapped for flat disk caps.',
    variables: [
      { symbol: '∭_W div(F) dV', meaning: 'Gauss Divergence Theorem (requires CLOSED boundary ∂W)' },
      { symbol: '∮_{∂S} F · dr', meaning: 'Stokes’ Theorem boundary loop matching right-hand rule with n' },
      { symbol: '∂S₁ = ∂S₂', meaning: 'surface-replacement principle: swap curved domes for flat disk caps' },
    ],
    workedRecipe: {
      example: 'F = ⟨2x, −5y, 0⟩ on closed sphere x² + y² + z² = 4 (R = 2): div(F) = −3',
      result: 'Outward flux = −3 × (4/3)π(2³) = −32π',
    },
    visualPrompt:
      'Toggle between Closed Shell (Gauss) and Flat-Cap Replacement (Stokes) in the Surface & 3D Flux Lab below.',
  },
  // === German for Reading (GER-101) ===
  'ger-m1': {
    coreIdea:
      'Every German noun is capitalized, and long compounds read right-to-left so the final noun dictates gender, plural, and core category. Apply the 11 consonant shifts (t→d, cht→ght, ss→t) to unlock English cognates, and screen classic false friends like das Gift (poison).',
    variables: [
      { symbol: 'Head Noun', meaning: 'rightmost piece of a compound (sets der/die/das & plural)' },
      { symbol: 'die + -en', meaning: 'Wilson’s reliable signal that a noun is ALWAYS plural' },
      { symbol: 'Gift / Tier / Tisch', meaning: 'false/partial cognates: poison / animal / table' },
    ],
    workedRecipe: {
      example: 'Split das Krankenhaus right-to-left: Kranken- (sick) + -haus (house, das)',
      result: 'hospital (neuter singular; plural: die Krankenhäuser)',
    },
    visualPrompt:
      'Tap each token in the Clause & Case Decoder below to see how consonant shifts and compound heads reveal meaning.',
  },
  'ger-m2': {
    coreIdea:
      'German anchors conjugated verbs inside three strict slots: slot 2 in main statements (even when a time phrase fills slot 1!), slot 1 in questions/commands, and the very end after subordinators like daß, weil, or obwohl.',
    variables: [
      { symbol: 'V2', meaning: 'conjugated verb pinned to the 2nd clause slot in main statements' },
      { symbol: 'sie / Sie', meaning: 'lowercase + -t = she; lowercase + -en = they; capital + -en = you' },
      { symbol: 'es gibt / werden', meaning: 'there is/are (es gab = there was/were); werden + inf. = will' },
    ],
    workedRecipe: {
      example: 'Heute [slot 1] + fliegt [slot 2] + sie [slot 3] + wieder nach Italien',
      result: 'Inverted V2 statement: "Today she is flying to Italy again."',
    },
    visualPrompt:
      'Select sentence T2 in the Clause & Case Decoder below and tap "Heute", "fliegt", and "sie".',
  },
  'ger-m3': {
    coreIdea:
      'Unlike English word order, German articles mark grammatical job directly: den is NEVER the subject, des + -(e)s is ALWAYS singular genitive, and dative plural adds -n to the noun.',
    variables: [
      { symbol: 'den', meaning: 'masculine accusative object (or dative plural with -n) — never subject' },
      { symbol: 'des + -(e)s', meaning: 'unique masculine/neuter genitive singular ("of the ___")' },
      { symbol: 'der (fem.)', meaning: 'before feminine nouns, der marks dative/genitive — not subject' },
    ],
    workedRecipe: {
      example: 'Den Mann [Akk obj.] + tötet [V2] + der Wolf [Nom subj.]',
      result: 'Reorder into English SVO: "The wolf kills the man."',
    },
    visualPrompt:
      'Open sentence T3 in the Clause & Case Decoder below and compare "Den Mann" against "der Wolf".',
  },
  'ger-m4': {
    coreIdea:
      'Adjective endings echo case and number: strong endings fill in when articles are missing or ambiguous (ein guter Mann), while bare uninflected stems become predicates or adverbs (ein schön gemaltes Bild = beautifully painted).',
    variables: [
      { symbol: '∅ ending', meaning: 'predicate adjective (Es wird dunkel) or adverb (-ly)' },
      { symbol: 'die + adj-en', meaning: 'ALWAYS plural regardless of the noun shape' },
      { symbol: 'also / fast / schon', meaning: 'thus/therefore · almost · already (≠ schön = beautiful)' },
    ],
    workedRecipe: {
      example: 'Compare ein schönes, gemaltes Bild vs. ein schön gemaltes Bild',
      result: '"a beautiful, painted picture" vs. "a beautifully painted picture"',
    },
    visualPrompt:
      'Open sentence T4 in the Clause & Case Decoder below and tap bare "schön" beside "gemaltes".',
  },
  'ger-m5': {
    coreIdea:
      'Prepositions lock oblique cases automatically: follow Wilson’s 95% rule (prep + der = feminine dative), expand contractions (beim = bei dem, ins = in das), and shift time idioms (vor + time = ago; seit + present = has/have been; beim + infinitive = while doing).',
    variables: [
      { symbol: 'prep + der', meaning: 'feminine dative ~95% of the time (an der Tür)' },
      { symbol: 'vor + time', meaning: '"ago" (past point, never English "for")' },
      { symbol: 'seit / beim', meaning: 'seit + pres. = has/have been; beim + inf. = while ___ing' },
    ],
    workedRecipe: {
      example: 'Seit drei Jahren liest der Student die Philosophie Kants',
      result: 'For three years, the student has been reading Kant’s philosophy.',
    },
    visualPrompt:
      'Open sentence T5 in the Clause & Case Decoder below and tap "sitzt", "an", and "dem".',
  },
  'ger-m6': {
    coreIdea:
      'Always scan to the end of a main clause before translating the slot-2 verb: separable prefixes (vor-, auf-, an-) wait there to flip the verb’s meaning. In academic prose, watch for sollen ("is said to"), wollen ("claims to"), and passive sein + zu ("is to be …").',
    variables: [
      { symbol: 'vor· / auf·', meaning: 'separable prefix waiting bare at clause end (Wilson §13.6)' },
      { symbol: 'sollen / wollen', meaning: 'scholarly "is said to" / "claims to" (never future "will")' },
      { symbol: 'sein + zu + inf.', meaning: 'passive infinitive ("is to be / can be …")' },
    ],
    workedRecipe: {
      example: 'Freud stellt eine Theorie vor, um den Traum zu verstehen',
      result: 'Freud introduces a theory in order to understand the dream.',
    },
    visualPrompt:
      'Select sentence T6 in the Clause & Case Decoder below and compare "stellt" with clause-final "vor,".',
  },
  'ger-m7': {
    coreIdea:
      'Weak verbs add -te, strong verbs shift their inner vowel (sprach → sprechen), and curve balls do both (dachte, wusste, brachte). Remember that inseparable prefixes and -ieren verbs drop ge-, and translate German Perfekt (hat gesehen, ist gegangen) as English simple past.',
    variables: [
      { symbol: 'ablaut', meaning: 'vowel shift in strong past (fand → finden, las → lesen, sah → sehen)' },
      { symbol: 'no ge-', meaning: 'inseparable prefixes (verstanden) & -ieren verbs (analysiert)' },
      { symbol: 'hat … Inf. + Modal', meaning: 'double infinitive → English past modal ("could / had to")' },
    ],
    workedRecipe: {
      example: 'Der Arzt hat das Symptom gesehen und die Ursache verstanden',
      result: 'The physician saw the symptom and understood the cause.',
    },
    visualPrompt:
      'Open sentence T7 in the Clause & Case Decoder below and tap "hat", "gesehen", and "verstanden".',
  },
  'ger-m8': {
    coreIdea:
      'Commas mark strict clause boundaries (Wilson Ch. 35). Coordinators (aber, denn, und, sondern, oder) keep V2 order, while subordinators (dass, weil, da, obwohl, indem) and relative pronouns (der/die/das/denen/dessen/deren) kick the conjugated verb straight to the end.',
    variables: [
      { symbol: 'indem / in dem', meaning: 'one-word "by …-ing" vs. two-word relative "in which"' },
      { symbol: 'dessen / deren', meaning: 'genitive relative pronouns meaning "whose"' },
      { symbol: 'comma bracket', meaning: 'lift out embedded relative clauses to read the outer main verb' },
    ],
    workedRecipe: {
      example: 'Der Traum, in dem der verdrängte Wunsch erscheint, ist sinnvoll',
      result: 'The dream, in which the repressed wish appears, is meaningful.',
    },
    visualPrompt:
      'Open sentence T8 in the Clause & Case Decoder below to see the comma-bracketed relative clause.',
  },
  'ger-m9': {
    coreIdea:
      'Tiny words control meaning in scholarly German: sich lassen + inf. = "can be …", da-/wo- compounds stand for prep + it/which, and a verb in slot 1 ending in a period (Versteht man…, so…) means "If …, then …". Always screen erst ("not until"), also ("therefore"), and selbst.',
    variables: [
      { symbol: 'V1 … , so …', meaning: 'verb-first statement = implicit "If …, then …" (Wilson Ch. 33)' },
      { symbol: 'sich lassen', meaning: 'passive shortcut translating as "can be [done]"' },
      { symbol: 'erst / selbst', meaning: 'erst+time = not until (§36.11); selbst+N = even, N+selbst = -self' },
    ],
    workedRecipe: {
      example: 'Versteht man den Traum, so erkennt man den Wunsch',
      result: 'If one understands the dream, then one recognizes the wish.',
    },
    visualPrompt:
      'Open sentence T9 in the Clause & Case Decoder below and tap "Versteht" and "so".',
  },
  'ger-m10': {
    coreIdea:
      'Conquer the #1 obstacle in Freud and academic German by refusing to read left-to-right. Whenever an article collides with a preposition or adverb, execute Wilson’s 4-step jump (§27.4–8): (1) Article → (2) Head Noun → (3) Participle → (4) Middle modifier phrase.',
    variables: [
      { symbol: '1→2→3→4', meaning: 'Article → Head Noun → Participle → Middle phrase' },
      { symbol: '-end', meaning: 'present participle = active ("rising", "emerging")' },
      { symbol: 'PP / zu -end', meaning: 'past participle = passive ("published"); zu -end = "to be …"' },
    ],
    workedRecipe: {
      example: 'Die [von Freud im Jahre 1900] veröffentlichte Traumdeutung',
      result: 'The dream interpretation published by Freud in the year 1900',
    },
    visualPrompt:
      'Open sentence T10 in the Clause & Case Decoder below and tap the tokens in order 1 → 2 → 3 → 4.',
  },
  'ger-m11': {
    coreIdea:
      'Master all four uses of werden (Sandberg §80) with one glance at the clause end: standalone = "become", + infinitive = "will", + past participle = passive "is/was", and würde + infinitive = "would". In perfect passives, ge-less worden ALWAYS means "been" (§28.6).',
    variables: [
      { symbol: 'worden', meaning: 'passive "been" (vs. active geworden = "became")' },
      { symbol: 'von / durch', meaning: 'von = human agent ("by"); durch = impersonal means ("through")' },
      { symbol: 'sein + PP', meaning: 'statal "fake" passive describing a finished state ("is shut")' },
    ],
    workedRecipe: {
      example: 'Der verdrängte Trieb ist vom Analytiker erkannt worden',
      result: 'The repressed impulse has been recognized by the analyst.',
    },
    visualPrompt:
      'Open sentence T11 in the Clause & Case Decoder below and tap "vom Analytiker" and "worden.".',
  },
  'ger-m12': {
    coreIdea:
      'Konjunktiv I (sei, habe, erfülle) tags reported speech so you know what an author attributes to others without endorsing it (§30.3). Konjunktiv II (wäre, hätte, könnte, müsste, würde) signals hypotheticals and contrary-to-fact conditionals — unlocking full Freud and Nietzsche prose.',
    variables: [
      { symbol: 'Konj. I (-e)', meaning: 'indirect discourse (sei/habe/erfülle) → English plain indicative' },
      { symbol: 'Konj. II (¨)', meaning: 'hypothetical/unreal (wäre/hätte/könnte/würde) → "would/could"' },
      { symbol: 'Hätte … wäre', meaning: 'past counterfactual: "Had X happened, Y would have happened"' },
    ],
    workedRecipe: {
      example: 'Freud schreibt, der Traum erfülle einen verdrängten Wunsch',
      result: 'Freud writes that the dream fulfills a repressed wish (reported claim).',
    },
    visualPrompt:
      'Open sentence T12 in the Clause & Case Decoder below and tap Konjunktiv I verb "erfülle".',
  },
};
