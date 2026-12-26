import type { MathModuleSpec } from '../../../types/course.ts';

export const ENG_MATH_MODULES_1_TO_4: readonly MathModuleSpec[] = [
  {
    id: 'em-m1',
    number: 1,
    weekLabel: 'Week 1 · Kreyszig 7.3, 7.5',
    title: 'Linear Systems, Row Operations (OBE) & Consistency',
    shortTitle: 'Linear Systems & RREF',
    summary:
      'Reduce augmented matrices to Row Echelon Form (REF) and Reduced Row Echelon Form (RREF) using Elementary Row Operations (OBE), solve homogeneous systems (SPLH), and determine exact parameter conditions for consistency.',
    textbookRef: 'Kreyszig 10th Ed. Ch. 7.3, 7.5 · Anton Ch. 1.1–1.2 · MA2072 Week 1',
    bilingualTerms: [
      { en: 'Elementary Row Operations (ERO)', id: 'Operasi Baris Elementer (OBE)' },
      { en: 'Reduced Row Echelon Form (RREF)', id: 'Bentuk Eselon Baris Tereduksi' },
      { en: 'Homogeneous Linear System', id: 'Sistem Persamaan Linear Homogen (SPLH)' },
      { en: 'Back-substitution', id: 'Substitusi mundur' },
    ],
    visualizerKind: 'em-rref-matrix',
    formulas: [
      {
        id: 'em-m1-f1',
        label: 'Elementary Row Operations (OBE)',
        expression: 'R_i ↔ R_j,   k R_i (k ≠ 0),   R_i + k R_j → R_i',
        note: 'All three row operations preserve the exact solution set of Ax = b.',
      },
      {
        id: 'em-m1-f2',
        label: 'Rouché–Capelli Consistency Test',
        expression: 'Ax = b is consistent  ⟺  rank(A) = rank([A | b])',
        note: 'No pivot in the augmented column [0 ··· 0 | b_i ≠ 0] ever appears when consistent.',
      },
      {
        id: 'em-m1-f3',
        label: 'Solution Count Classification',
        expression: 'rank(A) = rank([A | b]) = r:  unique if r = n,  ∞ (n − r params) if r < n',
        note: 'Here n is the number of unknowns (columns of A).',
      },
      {
        id: 'em-m1-f4',
        label: 'Homogeneous System (SPLH)',
        expression: 'Ax = 0  is ALWAYS consistent;  nontrivial solutions exist  ⟺  rank(A) < n',
        note: 'x = 0 is always a solution; every free variable gives a basis vector of Null(A).',
      },
    ],
    problems: [
      {
        id: 'em-m1-p1',
        moduleId: 'em-m1',
        stepNumber: 1,
        title: 'Parameter Condition for System Consistency',
        category: 'guided',
        prompt:
          'Reduce the augmented matrix of { x + 2y − z = 3; 2x + 5y + z = 7; x + y − 4z = c } using Elementary Row Operations (OBE). Find the unique value of constant c so the system is consistent.',
        givenBullets: [
          'Row 1: x + 2y − z = 3',
          'Row 2: 2x + 5y + z = 7',
          'Row 3: x + y − 4z = c',
        ],
        formulaHint: 'Eliminate x from R₂ and R₃, then eliminate y from R₃ so the bottom row becomes [0 0 0 | c − 2].',
        inputLabel: 'Consistency value c',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 2,
          tolerance: 0.01,
          canonicalDisplay: 'c = 2',
          commonMistakes: [
            {
              value: -2,
              tolerance: 0.05,
              diagnosis: 'Sign error solving c − 2 = 0: moving −2 to the right gives c = +2.',
            },
            {
              value: 4,
              tolerance: 0.05,
              diagnosis: 'Check R₃ − R₁ = (0, −1, −3 | c − 3) plus R₂ − 2R₁ = (0, 1, 3 | 1).',
            },
          ],
        },
        derivationSteps: [
          'R₂ ← R₂ − 2R₁ gives [0, 1, 3 | 1].',
          'R₃ ← R₃ − R₁ gives [0, −1, −3 | c − 3].',
          'R₃ ← R₃ + R₂ gives [0, 0, 0 | c − 2].',
          'Consistency requires c − 2 = 0 ⇒ c = 2.',
        ],
        takeaway: 'A zero row on the left [0 0 0 | rhs] forces rhs = 0 for consistency.',
      },
      {
        id: 'em-m1-p2',
        moduleId: 'em-m1',
        stepNumber: 2,
        title: 'Gauss Elimination & Back-Substitution (MA2072 UTS)',
        category: 'guided',
        prompt:
          'Consider the system { x − y − z = 3; 2x + z = 0; 2y + 7z = 2 }. After reducing to row echelon form, solve for z via back-substitution.',
        givenBullets: [
          'x − y − z = 3',
          '2x + z = 0',
          '2y + 7z = 2',
        ],
        formulaHint: 'Apply R₂ ← R₂ − 2R₁, halve R₂, then compute R₃ ← R₃ − 2R₂.',
        inputLabel: 'Value of z',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 2,
          tolerance: 0.01,
          canonicalDisplay: 'z = 2',
          commonMistakes: [
            {
              value: 0.5,
              tolerance: 0.05,
              diagnosis: 'Check the RHS after R₃ − 2R₂: 2 − 2(−3) = 8, so 4z = 8 ⇒ z = 2.',
            },
          ],
        },
        derivationSteps: [
          'R₂ ← R₂ − 2R₁ turns [2, 0, 1 | 0] into [0, 2, 3 | −6], then ½R₂ gives [0, 1, 3/2 | −3].',
          'R₃ ← R₃ − 2R₂ turns [0, 2, 7 | 2] into [0, 0, 4 | 8].',
          'Therefore 4z = 8 ⇒ z = 2 (and x = −1, y = −6).',
        ],
        checkpoints: [
          {
            id: 'em-m1-p2-s1',
            label: 'New RHS of Row 2 after R₂ ← R₂ − 2R₁',
            placeholder: 'e.g. -6',
            expected: -6,
            tolerance: 0.01,
            hint: 'Subtract 2 × 3 from 0: 0 − 2(3) = −6.',
          },
          {
            id: 'em-m1-p2-s2',
            label: 'Pivot-3 coefficient of z in Row 3 after R₃ ← R₃ − 2(½R₂)',
            placeholder: 'e.g. 4',
            expected: 4,
            tolerance: 0.01,
            hint: '½R₂ has z-coefficient 3/2, so 7 − 2(3/2) = 7 − 3 = 4.',
          },
          {
            id: 'em-m1-p2-s3',
            label: 'New RHS of Row 3 after R₃ ← R₃ − 2(½R₂)',
            placeholder: 'e.g. 8',
            expected: 8,
            tolerance: 0.01,
            hint: '½R₂ has RHS −3, so 2 − 2(−3) = 2 + 6 = 8.',
          },
        ],
        takeaway: 'Keep track of signs in the augmented column during every row operation.',
      },
      {
        id: 'em-m1-p3',
        moduleId: 'em-m1',
        stepNumber: 3,
        title: 'Homogeneous SPLH Particular Value Check',
        category: 'case-study',
        caseStudyTitle: 'MA2072 Parameterized Nullspace',
        prompt:
          'After Gauss-Jordan elimination, a homogeneous system Ax = 0 in four unknowns (x₁, x₂, x₃, x₄) reduces to { x₁ + 2x₃ − x₄ = 0; x₂ − 3x₃ + 2x₄ = 0 }. For the solution vector with free parameters x₃ = 1 and x₄ = 2, compute x₁ + x₂.',
        givenBullets: [
          'x₁ + 2x₃ − x₄ = 0',
          'x₂ − 3x₃ + 2x₄ = 0',
          'Free parameters: x₃ = 1, x₄ = 2',
        ],
        formulaHint: 'Express leading variables x₁, x₂ in terms of free variables x₃, x₄.',
        inputLabel: 'Sum x₁ + x₂',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: -1,
          tolerance: 0.01,
          canonicalDisplay: '−1',
          commonMistakes: [
            {
              value: 1,
              tolerance: 0.05,
              diagnosis: 'Sign error: x₂ = 3x₃ − 2x₄ = 3 − 4 = −1, and x₁ = −2x₃ + x₄ = 0.',
            },
          ],
        },
        derivationSteps: [
          'Leading variables: x₁ = −2x₃ + x₄ and x₂ = 3x₃ − 2x₄.',
          'Substitute x₃ = 1, x₄ = 2: x₁ = −2(1) + 2 = 0 and x₂ = 3(1) − 2(2) = −1.',
          'Thus x₁ + x₂ = 0 + (−1) = −1.',
        ],
        takeaway: 'Free variables correspond to non-pivot columns; every leading variable is uniquely fixed once free parameters are chosen.',
      },
    ],
    traps: [
      {
        id: 'em-m1-t1',
        moduleId: 'em-m1',
        title: 'Zero Row ≠ Automatic No Solution',
        statement:
          'After reducing an augmented 3×3 system [A | b] to row echelon form, the third row is [0  0  0 | 0]. What does this imply?',
        choices: [
          { id: 'a', label: 'The system has no solution' },
          { id: 'b', label: 'The system is consistent with at least one free parameter (infinitely many solutions)' },
          { id: 'c', label: 'The system has a unique solution' },
          { id: 'd', label: 'A row swap is required before concluding' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Only [0  0  0 | k] with k ≠ 0 means no solution (0 = k). A completely zero row [0  0  0 | 0] drops an equation, leaving a free parameter.',
        examRule: '[0 ··· 0 | k ≠ 0] ⇒ Inconsistent;  [0 ··· 0 | 0] ⇒ Consistent with free parameter.',
      },
      {
        id: 'em-m1-t2',
        moduleId: 'em-m1',
        title: 'Homogeneous Systems Can Never Be Inconsistent',
        statement:
          'Suppose matrix A is 4×3 (more equations than unknowns) and its entries are nonzero. Which statement is ALWAYS true for Ax = 0?',
        choices: [
          { id: 'a', label: 'Ax = 0 has no solution because m > n' },
          { id: 'b', label: 'Ax = 0 is consistent (at least x = 0 always solves it)' },
          { id: 'c', label: 'Ax = 0 always has infinitely many solutions' },
          { id: 'd', label: 'det(A) must be zero' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Every homogeneous system Ax = 0 always admits the trivial solution x = 0. If rank(A) = 3 it is unique; if rank(A) < 3 there are infinitely many.',
        examRule: 'Homogeneous Ax = 0 is ALWAYS consistent (1 trivial or ∞ solutions, never 0).',
      },
    ],
  },
  {
    id: 'em-m2',
    number: 2,
    weekLabel: 'Week 2 · Kreyszig 7.6–7.8',
    title: 'Determinants, Cofactor Adjugate Inverses & Cramer’s Rule',
    shortTitle: 'Determinants & Cramer',
    summary:
      'Compute determinants via row-operation scaling and cofactor expansion, construct inverses using the adjugate matrix Cᵀ / det(A), solve systems via Cramer’s Rule, and exploit matrix-polynomial determinant identities.',
    textbookRef: 'Kreyszig 10th Ed. Ch. 7.6–7.8 · Anton Ch. 2.1–2.3 · MA2072 Week 2',
    bilingualTerms: [
      { en: 'Determinant', id: 'Determinan' },
      { en: 'Minor and Cofactor', id: 'Minor dan Kofaktor' },
      { en: 'Adjugate matrix', id: 'Matriks adjoin' },
      { en: 'Cramer’s Rule', id: 'Aturan Cramer' },
    ],
    visualizerKind: 'em-rref-matrix',
    formulas: [
      {
        id: 'em-m2-f1',
        label: 'Row-Operation & Scalar Determinant Rules',
        expression: 'swap: ×(−1),   kR_i: ×k,   R_i + cR_j: ×1,   det(kA) = k^n det(A)',
        note: 'For an n×n matrix, factoring k out of ALL n rows multiplies det(A) by k^n.',
      },
      {
        id: 'em-m2-f2',
        label: 'Cofactor Expansion & Adjugate Inverse',
        expression: 'det(A) = Σ_j a_{ij} C_{ij},   C_{ij} = (−1)^{i+j} M_{ij},   A^{-1} = C^T / det(A)',
        note: 'Remember the transpose on cofactor matrix C: adj(A) = C^T.',
      },
      {
        id: 'em-m2-f3',
        label: 'Multiplicative & Inverse Identities',
        expression: 'det(AB) = det(A) det(B),   det(A^T) = det(A),   det(A^{-1}) = 1 / det(A)',
        note: 'Invertible ⟺ det(A) ≠ 0; in general det(A + B) ≠ det(A) + det(B).',
      },
      {
        id: 'em-m2-f4',
        label: 'Cramer’s Rule',
        expression: 'x_j = det(A_j) / det(A)   (det(A) ≠ 0)',
        note: 'A_j replaces column j of A with the right-hand-side vector b.',
      },
    ],
    problems: [
      {
        id: 'em-m2-p1',
        moduleId: 'em-m2',
        stepNumber: 1,
        title: 'Row-Operation & Scalar Determinant Scaling',
        category: 'guided',
        prompt:
          'A 3×3 matrix A has det(A) = 4. Matrix B is obtained from A by swapping Rows 1 and 2, multiplying Row 3 by 3, and then adding −5 times the new Row 1 to Row 2. Compute det(2B).',
        givenBullets: [
          'A is 3×3 with det(A) = 4',
          'B comes from: R₁ ↔ R₂, then 3R₃, then R₂ ← R₂ − 5R₁',
          'Target: det(2B)',
        ],
        formulaHint: 'Find det(B) from the three row operations first, then apply det(kB) = k³ det(B) for n = 3.',
        inputLabel: 'Value of det(2B)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: -96,
          tolerance: 0.05,
          canonicalDisplay: '−96',
          commonMistakes: [
            {
              value: -24,
              tolerance: 0.1,
              diagnosis: 'You computed 2·det(B) instead of 2³·det(B)! Each of the 3 rows is scaled by 2.',
            },
            {
              value: 96,
              tolerance: 0.1,
              diagnosis: 'Swapping two rows flips the sign of the determinant by −1.',
            },
          ],
        },
        derivationSteps: [
          'Swapping R₁ ↔ R₂ multiplies det by −1.',
          'Scaling R₃ by 3 multiplies det by 3; adding −5R₁ to R₂ leaves det unchanged.',
          'So det(B) = (−1)(3)(4) = −12.',
          'Since B is 3×3, det(2B) = 2³ det(B) = 8(−12) = −96.',
        ],
        checkpoints: [
          {
            id: 'em-m2-p1-s1',
            label: 'Determinant after the three row operations: det(B)',
            placeholder: 'e.g. -12',
            expected: -12,
            tolerance: 0.01,
            hint: 'Row swap multiplies by −1, 3R₃ multiplies by 3, and row addition multiplies by 1: (−1)(3)(4) = −12.',
          },
          {
            id: 'em-m2-p1-s2',
            label: 'Scalar factor for 3×3 matrix 2B: k^n = 2³',
            placeholder: 'e.g. 2^3',
            expected: 8,
            tolerance: 0.01,
            hint: 'Each of the n = 3 rows is multiplied by 2, so the scaling factor is 2³ = 8.',
          },
        ],
        takeaway: 'Scalar multiplication det(kB) scales by k^n (all n rows), whereas row addition never changes det.',
      },
      {
        id: 'em-m2-p2',
        moduleId: 'em-m2',
        stepNumber: 2,
        title: 'Matrix Polynomial Determinant Identity (MA2072 UTS)',
        category: 'guided',
        prompt:
          'Let I be the 4×4 identity matrix. A 4×4 matrix A satisfies I + 3A − A² = 0 and det(A) = −1. Compute det(3I − A).',
        givenBullets: [
          'A and I are 4×4 matrices',
          'I + 3A − A² = 0',
          'det(A) = −1',
        ],
        formulaHint: 'Factor A out of 3A − A² = A(3I − A) = −I and take determinants of both sides.',
        inputLabel: 'det(3I − A)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: -1,
          tolerance: 0.01,
          canonicalDisplay: '−1',
          commonMistakes: [
            {
              value: 1,
              tolerance: 0.05,
              diagnosis: 'Since n = 4 is even, det(−I) = (−1)⁴ = +1, and dividing by det(A) = −1 yields −1.',
            },
          ],
        },
        derivationSteps: [
          'Rearrange I + 3A − A² = 0 into A(3I − A) = −I.',
          'Take determinants: det(A) · det(3I − A) = det(−I) = (−1)⁴ = 1.',
          'Substitute det(A) = −1: (−1) · det(3I − A) = 1 ⇒ det(3I − A) = −1.',
        ],
        takeaway: 'Factoring matrix polynomials lets you extract determinants via det(AB) = det(A) det(B) without knowing entries.',
      },
      {
        id: 'em-m2-p3',
        moduleId: 'em-m2',
        stepNumber: 3,
        title: 'Cofactor Matrix Inverse & System Solve (Kuis 1)',
        category: 'case-study',
        caseStudyTitle: 'MA2072 Adjugate & Cramer Bridge',
        prompt:
          'A 3×3 matrix A has first column (a₁₁, a₂₁, a₃₁)ᵀ = (2, −1, 4)ᵀ and cofactor matrix C = [[−1, 2, −1], [2, 1, 0], [−1, −1, −1]]. Solve A [x, y, z]ᵀ = [16, 0, 8]ᵀ for y.',
        givenBullets: [
          'Column 1 of A: a₁₁ = 2, a₂₁ = −1, a₃₁ = 4',
          'Cofactor matrix C: row 1 = [−1, 2, −1], row 2 = [2, 1, 0], row 3 = [−1, −1, −1]',
          'RHS vector b = [16, 0, 8]ᵀ',
        ],
        formulaHint: 'Compute det(A) along column 1, then remember A⁻¹ = Cᵀ / det(A) (transpose C!).',
        inputLabel: 'Solution component y',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: -3,
          tolerance: 0.01,
          canonicalDisplay: 'y = −3',
          commonMistakes: [
            {
              value: -4,
              tolerance: 0.05,
              diagnosis: 'Forgot to transpose cofactor matrix C! Row 2 of adj(A) = Cᵀ is column 2 of C: [2, 1, −1].',
            },
            {
              value: 3,
              tolerance: 0.05,
              diagnosis: 'Sign error on det(A): 2(−1) + (−1)(2) + 4(−1) = −8, not +8.',
            },
          ],
        },
        derivationSteps: [
          'Expand det(A) down column 1: det(A) = 2(−1) + (−1)(2) + 4(−1) = −8.',
          'Adjugate is Cᵀ, whose second row is column 2 of C: [2, 1, −1].',
          'Compute y = (1 / det(A)) · [2, 1, −1] · [16, 0, 8]ᵀ = (32 + 0 − 8) / (−8) = −3.',
        ],
        takeaway: 'Never forget the transpose in A⁻¹ = Cᵀ / det(A): column j of C becomes row j of A⁻¹.',
      },
    ],
    traps: [
      {
        id: 'em-m2-t1',
        moduleId: 'em-m2',
        title: 'Adjugate Transpose Trap',
        statement:
          'If C is the matrix of cofactors of an invertible 3×3 matrix A, which formula equals A⁻¹?',
        choices: [
          { id: 'a', label: 'C / det(A)' },
          { id: 'b', label: 'Cᵀ / det(A)' },
          { id: 'c', label: 'det(A) · Cᵀ' },
          { id: 'd', label: '−Cᵀ / det(A)' },
        ],
        correctChoiceId: 'b',
        explanation:
          'The adjugate matrix is the transpose of the cofactor matrix (adj(A) = Cᵀ), so A⁻¹ = Cᵀ / det(A).',
        examRule: 'Always transpose the cofactor matrix C before dividing by det(A).',
      },
      {
        id: 'em-m2-t2',
        moduleId: 'em-m2',
        title: 'Scalar Scaling vs. Determinant Linearity',
        statement:
          'Let A and B be 4×4 matrices with det(A) = 2 and det(B) = 3. Which identity is guaranteed to hold?',
        choices: [
          { id: 'a', label: 'det(A + B) = 5' },
          { id: 'b', label: 'det(2A) = 4' },
          { id: 'c', label: 'det(−A) = +2 and det(2A) = 32' },
          { id: 'd', label: 'det(A⁻¹) = −2' },
        ],
        correctChoiceId: 'c',
        explanation:
          'Because n = 4 is even, det(−A) = (−1)⁴ det(A) = +2 and det(2A) = 2⁴ det(A) = 16 × 2 = 32. Determinants are NOT additive!',
        examRule: 'det(kA) = k^n det(A) for n×n matrices, and det(A + B) ≠ det(A) + det(B).',
      },
    ],
  },
  {
    id: 'em-m3',
    number: 3,
    weekLabel: 'Week 3 · Kreyszig 7.4, 7.9',
    title: 'Vector Spaces, Subspaces, Linear Independence & Rank',
    shortTitle: 'Vector Spaces & Rank',
    summary:
      'Verify vector-space and subspace axioms (zero vector and closure under addition and scalar multiplication), test linear combinations and linear independence via OBE, and determine matrix rank.',
    textbookRef: 'Kreyszig 10th Ed. Ch. 7.4, 7.9 · Anton Ch. 4.1–4.4 · MA2072 Week 3',
    bilingualTerms: [
      { en: 'Vector space / Subspace', id: 'Ruang vektor / Subruang' },
      { en: 'Spanning set', id: 'Himpunan pembangun' },
      { en: 'Linearly independent', id: 'Bebas linear' },
      { en: 'Matrix rank', id: 'Rank matriks' },
    ],
    visualizerKind: 'em-rref-matrix',
    formulas: [
      {
        id: 'em-m3-f1',
        label: 'Three-Step Subspace Test',
        expression: '(1) 0 ∈ W,   (2) u, v ∈ W ⇒ u + v ∈ W,   (3) u ∈ W, k ∈ R ⇒ ku ∈ W',
        note: 'Equivalently, W is nonempty and closed under αu + βv for all scalars α, β.',
      },
      {
        id: 'em-m3-f2',
        label: 'Linear Combination Membership',
        expression: 'c ∈ span{v_1, …, v_k}  ⟺  [v_1  ···  v_k | c] is consistent',
        note: 'Row-reducing the augmented column matrix simultaneously checks membership and finds weights.',
      },
      {
        id: 'em-m3-f3',
        label: 'Linear Independence Criterion',
        expression: 'c_1 v_1 + ··· + c_k v_k = 0  only for c_i = 0  ⟺  rank([v_1 ··· v_k]) = k',
        note: 'Every column of the vector-column matrix must have a leading 1 (pivot).',
      },
      {
        id: 'em-m3-f4',
        label: 'Matrix Rank & Pivot Count',
        expression: 'rank(A) = number of nonzero rows in REF(A) = number of pivots',
        note: 'In R^n, any set of more than n vectors is automatically linearly dependent.',
      },
    ],
    problems: [
      {
        id: 'em-m3-p1',
        moduleId: 'em-m3',
        stepNumber: 1,
        title: 'Identifying a Valid Subspace of R³',
        category: 'guided',
        prompt:
          'Which of the following subsets of R³ satisfies all subspace axioms (contains the zero vector and is closed under addition and scalar multiplication)?',
        formulaHint: 'Check 0 ∈ W first, then check whether summing two elements stays inside W.',
        inputLabel: 'Select the valid subspace',
        inputPlaceholder: 'Select an option',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: 'W₁ = { (x, y, z) ∈ R³ : x − 2y + 3z = 1 }' },
            { id: 'b', label: 'W₂ = { (x, y, z) ∈ R³ : xyz = 0 }' },
            { id: 'c', label: 'W₃ = { (x, y, z) ∈ R³ : x = 2y − z }' },
            { id: 'd', label: 'W₄ = { (1, y, z) ∈ R³ : y, z ∈ R }' },
          ],
          correctChoiceId: 'c',
          canonicalDisplay: 'W₃ = { (x, y, z) ∈ R³ : x = 2y − z }',
        },
        derivationSteps: [
          'W₁ and W₄ do not contain (0, 0, 0), so both immediately fail.',
          'W₂ contains (0, 0, 0), (1, 0, 0), and (0, 1, 1), but their sum (1, 1, 1) has xyz = 1 ≠ 0, failing closure under addition.',
          'W₃ is a homogeneous plane x − 2y + z = 0 through the origin, closed under all linear combinations.',
        ],
        takeaway: 'Every homogeneous linear equation a₁x + a₂y + a₃z = 0 defines a valid subspace of R³.',
      },
      {
        id: 'em-m3-p2',
        moduleId: 'em-m3',
        stepNumber: 2,
        title: 'Linear Combination Scalar Recovery (MA2072 UTS)',
        category: 'guided',
        prompt:
          'Express (3, 1, 5)ᵀ = α (0, −2, 2)ᵀ + β (1, 3, −1)ᵀ. Determine the scalar coefficient α.',
        givenBullets: [
          'Target vector c = (3, 1, 5)ᵀ',
          'Basis vectors v₁ = (0, −2, 2)ᵀ, v₂ = (1, 3, −1)ᵀ',
        ],
        formulaHint: 'Read row 1 first: 0·α + 1·β = 3 gives β directly, then solve row 2 for α.',
        inputLabel: 'Scalar α',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 4,
          tolerance: 0.01,
          canonicalDisplay: 'α = 4 (with β = 3)',
          commonMistakes: [
            {
              value: 3,
              tolerance: 0.05,
              diagnosis: '3 is the value of β, not α! Substitute β = 3 into −2α + 3β = 1.',
            },
            {
              value: -4,
              tolerance: 0.05,
              diagnosis: 'Sign error: −2α + 9 = 1 ⇒ −2α = −8 ⇒ α = +4.',
            },
          ],
        },
        derivationSteps: [
          'First coordinate: 0·α + 1·β = 3 ⇒ β = 3.',
          'Second coordinate: −2α + 3(3) = 1 ⇒ −2α = −8 ⇒ α = 4.',
          'Check third coordinate: 2(4) − 3 = 5, confirming consistency.',
        ],
        checkpoints: [
          {
            id: 'em-m3-p2-s1',
            label: 'Scalar β from first coordinate: 0·α + 1·β = 3',
            placeholder: 'e.g. 3',
            expected: 3,
            tolerance: 0.01,
            hint: 'The first coordinate gives β = 3 directly.',
          },
          {
            id: 'em-m3-p2-s2',
            label: 'Value of −2α from second coordinate: 1 − 3β',
            placeholder: 'e.g. 1 - 3*3',
            expected: -8,
            tolerance: 0.01,
            hint: 'Substitute β = 3 into −2α + 3β = 1 ⇒ −2α = 1 − 9 = −8.',
          },
          {
            id: 'em-m3-p2-s3',
            label: 'Scalar α = (−8) / (−2)',
            placeholder: 'e.g. 4',
            expected: 4,
            tolerance: 0.01,
            hint: 'Divide −8 by −2 to get α = 4.',
          },
        ],
        takeaway: 'Writing c = αv₁ + βv₂ is equivalent to solving the linear system [v₁ v₂ | c].',
      },
      {
        id: 'em-m3-p3',
        moduleId: 'em-m3',
        stepNumber: 3,
        title: 'Matrix Rank & Linear Independence Check (MA2072 UTS)',
        category: 'case-study',
        caseStudyTitle: 'MA2072 Column-Rank Diagnostic',
        prompt:
          'Form matrix A whose columns are S = { (1, 1, 2)ᵀ, (0, −1, 1)ᵀ, (2, 3, 3)ᵀ }, so A = [[1, 0, 2], [1, −1, 3], [2, 1, 3]]. Reduce A to row echelon form to find rank(A).',
        givenBullets: [
          'Row 1: [1, 0, 2]',
          'Row 2: [1, −1, 3]',
          'Row 3: [2, 1, 3]',
        ],
        formulaHint: 'Subtract R₁ from R₂ and 2R₁ from R₃, then add the new R₂ to R₃.',
        inputLabel: 'rank(A)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 2,
          tolerance: 0.01,
          canonicalDisplay: 'rank(A) = 2 (S is linearly dependent)',
          commonMistakes: [
            {
              value: 3,
              tolerance: 0.05,
              diagnosis: 'Notice col 3 = 2·col 1 − col 2, so Row 3 reduces completely to zeros.',
            },
          ],
        },
        derivationSteps: [
          'R₂ ← R₂ − R₁ gives [0, −1, 1].',
          'R₃ ← R₃ − 2R₁ gives [0, 1, −1].',
          'R₃ ← R₃ + R₂ gives [0, 0, 0]. Two nonzero rows remain ⇒ rank(A) = 2.',
        ],
        takeaway: 'When rank(A) < number of columns, the column vectors are linearly dependent.',
      },
    ],
    traps: [
      {
        id: 'em-m3-t1',
        moduleId: 'em-m3',
        title: 'Passing Through Zero Is Not Enough',
        statement:
          'A student checks that (0, 0, 0) satisfies xyz = 0 and concludes W = {(x, y, z) ∈ R³ : xyz = 0} is a subspace of R³. Why is this wrong?',
        choices: [
          { id: 'a', label: '(0, 0, 0) actually does not satisfy xyz = 0' },
          { id: 'b', label: 'W fails closure under addition: (1, 0, 0) + (0, 1, 1) = (1, 1, 1) ∉ W' },
          { id: 'c', label: 'W fails closure under scalar multiplication by −1' },
          { id: 'd', label: 'W is a subspace of R² instead of R³' },
        ],
        correctChoiceId: 'b',
        explanation:
          'W contains 0 and is closed under scalar multiplication (k³xyz = 0), but the sum of two points on coordinate planes leaves the union of planes.',
        examRule: 'You must verify ALL three conditions: 0 ∈ W, closure under +, and closure under scalar ×.',
      },
      {
        id: 'em-m3-t2',
        moduleId: 'em-m3',
        title: 'Four Vectors in R³ Cannot Be Independent',
        statement:
          'Can a set of 4 nonzero vectors in R³ ever be linearly independent?',
        choices: [
          { id: 'a', label: 'Yes, if none is a scalar multiple of another' },
          { id: 'b', label: 'Yes, whenever all 4 vectors are mutually orthogonal' },
          { id: 'c', label: 'No, a 3×4 matrix has at most 3 pivots, leaving at least 1 free variable' },
          { id: 'd', label: 'Only if their components are integers' },
        ],
        correctChoiceId: 'c',
        explanation:
          'Any 3×4 matrix has rank ≤ min(3, 4) = 3 < 4, so Ac = 0 always has a nontrivial solution.',
        examRule: 'In an n-dimensional space, any set with more than n vectors is ALWAYS linearly dependent.',
      },
    ],
  },
  {
    id: 'em-m4',
    number: 4,
    weekLabel: 'Week 4 · Kreyszig 7.4, 7.9',
    title: 'Basis, Dimension, Nullspace & Rank-Nullity Theorem',
    shortTitle: 'Basis & Rank-Nullity',
    summary:
      'Extract bases and dimensions for row space, column space, and homogeneous nullspace (solution space) via RREF, extend independent sets to full bases, and apply the Rank-Nullity Dimension Theorem.',
    textbookRef: 'Kreyszig 10th Ed. Ch. 7.4, 7.9 · Anton Ch. 4.5–4.8 · MA2072 Week 4',
    bilingualTerms: [
      { en: 'Basis and Dimension', id: 'Basis dan Dimensi' },
      { en: 'Row space / Column space', id: 'Ruang baris / Ruang kolom' },
      { en: 'Nullspace / Solution space', id: 'Ruang nol / Ruang solusi' },
      { en: 'Rank-Nullity Theorem', id: 'Teorema Dimensi (Rank + Nulitas)' },
    ],
    visualizerKind: 'em-rref-matrix',
    formulas: [
      {
        id: 'em-m4-f1',
        label: 'Basis Requirements',
        expression: 'S = {v_1, …, v_k} is a basis of V  ⟺  S spans V AND S is linearly independent',
        note: 'If dim(V) = n, any n independent vectors (or n spanning vectors) form a basis.',
      },
      {
        id: 'em-m4-f2',
        label: 'Rank-Nullity Dimension Theorem',
        expression: 'rank(A) + nullity(A) = n   (for m × n matrix A)',
        note: 'rank(A) = # pivot columns; nullity(A) = dim(Null(A)) = # free variables.',
      },
      {
        id: 'em-m4-f3',
        label: 'Basis of Row(A) vs. Col(A)',
        expression: 'Row(A): nonzero rows of RREF(A);   Col(A): pivot columns of ORIGINAL A',
        note: 'Row operations change column dependencies in RREF, so always pull Col(A) from A.',
      },
      {
        id: 'em-m4-f4',
        label: 'Solution Space of Homogeneous SPLH',
        expression: 'dim({x : Ax = 0}) = nullity(A) = n − rank(A)',
        note: 'Assign 1 to one free variable and 0 to the rest to read off each basis vector.',
      },
    ],
    problems: [
      {
        id: 'em-m4-p1',
        moduleId: 'em-m4',
        stepNumber: 1,
        title: 'Rank from Free Parameter Count (MA2072 UTS)',
        category: 'guided',
        prompt:
          'A matrix A has 3 rows and 5 columns, and the system Ax = b always has infinitely many solutions with 2 free parameters. Determine rank(A).',
        givenBullets: [
          'Matrix shape: m = 3 rows, n = 5 columns',
          'Free parameters = nullity(A) = 2',
        ],
        formulaHint: 'Apply rank(A) + nullity(A) = n (number of columns).',
        inputLabel: 'rank(A)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 3,
          tolerance: 0.01,
          canonicalDisplay: 'rank(A) = 3 (and nullity = 2)',
          commonMistakes: [
            {
              value: 1,
              tolerance: 0.05,
              diagnosis: 'Used m = 3 rows instead of n = 5 columns! Rank-Nullity sums to columns n.',
            },
            {
              value: 2,
              tolerance: 0.05,
              diagnosis: '2 is the nullity (number of free parameters), not the rank.',
            },
          ],
        },
        derivationSteps: [
          'A is 3×5, so the domain dimension (number of columns) is n = 5.',
          'Having 2 free parameters means nullity(A) = 2.',
          'By Rank-Nullity, rank(A) = n − nullity(A) = 5 − 2 = 3.',
        ],
        takeaway: 'Rank-Nullity always sums to the number of COLUMNS n, never the number of rows m.',
      },
      {
        id: 'em-m4-p2',
        moduleId: 'em-m4',
        stepNumber: 2,
        title: 'Nullity of a 4×4 Homogeneous System (Kuis 1)',
        category: 'guided',
        prompt:
          'Find the nullity (dimension of the solution space) of the homogeneous system Bx = 0 where B = [[1, 0, 1, 1], [0, 1, −1, 1], [0, 2, −2, 2], [1, 1, 0, 2]].',
        givenBullets: [
          'Row 1: [1, 0, 1, 1]',
          'Row 2: [0, 1, −1, 1]',
          'Row 3: [0, 2, −2, 2]',
          'Row 4: [1, 1, 0, 2]',
        ],
        formulaHint: 'Notice R₃ = 2R₂ and R₄ = R₁ + R₂, then compute n − rank(B).',
        inputLabel: 'nullity(B)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 2,
          tolerance: 0.01,
          canonicalDisplay: 'nullity(B) = 2 (rank = 2, n = 4)',
          commonMistakes: [
            {
              value: 1,
              tolerance: 0.05,
              diagnosis: 'Both Row 3 and Row 4 vanish completely: R₃ = 2R₂ and R₄ = R₁ + R₂.',
            },
          ],
        },
        derivationSteps: [
          'R₃ − 2R₂ = [0, 0, 0, 0] and R₄ − R₁ − R₂ = [0, 0, 0, 0].',
          'Only Rows 1 and 2 remain with pivots in columns 1 and 2 ⇒ rank(B) = 2.',
          'With n = 4 columns, nullity(B) = 4 − 2 = 2.',
        ],
        takeaway: 'Spotting row dependencies like R₄ = R₁ + R₂ immediately gives rank and nullity.',
      },
      {
        id: 'em-m4-p3',
        moduleId: 'em-m4',
        stepNumber: 3,
        title: 'Selecting a Valid Basis for Col(A)',
        category: 'case-study',
        caseStudyTitle: 'Avoiding the RREF Column-Space Trap',
        prompt:
          'Matrix A = [[1, 2, 3], [2, 4, 7], [1, 2, 4]] reduces to RREF(A) = [[1, 2, 0], [0, 0, 1], [0, 0, 0]]. Which set is a valid basis for the column space Col(A)?',
        givenBullets: [
          'Original A has columns c₁ = (1, 2, 1)ᵀ, c₂ = (2, 4, 2)ᵀ, c₃ = (3, 7, 4)ᵀ',
          'RREF(A) has pivots in columns 1 and 3',
        ],
        formulaHint: 'Pivots in RREF(A) tell you WHICH column indices to select from the ORIGINAL matrix A.',
        inputLabel: 'Select the basis for Col(A)',
        inputPlaceholder: 'Select an option',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: '{ (1, 0, 0)ᵀ, (0, 1, 0)ᵀ } (pivot columns of RREF)' },
            { id: 'b', label: '{ (1, 2, 1)ᵀ, (3, 7, 4)ᵀ } (columns 1 and 3 of original A)' },
            { id: 'c', label: '{ (1, 2, 0), (0, 0, 1) } (nonzero rows of RREF)' },
            { id: 'd', label: '{ (1, 2, 1)ᵀ, (2, 4, 2)ᵀ } (first two columns of A)' },
          ],
          correctChoiceId: 'b',
          canonicalDisplay: '{ (1, 2, 1)ᵀ, (3, 7, 4)ᵀ }',
        },
        derivationSteps: [
          'RREF(A) has leading 1s in columns 1 and 3.',
          'Row operations preserve linear relations among columns, NOT the column space itself.',
          'Therefore, pick columns 1 and 3 of the ORIGINAL matrix A: (1, 2, 1)ᵀ and (3, 7, 4)ᵀ.',
        ],
        takeaway: 'Use RREF to identify pivot column indices, then always copy those columns from original A.',
      },
    ],
    traps: [
      {
        id: 'em-m4-t1',
        moduleId: 'em-m4',
        title: 'Never Take Col(A) Columns from RREF(A)',
        statement:
          'Why is {(1, 0, 0)ᵀ, (0, 1, 0)ᵀ} NOT generally a basis for Col(A) when RREF(A) = [[1, 2, 0], [0, 0, 1], [0, 0, 0]]?',
        choices: [
          { id: 'a', label: 'Row operations preserve Row(A) and Null(A), NOT the column space Col(A)' },
          { id: 'b', label: 'Because RREF columns are linearly dependent' },
          { id: 'c', label: 'Because Col(A) always has dimension 3' },
          { id: 'd', label: 'Because pivots must be in adjacent columns' },
        ],
        correctChoiceId: 'a',
        explanation:
          'Every vector in {(1,0,0)ᵀ, (0,1,0)ᵀ} has 0 in its third component, whereas original columns of A can have nonzero third entries.',
        examRule: 'Row ops preserve Row(A) and Null(A); pull Col(A) basis vectors from the original matrix A.',
      },
      {
        id: 'em-m4-t2',
        moduleId: 'em-m4',
        title: 'Row Count m vs. Column Count n in Rank-Nullity',
        statement:
          'For a 6×4 matrix A with rank(A) = 3, what is nullity(A)?',
        choices: [
          { id: 'a', label: '3 (because 6 − 3 = 3)' },
          { id: 'b', label: '1 (because 4 − 3 = 1)' },
          { id: 'c', label: '2 (because (6 + 4)/2 − 3 = 2)' },
          { id: 'd', label: '0 (since m > n)' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Null(A) lives in Rⁿ (domain dimension n = 4 columns), so rank(A) + nullity(A) = 4 ⇒ nullity(A) = 4 − 3 = 1.',
        examRule: 'rank(A) + nullity(A) = number of COLUMNS n.',
      },
    ],
  },
];
