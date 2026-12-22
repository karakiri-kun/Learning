import type { ModuleConceptSequence } from '../../../components/math/conceptEngine/types';

export const LA_M1_TO_M5_CONCEPT_SEQUENCES: readonly ModuleConceptSequence[] = [
  {
    moduleId: 'la-m1',
    shortLabel: 'Arrows & Scale',
    headline: 'How Arrows Stretch, Combine, and Measure Alignment',
    subtitle: 'Picture vectors as simple arrows you can stretch or add tip-to-tail before turning them into columns of numbers.',
    stages: [
      {
        id: 'la-m1-vec-scale',
        shortLabel: '1. Scale & Mix',
        headline: 'Stretching and Rotating Basis Arrows Together',
        subtitle: 'Pick a transformation and drag the slider to watch both base arrows reshape the shaded unit square live.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Choose a vector action',
          presets: [
            { id: 'scale', label: 'Stretch Arrows', mode: 'vector-2d', transformKind: 'scale', paramLabel: 'Scale', min: 0.4, max: 1.8, step: 0.1, defaultValue: 1.2, unit: '×', plainTakeaway: 'Multiplying a vector by a number stretches or shrinks its arrow while keeping its direction steady.', formalOverlay: 'c·v scales every coordinate by c' },
            { id: 'rotate', label: 'Turn Together', mode: 'vector-2d', transformKind: 'rotate', paramLabel: 'Angle', min: -90, max: 90, step: 5, defaultValue: 25, unit: '°', plainTakeaway: 'Rotating preserves arrow lengths and keeps right angles intact — Area Scale stays right at 1.00×.', formalOverlay: 'Orthogonal arrows keep dot product 0' },
          ],
        },
        prompt: 'Drag Stretch Arrows and Turn Together to watch how Area Scale responds.',
        ahaText: 'Scaling changes arrow size; rotating changes direction without changing lengths or angles.',
      },
      {
        id: 'la-m1-inner-prod',
        shortLabel: '2. Dot Product',
        headline: 'What One Number Tells You About Two Arrows',
        subtitle: 'Tap each case to read alignment straight from the sign of the inner product.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap an alignment outcome',
          items: [
            { id: 'pos', visualChip: 'Positive score', tone: 'emerald', plainMeaning: 'Both arrows lean generally the same way, creating an acute angle under 90 degrees.', formalSymbol: 'aᵀb > 0 (aligned)' },
            { id: 'zero', visualChip: 'Exact zero', tone: 'sky', plainMeaning: 'The two arrows meet at a crisp right angle and share zero overlap in direction.', formalSymbol: 'aᵀb = 0 (orthogonal)' },
            { id: 'neg', visualChip: 'Negative score', tone: 'rose', plainMeaning: 'The arrows point generally opposite ways, forming an obtuse angle past 90 degrees.', formalSymbol: 'aᵀb < 0 (opposing)' },
          ],
        },
        prompt: 'Tap all three chips to memorize how sign reads angle without computing cosines.',
        ahaText: 'The inner product multiplies matching entries and adds them up — one scalar measuring directional agreement.',
      },
      {
        id: 'la-m1-put-together',
        shortLabel: '3. Put It Together',
        headline: 'Scale, Multiply Entries, and Read the Angle From One Sum',
        subtitle: 'Walk two concrete 2D arrows through scaling and dot product to predict their angle without a protractor.',
        visual: {
          kind: 'assembly-pipeline',
          promptLabel: 'Choose an arrow pair:',
          presets: [
            {
              id: 'ortho-v-w',
              label: 'Combine & Check Angle: v=[2,1], w=[−1,2]',
              inputLabel: 'v=[2,1], w=[−1,2]',
              goalSummary: 'Scale v, multiply matching coordinates with w, and read the exact angle from the sum.',
              finalArtifactLabel: 'Live Alignment Verdict · Orthogonal (90°)',
              formalFormula: 'vᵀw = (2)(−1) + (1)(2) = −2 + 2 = 0 ⇒ v ⊥ w',
              steps: [
                {
                  id: 'scale-v',
                  stepLabel: '1. Scale v by 2',
                  sourceCallback: 'From: Scale & Mix',
                  prompt: 'Stretch v = [2, 1] by a factor of 2. What coordinates does 2v land on?',
                  choices: [
                    { id: '4-2', label: '[4, 2]', isCorrect: true, feedback: 'Scaling multiplies every coordinate by 2: [2×2, 1×2] = [4, 2].' },
                    { id: '4-1', label: '[4, 1]', isCorrect: false, feedback: 'Only the first entry doubled — scaling stretches both coordinates together.' },
                    { id: '2-2', label: '[2, 2]', isCorrect: false, feedback: 'Multiply both 2 and 1 by 2 to keep the arrow pointing the same way.' },
                  ],
                  outputChip: '[4, 2]',
                  tone: 'sky',
                },
                {
                  id: 'pairs',
                  stepLabel: '2. Multiply Matching Entries',
                  sourceCallback: 'From: Dot Product',
                  prompt: 'Pair up matching entries of v = [2, 1] and w = [−1, 2] before adding.',
                  choices: [
                    { id: 'match', label: '2·(−1) + 1·2', isCorrect: true, feedback: 'Exact: first times first plus second times second.' },
                    { id: 'cross', label: '2·2 + 1·(−1)', isCorrect: false, feedback: 'That crosses coordinates instead of matching row 1 with row 1 and row 2 with row 2.' },
                  ],
                  outputChip: '2·(−1) + 1·2',
                  tone: 'amber',
                },
                {
                  id: 'sum',
                  stepLabel: '3. Read the Sum',
                  sourceCallback: 'From: Alignment',
                  prompt: 'Add −2 and +2. What does that single number tell you about the angle?',
                  choices: [
                    { id: 'zero', label: '−2 + 2 = 0 ⇒ Orthogonal 90°', isCorrect: true, feedback: 'A dot product of zero always locks two nonzero arrows at a 90° right angle.' },
                    { id: 'acute', label: '+4 ⇒ Acute (< 90°)', isCorrect: false, feedback: 'Watch the negative sign: 2·(−1) = −2, which cancels +2 straight to 0.' },
                  ],
                  outputChip: '−2 + 2 = 0 ⇒ Orthogonal 90°',
                  tone: 'emerald',
                },
              ],
              finalChambers: [
                { label: 'Scaled 2v', value: '[4, 2]', tone: 'sky', stepId: 'scale-v' },
                { label: 'Entry Products', value: '−2 and +2', tone: 'amber', stepId: 'pairs' },
                { label: 'Angle Verdict', value: '0 ⇒ 90° Ortho', tone: 'emerald', stepId: 'sum' },
              ],
            },
            {
              id: 'aligned-u-v',
              label: 'Aligned Arrows: u=[3,1], v=[2,2]',
              inputLabel: 'u=[3,1], v=[2,2]',
              goalSummary: 'Verify that two arrows leaning the same way produce a positive dot product.',
              finalArtifactLabel: 'Live Alignment Verdict · Acute (< 90°)',
              formalFormula: 'uᵀv = (3)(2) + (1)(2) = 6 + 2 = 8 > 0 ⇒ Acute',
              steps: [
                {
                  id: 'pairs',
                  stepLabel: '1. Pair Coordinates',
                  sourceCallback: 'From: Dot Product',
                  prompt: 'Multiply matching entries of u = [3, 1] and v = [2, 2].',
                  choices: [
                    { id: '6-2', label: '3·2 + 1·2', isCorrect: true, feedback: '3×2 = 6 and 1×2 = 2 — both products are positive.' },
                    { id: '3-4', label: '3·1 + 2·2', isCorrect: false, feedback: 'Match entry 1 with entry 1 (3×2) and entry 2 with entry 2 (1×2).' },
                  ],
                  outputChip: '3·2 + 1·2',
                  tone: 'sky',
                },
                {
                  id: 'total',
                  stepLabel: '2. Sum Products',
                  sourceCallback: 'From: Dot Product',
                  prompt: 'Combine the two entry products into one scalar score.',
                  choices: [
                    { id: '8', label: '6 + 2 = 8', isCorrect: true, feedback: 'Scalar dot product equals +8.' },
                    { id: '4', label: '6 − 2 = 4', isCorrect: false, feedback: 'Dot products add matching products together: 6 + 2 = 8.' },
                  ],
                  outputChip: '6 + 2 = 8',
                  tone: 'amber',
                },
                {
                  id: 'verdict',
                  stepLabel: '3. Read Sign',
                  sourceCallback: 'From: Alignment',
                  prompt: 'What angle does a positive score of +8 guarantee?',
                  choices: [
                    { id: 'acute', label: '8 > 0 ⇒ Acute (< 90°)', isCorrect: true, feedback: 'Because the sum is positive, both arrows lean generally the same way (< 90°).' },
                    { id: 'obtuse', label: 'Obtuse (> 90°)', isCorrect: false, feedback: 'Obtuse angles require a negative dot product.' },
                  ],
                  outputChip: '8 > 0 ⇒ Acute (< 90°)',
                  tone: 'emerald',
                },
              ],
              finalChambers: [
                { label: 'Pairs', value: '3·2 + 1·2', tone: 'sky', stepId: 'pairs' },
                { label: 'Dot Score', value: '+8', tone: 'amber', stepId: 'total' },
                { label: 'Angle Verdict', value: 'Acute (< 90°)', tone: 'emerald', stepId: 'verdict' },
              ],
            },
          ],
        },
        prompt: 'Lock the orthogonal pair first, then switch to Aligned Arrows to contrast 0 against +8.',
        ahaText: 'One clean pipeline handles vector alignment: match entries, multiply, add, and read the angle straight off the sign.',
      },
    ],
  },
  {
    moduleId: 'la-m2',
    shortLabel: 'Flat Planes',
    headline: 'Flat Surfaces That Keep Lines Straight and Even',
    subtitle: 'See the tiny difference between purely linear maps pinned at zero and affine maps lifted by a constant offset.',
    stages: [
      {
        id: 'la-m2-lin-vs-aff',
        shortLabel: '1. Zero vs Offset',
        headline: 'Pure Linear Maps Keep the Origin Locked at Zero',
        subtitle: 'Drag stretch and tilt below and notice the anchored corner (0, 0) never moves — only adding an extra offset lifts the whole map off zero.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Try pure linear warps anchored at zero',
          presets: [
            { id: 'lin-scale', label: 'Pure Stretch', mode: 'vector-2d', transformKind: 'scale', paramLabel: 'Scale', min: 0.4, max: 1.8, step: 0.1, defaultValue: 1.3, unit: '×', plainTakeaway: 'Every linear map sends zero straight to zero and scales combinations evenly. Adding a constant intercept (+b) creates an affine map that shifts away from zero.', formalOverlay: 'Linear: f(x) = aᵀx, f(0)=0 · Affine: f(x) = aᵀx + b' },
            { id: 'lin-shear', label: 'Pure Tilt', mode: 'vector-2d', transformKind: 'shear', paramLabel: 'Tilt', min: -1.2, max: 1.2, step: 0.1, defaultValue: 0.6, plainTakeaway: 'Even when a flat surface tilts steeply like a local Taylor tangent fit, the linear part still pins the anchor right at the origin.', formalOverlay: 'Local fit: f̂(x) = f(z) + ∇f(z)ᵀ(x − z)' },
          ],
        },
        prompt: 'Drag Pure Stretch and Pure Tilt — watch the pinned origin corner never leave (0, 0).',
        ahaText: 'Adding one constant intercept turns a linear map into an affine map — the backbone of linear regression.',
      },
      {
        id: 'la-m2-grad-chips',
        shortLabel: '2. Reading Weights',
        headline: 'What Each Number Inside a Model Means',
        subtitle: 'Tap each chip to match the plain data-fitting role with its formal symbol.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a regression piece',
          items: [
            { id: 'feat', visualChip: 'Input features', tone: 'sky', plainMeaning: 'Measurements describing one house, sensor reading, or patient record.', formalSymbol: 'Feature vector x' },
            { id: 'weight', visualChip: 'Sensitivity knobs', tone: 'amber', plainMeaning: 'Tells how much the prediction climbs when one input feature increases by 1.', formalSymbol: 'Weight vector β (gradient ∇f)' },
            { id: 'bias', visualChip: 'Starting floor', tone: 'emerald', plainMeaning: 'Baseline prediction when all input features sit at zero.', formalSymbol: 'Offset scalar v (intercept)' },
          ],
        },
        prompt: 'Tap Sensitivity knobs and Starting floor to translate any regression formula into plain English.',
        ahaText: 'Weights are slopes along each input feature; the intercept shifts the baseline without tilting the plane.',
      },
    ],
  },
  {
    moduleId: 'la-m3',
    shortLabel: 'Size & Angle',
    headline: 'Measuring Length, Spread, and Pattern Match',
    subtitle: 'Norms turn an entire vector into one non-negative length, letting us judge distance, scatter, and similarity.',
    stages: [
      {
        id: 'la-m3-norm-chips',
        shortLabel: '1. Length & Angle',
        headline: 'Feel Arrow Length Change While Rotation Preserves Size',
        subtitle: 'Drag Scale to stretch arrow length and Area Scale, then switch to Rotate to watch direction turn while lengths stay locked at 1.00×.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Test arrow length vs pure direction match',
          presets: [
            { id: 'norm-scale', label: 'Scale Length', mode: 'vector-2d', transformKind: 'scale', paramLabel: 'Length ×', min: 0.3, max: 1.8, step: 0.1, defaultValue: 1.2, unit: '×', plainTakeaway: 'Euclidean norm measures straight-line arrow length, and RMS divides squared energy by count so long lists stay comparable.', formalOverlay: '‖x‖ = √(Σxᵢ²) · rms(x) = ‖x‖ / √n' },
            { id: 'angle-rot', label: 'Turn Angle', mode: 'vector-2d', transformKind: 'rotate', paramLabel: 'Angle θ', min: -90, max: 90, step: 5, defaultValue: 45, unit: '°', plainTakeaway: 'Cosine similarity reads pure angle (1 = aligned, 0 = perpendicular). Subtract each list’s average first and that exact angle becomes correlation.', formalOverlay: 'cos θ = (aᵀb) / (‖a‖‖b‖) · Correlation = centered cos θ' },
          ],
        },
        prompt: 'Drag Turn Angle to 90° (perpendicular) and 0° (aligned) to feel direction match directly.',
        ahaText: 'Correlation is simply the cosine angle between two signals after centering both averages at zero.',
      },
      {
        id: 'la-m3-bound-flow',
        shortLabel: '2. Quick Limits',
        headline: 'Two Guaranteed Bounds Without Knowing Details',
        subtitle: 'Select a theorem card to see what maximum size or outlier fraction can never be exceeded.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Check a vector bound',
          cases: [
            { id: 'cs', inputLabel: 'Max overlap', ruleHeadline: 'Dot product can never beat multiplying lengths', outputValue: '|aᵀb| ≤ ‖a‖‖b‖', tone: 'sky', plainWhy: 'Equality happens only when both arrows point along the exact same line.', formalRule: 'Cauchy–Schwarz inequality' },
            { id: 'tri', inputLabel: 'Shortcut rule', ruleHeadline: 'Going direct is never longer than two legs', outputValue: '‖a+b‖ ≤ ‖a‖+‖b‖', tone: 'emerald', plainWhy: 'Adding two arrows tip-to-tail can only bend inward or line up straight.', formalRule: 'Triangle inequality' },
            { id: 'cheb', inputLabel: 'Outlier cap', ruleHeadline: 'Only a tiny fraction can sit far above RMS', outputValue: 'At most 1/k²', tone: 'amber', plainWhy: 'No list can put more than 1/9 of its entries beyond 3× its own root-mean-square size.', formalRule: 'Chebyshev inequality' },
          ],
        },
        prompt: 'Inspect Outlier cap to see how RMS immediately limits extreme entries.',
        ahaText: 'Cauchy–Schwarz caps alignment, Triangle caps combined length, and Chebyshev caps how many entries can spike.',
      },
    ],
  },
  {
    moduleId: 'la-m4',
    shortLabel: 'Matrix Grids',
    headline: 'How a Grid of Numbers Warps Every Arrow at Once',
    subtitle: 'Drag a shear or collapse slider to see how a matrix transforms the entire 2D plane smoothly.',
    stages: [
      {
        id: 'la-m4-grid-warp',
        shortLabel: '1. Matrix Action',
        headline: 'Watch a Matrix Skew or Flatten the Unit Square',
        subtitle: 'Drag Shear to tilt the grid while keeping area fixed, then try Collapse to flatten two dimensions into one line.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Choose a matrix transformation',
          presets: [
            { id: 'shear', label: 'Shear Tilt', mode: 'vector-2d', transformKind: 'shear', paramLabel: 'Shear', min: -1.4, max: 1.4, step: 0.1, defaultValue: 0.7, plainTakeaway: 'Shearing tilts vertical arrows sideways while keeping the shaded area scale locked strictly at 1.00×.', formalOverlay: 'A = [[1, k], [0, 1]] ⇒ area unchanged' },
            { id: 'collapse', label: 'Flatten Grid', mode: 'vector-2d', transformKind: 'collapse', paramLabel: 'Height', min: 0, max: 1, step: 0.05, defaultValue: 0.1, plainTakeaway: 'When the two arrows line up along one line, the area turns rose and hits zero — information is squashed forever.', formalOverlay: 'Linearly dependent columns ⇒ singular matrix' },
          ],
        },
        prompt: 'Slide Flatten Grid down to 0 to see Area Scale collapse and turn rose.',
        ahaText: 'The columns of a matrix show exactly where the original unit arrows land after transformation.',
      },
      {
        id: 'la-m4-special-mats',
        shortLabel: '2. Structured Maps',
        headline: 'How Difference, Flow, and Filter Matrices Reshape Space',
        subtitle: 'Slide Shear to feel neighbor differences skew a grid without losing area, then test Collapse to see when closed loops lose a dimension.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Inspect structured matrix actions',
          presets: [
            { id: 'toep-shear', label: 'Filter Shear', mode: 'vector-2d', transformKind: 'shear', paramLabel: 'Weight k', min: -1.4, max: 1.4, step: 0.1, defaultValue: 0.8, plainTakeaway: 'Repeating shifted weights along every diagonal forms a Toeplitz matrix that slides a digital filter across signals smoothly.', formalOverlay: 'Toeplitz: convolution · Dirichlet energy ‖Aᵀx‖²' },
            { id: 'inc-collapse', label: 'Loop Nullity', mode: 'vector-2d', transformKind: 'collapse', paramLabel: 'Spread', min: 0, max: 1, step: 0.05, defaultValue: 0.2, plainTakeaway: 'Graph incidence matrices track −1/+1 differences across wires; adding the same constant voltage to every node produces zero difference (collapse).', formalOverlay: 'Incidence matrix A: Aᵀ·1 = 0 (constant shift invisible)' },
          ],
        },
        prompt: 'Slide Spread down to 0 to see why flat constant potentials sit in the null space of differences.',
        ahaText: 'A matrix is rarely random — incidence matrices describe graphs and Toeplitz matrices run digital filters.',
      },
    ],
  },
  {
    moduleId: 'la-m5',
    shortLabel: 'Solving Ax = b',
    headline: 'When a Linear Map Can Be Reversed Cleanly',
    subtitle: 'Check whether a system squashes space flat or preserves full area so every output traces back to one unique input.',
    stages: [
      {
        id: 'la-m5-invert-plot',
        shortLabel: '1. Reversible or Flat',
        headline: 'Area Zero Means No Unique Way Back',
        subtitle: 'Slide Height down toward zero to witness the exact moment a matrix stops being invertible.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Test invertibility visually',
          presets: [
            { id: 'inv-check', label: 'Squash Test', mode: 'vector-2d', transformKind: 'collapse', paramLabel: 'Height', min: 0, max: 1, step: 0.05, defaultValue: 0.85, plainTakeaway: 'Whenever the shaded area stays non-zero, every target point came from exactly one input — you can invert cleanly.', formalOverlay: 'det(A) ≠ 0 ⇔ A⁻¹ exists' },
            { id: 'rot-inv', label: 'Pure Rotation', mode: 'vector-2d', transformKind: 'rotate', paramLabel: 'Angle', min: -90, max: 90, step: 5, defaultValue: 40, unit: '°', plainTakeaway: 'Rotations keep area at 1.00× and invert effortlessly by simply rotating backward by the opposite angle.', formalOverlay: 'QᵀQ = I ⇒ Q⁻¹ = Qᵀ' },
          ],
        },
        prompt: 'Drag Squash Test down to 0, then try Pure Rotation to feel effortless inversion.',
        ahaText: 'Inverting a matrix means undoing the warp — impossible once two directions collapse onto the same line.',
      },
      {
        id: 'la-m5-jacobian-flow',
        shortLabel: '2. Real Applications',
        headline: 'Where Linear Equations Show Up Across Science',
        subtitle: 'Tap each scenario to see what solving one matrix system unlocks.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Pick an application',
          cases: [
            { id: 'jac', inputLabel: 'Curved maps', ruleHeadline: 'Collects all first slopes near one operating point', outputValue: 'Jacobian matrix', tone: 'sky', plainWhy: 'Replaces tricky curved equations with a clean local matrix approximation.', formalRule: 'Jᵢⱼ = ∂fᵢ / ∂xⱼ' },
            { id: 'chem', inputLabel: 'Atom balance', ruleHeadline: 'Each element row must sum cleanly to zero', outputValue: 'Conservation', tone: 'emerald', plainWhy: 'Balancing reactions solves a homogeneous system so no atoms vanish or appear.', formalRule: 'N·c = 0' },
            { id: 'elast', inputLabel: 'Price shifts', ruleHeadline: 'Cross-entries link demand of one item to another price', outputValue: 'Sensitivity grid', tone: 'amber', plainWhy: 'Off-diagonal numbers capture substitute and complement effects directly.', formalRule: 'Δq ≈ E·Δp' },
          ],
        },
        prompt: 'Inspect Curved maps and Atom balance to see linear maps inside nonlinear science.',
        ahaText: 'Linear algebra solves straight systems exactly and approximates curved systems safely right around any point.',
      },
    ],
  },
];
