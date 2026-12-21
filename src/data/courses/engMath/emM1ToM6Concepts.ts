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
        shortLabel: '1. Three Legal Moves',
        headline: 'Actions That Keep Every Equation Honest',
        subtitle: 'Tap each move to see why the solution set stays identical every step of elimination.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a row operation',
          items: [
            { id: 'swap', visualChip: 'Swap two rows', tone: 'sky', plainMeaning: 'Writing equation two above equation one changes nothing about which numbers work.', formalSymbol: 'Rᵢ ↔ Rⱼ' },
            { id: 'scale', visualChip: 'Scale a row', tone: 'amber', plainMeaning: 'Multiplying both sides by a non-zero number keeps the exact same balance.', formalSymbol: 'Rᵢ ← k·Rᵢ (k ≠ 0)' },
            { id: 'add', visualChip: 'Combine rows', tone: 'emerald', plainMeaning: 'Adding a multiple of one true equation to another cancels clutter safely.', formalSymbol: 'Rᵢ ← Rᵢ + k·Rⱼ' },
          ],
        },
        prompt: 'Tap all three moves — notice why multiplying by zero is the one move forbidden.',
        ahaText: 'Row elimination reduces messy coupled systems into clean stair-step pivots where answers pop right out.',
      },
      {
        id: 'em-m1-consistency-flow',
        shortLabel: '2. Reading RREF',
        headline: 'Spotting One, None, or Infinitely Many Solutions',
        subtitle: 'Select the bottom-row pattern after row reduction to read consistency instantly.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Inspect the reduced matrix',
          cases: [
            { id: 'contradict', inputLabel: '[0  0 | 5]', ruleHeadline: 'Claims zero equals a non-zero number', outputValue: 'No solution', tone: 'rose', plainWhy: 'The system contradicts itself and has no point satisfying every equation.', formalRule: 'Inconsistent: rank(A) < rank([A|b])' },
            { id: 'unique', inputLabel: 'Pivot in every col', ruleHeadline: 'Zero free variables left over to pick', outputValue: 'Unique answer', tone: 'emerald', plainWhy: 'Every single unknown is locked cleanly to one number.', formalRule: 'rank(A) = n (no free vars)' },
            { id: 'infinite', inputLabel: 'Free column exists', ruleHeadline: 'At least one variable acts as a free slider', outputValue: 'Infinite family', tone: 'sky', plainWhy: 'Every choice of the free parameter sweeps out a valid line or plane of solutions.', formalRule: 'Consistent with rank(A) < n' },
          ],
        },
        prompt: 'Check [0  0 | 5] first, then compare Pivot in every col with Free column exists.',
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
        shortLabel: '2. Reading Basis',
        headline: 'Picking the Exact Original Columns for Your Basis',
        subtitle: 'Tap each scenario to catch the most common exam mistake on column-space bases.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Check a basis rule',
          cases: [
            { id: 'col-basis', inputLabel: 'Column space', ruleHeadline: 'Read pivot spots in RREF, pull columns from original A', outputValue: 'Original columns', tone: 'emerald', plainWhy: 'Row moves preserve linear relationships between columns, not the columns themselves.', formalRule: 'Never read RREF columns as Col(A)!' },
            { id: 'null-basis', inputLabel: 'Nullspace', ruleHeadline: 'Solve Ax = 0 and set one free variable to 1 at a time', outputValue: 'One vector per free', tone: 'sky', plainWhy: 'Each free variable generates one independent direction crushed to zero.', formalRule: 'dim(Null A) = n − rank(A)' },
            { id: 'budget', inputLabel: 'Check sum', ruleHeadline: 'Verify pivot count plus free count equals columns n', outputValue: 'rank + nullity = n', tone: 'amber', plainWhy: 'If the numbers do not add up to column count n, re-check your row reduction.', formalRule: 'Rank–Nullity Theorem' },
          ],
        },
        prompt: 'Click Column space to lock in the golden rule: take pivot columns from original A.',
        ahaText: 'Use RREF to spot pivot columns, then always copy those column vectors back out of the original matrix.',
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
        shortLabel: '2. Shift & Trace Tricks',
        headline: 'Three Instant Facts About Eigenvalues',
        subtitle: 'Tap each card to check answers fast without re-solving the characteristic polynomial.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Test an eigenvalue shortcut',
          cases: [
            { id: 'trace', inputLabel: 'Sum & product', ruleHeadline: 'Trace equals sum; determinant equals product', outputValue: 'Check instantly', tone: 'emerald', plainWhy: 'Always add your eigenvalues against the diagonal sum and multiply against det(A).', formalRule: 'Σ λᵢ = tr(A), Π λᵢ = det(A)' },
            { id: 'shift', inputLabel: 'Shift A + cI', ruleHeadline: 'Adds c to every eigenvalue, keeps same eigenvectors', outputValue: 'λ + c', tone: 'sky', plainWhy: 'Adding c times identity simply adds c to every stretch factor along the exact same axes.', formalRule: '(A + cI)v = (λ + c)v' },
            { id: 'power', inputLabel: 'Matrix power Aᵏ', ruleHeadline: 'Raises each stretch factor to power k directly', outputValue: 'P·Dᵏ·P⁻¹', tone: 'amber', plainWhy: 'Computing A¹⁰⁰ becomes raising diagonal entries to 100 instead of multiplying matrices 99 times.', formalRule: 'Diagonalizable ⇔ n independent eigenvectors' },
          ],
        },
        prompt: 'Check Sum & product to gain a foolproof 5-second sanity check on every exam problem.',
        ahaText: 'Eigenvectors turn hard repeated matrix powers into simple scalar exponentiation along pinned axes.',
      },
    ],
  },
];
