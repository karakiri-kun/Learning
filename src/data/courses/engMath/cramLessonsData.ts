import type {
  DistributionBlitzItem,
  GuidedStageLessonSpec,
} from '../probability/cramLessonsData.ts';

export const ENG_MATH_GUIDED_STAGE_LESSONS: Readonly<Record<string, GuidedStageLessonSpec>> = {
  'em-cram-s1': {
    stageId: 'em-cram-s1',
    stageNumber: 1,
    title: 'OBE Consistency, Determinant Scaling & Rank-Nullity',
    visualizerKind: 'em-rref-matrix',
    intuitionPrimer: {
      coreIdea:
        'Elementary Row Operations simplify linear systems without moving their solution set. Once in RREF, every pivot column counts rank(A), non-pivot columns count nullity(A), and a bottom row [0 0 0 | c] exposes exact consistency conditions.',
      quickLegend: [
        { symbol: 'rank + nullity = n', meaning: 'pivot columns plus free columns always equals total columns n' },
        { symbol: 'det(kA) = kⁿ det(A)', meaning: 'scaling an n×n matrix multiplies its determinant by kⁿ' },
        { symbol: 'A⁻¹ = Cᵀ / det(A)', meaning: 'adjugate inverse transposes cofactor matrix C' },
      ],
      sandboxGuide:
        'Use the RREF Matrix Lab below to step through row operations and watch rank, nullity, and det(A) update.',
    },
    predictPrompt:
      'A 3×3 matrix A has det(A) = 5. What is det(2A)?',
    predictChoices: [
      { id: 'a', label: '10 (2 × 5)' },
      { id: 'b', label: '40 (2³ × 5, because all 3 rows scale by 2)' },
      { id: 'c', label: '25 (5²)' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'Scaling matrix A by 2 multiplies every row by 2, contributing a factor of 2 per row: det(2A) = 2³ det(A) = 8 × 5 = 40.',
    formulaId: 'em-m2-f1',
    formulaFallback: 'det(kA) = kⁿ det(A),   rank(A) + nullity(A) = n',
    decoderTokens: [
      { symbol: 'det(kA) = kⁿ det(A)', label: 'Scalar Determinant', meaning: 'Factoring k out of all n rows multiplies det by kⁿ', examTrap: 'Computing k·det(A) instead of kⁿ·det(A).' },
      { symbol: 'Cᵀ / det(A)', label: 'Adjugate Inverse', meaning: 'Transpose of cofactor matrix C divided by det(A)', examTrap: 'Forgetting to transpose C into adj(A) = Cᵀ.' },
      { symbol: 'rank + nullity = n', label: 'Dimension Theorem', meaning: 'Pivots + free parameters equals column count n', examTrap: 'Using row count m instead of column count n.' },
    ],
    fadedExample: {
      title: 'Rank-Nullity on a 4×6 Matrix',
      scenario: 'A 4×6 matrix A has 2 free parameters in the solution of Ax = 0. Find rank(A).',
      givenSteps: [
        'Step 1: Number of columns (input dimension) is n = 6, and free parameters = nullity(A) = 2.',
        'Step 2: Apply rank(A) + nullity(A) = n.',
      ],
      fadedPrompt: 'Compute rank(A) = 6 − 2',
      placeholder: 'Enter integer',
      expected: 4,
      tolerance: 0.01,
      canonicalAnswer: '4',
      explanation: 'rank(A) = 6 − 2 = 4 (full row rank).',
    },
  },
  'em-cram-s2': {
    stageId: 'em-cram-s2',
    stageNumber: 2,
    title: 'Weighted Inner Products & Matrix Diagonalization',
    visualizerKind: 'em-eigen-transform',
    intuitionPrimer: {
      coreIdea:
        'A weighted inner product rescales coordinates by positive weights wᵢ > 0, changing lengths and 90° orthogonality. Meanwhile, eigenvectors point along invariant lines Ax = λx so Aⁿ simplifies into P Dⁿ P⁻¹.',
      quickLegend: [
        { symbol: '⟨u, v⟩ = Σ wᵢuᵢvᵢ', meaning: 'valid RHKD iff every weight wᵢ > 0' },
        { symbol: '(A + sI)x = (λ + s)x', meaning: 'shifting diagonal adds s to every eigenvalue' },
        { symbol: 'Aⁿ = P Dⁿ P⁻¹', meaning: 'diagonalization shortcut for large powers' },
      ],
      sandboxGuide:
        'Rotate the probe vector v in the Eigen Lab below to watch Av align parallel with v along eigenvectors.',
    },
    predictPrompt:
      'If λ = 4 is an eigenvalue of A with eigenvector x, what is the corresponding eigenvalue of A − 3I?',
    predictChoices: [
      { id: 'a', label: '1 (4 − 3 = 1, same eigenvector x)' },
      { id: 'b', label: '−12 (4 × −3)' },
      { id: 'c', label: '7 (4 + 3)' },
    ],
    correctPredictId: 'a',
    intuitionReveal:
      '(A − 3I)x = Ax − 3x = 4x − 3x = 1·x, so subtracting 3I shifts every eigenvalue by −3 with the exact same eigenvector.',
    formulaId: 'em-m6-f2',
    formulaFallback: '(A + sI)x = (λ + s)x,   Aⁿ = P Dⁿ P⁻¹',
    decoderTokens: [
      { symbol: 'wᵢ > 0', label: 'RHKD Positivity', meaning: 'All weights in ⟨u, v⟩ = Σ wᵢuᵢvᵢ must be strictly positive', examTrap: 'Zero or negative weights violate ⟨u, u⟩ > 0 for nonzero u.' },
      { symbol: 'T(eᵢ)', label: 'Standard Columns', meaning: 'Columns of matrix A representing T: Rⁿ → Rᵐ', examTrap: 'Plugging non-standard T(vᵢ) directly into A without converting to eᵢ.' },
      { symbol: 'P Dⁿ P⁻¹', label: 'Diagonalization Power', meaning: 'Columns of P are eigenvectors matching eigenvalues in D', examTrap: 'Swapping P and P⁻¹ into P⁻¹ Dⁿ P.' },
    ],
    fadedExample: {
      title: 'Weighted Norm Under RHKD',
      scenario: 'With ⟨u, v⟩ = 3u₁v₁ + 2u₂v₂, find ‖w‖² for w = (2, 3)ᵀ.',
      givenSteps: [
        'Step 1: Compute w₁² = 4 and w₂² = 9.',
        'Step 2: Apply weights: 3(4) + 2(9).',
      ],
      fadedPrompt: 'Compute ‖w‖² = 12 + 18',
      placeholder: 'Enter integer',
      expected: 30,
      tolerance: 0.01,
      canonicalAnswer: '30',
      explanation: '⟨w, w⟩ = 3(4) + 2(9) = 30 (and norm ‖w‖ = √30).',
    },
  },
  'em-cram-s3': {
    stageId: 'em-cram-s3',
    stageNumber: 3,
    title: 'Directional Slopes, Div/Curl & Jacobian Transforms',
    visualizerKind: 'em-vector-field',
    visualizerTabs: [
      { kind: 'em-vector-field', label: 'Div & Curl Field' },
      { kind: 'em-jacobian-line', label: 'Jacobian |J|' },
    ],
    intuitionPrimer: {
      coreIdea:
        'Gradients point perpendicular to level surfaces toward steepest ascent; directional slopes require normalizing direction v to unit u. For multivariable coordinate swaps xy → uv, invert ∂(u,v)/∂(x,y) and take absolute value.',
      quickLegend: [
        { symbol: 'D_u f = ∇f · u', meaning: 'directional derivative with unit vector u = v/‖v‖' },
        { symbol: '∂N/∂x = ∂M/∂y', meaning: '2D curl = 0 conservative test' },
        { symbol: '|∂(x,y)/∂(u,v)|', meaning: 'reciprocal absolute Jacobian for dx dy = |J| du dv' },
      ],
      sandboxGuide:
        'Probe different vector fields below to inspect div(F) vs curl_z(F), or switch to Jacobian |J| to see area scaling.',
    },
    predictPrompt:
      'If u = x − y and v = x + y give ∂(u, v)/∂(x, y) = +2, what replaces dx dy in ∬ f(x, y) dx dy?',
    predictChoices: [
      { id: 'a', label: '2 du dv' },
      { id: 'b', label: '(1/2) du dv' },
      { id: 'c', label: '−2 du dv' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'dx dy = |∂(x, y)/∂(u, v)| du dv = |1 / 2| du dv = (1/2) du dv.',
    formulaId: 'em-m9-f4',
    formulaFallback: 'dx dy = |1 / det(∂(u,v)/∂(x,y))| du dv',
    decoderTokens: [
      { symbol: 'u = v / ‖v‖', label: 'Unit Direction', meaning: 'Mandatory normalization before dotting with ∇f', examTrap: 'Computing ∇f · v without dividing by ‖v‖.' },
      { symbol: 'curl(F) = 0', label: 'Irrotational Test', meaning: '2D test ∂N/∂x = ∂M/∂y on simply connected domains', examTrap: 'Confusing curl=0 with div=0 (∂M/∂x + ∂N/∂y = 0).' },
      { symbol: 'ρ² sin φ', label: 'Spherical dV', meaning: '3D spherical Jacobian element ρ² sin φ dρ dφ dθ', examTrap: 'Dropping ρ² sin φ when integrating over balls/shells.' },
    ],
    fadedExample: {
      title: '2D Divergence Evaluation',
      scenario: 'For F(x, y, z) = ⟨4xy, −3y, 2xz⟩, evaluate div(F) at (1, 2, 5).',
      givenSteps: [
        'Step 1: Differentiate components: ∂(4xy)/∂x = 4y, ∂(−3y)/∂y = −3, ∂(2xz)/∂z = 2x.',
        'Step 2: Sum: div(F) = 4y − 3 + 2x.',
      ],
      fadedPrompt: 'Evaluate 4(2) − 3 + 2(1)',
      placeholder: 'Enter integer',
      expected: 7,
      tolerance: 0.01,
      canonicalAnswer: '7',
      explanation: '8 − 3 + 2 = 7 (scalar value).',
    },
  },
  'em-cram-s4': {
    stageId: 'em-cram-s4',
    stageNumber: 4,
    title: 'FTLI, Green, Surface Flux, Gauss & Stokes',
    visualizerKind: 'em-surface-flux',
    visualizerTabs: [
      { kind: 'em-surface-flux', label: 'Flux, Gauss & Stokes' },
      { kind: 'em-jacobian-line', label: 'Green Loop' },
    ],
    intuitionPrimer: {
      coreIdea:
        'Before integrating any curve or surface, check domain closure and curl(F): conservative fields collapse to f(B)−f(A), closed 2D loops jump to Green, closed 3D shells jump to Gauss, and open curl-flux surfaces swap cleanly to flat disk caps via Stokes.',
      quickLegend: [
        { symbol: 'FTLI: f(B) − f(A)', meaning: 'path-independent shortcut when F = ∇f' },
        { symbol: 'Gauss: ∭ div(F) dV', meaning: 'closed 3D shell outward flux' },
        { symbol: 'Stokes: ∬ curl(F)·n dS', meaning: 'equals rim loop ∮ F·dr (swap curved caps!)' },
      ],
      sandboxGuide:
        'Switch between Open Flux and Gauss/Stokes modes below to test plane slopes, spheres, and hemispheres.',
    },
    predictPrompt:
      'Why does the square root √(f_x² + f_y² + 1) disappear when computing vector flux ∬_S F · n dS on z = f(x, y)?',
    predictChoices: [
      { id: 'a', label: 'Because n = ⟨−f_x, −f_y, 1⟩ / √(···) cancels with dS = √(···) dA' },
      { id: 'b', label: 'Because vector flux ignores surface tilt completely' },
      { id: 'c', label: 'Because √(f_x² + f_y² + 1) always equals 1' },
    ],
    correctPredictId: 'a',
    intuitionReveal:
      'The √(f_x² + f_y² + 1) in the denominator of unit normal n cancels the identical factor in surface area element dS!',
    formulaId: 'em-m11-f3',
    formulaFallback: '∬_S F·n dS = ∬_R F · ⟨−f_x, −f_y, 1⟩ dA',
    decoderTokens: [
      { symbol: '‖r′(t)‖ dt', label: 'Scalar ds', meaning: 'Speed factor required in ∫ f ds (never drop it!)', examTrap: 'Using dt instead of ‖r′(t)‖ dt in scalar line integrals.' },
      { symbol: 'Closed ∂W', label: 'Gauss Condition', meaning: 'Surface must enclose 3D solid W with outward normal', examTrap: 'Applying Gauss to an open cap without subtracting closing disk flux.' },
      { symbol: '∂S₁ = ∂S₂', label: 'Stokes Cap Swap', meaning: 'Any two surfaces sharing rim ∂S have identical curl flux', examTrap: 'Parametrizing a curved paraboloid when a flat disk cap works in 2 lines.' },
    ],
    fadedExample: {
      title: 'Gauss Outward Flux on a Unit Ball',
      scenario: 'Find ∬_{∂W} F·n dS for F = ⟨x, 2y, 3z⟩ over closed sphere x² + y² + z² = 1 (Vol = 4π/3).',
      givenSteps: [
        'Step 1: div(F) = 1 + 2 + 3 = 6 (constant).',
        'Step 2: By Gauss’s Theorem, flux = 6 × Volume(unit ball) = 6 × (4π/3).',
      ],
      fadedPrompt: 'Compute 6 × (4π/3) numerically',
      placeholder: 'Enter expression (e.g. k*pi) or decimal',
      expected: 8 * Math.PI,
      tolerance: 0.05,
      canonicalAnswer: '8π',
      explanation: '6 × (4π/3) = 8π.',
    },
  },
  'em-cram-s5': {
    stageId: 'em-cram-s5',
    stageNumber: 5,
    title: 'Exam Synthesis: Algebraic Invariants & Vector Integral Theorems',
    visualizerKind: 'em-surface-flux',
    visualizerTabs: [
      { kind: 'em-surface-flux', label: 'Gauss & Stokes' },
      { kind: 'em-rref-matrix', label: 'RREF & Rank' },
    ],
    intuitionPrimer: {
      coreIdea:
        'MA2072 exam problems drop chapter headers: in Part 1 check matrix rank, determinant row-op scaling, and eigenvalues first; in Part 2 classify domain closure and curl(F) = 0 before choosing FTLI, Green, Gauss, or Stokes cap replacement.',
      quickLegend: [
        { symbol: 'A = P D P⁻¹', meaning: 'diagonalization turns high matrix powers into scalar powers λᵢⁿ' },
        { symbol: 'Closed ∂W vs ∂S', meaning: 'closed 3D shell uses Gauss; open surface curl-flux swaps caps via Stokes' },
        { symbol: 'F = ∇f', meaning: 'zero curl makes open line integrals path-independent' },
      ],
      sandboxGuide:
        'Toggle between Gauss/Stokes geometry and RREF row operations below to contrast algebraic and geometric invariants.',
    },
    predictPrompt:
      'On an open paraboloid cap bounded by circle y² + z² = 4 in x = 1, you must evaluate ∬_S (∇×F) · n dS for a messy F. Which move wins immediately?',
    predictChoices: [
      { id: 'a', label: 'Replace S with a flat disk D on x = 1 sharing rim y² + z² = 4 via Stokes’ Theorem' },
      { id: 'b', label: 'Apply Gauss Divergence directly without closing the cap' },
      { id: 'c', label: 'Assume every vector field has ∇×F = 0 on a paraboloid' },
    ],
    correctPredictId: 'a',
    intuitionReveal:
      'Stokes’ Theorem depends only on the oriented boundary curve ∂S, so swapping a curved dome for a flat planar disk cut simplifies n and dS dramatically.',
    formulaId: 'em-m12-f4',
    formulaFallback: 'Closed: Green (2D) / Gauss (3D) | Open: FTLI (curl=0) / Stokes (curl flux)',
    decoderTokens: [
      { symbol: 'det(kA) = kⁿdet(A)', label: 'Scalar Scaling', meaning: 'Every row scales by k in an n×n matrix', examTrap: 'Multiplying det(A) by k instead of kⁿ.' },
      { symbol: '∬_{∂S₁} = ∬_{∂S₂}', label: 'Stokes Cap Swap', meaning: 'Flat cap with identical rim and RHR normal gives equal curl flux', examTrap: 'Flipping the outward/inward normal orientation when swapping.' },
    ],
    fadedExample: {
      title: 'Fast Stokes Flat-Cap Replacement',
      scenario: 'A dome S has boundary circle y² + z² = 4 on plane x = 1 with normal +i, and (∇×F)_x = 3 everywhere. Find ∬_S (∇×F) · n dS.',
      givenSteps: [
        'Step 1: Replace dome S by flat disk D: y² + z² ≤ 4 with normal n = +i (Area = 4π).',
        'Step 2: Integrate constant x-component 3 over area 4π.',
      ],
      fadedPrompt: 'Compute 3 × 4π numerically',
      placeholder: 'Enter expression (e.g. k*pi) or decimal',
      expected: 12 * Math.PI,
      tolerance: 0.05,
      canonicalAnswer: '12π',
      explanation: '∬_D (∇×F)·i dA = 3 × 4π = 12π.',
    },
  },
};

export const ENG_MATH_BLITZ_ITEMS: readonly DistributionBlitzItem[] = [
  {
    id: 'em-blitz-rref',
    prompt: 'An augmented 3×3 system reduces to bottom row [0 0 0 | c − 2]. What test determines c?',
    cueWords: ['augmented', 'bottom row', '0 0 0'],
    choices: ['Rouché–Capelli', 'Cramer Determinant Rule', 'Weighted RHKD Norm', 'Stokes Cap Replacement'],
    correctModel: 'Rouché–Capelli',
    formulaId: 'em-m1-f2',
    formulaFallback: 'Ax = b consistent ⟺ rank(A) = rank([A | b])',
    why: 'A zero left row requires RHS = 0 for consistency.',
  },
  {
    id: 'em-blitz-det',
    prompt: 'You know det(A) = 4 for a 3×3 matrix and must find det(2A) after two row ops.',
    cueWords: ['det(A)', '3×3 matrix', 'det(2A)'],
    choices: ['Determinant Scaling Law', 'Rank–Nullity Theorem', 'Gauss Divergence Theorem', 'FTLI Path Independence'],
    correctModel: 'Determinant Scaling Law',
    formulaId: 'em-m2-f1',
    formulaFallback: 'det(kA) = kⁿ det(A)',
    why: 'Scaling an n×n matrix scales det by kⁿ.',
  },
  {
    id: 'em-blitz-eigen',
    prompt: 'You have eigenpairs (λᵢ, vᵢ) of 2×2 matrix A and need A²⁰²⁵ in closed form.',
    cueWords: ['eigenpairs', 'A²⁰²⁵'],
    choices: ['Matrix Diagonalization', 'Weighted RHKD Norm', 'Jacobian Inverse', 'Green’s Theorem'],
    correctModel: 'Matrix Diagonalization',
    formulaId: 'em-m6-f3',
    formulaFallback: 'Aⁿ = P Dⁿ P⁻¹',
    why: 'Diagonalizing A = PDP⁻¹ turns A²⁰²⁵ into PD²⁰²⁵P⁻¹.',
  },
  {
    id: 'em-blitz-gauss',
    prompt: 'Compute outward flux ∬ F·n dS across the closed sphere x² + y² + z² = 4.',
    cueWords: ['outward flux', 'closed sphere'],
    choices: ['Gauss Divergence Theorem', 'Stokes’ Theorem', 'Green’s Theorem', 'FTLI Path Independence'],
    correctModel: 'Gauss Divergence Theorem',
    formulaId: 'em-m12-f1',
    formulaFallback: '∬_{∂W} F·n dS = ∭_W div(F) dV',
    why: 'Closed 3D shells convert outward flux into triple integrals of div(F).',
  },
];
