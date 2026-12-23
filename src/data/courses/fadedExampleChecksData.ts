export interface FadedExampleCheckChoice {
  readonly id: string;
  readonly label: string;
  readonly isCorrect: boolean;
  readonly feedback: string;
}

export interface FadedExampleCheck {
  readonly prompt: string;
  readonly choices: readonly FadedExampleCheckChoice[];
}

export const FADED_EXAMPLE_CHECKS: Readonly<Record<string, FadedExampleCheck>> = {
  'ieee-m1': {
    prompt: 'Your turn before Practice: in 16-bit float (B = 15), what stored exponent E encodes e = +3?',
    choices: [
      {
        id: '12',
        label: '12',
        isCorrect: false,
        feedback: 'That subtracts the bias (15 − 3). Packing adds the bias: E = e + B.',
      },
      {
        id: '18',
        label: '18',
        isCorrect: true,
        feedback: 'Spot on: E = e + B = 3 + 15 = 18 (10010₂).',
      },
      {
        id: '130',
        label: '130',
        isCorrect: false,
        feedback: '130 uses the 32-bit bias (127 + 3). For 16-bit float, B = 15.',
      },
    ],
  },
  'ieee-m2': {
    prompt: 'Your turn before Practice: what single hex digit represents the 4-bit nibble 1100 (12)?',
    choices: [
      {
        id: 'a',
        label: 'A',
        isCorrect: false,
        feedback: 'A stands for 10 (1010₂). Count two more: 10 → A, 11 → B, 12 → C.',
      },
      {
        id: 'c',
        label: 'C',
        isCorrect: true,
        feedback: 'Exact match: 8 + 4 = 12, and hex counts A=10, B=11, C=12.',
      },
      {
        id: 'e',
        label: 'E',
        isCorrect: false,
        feedback: 'E stands for 14 (1110₂). Here only the 8 and 4 switches are ON (12).',
      },
    ],
  },
  'ieee-m3': {
    prompt: 'Your turn before Practice: in binary32, what is the gap ULP(2.0) compared to ULP(1.0) = 2⁻²³?',
    choices: [
      {
        id: '2-22',
        label: '2⁻²² (doubles)',
        isCorrect: true,
        feedback: 'Exact: stepping from e = 0 up to e = 1 doubles the spacing from 2⁻²³ to 2⁻²².',
      },
      {
        id: '2-23',
        label: '2⁻²³ (unchanged)',
        isCorrect: false,
        feedback: 'The fraction still has 23 bits, so each exponent jump stretches the gap by ×2.',
      },
      {
        id: '2-149',
        label: '2⁻¹⁴⁹ (subnormal step)',
        isCorrect: false,
        feedback: '2⁻¹⁴⁹ is only the frozen subnormal step near zero (E = 0), not around 2.0.',
      },
    ],
  },
  'ieee-m4': {
    prompt: 'Your turn before Practice: under Round-to-Nearest-Even, what does the exact tie 4.5 round to?',
    choices: [
      {
        id: '4',
        label: '4 (even LSB)',
        isCorrect: true,
        feedback: 'Exact: 4 is even and 5 is odd, so Ties-to-Even picks 4 to avoid upward drift.',
      },
      {
        id: '5',
        label: '5 (always up)',
        isCorrect: false,
        feedback: 'Always rounding .5 upward biases long sums high; Ties-to-Even breaks exact ties to even.',
      },
      {
        id: '4-5',
        label: '4.5 (stays tie)',
        isCorrect: false,
        feedback: 'When rounding to integers, an exact halfway tie must pick the even integer neighbor (4).',
      },
    ],
  },
  'ieee-m5': {
    prompt: 'Your turn before Practice: under IEEE 754 totalOrder(), how do −0.0 and +0.0 compare?',
    choices: [
      {
        id: 'lt',
        label: '−0.0 strictly precedes +0.0',
        isCorrect: true,
        feedback: 'Exact: totalOrder separates every bit pattern deterministically, placing −0.0 directly below +0.0.',
      },
      {
        id: 'eq',
        label: 'They tie as equal',
        isCorrect: false,
        feedback: 'Ordinary == treats them as equal, whereas totalOrder() breaks the tie by sign bit.',
      },
      {
        id: 'gt',
        label: '+0.0 strictly precedes −0.0',
        isCorrect: false,
        feedback: 'Negative signs always sit left of positive signs on the totalOrder line.',
      },
    ],
  },
  'ieee-m6': {
    prompt: 'Your turn before Practice: why does fma(a, b, c) beat (a * b) + c when a*b nearly cancels c?',
    choices: [
      {
        id: 'single',
        label: 'Rounds once at the very end',
        isCorrect: true,
        feedback: 'Exact: keeping the full unrounded product prevents catastrophic loss before adding c.',
      },
      {
        id: 'double',
        label: 'Rounds twice in opposite directions',
        isCorrect: false,
        feedback: 'Two separate roundings lose low bits permanently instead of canceling cleanly.',
      },
      {
        id: 'ignore-c',
        label: 'Skips adding c when small',
        isCorrect: false,
        feedback: 'Dropping c would hide the residual entirely; FMA preserves every bit through the sum.',
      },
    ],
  },
  'ieee-m7': {
    prompt: 'Your turn before Practice: under default IEEE 754 rules, when does the sticky Underflow flag turn ON?',
    choices: [
      {
        id: 'both',
        label: 'Only when BOTH tiny AND inexact',
        isCorrect: true,
        feedback: 'Exact: exact subnormals keep Underflow OFF; rounding loss on a tiny result lights both UFL and INX.',
      },
      {
        id: 'any-sub',
        label: 'On every subnormal result',
        isCorrect: false,
        feedback: 'An exact subnormal (like 2⁻¹³⁰) loses zero bits, so default rules leave Underflow quiet.',
      },
      {
        id: 'div0',
        label: 'Whenever dividing by −0.0',
        isCorrect: false,
        feedback: 'Nonzero ÷ (−0.0) triggers Divide by Zero (returning −∞), not Underflow.',
      },
    ],
  },
  'ieee-m8': {
    prompt: 'Your turn before Practice: how many decimal digits does a single 10-bit DPD declet pack losslessly?',
    choices: [
      {
        id: '3',
        label: '3 digits (000–999)',
        isCorrect: true,
        feedback: 'Exact: 10 bits hold 1,024 patterns, comfortably fitting all 1,000 combinations of 3 decimal digits.',
      },
      {
        id: '2',
        label: '2 digits (00–99)',
        isCorrect: false,
        feedback: '2 digits only need 100 states (7 bits). DPD squeezes 3 full digits into 10 bits.',
      },
      {
        id: '4',
        label: '4 digits (0000–9999)',
        isCorrect: false,
        feedback: '10,000 combinations require at least 14 bits (16,384 states), far beyond 10 bits.',
      },
    ],
  },
  'ieee-m9': {
    prompt: 'Your turn before Practice: what does IEEE 754-2019 minimumNumber(4.5, qNaN) return?',
    choices: [
      {
        id: '4-5',
        label: '4.5 (skips quiet NaN)',
        isCorrect: true,
        feedback: 'Exact: minimumNumber prefers the valid number over a quiet NaN, while plain minimum propagates qNaN.',
      },
      {
        id: 'qnan',
        label: 'qNaN (propagates error)',
        isCorrect: false,
        feedback: 'Plain minimum(4.5, qNaN) propagates qNaN; the *Number variant skips quiet NaN.',
      },
      {
        id: 'zero',
        label: '0.0',
        isCorrect: false,
        feedback: 'It never invents a zero placeholder — it returns the valid input 4.5.',
      },
    ],
  },
  'ieee-m10': {
    prompt: 'Your turn before Practice: which sticky flag is excluded from Clause 11 cross-CPU reproducibility?',
    choices: [
      {
        id: 'ufl',
        label: 'Underflow (UFL)',
        isCorrect: true,
        feedback: 'Exact: CPUs may detect tininess before or after rounding, so only INV, DZ, OFL, and INX are guaranteed identical.',
      },
      {
        id: 'dz',
        label: 'Divide by Zero (DZ)',
        isCorrect: false,
        feedback: 'DZ is strictly reproducible across every compliant machine.',
      },
      {
        id: 'inx',
        label: 'Inexact (INX)',
        isCorrect: false,
        feedback: 'INX matches across all compliant CPUs because exact vs rounded depends only on format.',
      },
    ],
  },
  'prob-m1': {
    prompt: 'Your turn before Practice: in a 100-person rare test (1 sick caught + 5 healthy false alarms), what is P(Sick | +)?',
    choices: [
      {
        id: '1-6',
        label: '1 / 6 (≈ 16.7%)',
        isCorrect: true,
        feedback: 'Exact match: zoom into the 6 positive alerts — only 1 of them is actually sick.',
      },
      {
        id: '1-100',
        label: '1 / 100 (1%)',
        isCorrect: false,
        feedback: '1/100 is the prior before seeing the positive test. Conditioning discards the 94 negative people.',
      },
      {
        id: '5-6',
        label: '5 / 6 (≈ 83.3%)',
        isCorrect: false,
        feedback: '5/6 is the false-alarm share P(Healthy | +), not the true-positive share P(Sick | +).',
      },
    ],
  },
  'prob-m2': {
    prompt: 'Your turn before Practice: if E[X] = 3 and E[X²] = 13, what is Var(X)?',
    choices: [
      {
        id: '4',
        label: '4 (13 − 3²)',
        isCorrect: true,
        feedback: 'Exact: Var(X) = E[X²] − (E[X])² = 13 − 9 = 4.',
      },
      {
        id: '10',
        label: '10 (13 − 3)',
        isCorrect: false,
        feedback: 'Remember to square E[X]: subtract 3² = 9, not 3.',
      },
      {
        id: '22',
        label: '22 (13 + 3²)',
        isCorrect: false,
        feedback: 'Variance subtracts (E[X])² rather than adding it — spread is always smaller than E[X²].',
      },
    ],
  },
  'prob-m3': {
    prompt: 'Your turn before Practice: for rare events approximated by Poisson(λ = 3), what is P(at least 1 event)?',
    choices: [
      {
        id: '1-em3',
        label: '1 − e⁻³ (≈ 95.0%)',
        isCorrect: true,
        feedback: 'Exact: subtract the quiet-window probability P(0) = e⁻³ ≈ 0.05 from 1.',
      },
      {
        id: 'em3',
        label: 'e⁻³ (≈ 5.0%)',
        isCorrect: false,
        feedback: 'e⁻³ is P(X = 0), the chance of seeing zero events — take its complement 1 − e⁻³.',
      },
      {
        id: '3em3',
        label: '3·e⁻³ (≈ 14.9%)',
        isCorrect: false,
        feedback: '3·e⁻³ is only P(X = 1), missing 2, 3, 4, … events.',
      },
    ],
  },
  'prob-m4': {
    prompt: 'Your turn before Practice: for T ~ Exp(λ), you already waited 4 min with no event. What equals P(T > 7 | T > 4)?',
    choices: [
      {
        id: 'gt3',
        label: 'P(T > 3) = e^(−3λ)',
        isCorrect: true,
        feedback: 'Memorylessness cancels the first 4 min cleanly, leaving only the extra 7 − 4 = 3 min.',
      },
      {
        id: 'gt7',
        label: 'P(T > 7) = e^(−7λ)',
        isCorrect: false,
        feedback: 'That ignores the conditioning event T > 4; divide by e^(−4λ) first.',
      },
      {
        id: 'gt11',
        label: 'P(T > 11) = e^(−11λ)',
        isCorrect: false,
        feedback: 'Adding 7 + 4 double-counts the wait instead of subtracting the 4 min already elapsed.',
      },
    ],
  },
  'prob-m5': {
    prompt: 'Your turn before Practice: given joint density f(x, y) = 2 on triangle 0 ≤ y ≤ x ≤ 1, what is marginal f_X(x)?',
    choices: [
      {
        id: '2x',
        label: '2x (integrate y from 0 to x)',
        isCorrect: true,
        feedback: 'Exact: ∫₀ˣ 2 dy = 2x, and notice ∫₀¹ 2x dx = 1 cleanly.',
      },
      {
        id: '2',
        label: '2 (integrate y from 0 to 1)',
        isCorrect: false,
        feedback: 'Integrating to 1 sweeps outside the triangular support where density is zero.',
      },
      {
        id: 'x',
        label: 'x (forgot height 2)',
        isCorrect: false,
        feedback: 'Multiply the slice length x by the constant height 2 to get 2x.',
      },
    ],
  },
  'prob-m6': {
    prompt: 'Your turn before Practice: for X ~ N(50, 10²), what is the Z-score of X = 70?',
    choices: [
      {
        id: 'z2',
        label: '+2.0',
        isCorrect: true,
        feedback: 'Exact: Z = (70 − 50) / 10 = +2.0 standard deviations above the mean.',
      },
      {
        id: 'z02',
        label: '+0.2',
        isCorrect: false,
        feedback: 'That divided by variance σ² = 100 instead of standard deviation σ = 10.',
      },
      {
        id: 'z-2',
        label: '−2.0',
        isCorrect: false,
        feedback: '70 sits above μ = 50, so X − μ is positive (+20), giving Z = +2.0.',
      },
    ],
  },
  'prob-m7': {
    prompt: 'Your turn before Practice: if N ~ Poisson(4) requests each take independent mean time E[C] = 5 ms, what is E[T]?',
    choices: [
      {
        id: '20',
        label: '20 ms (E[N] · E[C])',
        isCorrect: true,
        feedback: 'Exact: Tower Property gives E[E[T | N]] = E[5N] = 4 × 5 = 20 ms.',
      },
      {
        id: '9',
        label: '9 ms (E[N] + E[C])',
        isCorrect: false,
        feedback: 'Count and per-request duration multiply; adding them even mixes mismatched units.',
      },
      {
        id: '5',
        label: '5 ms (single request mean)',
        isCorrect: false,
        feedback: '5 ms is only one request — scale by the average count E[N] = 4.',
      },
    ],
  },
  'prob-m8': {
    prompt: 'Your turn before Practice: with Var(X₁) = 4, Var(X₂) = 4, and Cov(X₁, X₂) = +2, what is Var(X₁ − X₂)?',
    choices: [
      {
        id: '4',
        label: '4 (4 + 4 − 2·2)',
        isCorrect: true,
        feedback: 'Exact: subtracting cancels shared positive drift, cutting variance from 8 down to 4.',
      },
      {
        id: '12',
        label: '12 (4 + 4 + 2·2)',
        isCorrect: false,
        feedback: '12 is Var(X₁ + X₂); subtracting flips the cross-term sign to −2·Cov.',
      },
      {
        id: '0',
        label: '0 (4 − 4)',
        isCorrect: false,
        feedback: 'Individual variances always add (+4 +4) before subtracting 2·Cov.',
      },
    ],
  },
  'prob-m9': {
    prompt: 'Your turn before Practice: when n grows from 25 to 100 (4× larger), how does Standard Error σ/√n change?',
    choices: [
      {
        id: 'half',
        label: 'Cuts in half (÷ 2)',
        isCorrect: true,
        feedback: 'Exact: √4 = 2, so quadrupling sample size only halves standard error.',
      },
      {
        id: 'quarter',
        label: 'Drops 4× (÷ 4)',
        isCorrect: false,
        feedback: 'Variance drops 4×, so standard error (square root of variance) drops by √4 = 2×.',
      },
      {
        id: 'double',
        label: 'Doubles (× 2)',
        isCorrect: false,
        feedback: 'More independent samples shrink wobble around the true mean, never widen it.',
      },
    ],
  },
  'prob-m10': {
    prompt: 'Your turn before Practice: in a row-stochastic Markov transition matrix P, what must ALWAYS sum to 1?',
    choices: [
      {
        id: 'rows',
        label: 'Every row (all exits from one state)',
        isCorrect: true,
        feedback: 'Exact: from any current state, next-step probabilities must total 100%, while columns can sum to anything.',
      },
      {
        id: 'cols',
        label: 'Every column',
        isCorrect: false,
        feedback: 'Columns only sum to 1 in special doubly stochastic chains, never in general Markov matrices.',
      },
      {
        id: 'diag',
        label: 'The main diagonal',
        isCorrect: false,
        feedback: 'The diagonal holds self-loop probabilities and can sum anywhere from 0 up to the number of states.',
      },
    ],
  },
  'la-m1': {
    prompt: 'Your turn before Practice: what is the dot product of v = [2, 1] and w = [−1, 2], and what angle does it reveal?',
    choices: [
      {
        id: '4-acute',
        label: '4 (Acute < 90°)',
        isCorrect: false,
        feedback: 'Check the sign on the first pair: 2 × (−1) = −2, not +2.',
      },
      {
        id: '0-ortho',
        label: '0 (Orthogonal 90°)',
        isCorrect: true,
        feedback: 'Exact match: 2·(−1) + 1·2 = −2 + 2 = 0, so the two arrows meet at a crisp 90° angle.',
      },
      {
        id: '-4-obtuse',
        label: '−4 (Obtuse > 90°)',
        isCorrect: false,
        feedback: 'You subtracted the second pair instead of adding: −2 + (+2) cancels cleanly to 0.',
      },
    ],
  },
  'la-m2': {
    prompt: 'Your turn before Practice: for affine model f(x) = 10 + 4x₁ − x₂, what is f([3, 2])?',
    choices: [
      {
        id: '20',
        label: '20 (10 + 12 − 2)',
        isCorrect: true,
        feedback: 'Exact: baseline 10 plus weighted dot product 4(3) − 1(2) = 10 gives f([3, 2]) = 20.',
      },
      {
        id: '10',
        label: '10 (forgot intercept)',
        isCorrect: false,
        feedback: '10 is only the linear shift βᵀx; remember to add the starting offset b = 10.',
      },
      {
        id: '24',
        label: '24 (10 + 12 + 2)',
        isCorrect: false,
        feedback: 'Watch the minus sign on weight β₂ = −1: subtract 2 rather than adding it.',
      },
    ],
  },
  'la-m3': {
    prompt: 'Your turn before Practice: if aᵀb = 6, ‖a‖ = 4, and ‖b‖ = 3, what is cos θ?',
    choices: [
      {
        id: '0-5',
        label: '0.5 (60°)',
        isCorrect: true,
        feedback: 'Exact: cos θ = (aᵀb)/(‖a‖·‖b‖) = 6 / (4 × 3) = 6 / 12 = 0.5.',
      },
      {
        id: '1-5',
        label: '1.5',
        isCorrect: false,
        feedback: 'Dividing by only ‖a‖ = 4 breaks Cauchy–Schwarz — cosine can never exceed 1.0.',
      },
      {
        id: '0-86',
        label: '6 / 7 (≈ 0.86)',
        isCorrect: false,
        feedback: 'Multiply the two lengths (4 × 3 = 12), do not add them (4 + 3 = 7).',
      },
    ],
  },
  'la-m4': {
    prompt: 'Your turn before Practice: for a graph incidence matrix A (rows = end − start), what equals A·1 when 1 is the all-ones node vector?',
    choices: [
      {
        id: 'zero',
        label: '0 (all-zeros vector)',
        isCorrect: true,
        feedback: 'Exact: every row contains one +1 and one −1, so shifting all nodes by the same constant produces zero edge difference.',
      },
      {
        id: 'ones',
        label: '1 (all-ones vector)',
        isCorrect: false,
        feedback: 'Each row computes (1 − 1) = 0 across the wire, not 1.',
      },
      {
        id: 'deg',
        label: 'Each node’s degree',
        isCorrect: false,
        feedback: 'Degrees sit on the diagonal of the graph Laplacian AᵀA, while A·1 always vanishes to 0.',
      },
    ],
  },
  'la-m5': {
    prompt: 'Your turn before Practice: if a smooth 2D map has Jacobian J(P) = [[2, 1], [6, 3]] at point P, is it locally invertible near P?',
    choices: [
      {
        id: 'no-det0',
        label: 'No — det(J) = 0 (singular)',
        isCorrect: true,
        feedback: 'Exact: det(J) = 2(3) − 1(6) = 0 collapses local area flat, blocking a unique inverse J⁻¹.',
      },
      {
        id: 'yes-pos',
        label: 'Yes — all entries are positive',
        isCorrect: false,
        feedback: 'Positive entries do not prevent dependence: row 2 is 3× row 1, so det(J) = 0.',
      },
      {
        id: 'yes-det12',
        label: 'Yes — det(J) = 12',
        isCorrect: false,
        feedback: 'Determinant subtracts the off-diagonal product: 6 − 6 = 0, not 6 + 6 = 12.',
      },
    ],
  },
  'la-m6': {
    prompt: 'Your turn before Practice: in a conserved compartment model xₜ₊₁ = A·xₜ (like SIRD), what must every column of A sum to?',
    choices: [
      {
        id: 'one',
        label: '1.0 (total count stays conserved)',
        isCorrect: true,
        feedback: 'Exact: every person leaving state j lands somewhere in the next state vector, keeping total population fixed.',
      },
      {
        id: 'zero',
        label: '0.0',
        isCorrect: false,
        feedback: 'Zero column sums apply to continuous derivative generators, not discrete next-step transition matrices.',
      },
      {
        id: 'n',
        label: 'Number of states n',
        isCorrect: false,
        feedback: 'Column sums of n would multiply total population by n on every single tick.',
      },
    ],
  },
  'la-m7': {
    prompt: 'Your turn before Practice: once A = Q R is factored, which clean system solves least squares for x̂?',
    choices: [
      {
        id: 'rx-qtb',
        label: 'R x̂ = Qᵀ b',
        isCorrect: true,
        feedback: 'Exact: QᵀQ = I drops right out, leaving a fast, stable upper-triangular back-substitution.',
      },
      {
        id: 'qx-rtb',
        label: 'Q x̂ = Rᵀ b',
        isCorrect: false,
        feedback: 'Multiply Q R x̂ ≈ b on the left by Qᵀ (not Rᵀ) to turn QᵀQ into I.',
      },
      {
        id: 'rx-qb',
        label: 'R x̂ = Q b',
        isCorrect: false,
        feedback: 'Remember the transpose on Qᵀ b so the inner product projects b onto the columns of Q.',
      },
    ],
  },
  'la-m8': {
    prompt: 'Your turn before Practice: a binary classifier scores TP = 40, FP = 10, FN = 5, TN = 45. What is its test error rate?',
    choices: [
      {
        id: '15',
        label: '15% ((FP + FN) / 100)',
        isCorrect: true,
        feedback: 'Exact: 10 false alarms + 5 missed positives = 15 mistakes out of 100 predictions.',
      },
      {
        id: '5',
        label: '5% (FN / 100 only)',
        isCorrect: false,
        feedback: 'Count both mistake cells — false alarms (FP = 10) also count toward total error rate.',
      },
      {
        id: '85',
        label: '85% ((TP + TN) / 100)',
        isCorrect: false,
        feedback: '85% is the correct accuracy rate; error rate is the remaining 100% − 85% = 15%.',
      },
    ],
  },
  'la-m9': {
    prompt: 'Your turn before Practice: which stacked least-squares problem equals min ‖Ax − b‖² + 9‖x‖²?',
    choices: [
      {
        id: '3i',
        label: 'min ‖[A; 3I]x − [b; 0]‖²',
        isCorrect: true,
        feedback: 'Exact: take the square root √9 = 3 so squaring the stacked block restores 3²‖x‖² = 9‖x‖².',
      },
      {
        id: '9i',
        label: 'min ‖[A; 9I]x − [b; 0]‖²',
        isCorrect: false,
        feedback: 'Stacking 9I squares to 81‖x‖² — always take √λ before stacking beneath A.',
      },
      {
        id: '3i-1',
        label: 'min ‖[A; 3I]x − [b; 1]‖²',
        isCorrect: false,
        feedback: 'Stack zeros (not ones) beneath b so the penalty shrinks weights toward zero.',
      },
    ],
  },
  'la-m10': {
    prompt: 'Your turn before Practice: in the KKT system [[2AᵀA, Cᵀ], [C, 0]] [x; z] = [2Aᵀb; d], what does the bottom row enforce?',
    choices: [
      {
        id: 'cxd',
        label: 'Exact constraint C x = d',
        isCorrect: true,
        feedback: 'Exact: C·x + 0·z = d locks the solution strictly onto the allowed equality line.',
      },
      {
        id: 'z0',
        label: 'Multiplier z = 0',
        isCorrect: false,
        feedback: 'The zero sits in the bottom-right matrix block so z is free to enforce C x = d.',
      },
      {
        id: 'min-x',
        label: 'Least-squares residual = 0',
        isCorrect: false,
        feedback: 'With extra equations, Ax − b usually stays nonzero; the bottom row strictly enforces C x = d.',
      },
    ],
  },
  'sns-m1': {
    prompt: 'Your turn before Practice: if a pulse peak sits at t = 0 with height 1, where does the peak move in y(t) = 2·x(t − 1)?',
    choices: [
      {
        id: 't1-h2',
        label: 't = +1 s, height 2',
        isCorrect: true,
        feedback: 'Spot on: t − 1 = 0 solves to t = +1 s (delayed right), and multiplying by 2 doubles the height.',
      },
      {
        id: 't-1-h2',
        label: 't = −1 s, height 2',
        isCorrect: false,
        feedback: 't = −1 shifts left (advances in time). Set the inside equal to zero: t − 1 = 0 ⇒ t = +1 s.',
      },
      {
        id: 't1-h1',
        label: 't = +1 s, height 1',
        isCorrect: false,
        feedback: 'Good delay to t = +1 s, but remember the outside ×2 gain doubles the vertical peak height.',
      },
    ],
  },
  'sns-m2': {
    prompt: 'Your turn before Practice: if a signal has x(3) = 8 and x(−3) = 2, what is its even part xₑ(3)?',
    choices: [
      {
        id: '5',
        label: '5 (½[8 + 2])',
        isCorrect: true,
        feedback: 'Exact: xₑ(t) = ½[x(t) + x(−t)] = ½(8 + 2) = 5, while odd part xₒ(3) = ½(8 − 2) = 3.',
      },
      {
        id: '3',
        label: '3 (½[8 − 2])',
        isCorrect: false,
        feedback: '3 is the odd part xₒ(3). The even mirror twin averages both sides: ½(8 + 2) = 5.',
      },
      {
        id: '10',
        label: '10 (8 + 2)',
        isCorrect: false,
        feedback: 'Remember the ½ factor so xₑ + xₒ restores x(3) = 8 instead of doubling it.',
      },
    ],
  },
  'sns-m3': {
    prompt: 'Your turn before Practice: what operator transfer H(R) describes feedback y[n] = x[n] + 0.5·y[n−1]?',
    choices: [
      {
        id: 'inv-minus',
        label: '1 / (1 − 0.5R)',
        isCorrect: true,
        feedback: 'Exact: move 0.5Ry left to get (1 − 0.5R)y = x, then divide both sides by (1 − 0.5R).',
      },
      {
        id: 'inv-plus',
        label: '1 / (1 + 0.5R)',
        isCorrect: false,
        feedback: 'A plus sign in the denominator comes from subtracting 0.5·y[n−1] (negative feedback), not adding it.',
      },
      {
        id: 'poly',
        label: '1 + 0.5R',
        isCorrect: false,
        feedback: '1 + 0.5R is a non-recursive FIR branch (y[n] = x[n] + 0.5x[n−1]), not a feedback loop.',
      },
    ],
  },
  'sns-m4': {
    prompt: 'Your turn before Practice: a discrete pole sits at p = 0.7·e^(±jπ/3). What happens to its natural response?',
    choices: [
      {
        id: 'decay-6',
        label: 'Decays safely, 6 samples/cycle',
        isCorrect: true,
        feedback: 'Exact: |p| = 0.7 < 1 forces decay toward zero, and 2π ÷ (π/3) = 6 ticks complete one full oscillation.',
      },
      {
        id: 'grow-6',
        label: 'Explodes outward, 6 samples/cycle',
        isCorrect: false,
        feedback: 'Only poles outside the unit circle (|p| > 1) explode; 0.7ⁿ shrinks steadily toward zero.',
      },
      {
        id: 'decay-3',
        label: 'Decays safely, 3 samples/cycle',
        isCorrect: false,
        feedback: '3 steps of π/3 only reach π (half a wave); a full 2π cycle takes 6 samples.',
      },
    ],
  },
  'sns-m5': {
    prompt: 'Your turn before Practice: a causal discrete filter has poles at z = 0.4 and z = −0.9. What is its ROC and stability?',
    choices: [
      {
        id: 'gt09-stable',
        label: '|z| > 0.9 · BIBO Stable',
        isCorrect: true,
        feedback: 'Exact: causal ROC sits outside |p_max| = 0.9, and since 1 > 0.9, the unit circle lies inside.',
      },
      {
        id: 'lt04-stable',
        label: '|z| < 0.4 · Causal & Stable',
        isCorrect: false,
        feedback: 'An interior disk is anti-causal and does not even contain the unit circle |z| = 1.',
      },
      {
        id: 'gt09-unst',
        label: '|z| > 0.9 · Unstable',
        isCorrect: false,
        feedback: 'Check |p_max|: 0.9 < 1, so the unit circle |z| = 1 sits safely inside |z| > 0.9.',
      },
    ],
  },
  'sns-m6': {
    prompt: 'Your turn before Practice: a signal peaks at f_max = 6 kHz. What minimum sampling rate avoids aliasing?',
    choices: [
      {
        id: 'gt12',
        label: 'Strictly above 12 kHz',
        isCorrect: true,
        feedback: 'Exact: Nyquist requires f_s > 2·f_max = 2 × 6 kHz = 12 kHz.',
      },
      {
        id: '6k',
        label: '6 kHz (equal to f_max)',
        isCorrect: false,
        feedback: 'Sampling once per cycle misses the wave oscillation completely and aliases down to DC.',
      },
      {
        id: '3k',
        label: '3 kHz (half of f_max)',
        isCorrect: false,
        feedback: 'You halved instead of doubling — Nyquist doubles f_max so every cycle gets > 2 dots.',
      },
    ],
  },
  'sns-m7': {
    prompt: 'Your turn before Practice: for Y(s) = 10 / [s(s + 2)], is the Final Value Theorem valid and what is y(∞)?',
    choices: [
      {
        id: 'valid-5',
        label: 'Valid (pole s = −2 < 0) · y(∞) = 5',
        isCorrect: true,
        feedback: 'Exact: s·Y(s) = 10/(s+2) has its pole safely in the left half-plane, so plugging s = 0 gives 10/2 = 5.',
      },
      {
        id: 'invalid',
        label: 'Invalid because of 1/s pole',
        isCorrect: false,
        feedback: 'The factor s in s·Y(s) cancels the 1/s pole at the origin, leaving only the stable pole at s = −2.',
      },
      {
        id: 'valid-10',
        label: 'Valid · y(∞) = 10',
        isCorrect: false,
        feedback: 'Remember to divide by the denominator (0 + 2) = 2 to get 10 / 2 = 5.',
      },
    ],
  },
  'sns-m8': {
    prompt: 'Your turn before Practice: if x[n] has length 4 and h[n] has length 3, how many samples are in x * h?',
    choices: [
      {
        id: '6',
        label: '6 samples (4 + 3 − 1)',
        isCorrect: true,
        feedback: 'Exact: discrete convolution length is always Lₓ + Lₕ − 1 = 4 + 3 − 1 = 6.',
      },
      {
        id: '7',
        label: '7 samples (4 + 3)',
        isCorrect: false,
        feedback: 'Subtract 1 because the very first overlap shares index 0 rather than stacking end-to-end.',
      },
      {
        id: '12',
        label: '12 samples (4 × 3)',
        isCorrect: false,
        feedback: 'Add the two lengths and subtract 1 — multiplying counts pairs, not output shifts.',
      },
    ],
  },
  'sns-m9': {
    prompt: 'Your turn before Practice: for a zero-mean odd periodic wave x(−t) = −x(t), which Fourier series terms survive?',
    choices: [
      {
        id: 'sines',
        label: 'Only sine coefficients bₖ (a₀ = aₖ = 0)',
        isCorrect: true,
        feedback: 'Exact: cosines and DC constants are even mirror twins, so odd symmetry leaves strictly sines.',
      },
      {
        id: 'cosines',
        label: 'Only cosine coefficients aₖ (bₖ = 0)',
        isCorrect: false,
        feedback: 'Cosines-only happens for even mirror-symmetric waves x(−t) = x(t), not odd waves.',
      },
      {
        id: 'all',
        label: 'DC, cosines, and sines all stay nonzero',
        isCorrect: false,
        feedback: 'Symmetry eliminates half the integrals immediately: odd waves drop both a₀ and every aₖ.',
      },
    ],
  },
  'sns-m10': {
    prompt: 'Your turn before Practice: what does delaying a signal x(t − t₀) change in its Fourier Transform X(ω)?',
    choices: [
      {
        id: 'phase',
        label: 'Twists phase only (× e^(−jωt₀))',
        isCorrect: true,
        feedback: 'Exact: |e^(−jωt₀)| = 1 keeps every frequency’s magnitude untouched while rotating phase linearly.',
      },
      {
        id: 'mag',
        label: 'Cuts magnitude spectrum in half',
        isCorrect: false,
        feedback: 'Shifting a signal later in time never removes energy, so |X(ω)| remains completely unchanged.',
      },
      {
        id: 'bw',
        label: 'Doubles spectrum bandwidth',
        isCorrect: false,
        feedback: 'Only compressing time x(at) widens bandwidth; a pure delay only twists phase.',
      },
    ],
  },
  'sns-m11': {
    prompt: 'Your turn before Practice: an N = 512 FFT runs at fₛ = 5,120 Hz. What is its bin spacing Δf = fₛ / N?',
    choices: [
      {
        id: '10hz',
        label: '10 Hz per bin',
        isCorrect: true,
        feedback: 'Exact: Δf = 5,120 / 512 = 10 Hz separating every adjacent DFT frequency bin.',
      },
      {
        id: '100hz',
        label: '100 Hz per bin',
        isCorrect: false,
        feedback: 'Check the zero: 5,120 ÷ 512 = 10 Hz, not 100 Hz.',
      },
      {
        id: '2560hz',
        label: '2,560 Hz per bin',
        isCorrect: false,
        feedback: '2,560 Hz (fₛ/2) is the total Nyquist band, not the spacing between individual bins.',
      },
    ],
  },
  'em-m1': {
    prompt: 'Your turn before Practice: given R1 = [2 1 | 5] and R2 = [4 3 | 11], what row remains after R2 ← R2 − 2·R1?',
    choices: [
      {
        id: '0-1-1',
        label: '[0  1 | 1]',
        isCorrect: true,
        feedback: 'Clean elimination: [4, 3 | 11] − [4, 2 | 10] = [0, 1 | 1], so y = 1 pops right out.',
      },
      {
        id: '0-1-6',
        label: '[0  1 | 6]',
        isCorrect: false,
        feedback: 'Remember to apply −2·R1 to the right-hand side too: 11 − 2·5 = 1, not 11 − 5.',
      },
      {
        id: '0-2-1',
        label: '[0  2 | 1]',
        isCorrect: false,
        feedback: 'Check the y entry: 3 − 2·1 = 1, leaving [0  1 | 1].',
      },
    ],
  },
  'em-m2': {
    prompt: 'Your turn before Practice: for A x = b with det(A) = 4 and det(A₁) = 12, what is x₁ by Cramer’s rule?',
    choices: [
      {
        id: '3',
        label: 'x₁ = 3 (12 / 4)',
        isCorrect: true,
        feedback: 'Exact: x₁ = det(A₁) / det(A) = 12 / 4 = 3.',
      },
      {
        id: '1-3',
        label: 'x₁ = 1/3 (4 / 12)',
        isCorrect: false,
        feedback: 'Put the swapped determinant on top: x₁ = det(A₁) / det(A), not inverted.',
      },
      {
        id: '48',
        label: 'x₁ = 48 (12 × 4)',
        isCorrect: false,
        feedback: 'Divide by det(A) = 4 to remove the area stretch factor instead of multiplying.',
      },
    ],
  },
  'em-m3': {
    prompt: 'Your turn before Practice: which check IMMEDIATELY proves a shifted line y = 2x + 3 is NOT a subspace of ℝ²?',
    choices: [
      {
        id: 'no-zero',
        label: 'Origin (0, 0) is missing (3 ≠ 0)',
        isCorrect: true,
        feedback: 'Exact: every true subspace must contain zero — testing (0, 0) eliminates shifted lines in one second.',
      },
      {
        id: 'slope',
        label: 'Its slope is greater than 1',
        isCorrect: false,
        feedback: 'Any slope works for a subspace as long as the line passes straight through (0, 0).',
      },
      {
        id: 'infinite',
        label: 'It contains infinitely many points',
        isCorrect: false,
        feedback: 'All nonzero subspaces contain infinitely many points — only missing (0, 0) breaks it.',
      },
    ],
  },
  'em-m4': {
    prompt: 'Your turn before Practice: a 3×5 matrix has rank(A) = 2. What is its nullity, and where do you grab Col(A) basis vectors?',
    choices: [
      {
        id: '3-orig',
        label: 'nullity = 3 · pivot cols of ORIGINAL A',
        isCorrect: true,
        feedback: 'Exact: rank + nullity = n = 5 gives nullity 3, and row moves change column span so copy from original A.',
      },
      {
        id: '1-orig',
        label: 'nullity = 1 · pivot cols of ORIGINAL A',
        isCorrect: false,
        feedback: 'Subtract rank from columns (n = 5), not rows (m = 3): 5 − 2 = 3.',
      },
      {
        id: '3-rref',
        label: 'nullity = 3 · pivot cols of RREF',
        isCorrect: false,
        feedback: 'Good nullity, but RREF alters the column space — only use RREF to spot WHICH indices to grab from original A.',
      },
    ],
  },
  'em-m5': {
    prompt: 'Your turn before Practice: a linear map T: ℝ³ → ℝ³ has Kernel = {0} (nullity = 0). What must be true?',
    choices: [
      {
        id: 'bijective',
        label: 'Both one-to-one & onto (invertible)',
        isCorrect: true,
        feedback: 'Exact: Rank-Nullity forces rank = 3 − 0 = 3 = dim(ℝ³), guaranteeing a lossless inverse map.',
      },
      {
        id: 'inj-only',
        label: 'One-to-one only, NOT onto',
        isCorrect: false,
        feedback: 'Between spaces of equal finite dimension, rank 3 hits every point of ℝ³ automatically.',
      },
      {
        id: 'singular',
        label: 'Singular with det = 0',
        isCorrect: false,
        feedback: 'A singular map crushes at least one nonzero vector into the kernel, requiring nullity ≥ 1.',
      },
    ],
  },
  'em-m6': {
    prompt: 'Your turn before Practice: a 2×2 matrix has trace 9 and determinant 14. What are its eigenvalues?',
    choices: [
      {
        id: '7-2',
        label: 'λ = 7 and λ = 2',
        isCorrect: true,
        feedback: 'Exact: 7 + 2 = 9 (matches trace) and 7 × 2 = 14 (matches determinant).',
      },
      {
        id: '6-3',
        label: 'λ = 6 and λ = 3',
        isCorrect: false,
        feedback: '6 + 3 = 9 matches trace, yet 6 × 3 = 18 ≠ 14 fails the determinant check.',
      },
      {
        id: '14-1',
        label: 'λ = 14 and λ = 1',
        isCorrect: false,
        feedback: '14 × 1 = 14 matches determinant, yet 14 + 1 = 15 ≠ 9 misses the trace.',
      },
    ],
  },
  'em-m7': {
    prompt: 'Your turn before Practice: if ∇f(P) = [4, 3]ᵀ, what is the directional derivative along v = [3, −4]ᵀ?',
    choices: [
      {
        id: '0',
        label: '0 (perpendicular contour step)',
        isCorrect: true,
        feedback: 'Exact: u = [3/5, −4/5]ᵀ meets ∇f at 90°, so ∇f · u = (12 − 12)/5 = 0 (flat walk!).',
      },
      {
        id: '5',
        label: '+5 (maximum climb)',
        isCorrect: false,
        feedback: 'Maximum climb +‖∇f‖ = 5 occurs only when stepping directly along ∇f = [4, 3]ᵀ, not perpendicular to it.',
      },
      {
        id: '24',
        label: '24 (forgot normalization)',
        isCorrect: false,
        feedback: 'Check the sign on 3 × (−4) = −12: it cancels +12 straight to 0!',
      },
    ],
  },
  'em-m8': {
    prompt: 'Your turn before Practice: for 2D vector field F = (P, Q), which test proves it is conservative on ℝ²?',
    choices: [
      {
        id: 'curl0',
        label: 'Qₓ − Pᵧ = 0 everywhere',
        isCorrect: true,
        feedback: 'Exact: zero curl on hole-free ℝ² guarantees a scalar potential φ with F = ∇φ.',
      },
      {
        id: 'div0',
        label: 'Pₓ + Qᵧ = 0 everywhere',
        isCorrect: false,
        feedback: 'Zero divergence means incompressible (no sources/drains) — a field can still swirl and fail conservativeness!',
      },
      {
        id: 'px-eq-qy',
        label: 'Pₓ − Qᵧ = 0 everywhere',
        isCorrect: false,
        feedback: 'Swap to cross-partials Qₓ − Pᵧ to test swirl, not Pₓ − Qᵧ.',
      },
    ],
  },
  'em-m9': {
    prompt: 'Your turn before Practice: converting a 2D integral to polar coordinates (r, θ) requires replacing dA with what?',
    choices: [
      {
        id: 'r-dr-dt',
        label: 'r dr dθ (Jacobian |J| = r)',
        isCorrect: true,
        feedback: 'Exact: outer rings sweep wider arcs, so the stretch factor r prevents undercounting area.',
      },
      {
        id: 'dr-dt',
        label: 'dr dθ (no extra factor)',
        isCorrect: false,
        feedback: 'Dropping r ignores curved grid stretching and breaks every radial integral.',
      },
      {
        id: 'r2-dr-dt',
        label: 'r² sin φ dr dφ dθ',
        isCorrect: false,
        feedback: 'ρ² sin φ belongs to 3D spherical volume integrals, not 2D polar area integrals.',
      },
    ],
  },
  'em-m10': {
    prompt: 'Your turn before Practice: by Green’s theorem (CCW), what equals ∮ (0 dx + 4x dy) around a disk of area 5?',
    choices: [
      {
        id: '20',
        label: '20 (∬ 4 dA = 4 × 5)',
        isCorrect: true,
        feedback: 'Exact: Qₓ − Pᵧ = 4 − 0 = 4, and multiplying by disk area 5 yields circulation 20.',
      },
      {
        id: 'm20',
        label: '−20',
        isCorrect: false,
        feedback: 'Positive CCW orientation keeps Qₓ − Pᵧ = +4 positive; −20 corresponds to clockwise orientation.',
      },
      {
        id: '0',
        label: '0',
        isCorrect: false,
        feedback: 'Always check Qₓ − Pᵧ first: 4 − 0 = 4 ≠ 0, so the loop is not conservative.',
      },
    ],
  },
  'em-m11': {
    prompt: 'Your turn before Practice: what upward normal vector N = (−gₓ, −gᵧ, +1) represents the graph z = 3x − 2y + 5?',
    choices: [
      {
        id: 'ok',
        label: '(−3, +2, +1)',
        isCorrect: true,
        feedback: 'Exact: gₓ = 3 → −3, gᵧ = −2 → +2, and +1 keeps the normal pointing upward.',
      },
      {
        id: 'no-neg',
        label: '(+3, −2, +1)',
        isCorrect: false,
        feedback: 'Remember the minus signs on both partial slopes: N = (−gₓ, −gᵧ, +1).',
      },
      {
        id: 'down',
        label: '(+3, −2, −1)',
        isCorrect: false,
        feedback: 'A −1 k-component points downward instead of upward, flipping the sign of flux.',
      },
    ],
  },
  'em-m12': {
    prompt: 'Your turn before Practice: you need the outward flux of F across a sealed closed cube. Which theorem converts it directly?',
    choices: [
      {
        id: 'gauss',
        label: 'Gauss Divergence: ∭ (∇·F) dV',
        isCorrect: true,
        feedback: 'Exact: sealed 3D shells turn outward flux into the triple integral of divergence inside.',
      },
      {
        id: 'stokes',
        label: 'Stokes: ∬ (∇×F)·dS',
        isCorrect: false,
        feedback: 'Stokes pairs an open surface with its boundary loop rim, not a closed shell’s outward flux.',
      },
      {
        id: 'green',
        label: 'Green’s Theorem: ∬ (Qₓ − Pᵧ) dA',
        isCorrect: false,
        feedback: 'Green’s theorem only applies to flat 2D loops in the plane, not 3D closed cubes.',
      },
    ],
  },
  'mp-m1': {
    prompt: 'Your turn before Practice: which memory block keeps Wi-Fi credentials and calibration offsets safe after a power loss?',
    choices: [
      {
        id: 'sram',
        label: 'SRAM (volatile RAM)',
        isCorrect: false,
        feedback: 'SRAM is fast working memory for live buffers, so it wipes completely clean the moment power drops.',
      },
      {
        id: 'flash',
        label: 'Flash / NVS',
        isCorrect: true,
        feedback: 'Spot on: Flash / NVS is non-volatile, preserving firmware and calibration data across power cycles.',
      },
      {
        id: 'ulp',
        label: 'ULP coprocessor',
        isCorrect: false,
        feedback: 'The ULP coprocessor is a low-power helper CPU that monitors pins during sleep, not persistent storage.',
      },
    ],
  },
  'mp-m2': {
    prompt: 'Your turn before Practice: which C write sets ONLY GPIO pin 4 HIGH without disturbing any other pin on PORT?',
    choices: [
      {
        id: 'or-mask',
        label: 'PORT |= (1 << 4)',
        isCorrect: true,
        feedback: 'Exact: bitwise OR with 0x10 flips bit 4 ON while every 0 bit leaves neighbors untouched.',
      },
      {
        id: 'assign',
        label: 'PORT = (1 << 4)',
        isCorrect: false,
        feedback: 'Plain assignment overwrites all 7 neighboring pins with 0, shutting off unrelated hardware.',
      },
      {
        id: 'and-mask',
        label: 'PORT &= (1 << 4)',
        isCorrect: false,
        feedback: 'ANDing with 0x10 clears every neighbor bit while never even setting bit 4 to 1 if it was 0.',
      },
    ],
  },
  'mp-m3': {
    prompt: 'Your turn before Practice: driving a 71 mA 5 V relay coil from a 3.3 V ESP32 pin requires what interface?',
    choices: [
      {
        id: 'bjt-diode',
        label: 'Transistor switch + flyback diode',
        isCorrect: true,
        feedback: 'Exact: the transistor handles the 71 mA current safely while the flyback diode clamps inductive turn-off spikes.',
      },
      {
        id: 'direct',
        label: 'Direct wire to the GPIO pin',
        isCorrect: false,
        feedback: '71 mA exceeds the 40 mA ESP32 pin limit and will damage the microcontroller.',
      },
      {
        id: 'resistor',
        label: '150 Ω series resistor alone',
        isCorrect: false,
        feedback: 'A resistor drops too much voltage for the relay coil and offers zero spike clamping.',
      },
    ],
  },
  'mp-m4': {
    prompt: 'Your turn before Practice: for a 10-bit ADC (0..1023) with V_ref = 5 V, what raw code represents 2.5 V?',
    choices: [
      {
        id: '512',
        label: '≈ 512 (mid-scale)',
        isCorrect: true,
        feedback: 'Exact: 2.5 V is half of 5 V, landing right at midpoint 512 / 1023.',
      },
      {
        id: '1023',
        label: '1023 (full scale)',
        isCorrect: false,
        feedback: '1023 corresponds to the full 5.0 V ceiling, not the 2.5 V midpoint.',
      },
      {
        id: '256',
        label: '256 (quarter scale)',
        isCorrect: false,
        feedback: '256 represents ~1.25 V (a quarter of 5 V). Mid-scale 2.5 V maps to ≈ 512.',
      },
    ],
  },
  'mp-m5': {
    prompt: 'Your turn before Practice: why must a flag written inside an ISR and read in loop() be declared volatile?',
    choices: [
      {
        id: 'reread',
        label: 'Stops compiler from caching stale value',
        isCorrect: true,
        feedback: 'Exact: volatile forces the CPU to re-read live RAM on every check so ISR updates are never missed.',
      },
      {
        id: 'faster',
        label: 'Makes the interrupt run twice as fast',
        isCorrect: false,
        feedback: 'volatile actually skips register caching to guarantee freshness — correctness over speed.',
      },
      {
        id: 'flash',
        label: 'Stores the variable safely in Flash',
        isCorrect: false,
        feedback: 'volatile lives in SRAM; non-volatile Flash is for saving data across power loss.',
      },
    ],
  },
  'mp-m6': {
    prompt: 'Your turn before Practice: at 115,200 baud with 8N1 framing, what is the true maximum byte rate?',
    choices: [
      {
        id: '11520',
        label: '11,520 B/s (÷ 10 bits/frame)',
        isCorrect: true,
        feedback: 'Exact: 8N1 adds 1 start + 1 stop bit around 8 data bits, so divide baud by 10.',
      },
      {
        id: '14400',
        label: '14,400 B/s (÷ 8 bits/byte)',
        isCorrect: false,
        feedback: 'Dividing by 8 forgets the start and stop guard bits, overestimating speed by 25%.',
      },
      {
        id: '10472',
        label: '10,472 B/s (÷ 11 bits/frame)',
        isCorrect: false,
        feedback: '11 bits per frame applies to 8E1 (with a parity bit), not 8N1.',
      },
    ],
  },
  'mp-m7': {
    prompt: 'Your turn before Practice: sampling at f_s = 8 kHz requires analog signals to stay below what Nyquist limit?',
    choices: [
      {
        id: '4k',
        label: '4 kHz (f_s / 2)',
        isCorrect: true,
        feedback: 'Exact: anything at or above 4 kHz folds back down as aliasing unless filtered out before the ADC.',
      },
      {
        id: '8k',
        label: '8 kHz (equal to f_s)',
        isCorrect: false,
        feedback: 'You need strictly more than 2 samples per wave cycle, so Nyquist is half of f_s.',
      },
      {
        id: '16k',
        label: '16 kHz (2 × f_s)',
        isCorrect: false,
        feedback: '2× is for finding minimum f_s from f_max; here you divide f_s by 2.',
      },
    ],
  },
  'mp-m8': {
    prompt: 'Your turn before Practice: which FreeRTOS call keeps a periodic sensor loop locked to exact tick boundaries without drift?',
    choices: [
      {
        id: 'until',
        label: 'vTaskDelayUntil()',
        isCorrect: true,
        feedback: 'Exact: anchoring to the last scheduled wake time subtracts execution time automatically.',
      },
      {
        id: 'delay',
        label: 'vTaskDelay()',
        isCorrect: false,
        feedback: 'Relative vTaskDelay adds execution time onto every sleep, causing cumulative timing drift.',
      },
      {
        id: 'busy',
        label: 'Blocking delay() inside loop',
        isCorrect: false,
        feedback: 'Busy-waiting starves lower-priority tasks and still drifts with execution overhead.',
      },
    ],
  },
  'mp-m9': {
    prompt: 'Your turn before Practice: a button ISR must trigger an HTTP POST upload on ESP32. What is the safe pattern?',
    choices: [
      {
        id: 'queue',
        label: 'xQueueSendFromISR() → Core 0 Wi-Fi task',
        isCorrect: true,
        feedback: 'Exact: pushing a tiny event to a queue keeps the ISR instant and avoids Watchdog timeouts.',
      },
      {
        id: 'http-isr',
        label: 'Call HTTP POST directly inside the ISR',
        isCorrect: false,
        feedback: 'Network I/O blocks far too long for interrupt context and triggers an immediate Watchdog reset.',
      },
      {
        id: 'mutex-isr',
        label: 'Lock a standard Mutex inside the ISR',
        isCorrect: false,
        feedback: 'Standard blocking primitives are illegal inside ISRs — always use *FromISR() calls.',
      },
    ],
  },
  'ger-m1': {
    prompt: 'Your turn before Practice: in "die Krankenhäuser", which half decides the gender and plural?',
    choices: [
      {
        id: 'head',
        label: '-häuser (the final head noun)',
        isCorrect: true,
        feedback: 'Exact: read German compounds right-to-left — das Haus sets neuter gender and die Häuser sets the plural.',
      },
      {
        id: 'mod',
        label: 'Kranken- (the first modifier)',
        isCorrect: false,
        feedback: 'The leading piece only describes what kind of building it is; the rightmost noun controls grammar.',
      },
      {
        id: 'both',
        label: 'Both halves share gender equally',
        isCorrect: false,
        feedback: 'Only the final noun dictates article and plural form in German compounds.',
      },
    ],
  },
  'ger-m2': {
    prompt: 'Your turn before Practice: in "Heute fliegt sie wieder nach Italien", what kind of sentence is this?',
    choices: [
      {
        id: 'v2-inv',
        label: 'Inverted V2 statement',
        isCorrect: true,
        feedback: 'Spot on: slot 1 holds the time adverb "Heute", so the verb stays pinned in slot 2 and the subject shifts right.',
      },
      {
        id: 'yn-q',
        label: 'Yes/no question',
        isCorrect: false,
        feedback: 'Questions put the bare verb in slot 1 — here "Heute" fills slot 1.',
      },
      {
        id: 'vfin',
        label: 'Dependent verb-final clause',
        isCorrect: false,
        feedback: 'Dependent clauses begin with words like daß/weil/obwohl and send the verb to the very end.',
      },
    ],
  },
  'ger-m3': {
    prompt: 'Your turn before Practice: in "Den Mann tötet der Wolf", who is doing the action?',
    choices: [
      {
        id: 'wolf',
        label: 'der Wolf (nominative subject)',
        isCorrect: true,
        feedback: 'Exact: "den" can never be a subject — der Wolf is nominative and performs the action.',
      },
      {
        id: 'mann',
        label: 'Den Mann (comes first)',
        isCorrect: false,
        feedback: 'German uses case endings instead of word order: den Mann is the accusative object.',
      },
      {
        id: 'both',
        label: 'Either noun — ambiguous',
        isCorrect: false,
        feedback: 'den vs. der removes all ambiguity: the wolf kills the man.',
      },
    ],
  },
  'ger-m4': {
    prompt: 'Your turn before Practice: what does "ein schön gemaltes Bild" mean?',
    choices: [
      {
        id: 'adv',
        label: 'a beautifully painted picture',
        isCorrect: true,
        feedback: 'Exact: bare "schön" (no -es ending) acts as an adverb modifying "gemaltes".',
      },
      {
        id: 'adj',
        label: 'a beautiful, painted picture',
        isCorrect: false,
        feedback: 'That meaning requires the -es ending and comma: "ein schönes, gemaltes Bild".',
      },
      {
        id: 'pl',
        label: 'beautiful painted pictures (pl.)',
        isCorrect: false,
        feedback: 'ein marks singular neuter; plural needs "die + -en".',
      },
    ],
  },
  'ger-m5': {
    prompt: 'Your turn before Practice: translate "Vor sechs Minuten ging er."',
    choices: [
      {
        id: 'ago',
        label: 'Six minutes ago he left.',
        isCorrect: true,
        feedback: 'Spot on: vor + a time duration always translates as "ago" in the past.',
      },
      {
        id: 'for',
        label: 'For six minutes he walked.',
        isCorrect: false,
        feedback: '"For six minutes" uses "sechs Minuten lang", not "vor".',
      },
      {
        id: 'since',
        label: 'He has been leaving for six minutes.',
        isCorrect: false,
        feedback: 'Ongoing present perfect ("has been") uses "seit", not "vor".',
      },
    ],
  },
  'ger-m6': {
    prompt: 'Your turn before Practice: in academic prose, what does "Der Patient soll die Wahrheit kennen" mean?',
    choices: [
      {
        id: 'said',
        label: 'The patient is said to know the truth.',
        isCorrect: true,
        feedback: 'Exact: academic sollen flags secondhand report ("is said to"), distinct from everyday "should".',
      },
      {
        id: 'wants',
        label: 'The patient wants to know the truth.',
        isCorrect: false,
        feedback: 'Desire ("wants to") uses wollen, not sollen.',
      },
      {
        id: 'must',
        label: 'The patient must forget the truth.',
        isCorrect: false,
        feedback: 'Obligation ("must") uses müssen, not sollen.',
      },
    ],
  },
  'ger-m7': {
    prompt: 'Your turn before Practice: why does "analysiert" lack ge- in "Er hat den Traum analysiert"?',
    choices: [
      {
        id: 'ieren',
        label: 'Verbs ending in -ieren never take ge- in the past participle.',
        isCorrect: true,
        feedback: 'Spot on: both -ieren verbs and inseparable prefixes (ver-, be-, ent-, er-, zer-) omit ge-.',
      },
      {
        id: 'present',
        label: 'It is a present-tense verb, not a participle.',
        isCorrect: false,
        feedback: 'Paired with hat at the end, analysiert is a past participle ("analyzed").',
      },
      {
        id: 'plural',
        label: 'Plural verbs drop ge-.',
        isCorrect: false,
        feedback: 'Verb number does not affect ge- — only -ieren and inseparable prefixes do.',
      },
    ],
  },
  'ger-m8': {
    prompt: 'Your turn before Practice: how do you translate "indem er genau zuhört"?',
    choices: [
      {
        id: 'by',
        label: 'by listening closely',
        isCorrect: true,
        feedback: 'Exact: one-word indem kicks the verb to the end and means "by …-ing" (unlike two-word in dem = "in which").',
      },
      {
        id: 'in-which',
        label: 'in which he listens closely',
        isCorrect: false,
        feedback: '"in which" is two-word relative "in dem", not one-word "indem".',
      },
      {
        id: 'although',
        label: 'although he listens closely',
        isCorrect: false,
        feedback: '"although" is obwohl, not indem.',
      },
    ],
  },
  'ger-m9': {
    prompt: 'Your turn before Practice: translate "Versteht man den Traum, so erkennt man den Wunsch."',
    choices: [
      {
        id: 'if-then',
        label: 'If one understands the dream, then one recognizes the wish.',
        isCorrect: true,
        feedback: 'Spot on: verb-first + period + ", so" signals an omitted wenn conditional (Wilson Ch. 33).',
      },
      {
        id: 'question',
        label: 'Does the man understand the dream so he sees a wish?',
        isCorrect: false,
        feedback: 'Look at the period (no "?") and lowercase man ("one", not "the man").',
      },
      {
        id: 'first',
        label: 'First one understands the dream, also one sees the wish.',
        isCorrect: false,
        feedback: 'Verb-first with a period always signals "If …", not sequence.',
      },
    ],
  },
  'ger-m10': {
    prompt: 'Your turn before Practice: using Wilson’s 4-step jump, read "der aus dem Unbewussten aufsteigende Wunsch."',
    choices: [
      {
        id: 'wish-rising',
        label: 'the wish rising from the unconscious',
        isCorrect: true,
        feedback: 'Exact: 1. der → 2. Wunsch → 3. aufsteigende (-end = active "rising") → 4. aus dem Unbewussten.',
      },
      {
        id: 'uncon-rising',
        label: 'the unconscious rising from the wish',
        isCorrect: false,
        feedback: 'Skip inner prepositional nouns ("dem Unbewussten") and jump straight to head noun "Wunsch".',
      },
      {
        id: 'wish-risen',
        label: 'the wish raised by Freud',
        isCorrect: false,
        feedback: 'The -end ending marks an active present participle ("rising"), not passive.',
      },
    ],
  },
  'ger-m11': {
    prompt: 'Your turn before Practice: what does "worden" signal in "Der Trieb ist erkannt worden"?',
    choices: [
      {
        id: 'been',
        label: 'Passive "been" ("has been recognized")',
        isCorrect: true,
        feedback: 'Exact: ge-less worden is ALWAYS passive "been", unlike active geworden ("became").',
      },
      {
        id: 'became',
        label: 'Active "became" ("became recognized")',
        isCorrect: false,
        feedback: 'Active "became" keeps its ge- prefix: geworden.',
      },
      {
        id: 'will',
        label: 'Future "will" ("will recognize")',
        isCorrect: false,
        feedback: 'Future uses wird + infinitive, not ist + PP + worden.',
      },
    ],
  },
  'ger-m12': {
    prompt: 'Your turn before Practice: how should you translate Konjunktiv I in "Freud schreibt, der Traum erfülle einen Wunsch"?',
    choices: [
      {
        id: 'report',
        label: 'Freud writes that the dream fulfills a wish (unendorsed report).',
        isCorrect: true,
        feedback: 'Spot on: Konjunktiv I (erfülle, sei, habe) renders as English indicative while preserving source attribution.',
      },
      {
        id: 'would',
        label: 'Freud writes that the dream would fulfill a wish.',
        isCorrect: false,
        feedback: 'Reserve "would" for Konjunktiv II (wäre, hätte, würde) — Konjunktiv I reports claims.',
      },
      {
        id: 'cmd',
        label: 'Freud commands the dream to fulfill a wish.',
        isCorrect: false,
        feedback: 'This is indirect discourse after schreibt, not an imperative command.',
      },
    ],
  },
};
