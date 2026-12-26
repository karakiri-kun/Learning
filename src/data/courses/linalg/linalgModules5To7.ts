import type { MathModuleSpec } from '../../../types/course.ts';

export const LINALG_MODULES_5_TO_7: readonly MathModuleSpec[] = [
  {
    id: 'la-m5',
    number: 5,
    weekLabel: 'Ch. 8 · Linear Equations',
    title: 'Linear Maps, Price Elasticity, Jacobian & Chemical Balancing',
    shortTitle: 'Linear Equations & Jacobian',
    summary:
      'Represent vector linear maps as A = [f(e_1) ··· f(e_n)], model price elasticity and batch regression, linearize vector functions via the Jacobian Df(z), and balance chemical reactions.',
    textbookRef: 'Boyd & Vandenberghe VMLS Ch. 8 (Slides 5: Linear Equations)',
    bilingualTerms: [
      { en: 'Jacobian matrix', id: 'Matriks Jacobian' },
      { en: 'Over-determined system', id: 'Sistem terlalu ditentukan (over-determined)' },
      { en: 'Under-determined system', id: 'Sistem kurang ditentukan (under-determined)' },
      { en: 'Price elasticity matrix', id: 'Matriks elastisitas harga' },
    ],
    visualizerKind: 'la-matrix-dynamics',
    formulas: [
      {
        id: 'la-m5-f1',
        label: 'Matrix Representation of Vector Linear Map',
        expression: 'f(x) = Ax   where  A = [ f(e_1)  f(e_2)  ···  f(e_n) ] ∈ R^{m×n}',
        note: 'Column j of A is the output when the j-th unit vector e_j is fed in.',
      },
      {
        id: 'la-m5-f2',
        label: 'Price Elasticity Linear Model',
        expression: 'δ^{dem} = E δ^{price},   E_{ij} = (% change in demand i) / (% change in price j)',
        note: 'Diagonal E_{ii} < 0 (own price); E_{ij} > 0 for substitutes, E_{ij} < 0 for complements.',
      },
      {
        id: 'la-m5-f3',
        label: 'Jacobian First-Order Taylor Approximation',
        expression: 'f̂(x) = f(z) + Df(z)(x − z),   Df(z)_{ij} = ∂f_i(z) / ∂x_j',
        note: 'Row i of Df(z) is ∇f_i(z)^T.',
      },
      {
        id: 'la-m5-f4',
        label: 'Batch Regression Matrix Form',
        expression: 'ŷ^d = X^T β + v 1_N   (X ∈ R^{n×N},  ŷ^d ∈ R^N)',
        note: 'Columns of X are the N feature vectors x^{(1)}, …, x^{(N)}.',
      },
      {
        id: 'la-m5-f5',
        label: 'Balancing Chemical Equations',
        expression: '[ R  −P ] [ a ; b ] = 0,   a_1 = 1',
        note: 'Rows enforce atom & electric charge conservation; a_1 = 1 removes scale ambiguity.',
      },
    ],
    problems: [
      {
        id: 'la-m5-p1',
        moduleId: 'la-m5',
        stepNumber: 1,
        title: 'Price Elasticity Demand Response',
        category: 'guided',
        prompt:
          'Two substitute goods have elasticity matrix E = [[−1.2, 0.4], [0.5, −1.0]]. If price 1 rises by +10% (δ₁ = 0.10) and price 2 drops by −5% (δ₂ = −0.05), compute the fractional demand change δ^{dem}₁ for good 1.',
        givenBullets: ['Row 1 of E = (−1.2, 0.4)', 'δ^{price} = (0.10, −0.05)'],
        formulaHint: 'δ^{dem}₁ = E₁₁ δ₁ + E₁₂ δ₂.',
        inputLabel: 'Demand change δ^{dem}₁ (decimal)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: -0.14,
          tolerance: 0.002,
          canonicalDisplay: '−0.14 (−14%)',
          commonMistakes: [
            {
              value: -0.10,
              tolerance: 0.005,
              diagnosis: 'Sign error on the cross-elasticity term: 0.4 × (−0.05) = −0.02, so −0.12 − 0.02 = −0.14.',
            },
          ],
        },
        derivationSteps: [
          'Own-price effect: (−1.2)(0.10) = −0.12.',
          'Cross-price effect: (0.4)(−0.05) = −0.02 (cheaper substitute pulls demand away).',
          'Total: δ^{dem}₁ = −0.12 − 0.02 = −0.14 (−14%).',
        ],
        takeaway: 'Off-diagonal entries of E capture substitute (+E_{ij}) vs. complement (−E_{ij}) interactions.',
      },
      {
        id: 'la-m5-p2',
        moduleId: 'la-m5',
        stepNumber: 2,
        title: 'Jacobian Matrix Evaluation',
        category: 'guided',
        prompt:
          'Let f(x₁, x₂) = (x₁ x₂²,  x₁² − x₂). Compute the (1, 2) entry Df(z)_{12} = ∂f₁/∂x₂ at z = (2, 3).',
        givenBullets: ['f₁(x₁, x₂) = x₁ x₂²', '∂f₁/∂x₂ = 2 x₁ x₂', 'z = (2, 3)'],
        formulaHint: 'Row 1 = ∇f₁^T, column 2 = partial derivative w.r.t. x₂.',
        inputLabel: 'Df(2, 3)_{12}',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 12,
          tolerance: 0.01,
          canonicalDisplay: '12',
          commonMistakes: [
            {
              value: 9,
              tolerance: 0.05,
              diagnosis: '9 is ∂f₁/∂x₁ = x₂² = Df_{11}, not Df_{12} = ∂f₁/∂x₂ = 2x₁x₂ = 12!',
            },
            {
              value: 4,
              tolerance: 0.05,
              diagnosis: '4 is ∂f₂/∂x₁ = 2x₁ = Df_{21} (transposed index!).',
            },
          ],
        },
        derivationSteps: [
          'Df(z)_{ij} = ∂f_i / ∂x_j.',
          'For i = 1, j = 2: ∂(x₁ x₂²)/∂x₂ = 2 x₁ x₂.',
          'At z = (2, 3): 2(2)(3) = 12.',
        ],
        takeaway: 'In the Jacobian Df(z), rows index output components f_i and columns index input variables x_j.',
      },
      {
        id: 'la-m5-p3',
        moduleId: 'la-m5',
        stepNumber: 3,
        title: 'VMLS Redox Chemical Balancing (Cr₂O₇²⁻ + Fe²⁺)',
        category: 'case-study',
        caseStudyTitle: 'VMLS Ch. 8 Redox Charge & Atom Balance',
        prompt:
          'In the VMLS redox reaction a₁ Cr₂O₇²⁻ + a₂ Fe²⁺ + a₃ H⁺ → b₁ Cr³⁺ + b₂ Fe³⁺ + b₃ H₂O, setting a₁ = 1 forces b₁ = 2 (Cr), b₃ = 7 (O), a₃ = 14 (H), and a₂ = b₂ (Fe). Using electric charge conservation, find a₂.',
        givenBullets: [
          'Reactant charge = 1(−2) + a₂(+2) + 14(+1) = 12 + 2a₂',
          'Product charge = 2(+3) + b₂(+3) + 7(0) = 6 + 3a₂ (since b₂ = a₂)',
        ],
        formulaHint: 'Set reactant charge equal to product charge: 12 + 2a₂ = 6 + 3a₂.',
        inputLabel: 'Coefficient a₂ (for Fe²⁺)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 6,
          tolerance: 0.01,
          canonicalDisplay: '6  (Cr₂O₇²⁻ + 6 Fe²⁺ + 14 H⁺ → 2 Cr³⁺ + 6 Fe³⁺ + 7 H₂O)',
          commonMistakes: [
            {
              value: 3,
              tolerance: 0.05,
              diagnosis: 'Check the Cr charge: 2 Cr³⁺ gives +6, and Cr₂O₇²⁻ has −2 plus 14 H⁺ (+14) = +12; 12 − 6 = 6.',
            },
          ],
        },
        derivationSteps: [
          'From Cr, O, H, Fe atom balances with a₁ = 1: b₁ = 2, b₃ = 7, a₃ = 14, b₂ = a₂.',
          'Charge balance: −2 + 2a₂ + 14 = 6 + 3a₂ ⇒ 12 + 2a₂ = 6 + 3a₂.',
          'Solve: a₂ = 6.',
        ],
        takeaway: 'Including electric charge as an extra row of [R  −P] turns redox balancing into a clean square linear system.',
      },
    ],
    traps: [
      {
        id: 'la-m5-t1',
        moduleId: 'la-m5',
        title: 'Square System ≠ Automatic Unique Solution',
        statement:
          'You have a square linear system Ax = b with m = n = 4 equations and 4 unknowns. Which statement is ALWAYS true?',
        choices: [
          { id: 'a', label: 'It always has a unique solution' },
          { id: 'b', label: 'It has a unique solution if and only if the columns of A are linearly independent' },
          { id: 'c', label: 'It can never have infinitely many solutions' },
          { id: 'd', label: 'It is always over-determined' },
        ],
        correctChoiceId: 'b',
        explanation:
          'A square system can have 0, 1, or ∞ solutions. It has a unique solution for every b iff A is invertible (linearly independent columns).',
        examRule: 'm = n is necessary for a unique solution for all b, NOT sufficient—check column independence!',
      },
      {
        id: 'la-m5-t2',
        moduleId: 'la-m5',
        title: 'Why Chemical Balancing Needs a₁ = 1',
        statement:
          'Why do we append the extra equation a₁ = 1 to the homogeneous balance system [R  −P][a; b] = 0?',
        choices: [
          { id: 'a', label: 'Because chemical reactions always consume 1 mole' },
          { id: 'b', label: 'To eliminate the trivial zero solution and fix the arbitrary positive scale factor' },
          { id: 'c', label: 'To make the matrix diagonal' },
          { id: 'd', label: 'Because mass is not conserved otherwise' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Any scalar multiple of a balanced equation is also balanced, and (a, b) = 0 trivially satisfies [R −P][a; b] = 0. Setting a₁ = 1 fixes the scale.',
        examRule: 'Homogeneous systems Ax = 0 always admit x = 0; pin one variable to normalize.',
      },
    ],
  },
  {
    id: 'la-m6',
    number: 6,
    weekLabel: 'Ch. 9 · Dynamical Systems',
    title: 'Linear Dynamical Systems: Leslie Population & SIRD Epidemics',
    shortTitle: 'Linear Dynamical Systems',
    summary:
      'Propagate discrete-time state vectors x_{t+1} = A x_t + B u_t + c, augment K-Markov / AR models into state-space form, and analyze Leslie population and SIRD epidemic matrices.',
    textbookRef: 'Boyd & Vandenberghe VMLS Ch. 9 (Slides 6: Linear Dynamical System)',
    bilingualTerms: [
      { en: 'State transition / dynamics matrix', id: 'Matriks dinamika / transisi keadaan' },
      { en: 'Time-invariant system', id: 'Sistem tak-ubah waktu (time-invariant)' },
      { en: 'Leslie population matrix', id: 'Matriks populasi Leslie' },
      { en: 'Epidemic compartment model (SIRD)', id: 'Model kompartemen epidemi (SIRD)' },
    ],
    visualizerKind: 'la-matrix-dynamics',
    formulas: [
      {
        id: 'la-m6-f1',
        label: 'Time-Invariant Linear Dynamical System',
        expression: 'x_{t+1} = A x_t   ⇒   x_t = A^t x_0',
        note: 'State x_t ∈ R^n evolves recursively from initial state x_0.',
      },
      {
        id: 'la-m6-f2',
        label: 'LDS with Input & Offset',
        expression: 'x_{t+1} = A_t x_t + B_t u_t + c_t',
        note: 'u_t ∈ R^m is the control/input vector, B_t is the input matrix, c_t is the offset.',
      },
      {
        id: 'la-m6-f3',
        label: 'K-Markov State Augmentation',
        expression: 'z_t = (x_t, x_{t−1}, …, x_{t−K+1})  ⇒  z_{t+1} = Ã z_t',
        note: 'Stacks K lagged states so a K-th order recursion becomes a 1st-order LDS.',
      },
      {
        id: 'la-m6-f4',
        label: 'Leslie Population Dynamics Matrix',
        expression: '(x_{t+1})_1 = b^T x_t,   (x_{t+1})_{i+1} = (1 − d_i)(x_t)_i',
        note: 'Top row holds birth rates b_i; subdiagonal holds survival fractions 1 − d_i.',
      },
      {
        id: 'la-m6-f5',
        label: '4-State SIRD Epidemic Matrix',
        expression: 'x_t = (S_t, I_t, R_t, D_t)^T,   1^T A = 1^T  (each column sums to 1)',
        note: 'Total population 1^T x_t is conserved at every step because every column of A sums to 1.',
      },
    ],
    problems: [
      {
        id: 'la-m6-p1',
        moduleId: 'la-m6',
        stepNumber: 1,
        title: 'Two-Step Autonomous LDS Propagation',
        category: 'guided',
        prompt:
          'A time-invariant system has A = [[0.8, 0.2], [0.1, 0.9]] and initial state x₀ = (100, 0). Compute the first state component (x₂)₁ after two steps (x₂ = A² x₀).',
        givenBullets: ['x₀ = (100, 0)', 'x₁ = A x₀ = (80, 10)', 'x₂ = A x₁'],
        formulaHint: 'First compute x₁ = A x₀, then (x₂)₁ = 0.8 (x₁)₁ + 0.2 (x₁)₂.',
        inputLabel: '(x₂)₁',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 66,
          tolerance: 0.05,
          canonicalDisplay: '66',
          commonMistakes: [
            {
              value: 64,
              tolerance: 0.1,
              diagnosis: 'You computed 0.8² × 100 = 64 and forgot the return flow 0.2 × (x₁)₂ = 0.2 × 10 = 2!',
            },
          ],
        },
        derivationSteps: [
          'Step 1: x₁ = (0.8×100 + 0.2×0, 0.1×100 + 0.9×0) = (80, 10).',
          'Step 2: (x₂)₁ = 0.8(80) + 0.2(10) = 64 + 2 = 66.',
        ],
        checkpoints: [
          {
            id: 'la-m6-p1-s1',
            label: 'First component after step 1: (x₁)₁ = 0.8(100) + 0.2(0)',
            placeholder: 'e.g. 80',
            expected: 80,
            tolerance: 0.05,
            hint: 'Multiply row 1 of A by x₀ = (100, 0): 0.8(100) + 0.2(0) = 80.',
          },
          {
            id: 'la-m6-p1-s2',
            label: 'Second component after step 1: (x₁)₂ = 0.1(100) + 0.9(0)',
            placeholder: 'e.g. 10',
            expected: 10,
            tolerance: 0.05,
            hint: 'Multiply row 2 of A by x₀ = (100, 0): 0.1(100) + 0.9(0) = 10.',
          },
          {
            id: 'la-m6-p1-s3',
            label: 'First component after step 2: (x₂)₁ = 0.8(x₁)₁ + 0.2(x₁)₂',
            placeholder: 'e.g. 0.8*80 + 0.2*10',
            expected: 66,
            tolerance: 0.05,
            hint: 'Compute 0.8(80) + 0.2(10) = 64 + 2 = 66.',
          },
        ],
        takeaway: 'Never raise individual matrix entries to the t-th power—always multiply the full state vector recursively.',
      },
      {
        id: 'la-m6-p2',
        moduleId: 'la-m6',
        stepNumber: 2,
        title: 'Leslie Population Age-Distribution Step',
        category: 'guided',
        prompt:
          'A 2-age-group population has birth-rate row b = (0.2, 1.5), survival rate 1 − d₁ = 0.8 from age 1 to age 2, and current population x_t = (100, 40). Compute next year’s total population 1^T x_{t+1}.',
        givenBullets: ['A = [[0.2, 1.5], [0.8, 0]]', 'x_t = (100, 40)'],
        formulaHint: 'Newborns = b^T x_t; survivors to age 2 = 0.8 × (x_t)₁; sum both.',
        inputLabel: 'Total population 1^T x_{t+1}',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 160,
          tolerance: 0.1,
          canonicalDisplay: '160  (x_{t+1} = (80, 80))',
          commonMistakes: [
            {
              value: 80,
              tolerance: 0.1,
              diagnosis: '80 is only the newborns (or only the survivors)—total population sums both age groups: 80 + 80 = 160.',
            },
          ],
        },
        derivationSteps: [
          'Age 1 (newborns): 0.2(100) + 1.5(40) = 20 + 60 = 80.',
          'Age 2 (survivors from age 1): 0.8(100) = 80.',
          'Total population = 80 + 80 = 160.',
        ],
        takeaway: 'The Leslie matrix encodes fertility in row 1 and survival along the first subdiagonal.',
      },
      {
        id: 'la-m6-p3',
        moduleId: 'la-m6',
        stepNumber: 3,
        title: 'VMLS 4-State SIRD Epidemic Transition',
        category: 'case-study',
        caseStudyTitle: 'VMLS Ch. 9 Epidemic Dynamics',
        prompt:
          'In the VMLS SIRD model, each day 5% of Susceptible become Infected, 10% of Infected Recover, 1% of Infected Die, and 1% of Recovered become Susceptible again. Starting at x₀ = (0.80, 0.20, 0, 0), compute the Infected fraction I₁ after 1 day.',
        givenBullets: [
          'From S: 0.05 × S₀ = 0.05 × 0.80 = 0.04 newly infected',
          'From I: (1 − 0.10 − 0.01) × I₀ = 0.89 × 0.20 remaining infected',
        ],
        formulaHint: 'I₁ = 0.05 S₀ + 0.89 I₀.',
        inputLabel: 'Infected fraction I₁',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 0.218,
          tolerance: 0.002,
          canonicalDisplay: '0.218 (21.8%)',
          commonMistakes: [
            {
              value: 0.178,
              tolerance: 0.005,
              diagnosis: 'You kept 0.89 × 0.20 = 0.178 and forgot the 0.05 × 0.80 = 0.04 newly infected from S₀!',
            },
          ],
        },
        derivationSteps: [
          'Remaining infected: (1 − 0.10 − 0.01) × 0.20 = 0.89 × 0.20 = 0.178.',
          'Newly infected from S: 0.05 × 0.80 = 0.040.',
          'Total I₁ = 0.178 + 0.040 = 0.218.',
        ],
        takeaway: 'In column-stochastic compartment models (x_{t+1} = A x_t), column j specifies where fraction j moves next.',
      },
    ],
    traps: [
      {
        id: 'la-m6-t1',
        moduleId: 'la-m6',
        title: 'Column-Sum vs Row-Sum Conservation in LDS',
        statement:
          'In a population-conserving column-vector LDS x_{t+1} = A x_t (like SIRD), which property must A satisfy so that 1^T x_{t+1} = 1^T x_t for every x_t?',
        choices: [
          { id: 'a', label: 'Every row of A sums to 1' },
          { id: 'b', label: 'Every column of A sums to 1 (1^T A = 1^T)' },
          { id: 'c', label: 'A must be symmetric' },
          { id: 'd', label: 'det(A) = 1' },
        ],
        correctChoiceId: 'b',
        explanation:
          '1^T x_{t+1} = (1^T A) x_t equals 1^T x_t for all x_t iff 1^T A = 1^T, meaning every COLUMN of A sums to 1.',
        examRule: 'Column vector update x_{t+1} = A x_t conserves total mass iff every COLUMN of A sums to 1.',
      },
      {
        id: 'la-m6-t2',
        moduleId: 'la-m6',
        title: '2nd-Order AR Model State Dimension',
        statement:
          'A scalar time series follows y_{t+1} = 0.6 y_t − 0.2 y_{t−1}. What is the minimum state dimension n needed to write this as a 1st-order LDS z_{t+1} = A z_t?',
        choices: [
          { id: 'a', label: 'n = 1' },
          { id: 'b', label: 'n = 2, with z_t = (y_t, y_{t−1})' },
          { id: 'c', label: 'n = 3' },
          { id: 'd', label: 'Cannot be written as a 1st-order LDS' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Stacking z_t = (y_t, y_{t−1}) gives z_{t+1} = [[0.6, −0.2], [1, 0]] z_t, a 2-state 1st-order LDS.',
        examRule: 'A K-Markov / AR(K) recursion on R^d becomes a 1st-order LDS on R^{Kd} via state augmentation.',
      },
    ],
  },
  {
    id: 'la-m7',
    number: 7,
    weekLabel: 'Ch. 12 · Least Squares',
    title: 'Least Squares, Normal Equations, Pseudo-Inverse & QR',
    shortTitle: 'Least Squares & QR',
    summary:
      'Minimize ‖Ax − b‖² for over-determined tall matrices, verify residual orthogonality A^T(A x̂ − b) = 0, solve via normal equations (A^T A)x̂ = A^T b or QR (2mn² flops), and check column independence.',
    textbookRef: 'Boyd & Vandenberghe VMLS Ch. 12 (Slides W9: Least Squares)',
    bilingualTerms: [
      { en: 'Least squares solution', id: 'Solusi kuadrat terkecil (least squares)' },
      { en: 'Normal equations', id: 'Persamaan normal' },
      { en: 'Residual vector', id: 'Vektor residu' },
      { en: 'Pseudo-inverse', id: 'Invers semu (pseudo-inverse)' },
    ],
    visualizerKind: 'la-ls-regularization',
    formulas: [
      {
        id: 'la-m7-f1',
        label: 'Least Squares Problem & Residual',
        expression: 'minimize  ‖Ax − b‖² = ‖r‖²,   r = Ax − b   (A ∈ R^{m×n}, m ≥ n)',
        note: 'Finds x̂ whose image A x̂ ∈ range(A) is closest to b.',
      },
      {
        id: 'la-m7-f2',
        label: 'Orthogonality of Optimal Residual',
        expression: 'A^T (A x̂ − b) = 0   ⟺   r̂ ⊥ range(A)',
        note: 'Pythagorean proof: ‖Ax − b‖² = ‖A x̂ − b‖² + ‖A(x − x̂)‖².',
      },
      {
        id: 'la-m7-f3',
        label: 'Normal Equations & Left Pseudo-Inverse',
        expression: '(A^T A) x̂ = A^T b   ⇒   x̂ = (A^T A)^{-1} A^T b = A^† b',
        note: 'Valid iff A has linearly independent columns (so A^T A is invertible); A^† A = I.',
      },
      {
        id: 'la-m7-f4',
        label: 'QR Factorization Algorithm & Flops',
        expression: 'A = QR  (Q^T Q = I, R upper triangular)  ⇒  R x̂ = Q^T b,   cost: 2mn² flops',
        note: 'Numerically far more stable than forming A^T A explicitly.',
      },
      {
        id: 'la-m7-f5',
        label: 'Row-Block Gram Sum',
        expression: 'A^T A = Σ_{i=1}^m a_i a_i^T,   A^T b = Σ_{i=1}^m b_i a_i',
        note: 'Useful for streaming / large-m datasets where A has rows a_i^T.',
      },
    ],
    problems: [
      {
        id: 'la-m7-p1',
        moduleId: 'la-m7',
        stepNumber: 1,
        title: 'VMLS Classic 3×2 Least Squares Solution',
        category: 'guided',
        prompt:
          'For the VMLS Ch. 12 benchmark A = [[2, 0], [−1, 1], [0, 2]] and b = (1, 0, −1), form the normal equations (A^T A)x̂ = A^T b and compute x̂₁ (round to 3 decimals).',
        givenBullets: [
          'A^T A = [[5, −1], [−1, 5]]',
          'A^T b = (2, −2)',
        ],
        formulaHint: 'Solve 5x̂₁ − x̂₂ = 2 and −x̂₁ + 5x̂₂ = −2.',
        inputLabel: 'First entry x̂₁',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 1 / 3,
          tolerance: 0.005,
          canonicalDisplay: '1/3 ≈ 0.333  (x̂ = (1/3, −1/3))',
          commonMistakes: [
            {
              value: 0.5,
              tolerance: 0.01,
              diagnosis: '0.5 solves only equation 1 (2x₁ = 1), ignoring the coupling in row 2 (−x₁ + x₂ = 0).',
            },
          ],
        },
        derivationSteps: [
          'Compute A^T A = [[4+1+0, 0−1+0], [0−1+0, 0+1+4]] = [[5, −1], [−1, 5]].',
          'Compute A^T b = (2(1) − 1(0) + 0, 0 + 1(0) + 2(−1)) = (2, −2).',
          'By symmetry x̂₂ = −x̂₁, so 6x̂₁ = 2 ⇒ x̂₁ = 1/3, x̂₂ = −1/3.',
        ],
        takeaway: 'Always verify A^T(A x̂ − b) = 0 after solving normal equations.',
      },
      {
        id: 'la-m7-p2',
        moduleId: 'la-m7',
        stepNumber: 2,
        title: 'Minimum Squared Residual ‖A x̂ − b‖²',
        category: 'guided',
        prompt:
          'Continuing the VMLS 3×2 example A = [[2, 0], [−1, 1], [0, 2]], b = (1, 0, −1) with x̂ = (1/3, −1/3), compute the minimum squared residual ‖A x̂ − b‖².',
        givenBullets: ['A x̂ = (2/3, −2/3, −2/3)', 'b = (1, 0, −1)', 'r̂ = A x̂ − b = (−1/3, −2/3, 1/3)'],
        formulaHint: '‖r̂‖² = r̂₁² + r̂₂² + r̂₃².',
        inputLabel: 'Minimum ‖A x̂ − b‖²',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 2 / 3,
          tolerance: 0.005,
          canonicalDisplay: '2/3 ≈ 0.667',
          commonMistakes: [
            {
              value: 0.816,
              tolerance: 0.01,
              diagnosis: '√(2/3) ≈ 0.816 is ‖r̂‖, not the squared residual ‖r̂‖² = 2/3.',
            },
          ],
        },
        derivationSteps: [
          'Residual r̂ = A x̂ − b = (2/3 − 1, −2/3 − 0, −2/3 + 1) = (−1/3, −2/3, 1/3).',
          'Check orthogonality: A^T r̂ = (2(−1/3) − (−2/3), −2/3 + 2(1/3)) = (0, 0).',
          '‖r̂‖² = 1/9 + 4/9 + 1/9 = 6/9 = 2/3.',
        ],
        takeaway: 'Every other x ∈ R² yields ‖Ax − b‖² > 2/3 because ‖Ax − b‖² = 2/3 + ‖A(x − x̂)‖².',
      },
      {
        id: 'la-m7-p3',
        moduleId: 'la-m7',
        stepNumber: 3,
        title: 'QR Least Squares Complexity',
        category: 'guided',
        prompt:
          'A tall matrix A ∈ R^{m×n} has m = 1,000 rows and n = 50 columns. Estimate the flop count of solving Least Squares via QR factorization (2mn²) in Mflops.',
        givenBullets: ['m = 1,000, n = 50', 'Cost ≈ 2mn² flops', '1 Mflop = 10^6 flops'],
        formulaHint: '2 × 1000 × 50² = 2 × 1000 × 2500.',
        inputLabel: 'Mflops',
        inputPlaceholder: 'Enter your answer',
        unitHint: 'Mflops',
        answerSpec: {
          kind: 'numeric',
          expected: 5,
          tolerance: 0.05,
          canonicalDisplay: '5 Mflops',
          commonMistakes: [
            {
              value: 100,
              tolerance: 0.5,
              diagnosis: 'You computed 2m²n instead of 2mn²! QR scales linearly in m and quadratically in n.',
            },
          ],
        },
        derivationSteps: [
          'QR factorization of an m × n matrix costs ~2mn² flops.',
          '2 × 1000 × 50² = 5,000,000 flops = 5 Mflops.',
        ],
        takeaway: 'Because QR is linear in m and quadratic in n (2mn²), fitting 100,000 samples with 50 features takes milliseconds.',
      },
      {
        id: 'la-m7-p4',
        moduleId: 'la-m7',
        stepNumber: 4,
        title: '1D Illumination Intensity Scaling',
        category: 'case-study',
        caseStudyTitle: 'VMLS Ch. 12 Illumination Design',
        prompt:
          'A single lamp produces pixel illumination vector a = (1, 2, 2) per unit power x, and the target uniform illumination is b = (3, 3, 3). Find the least-squares optimal lamp power x̂.',
        givenBullets: ['a = (1, 2, 2) ⇒ a^T a = 9', 'b = (3, 3, 3) ⇒ a^T b = 15'],
        formulaHint: 'For 1 column, x̂ = (a^T b) / (a^T a).',
        inputLabel: 'Optimal lamp power x̂',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 5 / 3,
          tolerance: 0.01,
          canonicalDisplay: '5/3 ≈ 1.667',
          commonMistakes: [
            {
              value: 1.8,
              tolerance: 0.02,
              diagnosis: '1.8 is avg(b)/avg(a) = 3 / (5/3), not (a^T b)/(a^T a) = 15/9 = 5/3.',
            },
          ],
        },
        derivationSteps: [
          'a^T a = 1² + 2² + 2² = 9.',
          'a^T b = 1(3) + 2(3) + 2(3) = 15.',
          'x̂ = 15 / 9 = 5/3 ≈ 1.667.',
        ],
        takeaway: '1D least squares is orthogonal projection of b onto the line spanned by a: x̂ = (a^T b)/‖a‖².',
      },
    ],
    traps: [
      {
        id: 'la-m7-t1',
        moduleId: 'la-m7',
        title: 'When Is A^T A Invertible?',
        statement:
          'For a tall matrix A ∈ R^{m×n} (m > n), when is the Gram matrix A^T A guaranteed to be invertible?',
        choices: [
          { id: 'a', label: 'Always, because m > n' },
          { id: 'b', label: 'If and only if the columns of A are linearly independent' },
          { id: 'c', label: 'If and only if the rows of A are linearly independent' },
          { id: 'd', label: 'Only when A has no zero entries' },
        ],
        correctChoiceId: 'b',
        explanation:
          'A^T A x = 0 ⇔ ‖Ax‖² = 0 ⇔ Ax = 0. Thus A^T A is invertible iff Ax = 0 implies x = 0, i.e., A has linearly independent columns.',
        examRule: 'Tall (m ≥ n) is necessary, NOT sufficient—columns of A must be linearly independent!',
      },
      {
        id: 'la-m7-t2',
        moduleId: 'la-m7',
        title: 'Left Pseudo-Inverse Identity',
        statement:
          'For a tall matrix A ∈ R^{m×n} (m > n) with independent columns and A^† = (A^T A)^{-1} A^T, which identity holds?',
        choices: [
          { id: 'a', label: 'A A^† = I_m' },
          { id: 'b', label: 'A^† A = I_n, while A A^† is the orthogonal projection onto range(A)' },
          { id: 'c', label: 'Both A^† A = I_n and A A^† = I_m' },
          { id: 'd', label: 'A^† = A^T always' },
        ],
        correctChoiceId: 'b',
        explanation:
          'A^† A = (A^T A)^{-1}(A^T A) = I_n (left inverse). Meanwhile A A^† is m × m with rank n < m, so it CANNOT equal I_m.',
        examRule: 'Tall A has a LEFT inverse A^† A = I; wide C has a RIGHT inverse C C^† = I.',
      },
    ],
  },
];
