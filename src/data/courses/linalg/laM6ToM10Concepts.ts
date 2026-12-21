import type { ModuleConceptSequence } from '../../../components/math/conceptEngine/types';

export const LA_M6_TO_M10_CONCEPT_SEQUENCES: readonly ModuleConceptSequence[] = [
  {
    moduleId: 'la-m6',
    shortLabel: 'Step Dynamics',
    headline: 'Stepping Populations and Epidemics Forward in Time',
    subtitle: 'Repeatedly multiplying a state vector by the same transition matrix reveals long-run growth, decline, or steady balance.',
    stages: [
      {
        id: 'la-m6-growth-wave',
        shortLabel: '1. Repeated Steps',
        headline: 'Watch a State Grow, Hold Steady, or Fade Over Steps',
        subtitle: 'Slide damping to picture how each step’s multiplier controls the trajectory across time.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Adjust step multiplier behavior',
          presets: [
            { id: 'decay', label: 'Fade vs Grow', mode: 'wave', transformKind: 'damping', paramLabel: 'Damping', min: -0.3, max: 1.4, step: 0.1, defaultValue: 0.5, plainTakeaway: 'When the dominant factor stays below 1, swings die out; above 1, every generation expands larger than the last.', formalOverlay: 'xₜ₊₁ = A·xₜ ⇒ xₜ = Aᵗx₀' },
            { id: 'scale-step', label: 'Step Size', mode: 'vector-2d', transformKind: 'scale', paramLabel: 'Factor', min: 0.4, max: 1.8, step: 0.1, defaultValue: 1.1, unit: '×', plainTakeaway: 'Each tick stretches or shrinks the state vector along the system’s dominant directions.', formalOverlay: 'Leslie / SIRD transition matrix A' },
          ],
        },
        prompt: 'Compare Damping below 0 against Damping above 0.5 to feel exponential trajectories.',
        ahaText: 'Dynamical systems simply apply one transition rule over and over — the matrix captures all births, survival, and transfers at once.',
      },
      {
        id: 'la-m6-models-chips',
        shortLabel: '2. Classic Models',
        headline: 'Two Famous State-Update Models in Science',
        subtitle: 'Tap each chip to map real-world groups to rows of the state vector.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a dynamical model',
          items: [
            { id: 'leslie', visualChip: 'Age buckets', tone: 'sky', plainMeaning: 'Tracks how many individuals sit in each age group; top row creates newborns, sub-diagonal moves survivors older.', formalSymbol: 'Leslie matrix (population growth)' },
            { id: 'sird', visualChip: 'Health buckets', tone: 'amber', plainMeaning: 'Moves people between susceptible, infected, recovered, and deceased counts with columns summing to 1.', formalSymbol: 'SIRD epidemic model (conservation)' },
            { id: 'steady', visualChip: 'Frozen balance', tone: 'emerald', plainMeaning: 'Once inflow equals outflow for every group, applying the matrix leaves the state unchanged.', formalSymbol: 'Equilibrium: x* = A·x*' },
          ],
        },
        prompt: 'Tap Age buckets and Health buckets to compare growth vs conserved probability flows.',
        ahaText: 'In conserved models like SIRD, every column adds to 1 so nobody vanishes from the total count.',
      },
    ],
  },
  {
    moduleId: 'la-m7',
    shortLabel: 'Closest Fit',
    headline: 'Finding the Best Possible Answer When Equations Clash',
    subtitle: 'Tall systems usually have no exact solution — least squares drops a straight perpendicular shadow to get as close as geometry allows.',
    stages: [
      {
        id: 'la-m7-ls-chips',
        shortLabel: '1. Four Key Tools',
        headline: 'How Geometry Picks the Single Closest Point',
        subtitle: 'When extra equations clash, no exact point can satisfy every row at once — dropping a straight 90° shadow onto the column plane forces the shortest possible leftover error.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a least-squares piece',
          items: [
            { id: 'proj', visualChip: 'Right-angle shadow', tone: 'sky', plainMeaning: 'The shortest path from a point to a flat plane hits cleanly at 90 degrees, leaving zero leftover alignment.', formalSymbol: 'Aᵀ(Ax̂ − b) = 0 (normal equations)' },
            { id: 'pinv', visualChip: 'Best undo matrix', tone: 'amber', plainMeaning: 'Extends matrix inverse to tall full-rank matrices so you can multiply straight to the closest fit.', formalSymbol: 'A† = (AᵀA)⁻¹Aᵀ (pseudo-inverse)' },
            { id: 'qr', visualChip: 'Clean square axes', tone: 'emerald', plainMeaning: 'Splits the columns into perpendicular unit arrows plus a tidy triangular table for stable solving.', formalSymbol: 'A = QR ⇒ R x̂ = Qᵀb' },
          ],
        },
        prompt: 'Tap Right-angle shadow first, then compare Best undo matrix with Clean square axes.',
        ahaText: 'The residual error at the least-squares solution always stands perfectly perpendicular to every column of A.',
      },
      {
        id: 'la-m7-solve-choice',
        shortLabel: '2. QR vs Collapse',
        headline: 'Why Perpendicular Columns Stay Stable When Parallel Ones Fail',
        subtitle: 'Because squaring nearly parallel columns inside normal equations magnifies rounding errors, switching between clean orthogonal QR axes and nearly parallel columns reveals why Area Scale warns in the danger zone.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Compare well-conditioned QR vs nearly parallel columns',
          presets: [
            { id: 'qr-ortho', label: 'Orthogonal QR Axes', mode: 'vector-2d', transformKind: 'rotate', paramLabel: 'Angle', min: -90, max: 90, step: 5, defaultValue: 20, unit: '°', plainTakeaway: 'Perpendicular unit columns in Q keep Area Scale locked at 1.00× — preserving conditioning without squaring rounding errors via AᵀA.', formalOverlay: 'QR: κ(R) = κ(A) (numerically safe)' },
            { id: 'ill-cond', label: 'Nearly Parallel', mode: 'vector-2d', transformKind: 'collapse', paramLabel: 'Separation', min: 0, max: 1, step: 0.05, defaultValue: 0.15, plainTakeaway: 'As two columns lean nearly parallel, Area Scale collapses toward zero (rose). Squaring AᵀA magnifies rounding errors; duplicate columns give infinite fits.', formalOverlay: 'Singular AᵀA when columns duplicate' },
          ],
        },
        prompt: 'Drag Separation down to 0.05 and watch Area Scale warn rose, then switch back to Orthogonal QR Axes.',
        ahaText: 'Normal equations are great on paper; QR is safer in real code whenever columns lean close together.',
      },
    ],
  },
  {
    moduleId: 'la-m8',
    shortLabel: 'Fit & Validate',
    headline: 'Training Models That Generalize Beyond Practice Data',
    subtitle: 'Adding more curves always lowers training error, so holding out fresh test points catches overfitting before it hurts.',
    stages: [
      {
        id: 'la-m8-overfit-flow',
        shortLabel: '1. Fit vs Overfit',
        headline: 'Judging When a Model Learns Pattern Versus Noise',
        subtitle: 'Select a model complexity case to compare training error against fresh test error.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Inspect model complexity',
          cases: [
            { id: 'under', inputLabel: 'Too simple', ruleHeadline: 'Misses the true bend on both train and test sets', outputValue: 'Underfit', tone: 'amber', plainWhy: 'Both errors stay high because the curve lacks enough flexibility to follow the trend.', formalRule: 'High bias · low variance' },
            { id: 'good', inputLabel: 'Just right', ruleHeadline: 'Low error on training points and unseen test points', outputValue: 'Sweet spot', tone: 'emerald', plainWhy: 'Cross-validation confirms the fitted rule transfers reliably to fresh observations.', formalRule: 'Minimizes out-of-sample RMS error' },
            { id: 'over', inputLabel: 'Way too wiggly', ruleHeadline: 'Hits every train dot yet swings wildly on new data', outputValue: 'Overfit', tone: 'rose', plainWhy: 'Memorizing random noise ruins predictions on unseen samples.', formalRule: 'Low train error · huge test error' },
          ],
        },
        prompt: 'Contrast Too simple, Just right, and Way too wiggly to read validation curves instantly.',
        ahaText: 'Training error only tells how well you memorized past data; validation error measures how well you predict the future.',
      },
      {
        id: 'la-m8-cls-chips',
        shortLabel: '2. Scoring Labels',
        headline: 'Counting Right Calls and Mistakes for Classifiers',
        subtitle: 'Tap each chip to match the 2×2 outcome cell with what went right or wrong.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a classifier outcome',
          items: [
            { id: 'tp', visualChip: 'True positive', tone: 'emerald', plainMeaning: 'Predicted +1 and the true label really was +1.', formalSymbol: 'TP (correct alert)' },
            { id: 'fp', visualChip: 'False alarm', tone: 'amber', plainMeaning: 'Predicted +1 even though the true label was −1.', formalSymbol: 'FP (Type I error)' },
            { id: 'fn', visualChip: 'Missed case', tone: 'rose', plainMeaning: 'Predicted −1 while a real +1 slipped past unnoticed.', formalSymbol: 'FN (Type II error)' },
            { id: 'tn', visualChip: 'True negative', tone: 'sky', plainMeaning: 'Correctly stayed quiet when the true label was −1.', formalSymbol: 'TN (correct clear)' },
          ],
        },
        prompt: 'Compare False alarm with Missed case to see why error cost depends on the application.',
        ahaText: 'Least squares classifiers score each item with one linear value and split categories cleanly at zero.',
      },
    ],
  },
  {
    moduleId: 'la-m9',
    shortLabel: 'Trade-Offs',
    headline: 'Balancing Accuracy Against Small, Steady Weights',
    subtitle: 'When two goals compete, turning one penalty knob slides smoothly along the curve of best possible compromises.',
    stages: [
      {
        id: 'la-m9-pareto-flow',
        shortLabel: '1. Penalty Knob',
        headline: 'Watching Small Weights Calm Down Wild Models',
        subtitle: 'Tap each knob setting to see what happens as you raise regularization strength.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Turn the penalty knob λ',
          cases: [
            { id: 'tiny', inputLabel: 'Zero penalty', ruleHeadline: 'Chases training data with zero brake on weights', outputValue: 'Low fit error', tone: 'sky', plainWhy: 'Weights may balloon huge trying to cancel noisy features against each other.', formalRule: 'λ = 0 ⇒ ordinary least squares' },
            { id: 'mid', inputLabel: 'Balanced λ', ruleHeadline: 'Gives up a sliver of fit for much calmer weights', outputValue: 'Pareto sweet spot', tone: 'emerald', plainWhy: 'Sitting on the elbow of the trade-off curve keeps both error and weight size modest.', formalRule: 'min ‖Ax−b‖² + λ‖x‖² (Ridge)' },
            { id: 'huge', inputLabel: 'Huge penalty', ruleHeadline: 'Crushes weights almost completely down to zero', outputValue: 'Flat prediction', tone: 'amber', plainWhy: 'Prioritizing tiny weights overwhelms the data, leaving almost no signal fit.', formalRule: 'λ → ∞ ⇒ x̂ → 0' },
          ],
        },
        prompt: 'Trace λ from Zero penalty to Balanced λ to Huge penalty along the Pareto curve.',
        ahaText: 'Regularization simply stacks a gentle weighted penalty onto the bottom of least squares — so the exact same QR tool solves it.',
      },
      {
        id: 'la-m9-reg-chips',
        shortLabel: '2. Stacking Trick',
        headline: 'Turning Two Competing Objectives Into One System',
        subtitle: 'Tap each chip to connect the plain engineering idea with its stacked matrix picture.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a regularization piece',
          items: [
            { id: 'pareto', visualChip: 'Best frontier', tone: 'sky', plainMeaning: 'No point on this curve can improve fit accuracy without making weight size worse.', formalSymbol: 'Pareto-optimal curve' },
            { id: 'stack', visualChip: 'Stacked rows', tone: 'emerald', plainMeaning: 'Placing √λ·I beneath A adds one clean penalty term for every single parameter.', formalSymbol: 'min ‖[A; √λI]x − [b; 0]‖²' },
            { id: 'smooth', visualChip: 'Smoothness brake', tone: 'amber', plainMeaning: 'Penalizing differences between neighbors keeps time curves from jittering wildly.', formalSymbol: 'Tikhonov smoothing λ‖Dx‖²' },
          ],
        },
        prompt: 'Tap Stacked rows and Smoothness brake to see how penalties prevent noisy jumps.',
        ahaText: 'Multi-objective least squares is just ordinary least squares with extra weighted rows stacked underneath.',
      },
    ],
  },
  {
    moduleId: 'la-m10',
    shortLabel: 'Hard Rules',
    headline: 'Finding the Best Fit While Obeying Exact Constraints',
    subtitle: 'Unlike soft penalties, equality constraints force the answer to land strictly on the allowed rule line.',
    stages: [
      {
        id: 'la-m10-kkt-chips',
        shortLabel: '1. Inside KKT',
        headline: 'How Lagrange Multipliers Enforce Exact Equality',
        subtitle: 'Tap each chip to see the two balance conditions that pin the constrained optimum.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a KKT block',
          items: [
            { id: 'obj', visualChip: 'Data mismatch', tone: 'sky', plainMeaning: 'Wants the solution as close as possible to the measured target vector.', formalSymbol: 'Minimize ‖Ax − b‖²' },
            { id: 'constr', visualChip: 'Exact rule', tone: 'amber', plainMeaning: 'Forces budgets, conservation laws, or boundary values to hit their exact target.', formalSymbol: 'Subject to Cx = d' },
            { id: 'mult', visualChip: 'Shadow price', tone: 'emerald', plainMeaning: 'Pulls the optimal point straight onto the rule line with just enough force.', formalSymbol: 'Lagrange multiplier z in KKT matrix' },
          ],
        },
        prompt: 'Tap all three pieces to see how KKT bundles data error and exact rules into one square system.',
        ahaText: 'A constrained optimum balances objective slope directly against constraint forces — leaving zero wasted push.',
      },
      {
        id: 'la-m10-least-norm',
        shortLabel: '2. Shape & Shortest Fit',
        headline: 'Seeing Flat Constraints and Shortest-Vector Solutions',
        subtitle: 'Drag Separation to zero to picture a constrained line of exact answers, then scale to feel which single vector has minimum length.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Compare constrained collapse and minimum length',
          presets: [
            { id: 'wide-flat', label: 'Exact Rule Line', mode: 'vector-2d', transformKind: 'collapse', paramLabel: 'Freedom', min: 0, max: 1, step: 0.05, defaultValue: 0.05, plainTakeaway: 'When a wide system (Cx = d) has more unknowns than rules, infinitely many exact answers lie along a flat subspace — least norm picks the point closest to zero.', formalOverlay: 'Wide: x̂ = Cᵀ(CCᵀ)⁻¹d (minimum ‖x‖²)' },
            { id: 'min-scale', label: 'Shortest Energy', mode: 'vector-2d', transformKind: 'scale', paramLabel: 'Norm ×', min: 0.4, max: 1.8, step: 0.1, defaultValue: 0.8, unit: '×', plainTakeaway: 'Tall systems minimize fit error (least squares); wide systems minimize length (least norm); KKT bundles both inside one symmetric block matrix.', formalOverlay: 'KKT: [[2AᵀA, Cᵀ], [C, 0]] [x; z] = [2Aᵀb; d]' },
          ],
        },
        prompt: 'Slide Freedom toward 0 and contrast with shrinking Norm × toward the origin.',
        ahaText: 'Tall systems minimize error; wide systems minimize length; constrained systems combine both inside one KKT matrix.',
      },
    ],
  },
];
