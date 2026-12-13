import type { CramDrillVariantSpec } from '../../math/cramDrillVariants';

export const LINALG_DRILL_VARIANTS: Readonly<Record<string, CramDrillVariantSpec>> = {
  'las1-d1': {
    relatedItemId: 'la-m1-p2',
    conceptLabel: 'Dot Product & Angle Sign',
    transferCard: {
      id: 'las1-d1__transfer',
      transferForId: 'las1-d1',
      kind: 'mental-math',
      tag: 'Transfer Check · Dot Product',
      prompt:
        'Compute aᵀb for a = (3, −2, 1) and b = (−1, 4, 2). What does the sign tell you about the angle between them?',
      choices: [
        { id: 'a', label: '−9 (negative → obtuse angle > 90°, pointing generally opposite ways)' },
        { id: 'b', label: '+9 (acute angle < 90°)' },
        { id: 'c', label: '0 (perpendicular 90°)' },
      ],
      correctId: 'a',
      why: '3(−1) + (−2)(4) + 1(2) = −3 − 8 + 2 = −9. A negative dot product always means an obtuse angle (> 90°)!',
    },
  },

  'las1-d2': {
    relatedItemId: 'la-m2-t1',
    conceptLabel: 'Linear vs Affine Functions',
    transferCard: {
      id: 'las1-d2__transfer',
      transferForId: 'las1-d2',
      kind: 'trap',
      tag: 'Transfer Check · Linear vs Affine',
      prompt:
        'A rideshare fare is f(d, m) = 2.5d + 0.4m + 3.00 (base fee $3). Is f strictly LINEAR or AFFINE?',
      choices: [
        { id: 'a', label: 'Strictly linear because d and m have power 1' },
        { id: 'b', label: 'AFFINE — because f(0, 0) = $3 ≠ 0; a strictly linear map must map 0 to 0!' },
        { id: 'c', label: 'Nonlinear quadratic' },
      ],
      correctId: 'b',
      why: 'Any nonzero constant offset (+3.00) breaks f(0) = 0, making it an affine function aᵀx + b rather than strictly linear.',
    },
  },

  'las1-d3': {
    relatedItemId: 'la-m3-p1',
    conceptLabel: 'Pythagorean RMS Identity',
    transferCard: {
      id: 'las1-d3__transfer',
      transferForId: 'las1-d3',
      kind: 'mental-math',
      tag: 'Transfer Check · Pythagorean RMS',
      prompt:
        'A voltage trace has avg(x) = 6 V and std(x) = 8 V. What is its rms(x)?',
      choices: [
        { id: 'a', label: '14 V (6 + 8)' },
        { id: 'b', label: '7 V (average of 6 and 8)' },
        { id: 'c', label: '10 V — because rms² = avg² + std² = 36 + 64 = 100' },
      ],
      correctId: 'c',
      why: 'The mean vector and the demeaned wiggle vector are always perpendicular: rms(x) = √(6² + 8²) = √100 = 10 V!',
    },
  },

  'las1-d4': {
    relatedItemId: 'la-m3-p3',
    conceptLabel: 'Orthogonal vs Uncorrelated (Mean Centering)',
    transferCard: {
      id: 'las1-d4__transfer',
      transferForId: 'las1-d4',
      kind: 'trap',
      tag: 'Transfer Check · Centering Before Correlation',
      prompt:
        'Vectors a = (2, 0) and b = (0, 5) satisfy aᵀb = 0. After subtracting each vector’s mean, what is their correlation ρ(a, b)?',
      choices: [
        { id: 'a', label: 'ρ = −1 — centered ã = (+1, −1) and b̃ = (−2.5, +2.5) point in exact opposite directions!' },
        { id: 'b', label: 'ρ = 0 — dot product 0 always gives correlation 0' },
        { id: 'c', label: 'ρ = +1' },
      ],
      correctId: 'a',
      why: 'Correlation is the cosine of the angle AFTER subtracting each vector’s average. Here ã and b̃ are exact negative multiples → ρ = −1!',
    },
  },

  'las1-d5': {
    relatedItemId: 'la-m3-p2',
    conceptLabel: 'Vector Chebyshev Outlier Bound',
    transferCard: {
      id: 'las1-d5__transfer',
      transferForId: 'las1-d5',
      kind: 'mental-math',
      tag: 'Transfer Check · Vector Chebyshev',
      prompt:
        'A vector of 200 sensor errors has rms(x) = 3. At most how many entries can satisfy |xᵢ| ≥ 15?',
      choices: [
        { id: 'a', label: 'At most 40 entries (3/15 = 20%)' },
        { id: 'b', label: 'At most 8 entries — fraction ≤ (3/15)² = (1/5)² = 4% of 200 = 8' },
        { id: 'c', label: 'At most 20 entries' },
      ],
      correctId: 'b',
      why: 'Square the ratio! Fraction ≤ (rms / a)² = (3/15)² = 1/25 = 4%. 4% of 200 entries = at most 8 entries!',
    },
  },

  'las2-d1': {
    relatedItemId: 'la-m4-t1',
    conceptLabel: 'Incidence Matrix Dimensions (A vs Aᵀ)',
    transferCard: {
      id: 'las2-d1__transfer',
      transferForId: 'las2-d1',
      kind: 'intuition',
      tag: 'Transfer Check · Matrix Dimensions',
      prompt:
        'A power grid has 5 buses (nodes) and 9 power lines (edges), so incidence matrix A is 5 × 9. If x is a 9-vector of line currents, what does Ax compute?',
      choices: [
        { id: 'a', label: 'Voltage drop across each of the 9 lines' },
        { id: 'b', label: 'A 5-vector: net current balance (flow conservation) at each of the 5 buses!' },
        { id: 'c', label: 'Total power squared' },
      ],
      correctId: 'b',
      why: '(5 × 9) × (9 × 1) produces a 5-vector — one number per NODE, giving net flow out of every bus (Ax = 0 means Kirchhoff flow conservation)!',
    },
  },

  'las2-d2': {
    relatedItemId: 'la-m4-p1',
    conceptLabel: 'Dirichlet Energy ‖Aᵀv‖²',
    transferCard: {
      id: 'las2-d2__transfer',
      transferForId: 'las2-d2',
      kind: 'mental-math',
      tag: 'Transfer Check · Dirichlet Energy',
      prompt:
        'Three connected nodes (1 → 2 → 3) have potentials v = (5, 8, 9). What is the Dirichlet energy ‖Aᵀv‖²?',
      choices: [
        { id: 'a', label: '10 — edge drops are (3, 1), so 3² + 1² = 9 + 1 = 10' },
        { id: 'b', label: '4 — just 3 + 1' },
        { id: 'c', label: '√10 ≈ 3.16' },
      ],
      correctId: 'a',
      why: 'Square each edge drop and add (no square root!): (8−5)² + (9−8)² = 9 + 1 = 10.',
    },
  },

  'las2-d3': {
    relatedItemId: 'la-m6-p3',
    conceptLabel: 'Column-Stochastic Conservation Matrix',
    transferCard: {
      id: 'las2-d3__transfer',
      transferForId: 'las2-d3',
      kind: 'trap',
      tag: 'Transfer Check · Conservation Matrix',
      prompt:
        'In a linear dynamics model x_{t+1} = A x_t where x_t tracks fractions of users across 4 plans (always summing to 100%), what must hold for matrix A?',
      choices: [
        { id: 'a', label: 'Every row of A sums to 1' },
        { id: 'b', label: 'A must be symmetric' },
        { id: 'c', label: 'Every COLUMN of A sums to 1 so 1ᵀ(Ax_t) = 1ᵀx_t = 1!' },
      ],
      correctId: 'c',
      why: 'Because x_t is a COLUMN vector multiplied on the right (Ax_t), column j redistributes 100% of group j across tomorrow’s states → columns sum to 1!',
    },
  },

  'las2-d4': {
    relatedItemId: 'la-m4-p3',
    conceptLabel: 'Discrete Convolution Length (n + m − 1)',
    transferCard: {
      id: 'las2-d4__transfer',
      transferForId: 'las2-d4',
      kind: 'mental-math',
      tag: 'Transfer Check · Convolution Length',
      prompt:
        'You convolve a length-6 signal with a length-4 smoothing kernel (c = a * b). What is the length of c?',
      choices: [
        { id: 'a', label: '10 (6 + 4)' },
        { id: 'b', label: '9 (n + m − 1 = 6 + 4 − 1)' },
        { id: 'c', label: '6 (longer vector length)' },
      ],
      correctId: 'b',
      why: 'Always n + m − 1: 6 + 4 − 1 = 9 output samples!',
    },
  },

  'las2-d5': {
    relatedItemId: 'la-m5-p2',
    conceptLabel: 'Jacobian Shape & Index Order',
    transferCard: {
      id: 'las2-d5__transfer',
      transferForId: 'las2-d5',
      kind: 'trap',
      tag: 'Transfer Check · Jacobian Index Order',
      prompt:
        'A robot kinematic map f(x) takes 4 joint angles (x₁..x₄) and outputs 3 spatial coordinates (f₁, f₂, f₃). What shape is Jacobian Df(z) and what is entry (3, 2)?',
      choices: [
        { id: 'a', label: '4 × 3 matrix; entry (3, 2) is ∂f₂/∂x₃' },
        { id: 'b', label: '3 × 4 matrix; entry (3, 2) is ∂f₃/∂x₂ (output row 3, input col 2)' },
        { id: 'c', label: '3 × 4 matrix; entry (3, 2) is ∂f₂/∂x₃' },
      ],
      correctId: 'b',
      why: 'Jacobian shape is ALWAYS (outputs × inputs) = 3 × 4, and entry (i, j) = ∂f_i / ∂x_j → row 3, col 2 is ∂f₃/∂x₂!',
    },
  },

  'las3-d1': {
    relatedItemId: 'la-m7-p1',
    conceptLabel: 'Orthogonality of Least-Squares Residual',
    transferCard: {
      id: 'las3-d1__transfer',
      transferForId: 'las3-d1',
      kind: 'intuition',
      tag: 'Transfer Check · 90° Shadow Rule',
      prompt:
        'A teammate claims x̂ minimizes ‖Ax − b‖², with residual r̂ = Ax̂ − b. You compute Aᵀr̂ and get (0, 2.5). What does that tell you?',
      choices: [
        { id: 'a', label: 'x̂ is NOT optimal — because Aᵀr̂ ≠ 0, tweaking weight x₂ can shrink the squared error even further!' },
        { id: 'b', label: 'x̂ IS optimal, with minimum error 2.5' },
        { id: 'c', label: 'Matrix A must be singular' },
      ],
      correctId: 'a',
      why: 'At the true least-squares minimum, the residual r̂ MUST be perpendicular to every column of A (Aᵀr̂ = 0). Nonzero entry 2.5 proves you can still improve x̂!',
    },
  },

  'las3-d2': {
    relatedItemId: 'la-m7-p4',
    conceptLabel: '1D Projection / Least Squares',
    transferCard: {
      id: 'las3-d2__transfer',
      transferForId: 'las3-d2',
      kind: 'mental-math',
      tag: 'Transfer Check · 1D Best Fit',
      prompt:
        'Find the scalar x̂ minimizing ‖x̂·a − b‖² for a = (2, 1) and b = (4, 7).',
      choices: [
        { id: 'a', label: 'x̂ = 5 (aᵀa = 5)' },
        { id: 'b', label: 'x̂ = 15 (aᵀb = 15)' },
        { id: 'c', label: 'x̂ = 3 (aᵀb / aᵀa = (2×4 + 1×7) / (2² + 1²) = 15 / 5 = 3)' },
      ],
      correctId: 'c',
      why: '1D least squares is always dot(a, b) / ‖a‖² = (8 + 7) / (4 + 1) = 15 / 5 = 3!',
    },
  },

  'las3-d3': {
    relatedItemId: 'la-m7-t1',
    conceptLabel: 'Linearly Independent Columns for AᵀA',
    transferCard: {
      id: 'las3-d3__transfer',
      transferForId: 'las3-d3',
      kind: 'trap',
      tag: 'Transfer Check · Invertible AᵀA',
      prompt:
        'A housing regression matrix A (200 homes × 4 features) includes both "area in sq ft" and "area in sq meters." What happens when you try to invert AᵀA?',
      choices: [
        { id: 'a', label: 'AᵀA is SINGULAR (not invertible) because one column is a constant multiple of another!' },
        { id: 'b', label: 'It works fine because 200 ≫ 4' },
        { id: 'c', label: 'It doubles the prediction accuracy' },
      ],
      correctId: 'a',
      why: 'Duplicate/collinear features create linearly dependent columns, so AᵀA has a zero eigenvalue and cannot be inverted without dropping one column or adding Ridge λI!',
    },
  },

  'las3-d4': {
    relatedItemId: 'la-m8-p3',
    conceptLabel: 'Recall vs Precision Denominator',
    transferCard: {
      id: 'las3-d4__transfer',
      transferForId: 'las3-d4',
      kind: 'trap',
      tag: 'Transfer Check · Recall vs Precision',
      prompt:
        'A fraud model catches 40 true frauds (TP), misses 10 true frauds (FN), and flags 40 innocent people (FP). What is its PRECISION?',
      choices: [
        { id: 'a', label: '80% (40 / 50)' },
        { id: 'b', label: '50% — Precision = TP / (TP + FP) = 40 / (40 + 40) = 40 / 80' },
        { id: 'c', label: '44% (40 / 90)' },
      ],
      correctId: 'b',
      why: 'Precision asks: "Of the 80 total ALARMS (40 real + 40 false), how many were real?" → 40/80 = 50%. (Recall is 40/50 = 80%!)',
    },
  },

  'las3-d5': {
    relatedItemId: 'la-m8-t1',
    conceptLabel: 'Generalization vs Overfitting',
    transferCard: {
      id: 'las3-d5__transfer',
      transferForId: 'las3-d5',
      kind: 'intuition',
      tag: 'Transfer Check · Overfitting',
      prompt:
        'Model A has training RMS = 0.02 and validation RMS = 1.90. Model B has training RMS = 0.35 and validation RMS = 0.38. Which model generalizes better?',
      choices: [
        { id: 'a', label: 'Model A — its training error is 17× smaller' },
        { id: 'b', label: 'Model B — huge train-vs-val gap on Model A signals severe overfitting to training noise!' },
        { id: 'c', label: 'They are tied' },
      ],
      correctId: 'b',
      why: 'Only out-of-sample validation error measures real-world accuracy. Model B’s tiny gap (0.35 vs 0.38) beats Model A’s memorized 0.02→1.90 blowup!',
    },
  },

  'las4-d1': {
    relatedItemId: 'la-m9-p2',
    conceptLabel: 'Ridge √λ Block Stacking',
    transferCard: {
      id: 'las4-d1__transfer',
      transferForId: 'las4-d1',
      kind: 'trap',
      tag: 'Transfer Check · √λ Stacking',
      prompt:
        'You rewrite min ‖Ax − b‖² + 16‖x‖² as a single least-squares problem ‖[A ; c·I]x − [b ; 0]‖². What must c equal?',
      choices: [
        { id: 'a', label: 'c = 16' },
        { id: 'b', label: 'c = 256' },
        { id: 'c', label: 'c = 4 (= √16), because squaring ‖4x‖² yields 16‖x‖²!' },
      ],
      correctId: 'c',
      why: 'Inside the squared norm, ‖c·I·x‖² = c²‖x‖², so you MUST put c = √λ = √16 = 4 in the stacked matrix!',
    },
  },

  'las4-d2': {
    relatedItemId: 'la-m9-p1',
    conceptLabel: 'Scalar Ridge Shrinkage Formula',
    transferCard: {
      id: 'las4-d2__transfer',
      transferForId: 'las4-d2',
      kind: 'mental-math',
      tag: 'Transfer Check · Scalar Ridge',
      prompt:
        'Minimize (3x − 12)² + 3·x² (a = 3, b = 12, λ = 3). What is the optimal x̂ = (a·b) / (a² + λ)?',
      choices: [
        { id: 'a', label: 'x̂ = 3 — (3×12) / (9 + 3) = 36 / 12 = 3' },
        { id: 'b', label: 'x̂ = 4 — ignoring λ' },
        { id: 'c', label: 'x̂ = 6' },
      ],
      correctId: 'a',
      why: 'a² + λ = 9 + 3 = 12, and a·b = 36, so x̂ = 36/12 = 3 (shrunk down from the unregularized 4)!',
    },
  },

  'las4-d3': {
    relatedItemId: 'la-m9-t1',
    conceptLabel: 'Positive-Definite Ridge Guarantee',
    transferCard: {
      id: 'las4-d3__transfer',
      transferForId: 'las4-d3',
      kind: 'intuition',
      tag: 'Transfer Check · Why Tikhonov Never Breaks',
      prompt:
        'Even if A is the all-zeros matrix (A = 0), is AᵀA + 0.01·I invertible?',
      choices: [
        { id: 'a', label: 'NO — A = 0 has rank 0' },
        { id: 'b', label: 'YES — it equals 0.01·I, which is trivially invertible (inverse = 100·I)!' },
        { id: 'c', label: 'Only if λ ≥ 1' },
      ],
      correctId: 'b',
      why: 'For ANY matrix A and ANY λ > 0, adding λI pushes every eigenvalue up by at least λ > 0, guaranteeing AᵀA + λI is always invertible!',
    },
  },

  'las4-d4': {
    relatedItemId: 'la-m10-p1',
    conceptLabel: 'Minimum-Norm Right Inverse',
    transferCard: {
      id: 'las4-d4__transfer',
      transferForId: 'las4-d4',
      kind: 'mental-math',
      tag: 'Transfer Check · Least Norm',
      prompt:
        'Find the shortest vector x = (x₁, x₂) satisfying 2x₁ + 4x₂ = 40 using x̂ = (d / CCᵀ)·c.',
      choices: [
        { id: 'a', label: '(20, 0)' },
        { id: 'b', label: '(4, 8) — since CCᵀ = 2² + 4² = 20, scale (2, 4) by 40/20 = 2' },
        { id: 'c', label: '(8, 6)' },
      ],
      correctId: 'b',
      why: 'CCᵀ = 4 + 16 = 20. Scaling c = (2, 4) by 40/20 = 2 gives (4, 8): check 2(4) + 4(8) = 40, and it is strictly perpendicular to the constraint line!',
    },
  },

  'las4-d5': {
    relatedItemId: 'la-m10-p2',
    conceptLabel: 'KKT Block System Dimensions',
    transferCard: {
      id: 'las4-d5__transfer',
      transferForId: 'las4-d5',
      kind: 'trap',
      tag: 'Transfer Check · KKT Matrix Size',
      prompt:
        'You solve constrained least squares with m = 1,000 measurements, n = 10 parameters, and p = 4 hard constraints. What is the size of the square KKT matrix?',
      choices: [
        { id: 'a', label: '1,004 × 1,004' },
        { id: 'b', label: '1,014 × 1,014' },
        { id: 'c', label: '14 × 14 (= (n + p) × (n + p)) — the 1,000 rows compress into 10 × 10 AᵀA!' },
      ],
      correctId: 'c',
      why: 'KKT size depends ONLY on unknowns n plus constraints p: (10 + 4) × (10 + 4) = 14 × 14 — independent of m = 1,000!',
    },
  },

  'las5-d1': {
    relatedItemId: 'la-m10-p1',
    conceptLabel: 'Tall Left-Inverse vs Wide Right-Inverse',
    transferCard: {
      id: 'las5-d1__transfer',
      transferForId: 'las5-d1',
      kind: 'intuition',
      tag: 'Transfer Check · Pick the Inverse',
      prompt:
        'Matrix A is TALL (50 measurements, 4 independent unknowns) and you want the least-squares best fit to Ax ≈ b. Which pseudoinverse applies?',
      choices: [
        { id: 'a', label: 'Right inverse Aᵀ(AAᵀ)⁻¹b' },
        { id: 'b', label: 'Left inverse (AᵀA)⁻¹Aᵀb — because AᵀA is 4 × 4 and invertible!' },
        { id: 'c', label: 'Plain A⁻¹b' },
      ],
      correctId: 'b',
      why: 'Tall (more rows than cols) → AᵀA is small (4×4) and invertible → Left inverse (AᵀA)⁻¹Aᵀb. Wide → Right inverse Cᵀ(CCᵀ)⁻¹d!',
    },
  },

  'las5-d2': {
    relatedItemId: 'la-m10-t1',
    conceptLabel: 'KKT Stacked-Column Invertibility',
    transferCard: {
      id: 'las5-d2__transfer',
      transferForId: 'las5-d2',
      kind: 'trap',
      tag: 'Transfer Check · KKT Invertibility',
      prompt:
        'In min ‖Ax − b‖² subject to Cx = d, suppose C has 2 identical rows (row 2 = 3 × row 1). Even if AᵀA is invertible, is the KKT matrix invertible?',
      choices: [
        { id: 'a', label: 'NO — KKT requires C to have linearly INDEPENDENT ROWS; redundant constraint rows make KKT singular!' },
        { id: 'b', label: 'YES — because AᵀA is invertible' },
        { id: 'c', label: 'YES — as long as d₂ = 3d₁' },
      ],
      correctId: 'a',
      why: 'KKT needs BOTH conditions: (1) C has linearly independent rows, and (2) [A; C] has linearly independent columns. Duplicate rows in C immediately kill KKT invertibility!',
    },
  },

  'las5-d3': {
    relatedItemId: 'la-m7-p3',
    conceptLabel: 'QR Complexity Scaling (2mn²)',
    transferCard: {
      id: 'las5-d3__transfer',
      transferForId: 'las5-d3',
      kind: 'mental-math',
      tag: 'Transfer Check · QR Complexity',
      prompt:
        'QR least squares costs ~2mn² flops. If you keep features n fixed and TRIPLE the number of data rows m (m → 3m), how much longer does it take?',
      choices: [
        { id: 'a', label: '9× longer' },
        { id: 'b', label: '3× longer — cost is LINEAR in rows m (only n is squared!)' },
        { id: 'c', label: '27× longer' },
      ],
      correctId: 'b',
      why: 'In 2mn², m appears to the 1st power (3× rows = 3× time), whereas n appears squared!',
    },
  },

  'las5-d4': {
    relatedItemId: 'la-m9-p3',
    conceptLabel: 'Soft Penalty vs Hard Constraint',
    transferCard: {
      id: 'las5-d4__transfer',
      transferForId: 'las5-d4',
      kind: 'intuition',
      tag: 'Transfer Check · Soft vs Hard',
      prompt:
        'You want predictions Ax ≈ b while gently discouraging huge weights ‖x‖² (small trade-off allowed, no hard equality rule). Which tool fits?',
      choices: [
        { id: 'a', label: 'Tikhonov / Ridge Regularization (min ‖Ax − b‖² + λ‖x‖²) — soft trade-off knob λ' },
        { id: 'b', label: 'Hard KKT constraint Cx = d' },
        { id: 'c', label: 'Minimum-norm right inverse' },
      ],
      correctId: 'a',
      why: 'Gentle trade-off without exact equality rules → soft penalty λ (Ridge/Tikhonov). Exact "must equal" rules → KKT / Least Norm!',
    },
  },

  'las5-d5': {
    relatedItemId: 'la-m10-p4',
    conceptLabel: 'Cubic Spline Interior Knot Constraints',
    transferCard: {
      id: 'las5-d5__transfer',
      transferForId: 'las5-d5',
      kind: 'mental-math',
      tag: 'Transfer Check · Spline Knots',
      prompt:
        'You join FOUR cubic segments smoothly across 3 interior knots (matching height and slope at every knot). How many linear knot-continuity constraints does that create?',
      choices: [
        { id: 'a', label: '3 constraints' },
        { id: 'b', label: '6 constraints (2 equations per knot × 3 interior knots)' },
        { id: 'c', label: '12 constraints' },
      ],
      correctId: 'b',
      why: 'Each interior knot enforces 2 linear equations (height match + 1st-derivative slope match): 3 × 2 = 6 constraints!',
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // SIGNALS & SYSTEMS — EE-SNS (25 cards)
  // ═══════════════════════════════════════════════════════════════════════════
};
