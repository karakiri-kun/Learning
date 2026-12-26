import type { MathModuleSpec } from '../../../types/course.ts';
import { SNS_M3_DIRECT_FORM_2_DIAGRAM } from '../flagshipDiagramProblems.ts';

export const SIGNALS_MODULES_1_TO_3: readonly MathModuleSpec[] = [
  {
    id: 'sns-m1',
    number: 1,
    weekLabel: 'Lecture 01',
    title: 'Classification & Operations on Signals',
    shortTitle: 'Signals & Operations',
    summary:
      'Continuous-time vs. discrete-time signals, even-odd decomposition, periodicity criteria, time-scaling & shifting precedence rule, and elementary signals (exponential, sinusoid, step, impulse, ramp).',
    textbookRef: 'Haykin & Van Veen Ch. 1 · Slides 01',
    bilingualTerms: [
      { en: 'Even / Odd Signal', id: 'Sinyal Genap / Ganjil' },
      { en: 'Periodic Signal', id: 'Sinyal Periodik' },
      { en: 'Time Scaling / Shifting', id: 'Penskalaan / Pergeseran Waktu' },
      { en: 'Unit Step / Impulse', id: 'Fungsi Undak / Impuls Satuan' },
    ],
    visualizerKind: 'sns-signal-ops',
    formulas: [
      {
        id: 'sns-m1-f1',
        label: 'Even & Odd Decomposition',
        expression: 'x_e(t) = (1/2)[x(t) + x(-t)],   x_o(t) = (1/2)[x(t) - x(-t)]',
        note: 'Every signal splits uniquely as x(t) = x_e(t) + x_o(t).',
      },
      {
        id: 'sns-m1-f2',
        label: 'CT & DT Periodicity',
        expression: 'x(t) = x(t + T),   x[n] = x[n + N],   Ω/(2π) = m/N ∈ ℚ',
        condition: 'T > 0, N ∈ ℤ⁺',
        note: 'A DT sinusoid cos(Ωn) is periodic ONLY if Ω/(2π) is rational.',
      },
      {
        id: 'sns-m1-f3',
        label: 'Precedence Rule for x(at - b)',
        expression: 'v(t) = x(t - b)  ⇒  y(t) = v(at) = x(at - b)',
        note: 'Shift by b FIRST, then time-scale by a (compress if a > 1, expand if 0 < a < 1).',
      },
      {
        id: 'sns-m1-f4',
        label: 'Euler & Complex Exponentials',
        expression: 'e^(jθ) = cos(θ) + j sin(θ),   x[n] = e^(jΩn)',
        note: 'For x[n] = e^(j(π/4)n), the fundamental period is N₀ = 8 samples.',
      },
      {
        id: 'sns-m1-f5',
        label: 'Unit Impulse & Step',
        expression: 'δ(t) = du(t)/dt,   ∫ δ(t) dt = 1,   δ[n] = u[n] - u[n - 1]',
      },
    ],
    problems: [
      {
        id: 'sns-m1-p1',
        moduleId: 'sns-m1',
        stepNumber: 1,
        title: 'Even Component of an Exponentially Modulated Cosine',
        category: 'guided',
        prompt:
          'Consider the Lecture 01 signal x(t) = e^(-2t)·cos(t). Using the even-odd decomposition x_e(t) = ½[x(t) + x(-t)], evaluate the even component x_e(t) at t = 1 (in radians).',
        givenBullets: [
          'x(t) = e^(-2t)·cos(t), and cos(-t) = cos(t) is even',
          'Recall cosh(u) = (e^u + e^(-u))/2',
        ],
        formulaHint: 'Factor out cos(t): x_e(t) = ½(e^(-2t) + e^(2t))·cos(t) = cosh(2t)·cos(t).',
        inputLabel: 'Value of x_e(1)',
        inputPlaceholder: 'e.g. 1.45 or cosh(1)',
        unitHint: 'Enter a decimal (to 3 digits) or symbolic math expression (e.g. cosh, cos).',
        answerSpec: {
          kind: 'numeric',
          expected: Math.cosh(2) * Math.cos(1),
          tolerance: 0.01,
          canonicalDisplay: 'cosh(2)·cos(1) ≈ 2.0327',
          scale: 'plain',
        },
        derivationSteps: [
          'Compute x(-t) = e^(2t)·cos(-t) = e^(2t)·cos(t) because cos(t) is even.',
          'Apply x_e(t) = ½[x(t) + x(-t)] = ½(e^(-2t) + e^(2t))·cos(t) = cosh(2t)·cos(t).',
          'Evaluate at t = 1: cosh(2) ≈ 3.7622 and cos(1 rad) ≈ 0.5403.',
          'Multiply: x_e(1) ≈ 3.7622 × 0.5403 ≈ 2.0327 (odd part is -sinh(2t)·cos(t)).',
        ],
        checkpoints: [
          {
            id: 'sns-m1-p1-s1',
            label: 'Even exponential envelope cosh(2) = ½(e² + e⁻²)',
            placeholder: 'e.g. cosh(2)',
            expected: Math.cosh(2),
            tolerance: 0.01,
            hint: 'Compute (exp(2) + exp(-2)) / 2 = cosh(2) ≈ 3.7622.',
          },
          {
            id: 'sns-m1-p1-s2',
            label: 'Cosine factor cos(1 rad)',
            placeholder: 'e.g. cos(1)',
            expected: Math.cos(1),
            tolerance: 0.005,
            hint: 'Evaluate cos(1) in radians (not degrees): cos(1) ≈ 0.5403.',
          },
        ],
        takeaway:
          'Even-odd decomposition splits decaying exponentials into cosh (even) and -sinh (odd) envelopes.',
      },
      {
        id: 'sns-m1-p2',
        moduleId: 'sns-m1',
        stepNumber: 2,
        title: 'Discrete-Time Shift & Decimation Precedence',
        category: 'guided',
        prompt:
          'A discrete-time signal x[n] equals +1 at n ∈ {1, 2}, equals -1 at n ∈ {-1, -2}, and is 0 everywhere else. Define y[n] = x[2n + 3]. At which integer index n does y[n] equal +1?',
        givenBullets: [
          'x[n] = +1 for n = 1, 2; x[n] = -1 for n = -1, -2; x[n] = 0 otherwise',
          'Apply precedence: shift left by 3 first (v[n] = x[n + 3]), then decimate by 2 (y[n] = v[2n])',
        ],
        formulaHint: 'Solve 2n + 3 ∈ {1, 2} for integer n — notice decimation drops odd-indexed shifts.',
        inputLabel: 'Integer index n where y[n] = +1',
        inputPlaceholder: 'e.g. -3 or 4',
        unitHint: 'Enter an integer.',
        answerSpec: {
          kind: 'numeric',
          expected: -1,
          tolerance: 0.001,
          canonicalDisplay: 'n = -1 (y[-1] = x[1] = +1)',
          scale: 'plain',
        },
        derivationSteps: [
          'Evaluate the argument k = 2n + 3 across integer n:',
          'For n = -2: k = -1 ⇒ y[-2] = x[-1] = -1.',
          'For n = -1: k = +1 ⇒ y[-1] = x[1] = +1.',
          'For n = 0: k = +3 ⇒ y[0] = x[3] = 0. Notice x[-2] and x[2] are lost by decimation!',
        ],
        takeaway:
          'In discrete time, time compression x[kn] decimates samples and permanently discards non-multiples of k.',
      },
      {
        id: 'sns-m1-p3',
        moduleId: 'sns-m1',
        stepNumber: 3,
        title: 'Fundamental Period of Unit-Circle Complex Exponential',
        category: 'case-study',
        caseStudyTitle: 'Complex Phasor Rotation (Slides 01)',
        prompt:
          'A discrete-time complex exponential rotates around the unit circle as x[n] = e^(j(π/4)n). Find its fundamental period N₀ (the smallest positive integer N such that x[n + N] = x[n]).',
        givenBullets: [
          'Digital angular frequency Ω = π/4 rad/sample',
          'Condition for periodicity: Ω·N = 2π·m for positive integers m, N',
        ],
        formulaHint: 'Compute Ω/(2π) = (π/4)/(2π) = 1/8 = m/N₀ in lowest terms.',
        inputLabel: 'Fundamental period N₀ (samples)',
        inputPlaceholder: 'e.g. 6 or 12',
        unitHint: 'Enter a positive integer.',
        answerSpec: {
          kind: 'numeric',
          expected: 8,
          tolerance: 0.001,
          canonicalDisplay: 'N₀ = 8 samples',
          scale: 'plain',
        },
        derivationSteps: [
          'Set e^(j(π/4)(n + N)) = e^(j(π/4)n), which requires (π/4)·N = 2π·m.',
          'Solve for N: N = 8m.',
          'Choosing the smallest positive integer m = 1 gives N₀ = 8 samples per full revolution.',
        ],
        takeaway:
          'Express Ω/(2π) as an irreducible fraction m/N₀ — the denominator N₀ is always the fundamental DT period.',
      },
    ],
    traps: [
      {
        id: 'sns-m1-t1',
        moduleId: 'sns-m1',
        title: 'Precedence Order in x(2t - 4)',
        statement:
          'To construct y(t) = x(2t - 4) from x(t) via two sequential operations, which sequence is ALWAYS correct?',
        choices: [
          { id: 'a', label: 'Scale time by 2 first to get x(2t), then shift right by 4' },
          { id: 'b', label: 'Shift right by 4 first to get v(t) = x(t - 4), then scale by 2 to get v(2t) = x(2t - 4)' },
          { id: 'c', label: 'Both orders produce the exact same shifted waveform' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Scaling x(2t) first and then shifting right by 4 produces x(2(t - 4)) = x(2t - 8), NOT x(2t - 4). Always shift by b first, then scale by a (or factor as x(2(t - 2)) if scaling first).',
        examRule: 'Precedence Rule: for x(at - b), shift by b first, then replace t → at.',
      },
      {
        id: 'sns-m1-t2',
        moduleId: 'sns-m1',
        title: 'Discrete-Time Periodicity of cos(2n)',
        statement:
          'Is the discrete-time signal x[n] = cos(2n) periodic (unlike its continuous-time cousin cos(2t))?',
        choices: [
          { id: 'a', label: 'Yes — periodic with N₀ = π samples' },
          { id: 'b', label: 'Yes — periodic with N₀ = 3 samples' },
          { id: 'c', label: 'No — nonperiodic because Ω/(2π) = 1/π is irrational' },
        ],
        correctChoiceId: 'c',
        explanation:
          'A DT period N must be an integer. Requiring 2N = 2πm gives N/m = π, which has no integer solution because π is irrational.',
        examRule: 'CT cos(ωt) is always periodic, but DT cos(Ωn) is periodic ONLY when Ω/(2π) is rational.',
      },
    ],
  },
  {
    id: 'sns-m2',
    number: 2,
    weekLabel: 'Lecture 02',
    title: 'Classification of Systems & Signal Symmetry',
    shortTitle: 'System Properties',
    summary:
      'The 8 system classification axes (Linearity, Time-Invariance, Causality, BIBO Stability, Memory, Invertibility, CT/DT, Analog/Digital) plus symmetry and periodicity proofs.',
    textbookRef: 'Haykin & Van Veen Ch. 1 · Slides 02',
    bilingualTerms: [
      { en: 'BIBO Stability', id: 'Kestabilan BIBO (Input Terbatas → Output Terbatas)' },
      { en: 'Causality', id: 'Kausalitas (Tidak Bergantung Input Masa Depan)' },
      { en: 'Time-Invariance', id: 'Invariansi Waktu' },
      { en: 'Memoryless System', id: 'Sistem Tanpa Memori (Statis)' },
    ],
    visualizerKind: 'sns-signal-ops',
    formulas: [
      {
        id: 'sns-m2-f1',
        label: 'BIBO Stability',
        expression: '|x(t)| ≤ M_x < ∞  ⇒  |y(t)| ≤ M_y < ∞',
        note: 'Every bounded input must yield a bounded output.',
      },
      {
        id: 'sns-m2-f2',
        label: 'Linearity (Superposition)',
        expression: 'H{a₁x₁ + a₂x₂} = a₁H{x₁} + a₂H{x₂}',
        note: 'Requires both additivity and homogeneity; zero-input must give zero-output.',
      },
      {
        id: 'sns-m2-f3',
        label: 'Time-Invariance',
        expression: 'S^(t₀) H{x(t)} = H{S^(t₀) x(t)}',
        note: 'Shifting the input by t₀ shifts the output by the exact same t₀.',
      },
      {
        id: 'sns-m2-f4',
        label: 'Causality & Memory',
        expression: 'y(t₀) depends only on x(t) for t ≤ t₀  (memoryless: t = t₀ only)',
        note: 'Resistor v = Ri is memoryless; inductor v = L di/dt and capacitor ∫i dτ have memory.',
      },
      {
        id: 'sns-m2-f5',
        label: 'Invertibility',
        expression: 'H^(inv){ H{x} } = x',
        note: 'Distinct inputs must produce distinct outputs (one-to-one mapping).',
      },
    ],
    problems: [
      {
        id: 'sns-m2-p1',
        moduleId: 'sns-m2',
        stepNumber: 1,
        title: 'BIBO Stability Bound for a 3-Point Moving Average',
        category: 'guided',
        prompt:
          'Consider the causal 3-point moving average filter from Lecture 02: y[n] = (1/3)(x[n] + x[n-1] + x[n-2]). If the input is bounded by |x[n]| ≤ 6 for all n, what is the tightest guaranteed upper bound M_y on |y[n]|?',
        givenBullets: [
          'System: y[n] = (1/3)(x[n] + x[n-1] + x[n-2])',
          'Bounded input constraint: |x[n]| ≤ 6 for all n',
        ],
        formulaHint: 'Apply the triangle inequality: |y[n]| ≤ (1/3)(|x[n]| + |x[n-1]| + |x[n-2]|).',
        inputLabel: 'Tight upper bound M_y',
        inputPlaceholder: 'e.g. 4.5 or 10',
        unitHint: 'Enter a positive number.',
        answerSpec: {
          kind: 'numeric',
          expected: 6,
          tolerance: 0.001,
          canonicalDisplay: 'M_y = 6 (achieved when x[n] = 6 constant)',
          scale: 'plain',
        },
        derivationSteps: [
          'Apply the triangle inequality to the moving average:',
          '|y[n]| = (1/3)|x[n] + x[n-1] + x[n-2]| ≤ (1/3)(|x[n]| + |x[n-1]| + |x[n-2]|).',
          'Substitute |x[k]| ≤ 6: |y[n]| ≤ (1/3)(6 + 6 + 6) = 6 < ∞.',
          'Equality holds for constant input x[n] = 6, so M_y = 6 is tight and the system is BIBO stable.',
        ],
        takeaway:
          'Any FIR moving average with finite tap sum ∑|h[k]| < ∞ is unconditionally BIBO stable.',
      },
      {
        id: 'sns-m2-p2',
        moduleId: 'sns-m2',
        stepNumber: 2,
        title: 'Fundamental Period of Squared Cosine cos²(2πt)',
        category: 'guided',
        prompt:
          'Determine the fundamental period T₀ (in seconds) of the continuous-time squared sinusoid x(t) = cos²(2πt).',
        givenBullets: [
          'Use the double-angle identity: cos²(θ) = ½(1 + cos(2θ))',
          'Adding a DC constant ½ does not change the fundamental period',
        ],
        formulaHint: 'Rewrite cos²(2πt) = ½ + ½cos(4πt), then compute T₀ = 2π / ω₀.',
        inputLabel: 'Fundamental period T₀ (seconds)',
        inputPlaceholder: 'e.g. 1/4 or 2',
        unitHint: 'Enter a fraction (a/b) or decimal.',
        answerSpec: {
          kind: 'numeric',
          expected: 0.5,
          tolerance: 0.001,
          canonicalDisplay: 'T₀ = 0.5 s (= 1/2 s)',
          scale: 'plain',
        },
        derivationSteps: [
          'Apply the trig identity cos²(2πt) = ½(1 + cos(4πt)).',
          'The oscillating harmonic has angular frequency ω₀ = 4π rad/s.',
          'Compute T₀ = 2π / (4π) = 0.5 s (half the period of cos(2πt) because squaring folds negative lobes positive).',
        ],
        checkpoints: [
          {
            id: 'sns-m2-p2-s1',
            label: 'Double-angle angular frequency ω₀ in ½(1 + cos(ω₀t))',
            placeholder: 'e.g. 4*pi',
            expected: 4 * Math.PI,
            tolerance: 0.05,
            unit: 'rad/s',
            hint: 'Using cos²(2πt) = ½(1 + cos(4πt)), the oscillating frequency is ω₀ = 4π rad/s.',
          },
          {
            id: 'sns-m2-p2-s2',
            label: 'Fundamental period T₀ = 2π / ω₀',
            placeholder: 'e.g. 1/2',
            expected: 0.5,
            tolerance: 0.001,
            unit: 's',
            hint: 'Divide 2π by 4π to get T₀ = 0.5 s.',
          },
        ],
        takeaway:
          'Squaring a sinusoid doubles its frequency and halves its fundamental period.',
      },
      {
        id: 'sns-m2-p3',
        moduleId: 'sns-m2',
        stepNumber: 3,
        title: 'Polynomial Even-Odd Split Evaluation',
        category: 'case-study',
        caseStudyTitle: 'Signal Symmetry Decomposition',
        prompt:
          'Let x(t) = 1 + t + 3t² + 5t³ + 9t⁴. Extract the odd component x_o(t) and evaluate x_o(2).',
        givenBullets: [
          'Even powers (1, t², t⁴) belong to x_e(t)',
          'Odd powers (t, t³) belong to x_o(t)',
        ],
        formulaHint: 'x_o(t) = t + 5t³; plug in t = 2.',
        inputLabel: 'Value of x_o(2)',
        inputPlaceholder: 'e.g. 15 or 28',
        unitHint: 'Enter a numeric value.',
        answerSpec: {
          kind: 'numeric',
          expected: 42,
          tolerance: 0.001,
          canonicalDisplay: 'x_o(2) = 2 + 5(2³) = 42',
          scale: 'plain',
        },
        derivationSteps: [
          'Compute x(-t) = 1 - t + 3t² - 5t³ + 9t⁴.',
          'Take x_o(t) = ½[x(t) - x(-t)] = t + 5t³ (even part is 1 + 3t² + 9t⁴).',
          'Evaluate at t = 2: x_o(2) = 2 + 5(8) = 42.',
        ],
        takeaway:
          'For polynomials, x_e(t) collects all even powers and x_o(t) collects all odd powers immediately.',
      },
    ],
    traps: [
      {
        id: 'sns-m2-t1',
        moduleId: 'sns-m2',
        title: 'Linearity of Bilinear Product y(t) = x(t)·x(t - 1)',
        statement:
          'Is the system y(t) = x(t)·x(t - 1) from Lecture 02 linear?',
        choices: [
          { id: 'a', label: 'Yes — it multiplies the input only by a delayed copy of itself' },
          { id: 'b', label: 'No — scaling x by a scales y by a², and sums produce cross-terms' },
          { id: 'c', label: 'Yes, provided x(t) is bounded' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Scaling x(t) → a·x(t) gives H{ax} = a²x(t)x(t-1) ≠ a·H{x}. Likewise, H{x₁+x₂} creates cross-terms x₁(t)x₂(t-1) + x₂(t)x₁(t-1), violating superposition.',
        examRule: 'Any product of the input with itself (or a shifted copy) is strictly NONLINEAR.',
      },
      {
        id: 'sns-m2-t2',
        moduleId: 'sns-m2',
        title: 'Period of sin³(2t) & Noncausal Averaging',
        statement:
          'Consider two classic Lecture 02 checks: (1) y[n] = (1/3)(x[n+1] + x[n] + x[n-1]) and (2) x(t) = sin³(2t). Which classification is completely accurate?',
        choices: [
          { id: 'a', label: 'y[n] is causal, and sin³(2t) has fundamental period T₀ = 1/π s' },
          { id: 'b', label: 'y[n] is noncausal (needs future x[n+1]), and sin³(2t) is periodic with T₀ = π s' },
          { id: 'c', label: 'y[n] is memoryless, and sin³(2t) is nonperiodic' },
        ],
        correctChoiceId: 'b',
        explanation:
          'y[n] peeks at future sample x[n+1], making it noncausal (offline smoothing only). For sin³(2t) = ¾sin(2t) - ¼sin(6t), the fundamental frequency is ω₀ = 2 rad/s, so T₀ = 2π/2 = π s (watch out for the 1/π typo on the slide answer key!).',
        examRule: 'Always check ω₀ = 2π/T₀ ⇒ T₀ = 2π/ω₀, and watch for future index n + k (k > 0) breaking causality.',
      },
    ],
  },
  {
    id: 'sns-m3',
    number: 3,
    weekLabel: 'Lecture 03',
    title: 'Discrete-Time Systems & Operator Algebra',
    shortTitle: 'DT Operator Algebra',
    summary:
      'Four representations of DT systems (verbal, difference equation, block diagram, right-shift operator ℛ), polynomial cascade/parallel algebra, explicit acyclic vs. implicit cyclic feedback, accumulator 1/(1-ℛ), and geometric convergence.',
    textbookRef: 'MIT 6.003 / Slides 03',
    bilingualTerms: [
      { en: 'Right-Shift Operator (ℛ)', id: 'Operator Geser Kanan / Unit Delay' },
      { en: 'Difference Equation', id: 'Persamaan Beda' },
      { en: 'Acyclic / Feedforward', id: 'Asiklik / Umpan Maju (FIR)' },
      { en: 'Cyclic / Feedback', id: 'Siklik / Umpan Balik (IIR)' },
    ],
    visualizerKind: 'sns-pole-zero',
    formulas: [
      {
        id: 'sns-m3-f1',
        label: 'Right-Shift (Unit Delay) Operator',
        expression: 'Y = ℛ X  ⇔  y[n] = x[n - 1]  ⇔  y[n + 1] = x[n]',
        note: 'ℛ delays an entire signal by 1 sample to the right.',
      },
      {
        id: 'sns-m3-f2',
        label: 'Difference Machine & Cascade',
        expression: 'Y = (1 - ℛ) X,   Y₂ = (1 - ℛ)² X = (1 - 2ℛ + ℛ²) X',
        note: 'LTI operator polynomials obey commutative, associative, and distributive laws.',
      },
      {
        id: 'sns-m3-f3',
        label: 'Accumulator (Synthetic Division)',
        expression: 'Y = [1 / (1 - ℛ)] X = (1 + ℛ + ℛ² + ⋯) X',
        note: 'Unit-sample response is the persistent unit step y[n] = u[n].',
      },
      {
        id: 'sns-m3-f4',
        label: 'First-Order Feedback Mode',
        expression: 'Y = X + p₀ ℛ Y  ⇒  Y/X = 1 / (1 - p₀ ℛ)  ⇒  h[n] = p₀^n u[n]',
        note: 'Transient input produces an infinite geometric tail.',
      },
      {
        id: 'sns-m3-f5',
        label: 'Geometric Stability Criterion',
        expression: '|p₀| < 1  (converges),   |p₀| = 1  (persists),   |p₀| > 1  (diverges)',
      },
    ],
    problems: [
      {
        id: 'sns-m3-p1',
        moduleId: 'sns-m3',
        stepNumber: 1,
        title: 'Cascaded Difference Machines Impulse Response',
        category: 'guided',
        prompt:
          'Two identical difference machines Y₁ = (1 - ℛ)X are connected in cascade so Y₂ = (1 - ℛ)²X. For the unit-sample input x[n] = δ[n], compute the output sample y₂[1].',
        givenBullets: [
          'Expand (1 - ℛ)² = 1 - 2ℛ + ℛ²',
          'x[n] = δ[n] (1 at n = 0, 0 elsewhere)',
        ],
        formulaHint: 'y₂[n] = x[n] - 2x[n - 1] + x[n - 2]; evaluate at n = 1.',
        inputLabel: 'Output value y₂[1]',
        inputPlaceholder: 'e.g. -4 or 3',
        unitHint: 'Enter an integer.',
        answerSpec: {
          kind: 'numeric',
          expected: -2,
          tolerance: 0.001,
          canonicalDisplay: 'y₂[1] = -2 (full sequence: 1, -2, 1, 0, …)',
          scale: 'plain',
        },
        derivationSteps: [
          'Multiply operators: (1 - ℛ)(1 - ℛ) = 1 - 2ℛ + ℛ².',
          'Translate back to a difference equation: y₂[n] = x[n] - 2x[n - 1] + x[n - 2].',
          'For x[n] = δ[n]: y₂[0] = 1, y₂[1] = -2, y₂[2] = 1, and y₂[n] = 0 for all n ≥ 3.',
        ],
        takeaway:
          'Cascading LTI DT systems simply multiplies their operator polynomials in ℛ.',
      },
      {
        id: 'sns-m3-p2',
        moduleId: 'sns-m3',
        stepNumber: 2,
        title: 'Equivalent Block Diagram Operator Expansion',
        category: 'guided',
        prompt:
          'In Lecture 03 Check Yourself (Equivalent Systems), a cascade of two blocks satisfies Y = (1 + 2ℛ)² X = (1 + aℛ + bℛ²) X. What is the coefficient b multiplying x[n - 2]?',
        givenBullets: [
          'Each stage computes w[n] = x[n] + 2x[n - 1]',
          'Expand the squared operator polynomial using distributive and commutative laws',
        ],
        formulaHint: '(1 + 2ℛ)(1 + 2ℛ) = 1 + 2ℛ + 2ℛ + 4ℛ².',
        inputLabel: 'Coefficient b of ℛ²',
        inputPlaceholder: 'e.g. 2 or 8',
        unitHint: 'Enter an integer.',
        answerSpec: {
          kind: 'numeric',
          expected: 4,
          tolerance: 0.001,
          canonicalDisplay: 'b = 4 (Y = (1 + 4ℛ + 4ℛ²)X)',
          scale: 'plain',
        },
        derivationSteps: [
          'Apply polynomial multiplication: (1 + 2ℛ)² = 1 + 4ℛ + 4ℛ².',
          'Match coefficients against 1 + aℛ + bℛ²: a = 4 and b = 4.',
          'All three block diagrams in Lecture 03 reduce to this identical operator functional.',
        ],
        takeaway:
          'Different block diagrams can represent the exact same LTI system whenever their operator functionals match.',
      },
      {
        id: 'sns-m3-p3',
        moduleId: 'sns-m3',
        stepNumber: 3,
        title: 'Two-Delay Feedback Loop Gain & Convergence',
        category: 'case-study',
        caseStudyTitle: 'Divergence Trap Check (Slides 03 p.45–48)',
        prompt:
          'In Lecture 03’s third feedback diagram, a forward branch has delay + gain 1.2 and feeds back through a second delay with gain 0.5, giving y[n] = 1.2x[n - 1] + 0.6y[n - 2] (initially at rest). For x[n] = δ[n], compute y[3].',
        givenBullets: [
          'Forward gain = 1.2, feedback return gain = 0.5 ⇒ loop gain = 1.2 × 0.5 = 0.6 < 1',
          'Start from rest: y[n] = 0 for n < 0, and x[n] = δ[n]',
        ],
        formulaHint: 'Step sequentially: y[0] = 0, y[1] = 1.2, y[2] = 0, y[3] = 0.6·y[1].',
        inputLabel: 'Output sample y[3]',
        inputPlaceholder: 'e.g. 0.45 or 1.5',
        unitHint: 'Enter a decimal or fraction.',
        answerSpec: {
          kind: 'numeric',
          expected: 0.72,
          tolerance: 0.002,
          canonicalDisplay: 'y[3] = 0.72 (= 1.2 × 0.6)',
          scale: 'plain',
        },
        derivationSteps: [
          'Compute y[0] = 1.2δ[-1] + 0.6y[-2] = 0.',
          'Compute y[1] = 1.2δ[0] + 0.6y[-1] = 1.2.',
          'Compute y[2] = 1.2δ[1] + 0.6y[0] = 0.',
          'Compute y[3] = 1.2δ[2] + 0.6y[1] = 0.6 × 1.2 = 0.72 (converges to 0 since loop gain 0.6 < 1!).',
        ],
        checkpoints: [
          {
            id: 'sns-m3-p3-s1',
            label: 'Total closed-loop gain (forward 1.2 × feedback 0.5)',
            placeholder: 'e.g. 1.2*0.5',
            expected: 0.6,
            tolerance: 0.005,
            hint: 'Multiply both branch gains around the loop: 1.2 × 0.5 = 0.6.',
          },
          {
            id: 'sns-m3-p3-s2',
            label: 'First nonzero impulse sample y[1]',
            placeholder: 'e.g. 1.2',
            expected: 1.2,
            tolerance: 0.005,
            hint: 'At n = 1: y[1] = 1.2·δ[0] + 0.6·y[-1] = 1.2(1) + 0 = 1.2.',
          },
          {
            id: 'sns-m3-p3-s3',
            label: 'Sample y[2]',
            placeholder: 'e.g. 0',
            expected: 0,
            tolerance: 0.005,
            hint: 'At n = 2: y[2] = 1.2·δ[1] + 0.6·y[0] = 0 + 0 = 0.',
          },
        ],
        takeaway:
          'Never judge divergence from a single branch gain like 1.2 alone — always compute the total closed-loop gain!',
      },
      SNS_M3_DIRECT_FORM_2_DIAGRAM,
    ],
    traps: [
      {
        id: 'sns-m3-t1',
        moduleId: 'sns-m3',
        title: 'Right-Shift Operator Equivalent Equations',
        statement:
          'For the right-shift operator Y = ℛ X, which difference equation is mathematically equivalent to y[n] = x[n - 1]?',
        choices: [
          { id: 'a', label: 'y[n + 1] = x[n]' },
          { id: 'b', label: 'y[n - 1] = x[n]' },
          { id: 'c', label: 'y[n] = x[n + 1]' },
        ],
        correctChoiceId: 'a',
        explanation:
          'Substituting n → n + 1 into y[n] = x[n - 1] yields y[n + 1] = x[n]. The other two represent a noncausal left-shift (advance) operator.',
        examRule: 'Y = ℛ X means "output at time n equals input one step earlier": y[n] = x[n - 1] ⇔ y[n + 1] = x[n].',
      },
      {
        id: 'sns-m3-t2',
        moduleId: 'sns-m3',
        title: 'Why Feedback Changes Acyclic Response Length',
        statement:
          'When you feed a single transient pulse δ[n] into the accumulator Y = X + ℛ Y, what happens to y[n] for n ≥ 100?',
        choices: [
          { id: 'a', label: 'y[n] returns to 0 after 1 sample because there is only one delay' },
          { id: 'b', label: 'y[n] stays equal to 1 forever (y[n] = u[n]) because the cyclic path recycles state' },
          { id: 'c', label: 'y[n] diverges linearly as y[n] = n' },
        ],
        correctChoiceId: 'b',
        explanation:
          '1/(1 - ℛ) = 1 + ℛ + ℛ² + ⋯ yields y[n] = 1 for every n ≥ 0. Cyclic feedback allows a single delay element to sustain an infinitely long (IIR) response.',
        examRule: 'Acyclic (feedforward) graphs always have finite impulse response; cyclic (feedback) graphs can sustain infinite responses.',
      },
      {
        id: 'sns-m3-t3',
        moduleId: 'sns-m3',
        title: 'Direct Form I vs. Direct Form II (Canonical) Delay Count',
        statement:
          'A 2nd-order causal IIR filter H(z) = (b₀ + b₁z⁻¹ + b₂z⁻²) / (1 + a₁z⁻¹ + a₂z⁻²) is implemented in Direct Form I vs. Direct Form II. How many unit-delay elements (z⁻¹) does each structure require?',
        choices: [
          { id: 'a', label: 'Direct Form I uses 4 delays (2 feedforward + 2 feedback); Direct Form II shares the state branch and uses only 2 delays' },
          { id: 'b', label: 'Both Direct Form I and Direct Form II always require 4 delays' },
          { id: 'c', label: 'Direct Form I uses 2 delays; Direct Form II uses 4 delays' },
        ],
        correctChoiceId: 'a',
        explanation:
          'Because LTI blocks commute, swapping the numerator (zeros) and denominator (poles) lets both branches share the exact same delay line w[n−1], w[n−2] — cutting delay memory in half to the canonical minimum max(M, N) = 2.',
        examRule: 'Direct Form II is canonical: it uses the minimum possible number of delays max(M, N).',
      },
    ],
  },
];
