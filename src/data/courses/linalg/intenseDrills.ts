import type { CramDrillCard } from '../../../types/cramDrill';

export const LINALG_INTENSE_DRILLS: Readonly<Record<string, readonly CramDrillCard[]>> = {
  'la-cram-s1': [
    {
      id: 'las1-d1',
      kind: 'mental-math',
      tag: 'Mental Math · Dot Product',
      prompt:
        'Compute the dot product aᵀb for a = (2, −1, 3) and b = (4, 5, 1). What does the sign tell you about the angle between them?',
      choices: [
        { id: 'a', label: '6 (positive → angle is less than 90°, pointing generally the same way)' },
        { id: 'b', label: '16 (2×4 + 1×5 + 3×1)' },
        { id: 'c', label: '0 (they meet at 90°)' },
      ],
      correctId: 'a',
      why: 'Multiply matching slots and sum: 2(4) + (−1)(5) + 3(1) = 8 − 5 + 3 = 6. Positive dot product always means an acute angle (< 90°); 0 means 90°; negative means obtuse (> 90°).',
    },
    {
      id: 'las1-d2',
      kind: 'trap',
      tag: 'Exam Trap · Linear vs Affine',
      prompt:
        'Temperature conversion F(C) = 1.8·C + 32 is a straight line. In Linear Algebra, is F(C) a strictly LINEAR function?',
      choices: [
        { id: 'a', label: 'Yes — its graph is a straight line' },
        { id: 'b', label: 'NO — because F(0) = 32 ≠ 0, it is an AFFINE function (linear + offset)' },
        { id: 'c', label: 'Yes, because the slope 1.8 is positive' },
      ],
      correctId: 'b',
      why: 'A strictly linear function MUST pass through the origin: f(0) = 0! Adding a constant +32 makes it an affine function aᵀx + b, where weighted averages only work if the weights sum to 1.',
    },
    {
      id: 'las1-d3',
      kind: 'mental-math',
      tag: 'Mental Math · Pythagorean RMS',
      prompt:
        'A noisy audio signal has average value avg(x) = 3 and standard deviation std(x) = 4. What is its root-mean-square size rms(x)?',
      choices: [
        { id: 'a', label: '5 — because rms² = avg² + std² = 3² + 4² = 25' },
        { id: 'b', label: '7 — just add avg + std' },
        { id: 'c', label: '4 — rms is always equal to std' },
      ],
      correctId: 'a',
      why: 'Think of a right triangle: average (DC offset) and centered wiggle (std) are always 90° apart, so rms(x) = √(avg² + std²) = √(9 + 16) = 5 — regardless of how many samples n you have!',
    },
    {
      id: 'las1-d4',
      kind: 'trap',
      tag: 'Exam Trap · 90° Yet −100% Correlated',
      prompt:
        'Arrows a = (1, 0) and b = (0, 1) meet at 90° (aᵀb = 0). Why is their correlation ρ = −1 instead of 0?',
      choices: [
        { id: 'a', label: 'Because correlation first subtracts each list’s average (0.5), giving ã = (+0.5, −0.5) and b̃ = (−0.5, +0.5) — exact opposites!' },
        { id: 'b', label: 'Because all 2D unit vectors have ρ = −1' },
        { id: 'c', label: 'It actually IS 0; orthogonal always means uncorrelated' },
      ],
      correctId: 'a',
      why: 'Never skip subtracting the mean! After centering, whenever a goes up (+0.5), b goes down (−0.5) in perfect lockstep → correlation ρ = −1.',
    },
    {
      id: 'las1-d5',
      kind: 'mental-math',
      tag: 'Mental Math · Vector Chebyshev',
      prompt:
        'A list of 100 numbers has rms(x) = 2. At most how many entries can have size |xᵢ| ≥ 10?',
      choices: [
        { id: 'a', label: 'At most 4 entries — fraction ≤ (2/10)² = 4% of 100' },
        { id: 'b', label: 'At most 20 entries — fraction ≤ 2/10 = 20% of 100' },
        { id: 'c', label: 'At most 50 entries' },
      ],
      correctId: 'a',
      why: 'Vector Chebyshev says fraction ≤ (rms / threshold)² = (2 / 10)² = 0.04 = 4%. Out of 100 entries, at most 4 can reach ±10!',
    },
  ],

  'la-cram-s2': [
    {
      id: 'las2-d1',
      kind: 'intuition',
      tag: 'Core Idea · Matrix Dimensions',
      prompt:
        'A directed network has 4 nodes and 6 edges, so its incidence matrix A is 4 × 6. What does multiplying Aᵀv (6 × 4 times 4 × 1) compute?',
      choices: [
        { id: 'a', label: 'One number per EDGE: the potential drop (v_head − v_tail) across each of the 6 edges' },
        { id: 'b', label: 'One number per NODE: net flow out of each node' },
        { id: 'c', label: 'The matrix determinant' },
      ],
      correctId: 'a',
      why: 'Always check the output length! Aᵀv has length 6 (= number of edges), measuring the height difference across every edge. Ax has length 4 (= number of nodes), measuring net flow at every node.',
    },
    {
      id: 'las2-d2',
      kind: 'mental-math',
      tag: 'Mental Math · Dirichlet Energy',
      prompt:
        'Three towns in a line (1 → 2 → 3) have temperatures v = (10, 12, 16). What is the roughness (Dirichlet energy ‖Aᵀv‖²)?',
      choices: [
        { id: 'a', label: '20 — edge drops are (2, 4), so 2² + 4² = 4 + 16 = 20' },
        { id: 'b', label: '6 — sum of drops 2 + 4' },
        { id: 'c', label: '√20 ≈ 4.47' },
      ],
      correctId: 'a',
      why: 'Dirichlet energy is the SQUARED norm of all edge differences (no square root!). Drops are 12−10 = 2 and 16−12 = 4, so energy = 2² + 4² = 20.',
    },
    {
      id: 'las2-d3',
      kind: 'trap',
      tag: 'Exam Trap · Epidemic Conservation',
      prompt:
        'In the epidemic update x_{t+1} = A x_t, nobody enters or leaves the city (total population stays 100%). What must be true about matrix A?',
      choices: [
        { id: 'a', label: 'Every COLUMN of A sums to 1 (100% of each group is placed somewhere tomorrow)' },
        { id: 'b', label: 'Every ROW of A sums to 1' },
        { id: 'c', label: 'Every diagonal entry of A must equal 1' },
      ],
      correctId: 'a',
      why: 'Column j of A shows where 100% of today’s group j goes tomorrow (staying healthy, getting sick, etc.). So every COLUMN must sum to 1 (1ᵀA = 1ᵀ)!',
    },
    {
      id: 'las2-d4',
      kind: 'mental-math',
      tag: 'Mental Math · Convolution Length',
      prompt:
        'You convolve a length-5 audio snippet a with a length-3 echo filter b (c = a * b). How many samples long is the output c?',
      choices: [
        { id: 'a', label: '5 (length of longer input)' },
        { id: 'b', label: '7 (n + m − 1 = 5 + 3 − 1)' },
        { id: 'c', label: '8 (n + m = 5 + 3)' },
      ],
      correctId: 'b',
      why: 'Discrete convolution ALWAYS produces length n + m − 1 = 5 + 3 − 1 = 7 (remember: degree-4 polynomial times degree-2 polynomial has degree 6 → 7 coefficients!).',
    },
    {
      id: 'las2-d5',
      kind: 'trap',
      tag: 'Exam Trap · Jacobian Index Order',
      prompt:
        'For a multi-output function f(x) with 2 outputs (f₁, f₂) and 3 inputs (x₁, x₂, x₃), what shape is the Jacobian matrix Df(z) and what goes in row 2, column 3?',
      choices: [
        { id: 'a', label: '2 × 3 matrix; entry (2, 3) is ∂f₂/∂x₃ (output row, input column)' },
        { id: 'b', label: '3 × 2 matrix; entry (2, 3) does not exist' },
        { id: 'c', label: '2 × 3 matrix; entry (2, 3) is ∂f₃/∂x₂' },
      ],
      correctId: 'a',
      why: 'Think Df(z)·(x − z): to multiply a 3-entry input change (x − z) and produce a 2-entry output change, Df MUST be 2 × 3 (outputs × inputs), with ∂f_row / ∂x_col!',
    },
  ],

  'la-cram-s3': [
    {
      id: 'las3-d1',
      kind: 'intuition',
      tag: 'Core Idea · 90° Shadow Rule',
      prompt:
        'You solved a least-squares fit and got candidate weights x̂ with vertical error vector r̂ = Ax̂ − b. What 5-second test proves x̂ is the exact best fit?',
      choices: [
        { id: 'a', label: 'Check Aᵀr̂ = 0 (errors are 90° perpendicular to every feature column)' },
        { id: 'b', label: 'Check r̂ = 0 (errors must always be zero)' },
        { id: 'c', label: 'Check ‖x̂‖ = 1' },
      ],
      correctId: 'a',
      why: 'If the error vector still leaned along any column of A (Aᵀr̂ ≠ 0), you could slide x̂ that way to shrink the error further! Zero dot product Aᵀr̂ = 0 guarantees you hit rock bottom.',
    },
    {
      id: 'las3-d2',
      kind: 'mental-math',
      tag: 'Mental Math · 1D Best Fit',
      prompt:
        'Find the single number x̂ that makes x̂·a closest to b, where a = (1, 2) and b = (3, 6).',
      choices: [
        { id: 'a', label: 'x̂ = 3 (aᵀb / aᵀa = 15 / 5 = 3)' },
        { id: 'b', label: 'x̂ = 5 (aᵀa = 1² + 2²)' },
        { id: 'c', label: 'x̂ = 15 (just aᵀb)' },
      ],
      correctId: 'a',
      why: '1D Least Squares is just dot product divided by squared length: aᵀb = 1(3) + 2(6) = 15, aᵀa = 1 + 4 = 5, so x̂ = 15/5 = 3. (Here 3·a = b exactly!)',
    },
    {
      id: 'las3-d3',
      kind: 'trap',
      tag: 'Exam Trap · Invertible AᵀA',
      prompt:
        'A tall data table A has 100 rows and 3 columns, where Column 3 is just 2 × Column 1. Can you invert AᵀA to get a unique least-squares fit?',
      choices: [
        { id: 'a', label: 'Yes — 100 rows is way bigger than 3 columns' },
        { id: 'b', label: 'NO — Column 3 is redundant (linearly dependent), so AᵀA is singular and non-invertible!' },
        { id: 'c', label: 'Yes, as long as b has no zeros' },
      ],
      correctId: 'b',
      why: 'Being tall (m > n) is NOT enough! Because Column 3 repeats Column 1, infinitely many weight pairs give identical predictions — so AᵀA cannot be inverted (add Ridge λI to fix it!).',
    },
    {
      id: 'las3-d4',
      kind: 'trap',
      tag: 'Exam Trap · Recall vs Precision',
      prompt:
        'A cancer detector finds 80 true cases, misses 20 true cases, and triggers 10 false alarms. What is its Recall (True Positive Rate)?',
      choices: [
        { id: 'a', label: '80 / 100 = 80% (caught ÷ ALL actual cases: TP / (TP + FN))' },
        { id: 'b', label: '80 / 90 = 89% (caught ÷ ALL alarms: TP / (TP + FP))' },
        { id: 'c', label: '80 / 110 = 73%' },
      ],
      correctId: 'a',
      why: 'Recall asks: "Of the 100 people who ACTUALLY had cancer (80 caught + 20 missed), how many did we recall/catch?" → 80/100 = 80%. (80/90 is Precision!)',
    },
    {
      id: 'las3-d5',
      kind: 'intuition',
      tag: 'Core Idea · Overfitting',
      prompt:
        'A degree-10 polynomial gets 0.001 error on your 11 training dots, while a simple straight line gets 0.25. Which model should you trust on brand-new test data?',
      choices: [
        { id: 'a', label: 'Test both on held-out validation data — the degree-10 curve is almost certainly memorizing noise (overfitting)' },
        { id: 'b', label: 'Always pick the degree-10 polynomial because training error is lower' },
        { id: 'c', label: 'Pick degree 100 to drive error even lower' },
      ],
      correctId: 'a',
      why: 'An 11-knob polynomial can wiggle wildly to hit every single noisy dot (0 training error) while exploding wildly between dots. Always judge generalization on unseen validation data!',
    },
  ],

  'la-cram-s4': [
    {
      id: 'las4-d1',
      kind: 'trap',
      tag: 'Exam Trap · √λ Stacking',
      prompt:
        'You want to minimize ‖Ax − b‖² + 9‖x‖² by stacking it into a single matrix block Ã = [A ; c·I]. What number MUST c be?',
      choices: [
        { id: 'a', label: 'c = 9' },
        { id: 'b', label: 'c = 3 (= √9), because squaring ‖3x‖² gives 9‖x‖²!' },
        { id: 'c', label: 'c = 81 (= 9²)' },
      ],
      correctId: 'b',
      why: 'When you square the stacked norm ‖c·x‖², c gets squared to c²! Stacking 9 would accidentally apply a penalty of 81. Always stack √λ!',
    },
    {
      id: 'las4-d2',
      kind: 'mental-math',
      tag: 'Mental Math · Scalar Ridge',
      prompt:
        'Minimize (2x − 10)² + 1·x² (here a = 2, b = 10, penalty λ = 1). Using (a² + λ)x̂ = a·b, what is x̂?',
      choices: [
        { id: 'a', label: 'x̂ = 4 — (4 + 1)x̂ = 20 ⇒ 5x̂ = 20 ⇒ x̂ = 4' },
        { id: 'b', label: 'x̂ = 5 — ignoring the λ penalty' },
        { id: 'c', label: 'x̂ = 20 / 3' },
      ],
      correctId: 'a',
      why: 'Without penalty, 2x = 10 gives x = 5. Adding ridge penalty λ = 1 puts +1 into the denominator: x̂ = (2×10)/(2² + 1) = 20/5 = 4 — gently shrinking x toward 0!',
    },
    {
      id: 'las4-d3',
      kind: 'intuition',
      tag: 'Core Idea · Why Tikhonov Never Breaks',
      prompt:
        'Even if data matrix A has duplicate columns (so AᵀA is singular), why is Ridge regression (AᵀA + λI) ALWAYS invertible for any λ > 0?',
      choices: [
        { id: 'a', label: 'Stacking [A ; √λ I] gives the bottom block independent columns, so no nonzero vector can produce zero!' },
        { id: 'b', label: 'Because λ deletes the duplicate columns of A' },
        { id: 'c', label: 'It is only invertible when λ ≥ 1' },
      ],
      correctId: 'a',
      why: 'For any nonzero x, ‖Ax‖² + λ‖x‖² ≥ λ‖x‖² > 0 — it can NEVER hit 0! That guarantees AᵀA + λI is strictly positive definite and always invertible.',
    },
    {
      id: 'las4-d4',
      kind: 'mental-math',
      tag: 'Mental Math · Least Norm',
      prompt:
        'Infinitely many pairs (x₁, x₂) satisfy x₁ + 3x₂ = 20. What is the shortest (minimum-norm) solution x̂ = (d / CCᵀ)·c?',
      choices: [
        { id: 'a', label: '(2, 6) — since CCᵀ = 1² + 3² = 10, scale (1, 3) by 20/10 = 2' },
        { id: 'b', label: '(20, 0) — set x₂ = 0' },
        { id: 'c', label: '(5, 5) — make both entries equal' },
      ],
      correctId: 'a',
      why: 'The shortest vector hitting the line cᵀx = d walks straight perpendicular along c = (1, 3)! Check: 1(2) + 3(6) = 20, and ‖(2,6)‖² = 40 (way shorter than ‖(5,5)‖² = 50 or ‖(20,0)‖² = 400).',
    },
    {
      id: 'las4-d5',
      kind: 'trap',
      tag: 'Exam Trap · KKT Matrix Size',
      prompt:
        'You fit n = 6 weights to m = 500 data points subject to p = 2 hard linear rules (Cx = d). What is the size of the KKT matrix?',
      choices: [
        { id: 'a', label: '8 × 8 (= (n + p) × (n + p)) — the 500 data rows collapse inside AᵀA!' },
        { id: 'b', label: '502 × 502 (= m + p)' },
        { id: 'c', label: '508 × 508 (= m + n + p)' },
      ],
      correctId: 'a',
      why: 'AᵀA compresses all 500 rows into a tiny 6 × 6 block! Stack the 2 dual multipliers z below the 6 unknowns x̂ → KKT matrix is just (6 + 2) × (6 + 2) = 8 × 8.',
    },
  ],

  'la-cram-s5': [
    {
      id: 'las5-d1',
      kind: 'intuition',
      tag: 'Exam Spotter · Pick the Inverse',
      prompt:
        'Matrix C is WIDE (3 equations, 10 unknowns) with independent rows, and you want the shortest solution to Cx = d. Which formula works?',
      choices: [
        { id: 'a', label: 'Right inverse: Cᵀ(CCᵀ)⁻¹d (CCᵀ is tiny 3×3 and invertible)' },
        { id: 'b', label: 'Left inverse: (CᵀC)⁻¹Cᵀd' },
        { id: 'c', label: 'Plain C⁻¹d' },
      ],
      correctId: 'a',
      why: 'For a wide 3×10 matrix, CᵀC is 10×10 with rank 3 (hopelessly singular!), whereas CCᵀ is 3×3 and invertible. Wide = Right inverse Cᵀ(CCᵀ)⁻¹d; Tall = Left inverse (AᵀA)⁻¹Aᵀb!',
    },
    {
      id: 'las5-d2',
      kind: 'trap',
      tag: 'Exam Trap · KKT Invertibility',
      prompt:
        'In Constrained Least Squares (min ‖Ax − b‖² subject to Cx = d), what if A has two identical columns, but C separates them so [A; C] has independent columns?',
      choices: [
        { id: 'a', label: 'The KKT system is STILL invertible — A alone does NOT need independent columns!' },
        { id: 'b', label: 'KKT fails because AᵀA is singular' },
        { id: 'c', label: 'Only works when d = 0' },
      ],
      correctId: 'a',
      why: 'Classic final-exam trap! KKT only requires two things: (1) C has independent rows, and (2) the stacked matrix [A; C] has independent columns. Constraints can rescue a singular A!',
    },
    {
      id: 'las5-d3',
      kind: 'mental-math',
      tag: 'Mental Math · QR Complexity',
      prompt:
        'Solving a tall m × n least-squares problem with QR factorization takes ~2mn² operations. If you DOUBLE the number of features n (same rows m), how much slower is it?',
      choices: [
        { id: 'a', label: '4× slower (n is squared: 2² = 4)' },
        { id: 'b', label: '2× slower (linear in n)' },
        { id: 'c', label: '8× slower (n cubed)' },
      ],
      correctId: 'a',
      why: 'In 2mn², m is linear (doubling data doubles time), while n is SQUARED (doubling features quadruples time)!',
    },
    {
      id: 'las5-d4',
      kind: 'intuition',
      tag: 'Exam Spotter · Soft vs Hard',
      prompt:
        'A robot arm MUST stop at exact position x(T) = 5 (zero error tolerated), while using as little fuel ‖u‖² as possible. Is this Ridge (λ) or Constrained Least Squares (KKT/Least Norm)?',
      choices: [
        { id: 'a', label: 'Least Norm / KKT — hard "must equal" rules require exact constraints Cx = d' },
        { id: 'b', label: 'Tikhonov Ridge with λ = 1' },
        { id: 'c', label: 'Straight-line correlation' },
      ],
      correctId: 'a',
      why: 'Soft trade-off ("try to keep small") → penalty λ. Hard rule ("MUST hit exact target") → constraint Cx = d solved via Least Norm or KKT!',
    },
    {
      id: 'las5-d5',
      kind: 'mental-math',
      tag: 'Mental Math · Spline Knots',
      prompt:
        'You glue two cubic polynomials p(t) and q(t) at a single interior knot t = 2 so the curve has no jump and no sharp corner. How many linear constraint equations does that knot add?',
      choices: [
        { id: 'a', label: '2 equations: matching height p(2) = q(2) AND matching slope p′(2) = q′(2)' },
        { id: 'b', label: '1 equation: only matching height p(2) = q(2)' },
        { id: 'c', label: '4 equations' },
      ],
      correctId: 'a',
      why: 'Smooth piecewise cubic splines enforce 2 linear equations per interior knot: value continuity p(a)=q(a) plus slope continuity p′(a)=q′(a).',
    },
  ],

  // ═══════════════════════════════════════════════════════════════════════════
  // SIGNALS & SYSTEMS (EE-SNS · Stages 1–5)
  // ═══════════════════════════════════════════════════════════════════════════
};
