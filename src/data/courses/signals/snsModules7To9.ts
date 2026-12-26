import type { MathModuleSpec } from '../../../types/course.ts';

export const SIGNALS_MODULES_7_TO_9: readonly MathModuleSpec[] = [
  {
    id: 'sns-m7',
    number: 7,
    weekLabel: 'Lecture 07',
    title: 'Laplace Transform, s-Plane ROC & ODEs',
    shortTitle: 'Laplace Transform',
    summary:
      'Continuous-time concept map, bilateral & unilateral Laplace transforms, vertical-strip ROCs depending only on Re(s) = σ, Fourier existence condition, solving differential equations, Initial & Final Value Theorems, and PFE.',
    textbookRef: 'vEMAS Slides 007 · Laplace Transform',
    bilingualTerms: [
      { en: 'Laplace Transform', id: 'Transformasi Laplace' },
      { en: 's-Plane / Vertical Strip ROC', id: 'Bidang-s / Pita Vertikal ROC' },
      { en: 'Initial / Final Value Theorem', id: 'Teorema Nilai Awal / Akhir' },
      { en: 'Sifting Property', id: 'Sifat Penyaringan Impuls' },
    ],
    visualizerKind: 'sns-laplace-splane',
    formulas: [
      {
        id: 'sns-m7-f1',
        label: 'Bilateral & Unilateral Laplace Transform',
        expression: 'X(s) = ∫_(-∞)^∞ x(t) e^(-st) dt,   s = σ + jω',
        note: 'Convergence depends ONLY on σ = Re(s).',
      },
      {
        id: 'sns-m7-f2',
        label: 'Exponential & Two-Sided Pairs',
        expression: 'e^(-at) u(t) ↔ 1/(s + a)  (Re(s) > -a),   e^(-|t|) ↔ 2/(1 - s²)  (-1 < Re(s) < 1)',
      },
      {
        id: 'sns-m7-f3',
        label: 'Differentiation, Integration & Delay',
        expression: 'dx/dt ↔ s X(s),   ∫ x dτ ↔ X(s)/s,   x(t - T) ↔ e^(-sT) X(s)',
        note: 'Unilateral ODE rule includes initial conditions: ℒ{x′} = sX(s) - x(0⁻).',
      },
      {
        id: 'sns-m7-f4',
        label: 'Initial & Final Value Theorems',
        expression: 'x(0⁺) = lim_(s→∞) s X(s),   x(∞) = lim_(s→0) s X(s)',
        note: 'FVT is valid ONLY when all poles of s·X(s) lie strictly in the left half-plane (Re(s) < 0).',
      },
      {
        id: 'sns-m7-f5',
        label: 'Laplace-to-Fourier Bridge',
        expression: 'X(jω) = X(s)|_(s=jω)  ⇔  ROC contains the jω-axis (Re(s) = 0)',
      },
      {
        id: 'sns-m7-f6',
        label: 'Second-Order Standard Form & Damping Ratio ζ',
        expression: 'H(s) = ωₙ² / (s² + 2ζωₙs + ωₙ²),   p = -ζωₙ ± jωₙ√(1 - ζ²)',
        note: 'The factor of 2 puts critical damping cleanly at ζ = 1 (ζ = braking/friction ratio: 0 < ζ < 1 rings, ζ ≥ 1 no overshoot).',
      },
    ],
    problems: [
      {
        id: 'sns-m7-p1',
        moduleId: 'sns-m7',
        stepNumber: 1,
        title: 'Evaluating the Two-Sided Laplace Transform on the jω-Axis',
        category: 'guided',
        prompt:
          'The two-sided exponential x(t) = e^(-|t|) has Laplace transform X(s) = 2 / (1 - s²) with vertical strip ROC -1 < Re(s) < 1. Since the ROC includes the jω-axis, evaluate X(jω) at ω = 1 rad/s.',
        givenBullets: [
          'X(s) = 2 / (1 - s²) for -1 < Re(s) < 1',
          'Substitute s = jω with ω = 1 (recall j² = -1)',
        ],
        formulaHint: 'X(j·1) = 2 / (1 - j²) = 2 / (1 + 1).',
        inputLabel: 'Value of X(j·1)',
        inputPlaceholder: 'e.g. 0.5 or 2.5',
        unitHint: 'Enter a numeric value.',
        answerSpec: {
          kind: 'numeric',
          expected: 1,
          tolerance: 0.001,
          canonicalDisplay: 'X(j·1) = 2/(1 + 1) = 1',
          scale: 'plain',
        },
        derivationSteps: [
          'Confirm Re(s) = 0 lies strictly inside -1 < Re(s) < 1, so X(jω) exists.',
          'Substitute s = jω: X(jω) = 2 / (1 - (jω)²) = 2 / (1 + ω²).',
          'At ω = 1 rad/s: X(j) = 2 / (1 + 1) = 1.',
        ],
        takeaway:
          'Whenever the s-plane ROC includes the imaginary axis, setting s = jω yields the exact Fourier Transform.',
      },
      {
        id: 'sns-m7-p2',
        moduleId: 'sns-m7',
        stepNumber: 2,
        title: 'Final Value Theorem on a Second-Order ODE',
        category: 'guided',
        prompt:
          'A damped circuit obeys ÿ + 6ẏ + 8y = 2u(t) with zero initial conditions, yielding Y(s) = 2 / [s(s + 2)(s + 4)]. Use the Final Value Theorem to find the steady-state value y(∞).',
        givenBullets: [
          's·Y(s) = 2 / [(s + 2)(s + 4)] has poles at s = -2 and s = -4 (strictly in LHP)',
          'Therefore the Final Value Theorem is legally applicable',
        ],
        formulaHint: 'y(∞) = lim_(s→0) s·Y(s) = 2 / [(0 + 2)(0 + 4)].',
        inputLabel: 'Steady-state value y(∞)',
        inputPlaceholder: 'e.g. 1/2 or 0.75',
        unitHint: 'Enter a fraction (a/b) or decimal.',
        answerSpec: {
          kind: 'numeric',
          expected: 0.25,
          tolerance: 0.001,
          canonicalDisplay: 'y(∞) = 1/4 = 0.25 (exact y(t) = ¼ - ½e^(-2t) + ¼e^(-4t))',
          scale: 'plain',
          commonMistakes: [
            { value: 0, diagnosis: 'Multiply Y(s) by s BEFORE taking s → 0 so the 1/s step pole cancels!' },
            { value: 2, diagnosis: 'You kept the numerator 2 without dividing by (0 + 2)(0 + 4) = 8.' },
          ],
        },
        derivationSteps: [
          'Check poles of s·Y(s) = 2 / [(s + 2)(s + 4)]: s = -2, -4 both have Re(s) < 0.',
          'Apply Final Value Theorem: y(∞) = lim_(s→0) 2 / [(s + 2)(s + 4)] = 2 / 8 = 1/4 = 0.25.',
          'Also note Initial Value Theorem: y(0⁺) = lim_(s→∞) 2 / [(s + 2)(s + 4)] = 0.',
        ],
        checkpoints: [
          {
            id: 'sns-m7-p2-s1',
            label: 'Denominator of s·Y(s) at s = 0: (0 + 2)(0 + 4)',
            placeholder: 'e.g. 2 * 4',
            expected: 8,
            tolerance: 0.01,
            hint: 'Cancel s with 1/s first, then evaluate (0 + 2)(0 + 4) = 8.',
          },
          {
            id: 'sns-m7-p2-s2',
            label: 'Steady-state value y(∞) = lim_(s→0) s·Y(s)',
            placeholder: 'e.g. 2/8',
            expected: 0.25,
            tolerance: 0.001,
            hint: 'Divide numerator 2 by denominator 8 to obtain y(∞) = 1/4 = 0.25.',
          },
        ],
        takeaway:
          'Always check that every pole of s·Y(s) lies in the open left half-plane before trusting the Final Value Theorem.',
      },
      {
        id: 'sns-m7-p3',
        moduleId: 'sns-m7',
        stepNumber: 3,
        title: 'Inverse Laplace PFE & Oscillatory Modes',
        category: 'case-study',
        caseStudyTitle: 'Partial Fractions with Quadratic Factor',
        prompt:
          'A causal system has F(s) = (-2s³ + 9s² - 2s + 12) / [s(s + 1)(s² + 4)] = A/s + B/(s + 1) + (Cs + D)/(s² + 4), which inverts to f(t) = (A + B·e^(-t) + (D/2)·sin(2t))u(t). Using the Heaviside cover-up method at s = 0, compute the step coefficient A.',
        givenBullets: [
          'Heaviside cover-up: A = s·F(s)|_(s=0)',
          'Verify: B = -5, C = 0, D = 6 ⇒ f(t) = (3 - 5e^(-t) + 3sin(2t))u(t)',
        ],
        formulaHint: 'Plug s = 0 into (-2s³ + 9s² - 2s + 12) / [(s + 1)(s² + 4)].',
        inputLabel: 'Step coefficient A',
        inputPlaceholder: 'e.g. 2 or 5',
        unitHint: 'Enter an integer.',
        answerSpec: {
          kind: 'numeric',
          expected: 3,
          tolerance: 0.001,
          canonicalDisplay: 'A = 12 / (1 × 4) = 3',
          scale: 'plain',
        },
        derivationSteps: [
          'Multiply F(s) by s and evaluate at s = 0: A = 12 / [(0 + 1)(0 + 4)] = 12 / 4 = 3.',
          'At s = -1: B = (2 + 9 + 2 + 12) / [(-1)(5)] = 25 / (-5) = -5.',
          'Remaining quadratic term is 6/(s² + 4) = 3·[2/(s² + 2²)] ↔ 3sin(2t)u(t).',
          'Sanity check via IVT: f(0⁺) = 3 - 5 + 0 = -2 = lim_(s→∞) s·F(s).',
        ],
        takeaway:
          'Quickly verify any Laplace PFE by checking f(0⁺) against lim_(s→∞) s·F(s)!',
      },
      {
        id: 'sns-m7-p4',
        moduleId: 'sns-m7',
        stepNumber: 4,
        title: 'Second-Order RLC Damping Ratio ζ from s-Plane Poles',
        category: 'guided',
        prompt:
          'A causal RLC low-pass circuit has transfer function H(s) = 25 / (s² + 6s + 25), matching the standard second-order form ωₙ² / (s² + 2ζωₙs + ωₙ²). Compute the damping ratio ζ.',
        givenBullets: [
          'Match denominator coefficients: ωₙ² = 25 ⇒ natural frequency ωₙ = 5 rad/s',
          'Match linear term: 2ζωₙ = 6 (poles lie at s = -3 ± 4j)',
        ],
        formulaHint: 'Solve 2 · ζ · 5 = 6 for ζ.',
        inputLabel: 'Damping ratio ζ',
        inputPlaceholder: 'e.g. 0.45 or 1/2',
        unitHint: 'Enter a decimal or fraction (0 < ζ < 1 indicates underdamped).',
        answerSpec: {
          kind: 'numeric',
          expected: 0.6,
          tolerance: 0.005,
          canonicalDisplay: 'ζ = 6 / (2 × 5) = 0.6 (underdamped, poles at −3 ± 4j)',
          scale: 'plain',
          commonMistakes: [
            { value: 1.2, diagnosis: 'Remember the factor of 2 in 2ζωₙ = 6 — solve ζ = 6 / (2·5) = 0.6, not 6 / 5.' },
            { value: 3, diagnosis: '3 is σ = ζωₙ; divide by ωₙ = √25 = 5 to obtain the damping ratio ζ = 0.6.' },
          ],
        },
        derivationSteps: [
          'Identify natural frequency from the constant term: ωₙ = √25 = 5 rad/s.',
          'Equate the s-coefficient: 2ζωₙ = 6 ⇒ 10ζ = 6 ⇒ ζ = 0.6.',
          'Because 0 < ζ = 0.6 < 1, the system is underdamped with complex conjugate poles at s = -ζωₙ ± jωₙ√(1 − ζ²) = -3 ± 4j.',
        ],
        checkpoints: [
          {
            id: 'sns-m7-p4-s1',
            label: 'Natural frequency ωₙ = √25',
            placeholder: 'e.g. sqrt(25)',
            expected: 5,
            tolerance: 0.01,
            unit: 'rad/s',
            hint: 'Match ωₙ² = 25 to get ωₙ = 5 rad/s.',
          },
          {
            id: 'sns-m7-p4-s2',
            label: 'Coefficient 2ωₙ multiplying ζ in 2ζωₙ = 6',
            placeholder: 'e.g. 2 * 5',
            expected: 10,
            tolerance: 0.01,
            unit: 'rad/s',
            hint: 'Multiply ωₙ = 5 by 2 to get 2ωₙ = 10 rad/s.',
          },
          {
            id: 'sns-m7-p4-s3',
            label: 'Damping ratio ζ = 6 / (2ωₙ)',
            placeholder: 'e.g. 6/10',
            expected: 0.6,
            tolerance: 0.005,
            hint: 'Solve 10ζ = 6 ⇒ ζ = 0.6 (underdamped since 0 < ζ < 1).',
          },
        ],
        takeaway: 'The s-plane pole angle directly encodes damping: ζ = −σ₀ / √(σ₀² + ω_d²) = cos(θ) from the negative real axis.',
      },
    ],
    traps: [
      {
        id: 'sns-m7-t1',
        moduleId: 'sns-m7',
        title: 'How Many Valid Signals Match 2s / (s² - 4)?',
        statement:
          'X(s) = 2s / (s² - 4) = 1/(s + 2) + 1/(s - 2) has two poles at s = -2 and s = +2. How many distinct time-domain signals share this exact algebraic transform?',
        choices: [
          { id: 'a', label: '4 signals (all 2×2 combinations of right/left-sided terms)' },
          { id: 'b', label: '3 signals (Re(s) > 2, -2 < Re(s) < 2, and Re(s) < -2); the 4th intersection is empty' },
          { id: 'c', label: '1 signal — Laplace transforms are always causal' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Choosing left-sided for s = -2 (Re(s) < -2) AND right-sided for s = +2 (Re(s) > 2) yields an EMPTY intersection, so no Laplace integral converges there. Only 3 vertical regions are valid.',
        examRule: 'Two distinct pole abscissas σ₁ < σ₂ partition the s-plane into exactly 3 valid ROC strips.',
      },
      {
        id: 'sns-m7-t2',
        moduleId: 'sns-m7',
        title: 'Sifting Property vs. Shifting Property',
        statement:
          'Which statement correctly distinguishes the Dirac impulse sifting property from the Laplace time-shifting property?',
        choices: [
          { id: 'a', label: 'Sifting: ∫ f(t)δ(t) dt = f(0) (gives ℒ{δ(t)} = 1); Time-Shifting: ℒ{x(t - T)} = e^(-sT)X(s)' },
          { id: 'b', label: 'They are two spellings of the exact same time-delay rule' },
          { id: 'c', label: 'Sifting multiplies X(s) by s, while shifting divides by s' },
        ],
        correctChoiceId: 'a',
        explanation:
          'Sifting extracts a single point value of a function under an integral with δ(t - t₀); shifting delays the signal in time and multiplies its Laplace transform by e^(-sT).',
        examRule: 'Sifting = sampling with δ(t); Shifting = delaying by T (factor e^(-sT)).',
      },
      {
        id: 'sns-m7-t3',
        moduleId: 'sns-m7',
        title: 'Final Value Theorem RHP Pole Trap',
        statement:
          'A student applies the Final Value Theorem to X(s) = 1 / [s(s − 2)] and writes x(∞) = lim_(s→0) s·X(s) = −0.5. Why is this completely invalid?',
        choices: [
          { id: 'a', label: 's·X(s) = 1/(s − 2) has a pole at s = +2 in the Right Half-Plane (Re(s) > 0), so x(t) diverges to +∞' },
          { id: 'b', label: 'The Final Value Theorem cannot be used whenever X(s) has a pole at s = 0' },
          { id: 'c', label: 'The limit at s → 0 should be +0.5 instead of −0.5' },
        ],
        correctChoiceId: 'a',
        explanation:
          'Inverting X(s) = 1/[s(s − 2)] gives x(t) = ½(e^(2t) − 1)u(t), which explodes exponentially to +∞! FVT is legal ONLY when every pole of s·X(s) lies strictly in the Left Half-Plane (Re(s) < 0).',
        examRule: 'ALWAYS inspect the poles of s·X(s) before applying FVT — any RHP or jω-axis pole invalidates FVT.',
      },
    ],
  },
  {
    id: 'sns-m8',
    number: 8,
    weekLabel: 'Lecture 08',
    title: 'Discrete-Time & Continuous-Time Convolution',
    shortTitle: 'DT & CT Convolution',
    summary:
      'LTI superposition from impulse response h[n] or h(t), DT flip-shift-multiply-sum convolution, exponential self-convolution growth-then-decay, CT piecewise overlap intervals, and catching boundary-sign bugs.',
    textbookRef: 'vEMAS Slides 008 · Convolution',
    bilingualTerms: [
      { en: 'Impulse Response h[n] / h(t)', id: 'Respons Impuls' },
      { en: 'Convolution Sum / Integral', id: 'Konvolusi Diskrit / Kontinu' },
      { en: 'Flip & Shift (h(t - τ))', id: 'Pencerminan & Pergeseran' },
      { en: 'Overlap Interval', id: 'Interval Irisan / Tumpang Tindih' },
    ],
    visualizerKind: 'sns-laplace-conv',
    formulas: [
      {
        id: 'sns-m8-f1',
        label: 'Discrete-Time Convolution Sum',
        expression: 'y[n] = (x * h)[n] = ∑_(k=-∞)^∞ x[k] h[n - k]',
        note: 'Commutative: x * h = h * x (flip whichever signal is simpler!).',
      },
      {
        id: 'sns-m8-f2',
        label: 'Continuous-Time Convolution Integral',
        expression: 'y(t) = (x * h)(t) = ∫_(-∞)^∞ x(τ) h(t - τ) dτ',
        note: '4 steps: (1) Flip h(τ)→h(-τ), (2) Shift by t, (3) Multiply, (4) Integrate over overlap.',
      },
      {
        id: 'sns-m8-f3',
        label: 'DT Exponential Self-Convolution',
        expression: '(α^n u[n]) * (α^n u[n]) = (n + 1) α^n u[n]',
        note: 'For α = 2/3, output rises to 4/3 at n = 1, 2 before decaying!',
      },
      {
        id: 'sns-m8-f4',
        label: 'CT Exponential Self-Convolution',
        expression: '(e^(-at) u(t)) * (e^(-at) u(t)) = t e^(-at) u(t)',
        note: 'Peaks at t = 1/a before decaying back to 0.',
      },
      {
        id: 'sns-m8-f5',
        label: 'Support Length Rule (Finite-Duration Signals)',
        expression: 'supp(x) = [a, b],  supp(h) = [c, d]  ⇒  supp(x * h) = [a + c, b + d]',
        note: 'For DT lengths L_x and L_h, output has length L_x + L_h - 1.',
      },
    ],
    problems: [
      {
        id: 'sns-m8-p1',
        moduleId: 'sns-m8',
        stepNumber: 1,
        title: 'Discrete-Time Boxcar Self-Convolution',
        category: 'guided',
        prompt:
          'Let x[n] = h[n] = 1 for n ∈ {0, 1, 2} and 0 elsewhere. Compute y[3] = (x * h)[3].',
        givenBullets: [
          'Length of x is 3 and length of h is 3 ⇒ y[n] is nonzero on n ∈ {0, 1, 2, 3, 4}',
          'y[3] = ∑_k x[k]·h[3 - k] counts overlapping 1s',
        ],
        formulaHint: 'For n = 3, h[3 - k] is 1 when k ∈ {1, 2, 3}; intersect with x[k] support {0, 1, 2}.',
        inputLabel: 'Convolution sample y[3]',
        inputPlaceholder: 'e.g. 1 or 4',
        unitHint: 'Enter an integer.',
        answerSpec: {
          kind: 'numeric',
          expected: 2,
          tolerance: 0.001,
          canonicalDisplay: 'y[3] = 2 (full triangle: [1, 2, 3, 2, 1] for n = 0..4)',
          scale: 'plain',
        },
        derivationSteps: [
          'Write y[3] = x[0]h[3] + x[1]h[2] + x[2]h[1] + x[3]h[0].',
          'Substitute values: h[3] = 0, x[1]h[2] = 1, x[2]h[1] = 1, x[3] = 0.',
          'Sum: y[3] = 1 + 1 = 2.',
        ],
        takeaway:
          'Convolving two equal-width boxcars always produces a symmetric triangular sequence of length 2L - 1.',
      },
      {
        id: 'sns-m8-p2',
        moduleId: 'sns-m8',
        stepNumber: 2,
        title: 'Geometric Exponential Self-Convolution Peak',
        category: 'guided',
        prompt:
          'Convolve the causal geometric sequences x[n] = (2/3)ⁿ u[n] and h[n] = (2/3)ⁿ u[n]. Compute y[2] = (x * h)[2].',
        givenBullets: [
          'y[n] = ∑_(k=0)^n (2/3)^k · (2/3)^(n-k) = ∑_(k=0)^n (2/3)^n',
          'Closed form: y[n] = (n + 1)(2/3)ⁿ u[n]',
        ],
        formulaHint: 'Plug n = 2 into (n + 1)(2/3)ⁿ.',
        inputLabel: 'Value of y[2]',
        inputPlaceholder: 'e.g. 2/3 or 0.85',
        unitHint: 'Enter a fraction (a/b) or decimal.',
        answerSpec: {
          kind: 'numeric',
          expected: 4 / 3,
          tolerance: 0.005,
          canonicalDisplay: 'y[2] = 3 × (4/9) = 4/3 ≈ 1.3333',
          scale: 'plain',
        },
        derivationSteps: [
          'Notice (2/3)^k · (2/3)^(n-k) = (2/3)^n is independent of k!',
          'Summing over k = 0, 1, …, n adds (n + 1) identical copies: y[n] = (n + 1)(2/3)ⁿ.',
          'At n = 2: y[2] = 3 × (4/9) = 4/3 ≈ 1.3333 (same peak height as y[1] = 2 × 2/3 = 4/3).',
        ],
        takeaway:
          'Convolving two purely decaying exponentials creates a response that initially rises before decaying!',
      },
      {
        id: 'sns-m8-p3',
        moduleId: 'sns-m8',
        stepNumber: 3,
        title: 'Continuous-Time Piecewise Overlap Integral',
        category: 'case-study',
        caseStudyTitle: 'Rect * Triangle 5-Region Integral',
        prompt:
          'Let x(t) = 2 on [-1, 1] and h(t) = -2t + 2 on [0, 1] (0 elsewhere). On the trailing overlap interval 1 < t ≤ 2, y(t) = 2t² - 8t + 8 = 2(t - 2)². Evaluate y(1.5).',
        givenBullets: [
          'Support of x * h is [-1 + 0, 1 + 1] = [-1, 2]',
          'On 1 < t ≤ 2, flipped h(t - τ) overlaps x(τ) over τ ∈ [t - 1, 1]',
        ],
        formulaHint: 'Integrate ∫_(t-1)^1 2(-2(t - τ) + 2) dτ = 2(t - 2)² at t = 1.5.',
        inputLabel: 'Value of y(1.5)',
        inputPlaceholder: 'e.g. 1.25 or 3',
        unitHint: 'Enter a decimal or fraction.',
        answerSpec: {
          kind: 'numeric',
          expected: 0.5,
          tolerance: 0.005,
          canonicalDisplay: 'y(1.5) = 2(1.5 - 2)² = 0.5',
          scale: 'plain',
        },
        derivationSteps: [
          'Check overlap limits: τ ∈ [-1, 1] and 0 ≤ t - τ ≤ 1 ⇒ τ ∈ [t - 1, t].',
          'For 1 < t ≤ 2, the intersection is τ ∈ [t - 1, 1].',
          'Let u = t - τ: y(t) = ∫_(t-1)^1 2(-2u + 2) du = 2[-u² + 2u]_(t-1)^1 = 2(t - 2)².',
          'Evaluate at t = 1.5: y(1.5) = 2(-0.5)² = 0.5 (and check continuity: y(1) = 2, y(2) = 0!).',
        ],
        takeaway:
          'Always verify piecewise convolution formulas by checking continuity at every interval boundary (t = -1, 0, 1, 2)!',
      },
    ],
    traps: [
      {
        id: 'sns-m8-t1',
        moduleId: 'sns-m8',
        title: 'Spot-the-Error: Boundary Sign Check',
        statement:
          'When convolving a symmetric rectangle on [-1, 1] with a symmetric triangle on [-1, 1], a student writes y(t) = ½(t + 2)² on 1 < t ≤ 2. How can you immediately spot the bug?',
        choices: [
          { id: 'a', label: 'At t = 2 (the right edge of support [-2, 2]), ½(2 + 2)² = 8 ≠ 0 — the true formula is ½(t - 2)²' },
          { id: 'b', label: 'The formula is actually correct because convolution must be positive' },
          { id: 'c', label: 'The support should end at t = 1 instead of t = 2' },
        ],
        correctChoiceId: 'a',
        explanation:
          'Support of [-1, 1] * [-1, 1] is [-2, 2], so y(2) MUST equal 0 by continuity. Plugging t = 2 into ½(t + 2)² gives 8 instead of 0, exposing the missing minus sign in ½(t - 2)².',
        examRule: 'Boundary Sanity Check: always plug in the support endpoints (a + c and b + d) — continuous convolutions must hit 0 there!',
      },
      {
        id: 'sns-m8-t2',
        moduleId: 'sns-m8',
        title: 'Notation Trap: (x * h)[1] vs. x[1] * h[1]',
        statement:
          'Why is writing "x[1] * h[1]" incorrect notation for the convolution of x and h evaluated at n = 1?',
        choices: [
          { id: 'a', label: 'Because x[1] and h[1] are single numbers, whereas (x * h)[1] sums x[k]h[1 - k] over ALL k' },
          { id: 'b', label: 'Because convolution is undefined at n = 1' },
          { id: 'c', label: 'Because * always means scalar multiplication in Signals & Systems' },
        ],
        correctChoiceId: 'a',
        explanation:
          'Convolution combines two entire signals x and h to form a new signal (x * h), which is then evaluated at index 1. Pointwise multiplication x[1]·h[1] ignores every other sample k.',
        examRule: 'Always parenthesize the convolved signal first: (x * h)[n], never x[n] * h[n].',
      },
    ],
  },
  {
    id: 'sns-m9',
    number: 9,
    weekLabel: 'Lecture 09',
    title: 'Fourier Series, Gibbs Phenomenon & RC Filtering',
    shortTitle: 'Fourier Series & Filters',
    summary:
      'Harmonic decomposition of periodic CT signals, orthogonality, Fourier analysis & synthesis, square wave (1/k) vs. triangle wave (1/k²) spectra, Gibbs ~9% overshoot, LTI eigenfunctions, and RC low-pass Bode response.',
    textbookRef: 'vEMAS Slides 009 · Fourier Representation',
    bilingualTerms: [
      { en: 'Fourier Series Coefficients (a_k)', id: 'Koefisien Deret Fourier' },
      { en: 'Fundamental Frequency (ω₀)', id: 'Frekuensi Fundamental' },
      { en: 'Gibbs Phenomenon', id: 'Fenomena Gibbs (~9% Overshoot)' },
      { en: 'Frequency Response H(jω)', id: 'Respons Frekuensi Filter LTI' },
    ],
    visualizerKind: 'sns-fourier-filter',
    formulas: [
      {
        id: 'sns-m9-f1',
        label: 'Fourier Series Analysis & Synthesis',
        expression: 'a_k = (1/T) ∫_T x(t) e^(-jkω₀t) dt,   x(t) = ∑_(k=-∞)^∞ a_k e^(jkω₀t)',
        condition: 'ω₀ = 2π / T',
      },
      {
        id: 'sns-m9-f2',
        label: 'Square Wave Coefficients (±1/2, T = 1)',
        expression: 'a_k = 1 / (jπk)  (k odd),   a_k = 0  (k even)',
        note: 'Purely imaginary, decays slowly as 1/k ⇒ exhibits ~9% Gibbs overshoot at jumps.',
      },
      {
        id: 'sns-m9-f3',
        label: 'Differentiation Property & Triangle Wave',
        expression: 'dx/dt ↔ jkω₀ a_k,   b_k = -1 / (2k²π²)  (k odd, triangle ±1/8)',
        note: 'Continuous triangle wave decays as 1/k² ⇒ uniform convergence with ZERO Gibbs ringing.',
      },
      {
        id: 'sns-m9-f4',
        label: 'LTI Eigenfunction Filtering Property',
        expression: 'e^(jωt)  →[LTI]→  H(jω) e^(jωt),   y(t) = ∑ a_k H(jkω₀) e^(jkω₀t)',
        note: 'LTI filters scale harmonic amplitudes and shift phases — they NEVER invent new frequencies.',
      },
      {
        id: 'sns-m9-f5',
        label: 'RC Low-Pass Filter Magnitude & Phase',
        expression: '|H(jω)| = 1 / √(1 + (ωRC)²),   ∠H(jω) = -atan(ωRC),   ω_c = 1/(RC)',
        note: 'At cutoff ω = ω_c, |H| = 1/√2 ≈ 0.7071 (-3 dB) and phase = -45°.',
      },
      {
        id: 'sns-m9-f6',
        label: 'Bode Decibel Gain & Parseval Power Theorem',
        expression: '|H(jω)|_dB = 20 log₁₀|H(jω)|,   (1/T)∫_T |x(t)|² dt = ∑_(k=-∞)^∞ |a_k|²',
        note: 'Single-pole RC LPF rolls off at -20 dB/decade above ω_c; Parseval equates time-domain average power to the sum of harmonic powers.',
      },
    ],
    problems: [
      {
        id: 'sns-m9-p1',
        moduleId: 'sns-m9',
        stepNumber: 1,
        title: 'Square Wave 3rd Harmonic Magnitude',
        category: 'guided',
        prompt:
          'A period-1 odd square wave (±1/2) has complex Fourier coefficients a_k = 1/(jπk) for odd k and 0 for even k. Compute the magnitude |a₃| of the 3rd harmonic.',
        givenBullets: [
          'a_k = 1 / (jπk) for k = ±1, ±3, ±5, …',
          '|1/j| = 1',
        ],
        formulaHint: '|a₃| = 1 / (3π).',
        inputLabel: 'Magnitude |a₃|',
        inputPlaceholder: 'e.g. 1/(5*pi) or 0.25',
        unitHint: 'Enter a decimal (4 digits) or exact expression using pi.',
        answerSpec: {
          kind: 'numeric',
          expected: 1 / (3 * Math.PI),
          tolerance: 0.002,
          canonicalDisplay: '1/(3π) ≈ 0.1061',
          scale: 'plain',
        },
        derivationSteps: [
          'Substitute k = 3 into a_k = 1/(jπk) = -j/(3π).',
          'Take the complex magnitude: |a₃| = |-j/(3π)| = 1/(3π) ≈ 0.1061.',
          'Notice |a₃| = |a₁|/3 — the slow 1/k harmonic decay is caused by the step discontinuities.',
        ],
        takeaway:
          'Jump discontinuities force Fourier coefficients to decay slowly as 1/k, requiring many harmonics to approximate sharp edges.',
      },
      {
        id: 'sns-m9-p2',
        moduleId: 'sns-m9',
        stepNumber: 2,
        title: 'Harmonic Decay Speedup in a Continuous Triangle Wave',
        category: 'guided',
        prompt:
          'Integrating the ±1/2 square wave yields the continuous ±1/8 triangle wave with b_k = -1/(2k²π²) for odd k. Compute the magnitude ratio |b₁| / |b₃| (comparing 1st to 3rd harmonic).',
        givenBullets: [
          'Square wave ratio: |a₁| / |a₃| = 3',
          'Triangle wave scales as |b_k| ∝ 1/k² because integration divides by jkω₀',
        ],
        formulaHint: '|b₁| / |b₃| = (1 / 1²) / (1 / 3²) = 3².',
        inputLabel: 'Ratio |b₁| / |b₃|',
        inputPlaceholder: 'e.g. 3 or 6',
        unitHint: 'Enter an integer.',
        answerSpec: {
          kind: 'numeric',
          expected: 9,
          tolerance: 0.001,
          canonicalDisplay: '|b₁| / |b₃| = 9 (3× faster decay per harmonic than a square wave)',
          scale: 'plain',
        },
        derivationSteps: [
          'Write |b₁| = 1/(2π²) and |b₃| = 1/(18π²).',
          'Divide: |b₁| / |b₃| = 18π² / (2π²) = 9.',
          'Because the triangle wave is continuous (only its slope jumps), harmonics drop as 1/k² instead of 1/k.',
        ],
        takeaway:
          'Each integration smooths a signal by one derivative order and accelerates Fourier decay by an extra factor of 1/k.',
      },
      {
        id: 'sns-m9-p3',
        moduleId: 'sns-m9',
        stepNumber: 3,
        title: 'RC Low-Pass Filter Cutoff Gain (-3 dB Point)',
        category: 'case-study',
        caseStudyTitle: 'RC Filter Frequency Response',
        prompt:
          'An analog RC low-pass filter has system function H(s) = 1 / (1 + sRC) with cutoff frequency ω_c = 1/(RC) = 1000 rad/s. Compute the magnitude gain |H(jω_c)| at ω = ω_c.',
        givenBullets: [
          'H(jω) = 1 / (1 + jωRC) = 1 / (1 + j(ω/ω_c))',
          'At ω = ω_c, the ratio ωRC = 1',
        ],
        formulaHint: '|H(jω_c)| = 1 / √(1² + 1²) = 1/√2.',
        inputLabel: 'Magnitude |H(jω_c)|',
        inputPlaceholder: 'e.g. 0.5 or 0.85',
        unitHint: 'Enter a decimal (3+ digits) or exact expression using sqrt(...).',
        answerSpec: {
          kind: 'numeric',
          expected: Math.SQRT1_2,
          tolerance: 0.005,
          canonicalDisplay: '1/√2 ≈ 0.7071 (-3.01 dB, phase = -45°)',
          scale: 'plain',
          commonMistakes: [
            { value: 0.5, diagnosis: '0.5 is the POWER ratio |H|² (−3 dB = half power); the linear amplitude gain is |H| = 1/√2 ≈ 0.7071.' },
            { value: -3, tolerance: 0.1, diagnosis: '−3 is the gain in dB; this prompt asks for the linear magnitude gain |H(jω_c)| = 1/√2.' },
          ],
        },
        derivationSteps: [
          'Substitute ω = ω_c = 1/(RC) into H(jω) = 1 / (1 + jωRC): H(jω_c) = 1 / (1 + j).',
          'Compute magnitude: |H(jω_c)| = 1 / |1 + j| = 1 / √2 ≈ 0.7071.',
          'Power ratio is |H|² = 1/2 (-3 dB), and phase lag is -atan(1) = -45°.',
        ],
        takeaway:
          'When a square wave’s fundamental ω₀ ≫ 1/(RC), the RC filter acts as an integrator and turns the square wave into a triangle wave!',
      },
      {
        id: 'sns-m9-p4',
        moduleId: 'sns-m9',
        stepNumber: 4,
        title: 'Bode Attenuation in dB One Decade Above Cutoff',
        category: 'guided',
        prompt:
          'An analog single-pole RC low-pass filter has magnitude response |H(jω)| = 1 / √(1 + (ω/ω_c)²). Compute the Bode magnitude gain 20·log₁₀|H(jω)| in decibels (dB) one decade above cutoff at ω = 10·ω_c.',
        givenBullets: [
          'At ω = 10·ω_c, |H(j·10ω_c)| = 1 / √(1 + 10²) = 1 / √101',
          'You can type db(1/sqrt(101)) directly in the answer box or Scratchpad',
        ],
        formulaHint: '20 · log₁₀(1 / √101) = -10 · log₁₀(101) ≈ -20.04 dB.',
        inputLabel: 'Bode magnitude gain (dB)',
        inputPlaceholder: 'e.g. -14.0 or db(0.2)',
        unitHint: 'Enter a negative number in dB (to 2 decimal places).',
        answerSpec: {
          kind: 'numeric',
          expected: -10 * Math.log10(101),
          tolerance: 0.15,
          canonicalDisplay: '20·log₁₀(1/√101) ≈ −20.04 dB (asymptote: −20 dB/decade)',
          scale: 'plain',
          commonMistakes: [
            { value: 20, tolerance: 0.2, diagnosis: 'Attenuation below unity is NEGATIVE in dB (−20.04 dB, not +20 dB).' },
            { value: -10, tolerance: 0.2, diagnosis: 'Use 20·log₁₀|H| for amplitude/voltage gain, not 10·log₁₀|H|!' },
          ],
        },
        derivationSteps: [
          'Evaluate linear magnitude at ω = 10ω_c: |H(j·10ω_c)| = 1 / √(1 + 100) = 1 / √101 ≈ 0.09950.',
          'Convert to decibels: 20·log₁₀(1/√101) = -10·log₁₀(101) ≈ -20.043 dB.',
          'Notice how closely this matches the straight-line Bode asymptote of −20 dB/decade per single pole!',
        ],
        takeaway: 'Every real LHP pole contributes −20 dB/decade high-frequency roll-off and −90° asymptotic phase lag.',
      },
      {
        id: 'sns-m9-p5',
        moduleId: 'sns-m9',
        stepNumber: 5,
        title: 'Parseval Average Power from Fourier Series Coefficients',
        category: 'guided',
        prompt:
          'A real periodic signal x(t) has nonzero complex Fourier Series coefficients a₀ = 2, a₊₁ = a₋₁ = 1.5, and a₊₂ = −a₋₂ = 0.5j. Using Parseval’s power theorem P_avg = ∑_(k=-∞)^∞ |a_k|², compute the total average power of x(t).',
        givenBullets: [
          'DC term: |a₀|² = 2² = 4',
          'Both +k and −k harmonics contribute: |a₊₁|² + |a₋₁|² and |a₊₂|² + |a₋₂|²',
        ],
        formulaHint: 'P_avg = |2|² + 2·|1.5|² + 2·|0.5j|².',
        inputLabel: 'Total average power P_avg',
        inputPlaceholder: 'Enter your answer',
        unitHint: 'Enter a numeric value.',
        answerSpec: {
          kind: 'numeric',
          expected: 9,
          tolerance: 0.01,
          canonicalDisplay: 'P_avg = 4 + 2(2.25) + 2(0.25) = 9',
          scale: 'plain',
          commonMistakes: [
            { value: 6.5, diagnosis: 'You only summed k ≥ 0! Remember Parseval sums over BOTH +k and −k harmonics (k = ±1 and k = ±2).' },
            { value: 5, diagnosis: 'Square each coefficient magnitude |a_k|² before summing (and include both ±k terms).' },
          ],
        },
        derivationSteps: [
          'Compute DC power: |a₀|² = 2² = 4.',
          'Compute 1st harmonic pair: |a₊₁|² + |a₋₁|² = 1.5² + 1.5² = 4.5.',
          'Compute 2nd harmonic pair: |a₊₂|² + |a₋₂|² = 0.5² + 0.5² = 0.5.',
          'Sum all spectral powers: P_avg = 4 + 4.5 + 0.5 = 9.',
        ],
        takeaway: 'Parseval’s theorem lets you compute exact time-domain average power directly from ∑|a_k|² without ever integrating x²(t).',
      },
    ],
    traps: [
      {
        id: 'sns-m9-t1',
        moduleId: 'sns-m9',
        title: 'Does Adding 10,000 Harmonics Eliminate Gibbs Overshoot?',
        statement:
          'If you sum N = 10,000 Fourier harmonics of a discontinuous square wave, what happens to the peak overshoot right next to each jump?',
        choices: [
          { id: 'a', label: 'The overshoot shrinks to 0% as N → ∞' },
          { id: 'b', label: 'The overshoot stays stuck at ~9% of the jump height — it only becomes narrower in time' },
          { id: 'c', label: 'The overshoot grows unbounded as log(N)' },
        ],
        correctChoiceId: 'b',
        explanation:
          'The Gibbs phenomenon is a fundamental property of jump discontinuities: the ringing spike compresses closer to the discontinuity as N grows, but its peak height approaches ~8.95% (~9%) of the step size and never vanishes.',
        examRule: 'Gibbs overshoot (~9%) persists for ANY finite N at a jump discontinuity; continuous waves (like triangles) have zero Gibbs overshoot.',
      },
      {
        id: 'sns-m9-t2',
        moduleId: 'sns-m9',
        title: 'Can an LTI Filter Generate New Harmonics?',
        statement:
          'You feed a pure 100 Hz cosine into an LTI RC low-pass filter. Which frequencies can appear in the steady-state output?',
        choices: [
          { id: 'a', label: '100 Hz plus odd harmonics (300 Hz, 500 Hz) due to capacitor charging' },
          { id: 'b', label: 'ONLY 100 Hz — scaled by |H(j·200π)| and phase-shifted by ∠H(j·200π)' },
          { id: 'c', label: 'DC plus 200 Hz' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Complex exponentials e^(jωt) are eigenfunctions of every LTI system. Only nonlinear systems (clippers, squarers, diodes) can create new harmonic frequencies.',
        examRule: 'LTI Invariance: input frequency ω₀ ⇒ steady-state output contains ONLY frequency ω₀.',
      },
    ],
  },
];
