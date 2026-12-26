import type { MathModuleSpec } from '../../../types/course.ts';

export const LINALG_MODULES_1_TO_4: readonly MathModuleSpec[] = [
  {
    id: 'la-m1',
    number: 1,
    weekLabel: 'Ch. 1 · Vectors',
    title: 'Vectors, Linear Combinations, Inner Products & Flops',
    shortTitle: 'Vectors & Inner Products',
    summary:
      'Represent real-world quantities as n-vectors, stack block vectors, track sparsity nnz(x), compute inner products (NPV & cash-flow replication), and count floating-point operations (flops).',
    textbookRef: 'Boyd & Vandenberghe VMLS Ch. 1 (Slides 1: Vector)',
    bilingualTerms: [
      { en: 'Inner product (dot product)', id: 'Hasil kali dalam (dot product)' },
      { en: 'Linear combination', id: 'Kombinasi linear' },
      { en: 'Sparsity / nnz(x)', id: 'Kejangan / jumlah entri tak-nol' },
      { en: 'Net Present Value (NPV)', id: 'Nilai Sekarang Bersih (NPV)' },
    ],
    visualizerKind: 'la-vector-geometry',
    formulas: [
      {
        id: 'la-m1-f1',
        label: 'Block Vector & Standard Basis',
        expression: 'x = (a, b, c) ∈ R^(k+m+p),  e_i has 1 at index i and 0 elsewhere',
        note: '0_n is the zero vector, 1_n is the ones vector; any x = Σ x_i e_i.',
      },
      {
        id: 'la-m1-f2',
        label: 'Linear Combination',
        expression: 'y = β_1 a_1 + β_2 a_2 + ··· + β_m a_m',
        note: 'β_i are scalar coefficients; affine if Σ β_i = 1, convex if also β_i ≥ 0.',
      },
      {
        id: 'la-m1-f3',
        label: 'Inner Product & Cash-Flow NPV',
        expression: 'a^T b = Σ_{i=1}^n a_i b_i,   NPV = d^T c  with  d_t = (1 + r)^{-(t-1)}',
        note: 'Commutative (a^T b = b^T a) and bilinear in both arguments.',
      },
      {
        id: 'la-m1-f4',
        label: 'Vector Operation Flop Counts',
        expression: 'x + y: n flops,   αx: n flops,   a^T b: 2n − 1 ≈ 2n flops',
        note: 'One flop = one scalar +, −, ×, or ÷; modern CPUs run ~10^9 flops/s (1 Gflop/s).',
      },
      {
        id: 'la-m1-f5',
        label: 'Sparsity & nnz(x)',
        expression: 'nnz(x) = |{ i : x_i ≠ 0 }| ≤ n',
        note: 'Sparse inner product costs ~2·min(nnz(a), nnz(b)) flops instead of 2n.',
      },
    ],
    problems: [
      {
        id: 'la-m1-p1',
        moduleId: 'la-m1',
        stepNumber: 1,
        title: 'Cash-Flow Replication via Linear Combination',
        category: 'guided',
        prompt:
          'Two 3-period loan cash-flow vectors are c₁ = (1, −1.1, 0) and c₂ = (0, 1, −1.1). We replicate a 2-period loan d = c₁ + 1.1 c₂ = (1, 0, d₃). Compute d₃.',
        givenBullets: ['c₁ = (1, −1.1, 0)', 'c₂ = (0, 1, −1.1)', 'd = c₁ + 1.1 c₂'],
        formulaHint: 'Evaluate entry-by-entry: d_i = (c₁)_i + 1.1 (c₂)_i.',
        inputLabel: 'Third entry d₃',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: -1.21,
          tolerance: 0.005,
          canonicalDisplay: '−1.21',
          commonMistakes: [
            {
              value: 1.21,
              tolerance: 0.01,
              diagnosis: 'Sign error: c₂ has −1.1 in entry 3, so 0 + 1.1(−1.1) = −1.21 (an outflow).',
            },
            {
              value: -2.2,
              tolerance: 0.01,
              diagnosis: 'You added −1.1 + (−1.1) instead of multiplying 1.1 × (−1.1) = −1.21.',
            },
          ],
        },
        derivationSteps: [
          'Entry 1: 1 + 1.1(0) = 1.',
          'Entry 2: −1.1 + 1.1(1) = 0 (intermediate payment cancels).',
          'Entry 3: 0 + 1.1(−1.1) = −1.21 (compounded 10% over two periods).',
        ],
        checkpoints: [
          {
            id: 'la-m1-p1-s1',
            label: 'Scaled second entry: 1.1 × (c₂)₂',
            placeholder: 'e.g. 1.1',
            expected: 1.1,
            tolerance: 0.005,
            hint: 'Multiply the scalar 1.1 by the 2nd entry of c₂ (which is 1).',
          },
          {
            id: 'la-m1-p1-s2',
            label: 'Combined entry 2: d₂ = (c₁)₂ + 1.1(c₂)₂',
            placeholder: 'e.g. 0',
            expected: 0,
            tolerance: 0.005,
            hint: 'Add −1.1 + 1.1(1) to confirm the intermediate cash flow cancels to 0.',
          },
          {
            id: 'la-m1-p1-s3',
            label: 'Scaled third entry: 1.1 × (c₂)₃',
            placeholder: 'e.g. 1.1*(-1.1)',
            expected: -1.21,
            tolerance: 0.005,
            hint: 'Watch the minus sign: 1.1 × (−1.1) = −1.21.',
          },
        ],
        takeaway: 'Linear combinations cancel intermediate cash flows to synthesize multi-period financial instruments.',
      },
      {
        id: 'la-m1-p2',
        moduleId: 'la-m1',
        stepNumber: 2,
        title: 'Net Present Value (NPV) Inner Product',
        category: 'guided',
        prompt:
          'A project has cash-flow vector c = (−100, 55, 60.5) at periods t = 0, 1, 2 with interest rate r = 0.10 (10%), so discount vector d = (1, 1/1.1, 1/1.21). Compute NPV = d^T c.',
        givenBullets: ['c = (−100, 55, 60.5)', 'd = (1, 1/1.1, 1/1.21)'],
        formulaHint: 'NPV = d^T c = d₁ c₁ + d₂ c₂ + d₃ c₃.',
        inputLabel: 'NPV = d^T c',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 0,
          tolerance: 0.01,
          canonicalDisplay: '0',
          commonMistakes: [
            {
              value: 15.5,
              tolerance: 0.1,
              diagnosis: 'You summed c without discounting (−100 + 55 + 60.5 = 15.5). Multiply by d first!',
            },
          ],
        },
        derivationSteps: [
          'Term 1: 1 × (−100) = −100.',
          'Term 2: (1/1.1) × 55 = 50.',
          'Term 3: (1/1.21) × 60.5 = 50.',
          'Sum: NPV = −100 + 50 + 50 = 0 (break-even at r = 10%).',
        ],
        takeaway: 'Discounting future cash flows is simply an inner product with the geometric discount vector d.',
      },
      {
        id: 'la-m1-p3',
        moduleId: 'la-m1',
        stepNumber: 3,
        title: 'Inner Product Complexity in Mflops',
        category: 'case-study',
        caseStudyTitle: 'VMLS Hardware Timing',
        prompt:
          'How many millions of flops (Mflops) does an exact dense inner product a^T b of two vectors of length n = 500,000 require? (Use the standard 2n approximation in Mflops.)',
        givenBullets: ['n = 500,000', 'Flop count ≈ 2n', '1 Mflop = 10^6 flops'],
        formulaHint: 'Flops ≈ 2n = 2 × 500,000; divide by 10^6 for Mflops.',
        inputLabel: 'Mflops',
        inputPlaceholder: 'Enter your answer',
        unitHint: 'Mflops',
        answerSpec: {
          kind: 'numeric',
          expected: 1,
          tolerance: 0.01,
          canonicalDisplay: '1 Mflop (10^6 flops)',
          commonMistakes: [
            {
              value: 0.5,
              tolerance: 0.01,
              diagnosis: 'You only counted the n multiplications and forgot the n − 1 additions (~2n total).',
            },
          ],
        },
        derivationSteps: [
          'An inner product of length n uses n multiplications and n − 1 additions = 2n − 1 ≈ 2n flops.',
          'For n = 500,000: 2 × 500,000 = 1,000,000 flops = 1 Mflop.',
        ],
        takeaway: 'Every dense inner product costs ~2n flops—this is the building block for matrix-vector (2mn) and QR (2mn²) costs.',
      },
    ],
    traps: [
      {
        id: 'la-m1-t1',
        moduleId: 'la-m1',
        title: 'Block Vector Dimension & Addition',
        statement:
          'Suppose a ∈ R^3 and b ∈ R^2, and we form the stacked block vector x = (a, b). Which operation is mathematically valid?',
        choices: [
          { id: 'a', label: 'a + b ∈ R^5' },
          { id: 'b', label: 'x ∈ R^5 and x^T 1_5 = a^T 1_3 + b^T 1_2' },
          { id: 'c', label: 'a^T b = a₁b₁ + a₂b₂' },
          { id: 'd', label: 'nnz(x) = 5 always' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Stacking a ∈ R^3 and b ∈ R^2 produces x ∈ R^5. You cannot add or take the inner product of vectors of different sizes, and nnz(x) can be smaller than 5 if any entry is zero.',
        examRule: 'Always check dimensions first: x + y and x^T y require identical length n.',
      },
      {
        id: 'la-m1-t2',
        moduleId: 'la-m1',
        title: 'Sparsity nnz(x) vs Dimension n',
        statement:
          'A vector x ∈ R^1000 represents a bag-of-words document where 985 entries are zero. What is nnz(x)?',
        choices: [
          { id: 'a', label: '1000' },
          { id: 'b', label: '985' },
          { id: 'c', label: '15' },
          { id: 'd', label: '0.015' },
        ],
        correctChoiceId: 'c',
        explanation:
          'nnz(x) stands for "number of nonzeros". With 985 zeros out of 1000 entries, nnz(x) = 1000 − 985 = 15.',
        examRule: 'nnz(x) counts non-zero entries, NOT zeros and NOT dimension n.',
      },
    ],
  },
  {
    id: 'la-m2',
    number: 2,
    weekLabel: 'Ch. 2 · Linear Functions',
    title: 'Linear & Affine Functions, Taylor Approximation & Regression',
    shortTitle: 'Linear & Affine Functions',
    summary:
      'Distinguish linear (f(x) = a^T x) from affine (f(x) = a^T x + b) maps, reconstruct a via f(e_i), linearize nonlinear functions with 1st-order Taylor gradients, and evaluate regression models.',
    textbookRef: 'Boyd & Vandenberghe VMLS Ch. 2 (Slides 2: Linear Functions)',
    bilingualTerms: [
      { en: 'Superposition', id: 'Superposisi' },
      { en: 'Affine function', id: 'Fungsi afin' },
      { en: 'Gradient / Taylor approximation', id: 'Gradien / aproksimasi Taylor' },
      { en: 'Regression model', id: 'Model regresi linear' },
    ],
    visualizerKind: 'la-vector-geometry',
    formulas: [
      {
        id: 'la-m2-f1',
        label: 'Superposition Property',
        expression: 'f(αx + βy) = αf(x) + βf(y)   for all x, y ∈ R^n and α, β ∈ R',
        note: 'Implies f(0) = 0; any function with f(0) ≠ 0 is NOT linear.',
      },
      {
        id: 'la-m2-f2',
        label: 'Inner-Product Representation',
        expression: 'f(x) = a^T x   where  a_i = f(e_i)',
        note: 'Every scalar linear function on R^n is uniquely an inner product with a.',
      },
      {
        id: 'la-m2-f3',
        label: 'Affine Function & Restricted Superposition',
        expression: 'f(x) = a^T x + b   ⟺   f(αx + βy) = αf(x) + βf(y)  when  α + β = 1',
        note: 'Here b = f(0) and a_i = f(e_i) − f(0).',
      },
      {
        id: 'la-m2-f4',
        label: 'First-Order Taylor Approximation',
        expression: 'f̂(x) = f(z) + ∇f(z)^T (x − z)',
        note: 'An affine function of x that matches f and its partial derivatives at z.',
      },
      {
        id: 'la-m2-f5',
        label: 'Regression Model',
        expression: 'ŷ = x^T β + v',
        note: 'x = feature vector, β = weight vector, v = offset (intercept).',
      },
    ],
    problems: [
      {
        id: 'la-m2-p1',
        moduleId: 'la-m2',
        stepNumber: 1,
        title: 'Recovering Linear Weights via Standard Basis',
        category: 'guided',
        prompt:
          'A function f: R^3 → R is affine with f(0) = 4, f(e₁) = 7, f(e₂) = 2, and f(e₃) = 4. Compute f(x) for x = (2, −1, 5).',
        givenBullets: ['f(0) = b = 4', 'f(e₁) = 7, f(e₂) = 2, f(e₃) = 4', 'x = (2, −1, 5)'],
        formulaHint: 'a_i = f(e_i) − f(0), then f(x) = a^T x + b.',
        inputLabel: 'f(2, −1, 5)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 12,
          tolerance: 0.01,
          canonicalDisplay: '12',
          commonMistakes: [
            {
              value: 36,
              tolerance: 0.1,
              diagnosis: 'You used a = (7, 2, 4) directly without subtracting f(0) = 4 from each f(e_i)!',
            },
          ],
        },
        derivationSteps: [
          'Offset b = f(0) = 4.',
          'Weights: a₁ = 7 − 4 = 3, a₂ = 2 − 4 = −2, a₃ = 4 − 4 = 0.',
          'Evaluate: f(x) = 3(2) + (−2)(−1) + 0(5) + 4 = 6 + 2 + 0 + 4 = 12.',
        ],
        checkpoints: [
          {
            id: 'la-m2-p1-s1',
            label: 'First linear weight a₁ = f(e₁) − f(0)',
            placeholder: 'e.g. 7 - 4',
            expected: 3,
            tolerance: 0.01,
            hint: 'Subtract the offset f(0) = 4 from f(e₁) = 7 to get a₁ = 3.',
          },
          {
            id: 'la-m2-p1-s2',
            label: 'Second linear weight a₂ = f(e₂) − f(0)',
            placeholder: 'e.g. 2 - 4',
            expected: -2,
            tolerance: 0.01,
            hint: 'Subtract f(0) = 4 from f(e₂) = 2 to get a₂ = −2.',
          },
          {
            id: 'la-m2-p1-s3',
            label: 'Affine evaluation f(2, −1, 5) = a^T x + b',
            placeholder: 'e.g. 3*2 + (-2)*(-1) + 4',
            expected: 12,
            tolerance: 0.01,
            hint: 'With a = (3, −2, 0) and b = 4, compute 3(2) + (−2)(−1) + 0(5) + 4 = 12.',
          },
        ],
        takeaway: 'For an affine function, always subtract f(0) before reading weights from f(e_i).',
      },
      {
        id: 'la-m2-p2',
        moduleId: 'la-m2',
        stepNumber: 2,
        title: 'VMLS House Price Regression Model',
        category: 'case-study',
        caseStudyTitle: 'VMLS Ch. 2 House Price Regression',
        prompt:
          'The VMLS house price regression model uses features x = (area in 1000 sq ft, bedrooms) with β = (148.73, −18.85) and offset v = 54.40 (in $1000s). Predict the price ŷ (in $1000s) for a 2,000 sq ft house (x₁ = 2) with 3 bedrooms (x₂ = 3).',
        givenBullets: ['x = (2, 3)', 'β = (148.73, −18.85)', 'v = 54.40'],
        formulaHint: 'ŷ = x^T β + v = x₁ β₁ + x₂ β₂ + v.',
        inputLabel: 'Predicted price ŷ ($1000s)',
        inputPlaceholder: 'Enter your answer',
        unitHint: '$1000s',
        answerSpec: {
          kind: 'numeric',
          expected: 295.31,
          tolerance: 0.05,
          canonicalDisplay: '295.31 ($295,310)',
          commonMistakes: [
            {
              value: 240.91,
              tolerance: 0.1,
              diagnosis: 'You forgot to add the intercept offset v = 54.40!',
            },
          ],
        },
        derivationSteps: [
          'x^T β = 2(148.73) + 3(−18.85) = 297.46 − 56.55 = 240.91.',
          'Add offset v: ŷ = 240.91 + 54.40 = 295.31 ($295.31k).',
        ],
        takeaway: 'Regression is an affine function of features; a negative β_i reflects holding other correlated features fixed.',
      },
      {
        id: 'la-m2-p3',
        moduleId: 'la-m2',
        stepNumber: 3,
        title: 'First-Order Taylor Approximation',
        category: 'guided',
        prompt:
          'Let f(x₁, x₂) = x₁² + 3x₁x₂. Compute the 1st-order Taylor approximation f̂(x) at x = (1.1, 1.8) expanded around z = (1, 2).',
        givenBullets: ['f(z) = 1² + 3(1)(2) = 7', '∇f(x) = (2x₁ + 3x₂, 3x₁)', 'z = (1, 2),  x − z = (0.1, −0.2)'],
        formulaHint: 'f̂(x) = f(z) + ∇f(z)^T (x − z).',
        inputLabel: 'Taylor approximation f̂(1.1, 1.8)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 7.2,
          tolerance: 0.01,
          canonicalDisplay: '7.2',
          commonMistakes: [
            {
              value: 7.15,
              tolerance: 0.01,
              diagnosis: '7.15 is the exact value f(1.1, 1.8), not the 1st-order Taylor approximation f̂(1.1, 1.8) = 7.2.',
            },
          ],
        },
        derivationSteps: [
          'At z = (1, 2): f(z) = 1 + 6 = 7.',
          'Gradient at z: ∇f(z) = (2(1) + 3(2), 3(1)) = (8, 3).',
          'Step: x − z = (0.1, −0.2).',
          'f̂(x) = 7 + 8(0.1) + 3(−0.2) = 7 + 0.8 − 0.6 = 7.2.',
        ],
        checkpoints: [
          {
            id: 'la-m2-p3-s1',
            label: 'First partial derivative ∂f/∂x₁ at z = (1, 2)',
            placeholder: 'e.g. 2*1 + 3*2',
            expected: 8,
            tolerance: 0.01,
            hint: 'Evaluate 2x₁ + 3x₂ at (1, 2): 2(1) + 3(2) = 8.',
          },
          {
            id: 'la-m2-p3-s2',
            label: 'Linearized increment ∇f(z)^T (x − z)',
            placeholder: 'e.g. 8*0.1 + 3*(-0.2)',
            expected: 0.2,
            tolerance: 0.005,
            hint: 'Take the inner product (8, 3)^T (0.1, −0.2) = 0.8 − 0.6 = 0.2.',
          },
          {
            id: 'la-m2-p3-s3',
            label: 'First-order Taylor approximation f̂(1.1, 1.8)',
            placeholder: 'e.g. 7 + 0.2',
            expected: 7.2,
            tolerance: 0.01,
            hint: 'Add f(z) = 7 and the linear increment 0.2 to get 7.2.',
          },
        ],
        takeaway: 'First-order Taylor replaces a smooth nonlinear surface near z with its tangent affine hyperplane.',
      },
    ],
    traps: [
      {
        id: 'la-m2-t1',
        moduleId: 'la-m2',
        title: 'Linear vs. Affine Trap',
        statement:
          'Which of the following functions f: R^2 → R is strictly LINEAR (satisfies full superposition)?',
        choices: [
          { id: 'a', label: 'f(x) = 3x₁ − 2x₂ + 5' },
          { id: 'b', label: 'f(x) = x₁ x₂' },
          { id: 'c', label: 'f(x) = 4x₁ − 7x₂' },
          { id: 'd', label: 'f(x) = |x₁| + |x₂|' },
        ],
        correctChoiceId: 'c',
        explanation:
          'Only f(x) = 4x₁ − 7x₂ = (4, −7)^T x satisfies f(αx + βy) = αf(x) + βf(y). Choice (a) is affine (f(0) = 5 ≠ 0), (b) is quadratic, and (d) fails negative scaling.',
        examRule: 'Quick test: if f(0) ≠ 0, it can be affine at best—NEVER linear.',
      },
      {
        id: 'la-m2-t2',
        moduleId: 'la-m2',
        title: 'Affine Superposition Condition',
        statement:
          'For an affine function f(x) = a^T x + b with b ≠ 0, when does f(αx + βy) = αf(x) + βf(y) hold for all x, y?',
        choices: [
          { id: 'a', label: 'For all scalars α, β ∈ R' },
          { id: 'b', label: 'Only when α + β = 1' },
          { id: 'c', label: 'Only when α = β = 0' },
          { id: 'd', label: 'Never, unless b = 0' },
        ],
        correctChoiceId: 'b',
        explanation:
          'αf(x) + βf(y) = a^T(αx + βy) + (α + β)b, which equals a^T(αx + βy) + b if and only if α + β = 1.',
        examRule: 'Affine maps preserve affine combinations (weights summing to 1).',
      },
    ],
  },
  {
    id: 'la-m3',
    number: 3,
    weekLabel: 'Ch. 3 · Norm & Distance',
    title: 'Norms, RMS, Chebyshev Bound, Angle & Correlation',
    shortTitle: 'Norm, Distance & Correlation',
    summary:
      'Measure vector magnitude via Euclidean norm and RMS, bound large entries with Chebyshev, link mean/std/RMS via Pythagoras, and compute angles and correlation coefficients.',
    textbookRef: 'Boyd & Vandenberghe VMLS Ch. 3 (Slides 3: Norm and Distance)',
    bilingualTerms: [
      { en: 'Euclidean norm', id: 'Norma Euclidean' },
      { en: 'Root-mean-square (RMS)', id: 'Akar rata-rata kuadrat (RMS)' },
      { en: 'De-meaned vector', id: 'Vektor terpusat (de-meaned)' },
      { en: 'Correlation coefficient', id: 'Koefisien korelasi' },
    ],
    visualizerKind: 'la-vector-geometry',
    formulas: [
      {
        id: 'la-m3-f1',
        label: 'Euclidean Norm & RMS Value',
        expression: '‖x‖ = √(x^T x),   rms(x) = ‖x‖ / √n',
        note: 'rms(x) measures typical entry size independent of dimension n.',
      },
      {
        id: 'la-m3-f2',
        label: 'Chebyshev Inequality for Vectors',
        expression: 'k ≤ ‖x‖² / a²,   k / n ≤ (rms(x) / a)²',
        note: 'k = number of entries with |x_i| ≥ a. Also fraction with |x_i − avg| ≥ α·std is ≤ 1/α².',
      },
      {
        id: 'la-m3-f3',
        label: 'De-meaned Vector, Std & RMS Identity',
        expression: 'x̃ = x − avg(x)1,   std(x) = rms(x̃),   rms(x)² = avg(x)² + std(x)²',
        note: 'Pythagorean identity because x̃ ⊥ 1.',
      },
      {
        id: 'la-m3-f4',
        label: 'Cauchy–Schwarz & Angle Between Vectors',
        expression: '|a^T b| ≤ ‖a‖ ‖b‖,   ∠(a, b) = arccos( a^T b / (‖a‖ ‖b‖) )',
        note: 'Orthogonal: a^T b = 0 (angle = π/2). Spherical distance on radius R is R·∠(a, b).',
      },
      {
        id: 'la-m3-f5',
        label: 'Correlation Coefficient ρ',
        expression: 'ρ = (ã^T b̃) / (‖ã‖ ‖b̃‖) = cos ∠(ã, b̃) ∈ [−1, 1]',
        note: 'Correlation is the cosine of the angle between the DE-MEANED vectors ã and b̃.',
      },
    ],
    problems: [
      {
        id: 'la-m3-p1',
        moduleId: 'la-m3',
        stepNumber: 1,
        title: 'Norm, RMS & RMS-Mean-Std Identity',
        category: 'guided',
        prompt:
          'A signal vector x ∈ R^4 has avg(x) = 3 and std(x) = 4. Using the VMLS RMS identity, compute rms(x).',
        givenBullets: ['avg(x) = 3', 'std(x) = 4', 'rms(x)² = avg(x)² + std(x)²'],
        formulaHint: 'rms(x) = √(avg(x)² + std(x)²).',
        inputLabel: 'rms(x)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 5,
          tolerance: 0.01,
          canonicalDisplay: '5',
          commonMistakes: [
            {
              value: 7,
              tolerance: 0.05,
              diagnosis: 'RMS is the Pythagorean sum √(3² + 4²) = 5, not the linear sum 3 + 4 = 7.',
            },
          ],
        },
        derivationSteps: [
          'Because the de-meaned vector x̃ is orthogonal to 1, rms(x)² = avg(x)² + std(x)².',
          'rms(x) = √(3² + 4²) = √(9 + 16) = 5.',
        ],
        takeaway: 'rms(x)² = avg(x)² + std(x)² connects DC offset (mean), AC variation (std), and total RMS power.',
      },
      {
        id: 'la-m3-p2',
        moduleId: 'la-m3',
        stepNumber: 2,
        title: 'Chebyshev Bound on Outlier Entries',
        category: 'guided',
        prompt:
          'A vector x ∈ R^100 has rms(x) = 2. According to the Chebyshev inequality, at most how many entries of x can satisfy |x_i| ≥ 4?',
        givenBullets: ['n = 100', 'rms(x) = 2 ⇒ ‖x‖² = n·rms(x)² = 400', 'Threshold a = 4'],
        formulaHint: 'k ≤ ‖x‖² / a² = n · (rms(x) / a)².',
        inputLabel: 'Maximum count k',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 25,
          tolerance: 0.01,
          canonicalDisplay: '25 entries (at most 25%)',
          commonMistakes: [
            {
              value: 50,
              tolerance: 0.1,
              diagnosis: 'You used rms(x)/a = 0.5 instead of squaring (rms(x)/a)² = 0.25.',
            },
          ],
        },
        derivationSteps: [
          '‖x‖² = n · rms(x)² = 100 × 4 = 400.',
          'By Chebyshev: k ≤ ‖x‖² / a² = 400 / 4² = 400 / 16 = 25.',
        ],
        takeaway: 'Chebyshev bounds outliers for ANY vector with zero distributional assumptions.',
      },
      {
        id: 'la-m3-p3',
        moduleId: 'la-m3',
        stepNumber: 3,
        title: 'Correlation Coefficient of Two Data Vectors',
        category: 'case-study',
        caseStudyTitle: 'De-meaned Angle & Correlation',
        prompt:
          'Let a = (1, 2, 3) and b = (4, 4, 1). Compute their correlation coefficient ρ = (ã^T b̃) / (‖ã‖ ‖b̃‖). (Round to 3 decimals.)',
        givenBullets: ['a = (1, 2, 3) ⇒ avg(a) = 2, ã = (−1, 0, 1)', 'b = (4, 4, 1) ⇒ avg(b) = 3, b̃ = (1, 1, −2)'],
        formulaHint: 'Compute ã^T b̃, ‖ã‖ = √2, and ‖b̃‖ = √6.',
        inputLabel: 'Correlation ρ',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: -0.866025,
          tolerance: 0.005,
          canonicalDisplay: '−√3 / 2 ≈ −0.866',
          commonMistakes: [
            {
              value: 0.866,
              tolerance: 0.01,
              diagnosis: 'Sign error: ã^T b̃ = (−1)(1) + 0(1) + 1(−2) = −3, so ρ is negative!',
            },
            {
              value: 0.696,
              tolerance: 0.02,
              diagnosis: 'You computed cos ∠(a, b) = a^T b / (‖a‖‖b‖) without de-meaning a and b first!',
            },
          ],
        },
        derivationSteps: [
          'De-mean a: avg(a) = 2 ⇒ ã = (−1, 0, 1), ‖ã‖ = √2.',
          'De-mean b: avg(b) = 3 ⇒ b̃ = (1, 1, −2), ‖b̃‖ = √(1 + 1 + 4) = √6.',
          'Inner product: ã^T b̃ = −1 + 0 − 2 = −3.',
          'ρ = −3 / (√2 · √6) = −3 / √12 = −√3 / 2 ≈ −0.866.',
        ],
        checkpoints: [
          {
            id: 'la-m3-p3-s1',
            label: 'De-meaned inner product ã^T b̃',
            placeholder: 'e.g. -3',
            expected: -3,
            tolerance: 0.01,
            hint: 'Compute (−1)(1) + (0)(1) + (1)(−2) = −3.',
          },
          {
            id: 'la-m3-p3-s2',
            label: 'Squared norm ‖ã‖² = ã^T ã',
            placeholder: 'e.g. 2',
            expected: 2,
            tolerance: 0.01,
            hint: 'Sum the squares of ã = (−1, 0, 1): (−1)² + 0² + 1² = 2.',
          },
          {
            id: 'la-m3-p3-s3',
            label: 'Squared norm ‖b̃‖² = b̃^T b̃',
            placeholder: 'e.g. 6',
            expected: 6,
            tolerance: 0.01,
            hint: 'Sum the squares of b̃ = (1, 1, −2): 1² + 1² + (−2)² = 6.',
          },
        ],
        takeaway: 'Never compute correlation on raw vectors—always subtract each vector’s mean first.',
      },
    ],
    traps: [
      {
        id: 'la-m3-t1',
        moduleId: 'la-m3',
        title: 'Orthogonal vs. Uncorrelated',
        statement:
          'Two nonzero vectors a and b are orthogonal (a^T b = 0). Must their correlation coefficient ρ be 0?',
        choices: [
          { id: 'a', label: 'Yes, orthogonal always implies uncorrelated' },
          { id: 'b', label: 'No — ρ = 0 requires ã^T b̃ = 0 (orthogonal AFTER de-meaning)' },
          { id: 'c', label: 'Yes, whenever ‖a‖ = ‖b‖' },
          { id: 'd', label: 'Only if all entries are positive' },
        ],
        correctChoiceId: 'b',
        explanation:
          'For example, a = (1, 0) and b = (0, 1) have a^T b = 0, yet ã = (0.5, −0.5) and b̃ = (−0.5, 0.5), giving ρ = −1!',
        examRule: 'Orthogonal means a^T b = 0; uncorrelated means ã^T b̃ = 0. They coincide only if at least one vector has mean 0.',
      },
      {
        id: 'la-m3-t2',
        moduleId: 'la-m3',
        title: 'Distance Triangle Inequality',
        statement:
          'If dist(a, b) = 3 and dist(b, c) = 4, what is the tightest guaranteed upper bound on dist(a, c)?',
        choices: [
          { id: 'a', label: '5 (Pythagoras)' },
          { id: 'b', label: '7 (Triangle inequality)' },
          { id: 'c', label: '12' },
          { id: 'd', label: '1' },
        ],
        correctChoiceId: 'b',
        explanation:
          'By the triangle inequality, ‖a − c‖ ≤ ‖a − b‖ + ‖b − c‖ = 3 + 4 = 7 (equality when a, b, c are collinear).',
        examRule: 'Pythagoras (5) only holds when (a − b) ⊥ (b − c); in general use ‖a − c‖ ≤ ‖a − b‖ + ‖b − c‖.',
      },
    ],
  },
  {
    id: 'la-m4',
    number: 4,
    weekLabel: 'Ch. 6–7 · Matrices',
    title: 'Matrices, Graph Incidence, Dirichlet Energy & Toeplitz Convolution',
    shortTitle: 'Matrices & Graph Incidence',
    summary:
      'Master matrix-vector views, sparse flops, 2D rotations, directed-graph incidence matrices (flow conservation Ax = 0 & Dirichlet energy ‖A^T v‖²), and Toeplitz convolution matrices.',
    textbookRef: 'Boyd & Vandenberghe VMLS Ch. 6–7 (Slides 4: Matrices)',
    bilingualTerms: [
      { en: 'Incidence matrix', id: 'Matriks insidensi graf' },
      { en: 'Dirichlet energy', id: 'Energi Dirichlet' },
      { en: 'Toeplitz matrix', id: 'Matriks Toeplitz' },
      { en: 'Frobenius norm', id: 'Norma Frobenius' },
    ],
    visualizerKind: 'la-matrix-dynamics',
    formulas: [
      {
        id: 'la-m4-f1',
        label: 'Matrix-Vector Product & Flops',
        expression: 'y = Ax = Σ_{j=1}^n x_j a_j,   dense: 2mn flops,   sparse: 2·nnz(A) flops',
        note: 'Row view: y_i = (row i)^T x. Column view: linear combination of columns of A.',
      },
      {
        id: 'la-m4-f2',
        label: 'Matrix Frobenius Norm',
        expression: '‖A‖ = √( Σ_{i=1}^m Σ_{j=1}^n A_{ij}² )',
        note: 'Same as the Euclidean norm of A stacked into a single mn-vector.',
      },
      {
        id: 'la-m4-f3',
        label: '2D Counter-Clockwise Rotation Matrix',
        expression: 'R(θ) = [[cos θ, −sin θ], [sin θ, cos θ]]',
        note: 'Preserves norms and angles: R(θ)^T R(θ) = I.',
      },
      {
        id: 'la-m4-f4',
        label: 'Graph Incidence: Flow Conservation & Dirichlet Energy',
        expression: '(Ax)_i = net outflow at node i;   u = A^T v (edge diffs);   D(v) = ‖A^T v‖²',
        note: 'A_{ij} = +1 if edge j points INTO node i, −1 if edge j leaves node i, 0 otherwise. Circulation: Ax = 0.',
      },
      {
        id: 'la-m4-f5',
        label: 'Convolution & Toeplitz Matrix',
        expression: 'c = a * b = T(b) a ∈ R^{n+m−1},   c_k = Σ_{i+j=k+1} a_i b_j',
        note: 'Moving average and polynomial multiplication are Toeplitz matrix-vector products.',
      },
    ],
    problems: [
      {
        id: 'la-m4-p1',
        moduleId: 'la-m4',
        stepNumber: 1,
        title: 'Dirichlet Energy on a 3-Node Path Graph',
        category: 'guided',
        prompt:
          'A 3-node path graph has edges 1→2 and 2→3, and node potential vector v = (1, 3, 7). Compute the Dirichlet energy D(v) = ‖A^T v‖² = Σ_{(i→k)} (v_k − v_i)².',
        givenBullets: ['Edge 1: node 1 → node 2 (v₂ − v₁ = 2)', 'Edge 2: node 2 → node 3 (v₃ − v₂ = 4)'],
        formulaHint: 'D(v) = (v₂ − v₁)² + (v₃ − v₂)².',
        inputLabel: 'Dirichlet energy D(v)',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 20,
          tolerance: 0.01,
          canonicalDisplay: '20',
          commonMistakes: [
            {
              value: 6,
              tolerance: 0.05,
              diagnosis: 'You summed the differences (2 + 4 = 6) instead of summing their squares (2² + 4² = 20).',
            },
            {
              value: 4.472,
              tolerance: 0.05,
              diagnosis: 'Dirichlet energy is ‖A^T v‖² (squared norm = 20), not ‖A^T v‖ = √20 ≈ 4.472.',
            },
          ],
        },
        derivationSteps: [
          'Edge potential differences u = A^T v = (v₂ − v₁, v₃ − v₂) = (2, 4).',
          'Dirichlet energy D(v) = ‖u‖² = 2² + 4² = 4 + 16 = 20.',
        ],
        takeaway: 'Dirichlet energy ‖A^T v‖² measures total roughness across graph edges—and reappears as smoothness regularization in Ch. 15.',
      },
      {
        id: 'la-m4-p2',
        moduleId: 'la-m4',
        stepNumber: 2,
        title: 'Sparse Matrix-Vector Speedup',
        category: 'guided',
        prompt:
          'A matrix A ∈ R^{1000×1000} has nnz(A) = 5,000 nonzero entries. How many times faster (ratio of dense flops to sparse flops) is sparse Ax compared to dense Ax?',
        givenBullets: ['m = n = 1,000 ⇒ dense flops = 2mn = 2×10^6', 'nnz(A) = 5,000 ⇒ sparse flops = 2·nnz(A) = 10^4'],
        formulaHint: 'Speedup = (2mn) / (2·nnz(A)) = mn / nnz(A).',
        inputLabel: 'Speedup factor',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 200,
          tolerance: 0.5,
          canonicalDisplay: '200×',
          commonMistakes: [
            {
              value: 100,
              tolerance: 0.5,
              diagnosis: 'Both dense (2mn) and sparse (2·nnz) carry the factor of 2, so it cancels: 10^6 / 5000 = 200.',
            },
          ],
        },
        derivationSteps: [
          'Dense flops = 2 × 1000 × 1000 = 2,000,000.',
          'Sparse flops = 2 × 5,000 = 10,000.',
          'Speedup ratio = 2,000,000 / 10,000 = 200×.',
        ],
        takeaway: 'Difference, incidence, and selector matrices are ultra-sparse—always exploit nnz(A).',
      },
      {
        id: 'la-m4-p3',
        moduleId: 'la-m4',
        stepNumber: 3,
        title: 'Toeplitz Convolution Output Length & Entry',
        category: 'case-study',
        caseStudyTitle: 'VMLS Polynomial / Signal Convolution',
        prompt:
          'Let a = (1, 2, −1) and b = (2, 1). Their convolution c = a * b = T(b)a has length 3 + 2 − 1 = 4. Compute the 2nd entry c₂ (1-indexed, corresponding to the x¹ coefficient of (1 + 2x − x²)(2 + x)).',
        givenBullets: ['a = (1, 2, −1), b = (2, 1)', 'c₁ = a₁b₁ = 2', 'c₂ = a₁b₂ + a₂b₁'],
        formulaHint: 'c₂ = a₁b₂ + a₂b₁.',
        inputLabel: 'Second entry c₂',
        inputPlaceholder: 'Enter your answer',
        answerSpec: {
          kind: 'numeric',
          expected: 5,
          tolerance: 0.01,
          canonicalDisplay: '5  (full c = (2, 5, 0, −1))',
          commonMistakes: [
            {
              value: 2,
              tolerance: 0.01,
              diagnosis: '2 is c₁ (a₁b₁); c₂ combines both cross-terms a₁b₂ + a₂b₁ = 1(1) + 2(2) = 5.',
            },
          ],
        },
        derivationSteps: [
          'Polynomial view: (1 + 2x − x²)(2 + x) = 2 + (1 + 4)x + (2 − 2)x² − x³ = 2 + 5x + 0x² − x³.',
          'Hence c = (2, 5, 0, −1), so c₂ = 5.',
        ],
        takeaway: 'Discrete convolution c = a * b is identical to polynomial multiplication and to multiplying by the Toeplitz matrix T(b).',
      },
    ],
    traps: [
      {
        id: 'la-m4-t1',
        moduleId: 'la-m4',
        title: 'Incidence Matrix: Ax vs A^T v',
        statement:
          'For a directed graph with n nodes and m edges, the incidence matrix A is n × m. What does A^T v compute for a node-potential vector v ∈ R^n?',
        choices: [
          { id: 'a', label: 'Net flow entering each node' },
          { id: 'b', label: 'Potential differences across each edge (v_head − v_tail)' },
          { id: 'c', label: 'The adjacency matrix of the graph' },
          { id: 'd', label: 'Total number of cycles' },
        ],
        correctChoiceId: 'b',
        explanation:
          'A maps edge flows x ∈ R^m to node net-flows Ax ∈ R^n. Its transpose A^T maps node potentials v ∈ R^n to edge potential differences u = A^T v ∈ R^m.',
        examRule: 'Remember dimensions: A is (nodes × edges), so Ax lives on nodes and A^T v lives on edges.',
      },
      {
        id: 'la-m4-t2',
        moduleId: 'la-m4',
        title: 'Difference Matrix D Shape',
        statement:
          'The 1D first-difference matrix D maps a vector x ∈ R^n to (x₂ − x₁, …, x_n − x_{n−1}). What is the size of D?',
        choices: [
          { id: 'a', label: 'n × n' },
          { id: 'b', label: '(n − 1) × n' },
          { id: 'c', label: 'n × (n − 1)' },
          { id: 'd', label: '(n + 1) × n' },
        ],
        correctChoiceId: 'b',
        explanation:
          'There are n − 1 adjacent differences for an n-vector, so D has n − 1 rows and n columns.',
        examRule: 'D ∈ R^{(n−1)×n}: one fewer row than columns, with −1 and +1 on adjacent diagonals.',
      },
    ],
  },
];
