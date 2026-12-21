import type { ModuleConceptSequence } from '../../../components/math/conceptEngine/types';

export const SNS_M1_TO_M6_CONCEPT_SEQUENCES: readonly ModuleConceptSequence[] = [
  {
    moduleId: 'sns-m1',
    shortLabel: 'Waves & Shifts',
    headline: 'How Signals Move, Stretch, and Grow Taller',
    subtitle: 'Slide a wave left or right, speed it up, or change its height before reading any time-domain formula.',
    stages: [
      {
        id: 'sns-m1-wave-ops',
        shortLabel: '1. Slide & Stretch',
        headline: 'Three Simple Ways to Reshape Any Signal',
        subtitle: 'Pick an action and drag the slider to compare the faint original wave against the live shifted or scaled curve.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Choose a wave operation',
          presets: [
            { id: 'shift', label: 'Time Shift', mode: 'wave', transformKind: 'shift', paramLabel: 'Delay', min: -2, max: 2, step: 0.2, defaultValue: 0.8, unit: ' s', plainTakeaway: 'Positive delay pushes the entire wave to the right — every feature arrives later without changing shape.', formalOverlay: 'y(t) = x(t − t₀)' },
            { id: 'scale-time', label: 'Time Speed', mode: 'wave', transformKind: 'scale-time', paramLabel: 'Speed', min: 0.4, max: 2.2, step: 0.1, defaultValue: 1.4, unit: '×', plainTakeaway: 'Speeding up compresses the wave horizontally like fast-forwarding a song; slowing down stretches it wide.', formalOverlay: 'y(t) = x(a·t)' },
            { id: 'scale-amp', label: 'Volume Height', mode: 'wave', transformKind: 'scale-amp', paramLabel: 'Gain', min: -1.2, max: 1.4, step: 0.1, defaultValue: 0.7, unit: '×', plainTakeaway: 'Multiplying height flips the wave upside down when negative and grows or shrinks peaks vertically.', formalOverlay: 'y(t) = A·x(t)' },
          ],
        },
        prompt: 'Switch between Time Shift, Time Speed, and Volume Height and drag the slider.',
        ahaText: 'Shifts slide left or right, time scaling squeezes or stretches width, and amplitude gain only rescales height.',
      },
      {
        id: 'sns-m1-signal-types',
        shortLabel: '2. Signal Families',
        headline: 'Sorting Signals by Energy, Power, and Clocking',
        subtitle: 'Tap each everyday signal chip to see whether it carries finite total energy or runs steadily forever.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a signal family',
          items: [
            { id: 'energy', visualChip: 'Short pulse', tone: 'sky', plainMeaning: 'Starts, peaks, and fades away — so its total squared size adds up to one finite number.', formalSymbol: 'Energy signal (0 < E < ∞, P = 0)' },
            { id: 'power', visualChip: 'Steady hum', tone: 'amber', plainMeaning: 'Keeps oscillating forever without dying out, so average strength per second stays finite.', formalSymbol: 'Power signal (E = ∞, 0 < P < ∞)' },
            { id: 'ct', visualChip: 'Smooth analog', tone: 'emerald', plainMeaning: 'Defined at every single instant along an unbroken line of real time.', formalSymbol: 'Continuous-time x(t)' },
            { id: 'dt', visualChip: 'Numbered ticks', tone: 'rose', plainMeaning: 'Recorded only at evenly spaced clock ticks, leaving a list of numbers.', formalSymbol: 'Discrete-time x[n]' },
          ],
        },
        prompt: 'Compare Short pulse against Steady hum to see when average power replaces total energy.',
        ahaText: 'Decaying pulses are energy signals; endless waves are power signals; clocks turn smooth curves into indexed lists.',
      },
    ],
  },
  {
    moduleId: 'sns-m2',
    shortLabel: 'System Checks',
    headline: 'Testing What a Signal Box Is Allowed to Do',
    subtitle: 'Check whether doubling the input doubles the output, whether past or future values matter, and whether timing ever drifts.',
    stages: [
      {
        id: 'sns-m2-property-flow',
        shortLabel: '1. Four Big Tests',
        headline: 'One Quick Question for Each System Property',
        subtitle: 'Select a test card to see what makes a system break the rule.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Run a system check',
          cases: [
            { id: 'linear', inputLabel: 'Double input', ruleHeadline: 'Output doubles and sums split cleanly', outputValue: 'Linear', tone: 'emerald', plainWhy: 'Offsets (+5) or squares destroy linearity because zero in no longer gives zero out.', formalRule: 'T{a·x₁ + b·x₂} = a·T{x₁} + b·T{x₂}' },
            { id: 'time-inv', inputLabel: 'Delay input', ruleHeadline: 'Output merely shifts by the same delay', outputValue: 'Time-invariant', tone: 'sky', plainWhy: 'If the box multiplies by clock time t or compresses time, delaying input changes the shape.', formalRule: 'x(t−t₀) → y(t−t₀)' },
            { id: 'causal', inputLabel: 'Peek ahead', ruleHeadline: 'Output depends only on now and the past', outputValue: 'Causal', tone: 'amber', plainWhy: 'Needing tomorrow’s input means the box cannot run live in real time.', formalRule: 'y(t) ignores x(τ) for τ > t' },
            { id: 'bibo', inputLabel: 'Bounded input', ruleHeadline: 'Finite input never explodes the output', outputValue: 'BIBO stable', tone: 'rose', plainWhy: 'If a modest steady push makes the output climb toward infinity, the box is unstable.', formalRule: '|x(t)| ≤ M ⇒ |y(t)| ≤ K' },
          ],
        },
        prompt: 'Inspect Double input and Peek ahead to spot the two fastest disqualifiers.',
        ahaText: 'Linearity plus time-invariance gives LTI — the golden class where every response can be built from simple pieces.',
      },
      {
        id: 'sns-m2-symmetry-chips',
        shortLabel: '2. Even & Odd',
        headline: 'Splitting Any Wave Into Mirror and Flip Parts',
        subtitle: 'Tap each symmetry chip to picture what happens when you mirror a curve across time zero.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a symmetry view',
          items: [
            { id: 'even', visualChip: 'Mirror twin', tone: 'sky', plainMeaning: 'Left side looks identical to right side, like a bell curve or cosine wave.', formalSymbol: 'Even: xₑ(t) = ½[x(t) + x(−t)]' },
            { id: 'odd', visualChip: 'Upside-down twin', tone: 'amber', plainMeaning: 'Left side is flipped upside down compared to right side, forcing zero at the center.', formalSymbol: 'Odd: xₒ(t) = ½[x(t) − x(−t)]' },
            { id: 'combine', visualChip: 'Sum rebuilds all', tone: 'emerald', plainMeaning: 'Adding the mirror part and flipped part always restores the exact original wave.', formalSymbol: 'x(t) = xₑ(t) + xₒ(t)' },
          ],
        },
        prompt: 'Tap Mirror twin and Upside-down twin to picture how any signal splits cleanly.',
        ahaText: 'Every signal is simply half its sum with its mirror image plus half its difference.',
      },
    ],
  },
  {
    moduleId: 'sns-m3',
    shortLabel: 'Delay Blocks',
    headline: 'Building Discrete Systems From One-Step Delays',
    subtitle: 'See how feedback loops, gain multipliers, and delay blocks act like simple algebra steps on a sequence of ticks.',
    stages: [
      {
        id: 'sns-m3-block-parts',
        shortLabel: '1. Three Blocks',
        headline: 'Every Discrete Filter Uses Only Three Building Blocks',
        subtitle: 'Tap each block to connect its plain hardware action with the operator shorthand.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a diagram block',
          items: [
            { id: 'delay', visualChip: 'Wait 1 tick', tone: 'sky', plainMeaning: 'Holds the current sample in a tiny register and releases it on the very next clock tick.', formalSymbol: 'Delay operator R (or z⁻¹): y[n] = x[n−1]' },
            { id: 'gain', visualChip: 'Scale knob', tone: 'amber', plainMeaning: 'Multiplies every passing number by a fixed constant weight.', formalSymbol: 'Scalar gain k: y[n] = k·x[n]' },
            { id: 'adder', visualChip: 'Merge junction', tone: 'emerald', plainMeaning: 'Adds two incoming streams together sample by sample.', formalSymbol: 'Summer (+): y[n] = u[n] + v[n]' },
          ],
        },
        prompt: 'Tap all three blocks to see how wiring them creates memory and feedback.',
        ahaText: 'Delay blocks are the only source of memory — combining them with gains and adders creates every linear difference equation.',
      },
      {
        id: 'sns-m3-topology-flow',
        shortLabel: '2. Wiring Order',
        headline: 'How Chaining, Parallel Paths, and Feedback Combine',
        subtitle: 'Chaining scales outputs step by step, parallel paths sum at the merge junction, and feedback loops recursively divide — choose a wiring pattern to see why each rule follows directly from linearity.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Pick a wiring pattern',
          cases: [
            { id: 'series', inputLabel: 'Chain (A → B)', ruleHeadline: 'Signals pass through one box then the next', outputValue: 'Multiply', tone: 'sky', plainWhy: 'For linear time-invariant boxes, chaining two blocks multiplies their operators together.', formalRule: 'H = B · A' },
            { id: 'parallel', inputLabel: 'Side by side', ruleHeadline: 'Both paths read input and merge at an adder', outputValue: 'Add', tone: 'emerald', plainWhy: 'Parallel paths simply sum their separate outputs into one combined signal.', formalRule: 'H = A + B' },
            { id: 'feedback', inputLabel: 'Loop back', ruleHeadline: 'Output returns to subtract or add at the front', outputValue: 'Ratio', tone: 'amber', plainWhy: 'A feedback loop solves recursively, producing a fraction whose denominator tracks the loop gain.', formalRule: 'H = 1 / (1 − k·R)' },
          ],
        },
        prompt: 'Contrast Chain, Side by side, and Loop back to memorize the three reduction rules.',
        ahaText: 'Series multiplies, parallel adds, and negative feedback divides by one plus the loop gain.',
      },
    ],
  },
  {
    moduleId: 'sns-m4',
    shortLabel: 'Poles & Growth',
    headline: 'How One Feedback Multiplier Decides Fade or Explosion',
    subtitle: 'Watch how repeated multiplication either shrinks a ripple gently to zero, rings cleanly, or blows up.',
    stages: [
      {
        id: 'sns-m4-damping-wave',
        shortLabel: '1. Fade vs Grow',
        headline: 'Watch a Ripple Decay or Explode as Damping Changes',
        subtitle: 'Drag the damping slider from negative to positive to feel the exact boundary between growth and stability.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Adjust damping rate',
          presets: [
            { id: 'damp', label: 'Decay Control', mode: 'wave', transformKind: 'damping', paramLabel: 'Damping', min: -0.3, max: 1.5, step: 0.1, defaultValue: 0.6, plainTakeaway: 'Positive damping pulls peaks smoothly toward zero; zero rings forever; negative damping grows out of control.', formalOverlay: 'Mode rⁿ = |r|ⁿ cos(ωn) or e^(σt) sin(ωt)' },
            { id: 'freq', label: 'Ring Speed', mode: 'wave', transformKind: 'frequency', paramLabel: 'Cycles', min: 0.4, max: 2.6, step: 0.1, defaultValue: 1.2, unit: '×', plainTakeaway: 'Pole angle sets how rapidly the response swings back and forth while its distance from the origin sets decay.', formalOverlay: 'p = |p| · e^(jθ)' },
          ],
        },
        prompt: 'Slide Damping below 0 to see instability, then pull it above 0.5 for calm settling.',
        ahaText: 'A pole’s size decides whether the echo fades or explodes; its angle decides how fast it wobbles.',
      },
      {
        id: 'sns-m4-pole-zones',
        shortLabel: '2. Pole Stability',
        headline: 'Checking Where a Discrete Pole Lands',
        subtitle: 'Compare the three regions around radius 1 to predict natural behavior instantly.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Test a pole radius',
          cases: [
            { id: 'inside', inputLabel: 'Radius < 1', ruleHeadline: 'Every step shrinks the previous echo', outputValue: 'Stable decay', tone: 'emerald', plainWhy: 'Repeatedly multiplying by a fraction like 0.8 fades smoothly toward zero.', formalRule: '|p| < 1 ⇒ natural mode decays' },
            { id: 'on-circle', inputLabel: 'Radius = 1', ruleHeadline: 'Echo keeps identical height forever', outputValue: 'Persistent', tone: 'amber', plainWhy: 'Neither growing nor shrinking — a steady tone or constant step persists indefinitely.', formalRule: '|p| = 1 ⇒ marginal / undamped' },
            { id: 'outside', inputLabel: 'Radius > 1', ruleHeadline: 'Every step magnifies the previous echo', outputValue: 'Explodes', tone: 'rose', plainWhy: 'Multiplying by 1.2 repeatedly compounds upward without limit.', formalRule: '|p| > 1 ⇒ unstable growth' },
          ],
        },
        prompt: 'Tap all three radius zones to lock in the unit-circle stability rule.',
        ahaText: 'Inside the unit circle fades safely; on the rim holds steady; outside the rim runs away.',
      },
    ],
  },
  {
    moduleId: 'sns-m5',
    shortLabel: 'Z-Plane & ROC',
    headline: 'Why the Valid Ring Decides Past, Future, and Stability',
    subtitle: 'The exact same rational formula can describe a forward-time or backward-time sequence depending on which ring converges.',
    stages: [
      {
        id: 'sns-m5-roc-rules',
        shortLabel: '1. Ring Shapes',
        headline: 'Reading Direction and Stability From the Valid Ring',
        subtitle: 'Tap each case to see how the Region of Convergence unlocks the time-domain answer.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Inspect a valid ring (ROC)',
          cases: [
            { id: 'causal', inputLabel: 'Outside largest pole', ruleHeadline: 'Stretches all the way to infinity', outputValue: 'Right-sided (causal)', tone: 'sky', plainWhy: 'If infinity sits inside the ring, the sequence only lives at non-negative clock ticks.', formalRule: '|z| > max|p| ⇒ right-sided' },
            { id: 'anti-causal', inputLabel: 'Inside smallest pole', ruleHeadline: 'Covers the center near zero', outputValue: 'Left-sided', tone: 'amber', plainWhy: 'If zero sits inside the ring, the sequence lives on negative time ticks heading backward.', formalRule: '|z| < min|p| ⇒ left-sided' },
            { id: 'two-sided', inputLabel: 'Ring between poles', ruleHeadline: 'Trapped strictly inside a donut band', outputValue: 'Two-sided', tone: 'rose', plainWhy: 'Part of the signal runs forward from one pole while another runs backward from an outer pole.', formalRule: '|p₁| < |z| < |p₂| ⇒ two-sided' },
            { id: 'stable', inputLabel: 'Contains radius 1', ruleHeadline: 'The unit circle passes inside the ring', outputValue: 'BIBO stable', tone: 'emerald', plainWhy: 'Stability requires the unit circle itself to lie completely inside the valid converging region.', formalRule: '|z| = 1 ∈ ROC ⇒ stable' },
          ],
        },
        prompt: 'Check Outside largest pole and Contains radius 1 to combine causality with stability.',
        ahaText: 'For a causal system to also be stable, every single pole must sit strictly inside the unit circle.',
      },
      {
        id: 'sns-m5-z-symbols',
        shortLabel: '2. Map Shorthand',
        headline: 'Connecting Poles, Zeros, and Delay Steps',
        subtitle: 'Tap each chip to link the visual map term with its Z-transform meaning.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a Z-plane term',
          items: [
            { id: 'zero', visualChip: 'Null point (o)', tone: 'sky', plainMeaning: 'A frequency location where the system output cancels completely to zero.', formalSymbol: 'Zero: numerator root of H(z)' },
            { id: 'pole', visualChip: 'Peak spike (x)', tone: 'rose', plainMeaning: 'A location where response spikes infinitely — the valid ring can never cross a pole.', formalSymbol: 'Pole: denominator root of H(z)' },
            { id: 'roc', visualChip: 'Safe shaded band', tone: 'emerald', plainMeaning: 'The set of complex radii where the infinite sum stays finite instead of blowing up.', formalSymbol: 'ROC: Region of Convergence' },
          ],
        },
        prompt: 'Tap Peak spike (x) and Safe shaded band to remember why poles wall off the ROC.',
        ahaText: 'Poles act like fences that divide the Z-plane into rings; pick the right ring and the inverse transform is unique.',
      },
    ],
  },
  {
    moduleId: 'sns-m6',
    shortLabel: 'Sampling & Bits',
    headline: 'Turning a Smooth Wave Into Safe Numbers',
    subtitle: 'See how taking snapshots too slowly disguises fast waves as slow impostors, then pack each snapshot into binary levels.',
    stages: [
      {
        id: 'sns-m6-sample-wave',
        shortLabel: '1. Snapshot Rate',
        headline: 'Watch Dots Capture — or Miss — a Moving Wave',
        subtitle: 'Drag the sample count slider low to see sparse dots disguise a fast wave as a slow impostor, then raise it past taking at least two snapshots per wave cycle.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Change how many snapshots we take',
          presets: [
            { id: 'sample', label: 'Sample Dots', mode: 'wave', transformKind: 'sample', paramLabel: 'Samples', min: 4, max: 24, step: 1, defaultValue: 9, plainTakeaway: 'Too few snapshots connect into a fake slower wave (aliasing). Take more than two snapshots per wave cycle to capture it faithfully.', formalOverlay: 'Nyquist rule: fₛ > 2 · fₘₐₓ' },
            { id: 'alias', label: 'Fast Wave View', mode: 'wave', transformKind: 'frequency', paramLabel: 'Tone Speed', min: 0.5, max: 2.5, step: 0.1, defaultValue: 1.8, unit: '×', plainTakeaway: 'Higher tones require faster clocks; anything past half the clock rate folds back into lower frequencies.', formalOverlay: 'Folding frequency = fₛ / 2' },
          ],
        },
        prompt: 'Drag Samples down to 5, then slide it up past 16 to watch the true curve lock in.',
        ahaText: 'Always sample strictly faster than twice the highest frequency inside the signal so waves never alias.',
      },
      {
        id: 'sns-m6-pcm-bits',
        shortLabel: '2. Quantizer Bits',
        headline: 'Splitting Each Sample Voltage Into Bit Chambers',
        subtitle: 'Tap each stage of an ADC conversion to see how resolution trades off against bit budget.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap an ADC stage',
          items: [
            { id: 'sample-hold', visualChip: 'Freeze voltage', tone: 'sky', plainMeaning: 'Captures the instant voltage on a tiny clock tick so it stops moving during measurement.', formalSymbol: 'Sampling rate fₛ (Hz)' },
            { id: 'quant', visualChip: 'Snap to ladder', tone: 'amber', plainMeaning: 'Rounds the frozen voltage to the nearest rung on a fixed ladder of discrete steps.', formalSymbol: 'Step Δ = Full Range / L (L = 2^b levels)' },
            { id: 'snr', visualChip: 'Each bit helps', tone: 'emerald', plainMeaning: 'Adding one extra resolution bit doubles the number of ladder rungs and cuts rounding error in half.', formalSymbol: 'SQNR ≈ 6.02·b + 1.76 dB' },
          ],
        },
        prompt: 'Tap Snap to ladder and Each bit helps to connect bit count with rounding step size.',
        ahaText: 'Sampling picks the moments in time; bit depth picks how fine the vertical ladder is.',
      },
    ],
  },
];
