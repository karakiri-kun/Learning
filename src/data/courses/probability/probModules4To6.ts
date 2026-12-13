import type { MathModuleSpec } from '../../../types/course.ts';

export const PROBABILITY_MODULES_4_TO_6: readonly MathModuleSpec[] = [
  {
    id: 'prob-m4',
    number: 4,
    weekLabel: 'Week 3',
    title: 'Continuous RVs, Exponential, Erlang & Gaussian',
    shortTitle: 'Continuous & Switchboard Case',
    summary:
      'PDF density vs. probability, P(X=c)=0, Uniform, Memoryless Exponential, Erlang–Poisson duality, Gaussian standardization Φ(z), and the Copenhagen Switchboard Case Study.',
    textbookRef: 'Yates & Goodman Ch. 3 (§3.1–§3.6) + Case Study Quiz 2',
    bilingualTerms: [
      { en: 'Probability Density Function (PDF)', id: 'Fungsi Kerapatan Probabilitas f_X(x)' },
      { en: 'Memoryless Property', id: 'Sifat Tanpa Memori' },
      { en: 'Standardization', id: 'Standardisasi Z = (X − μ)/σ' },
    ],
    visualizerKind: 'continuous-curves',
    formulas: [
      {
        id: 'm4-f1',
        label: 'PDF & CDF Relationship',
        expression: 'f_X(x) = dF_X(x)/dx,   P(a < X ≤ b) = ∫ₐᵇ f_X(x) dx = F_X(b) − F_X(a)',
        note: 'P(X = c) = 0 for every single point c. Density f_X(x) CAN exceed 1!',
      },
      {
        id: 'm4-f2',
        label: 'Continuous Uniform[a, b]',
        expression: 'f(x) = 1/(b−a),   E = (a+b)/2,   Var = (b−a)² / 12',
        note: 'The /12 comes from integrating (x − μ)² over width (b − a): ∫ u² du = width³ / 12.',
      },
      {
        id: 'm4-f3',
        label: 'Exponential(λ)  [x ≥ 0]',
        expression: 'f(x) = λe^{−λx},   P(X > x) = e^{−λx},   E = 1/λ,   Var = 1/λ²',
        note: 'Memoryless: P(X > s + t | X > s) = P(X > t) = e^{−λt}.',
      },
      {
        id: 'm4-f4',
        label: 'Erlang(λ, k)  [Poisson Duality]',
        expression: 'F_T(x) = P(N_x ≥ k) = 1 − ∑_{j=0}^{k−1} [(λx)^j e^{−λx}]/j!,   E = k/λ,   Var = k/λ²',
      },
      {
        id: 'm4-f5',
        label: 'Gaussian N(μ, σ²)',
        expression: 'Z = (X − μ)/σ ~ N(0, 1),   F_X(x) = Φ((x − μ)/σ)',
        note: '68.27% (±1σ) · 95.45% (±2σ) · 99.73% (±3σ).',
      },
    ],
    problems: [
      {
        id: 'prob-m4-p1',
        moduleId: 'prob-m4',
        stepNumber: 1,
        title: 'Case Study (Switchboard): Memoryless Exponential Wait',
        category: 'case-study',
        caseStudyTitle: 'Copenhagen Switchboard (Erlang 1909)',
        prompt:
          'At a Copenhagen telephone switchboard, calls arrive with an average inter-arrival time of 2 minutes (λ = 0.5 calls/min), modeled as X ~ Exponential(0.5). Given 3 minutes have already passed with no call, compute P(X > 5 | X > 3) in percent.',
        givenBullets: [
          'Mean inter-arrival time = 2 min ⇒ rate λ = 1/2 = 0.5 /min',
          'Already waited s = 3 min; additional wait t = 5 − 3 = 2 min',
        ],
        formulaHint: 'By memorylessness: P(X > 3 + 2 | X > 3) = P(X > 2) = exp(-0.5 * 2).',
        inputLabel: 'P(X > 5 | X > 3) in percent',
        inputPlaceholder: 'e.g. 22.31',
        unitHint: 'Percentage (0–100), 2 decimals.',
        answerSpec: {
          kind: 'numeric',
          expected: Math.exp(-1) * 100,
          tolerance: 0.1,
          canonicalDisplay: 'e^{−1} ≈ 36.79%',
          scale: 'percent',
        },
        derivationSteps: [
          'Since X ~ Exponential(λ = 0.5), the memoryless property applies.',
          'P(X > 5 | X > 3) = P(X > 3 + 2 | X > 3) = P(X > 2).',
          'Survival function: P(X > 2) = e^{−0.5 × 2} = e^{−1} ≈ 0.36788 = 36.79%.',
        ],
        takeaway: 'Exponential is the ONLY continuous memoryless distribution: elapsed waiting time never makes the next arrival "overdue".',
      },
      {
        id: 'prob-m4-p2',
        moduleId: 'prob-m4',
        stepNumber: 2,
        title: 'Case Study (Switchboard): Erlang(k=3, λ=0.5) via Poisson Duality',
        category: 'case-study',
        caseStudyTitle: 'Copenhagen Switchboard (Erlang 1909)',
        prompt:
          'Let T be the waiting time until all k = 3 switchboard lines are occupied (T ~ Erlang(k = 3, λ = 0.5), E[T] = 6 min). Compute P(T ≤ 6) in percent using Erlang–Poisson duality.',
        givenTable: {
          caption: 'Erlang(3, 0.5) at x = 6 min ⇒ Poisson Mean μ = λx = 3.0',
          headers: ['Arrivals j in [0, 6]', 'Formula (3^j e^{−3}) / j!', 'Value'],
          rows: [
            ['j = 0', 'e^{−3}', '0.04979'],
            ['j = 1', '3 e^{−3}', '0.14936'],
            ['j = 2', '4.5 e^{−3}', '0.22404'],
          ],
        },
        formulaHint: 'P(T ≤ 6) = 1 − e^{−3}(1 + 3 + 4.5), or erlang_cdf(6, 3, 0.5) * 100.',
        inputLabel: 'P(T ≤ 6) in percent',
        inputPlaceholder: 'e.g. 63.21',
        unitHint: 'Percentage (0–100), 2 decimals.',
        answerSpec: {
          kind: 'numeric',
          expected: (1 - 8.5 * Math.exp(-3)) * 100,
          tolerance: 0.15,
          canonicalDisplay: '1 − 8.5 e^{−3} ≈ 57.68%',
          scale: 'percent',
        },
        derivationSteps: [
          'The 3rd call arrives by t = 6 min iff at least 3 Poisson arrivals occur in [0, 6] with mean μ = λx = 0.5 × 6 = 3.',
          'P(N₆ ≤ 2) = e^{−3}(1 + 3 + 9/2) = 8.5 e^{−3} ≈ 0.42319.',
          'P(T ≤ 6) = 1 − 0.42319 = 0.57681 = 57.68%.',
          'Note: Even though E[T] = 6 min, P(T ≤ 6) = 57.68% > 50% because Erlang is right-skewed (mode < median < mean)!',
        ],
        takeaway: 'Use Erlang–Poisson duality P(T ≤ x) = P(N_x ≥ k) to avoid repeated integration by parts on exams.',
      },
      {
        id: 'prob-m4-p3',
        moduleId: 'prob-m4',
        stepNumber: 3,
        title: 'Gaussian Standardization & 99th-Percentile Latency SLA',
        category: 'guided',
        prompt:
          'API latency follows X ~ N(μ = 20 ms, σ² = 3² ms²). Given Φ(2.3263) = 0.99, compute the 99th-percentile latency threshold x₀.₉₉ (in ms).',
        givenBullets: [
          'μ = 20 ms, σ = 3 ms',
          'z₀.₉₉ = 2.3263 satisfies Φ(z₀.₉₉) = 0.99',
        ],
        formulaHint: 'Invert Z = (x − μ)/σ ⇒ x = μ + z · σ.',
        inputLabel: '99th percentile x₀.₉₉ (ms)',
        inputPlaceholder: 'e.g. 24.50',
        unitHint: 'Milliseconds, 2 decimal places.',
        answerSpec: {
          kind: 'numeric',
          expected: 20 + 2.3263 * 3,
          tolerance: 0.08,
          canonicalDisplay: '20 + 2.3263(3) = 26.98 ms',
          scale: 'plain',
        },
        derivationSteps: [
          'We need F_X(x) = Φ((x − 20)/3) = 0.99.',
          'Match z = (x − 20)/3 = 2.3263.',
          'Solve for x: x = 20 + 3(2.3263) = 26.9789 ≈ 26.98 ms.',
        ],
        takeaway: 'Every Gaussian question reduces to Z = (X − μ)/σ and reading Φ(z) forward or backward.',
      },
    ],
    traps: [
      {
        id: 'prob-m4-t1',
        moduleId: 'prob-m4',
        title: 'Can a PDF Exceed 1?',
        statement:
          'A student computes f_X(0.1) = 4.0 for a continuous random variable X ~ Uniform(0, 0.25) and panics because 4.0 > 1. Is f_X(0.1) = 4.0 valid?',
        choices: [
          { id: 'a', label: 'No — probabilities can never exceed 1' },
          { id: 'b', label: 'Yes — f_X(x) is probability DENSITY (per unit x), and ∫₀^{0.25} 4 dx = 1' },
          { id: 'c', label: 'Only if X is negative' },
        ],
        correctChoiceId: 'b',
        explanation:
          'f_X(x) is density, not probability! Only the area ∫ f_X(x) dx over any interval must stay in [0, 1] and integrate to 1 overall.',
        examRule: 'PDF can exceed 1 freely as long as f_X(x) ≥ 0 and ∫_{-∞}^∞ f_X(x) dx = 1.',
      },
      {
        id: 'prob-m4-t2',
        moduleId: 'prob-m4',
        title: 'Same Mean & Variance ≠ Same Tail Risk',
        statement:
          'Erlang(k=3, λ=0.5) and Uniform(0, 12) have the exact same mean (μ = 6) and variance (σ² = 12). Do they have the same tail probability P(T > 12)?',
        choices: [
          { id: 'a', label: 'Yes — matching μ and σ determines all tail probabilities' },
          { id: 'b', label: 'No — Uniform gives 0% while Erlang gives 6.20% (>12 min tail)' },
          { id: 'c', label: 'Yes, by the Central Limit Theorem' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Uniform(0, 12) has hard cutoff at 12 (P(T > 12) = 0%), while Erlang(3, 0.5) has an unbounded right tail: P(T > 12) = e^{−6}(1 + 6 + 18) = 6.20%!',
        examRule: 'Distribution shape governs tail risk — never assume two models with equal (μ, σ) share tail probabilities.',
      },
    ],
  },
  {
    id: 'prob-m5',
    number: 5,
    weekLabel: 'Week 5',
    title: 'Bivariate Distributions, Marginals & Integration Limits',
    shortTitle: 'Bivariate & Integration',
    summary:
      'Joint CDF 4-term rectangle rule, discrete Joint/Marginal/Conditional PMF & RV Bayes, and continuous bivariate PDFs using the 5-Step Arrow Protocol on triangular and parabolic supports.',
    textbookRef: 'Yates & Goodman Ch. 4 (§4.1–§4.6)',
    bilingualTerms: [
      { en: 'Joint PMF / PDF', id: 'PMF / PDF Gabungan' },
      { en: 'Marginal Distribution', id: 'Distribusi Marjinal' },
      { en: 'Conditional Distribution', id: 'Distribusi Bersyarat' },
      { en: 'Support Region', id: 'Daerah Support S' },
    ],
    visualizerKind: 'bivariate-support',
    formulas: [
      {
        id: 'm5-f1',
        label: '4-Term Joint CDF Rectangle',
        expression: 'P(x₁ < X ≤ x₂, y₁ < Y ≤ y₂) = F(x₂,y₂) − F(x₂,y₁) − F(x₁,y₂) + F(x₁,y₁)',
      },
      {
        id: 'm5-f2',
        label: 'Discrete Marginals & Conditionals',
        expression: 'P_X(x) = ∑_y P_{X,Y}(x,y),   P_{X|Y}(x|y) = P_{X,Y}(x,y) / P_Y(y)',
      },
      {
        id: 'm5-f3',
        label: 'Continuous Marginals & Recovery',
        expression: 'f_X(x) = ∫ f_{X,Y}(x,v) dv,   f_{X,Y}(x,y) = ∂²F_{X,Y}(x,y) / (∂x ∂y)',
      },
      {
        id: 'm5-f4',
        label: 'Continuous Conditional PDF',
        expression: 'f_{Y|X}(v | x) = f_{X,Y}(x,v) / f_X(x)',
        note: 'Always specify the conditional slice support (e.g. 0 < v < x)!',
      },
      {
        id: 'm5-f5',
        label: '5-Step Arrow Protocol',
        expression: 'Sketch S → Intersect with {u ≤ x, v ≤ y} → Pick 1-integral sweep → Inner first',
        note: 'The inner dummy variable may NEVER appear in the outer integration limits.',
      },
    ],
    problems: [
      {
        id: 'prob-m5-p1',
        moduleId: 'prob-m5',
        stepNumber: 1,
        title: 'Discrete Joint PMF Non-Rectangular Region',
        category: 'guided',
        prompt:
          'Customer ratings for Quality (X) and Speed (Y) follow the joint PMF table below. Compute P(X + Y > 4).',
        givenTable: {
          caption: 'Joint PMF P_{X,Y}(x, y) (Week 5 Satisfaction Table)',
          headers: ['X \\ Y', 'Y = 1', 'Y = 2', 'Y = 3'],
          rows: [
            ['X = 1', '0.10', '0.05', '0.05'],
            ['X = 2', '0.10', '0.25', '0.05'],
            ['X = 3', '0.10', '0.20', '0.10'],
          ],
        },
        formulaHint: 'Sum cells where x + y > 4: (2,3), (3,2), and (3,3).',
        inputLabel: 'Probability P(X + Y > 4)',
        inputPlaceholder: 'e.g. 0.45',
        unitHint: 'Decimal between 0 and 1.',
        answerSpec: {
          kind: 'numeric',
          expected: 0.35,
          tolerance: 0.001,
          canonicalDisplay: '0.05 + 0.20 + 0.10 = 0.35',
          scale: 'probability',
        },
        derivationSteps: [
          'Identify every grid cell satisfying x + y > 4 (i.e. x + y ≥ 5):',
          'Cells: (2, 3) → 0.05, (3, 2) → 0.20, and (3, 3) → 0.10.',
          'Sum them: P(X + Y > 4) = 0.05 + 0.20 + 0.10 = 0.35.',
        ],
        takeaway: 'Joint PMF handles arbitrary diagonal/non-rectangular regions directly by summing qualifying cells.',
      },
      {
        id: 'prob-m5-p2',
        moduleId: 'prob-m5',
        stepNumber: 2,
        title: 'Resistor Diagnostics: Chain Rule & RV Bayes',
        category: 'guided',
        prompt:
          'Resistors come from Supplier A (70%, defect rate 1%) and Supplier B (30%, defect rate 5%). Given a randomly picked resistor is defective (Y = 1), compute P_{X|Y}(B | defect) in percent.',
        givenBullets: [
          'P_X(A) = 0.70, P_{Y|X}(defect | A) = 0.01',
          'P_X(B) = 0.30, P_{Y|X}(defect | B) = 0.05',
        ],
        formulaHint: 'P_Y(defect) = (0.70)(0.01) + (0.30)(0.05), then divide P(B, defect) by P_Y(defect).',
        inputLabel: 'Posterior P(B | defect) in percent',
        inputPlaceholder: 'e.g. 54.25',
        unitHint: 'Percentage (0–100), 2 decimals.',
        answerSpec: {
          kind: 'numeric',
          expected: (0.015 / 0.022) * 100,
          tolerance: 0.1,
          canonicalDisplay: '0.015 / 0.022 ≈ 68.18%',
          scale: 'percent',
        },
        derivationSteps: [
          'Joint probabilities via Chain Rule: P(A, defect) = 0.70 × 0.01 = 0.007; P(B, defect) = 0.30 × 0.05 = 0.015.',
          'Marginal defect probability: P_Y(defect) = 0.007 + 0.015 = 0.022.',
          'Conditional posterior: P_{X|Y}(B | defect) = 0.015 / 0.022 = 15/22 ≈ 68.18%.',
        ],
        takeaway: 'Even though Supplier B supplies only 30% of parts, its 5× higher defect rate makes it responsible for 68.18% of failures.',
      },
      {
        id: 'prob-m5-p3',
        moduleId: 'prob-m5',
        stepNumber: 3,
        title: 'CPU Triangle Support: Double Integral P(X + Y > 1)',
        category: 'guided',
        prompt:
          'A dual-stage CPU pipeline has joint PDF f_{X,Y}(u, v) = 8uv on the triangle 0 ≤ v ≤ u ≤ 1 (0 elsewhere). Compute P(X + Y > 1).',
        givenBullets: [
          'Support triangle: 0 ≤ v ≤ u ≤ 1 (diagonal boundary v = u)',
          'Line u + v = 1 intersects v = u at (1/2, 1/2), so u sweeps from 1/2 to 1',
          'For each u ∈ [1/2, 1], vertical arrow sweeps from v = 1 − u up to v = u',
        ],
        formulaHint: '∫_{1/2}^1 [ ∫_{1−u}^u 8uv dv ] du = ∫_{1/2}^1 4u(2u − 1) du.',
        inputLabel: 'Probability P(X + Y > 1)',
        inputPlaceholder: 'e.g. a/b or 0.625',
        unitHint: 'Enter an exact fraction (a/b) or decimal.',
        answerSpec: {
          kind: 'numeric',
          expected: 5 / 6,
          tolerance: 0.002,
          canonicalDisplay: '5/6 ≈ 0.8333',
          scale: 'probability',
        },
        derivationSteps: [
          'Inner integral over v ∈ [1−u, u]: ∫ 8uv dv = 4u [v²]_{1−u}^u = 4u (u² − (1 − 2u + u²)) = 4u(2u − 1) = 8u² − 4u.',
          'Outer integral over u ∈ [1/2, 1]: [ (8/3)u³ − 2u² ]_{1/2}^1 = (8/3 − 2) − (1/3 − 1/2) = 2/3 + 1/6 = 5/6.',
          'Result: P(X + Y > 1) = 5/6 ≈ 0.8333.',
        ],
        takeaway: 'Always sketch the triangle first: vertical sweep gives 1 clean integral over u ∈ [1/2, 1] instead of splitting into 2 regions.',
      },
    ],
    traps: [
      {
        id: 'prob-m5-t1',
        moduleId: 'prob-m5',
        title: 'Outer Integral Limit Variable Leakage',
        statement:
          'A student writes P(X + Y > 1) = ∫_{1−v}^1 ∫_0^u 8uv dv du. What is fatally wrong with these limits?',
        choices: [
          { id: 'a', label: 'The outer limit depends on the inner dummy variable v, which is integrated out' },
          { id: 'b', label: 'The constant 8 should be moved outside' },
          { id: 'c', label: 'Nothing — both limits are valid' },
        ],
        correctChoiceId: 'a',
        explanation:
          'Outer limits must be constants (or external CDF arguments x, y) — NEVER the inner integration variable v.',
        examRule: 'Outer limits are ALWAYS free of the inner variable; inner limits may depend on the outer variable.',
      },
      {
        id: 'prob-m5-t2',
        moduleId: 'prob-m5',
        title: 'Missing 4th Term in Joint CDF Rectangle Formula',
        statement:
          'To compute P(1 < X ≤ 3, 2 < Y ≤ 4) from Joint CDF F_{X,Y}, why do we ADD + F(1, 2) at the end?',
        choices: [
          { id: 'a', label: 'Because F(1, 2) was subtracted twice when removing F(3, 2) and F(1, 4)' },
          { id: 'b', label: 'To normalize the CDF to 1' },
          { id: 'c', label: 'Only when X and Y are independent' },
        ],
        correctChoiceId: 'a',
        explanation:
          'Inclusion–exclusion on the lower-left corner: subtracting both bottom strip F(x₂,y₁) and left strip F(x₁,y₂) removes the overlap F(x₁,y₁) twice, so we add it back once.',
        examRule: 'Rectangle probability = F(x₂,y₂) − F(x₂,y₁) − F(x₁,y₂) + F(x₁,y₁).',
      },
    ],
  },
  {
    id: 'prob-m6',
    number: 6,
    weekLabel: 'Week 6',
    title: 'Covariance, Correlation & Bivariate Gaussian',
    shortTitle: 'Covariance & Gaussian',
    summary:
      'LOTUS & linearity of expectation, Var[X+Y] = Var[X]+Var[Y]+2Cov[X,Y], distinguishing r_{XY} vs. Cov vs. ρ_{XY}, Uncorrelated ≠ Independent, non-rectangular support trap, and Dual-Core CPU Bivariate Gaussian.',
    textbookRef: 'Yates & Goodman Ch. 4 (§4.7–§4.10)',
    bilingualTerms: [
      { en: 'Covariance', id: 'Kovariansi Cov[X, Y]' },
      { en: 'Correlation Coefficient', id: 'Koefisien Korelasi ρ_{X,Y}' },
      { en: 'Uncorrelated', id: 'Tidak Berkorelasi (Cov = 0)' },
      { en: 'Bivariate Gaussian', id: 'Gaussian Bivariat' },
    ],
    visualizerKind: 'correlation-sum',
    formulas: [
      {
        id: 'm6-f1',
        label: 'Linearity & Variance of Sum',
        expression: 'E[X + Y] = E[X] + E[Y] (always!),   Var[X + Y] = Var[X] + Var[Y] + 2·Cov[X, Y]',
      },
      {
        id: 'm6-f2',
        label: 'Raw Correlation vs. Covariance',
        expression: 'r_{X,Y} = E[XY],   Cov[X, Y] = E[XY] − E[X]E[Y]',
        note: 'Affine scaling: Cov[aX + b, cY + d] = ac · Cov[X, Y].',
      },
      {
        id: 'm6-f3',
        label: 'Correlation Coefficient ρ',
        expression: 'ρ_{X,Y} = Cov[X, Y] / (σ_X · σ_Y)  ∈ [−1, +1]',
        note: 'Dimensionless & invariant to positive linear rescaling (e.g. °C → °F).',
      },
      {
        id: 'm6-f4',
        label: 'Independence Hierarchy',
        expression: 'Independent ⇒ Uncorrelated (Cov = 0)  |  Converse FALSE in general!',
        note: 'Special exception: Jointly Bivariate Gaussian ⇒ (ρ = 0 ⇔ Independent).',
      },
    ],
    problems: [
      {
        id: 'prob-m6-p1',
        moduleId: 'prob-m6',
        stepNumber: 1,
        title: 'CPU Triangle Covariance Cov[X, Y]',
        category: 'guided',
        prompt:
          'For the CPU Triangle f_{X,Y}(u, v) = 8uv on 0 ≤ v ≤ u ≤ 1, the moments are E[X] = 4/5, E[Y] = 8/15, and E[XY] = 4/9. Compute Cov[X, Y].',
        givenBullets: [
          'E[X] = 4/5 = 0.8000',
          'E[Y] = 8/15 ≈ 0.5333',
          'Raw correlation r_{X,Y} = E[XY] = 4/9 ≈ 0.4444',
        ],
        formulaHint: 'Cov[X, Y] = E[XY] − E[X]·E[Y] = 4/9 − (4/5)(8/15).',
        inputLabel: 'Covariance Cov[X, Y]',
        inputPlaceholder: 'e.g. a/b or 0.045',
        unitHint: 'Enter an exact fraction (a/b) or decimal.',
        answerSpec: {
          kind: 'numeric',
          expected: 4 / 225,
          tolerance: 0.0005,
          canonicalDisplay: '4/225 ≈ 0.01778 (ρ ≈ +0.492)',
          scale: 'plain',
        },
        derivationSteps: [
          'Compute E[X]·E[Y] = (4/5) × (8/15) = 32/75 = 96/225.',
          'Convert E[XY] = 4/9 = 100/225.',
          'Subtract: Cov[X, Y] = 100/225 − 96/225 = 4/225 ≈ 0.01778 > 0.',
          'Positive covariance makes intuitive sense: larger X raises the ceiling v ≤ u for Y!',
        ],
        takeaway: 'Never confuse raw correlation E[XY] = 4/9 with centered covariance E[XY] − E[X]E[Y] = 4/225.',
      },
      {
        id: 'prob-m6-p2',
        moduleId: 'prob-m6',
        stepNumber: 2,
        title: 'Dual-Core CPU Thermal Spread (Positive Correlation ρ = +0.8)',
        category: 'case-study',
        caseStudyTitle: 'Dual-Core CPU Bivariate Gaussian',
        prompt:
          'Two CPU cores have temperatures X, Y ~ N(70°C, 8² °C²) jointly Gaussian with ρ = +0.8 (shared heat sink). Compute the standard deviation σ_{X+Y} of total temperature X + Y (in °C).',
        givenBullets: [
          'Var[X] = Var[Y] = 64',
          'Cov[X, Y] = ρ · σ_X · σ_Y = 0.8 × 8 × 8 = 51.2',
        ],
        formulaHint: 'σ_{X+Y} = sqrt(Var[X] + Var[Y] + 2 * Cov[X, Y]).',
        inputLabel: 'Standard deviation σ_{X+Y} (°C)',
        inputPlaceholder: 'e.g. 12.40',
        unitHint: 'Degrees Celsius, 2 decimal places.',
        answerSpec: {
          kind: 'numeric',
          expected: Math.sqrt(230.4),
          tolerance: 0.08,
          canonicalDisplay: '√230.4 ≈ 15.18 °C (vs 11.31 °C if independent)',
          scale: 'plain',
        },
        derivationSteps: [
          'Cov[X, Y] = 0.8 × 8 × 8 = 51.2.',
          'Var[X + Y] = 64 + 64 + 2(51.2) = 230.4.',
          'Take square root: σ_{X+Y} = √230.4 ≈ 15.18 °C.',
          'Ignoring correlation (assuming independence) underestimates thermal spread as √128 = 11.31 °C!',
        ],
        takeaway: 'Positive correlation amplifies Var[X + Y] via +2Cov[X,Y]; E[X+Y] = 140°C never changes with ρ.',
      },
      {
        id: 'prob-m6-p3',
        moduleId: 'prob-m6',
        stepNumber: 3,
        title: 'Dual-Core Load Balancer (Negative Correlation ρ = −0.5)',
        category: 'case-study',
        caseStudyTitle: 'Dual-Core CPU Bivariate Gaussian',
        prompt:
          'Now a thermal load balancer shifts work away from whichever core is hotter, yielding ρ = −0.5 while X, Y still have σ_X = σ_Y = 8°C. Compute the new standard deviation σ_{X+Y} (in °C).',
        givenBullets: [
          'Var[X] = Var[Y] = 64',
          'Cov[X, Y] = (−0.5) × 8 × 8 = −32',
        ],
        formulaHint: 'Var[X + Y] = 64 + 64 + 2(−32) = 64 ⇒ take sqrt().',
        inputLabel: 'Standard deviation σ_{X+Y} (°C)',
        inputPlaceholder: 'e.g. 10.5',
        unitHint: 'Degrees Celsius.',
        answerSpec: {
          kind: 'numeric',
          expected: 8,
          tolerance: 0.05,
          canonicalDisplay: '√64 = 8.00 °C',
          scale: 'plain',
        },
        derivationSteps: [
          'Cov[X, Y] = (−0.5)(8)(8) = −32.',
          'Var[X + Y] = 64 + 64 + 2(−32) = 64.',
          'σ_{X+Y} = √64 = 8 °C — the sum of two cores fluctuates no more than a single core!',
        ],
        takeaway: 'Negative correlation hedges risk by canceling fluctuations in Var[X + Y] = Var[X] + Var[Y] + 2Cov[X, Y].',
      },
    ],
    traps: [
      {
        id: 'prob-m6-t1',
        moduleId: 'prob-m6',
        title: 'Uncorrelated ≠ Independent (Classic Y = X² Counterexample)',
        statement:
          'Let X ~ Uniform{−1, 0, +1} and Y = X². We get Cov[X, Y] = E[X³] − E[X]E[X²] = 0 − 0 = 0. Are X and Y independent?',
        choices: [
          { id: 'a', label: 'Yes — Cov[X, Y] = 0 always implies independence' },
          { id: 'b', label: 'No — Y is 100% determined by X; Cov only measures LINEAR correlation' },
          { id: 'c', label: 'Yes, because E[X] = 0' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Check one cell: P(X = 0, Y = 0) = 1/3, whereas P_X(0)·P_Y(0) = (1/3)(1/3) = 1/9 ≠ 1/3. Nonlinear dependence can still have ρ = 0!',
        examRule: 'Independent ⇒ Cov = 0, NEVER the converse (except for jointly Bivariate Gaussian).',
      },
      {
        id: 'prob-m6-t2',
        moduleId: 'prob-m6',
        title: 'The Support Shape Trap (Zero Integrals Needed!)',
        statement:
          'Suppose f_{X,Y}(x, y) = 4xy on the triangle 0 ≤ y ≤ x ≤ 1 (scaled appropriately). Even though 4xy looks factored into g(x)h(y), can X and Y be independent?',
        choices: [
          { id: 'a', label: 'Yes — because the formula 4xy splits into (2x)(2y)' },
          { id: 'b', label: 'No — the triangular support is NOT a Cartesian rectangle S_X × S_Y' },
          { id: 'c', label: 'Only if Cov[X, Y] = 0' },
        ],
        correctChoiceId: 'b',
        explanation:
          'A non-rectangular support means knowing X = x restricts the allowed range of Y (0 ≤ y ≤ x). That immediately refutes independence without computing a single integral!',
        examRule: 'Rectangular support is NECESSARY (non-rectangular ⇒ instantly dependent), but NOT sufficient (e.g. f = x + y on (0,1)² is still dependent).',
      },
      {
        id: 'prob-m6-t3',
        moduleId: 'prob-m6',
        title: 'Bivariate Gaussian Special Exception',
        statement:
          'When does ρ_{X,Y} = 0 guarantee that X and Y are independent?',
        choices: [
          { id: 'a', label: 'Whenever X and Y individually have Gaussian marginal PDFs' },
          { id: 'b', label: 'When (X, Y) are JOINTLY (Bivariate) Gaussian' },
          { id: 'c', label: 'Never — ρ = 0 never implies independence' },
        ],
        correctChoiceId: 'b',
        explanation:
          'In the bivariate Gaussian joint PDF, −2ρx̃ỹ is the only cross term, so setting ρ = 0 factors f_{X,Y}(x,y) = f_X(x)f_Y(y). Beware: individual Gaussian marginals alone do NOT guarantee joint Gaussianity!',
        examRule: 'Jointly Bivariate Gaussian + ρ = 0 ⇔ Independent. Marginal Gaussianity alone is not enough.',
      },
    ],
  },
];
