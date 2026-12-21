import type { ModuleConceptSequence } from '../../../components/math/conceptEngine/types';

export const EM_M1_TO_M6_CONCEPT_SEQUENCES: readonly ModuleConceptSequence[] = [
  {
    moduleId: 'em-m1',
    shortLabel: 'Row Moves',
    headline: 'Solving Linear Equations With Three Legal Moves',
    subtitle: 'Swapping rows, scaling rows, and adding multiples reshape a table cleanly without ever changing its true solutions.',
    stages: [
      {
        id: 'em-m1-obe-chips',
        shortLabel: '1. Legal Row Moves',
        headline: 'See Legal Row Moves Tilt or Stretch Without Breaking Balance',
        subtitle: 'Drag Combine (Shear) to watch area stay locked at 1.00×, then drag Scale to see why scaling by any non-zero factor keeps every solution intact.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Try the geometry of row operations',
          presets: [
            { id: 'row-shear', label: 'Combine Rows (Shear)', mode: 'vector-2d', transformKind: 'shear', paramLabel: 'Multiple k', min: -1.3, max: 1.3, step: 0.1, defaultValue: 0.7, plainTakeaway: 'Adding a multiple of one true equation to another shears the grid while keeping Area Scale strictly at 1.00× — zero information is lost.', formalOverlay: 'Rᵢ ← Rᵢ + k·Rⱼ (row swap flips sign)' },
            { id: 'row-scale', label: 'Scale a Row (k ≠ 0)', mode: 'vector-2d', transformKind: 'scale', paramLabel: 'Factor k', min: 0.4, max: 1.8, step: 0.1, defaultValue: 1.2, unit: '×', plainTakeaway: 'Scaling both sides by a non-zero number stretches or shrinks smoothly while staying reversible; multiplying by zero destroys the equation forever.', formalOverlay: 'Rᵢ ← k·Rᵢ (k ≠ 0)' },
          ],
        },
        prompt: 'Compare Combine Rows against Scale a Row — notice neither flattens Area Scale to zero.',
        ahaText: 'Row elimination reduces messy coupled systems into clean stair-step pivots where answers pop right out.',
      },
      {
        id: 'em-m1-consistency-flow',
        shortLabel: '2. Pivot vs Free',
        headline: 'Watch a Full-Rank System Lose a Pivot and Open a Free Line',
        subtitle: 'Slide Height down toward zero to see a unique solution collapse into either infinitely many answers or a contradiction.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Test unique vs collapsed systems',
          presets: [
            { id: 'rref-unique', label: 'Full Pivots (Unique)', mode: 'vector-2d', transformKind: 'scale', paramLabel: 'Pivot ×', min: 0.5, max: 1.8, step: 0.1, defaultValue: 1.0, unit: '×', plainTakeaway: 'With a pivot in every column, zero free variables remain — every unknown locks cleanly to one unique answer.', formalOverlay: 'rank(A) = n ⇒ unique solution' },
            { id: 'rref-free', label: 'Missing Pivot (Free)', mode: 'vector-2d', transformKind: 'collapse', paramLabel: 'Height', min: 0, max: 1, step: 0.05, defaultValue: 0.0, plainTakeaway: 'At Height 0 a column turns free: if the right side matches, infinitely many points solve it; a row like [0 0 | 5] contradicts itself (no solution).', formalOverlay: 'rank(A) < rank([A|b]) ⇒ none · rank(A) < n ⇒ infinite' },
          ],
        },
        prompt: 'Switch to Missing Pivot and slide Height from 1.0 straight down to 0.',
        ahaText: 'A contradiction row kills all solutions immediately; otherwise free columns decide unique versus infinite answers.',
      },
    ],
  },
  {
    moduleId: 'em-m2',
    shortLabel: 'Area Factor',
    headline: 'How Determinants Measure Stretching, Flipping, and Collapse',
    subtitle: 'Drag the transformation sliders to see the determinant live as the signed area scale of the unit square.',
    stages: [
      {
        id: 'em-m2-det-area',
        shortLabel: '1. Area Scale',
        headline: 'How a 2D Grid Stretches, Flips, or Collapses Area',
        subtitle: 'Switch between Shear, Scale, and Collapse to watch the shaded area grow, stay locked, or flatten to zero — that signed area factor is what engineers call the determinant.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Watch Area Scale respond',
          presets: [
            { id: 'shear', label: 'Shear Keeps Area', mode: 'vector-2d', transformKind: 'shear', paramLabel: 'Shear', min: -1.3, max: 1.3, step: 0.1, defaultValue: 0.8, plainTakeaway: 'Adding a multiple of one row or column to another tilts the shape yet leaves area locked at 1.00×.', formalOverlay: 'det(A) unchanged by row-add move' },
            { id: 'scale', label: 'Scale Grows Area', mode: 'vector-2d', transformKind: 'scale', paramLabel: 'Scale', min: 0.4, max: 1.8, step: 0.1, defaultValue: 1.3, unit: '×', plainTakeaway: 'Stretching both axes multiplies the shaded area by the product of both stretch factors.', formalOverlay: 'det(A) = product of diagonal pivots' },
            { id: 'collapse', label: 'Zero Means Flat', mode: 'vector-2d', transformKind: 'collapse', paramLabel: 'Height', min: 0, max: 1, step: 0.05, defaultValue: 0.05, plainTakeaway: 'When the square flattens onto one line, determinant hits zero and no inverse exists.', formalOverlay: 'det(A) = 0 ⇔ singular' },
          ],
        },
        prompt: 'Compare Shear Keeps Area against Zero Means Flat to remember why zero blocks Cramer’s rule.',
        ahaText: 'The determinant is simply the signed volume stretch factor — zero means space lost a dimension.',
      },
      {
        id: 'em-m2-det-tools',
        shortLabel: '2. Inverse & Cramer',
        headline: 'Three Ways Determinants Unlock Square Systems',
        subtitle: 'Tap each chip to connect the plain rule with its formula.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a determinant tool',
          items: [
            { id: 'cramer', visualChip: 'Swap one column', tone: 'sky', plainMeaning: 'Replaces unknown k’s column with the target vector and divides the two areas.', formalSymbol: 'xₖ = det(Aₖ) / det(A)' },
            { id: 'adj', visualChip: 'Cofactor inverse', tone: 'amber', plainMeaning: 'Transposes signed minor determinants and divides by the overall area factor.', formalSymbol: 'A⁻¹ = adj(A) / det(A)' },
            { id: 'sign', visualChip: 'Row swap flips sign', tone: 'rose', plainMeaning: 'Swapping two rows mirrors orientation, multiplying the determinant by −1.', formalSymbol: 'det(Aᵀ) = det(A), swap ⇒ −det' },
          ],
        },
        prompt: 'Tap Swap one column and Cofactor inverse to note both divide directly by det(A).',
        ahaText: 'Everything built on determinant division requires a non-zero area factor first.',
      },
    ],
  },
  {
    moduleId: 'em-m3',
    shortLabel: 'Span & Rank',
    headline: 'How Many Truly Independent Directions a Set Spans',
    subtitle: 'Redundant vectors lie flat along directions you already have — rank counts only the genuinely fresh dimensions.',
    stages: [
      {
        id: 'em-m3-dep-plot',
        shortLabel: '1. Fresh Directions',
        headline: 'Watch Two Independent Arrows Collapse Into One Line',
        subtitle: 'Drag Height down to zero to see two directions become linearly dependent and lose a whole dimension of reach.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Collapse or open the span',
          presets: [
            { id: 'span', label: 'Two vs One Line', mode: 'vector-2d', transformKind: 'collapse', paramLabel: 'Height', min: 0, max: 1, step: 0.05, defaultValue: 0.7, plainTakeaway: 'When Height is above 0, combinations of both arrows fill the whole 2D plane (rank 2). At 0, they cover only one line (rank 1).', formalOverlay: 'Rank = number of independent columns' },
            { id: 'rot-span', label: 'Rotated Pair', mode: 'vector-2d', transformKind: 'rotate', paramLabel: 'Angle', min: -90, max: 90, step: 5, defaultValue: 30, unit: '°', plainTakeaway: 'Spinning both basis arrows keeps them independent — they still span the entire 2D plane.', formalOverlay: 'dim(span{e₁, e₂}) = 2' },
          ],
        },
        prompt: 'Drag Two vs One Line all the way down to 0 to watch rank drop from 2 to 1.',
        ahaText: 'Linear independence simply means no arrow in the list is redundant — removing any one shrinks the span.',
      },
      {
        id: 'em-m3-subspace-flow',
        shortLabel: '2. Subspace Gate',
        headline: 'Three Fast Checks for a True Subspace',
        subtitle: 'Tap each gate — fail even one and the subset is not a vector subspace.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Test a subspace requirement',
          cases: [
            { id: 'zero', inputLabel: 'Contains zero?', ruleHeadline: 'Every subspace must pass right through the origin', outputValue: '0 ∈ W', tone: 'rose', plainWhy: 'A shifted line or sphere that misses zero immediately fails the subspace test.', formalRule: 'Fastest elimination check: test 0' },
            { id: 'add', inputLabel: 'Closed under add', ruleHeadline: 'Adding any two members stays inside the set', outputValue: 'u + v ∈ W', tone: 'sky', plainWhy: 'Unions of two axes fail because diagonal sums step off both axes.', formalRule: 'Closure under addition' },
            { id: 'scale', inputLabel: 'Closed under scale', ruleHeadline: 'Stretching or flipping stays inside the set', outputValue: 'c·u ∈ W', tone: 'emerald', plainWhy: 'Restricting to positive numbers fails the moment you multiply by −1.', formalRule: 'Closure under scalar mult' },
          ],
        },
        prompt: 'Always run Contains zero? first to reject fake subspaces in one second.',
        ahaText: 'Rank counts surviving pivot rows — always identical to surviving pivot columns.',
      },
    ],
  },
  {
    moduleId: 'em-m4',
    shortLabel: 'Basis & Nullity',
    headline: 'Balancing Kept Dimensions Against Lost Dimensions',
    subtitle: 'Every input dimension either survives into the output range or collapses completely into zero.',
    stages: [
      {
        id: 'em-m4-rn-chips',
        shortLabel: '1. Four Spaces',
        headline: 'Accounting for Every Single Input Dimension',
        subtitle: 'Tap each chip to connect column space, nullspace, and the dimension budget equation.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a dimension piece',
          items: [
            { id: 'basis', visualChip: 'Minimal toolkit', tone: 'sky', plainMeaning: 'Just enough independent arrows to build every point in the space with zero extras.', formalSymbol: 'Basis (size = dimension)' },
            { id: 'rank', visualChip: 'Surviving output', tone: 'emerald', plainMeaning: 'Counts how many dimensions stay alive after the matrix transforms space.', formalSymbol: 'rank(A) = pivot count' },
            { id: 'nullity', visualChip: 'Crushed to zero', tone: 'rose', plainMeaning: 'Counts free variables that collapse invisibly onto the origin.', formalSymbol: 'nullity(A) = free var count' },
          ],
        },
        prompt: 'Add Surviving output plus Crushed to zero — it always equals total columns.',
        ahaText: 'Rank-Nullity is a pure conservation law: dimensions kept plus dimensions lost equals input dimensions started with.',
      },
      {
        id: 'em-m4-rn-check',
        shortLabel: '2. Dimension Budget',
        headline: 'Watch Kept Area Trade Directly Against Lost Nullspace',
        subtitle: 'Toggle between full 2D preservation (nullity 0) and flattening to a single line (rank 1 + nullity 1 = 2 input columns).',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Verify rank + nullity = total columns live',
          presets: [
            { id: 'rn-full', label: 'Full Rank (Nullity 0)', mode: 'vector-2d', transformKind: 'rotate', paramLabel: 'Angle', min: -90, max: 90, step: 5, defaultValue: 25, unit: '°', plainTakeaway: 'When both columns survive independently, Area Scale stays 1.00× and nothing non-zero collapses into the nullspace.', formalOverlay: 'rank 2 + nullity 0 = 2 columns' },
            { id: 'rn-drop', label: 'Crush 1D (Nullity 1)', mode: 'vector-2d', transformKind: 'collapse', paramLabel: 'Height', min: 0, max: 1, step: 0.05, defaultValue: 0.0, plainTakeaway: 'At Height 0, one dimension survives (original pivot column of A) while one free direction disappears onto zero (nullspace).', formalOverlay: 'rank 1 + nullity 1 = 2 · Pull Col(A) from original A!' },
          ],
        },
        prompt: 'Switch to Crush 1D and confirm one surviving line leaves one crushed direction.',
        ahaText: 'Use RREF to spot pivot columns, then copy those columns from original A — and verify rank + nullity always equals n.',
      },
    ],
  },
  {
    moduleId: 'em-m5',
    shortLabel: 'Custom Rules',
    headline: 'How Custom Weights Reshape Length and Right Angles',
    subtitle: 'Changing the dot product weights stretches some axes more than others while keeping straight linear maps intact.',
    stages: [
      {
        id: 'em-m5-weight-chips',
        shortLabel: '1. Weighted Dots',
        headline: 'Three Ingredients of a Valid Inner Product',
        subtitle: 'Tap each chip to remember what every custom weighted dot product must obey.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap an inner product axiom',
          items: [
            { id: 'pos', visualChip: 'Positive weights', tone: 'emerald', plainMeaning: 'Every axis weight must stay strictly positive so zero length only belongs to zero.', formalSymbol: '⟨v, v⟩ > 0 for v ≠ 0' },
            { id: 'sym', visualChip: 'Order free', tone: 'sky', plainMeaning: 'Measuring u against v gives the exact same score as v against u.', formalSymbol: '⟨u, v⟩ = ⟨v, u⟩' },
            { id: 'lin', visualChip: 'Splits cleanly', tone: 'amber', plainMeaning: 'Scaling or adding inside one slot scales or adds the final dot product directly.', formalSymbol: '⟨au + bw, v⟩ = a⟨u,v⟩ + b⟨w,v⟩' },
          ],
        },
        prompt: 'Tap Positive weights to remember why negative weights break the distance rule.',
        ahaText: 'Weighted dot products let you measure distance, angle, and Gram–Schmidt orthogonality in custom units.',
      },
      {
        id: 'em-m5-map-flow',
        shortLabel: '2. Linear Map Checks',
        headline: 'Verifying One-to-One and Onto Maps Quickly',
        subtitle: 'Tap each property to connect kernel and range directly with map behavior.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Check a linear map property',
          cases: [
            { id: 'ker', inputLabel: 'Kernel = {0}', ruleHeadline: 'Nothing non-zero gets crushed onto zero', outputValue: 'One-to-one', tone: 'sky', plainWhy: 'Distinct inputs stay distinct because zero difference forces identical inputs.', formalRule: 'Injective ⇔ nullity = 0' },
            { id: 'onto', inputLabel: 'Range = codomain', ruleHeadline: 'Reaches every possible target point in output space', outputValue: 'Onto', tone: 'emerald', plainWhy: 'Rank matches the full dimension of the target space.', formalRule: 'Surjective ⇔ rank = dim(W)' },
            { id: 'iso', inputLabel: 'Both hold', ruleHeadline: 'Lossless two-way dictionary between spaces', outputValue: 'Invertible map', tone: 'amber', plainWhy: 'Every target links back cleanly to exactly one input.', formalRule: 'Bijective (isomorphism)' },
          ],
        },
        prompt: 'Inspect Both hold to link kernel, rank, and reversibility together.',
        ahaText: 'One-to-one means zero nullity; onto means full target rank; both together guarantee an inverse.',
      },
    ],
  },
  {
    moduleId: 'em-m6',
    shortLabel: 'Steady Axes',
    headline: 'Directions That Only Stretch Instead of Turning',
    subtitle: 'Most arrows twist when a matrix acts on them — eigenvectors stay locked right on their own line, just stretched by λ.',
    stages: [
      {
        id: 'em-m6-eigen-plot',
        shortLabel: '1. Pure Stretch',
        headline: 'Spot Arrows That Refuse to Rotate',
        subtitle: 'Compare Scale (every arrow stays on its line) against Shear (only the horizontal axis stays pinned).',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Watch which arrows stay pinned',
          presets: [
            { id: 'eig-shear', label: 'Horizontal Pinned', mode: 'vector-2d', transformKind: 'shear', paramLabel: 'Shear', min: -1.3, max: 1.3, step: 0.1, defaultValue: 0.9, plainTakeaway: 'Even as e₂ tilts sideways, e₁ never leaves its horizontal line — making e₁ an eigenvector with stretch λ = 1.', formalOverlay: 'A·v = λ·v (direction unchanged)' },
            { id: 'eig-scale', label: 'Both Pinned', mode: 'vector-2d', transformKind: 'scale', paramLabel: 'Stretch', min: 0.4, max: 1.8, step: 0.1, defaultValue: 1.4, unit: '×', plainTakeaway: 'A diagonal matrix leaves both unit axes completely unrotated while stretching each by its own eigenvalue.', formalOverlay: 'A = P·D·P⁻¹ diagonalizes the stretch' },
          ],
        },
        prompt: 'Toggle between Horizontal Pinned and Both Pinned to watch eigenvector lines stay straight.',
        ahaText: 'Diagonalization switches to the matrix’s favorite axes so multiplying by A simply stretches each coordinate independently.',
      },
      {
        id: 'em-m6-eig-shortcuts',
        shortLabel: '2. Eigenmode Stretch',
        headline: 'Feel Diagonal Stretch and Shear Powers Directly',
        subtitle: 'Slide Stretch to watch eigenvalues multiply Area Scale (product = det), while Shear keeps both eigenvalues pinned at 1 (sum = trace = 2).',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Inspect eigenvalue trace and determinant visually',
          presets: [
            { id: 'diag-pow', label: 'Diagonal Mode (λ₁, λ₂)', mode: 'vector-2d', transformKind: 'scale', paramLabel: 'Stretch λ', min: 0.4, max: 1.8, step: 0.1, defaultValue: 1.5, unit: '×', plainTakeaway: 'Eigenvalues always sum to the diagonal trace and multiply to Area Scale det(A). Raising A to power k simply raises each λ to power k.', formalOverlay: 'Σλᵢ = tr(A), Πλᵢ = det(A) · Aᵏ = P Dᵏ P⁻¹' },
            { id: 'shear-def', label: 'Defective Shear (λ = 1)', mode: 'vector-2d', transformKind: 'shear', paramLabel: 'Shear', min: -1.4, max: 1.4, step: 0.1, defaultValue: 0.8, plainTakeaway: 'A shear keeps Area Scale locked at 1.00× with only one pinned eigenvector direction (e₁) — shifting A + cI adds c to every λ.', formalOverlay: '(A + cI)v = (λ + c)v · trace = 2, det = 1' },
          ],
        },
        prompt: 'Compare Diagonal Mode against Defective Shear and verify Area Scale matches the product of λ.',
        ahaText: 'Eigenvectors turn hard repeated matrix powers into simple scalar exponentiation along pinned axes.',
      },
    ],
  },
];
