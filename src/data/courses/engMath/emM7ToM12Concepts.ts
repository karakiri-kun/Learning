import type { ModuleConceptSequence } from '../../../components/math/conceptEngine/types';

export const EM_M7_TO_M12_CONCEPT_SEQUENCES: readonly ModuleConceptSequence[] = [
  {
    moduleId: 'em-m7',
    shortLabel: 'Steepest Climb',
    headline: 'Reading Speed Along a Path and Steepness on a Hill',
    subtitle: 'Picture a hiker walking across a terrain map — the gradient arrow always points straight up the steepest slope.',
    stages: [
      {
        id: 'em-m7-grad-chips',
        shortLabel: '1. Four Terrain Tools',
        headline: 'Turning Partial Slopes Into Direction Arrows',
        subtitle: 'Tap each chip to match the hiking analogy with its vector calculus symbol.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a terrain concept',
          items: [
            { id: 'tan', visualChip: 'Velocity arrow', tone: 'sky', plainMeaning: 'Shows both which way a moving particle heads and how fast it travels at that instant.', formalSymbol: 'r′(t), speed = ‖r′(t)‖' },
            { id: 'grad', visualChip: 'Steepest uphill', tone: 'emerald', plainMeaning: 'Arrow standing strictly perpendicular to contour lines pointing up the fastest climb.', formalSymbol: 'Gradient ∇f' },
            { id: 'dir', visualChip: 'Slope along step', tone: 'amber', plainMeaning: 'Measures how fast elevation changes if you step strictly along one chosen unit direction.', formalSymbol: 'D_u f = ∇f · u (with ‖u‖ = 1)' },
            { id: 'plane', visualChip: 'Flat surface cap', tone: 'rose', plainMeaning: 'A flat sheet kissing the hill at one point — using the normal vector straight from the gradient.', formalSymbol: '∇F(P) · (X − P) = 0' },
          ],
        },
        prompt: 'Tap Steepest uphill and Slope along step to remember why direction u must have length 1.',
        ahaText: 'Forgetting to divide direction vector u by its length is the #1 mistake in directional derivatives.',
      },
      {
        id: 'em-m7-dir-cases',
        shortLabel: '2. Climbing Directions',
        headline: 'Which Way Gives Maximum Climb, Drop, or Flat Walk',
        subtitle: 'Select a walking direction relative to the gradient to predict height change instantly.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Pick a walking direction',
          cases: [
            { id: 'up', inputLabel: 'With gradient', ruleHeadline: 'Matches steepest uphill direction completely', outputValue: 'Max +‖∇f‖', tone: 'emerald', plainWhy: 'Stepping straight along the gradient achieves the greatest possible rate of increase.', formalRule: 'u = +∇f / ‖∇f‖' },
            { id: 'level', inputLabel: 'Sideways (90°)', ruleHeadline: 'Follows a contour line at constant height', outputValue: 'Zero slope', tone: 'sky', plainWhy: 'Perpendicular steps neither climb nor descend — dot product drops to zero.', formalRule: '∇f · u = 0' },
            { id: 'down', inputLabel: 'Opposite gradient', ruleHeadline: 'Follows steepest downhill drop', outputValue: 'Min −‖∇f‖', tone: 'rose', plainWhy: 'Walking straight opposite the gradient descends as fast as the terrain allows.', formalRule: 'u = −∇f / ‖∇f‖' },
          ],
        },
        prompt: 'Check Sideways (90°) to see why gradients always meet level curves at right angles.',
        ahaText: 'The gradient arrow encodes maximum climb direction AND steepness magnitude in one package.',
      },
    ],
  },
  {
    moduleId: 'em-m8',
    shortLabel: 'Source & Swirl',
    headline: 'Measuring Whether a Flow Spreads Out or Spins',
    subtitle: 'Drop an imaginary twig or bubble inside a river — divergence measures expansion while curl measures spinning.',
    stages: [
      {
        id: 'em-m8-field-chips',
        shortLabel: '1. Three Field Tests',
        headline: 'What Divergence, Curl, and Potential Energy Tell You',
        subtitle: 'Tap each chip to picture the exact physical motion inside a vector field.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a vector-field test',
          items: [
            { id: 'div', visualChip: 'Bubble growth', tone: 'sky', plainMeaning: 'Positive means flow pushes outward like a faucet; negative pulls inward like a drain.', formalSymbol: 'Divergence ∇·F (scalar)' },
            { id: 'curl', visualChip: 'Paddlewheel spin', tone: 'amber', plainMeaning: 'Shows both which axis a tiny paddlewheel spins around and how fast it turns.', formalSymbol: 'Curl ∇×F (vector)' },
            { id: 'pot', visualChip: 'Height map', tone: 'emerald', plainMeaning: 'Exists whenever a field has zero swirl, letting work depend only on start and end height.', formalSymbol: 'Conservative: F = ∇φ' },
          ],
        },
        prompt: 'Compare Bubble growth (scalar) against Paddlewheel spin (vector) to keep output types straight.',
        ahaText: 'Divergence measures net outward push as a single number; curl measures local rotation as an axis arrow.',
      },
      {
        id: 'em-m8-cons-flow',
        shortLabel: '2. Expand vs Swirl',
        headline: 'Feel Zero-Curl Spin vs Positive-Divergence Expansion',
        subtitle: 'Compare Rotation (pure swirl, Area Scale locked at 1.00× = incompressible) against Expansion (net outward push) and Shear (distortion without area change).',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Test divergence (area change) and curl (spin)',
          presets: [
            { id: 'div-exp', label: 'Expand (Div > 0)', mode: 'vector-2d', transformKind: 'scale', paramLabel: 'Expand', min: 0.4, max: 1.8, step: 0.1, defaultValue: 1.35, unit: '×', plainTakeaway: 'When Area Scale grows above 1.00×, flow acts like a source pushing outward (positive divergence). Below 1.00× acts like a drain.', formalOverlay: '∇·F > 0 source · ∇·F = 0 incompressible' },
            { id: 'curl-spin', label: 'Pure Swirl (Curl ≠ 0)', mode: 'vector-2d', transformKind: 'rotate', paramLabel: 'Spin', min: -90, max: 90, step: 5, defaultValue: 35, unit: '°', plainTakeaway: 'Pure rotation spins a paddlewheel while keeping Area Scale strictly at 1.00× (zero divergence). Zero curl on a hole-free domain guarantees a conservative potential φ.', formalOverlay: '∇×F = 0 ⇒ F = ∇φ · ∇×(∇φ) = 0, ∇·(∇×F) = 0' },
            { id: 'shear-inc', label: 'Shear (Div = 0)', mode: 'vector-2d', transformKind: 'shear', paramLabel: 'Skew', min: -1.3, max: 1.3, step: 0.1, defaultValue: 0.7, plainTakeaway: 'Shear tilts shapes strongly while conserving exact area (1.00×) — proof that incompressible fluid can still deform and swirl.', formalOverlay: '∇·F = 0 does not imply zero rotation' },
          ],
        },
        prompt: 'Switch between Expand, Pure Swirl, and Shear and watch Area Scale separate divergence from rotation.',
        ahaText: 'Check curl = 0 before tackling a messy line integral — finding a potential saves pages of work.',
      },
    ],
  },
  {
    moduleId: 'em-m9',
    shortLabel: 'Curved Patches',
    headline: 'Adding Tiny Tiles Across Circular and Spherical Shapes',
    subtitle: 'When coordinates curve, tiny grid boxes stretch by a local scale factor — the Jacobian accounts for that extra area.',
    stages: [
      {
        id: 'em-m9-jac-plot',
        shortLabel: '1. Area Stretch',
        headline: 'Why Polar and Spherical Integrals Need a Scale Factor',
        subtitle: 'Because curved grid cells stretch wider as you move farther from the center, an integral would undercount outer area unless you multiply by the local stretch factor.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'See the Jacobian area factor',
          presets: [
            { id: 'jac-scale', label: 'Patch Stretch', mode: 'vector-2d', transformKind: 'scale', paramLabel: 'Radius r', min: 0.4, max: 1.8, step: 0.1, defaultValue: 1.2, unit: '×', plainTakeaway: 'Farther from the center, one angle step sweeps a wider arc — multiply by the patch area ratio |J| so nothing is undercounted.', formalOverlay: 'dA = |J| du dv (polar: r dr dθ)' },
            { id: 'jac-shear', label: 'Tilted Grid', mode: 'vector-2d', transformKind: 'shear', paramLabel: 'Skew', min: -1.2, max: 1.2, step: 0.1, defaultValue: 0.6, plainTakeaway: 'Even when transformed cells lean crooked, |J| still gives the exact parallelogram area.', formalOverlay: 'dV = ρ² sin φ dρ dφ dθ' },
          ],
        },
        prompt: 'Raise Radius r to watch Area Scale grow larger than 1 — never drop that factor.',
        ahaText: 'The Jacobian |J| converts flat grid steps into true physical area or volume in curved coordinates.',
      },
      {
        id: 'em-m9-coord-pick',
        shortLabel: '2. Picking Coordinates',
        headline: 'Matching the Shape to the Cleanest Coordinate System',
        subtitle: 'Tap each region shape to pick the coordinate family that simplifies bounds immediately.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Choose your integration region',
          cases: [
            { id: 'polar', inputLabel: 'Disk or ring', ruleHeadline: 'Constant radius bounds turn circles into rectangles', outputValue: 'Polar (r)', tone: 'sky', plainWhy: 'Swap x² + y² to r² and always include the extra r factor.', formalRule: 'dA = r dr dθ' },
            { id: 'cyl', inputLabel: 'Tube or cone', ruleHeadline: 'Circular slice stacked along straight height z', outputValue: 'Cylindrical (r)', tone: 'emerald', plainWhy: 'Uses polar horizontally while keeping height z simple and linear.', formalRule: 'dV = r dz dr dθ' },
            { id: 'sph', inputLabel: 'Ball or dome', ruleHeadline: 'All boundaries depend only on distance from center', outputValue: 'Spherical (ρ²sinφ)', tone: 'amber', plainWhy: 'Turns spheres into plain boxes once you include ρ² sin φ.', formalRule: 'dV = ρ² sin φ dρ dφ dθ' },
          ],
        },
        prompt: 'Tap all three shapes to tie each boundary geometry to its exact Jacobian factor.',
        ahaText: 'Pick coordinates matching the region’s symmetry, then multiply by the Jacobian scale factor every single time.',
      },
    ],
  },
  {
    moduleId: 'em-m10',
    shortLabel: 'Loops & Work',
    headline: 'Trading a Hard Boundary Loop for Easy Interior Area',
    subtitle: 'See when a path integral ignores the route completely — and when Green’s theorem converts a loop into one quick 2D area integral.',
    stages: [
      {
        id: 'em-m10-loop-flow',
        shortLabel: '1. Pick the Shortcut',
        headline: 'Three Ways to Solve a Line Integral Fast',
        subtitle: 'Select the curve condition to unlock the cleanest exact theorem.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Classify your curve integral',
          cases: [
            { id: 'ftli', inputLabel: 'Conservative field', ruleHeadline: 'Path shape cancels out completely', outputValue: 'φ(end) − φ(start)', tone: 'emerald', plainWhy: 'Find the potential function once and subtract end height minus start height.', formalRule: 'Fundamental Theorem of Line Integrals' },
            { id: 'green', inputLabel: 'Closed 2D loop', ruleHeadline: 'Boundary circulation equals summed interior spin', outputValue: 'Green’s Theorem', tone: 'sky', plainWhy: 'Replaces a multi-piece perimeter walk with one simple double integral over the inside.', formalRule: '∮ P dx + Q dy = ∬ (Qₓ − Pᵧ) dA' },
            { id: 'direct', inputLabel: 'Open & non-cons', ruleHeadline: 'No potential exists and the loop stays open', outputValue: 'Parametrize r(t)', tone: 'amber', plainWhy: 'Substitute x(t), y(t) and integrate F(r(t))·r′(t) directly from start t to end t.', formalRule: '∫ F(r(t)) · r′(t) dt' },
          ],
        },
        prompt: 'Trace all three cases — check conservative first, closed 2D loop second, parametrize last.',
        ahaText: 'Always orient Green’s theorem counterclockwise so interior spin keeps a positive sign.',
      },
      {
        id: 'em-m10-green-chips',
        shortLabel: '2. Sign Guardrails',
        headline: 'Avoiding the Two Classic Loop Mistakes',
        subtitle: 'Tap each chip to lock in orientation and closed-loop facts.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a loop guardrail',
          items: [
            { id: 'ccw', visualChip: 'Counterclockwise +', tone: 'emerald', plainMeaning: 'Walk the outer boundary keeping the interior region always on your left hand.', formalSymbol: 'Positive orientation ∂D' },
            { id: 'area', visualChip: 'Area from boundary', tone: 'sky', plainMeaning: 'Choosing Qₓ − Pᵧ = 1 turns Green’s theorem into a formula measuring region area.', formalSymbol: 'Area = ½ ∮ (x dy − y dx)' },
            { id: 'closed0', visualChip: 'Closed + cons = 0', tone: 'amber', plainMeaning: 'Hiking any closed loop returning to the exact start point produces zero net elevation change.', formalSymbol: '∮ ∇φ · dr = 0' },
          ],
        },
        prompt: 'Tap Counterclockwise + to remember the left-hand rule on regions with holes.',
        ahaText: 'Green’s theorem adds up microscopic spins inside a flat region so inner edges cancel, leaving only the outer loop.',
      },
    ],
  },
  {
    moduleId: 'em-m11',
    shortLabel: 'Surface Flux',
    headline: 'Counting How Much Flow Pierces Straight Through a Sheet',
    subtitle: 'Flux counts only the component crossing perpendicular to the surface — flow skimming sideways contributes zero.',
    stages: [
      {
        id: 'em-m11-flux-chips',
        shortLabel: '1. Four Pieces',
        headline: 'Building Surface Area and Flux Step by Step',
        subtitle: 'Tap each chip to connect the physical wind-through-a-net picture with its integral.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a surface-flux piece',
          items: [
            { id: 'cross', visualChip: 'Patch area vector', tone: 'sky', plainMeaning: 'Crossing the two local tangent edges gives both the perpendicular direction and true tilted area.', formalSymbol: 'rᵤ × rᵥ du dv' },
            { id: 'area', visualChip: 'Scalar surface area', tone: 'amber', plainMeaning: 'Taking the length of the cross product sums flat patch areas across any curved dome.', formalSymbol: 'dS = ‖rᵤ × rᵥ‖ du dv' },
            { id: 'dot', visualChip: 'Perpendicular flow', tone: 'emerald', plainMeaning: 'Dotting the field with the normal vector keeps only flow passing straight through the sheet.', formalSymbol: 'Flux = ∬ F · (rᵤ × rᵥ) du dv' },
          ],
        },
        prompt: 'Notice how rᵤ × rᵥ length cancels right out inside vector flux.',
        ahaText: 'Always check whether your normal arrow points outward or upward as requested — flipping it negates the entire flux.',
      },
      {
        id: 'em-m11-orient-flow',
        shortLabel: '2. Orientation Check',
        headline: 'Catching Sign Errors Before You Integrate',
        subtitle: 'Tap each surface setup to pick the normal sign immediately.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Choose a surface orientation',
          cases: [
            { id: 'up', inputLabel: 'Graph z = g(x,y)', ruleHeadline: 'Check the z-component of your cross product', outputValue: 'Positive k = Up', tone: 'emerald', plainWhy: 'For upward orientation on a graph, use (−gₓ, −gᵧ, +1) directly.', formalRule: 'N = (−gₓ, −gᵧ, 1)' },
            { id: 'out', inputLabel: 'Closed shell', ruleHeadline: 'Standard convention points away from interior', outputValue: 'Outward normal', tone: 'sky', plainWhy: 'For a sphere centered at origin, outward normal points simply along (x, y, z).', formalRule: 'n̂ = r / ‖r‖' },
            { id: 'skim', inputLabel: 'Field ∥ surface', ruleHeadline: 'Fluid slides along the sheet without piercing it', outputValue: 'Zero flux', tone: 'amber', plainWhy: 'Perpendicular dot product equals zero when flow never crosses the surface.', formalRule: 'F · n̂ = 0' },
          ],
        },
        prompt: 'Inspect Graph z = g(x,y) to memorize the fast (−gₓ, −gᵧ, +1) normal formula.',
        ahaText: 'Verify the sign of one single coordinate on your normal vector before evaluating the integral.',
      },
    ],
  },
  {
    moduleId: 'em-m12',
    shortLabel: 'Big Theorems',
    headline: 'Choosing Between Gauss and Stokes in Five Seconds',
    subtitle: 'Both theorems turn hard boundary integrals into simpler interiors — just match closed shell vs open rim.',
    stages: [
      {
        id: 'em-m12-selector',
        shortLabel: '1. Theorem Selector',
        headline: 'One Question Picks the Right 3D Integral Theorem',
        subtitle: 'Look at what your problem asks for — closed shell, open surface with a rim, or flat 2D loop.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'What shape are you integrating over?',
          cases: [
            { id: 'gauss', inputLabel: 'Closed 3D shell', ruleHeadline: 'Outward flux equals summed internal divergence', outputValue: 'Gauss Divergence', tone: 'sky', plainWhy: 'Replaces summing six cube faces or curved caps with one calm triple integral inside.', formalRule: '∬_∂E F·dS = ∭_E (∇·F) dV' },
            { id: 'stokes', inputLabel: '3D loop + cap', ruleHeadline: 'Rim circulation equals curl piercing any cap', outputValue: 'Stokes Theorem', tone: 'emerald', plainWhy: 'Swap a hard tilted curve for the simplest flat disk sharing that exact boundary rim.', formalRule: '∮_∂S F·dr = ∬_S (∇×F)·dS' },
            { id: 'green', inputLabel: 'Flat 2D loop', ruleHeadline: 'Special flat-plane version of Stokes', outputValue: 'Green’s Theorem', tone: 'amber', plainWhy: 'Saves full 3D cross products when the entire curve lives neatly inside the xy-plane.', formalRule: '∮ P dx + Q dy = ∬ (Qₓ − Pᵧ) dA' },
          ],
        },
        prompt: 'Compare Closed 3D shell against 3D loop + cap to spot the exact geometry trigger.',
        ahaText: 'Closed shell uses Gauss (divergence inside); open rim uses Stokes (curl over the easiest cap).',
      },
      {
        id: 'em-m12-cap-chips',
        shortLabel: '2. Missing Lid Trick',
        headline: 'Closing Open Shells and Swapping Ugly Caps',
        subtitle: 'Tap each chip to learn the two exam-winning shortcuts for Gauss and Stokes.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a theorem shortcut',
          items: [
            { id: 'lid', visualChip: 'Add a fake lid', tone: 'sky', plainMeaning: 'When a bowl misses its top cap, add a flat lid to use Gauss, then subtract the easy lid flux.', formalSymbol: 'Open flux = ∭(∇·F)dV − lid flux' },
            { id: 'swap', visualChip: 'Swap the dome', tone: 'emerald', plainMeaning: 'Stokes gives the exact same value on every surface sharing the same rim — pick the flattest one.', formalSymbol: '∬_dome (∇×F)·dS = ∬_disk (∇×F)·dS' },
            { id: 'zero', visualChip: 'Closed Stokes = 0', tone: 'amber', plainMeaning: 'A completely closed sphere has zero boundary edge, so total flux of any curl field equals zero.', formalSymbol: '∬_closed (∇×F)·dS = 0' },
          ],
        },
        prompt: 'Tap Add a fake lid and Swap the dome to unlock the fastest finals shortcuts.',
        ahaText: 'Every big vector calculus theorem matches a boundary integral to its matching derivative spread across the interior.',
      },
    ],
  },
];
