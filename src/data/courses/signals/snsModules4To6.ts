import type { MathModuleSpec } from '../../../types/course.ts';
import { SNS_M6_ADC_FRONTEND_DESIGN } from '../flagshipDesignProblems.ts';
import { SNS_M4_POLE_ZERO_FILTER_DIAGRAM } from '../flagshipDiagramProblems.ts';

export const SIGNALS_MODULES_4_TO_6: readonly MathModuleSpec[] = [
  {
    id: 'sns-m4',
    number: 4,
    weekLabel: 'Lecture 04',
    title: 'Feedback, Poles & Fundamental Modes',
    shortTitle: 'Poles & Modes',
    summary:
      'Single-pole response taxonomy, second-order cascade vs. parallel partial fraction expansion, extracting poles via ℛ → 1/z, the Fibonacci golden-ratio pole, and complex conjugate oscillating modes.',
    textbookRef: 'MIT 6.003 / Slides 04',
    bilingualTerms: [
      { en: 'Pole / Zero', id: 'Kutub (Pole) / Nol (Zero)' },
      { en: 'Fundamental Mode', id: 'Mode Fundamental (p₀ⁿ)' },
      { en: 'Partial Fraction Expansion', id: 'Ekspansi Pecahan Parsial' },
      { en: 'Complex Conjugate Poles', id: 'Pole Konjugat Kompleks' },
    ],
    visualizerKind: 'sns-pole-zero',
    formulas: [
      {
        id: 'sns-m4-f1',
        label: 'Operator to System Function (ℛ → 1/z)',
        expression: 'H(z) = H(ℛ)|_(ℛ = 1/z),   poles = roots of denominator of H(z)',
        note: 'Substitute ℛ = 1/z and simplify before reading poles so zero-pole cancellations are caught.',
      },
      {
        id: 'sns-m4-f2',
        label: 'Second-Order Partial Fraction Expansion',
        expression: '1 / [(1 - p₀ℛ)(1 - p₁ℛ)] = A/(1 - p₀ℛ) + B/(1 - p₁ℛ)',
        note: 'Decomposes a cascaded 2nd-order system into parallel single-pole modes A·p₀ⁿ + B·p₁ⁿ.',
      },
      {
        id: 'sns-m4-f3',
        label: 'Single-Pole Behavior Taxonomy',
        expression: 'p₀ > 1 (grow),  0 < p₀ < 1 (decay),  -1 < p₀ < 0 (alt decay),  p₀ < -1 (alt grow)',
      },
      {
        id: 'sns-m4-f4',
        label: 'Fibonacci System & Golden Ratio Pole',
        expression: 'H(z) = z² / (z² - z - 1),   z₀ = φ = (1 + √5)/2 ≈ 1.618,   z₁ = -1/φ',
        note: 'Because |φ| > 1, Fibonacci growth dominates exponentially while (-1/φ)ⁿ decays.',
      },
      {
        id: 'sns-m4-f5',
        label: 'Complex Conjugate Poles & Oscillation',
        expression: 'z = r e^(±jΩ)  ⇒  h[n] ∝ r^n sin(Ωn + θ)',
        note: 'Radius r controls decay/growth (|r| < 1 stable); angle Ω controls oscillation frequency.',
      },
    ],
    problems: [
      {
        id: 'sns-m4-p1',
        moduleId: 'sns-m4',
        stepNumber: 1,
        title: 'Parallel Decomposition Residue (Second-Order Feedback)',
        category: 'guided',
        prompt:
          'The Lecture 04 second-order system Y = X + 1.6ℛY - 0.63ℛ²Y factors as H(ℛ) = 1 / [(1 - 0.9ℛ)(1 - 0.7ℛ)] = A/(1 - 0.9ℛ) + B/(1 - 0.7ℛ). Compute the residue A multiplying the dominant mode 0.9ⁿ.',
        givenBullets: [
          '1 = A(1 - 0.7ℛ) + B(1 - 0.9ℛ)',
          'Evaluate at ℛ = 1/0.9 to eliminate B cleanly',
        ],
        formulaHint: 'Set ℛ = 1/0.9: A = 1 / (1 - 0.7/0.9) = 0.9 / (0.9 - 0.7).',
        inputLabel: 'Residue A',
        inputPlaceholder: 'e.g. 2.5 or 6.0',
        unitHint: 'Enter a decimal or fraction.',
        answerSpec: {
          kind: 'numeric',
          expected: 4.5,
          tolerance: 0.01,
          canonicalDisplay: 'A = 4.5 (and B = -3.5 ⇒ h[n] = [4.5(0.9)ⁿ - 3.5(0.7)ⁿ]u[n])',
          scale: 'plain',
        },
        derivationSteps: [
          'Clear denominators: 1 = A(1 - 0.7ℛ) + B(1 - 0.9ℛ).',
          'Substitute ℛ = 1/0.9 so (1 - 0.9ℛ) = 0: 1 = A(1 - 7/9) = A(2/9).',
          'Solve: A = 9/2 = 4.5 (similarly B = -7/2 = -3.5).',
          'Check n = 0: h[0] = 4.5 - 3.5 = 1, matching the unit-sample impulse response.',
        ],
        checkpoints: [
          {
            id: 'sns-m4-p1-s1',
            label: 'Remaining factor (1 − 0.7ℛ) evaluated at ℛ = 1/0.9',
            placeholder: 'e.g. 1 - 7/9',
            expected: 2 / 9,
            tolerance: 0.005,
            hint: 'Plug ℛ = 1/0.9 into 1 − 0.7ℛ = 1 − 7/9 = 2/9 ≈ 0.2222.',
          },
          {
            id: 'sns-m4-p1-s2',
            label: 'Residue A = 1 / (2/9)',
            placeholder: 'e.g. 9/2',
            expected: 4.5,
            tolerance: 0.01,
            hint: 'Invert 2/9 to get A = 9/2 = 4.5.',
          },
        ],
        takeaway:
          'Two decaying real poles with opposite-sign residues can rise initially before decaying to zero.',
      },
      {
        id: 'sns-m4-p2',
        moduleId: 'sns-m4',
        stepNumber: 2,
        title: 'Dominant Pole of the Fibonacci Feedback System',
        category: 'guided',
        prompt:
          'The Fibonacci system satisfies y[n] = x[n] + y[n - 1] + y[n - 2], giving H(z) = z² / (z² - z - 1). Compute its dominant positive pole z₀ = φ to 3 decimal places.',
        givenBullets: [
          'Characteristic equation: z² - z - 1 = 0',
          'Apply quadratic formula: z = (1 ± √5) / 2',
        ],
        formulaHint: 'z₀ = (1 + sqrt(5)) / 2.',
        inputLabel: 'Dominant pole z₀ = φ',
        inputPlaceholder: 'e.g. 1.25 or (1+sqrt(3))/2',
        unitHint: 'Enter a decimal (3+ digits) or expression using sqrt(...).',
        answerSpec: {
          kind: 'numeric',
          expected: (1 + Math.sqrt(5)) / 2,
          tolerance: 0.005,
          canonicalDisplay: 'φ = (1 + √5)/2 ≈ 1.6180',
          scale: 'plain',
        },
        derivationSteps: [
          'Write operator functional H(ℛ) = 1 / (1 - ℛ - ℛ²).',
          'Substitute ℛ = 1/z and multiply top/bottom by z²: H(z) = z² / (z² - z - 1).',
          'Find denominator roots: z₀ = (1 + √5)/2 ≈ 1.6180 and z₁ = (1 - √5)/2 ≈ -0.6180.',
          'Since |z₀| ≈ 1.618 > 1, the Fibonacci sequence grows asymptotically as φⁿ/√5.',
        ],
        takeaway:
          'As n grows, the pole with largest magnitude |z_max| dominates the asymptotic growth rate.',
      },
      {
        id: 'sns-m4-p3',
        moduleId: 'sns-m4',
        stepNumber: 3,
        title: 'Oscillation Period of Unit-Circle Complex Poles',
        category: 'case-study',
        caseStudyTitle: 'Complex Conjugate Modes (Slides 04 p.36–41)',
        prompt:
          'The system y[n] = x[n] + y[n - 1] - y[n - 2] has H(z) = z² / (z² - z + 1), whose complex conjugate poles are z = ½ ± j(√3/2) = e^(±jπ/3). What is the fundamental period N₀ (in samples) of its unit-sample response h[n]?',
        givenBullets: [
          'Pole radius r = √((1/2)² + (√3/2)²) = 1 (undamped oscillation)',
          'Pole angle Ω = π/3 rad/sample ⇒ h[n] = (2/√3)·sin((n+1)π/3)',
        ],
        formulaHint: 'For digital frequency Ω = π/3, period N₀ = 2π / Ω.',
        inputLabel: 'Oscillation period N₀ (samples)',
        inputPlaceholder: 'e.g. 4 or 8',
        unitHint: 'Enter an integer.',
        answerSpec: {
          kind: 'numeric',
          expected: 6,
          tolerance: 0.001,
          canonicalDisplay: 'N₀ = 6 samples (h[n] repeats: 1, 1, 0, -1, -1, 0, …)',
          scale: 'plain',
        },
        derivationSteps: [
          'Compute pole polar form: r = 1 and Ω = atan((√3/2)/(1/2)) = π/3 rad/sample.',
          'Because r = 1, the response neither decays nor blows up — it oscillates permanently.',
          'Period N₀ = 2π / (π/3) = 6 samples, matching h[0..5] = [1, 1, 0, -1, -1, 0].',
        ],
        takeaway:
          'Complex poles on the unit circle (r = 1) produce sustained sinusoidal oscillations of period 2π/Ω.',
      },
      SNS_M4_POLE_ZERO_FILTER_DIAGRAM,
    ],
    traps: [
      {
        id: 'sns-m4-t1',
        moduleId: 'sns-m4',
        title: 'Poles vs. Zeros Trap (Slides 04 p.23–26)',
        statement:
          'A system has H(z) = (z - 1/2) / [(z + 1/2)(z - 1/4)]. Which statement about its poles and stability is TRUE?',
        choices: [
          { id: 'a', label: 'It has 3 poles at +1/2, -1/2, and +1/4' },
          { id: 'b', label: 'It has 2 poles at -1/2 and +1/4 (both |p| < 1, so h[n] → 0); z = +1/2 is a zero' },
          { id: 'c', label: 'The negative pole at z = -1/2 causes the system to diverge' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Roots of the numerator (z = +1/2) are ZEROS, not poles. Only denominator roots (z = -1/2, +1/4) are poles; both satisfy |p| < 1, so the response converges to 0 (with alternating component from -1/2).',
        examRule: 'Poles come strictly from the denominator (after canceling common factors); numerator roots are zeros.',
      },
      {
        id: 'sns-m4-t2',
        moduleId: 'sns-m4',
        title: 'Three-Delay Loop Poles on the Unit Circle',
        statement:
          'For the 3-delay feedback loop H(ℛ) = ℛ³ / (1 - ℛ³) ⇒ H(z) = 1 / (z³ - 1), how many poles lie on the unit circle?',
        choices: [
          { id: 'a', label: '1 pole (only z = 1)' },
          { id: 'b', label: '3 poles (z = 1 and z = e^(±j2π/3)), producing a periodic impulse train every 3 samples' },
          { id: 'c', label: '0 poles — it is a feedforward system' },
        ],
        correctChoiceId: 'b',
        explanation:
          'z³ = 1 has 3 distinct roots of unity on |z| = 1: z = 1, e^(+j2π/3), and e^(-j2π/3). Their linear combination produces h[n] = 0, 0, 0, 1, 0, 0, 1, …',
        examRule: 'z^k - 1 = 0 always puts k equally spaced poles on the unit circle |z| = 1.',
      },
    ],
  },
  {
    id: 'sns-m5',
    number: 5,
    weekLabel: 'Lecture 05',
    title: 'Z-Transform & Region of Convergence (ROC)',
    shortTitle: 'Z-Transform & ROC',
    summary:
      'The 5-representation DT concept map, bilateral Z-transform, right-sided vs. left-sided vs. annular ROCs, Z-transform properties (delay, n·x[n], convolution), solving difference equations, and repeated poles.',
    textbookRef: 'MIT 6.003 / Ch. 5 Slides',
    bilingualTerms: [
      { en: 'Region of Convergence (ROC)', id: 'Daerah Konvergensi (ROC)' },
      { en: 'Right-Sided / Causal Signal', id: 'Sinyal Sisi Kanan / Kausal' },
      { en: 'Left-Sided / Anti-Causal', id: 'Sinyal Sisi Kiri / Anti-Kausal' },
      { en: 'System Function H(z)', id: 'Fungsi Sistem H(z)' },
    ],
    visualizerKind: 'sns-pole-zero',
    formulas: [
      {
        id: 'sns-m5-f1',
        label: 'Bilateral Z-Transform',
        expression: 'X(z) = ∑_(n=-∞)^∞ x[n] z^(-n)',
        note: 'Connects directly to operator H(ℛ) via ℛ → 1/z.',
      },
      {
        id: 'sns-m5-f2',
        label: 'Causal vs. Anti-Causal Exponential Pairs',
        expression: 'α^n u[n] ↔ z/(z - α)  (|z| > |α|),   -α^n u[-1 - n] ↔ z/(z - α)  (|z| < |α|)',
        note: 'Identical algebraic expression, opposite ROCs!',
      },
      {
        id: 'sns-m5-f3',
        label: 'Delay & Convolution Properties',
        expression: 'x[n - 1] ↔ z^(-1) X(z),   (x₁ * x₂)[n] ↔ X₁(z) X₂(z)',
        note: 'ROC of a sum or convolution contains at least R₁ ∩ R₂.',
      },
      {
        id: 'sns-m5-f4',
        label: 'Differentiation in z-Domain (Ramp / Repeated Pole)',
        expression: 'n x[n] ↔ -z · dX(z)/dz,   (n + 1) u[n] ↔ [z/(z - 1)]²  (|z| > 1)',
      },
      {
        id: 'sns-m5-f5',
        label: 'Unit Circle Stability & DTFT Link',
        expression: 'BIBO Stable ⇔ ROC includes |z| = 1  (causal: all |p_k| < 1)',
      },
    ],
    problems: [
      {
        id: 'sns-m5-p1',
        moduleId: 'sns-m5',
        stepNumber: 1,
        title: 'Two-Sided Signal from an Annular ROC',
        category: 'guided',
        prompt:
          'From Ch. 5 Slides: X(z) = -3z / (2z² - 5z + 2) = z/(z - ½) - z/(z - 2), with annular ROC ½ < |z| < 2 (which includes the unit circle). Invert X(z) to find x[n] and compute the sample x[-1].',
        givenBullets: [
          'Pole at z = 1/2 lies INSIDE the ROC (|z| > 1/2 ⇒ right-sided term)',
          'Pole at z = 2 lies OUTSIDE the ROC (|z| < 2 ⇒ left-sided term)',
        ],
        formulaHint: 'x[n] = (1/2)ⁿ u[n] + 2ⁿ u[-1 - n]; evaluate at n = -1.',
        inputLabel: 'Sample value x[-1]',
        inputPlaceholder: 'e.g. 0.25 or 2',
        unitHint: 'Enter a decimal or fraction.',
        answerSpec: {
          kind: 'numeric',
          expected: 0.5,
          tolerance: 0.001,
          canonicalDisplay: 'x[-1] = 2⁻¹ = 0.5',
          scale: 'plain',
          commonMistakes: [
            { value: -0.5, diagnosis: 'Watch the double minus! For |z| < 2, −z/(z − 2) inverts to +2ⁿ u[−1 − n], giving +0.5 at n = −1.' },
            { value: 2, diagnosis: 'You evaluated 2⁺¹ instead of 2⁻¹ at n = −1.' },
          ],
        },
        derivationSteps: [
          'Split by partial fractions: X(z) = z/(z - 1/2) + [-z/(z - 2)].',
          'For |z| > 1/2: z/(z - 1/2) ↔ (1/2)ⁿ u[n] (causal right-sided).',
          'For |z| < 2: -z/(z - 2) ↔ +2ⁿ u[-1 - n] (anti-causal left-sided, watch the double minus!).',
          'At n = -1: u[-1] = 0 and u[-1 - (-1)] = u[0] = 1, so x[-1] = 2⁻¹ = 0.5.',
        ],
        takeaway:
          'An annular ROC r₁ < |z| < r₂ ALWAYS corresponds to a two-sided signal (poles inside → right-sided, poles outside → left-sided).',
      },
      {
        id: 'sns-m5-p2',
        moduleId: 'sns-m5',
        stepNumber: 2,
        title: 'Solving a First-Order Difference Equation with Z-Transform',
        category: 'guided',
        prompt:
          'Use the Z-transform delay property to solve the causal difference equation y[n] - ½y[n - 1] = δ[n] (initially at rest). Compute y[3].',
        givenBullets: [
          'Take Z-transform of both sides: Y(z) - ½z⁻¹Y(z) = 1',
          'Causal ROC: |z| > 1/2',
        ],
        formulaHint: 'Y(z) = 1 / (1 - ½z⁻¹) ⇒ y[n] = (1/2)ⁿ u[n].',
        inputLabel: 'Output sample y[3]',
        inputPlaceholder: 'e.g. 1/4 or 0.5',
        unitHint: 'Enter a fraction (a/b) or decimal.',
        answerSpec: {
          kind: 'numeric',
          expected: 0.125,
          tolerance: 0.001,
          canonicalDisplay: 'y[3] = (1/2)³ = 1/8 = 0.125',
          scale: 'plain',
        },
        derivationSteps: [
          'Apply Z-transform linearity and delay: (1 - ½z⁻¹)Y(z) = 1.',
          'Solve algebraically: Y(z) = 1 / (1 - ½z⁻¹) = z / (z - 1/2).',
          'Invert for causal ROC |z| > 1/2: y[n] = (1/2)ⁿ u[n].',
          'Evaluate at n = 3: y[3] = (1/2)³ = 1/8 = 0.125.',
        ],
        checkpoints: [
          {
            id: 'sns-m5-p2-s1',
            label: 'Causal pole location p of Y(z) = z / (z − p)',
            placeholder: 'e.g. 1/2',
            expected: 0.5,
            tolerance: 0.005,
            hint: 'From (1 − ½z⁻¹)Y(z) = 1, Y(z) = z / (z − 1/2), so the pole is p = 0.5.',
          },
          {
            id: 'sns-m5-p2-s2',
            label: 'Output sample y[3] = p³',
            placeholder: 'e.g. (1/2)^3',
            expected: 0.125,
            tolerance: 0.001,
            hint: 'Evaluate y[3] = (1/2)³ = 1/8 = 0.125.',
          },
        ],
        takeaway:
          'The Z-transform turns recursive difference equations into simple algebraic ratios in z⁻¹.',
      },
      {
        id: 'sns-m5-p3',
        moduleId: 'sns-m5',
        stepNumber: 3,
        title: 'Repeated Pole Inversion via Differentiation Property',
        category: 'case-study',
        caseStudyTitle: 'Double Accumulator (Ch. 5 Slides p.40–45)',
        prompt:
          'Two accumulators in cascade give Y(z) = [z / (z - 1)]² with causal ROC |z| > 1. Using either series multiplication or the -z·d/dz property, find y[4].',
        givenBullets: [
          'Single accumulator: z/(z - 1) ↔ u[n] for |z| > 1',
          'Double pole at z = 1 produces a linear ramp (n + 1)u[n]',
        ],
        formulaHint: 'Y(z) = (1 + z⁻¹ + z⁻² + ⋯)² = ∑ (n + 1) z⁻ⁿ ⇒ y[n] = (n + 1)u[n].',
        inputLabel: 'Output sample y[4]',
        inputPlaceholder: 'e.g. 3 or 8',
        unitHint: 'Enter an integer.',
        answerSpec: {
          kind: 'numeric',
          expected: 5,
          tolerance: 0.001,
          canonicalDisplay: 'y[4] = 4 + 1 = 5',
          scale: 'plain',
        },
        derivationSteps: [
          'Start from X(z) = z/(z - 1) ↔ u[n].',
          'Differentiate: -z·d/dz[z/(z - 1)] = z/(z - 1)² ↔ n·u[n].',
          'Multiply by z (left-shift by 1): z²/(z - 1)² ↔ (n + 1)u[n + 1] = (n + 1)u[n] (since n + 1 = 0 at n = -1).',
          'Evaluate at n = 4: y[4] = 4 + 1 = 5.',
        ],
        takeaway:
          'A repeated pole of order 2 at z = α multiplies the geometric mode by a linear factor in n.',
      },
    ],
    traps: [
      {
        id: 'sns-m5-t1',
        moduleId: 'sns-m5',
        title: 'Why X(z) Alone Never Uniquely Determines x[n]',
        statement:
          'Suppose X(z) = z / (z - 7/8) is written WITHOUT specifying its Region of Convergence. What is the critical ambiguity?',
        choices: [
          { id: 'a', label: 'There is no ambiguity — it always equals (7/8)ⁿ u[n]' },
          { id: 'b', label: 'It could be right-sided (7/8)ⁿu[n] (|z| > 7/8) OR left-sided -(7/8)ⁿu[-1-n] (|z| < 7/8)' },
          { id: 'c', label: 'It only converges at z = 7/8' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Both (7/8)ⁿu[n] and -(7/8)ⁿu[-1-n] sum to the exact same rational expression z/(z - 7/8), on disjoint regions |z| > 7/8 and |z| < 7/8.',
        examRule: 'A bilateral Z-transform is INCOMPLETE without its ROC.',
      },
      {
        id: 'sns-m5-t2',
        moduleId: 'sns-m5',
        title: 'Can an ROC Ever Contain a Pole?',
        statement:
          'A system has poles at z = 0.5 and z = 2. Could its ROC be |z| > 0.5?',
        choices: [
          { id: 'a', label: 'Yes — as long as it starts outside the smallest pole' },
          { id: 'b', label: 'No — the ROC is a connected ring/disk that can NEVER contain any pole (z = 2 lies inside |z| > 0.5)' },
          { id: 'c', label: 'Only if the system is noncausal' },
        ],
        correctChoiceId: 'b',
        explanation:
          'At a pole, X(z) blows up to ∞, so the sum diverges. Valid ROCs for poles at 0.5 and 2 are strictly |z| < 0.5, 0.5 < |z| < 2, or |z| > 2.',
        examRule: 'ROCs are bounded by circles passing through poles and NEVER contain a pole.',
      },
    ],
  },
  {
    id: 'sns-m6',
    number: 6,
    weekLabel: 'Lecture 06',
    title: 'Analog-to-Digital Converter (ADC), Sampling & PCM',
    shortTitle: 'ADC, Nyquist & PCM',
    summary:
      'Three-stage ADC pipeline (sampling, uniform mid-riser quantization into 2ᴮ levels, B-bit PCM binary encoding), lowpass Nyquist & engineering margin, bandpass sampling theorem, LSB step size, and ±½ LSB error.',
    textbookRef: 'Slides 06 · ADC & PCM (§3.14–§3.18)',
    bilingualTerms: [
      { en: 'Sampling Period (T_s)', id: 'Periode Sampling (T_s)' },
      { en: 'Aliasing', id: 'Aliasing (Tumpang Tindih Spektrum)' },
      { en: 'Quantization Step (LSB, q)', id: 'Langkah Kuantisasi (q)' },
      { en: 'Pulse Code Modulation (PCM)', id: 'Modulasi Kode Pulsa (PCM)' },
    ],
    visualizerKind: 'sns-adc-sampling',
    formulas: [
      {
        id: 'sns-m6-f1',
        label: 'Impulse-Train Sampling',
        expression: 'x[n] = x(nT_s),   x_δ(t) = x(t) · ∑ δ(t - nT_s)',
        note: 'Converts continuous time to discrete time while amplitude remains continuous.',
      },
      {
        id: 'sns-m6-f2',
        label: 'Nyquist Rate (Lowpass & Engineering Margin)',
        expression: 'F_s ≥ 2 f_max  (T_s ≤ 1/(2 f_max)),   f_s,eng ≥ 2.2 f_max',
        note: 'Sampling below 2 f_max causes irreversible spectral aliasing.',
      },
      {
        id: 'sns-m6-f3',
        label: 'Bandpass Sampling Theorem',
        expression: '2 f_H / n ≤ F_s ≤ 2 f_L / (n - 1),   n = ⌊f_H / B⌋,   B = f_H - f_L',
        condition: '1 ≤ n ≤ ⌊f_H / B⌋',
      },
      {
        id: 'sns-m6-f4',
        label: 'Uniform Quantization Levels & LSB Step Size',
        expression: 'L = 2^B,   V_fs = V_max - V_min,   q = V_fs / (2^B - 1) ≈ V_fs / 2^B',
        note: 'In mid-riser PCM, levels sit at ±q/2, ±3q/2, …, ±(V_p - q/2).',
      },
      {
        id: 'sns-m6-f5',
        label: 'Maximum Quantization Error',
        expression: 'e_max = q / 2  (half of 1 LSB)',
        note: 'Adding 1 extra bit halves the quantization step and cuts peak error by 50%.',
      },
    ],
    problems: [
      {
        id: 'sns-m6-p1',
        moduleId: 'sns-m6',
        stepNumber: 1,
        title: 'Nyquist Engineering Margin Sampling Rate',
        category: 'guided',
        prompt:
          'A lowpass sensor signal has maximum bandwidth f_max = 4 kHz. Compute the minimum practical sampling frequency f_s (in kHz) using the Lecture 06 engineering Nyquist margin rule f_s ≥ 2.2 f_max.',
        givenBullets: [
          'Theoretical Nyquist rate: 2·f_max = 8 kHz',
          'Practical anti-aliasing filter transition margin: f_s ≥ 2.2·f_max',
        ],
        formulaHint: 'Multiply f_max = 4 kHz by 2.2.',
        inputLabel: 'Minimum practical f_s (kHz)',
        inputPlaceholder: 'e.g. 6.5 or 12.0',
        unitHint: 'Enter value in kHz.',
        answerSpec: {
          kind: 'numeric',
          expected: 8.8,
          tolerance: 0.02,
          canonicalDisplay: 'f_s = 8.8 kHz',
          scale: 'plain',
          commonMistakes: [
            { value: 8, diagnosis: '8 kHz is the bare theoretical Nyquist rate (2·f_max); apply the Lecture 06 engineering margin f_s ≥ 2.2·f_max = 8.8 kHz.' },
            { value: 4, diagnosis: '4 kHz is f_max itself — Nyquist requires strictly more than 2·f_max.' },
          ],
        },
        derivationSteps: [
          'Ideal brick-wall anti-aliasing filters do not exist physically.',
          'Apply the engineering Nyquist guideline from Slide 06 p.3: f_s ≥ 2.2·f_max.',
          'Compute 2.2 × 4 kHz = 8.8 kHz.',
        ],
        takeaway:
          'Real ADCs oversample above 2·f_max (typically ≥ 2.2·f_max) to leave room for realistic analog filter roll-off.',
      },
      {
        id: 'sns-m6-p2',
        moduleId: 'sns-m6',
        stepNumber: 2,
        title: '12-Bit Bipolar ADC Resolution (LSB Step Size)',
        category: 'guided',
        prompt:
          'From Slide 06 Example 1: a 12-bit ADC accepts a bipolar input voltage of ±10 V (full-scale range V_fs = 20 V). Compute the quantization step size q = V_fs / 2^B in millivolts (mV).',
        givenBullets: [
          'Bit depth B = 12 ⇒ L = 2¹² = 4096 levels',
          'Full-scale bipolar swing V_fs = (+10) - (-10) = 20 V = 20,000 mV',
        ],
        formulaHint: 'q = 20,000 mV / 2^12.',
        inputLabel: 'Quantization step q (mV)',
        inputPlaceholder: 'e.g. 2.5 or 9.6',
        unitHint: 'Enter value in mV (decimal or fraction).',
        answerSpec: {
          kind: 'numeric',
          expected: 20000 / 4096,
          tolerance: 0.05,
          canonicalDisplay: '20 V / 4096 = 4.88 mV (≈ 4.9 mV in slide)',
          scale: 'plain',
          commonMistakes: [
            { value: 10000 / 4096, tolerance: 0.08, diagnosis: 'You used 10 V instead of the full bipolar swing V_fs = (+10) − (−10) = 20 V!' },
            { value: 20 / 4096, tolerance: 0.001, diagnosis: 'That is in Volts (0.00488 V) — multiply by 1000 to report in millivolts (mV).' },
          ],
        },
        derivationSteps: [
          'Compute full-scale range: V_fs = 10 - (-10) = 20 V.',
          'Compute level count: L = 2¹² = 4096.',
          'Divide: q = 20 V / 4096 ≈ 0.004883 V = 4.88 mV (rounded to 4.9 mV in slides; max error ≈ 2.44 mV).',
        ],
        takeaway:
          'Remember V_fs = V_max - V_min for bipolar ±V_p inputs — forgetting the factor of 2 is the #1 ADC exam error!',
      },
      {
        id: 'sns-m6-p3',
        moduleId: 'sns-m6',
        stepNumber: 3,
        title: '3-Bit Mid-Riser PCM Converter Error Analysis',
        category: 'case-study',
        caseStudyTitle: 'Quantization Process Table (Slides 06 p.5–6)',
        prompt:
          'From Slide 06 Example 2: an analog signal lies in -4 ≤ y(t) ≤ 4 V and is digitized by a 3-bit mid-riser PCM ADC (levels -3.5, -2.5, …, +3.5 V, mapping sample 2.3 V → 2.5 V, code 6 = 110). What is the maximum quantization error e_max (in volts) of this 3-bit ADC?',
        givenTable: {
          caption: 'Slide 06 p.6 PCM Encoding Sample Table',
          headers: ['Sample (V)', 'Quantized (V)', 'Code', 'PCM Bits'],
          rows: [
            ['1.3', '1.5', '5', '101'],
            ['3.6', '3.5', '7', '111'],
            ['2.3', '2.5', '6', '110'],
            ['-3.4', '-3.5', '0', '000'],
          ],
        },
        formulaHint: 'Find q = V_fs / 2^B = 8 / 8 = 1 V, then compute e_max = q / 2.',
        inputLabel: 'Maximum quantization error e_max (V)',
        inputPlaceholder: 'e.g. 0.25 or 1.2',
        unitHint: 'Enter value in Volts.',
        answerSpec: {
          kind: 'numeric',
          expected: 0.5,
          tolerance: 0.005,
          canonicalDisplay: 'e_max = q/2 = 0.5 V',
          scale: 'plain',
          commonMistakes: [
            { value: 1, diagnosis: '1 V is the full quantization step q (1 LSB); maximum quantization error is half an LSB (e_max = q / 2 = 0.5 V).' },
          ],
        },
        derivationSteps: [
          'Full-scale range: V_fs = 4 - (-4) = 8 V.',
          'With B = 3 bits, there are L = 2³ = 8 quantization levels spaced by q = 8/8 = 1 V.',
          'Mid-riser levels sit at ±0.5, ±1.5, ±2.5, ±3.5 V, so any non-clipped sample is within ±q/2 = ±0.5 V of the nearest level.',
        ],
        takeaway:
          'Maximum non-overload quantization error is always half an LSB (q/2), occurring at the decision boundaries.',
      },
      {
        id: 'sns-m6-p4',
        moduleId: 'sns-m6',
        stepNumber: 4,
        title: 'Aliased Folding Frequency of an Undersampled Tone',
        category: 'guided',
        prompt:
          'A pure 700 Hz cosine tone is sampled at f_s = 1000 Hz (violating Nyquist since f_s/2 = 500 Hz < 700 Hz) and reconstructed by an ideal baseband low-pass filter passing [-500 Hz, +500 Hz]. Compute the aliased output frequency f_alias (in Hz).',
        givenBullets: [
          'Sampling creates spectral replicas at k·f_s ± f₀ for all integers k',
          'For k = 1, the negative-frequency replica lands at f_s − f₀ = 1000 − 700 Hz inside [-f_s/2, f_s/2]',
        ],
        formulaHint: 'f_alias = |f₀ − f_s · round(f₀ / f_s)| = |700 − 1000| (or use alias(700, 1000) in the Scratchpad).',
        inputLabel: 'Aliased frequency f_alias (Hz)',
        inputPlaceholder: 'e.g. 250 Hz',
        unitHint: 'Enter value in Hz.',
        answerSpec: {
          kind: 'numeric',
          expected: 300,
          tolerance: 0.5,
          canonicalDisplay: 'f_alias = |700 − 1000| = 300 Hz',
          scale: 'plain',
          commonMistakes: [
            { value: 700, diagnosis: '700 Hz lies above the Nyquist folding frequency f_s/2 = 500 Hz — it folds back into baseband as |700 − 1000| = 300 Hz.' },
            { value: 500, diagnosis: '500 Hz is the Nyquist folding boundary f_s/2; the folded tone lands at |700 − 1000| = 300 Hz.' },
          ],
        },
        derivationSteps: [
          'Check Nyquist boundary: f_s / 2 = 500 Hz < f₀ = 700 Hz, so aliasing occurs.',
          'Find the nearest integer multiple of f_s: round(700 / 1000) = 1 ⇒ 1 × 1000 = 1000 Hz.',
          'Compute folded baseband frequency: f_alias = |700 − 1000| = 300 Hz (which lies inside [0, 500 Hz]).',
        ],
        takeaway:
          'Every undersampled sinusoid folds accordion-style into [0, f_s/2] at f_alias = |f₀ − k·f_s|.',
      },
      SNS_M6_ADC_FRONTEND_DESIGN,
    ],
    traps: [
      {
        id: 'sns-m6-t1',
        moduleId: 'sns-m6',
        title: 'Aliasing vs. Quantization Noise',
        statement:
          'You sample a 6 kHz tone at F_s = 10 kHz using a 24-bit ADC. Will the high bit depth prevent aliasing?',
        choices: [
          { id: 'a', label: 'Yes — 24 bits gives enough precision to reconstruct 6 kHz cleanly' },
          { id: 'b', label: 'No — F_s = 10 kHz < 2(6 kHz) = 12 kHz causes irreversible time-sampling aliasing at 4 kHz' },
          { id: 'c', label: 'Only if a mid-riser quantizer is used' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Aliasing comes from Stage 1 (time sampling below 2 f_max), whereas bit depth B only reduces Stage 2 (amplitude quantization error). A 6 kHz sinusoid sampled at 10 kHz aliases to 10 - 6 = 4 kHz regardless of bit depth.',
        examRule: 'Bit depth B reduces quantization error; only increasing F_s (or lowpass anti-alias filtering) prevents aliasing.',
      },
      {
        id: 'sns-m6-t2',
        moduleId: 'sns-m6',
        title: 'Bandpass Sampling Advantage',
        statement:
          'A narrowband RF signal occupies 9.5 MHz to 10.5 MHz (bandwidth B = 1 MHz, f_H = 10.5 MHz). Must you always sample at F_s ≥ 21 MHz?',
        choices: [
          { id: 'a', label: 'Yes — Nyquist always requires F_s ≥ 2 f_H for every signal' },
          { id: 'b', label: 'No — the bandpass sampling theorem allows lower F_s (as low as 2.1 MHz for n = 10) without spectral overlap' },
          { id: 'c', label: 'Yes — bandpass signals can never be sampled below f_L' },
        ],
        correctChoiceId: 'b',
        explanation:
          'With n = ⌊f_H/B⌋ = ⌊10.5/1⌋ = 10, the bandpass formula gives 2(10.5)/10 ≤ F_s ≤ 2(9.5)/9 ⇒ 2.10 MHz ≤ F_s ≤ 2.111 MHz, cleanly avoiding spectral overlap.',
        examRule: 'Lowpass Nyquist scales with f_max; Bandpass Nyquist scales with bandwidth B = f_H - f_L.',
      },
    ],
  },
];
