import type { MathModuleSpec } from '../../../types/course.ts';

export const ENG_MATH_MODULES_5_TO_8: readonly MathModuleSpec[] = [
  {
    id: 'em-m5',
    number: 5,
    weekLabel: 'Week 5 · Kreyszig 7.9',
    title: 'Weighted Inner Product Spaces (RHKD) & Linear Transformations',
    shortTitle: 'Weighted RHKD & Maps',
    summary:
      'Verify weighted inner product axioms (RHKD), compute weighted norms, angles, and orthogonal vectors, test linearity of transformations T: Rⁿ → Rᵐ, and construct standard representation matrices from basis images.',
    textbookRef: 'Kreyszig 10th Ed. Ch. 7.9 · Anton Ch. 6.1–6.2, 8.1 · MA2072 Week 5',
    bilingualTerms: [
      { en: 'Inner Product Space (IPS)', id: 'Ruang Hasil Kali Dalam (RHKD)' },
      { en: 'Weighted Euclidean inner product', id: 'Hasil kali dalam berbobot' },
      { en: 'Linear transformation', id: 'Transformasi linear' },
      { en: 'Standard matrix representation', id: 'Matriks penyajian' },
    ],
    visualizerKind: 'em-eigen-transform',
    formulas: [
      {
        id: 'em-m5-f1',
        label: 'Four Inner Product Axioms (RHKD)',
        expression: '⟨u, v⟩ = ⟨v, u⟩;  ⟨u+v, w⟩ = ⟨u,w⟩+⟨v,w⟩;  ⟨ku, v⟩ = k⟨u,v⟩;  ⟨u,u⟩ ≥ 0 (= 0 ⟺ u=0)',
        note: 'Weighted sum Σ w_i u_i v_i is an inner product iff every weight w_i > 0.',
      },
      {
        id: 'em-m5-f2',
        label: 'Weighted Norm, Distance & Orthogonality',
        expression: '‖u‖ = √⟨u, u⟩,   cos θ = ⟨u, v⟩ / (‖u‖ ‖v‖),   u ⊥ v ⟺ ⟨u, v⟩ = 0',
        note: 'Two vectors orthogonal under one RHKD need NOT be orthogonal under Euclidean dot product.',
      },
      {
        id: 'em-m5-f3',
        label: 'Linear Transformation Matrix Representation',
        expression: 'T(x) = Ax   where   A = [ T(e_1)  T(e_2)  ···  T(e_n) ]',
        note: 'If images are given on a non-standard basis {v_i}, express e_j as combinations of v_i first.',
      },
      {
        id: 'em-m5-f4',
        label: 'Non-Standard Basis Matrix Conversion',
        expression: 'T(v_i) = w_i  ⇒  A [v_1 ··· v_n] = [w_1 ··· w_n]  ⇒  A = W V⁻¹',
        note: 'Or row-reduce [V | x] to write any target x in terms of {v_i} and apply linearity.',
      },
    ],
    problems: [
      {
        id: 'em-m5-p1',
        moduleId: 'em-m5',
        stepNumber: 1,
        title: 'Vector Norm Under Weighted RHKD (MA2072 UTS)',
        category: 'guided',
        prompt:
          'On R² equipped with the weighted inner product ⟨u, v⟩ = 2u₁v₁ + 4u₂v₂, compute the weighted norm ‖w‖ of vector w = (2, −1)ᵀ.',
        givenBullets: [
          '⟨u, v⟩ = 2u₁v₁ + 4u₂v₂',
          'w = (2, −1)ᵀ',
        ],
        formulaHint: 'Compute ⟨w, w⟩ = 2(2)² + 4(−1)² first, then take the square root.',
        inputLabel: 'Weighted norm ‖w‖',
        inputPlaceholder: 'Enter decimal or sqrt(k)',
        answerSpec: {
          kind: 'numeric',
          expected: Math.sqrt(12),
          tolerance: 0.01,
          canonicalDisplay: '√12 = 2√3 ≈ 3.464',
          commonMistakes: [
            {
              value: Math.sqrt(5),
              tolerance: 0.02,
              diagnosis: 'Used Euclidean norm √(2² + (−1)²) = √5 instead of the weighted inner product.',
            },
            {
              value: 12,
              tolerance: 0.05,
              diagnosis: '12 is ‖w‖² = ⟨w, w⟩; remember to take the square root!',
            },
          ],
        },
        derivationSteps: [
          'Evaluate ⟨w, w⟩ = 2(2)(2) + 4(−1)(−1) = 8 + 4 = 12.',
          'Take the square root: ‖w‖ = √12 = 2√3 ≈ 3.464.',
        ],
        checkpoints: [
          {
            id: 'em-m5-p1-s1',
            label: 'Weighted inner product ⟨w, w⟩ = 2(2)² + 4(−1)²',
            placeholder: 'e.g. 2*4 + 4*1',
            expected: 12,
            tolerance: 0.01,
            hint: 'Compute 2(2)² + 4(−1)² = 8 + 4 = 12.',
          },
          {
            id: 'em-m5-p1-s2',
            label: 'Weighted norm ‖w‖ = √⟨w, w⟩',
            placeholder: 'e.g. sqrt(12)',
            expected: Math.sqrt(12),
            tolerance: 0.01,
            hint: 'Take the square root of 12: √12 ≈ 3.464.',
          },
        ],
        takeaway: 'Every weighted inner product induces its own stretched length and unit circle (an ellipse).',
      },
      {
        id: 'em-m5-p2',
        moduleId: 'em-m5',
        stepNumber: 2,
        title: 'Weighted Orthogonality Parameter (Kuis 1)',
        category: 'guided',
        prompt:
          'On R³ with weighted inner product ⟨u, v⟩ = u₁v₁ + (1/3)u₂v₂ + (1/9)u₃v₃, vectors u = (k, k, 1)ᵀ and v = (k, 9, 18)ᵀ are orthogonal. Find the LARGER of the two values of k.',
        givenBullets: [
          '⟨u, v⟩ = u₁v₁ + (1/3)u₂v₂ + (1/9)u₃v₃ = 0',
          'u = (k, k, 1)ᵀ,   v = (k, 9, 18)ᵀ',
        ],
        formulaHint: 'Set ⟨u, v⟩ = k² + 3k + 2 = 0 and solve the quadratic.',
        inputLabel: 'Larger value of k',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: -1,
          tolerance: 0.01,
          canonicalDisplay: 'k = −1 (roots are −2 and −1)',
          commonMistakes: [
            {
              value: -2,
              tolerance: 0.05,
              diagnosis: '−2 is the smaller root of (k + 1)(k + 2) = 0; enter the larger root −1.',
            },
          ],
        },
        derivationSteps: [
          '⟨u, v⟩ = k·k + (1/3)(k)(9) + (1/9)(1)(18) = k² + 3k + 2.',
          'Set k² + 3k + 2 = (k + 1)(k + 2) = 0 ⇒ k = −2 or k = −1.',
          'The larger root is k = −1.',
        ],
        takeaway: 'Orthogonality always means ⟨u, v⟩ = 0 using the space’s specified inner product.',
      },
      {
        id: 'em-m5-p3',
        moduleId: 'em-m5',
        stepNumber: 3,
        title: 'Linear Map Image via Non-Standard Basis (MA2072 UTS)',
        category: 'case-study',
        caseStudyTitle: 'Constructing T(x) Without Standard Basis Inputs',
        prompt:
          'A linear transformation T: R² → R³ satisfies T((1, −2)ᵀ) = (7, 2, 11)ᵀ and T((0, 1)ᵀ) = (10, 5, 5)ᵀ. Compute the FIRST component of T((−2, 5)ᵀ).',
        givenBullets: [
          'T((1, −2)ᵀ) = (7, 2, 11)ᵀ',
          'T((0, 1)ᵀ) = (10, 5, 5)ᵀ',
        ],
        formulaHint: 'Write (−2, 5)ᵀ = α(1, −2)ᵀ + β(0, 1)ᵀ (or recover T(e₁) = T((1,−2)ᵀ) + 2T((0,1)ᵀ) first).',
        inputLabel: 'First component of T((−2, 5)ᵀ)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: -4,
          tolerance: 0.01,
          canonicalDisplay: '−4 (full output (−4, 1, −17)ᵀ)',
          commonMistakes: [
            {
              value: 36,
              tolerance: 0.1,
              diagnosis: 'Did not recover T(e₁) first! You cannot use T((1, −2)ᵀ) as column 1 of A directly.',
            },
          ],
        },
        derivationSteps: [
          'Since (1, 0)ᵀ = (1, −2)ᵀ + 2(0, 1)ᵀ, linearity gives T(e₁) = (7, 2, 11)ᵀ + 2(10, 5, 5)ᵀ = (27, 12, 21)ᵀ.',
          'Then T((−2, 5)ᵀ) = −2(27, 12, 21)ᵀ + 5(10, 5, 5)ᵀ = (−4, 1, −17)ᵀ.',
          'The first component is −4.',
        ],
        takeaway: 'Never plug non-standard basis images directly into columns of A; convert to standard basis eᵢ or express x in the given basis.',
      },
    ],
    traps: [
      {
        id: 'em-m5-t1',
        moduleId: 'em-m5',
        title: 'Positivity Axiom in Weighted Inner Products',
        statement:
          'Which bilinear form on R³ fails to be a valid inner product (RHKD)?',
        choices: [
          { id: 'a', label: '⟨u, v⟩ = 9u₁v₁ + 4u₂v₂ + u₃v₃' },
          { id: 'b', label: '⟨u, v⟩ = u₁v₁ + (1/4)u₂v₂ + (1/9)u₃v₃' },
          { id: 'c', label: '⟨u, v⟩ = u₁v₁ − u₂v₂ + u₃v₃' },
          { id: 'd', label: '⟨u, v⟩ = 2u₁v₁ + 5u₂v₂ + 3u₃v₃' },
        ],
        correctChoiceId: 'c',
        explanation:
          'With weight −1 on the second term, u = (0, 1, 0) gives ⟨u, u⟩ = −1 < 0, violating positivity ⟨u, u⟩ ≥ 0.',
        examRule: 'Every coefficient w_i in ⟨u, v⟩ = Σ w_i u_i v_i must be strictly positive (w_i > 0).',
      },
      {
        id: 'em-m5-t2',
        moduleId: 'em-m5',
        title: 'Columns of Representation Matrix A',
        statement:
          'Given T(v₁) = w₁ and T(v₂) = w₂ for a non-standard basis {v₁, v₂} of R², why is A = [w₁  w₂] usually WRONG for T(x) = Ax?',
        choices: [
          { id: 'a', label: 'Because columns of A must be T(e₁) and T(e₂), not T(v₁) and T(v₂)' },
          { id: 'b', label: 'Because linear maps require transpose matrices' },
          { id: 'c', label: 'Because w₁ and w₂ must be unit vectors' },
          { id: 'd', label: 'Because A is always symmetric' },
        ],
        correctChoiceId: 'a',
        explanation:
          'In standard coordinates, Ax = x₁A(:,1) + x₂A(:,2) evaluates T(x₁e₁ + x₂e₂), so columns of A MUST be T(e₁) and T(e₂).',
        examRule: 'Standard matrix A always has columns T(e₁), T(e₂), …, T(eₙ).',
      },
    ],
  },
  {
    id: 'em-m6',
    number: 6,
    weekLabel: 'Week 6 · Kreyszig 8.1, 8.4',
    title: 'Eigenvalues, Eigenvectors, Shifts & Matrix Diagonalization',
    shortTitle: 'Eigen & Diagonalization',
    summary:
      'Solve characteristic equations det(λI − A) = 0, compute eigenspace bases, apply eigenvalue shift/inverse theorems (A + sI, A⁻¹), diagonalize A = PDP⁻¹ for fast high powers Aⁿ, and tune eigen-systems to satisfy stability and spectral design specs.',
    textbookRef: 'Kreyszig 10th Ed. Ch. 8.1, 8.4 · Anton Ch. 5.1–5.2 · MA2072 Week 6',
    bilingualTerms: [
      { en: 'Eigenvalue / Eigenvector', id: 'Nilai eigen / Vektor eigen' },
      { en: 'Characteristic equation', id: 'Persamaan karakteristik' },
      { en: 'Eigenspace', id: 'Ruang eigen' },
      { en: 'Diagonalization', id: 'Diagonalisasi matriks' },
    ],
    visualizerKind: 'em-eigen-transform',
    formulas: [
      {
        id: 'em-m6-f1',
        label: 'Eigenvalue Equation & Characteristic Polynomial',
        expression: 'Ax = λx  (x ≠ 0)   ⟺   (λI − A)x = 0   ⇒   det(λI − A) = 0',
        note: 'For 2×2 matrices: λ² − tr(A)λ + det(A) = 0.',
      },
      {
        id: 'em-m6-f2',
        label: 'Spectral Shift & Inverse Theorems',
        expression: 'Ax = λx  ⇒  (A + sI)x = (λ + s)x,   A^k x = λ^k x,   A⁻¹x = (1/λ)x',
        note: 'All shifted and power matrices share the EXACT same eigenvectors x.',
      },
      {
        id: 'em-m6-f3',
        label: 'Diagonalization & Fast Matrix Powers',
        expression: 'P⁻¹ A P = D   ⟺   A = P D P⁻¹   ⇒   A^k = P D^k P⁻¹',
        note: 'Columns of P are n linearly independent eigenvectors matching the order of eigenvalues in D.',
      },
      {
        id: 'em-m6-f4',
        label: 'Diagonalizability Criterion',
        expression: 'A (n×n) is diagonalizable  ⟺  Σ_λ nullity(λI − A) = n',
        note: 'n distinct eigenvalues always suffice; repeated eigenvalues require full geometric multiplicity.',
      },
    ],
    problems: [
      {
        id: 'em-m6-p1',
        moduleId: 'em-m6',
        stepNumber: 1,
        title: 'Eigenvalues of a Shifted Matrix A + 2I (MA2072 UTS)',
        category: 'guided',
        prompt:
          'Given A = [[2, 1], [1, 2]], find the LARGEST eigenvalue of A + 2I.',
        givenBullets: [
          'A = [[2, 1], [1, 2]]',
          'Compute eigenvalues of A, then shift by +2I',
        ],
        formulaHint: 'Solve (λ − 2)² − 1 = 0 for eigenvalues of A, then add 2 to get eigenvalues of A + 2I.',
        inputLabel: 'Largest eigenvalue of A + 2I',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 5,
          tolerance: 0.01,
          canonicalDisplay: 'μ₁ = 5 (eigenvalues of A + 2I are 5 and 3)',
          commonMistakes: [
            {
              value: 3,
              tolerance: 0.05,
              diagnosis: '3 is the largest eigenvalue of A (or the smaller eigenvalue of A + 2I = 1 + 2). Add 2 to λ₁ = 3!',
            },
          ],
        },
        derivationSteps: [
          'det(λI − A) = (λ − 2)² − 1 = λ² − 4λ + 3 = (λ − 3)(λ − 1) = 0 ⇒ λ = 3, 1.',
          'Since (A + 2I)x = (λ + 2)x, the eigenvalues of A + 2I are 3 + 2 = 5 and 1 + 2 = 3.',
          'The largest eigenvalue is 5.',
        ],
        checkpoints: [
          {
            id: 'em-m6-p1-s1',
            label: 'Largest eigenvalue λ₁ of unshifted A = [[2, 1], [1, 2]]',
            placeholder: 'e.g. 3',
            expected: 3,
            tolerance: 0.01,
            hint: 'Solve (λ − 2)² − 1 = 0 ⇒ λ = 2 ± 1, so the largest eigenvalue of A is 3.',
          },
          {
            id: 'em-m6-p1-s2',
            label: 'Shifted largest eigenvalue μ₁ = λ₁ + 2 of A + 2I',
            placeholder: 'e.g. 3 + 2',
            expected: 5,
            tolerance: 0.01,
            hint: 'Adding 2I shifts every eigenvalue by +2: μ₁ = 3 + 2 = 5.',
          },
        ],
        takeaway: 'Adding sI shifts every eigenvalue by +s while leaving all eigenvectors unchanged.',
      },
      {
        id: 'em-m6-p2',
        moduleId: 'em-m6',
        stepNumber: 2,
        title: 'High Power A²⁰²⁵ via Diagonalization (MA2072 UTS)',
        category: 'guided',
        prompt:
          'A 2×2 matrix A has eigenpairs [λ₁ = 1, v₁ = (2, 1)ᵀ] and [λ₂ = −1, v₂ = (0, 1)ᵀ]. Using P = [[2, 0], [1, 1]] and A²⁰²⁵ = P D²⁰²⁵ P⁻¹, find the bottom-left entry (row 2, col 1) of A²⁰²⁵.',
        givenBullets: [
          'λ₁ = 1, v₁ = (2, 1)ᵀ',
          'λ₂ = −1, v₂ = (0, 1)ᵀ',
          'P = [[2, 0], [1, 1]]',
        ],
        formulaHint: 'Note (−1)²⁰²⁵ = −1, P⁻¹ = [[1/2, 0], [−1/2, 1]], and multiply P D²⁰²⁵ P⁻¹.',
        inputLabel: 'Entry (A²⁰²⁵)₂₁',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 1,
          tolerance: 0.01,
          canonicalDisplay: '1 (A²⁰²⁵ = [[1, 0], [1, −1]])',
          commonMistakes: [
            {
              value: -1,
              tolerance: 0.05,
              diagnosis: '−1 is entry (2, 2). Check row 2 of P D²⁰²⁵ = [1, −1] times col 1 of P⁻¹ = [1/2, −1/2]ᵀ.',
            },
            {
              value: 0,
              tolerance: 0.05,
              diagnosis: 'Note (−1)²⁰²⁵ = −1 (odd exponent), so 1(1/2) + (−1)(−1/2) = 1.',
            },
          ],
        },
        derivationSteps: [
          'P⁻¹ = [[1/2, 0], [−1/2, 1]] and D²⁰²⁵ = [[1²⁰²⁵, 0], [0, (−1)²⁰²⁵]] = [[1, 0], [0, −1]].',
          'P D²⁰²⁵ = [[2, 0], [1, −1]].',
          'Multiply by P⁻¹: entry (2, 1) = (1)(1/2) + (−1)(−1/2) = 1/2 + 1/2 = 1.',
        ],
        takeaway: 'Diagonalization turns computing A²⁰²⁵ into raising diagonal entries λᵢ²⁰²⁵ and two small matrix products.',
      },
      {
        id: 'em-m6-p3',
        moduleId: 'em-m6',
        stepNumber: 3,
        title: 'Dominant Growth Rate of a Leslie Matrix',
        category: 'case-study',
        caseStudyTitle: 'Asymptotic Population Growth via Eigenvalues',
        prompt:
          'A two-age-class Leslie population model has transition matrix L = [[0, 2], [0.5, 1.5]]. Find its dominant growth rate (the positive eigenvalue λ₁).',
        givenBullets: [
          'L = [[0, 2], [0.5, 1.5]]',
          'Characteristic equation: λ² − tr(L)λ + det(L) = 0',
        ],
        formulaHint: 'tr(L) = 1.5 and det(L) = −1, giving λ² − 1.5λ − 1 = 0.',
        inputLabel: 'Dominant eigenvalue λ₁',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 2,
          tolerance: 0.01,
          canonicalDisplay: 'λ₁ = 2 (other eigenvalue λ₂ = −0.5)',
          commonMistakes: [
            {
              value: 1.5,
              tolerance: 0.05,
              diagnosis: '1.5 is the trace (sum of eigenvalues), not the dominant eigenvalue.',
            },
          ],
        },
        derivationSteps: [
          'det(λI − L) = λ(λ − 1.5) − (2)(0.5) = λ² − 1.5λ − 1.',
          'Factor: (λ − 2)(λ + 0.5) = 0 ⇒ λ₁ = 2, λ₂ = −0.5.',
          'The dominant growth factor per generation is λ₁ = 2.',
        ],
        takeaway: 'Long-term growth of x_{t+1} = L x_t is governed by the dominant eigenvalue λ₁.',
      },
      {
        id: 'em-m6-p4',
        moduleId: 'em-m6',
        stepNumber: 4,
        title: 'Design Lab: 2×2 Eigen-System & Stability Tuner',
        category: 'case-study',
        caseStudyTitle: 'Non-Unique Spectral Matrix Synthesis',
        prompt:
          'Synthesize ANY non-diagonal 2×2 matrix A = [[a₁₁, a₁₂], [a₂₁, a₂₂]] that is guaranteed diagonalizable over R with two distinct real eigenvalues, strictly positive trace and determinant (tr(A) > 0, det(A) > 0), and asymptotically stable powers (|λ_max| < 1 so Aⁿ → 0).',
        givenBullets: [
          'Characteristic polynomial: λ² − tr(A)λ + det(A) = 0, discriminant Δ = tr(A)² − 4 det(A)',
          'Distinct real eigenvalues require Δ > 0.01',
          'Asymptotic stability requires max(|λ₁|, |λ₂|) < 1',
        ],
        formulaHint: 'Pick an upper-triangular or general matrix with distinct diagonal entries in (0, 1) and nonzero off-diagonal coupling.',
        inputLabel: 'Tune the 2×2 matrix entries',
        inputPlaceholder: 'Use the Engineering Design Workbench',
        answerSpec: {
          kind: 'design',
          params: [
            { id: 'a11', kind: 'number', label: 'Entry a₁₁', min: -1.5, max: 1.5, step: 0.1, defaultValue: 1.0 },
            { id: 'a12', kind: 'number', label: 'Entry a₁₂', min: -1.5, max: 1.5, step: 0.1, defaultValue: 1.0 },
            { id: 'a21', kind: 'number', label: 'Entry a₂₁', min: -1.5, max: 1.5, step: 0.1, defaultValue: 0.0 },
            { id: 'a22', kind: 'number', label: 'Entry a₂₂', min: -1.5, max: 1.5, step: 0.1, defaultValue: 1.0 },
          ],
          evaluate: (values) => {
            const a11 = Number(values.a11 ?? 1);
            const a12 = Number(values.a12 ?? 1);
            const a21 = Number(values.a21 ?? 0);
            const a22 = Number(values.a22 ?? 1);
            const tr = a11 + a22;
            const det = a11 * a22 - a12 * a21;
            const disc = tr * tr - 4 * det;
            const realDistinct = disc > 0.01;
            const sqrtDisc = disc >= 0 ? Math.sqrt(disc) : 0;
            const lam1 = disc >= 0 ? (tr + sqrtDisc) / 2 : Math.hypot(tr / 2, Math.sqrt(-disc) / 2);
            const lam2 = disc >= 0 ? (tr - sqrtDisc) / 2 : lam1;
            const rho = Math.max(Math.abs(lam1), Math.abs(lam2));
            const offDiag = Math.abs(a12) + Math.abs(a21);

            return {
              metrics: [
                { label: 'Trace / Det', value: `tr=${tr.toFixed(2)}, det=${det.toFixed(2)}`, tone: tr > 0 && det > 0 ? 'accent' : 'warn' },
                { label: 'Discriminant Δ', value: disc.toFixed(3), tone: realDistinct ? 'accent' : 'warn' },
                { label: 'Spectral Radius |λ|_max', value: rho.toFixed(3), tone: rho < 1 ? 'accent' : 'warn' },
              ],
              checks: [
                {
                  id: 'non-diag',
                  label: 'Matrix is non-diagonal (|a₁₂| + |a₂₁| ≥ 0.2)',
                  passed: offDiag >= 0.2,
                  detail: `|a₁₂| + |a₂₁| = ${offDiag.toFixed(2)}`,
                  hint: 'Include nonzero off-diagonal coupling so diagonalization is non-trivial.',
                },
                {
                  id: 'distinct-real',
                  label: 'Distinct real eigenvalues guaranteed diagonalizable (Δ > 0.01)',
                  passed: realDistinct,
                  detail: `Δ = ${disc.toFixed(3)}`,
                  hint: 'Separate diagonal entries or adjust off-diagonal product so tr² − 4·det > 0.01.',
                },
                {
                  id: 'pos-tr-det',
                  label: 'Positive trace and positive determinant (tr > 0, det > 0)',
                  passed: tr > 0.01 && det > 0.01,
                  detail: `tr=${tr.toFixed(2)}, det=${det.toFixed(2)}`,
                  hint: 'Keep both eigenvalues positive so tr > 0 and det > 0.',
                },
                {
                  id: 'stable',
                  label: 'Asymptotically stable (max |λᵢ| < 1 so Aⁿ → 0)',
                  passed: rho < 0.99,
                  detail: `|λ|_max = ${rho.toFixed(3)}`,
                  hint: 'Keep both eigenvalues strictly inside (−1, 1) (e.g. a₁₁=0.6, a₂₂=0.2, a₂₁=0).',
                },
              ],
              summary: `[[${a11}, ${a12}], [${a21}, ${a22}]] (λ≈${lam1.toFixed(2)}, ${lam2.toFixed(2)})`,
            };
          },
          canonicalSolution: { a11: 0.6, a12: 0.4, a21: 0, a22: 0.2 },
          canonicalFlawedAttempt: { a11: 1, a12: 1, a21: 0, a22: 1 },
          canonicalDisplay: 'Any non-diagonal matrix with 0 < λ₂ < λ₁ < 1, e.g. [[0.6, 0.4], [0, 0.2]]',
        },
        derivationSteps: [
          'Choosing a₂₁ = 0 makes A upper-triangular so its eigenvalues are directly a₁₁ and a₂₂.',
          'Setting a₁₁ = 0.6, a₂₂ = 0.2, a₁₂ = 0.4 gives distinct positive eigenvalues 0.6 and 0.2 (< 1).',
          'All constraints pass with Δ = 0.16 > 0.01 and |λ|_max = 0.6 < 1.',
        ],
        takeaway: 'Any n×n matrix with n distinct eigenvalues is guaranteed diagonalizable, and |λ|_max < 1 guarantees Aⁿ → 0.',
      },
    ],
    traps: [
      {
        id: 'em-m6-t1',
        moduleId: 'em-m6',
        title: 'Repeated Eigenvalues vs. Diagonalizability',
        statement:
          'When a 3×3 matrix has a repeated eigenvalue λ = 5 of algebraic multiplicity 2, which statement is TRUE?',
        choices: [
          { id: 'a', label: 'A can NEVER be diagonalized' },
          { id: 'b', label: 'A is diagonalizable iff nullity(5I − A) = 2 (two independent eigenvectors for λ = 5)' },
          { id: 'c', label: 'A is diagonalizable iff det(A) ≠ 0' },
          { id: 'd', label: 'The third eigenvalue must also be 5' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Diagonalizability requires geometric multiplicity (nullity of λI − A) to match algebraic multiplicity for every eigenvalue.',
        examRule: 'Repeated eigenvalue ≠ non-diagonalizable; compare nullity(λI − A) vs algebraic multiplicity.',
      },
      {
        id: 'em-m6-t2',
        moduleId: 'em-m6',
        title: 'P vs. P⁻¹ Order in A = P D P⁻¹',
        statement:
          'If P has eigenvectors of A as its columns and D = diag(λ₁, …, λₙ), which expression equals Aⁿ?',
        choices: [
          { id: 'a', label: 'P⁻¹ Dⁿ P' },
          { id: 'b', label: 'P Dⁿ P⁻¹' },
          { id: 'c', label: 'Dⁿ P P⁻¹' },
          { id: 'd', label: 'Pᵀ Dⁿ P' },
        ],
        correctChoiceId: 'b',
        explanation:
          'From AP = PD we get A = PDP⁻¹ (since P⁻¹ is on the right). Raising to power n cancels inner P⁻¹P = I, leaving PDⁿP⁻¹.',
        examRule: 'P⁻¹AP = D  ⟺  A = PDP⁻¹  ⇒  Aⁿ = PDⁿP⁻¹.',
      },
    ],
  },
  {
    id: 'em-m7',
    number: 7,
    weekLabel: 'Week 8 · Kreyszig 9.4–9.7',
    title: 'Parametric Curves, Arc Length, Gradient & Directional Derivatives',
    shortTitle: 'Curves, Grad & Planes',
    summary:
      'Convert between parametric and Cartesian curves, compute arc length ds = ‖r′(t)‖ dt, evaluate partial and directional derivatives D_u f = ∇f · u, apply the multivariable chain rule along curves, and find surface normal vectors and tangent planes.',
    textbookRef: 'Kreyszig 10th Ed. Ch. 9.4–9.7 · MA2072 Week 8',
    bilingualTerms: [
      { en: 'Parametric curve / Arc length', id: 'Kurva parametrik / Panjang busur' },
      { en: 'Scalar field & Gradient', id: 'Medan skalar & Gradien' },
      { en: 'Directional derivative', id: 'Turunan berarah' },
      { en: 'Tangent plane & Normal vector', id: 'Bidang singgung & Vektor normal' },
    ],
    visualizerKind: 'em-vector-field',
    formulas: [
      {
        id: 'em-m7-f1',
        label: 'Parametric Curve Tangent & Arc Length',
        expression: 'v(t) = r′(t),   ds = ‖r′(t)‖ dt,   L = ∫_a^b ‖r′(t)‖ dt',
        note: 'Unit tangent vector T(t) = r′(t) / ‖r′(t)‖.',
      },
      {
        id: 'em-m7-f2',
        label: 'Gradient & Directional Derivative',
        expression: '∇f = (f_x, f_y, f_z),   D_u f = ∇f · u   where  u = v / ‖v‖',
        note: 'Maximum rate of increase is +‖∇f‖ in the direction of +∇f.',
      },
      {
        id: 'em-m7-f3',
        label: 'Multivariable Chain Rule Along Curve r(t)',
        expression: 'd/dt f(r(t)) = ∇f(r(t)) · r′(t)',
        note: 'Used for rate of temperature/pressure change experienced by a moving particle.',
      },
      {
        id: 'em-m7-f4',
        label: 'Surface Normal & Tangent Plane',
        expression: 'Level surface F(x, y, z) = c:  N = ∇F;   Explicit z = f(x, y):  N = (−f_x, −f_y, 1)',
        note: 'Tangent plane at P₀: N · (r − r₀) = 0.',
      },
    ],
    problems: [
      {
        id: 'em-m7-p1',
        moduleId: 'em-m7',
        stepNumber: 1,
        title: 'Helix Arc Length Calculation',
        category: 'guided',
        prompt:
          'Compute the arc length of the circular helix r(t) = (3 cos t, 3 sin t, 4t) for 0 ≤ t ≤ 2.',
        givenBullets: [
          'r(t) = (3 cos t, 3 sin t, 4t)',
          'Parameter interval: 0 ≤ t ≤ 2',
        ],
        formulaHint: 'Find r′(t) = (−3 sin t, 3 cos t, 4), compute ‖r′(t)‖, and integrate over [0, 2].',
        inputLabel: 'Arc length L',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 10,
          tolerance: 0.01,
          canonicalDisplay: 'L = 10',
          commonMistakes: [
            {
              value: 5,
              tolerance: 0.05,
              diagnosis: '5 is the constant speed ‖r′(t)‖; multiply by the interval length (2 − 0) = 2.',
            },
          ],
        },
        derivationSteps: [
          'r′(t) = (−3 sin t, 3 cos t, 4).',
          '‖r′(t)‖ = √(9 sin²t + 9 cos²t + 16) = √(9 + 16) = 5.',
          'L = ∫₀² 5 dt = 10.',
        ],
        takeaway: 'Use sin²t + cos²t = 1 to simplify speed ‖r′(t)‖ before integrating.',
      },
      {
        id: 'em-m7-p2',
        moduleId: 'em-m7',
        stepNumber: 2,
        title: 'Directional Derivative in a Non-Unit Direction',
        category: 'guided',
        prompt:
          'Let f(x, y, z) = eˣ + xy + yz. Compute the directional derivative D_u f at point (0, 1, 2) in the direction of vector v = (−2, 6, 3).',
        givenBullets: [
          'f(x, y, z) = eˣ + xy + yz at P = (0, 1, 2)',
          'Direction vector v = (−2, 6, 3)',
        ],
        formulaHint: 'Compute ∇f(0, 1, 2), normalize v by ‖v‖ = √(4 + 36 + 9) = 7, then dot ∇f · u.',
        inputLabel: 'D_u f at (0, 1, 2)',
        inputPlaceholder: 'Enter fraction a/b or decimal',
        answerSpec: {
          kind: 'numeric',
          expected: 11 / 7,
          tolerance: 0.005,
          canonicalDisplay: '11/7 ≈ 1.571',
          commonMistakes: [
            {
              value: 11,
              tolerance: 0.05,
              diagnosis: 'Forgot to normalize direction vector v! Divide ∇f · v = 11 by ‖v‖ = 7.',
            },
          ],
        },
        derivationSteps: [
          '∇f(x, y, z) = (eˣ + y, x + z, y) ⇒ ∇f(0, 1, 2) = (2, 2, 1).',
          'Normalize v: ‖v‖ = √(4 + 36 + 9) = 7 ⇒ u = (−2/7, 6/7, 3/7).',
          'D_u f = ∇f · u = (2(−2) + 2(6) + 1(3)) / 7 = 11/7.',
        ],
        takeaway: 'Directional derivatives ALWAYS require a UNIT vector u = v / ‖v‖.',
      },
      {
        id: 'em-m7-p3',
        moduleId: 'em-m7',
        stepNumber: 3,
        title: 'Chain Rule Rate Along a 3D Trajectory (MA2072 Latihan)',
        category: 'case-study',
        caseStudyTitle: 'Moving Sensor in a Scalar Temperature Field',
        prompt:
          'A robot moves along r(t) = (t cos(πt), t sin(πt), t) in a room with temperature T(x, y, z) = 10 (x² + y² + z²)⁻¹. Find the rate of temperature change dT/dt at t = 1.',
        givenBullets: [
          'r(t) = (t cos(πt), t sin(πt), t)',
          'T(x, y, z) = 10 / (x² + y² + z²)',
        ],
        formulaHint: 'Notice along r(t) that x² + y² + z² = t² cos²(πt) + t² sin²(πt) + t² = 2t², so T(r(t)) = 5 t⁻².',
        inputLabel: 'dT/dt at t = 1',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: -10,
          tolerance: 0.01,
          canonicalDisplay: '−10',
          commonMistakes: [
            {
              value: 10,
              tolerance: 0.05,
              diagnosis: 'Sign error differentiating t⁻²: d/dt (5 t⁻²) = −10 t⁻³.',
            },
          ],
        },
        derivationSteps: [
          'Substitute r(t): x² + y² + z² = t²(cos²πt + sin²πt) + t² = 2t².',
          'Along the path, T(t) = 10 / (2t²) = 5 t⁻².',
          'Differentiate: dT/dt = −10 t⁻³, so at t = 1 we get −10.',
        ],
        takeaway: 'Substituting r(t) before differentiating (when algebraic simplification cancels trig terms) matches ∇T · r′(t) much faster.',
      },
    ],
    traps: [
      {
        id: 'em-m7-t1',
        moduleId: 'em-m7',
        title: 'Forgetting to Normalize Direction Vector v',
        statement:
          'A prompt asks for the directional derivative of f at P in the direction of v = (3, 4). Which expression is correct?',
        choices: [
          { id: 'a', label: '∇f(P) · (3, 4)' },
          { id: 'b', label: '∇f(P) · (3/5, 4/5)' },
          { id: 'c', label: '‖∇f(P)‖ · 5' },
          { id: 'd', label: '∇f(P) × (3/5, 4/5)' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Directional derivative D_u f is defined per unit distance, so you must divide v by ‖v‖ = √(3² + 4²) = 5 first.',
        examRule: 'Always compute u = v / ‖v‖ before taking D_u f = ∇f · u.',
      },
      {
        id: 'em-m7-t2',
        moduleId: 'em-m7',
        title: 'Gradient vs. Tangent Vector on a Level Surface',
        statement:
          'At a point P₀ on the level surface F(x, y, z) = 12, what is the geometric direction of ∇F(P₀)?',
        choices: [
          { id: 'a', label: 'Tangent to the level surface F = 12' },
          { id: 'b', label: 'Normal (perpendicular) to the level surface F = 12' },
          { id: 'c', label: 'Always parallel to the z-axis' },
          { id: 'd', label: 'Zero everywhere on a nonzero level surface' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Along any curve on F = 12, dF/dt = ∇F · r′(t) = 0, proving ∇F is orthogonal to every tangent vector of the surface.',
        examRule: '∇F(P₀) is ALWAYS perpendicular (normal) to the level surface F = c.',
      },
    ],
  },
  {
    id: 'em-m8',
    number: 8,
    weekLabel: 'Week 9 · Kreyszig 9.8–9.9',
    title: 'Vector Fields, Divergence, Curl & Conservative Potentials',
    shortTitle: 'Div, Curl & Potentials',
    summary:
      'Compute divergence (∇·F) and curl (∇×F) of 2D/3D vector fields, distinguish irrotational from solenoidal fields, test exactness/conservativeness, and reconstruct scalar potential functions f such that F = ∇f.',
    textbookRef: 'Kreyszig 10th Ed. Ch. 9.8–9.9 · MA2072 Week 9',
    bilingualTerms: [
      { en: 'Vector field', id: 'Medan vektor' },
      { en: 'Divergence', id: 'Divergensi' },
      { en: 'Curl / Rotation', id: 'Curl / Rotasi' },
      { en: 'Conservative field & Scalar potential', id: 'Medan konservatif & Fungsi potensial' },
    ],
    visualizerKind: 'em-vector-field',
    formulas: [
      {
        id: 'em-m8-f1',
        label: 'Divergence (Scalar Outflow Density)',
        expression: 'div(F) = ∇ · F = ∂F₁/∂x + ∂F₂/∂y + ∂F₃/∂z',
        note: 'div(F) is a SCALAR; div(F) = 0 means incompressible / solenoidal.',
      },
      {
        id: 'em-m8-f2',
        label: 'Curl (Vector Circulation Density)',
        expression: 'curl(F) = ∇ × F = (∂F₃/∂y − ∂F₂/∂z,  ∂F₁/∂z − ∂F₃/∂x,  ∂F₂/∂x − ∂F₁/∂y)',
        note: 'curl(F) is a VECTOR; curl(F) = 0 means irrotational.',
      },
      {
        id: 'em-m8-f3',
        label: 'Conservative Field Component Test',
        expression: '2D: ∂N/∂x = ∂M/∂y;   3D (simply connected): curl(F) = 0',
        note: 'Also curl(∇f) ≡ 0 and div(curl F) ≡ 0 for smooth fields.',
      },
      {
        id: 'em-m8-f4',
        label: 'Potential Reconstruction F = ∇f',
        expression: 'f(x, y, z) = ∫ M dx + g(y, z)  ⇒  match ∂f/∂y = N, ∂f/∂z = P',
        note: 'Never drop the arbitrary function of the remaining variables when integrating!',
      },
    ],
    problems: [
      {
        id: 'em-m8-p1',
        moduleId: 'em-m8',
        stepNumber: 1,
        title: 'Divergence of a 3D Vector Field (MA2072 UAS / Kuis 2)',
        category: 'guided',
        prompt:
          'Given the vector field F(x, y, z) = 3xy i + 4 j − 2xz k, evaluate div(F) at the point (2, 5, 1).',
        givenBullets: [
          'F(x, y, z) = ⟨3xy, 4, −2xz⟩',
          'Evaluate at (x, y, z) = (2, 5, 1)',
        ],
        formulaHint: 'div(F) = ∂(3xy)/∂x + ∂(4)/∂y + ∂(−2xz)/∂z = 3y − 2x.',
        inputLabel: 'div(F) at (2, 5, 1)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 11,
          tolerance: 0.01,
          canonicalDisplay: '11 (since 3(5) − 2(2) = 11)',
          commonMistakes: [
            {
              value: 19,
              tolerance: 0.05,
              diagnosis: 'Sign error on ∂(−2xz)/∂z = −2x = −4 (gives 15 − 4 = 11, not 15 + 4).',
            },
          ],
        },
        derivationSteps: [
          'Compute partials: ∂(3xy)/∂x = 3y, ∂(4)/∂y = 0, ∂(−2xz)/∂z = −2x.',
          'div(F) = 3y − 2x.',
          'At (2, 5, 1): 3(5) − 2(2) = 15 − 4 = 11.',
        ],
        takeaway: 'Divergence differentiates each component with respect to its matching coordinate and sums into a scalar.',
      },
      {
        id: 'em-m8-p2',
        moduleId: 'em-m8',
        stepNumber: 2,
        title: 'Conservative Parameter Condition (Kuis 2)',
        category: 'guided',
        prompt:
          'A planar vector field is F(x, y) = (6 − 2xy + y³) i + (p x² − 8y + 3x y²) j. Find the constant p so that F is conservative.',
        givenBullets: [
          'M(x, y) = 6 − 2xy + y³',
          'N(x, y) = p x² − 8y + 3x y²',
        ],
        formulaHint: 'Equate ∂M/∂y = ∂N/∂x across all (x, y).',
        inputLabel: 'Constant p',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: -1,
          tolerance: 0.01,
          canonicalDisplay: 'p = −1',
          commonMistakes: [
            {
              value: -2,
              tolerance: 0.05,
              diagnosis: 'Forgot the factor of 2 in ∂(px²)/∂x = 2px: setting 2px = −2x gives p = −1.',
            },
          ],
        },
        derivationSteps: [
          '∂M/∂y = −2x + 3y².',
          '∂N/∂x = 2px + 3y².',
          'Matching coefficients requires 2p = −2 ⇒ p = −1.',
        ],
        takeaway: 'In 2D on all of R², F = ⟨M, N⟩ is conservative iff ∂N/∂x = ∂M/∂y.',
      },
      {
        id: 'em-m8-p3',
        moduleId: 'em-m8',
        stepNumber: 3,
        title: 'Scalar Potential Reconstruction with Initial Value (MA2072 UAS)',
        category: 'case-study',
        caseStudyTitle: 'Recovering f(x, y, z) from F = ∇f',
        prompt:
          'Let F(x, y, z) = (yz + 2x) i + (xz + 2y) j + (xy + 2z) k. Find the scalar potential f(x, y, z) satisfying F = ∇f and f(1, 1, 1) = 0, then evaluate f(2, 1, 3).',
        givenBullets: [
          'F = ⟨yz + 2x, xz + 2y, xy + 2z⟩',
          'Normalization constant fixed by f(1, 1, 1) = 0',
        ],
        formulaHint: 'Integrate ∂f/∂x = yz + 2x to get xyz + x² + g(y, z), then match ∂f/∂y and ∂f/∂z.',
        inputLabel: 'Value of f(2, 1, 3)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 16,
          tolerance: 0.01,
          canonicalDisplay: '16 (since f(x,y,z) = xyz + x² + y² + z² − 4)',
          commonMistakes: [
            {
              value: 20,
              tolerance: 0.05,
              diagnosis: 'Forgot the constant −4 enforced by f(1, 1, 1) = 0.',
            },
          ],
        },
        derivationSteps: [
          'Integrating components gives f(x, y, z) = xyz + x² + y² + z² + C.',
          'Apply f(1, 1, 1) = 1 + 1 + 1 + 1 + C = 0 ⇒ C = −4.',
          'Evaluate f(2, 1, 3) = 2(1)(3) + 4 + 1 + 9 − 4 = 16.',
        ],
        takeaway: 'A conservative potential is unique only up to an additive constant C, fixed by a reference point.',
      },
    ],
    traps: [
      {
        id: 'em-m8-t1',
        moduleId: 'em-m8',
        title: 'Conservative Condition vs. Zero Divergence',
        statement:
          'For a smooth 2D field F(x, y) = M(x, y) i + N(x, y) j on R², which test proves F is conservative?',
        choices: [
          { id: 'a', label: '∂M/∂x + ∂N/∂y = 0' },
          { id: 'b', label: '∂N/∂x − ∂M/∂y = 0 (i.e. ∂N/∂x = ∂M/∂y)' },
          { id: 'c', label: 'M(x, y) = N(x, y)' },
          { id: 'd', label: '∂M/∂x = ∂N/∂y' },
        ],
        correctChoiceId: 'b',
        explanation:
          '∂M/∂x + ∂N/∂y = 0 is zero divergence (incompressible). Conservativeness requires zero curl: ∂N/∂x = ∂M/∂y.',
        examRule: 'Cross-partials ∂N/∂x = ∂M/∂y test curl = 0 (conservative); same-partials sum tests div = 0.',
      },
      {
        id: 'em-m8-t2',
        moduleId: 'em-m8',
        title: 'Curl = 0 Requires Simply Connected Domain',
        statement:
          'The vortex field F(x, y) = (−y/(x²+y²), x/(x²+y²)) satisfies ∂N/∂x = ∂M/∂y everywhere on R² \\ {(0,0)}, yet ∮ F·dr = 2π around the unit circle. Why does this not contradict the conservative test?',
        choices: [
          { id: 'a', label: 'Because F is not continuous at (1, 0)' },
          { id: 'b', label: 'Because R² \\ {(0,0)} has a puncture at the origin and is NOT simply connected' },
          { id: 'c', label: 'Because ∂N/∂x and ∂M/∂y differ by 2π' },
          { id: 'd', label: 'Because unit circles cannot be parametrized' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Zero curl guarantees conservativeness only when the domain has no holes (simply connected).',
        examRule: 'curl(F) = 0 implies conservative ONLY on a simply connected domain.',
      },
    ],
  },
];
