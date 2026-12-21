import type { ModuleConceptSequence } from '../../../components/math/conceptEngine/types';

export const SNS_M7_TO_M11_CONCEPT_SEQUENCES: readonly ModuleConceptSequence[] = [
  {
    moduleId: 'sns-m7',
    shortLabel: 's-Plane & ODEs',
    headline: 'Turning Differential Equations Into Plain Algebra',
    subtitle: 'See how continuous-time poles decide decay or runaway growth before using Laplace tables to solve systems.',
    stages: [
      {
        id: 'sns-m7-damp-mode',
        shortLabel: '1. Real-Part Decay',
        headline: 'Left-Half Poles Fade; Right-Half Poles Grow',
        subtitle: 'Slide damping from positive to negative to feel why continuous stability demands negative real parts.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Slide the continuous decay rate',
          presets: [
            { id: 'ct-damp', label: 'Decay Envelope', mode: 'wave', transformKind: 'damping', paramLabel: 'Decay −σ', min: -0.3, max: 1.5, step: 0.1, defaultValue: 0.7, plainTakeaway: 'When real part σ sits left of zero, the wave shrinks smoothly to rest; cross to the right side and it grows without bound.', formalOverlay: 'Re(s) < 0 ⇒ decaying e^(σt)' },
            { id: 'ct-freq', label: 'Imaginary Swing', mode: 'wave', transformKind: 'frequency', paramLabel: 'Oscillation', min: 0.4, max: 2.5, step: 0.1, defaultValue: 1.1, unit: '×', plainTakeaway: 'Height along the vertical axis sets how fast the system rings without changing whether it fades.', formalOverlay: 's = σ + jω' },
          ],
        },
        prompt: 'Drag Decay below 0 to see right-half instability, then bring it back above 0.5.',
        ahaText: 'In continuous time, the vertical imaginary axis replaces the unit circle: left side is stable, right side explodes.',
      },
      {
        id: 'sns-m7-laplace-rules',
        shortLabel: '2. ODE Shortcuts',
        headline: 'Why Engineers Solve Circuits With Laplace Rules',
        subtitle: 'Because time-domain derivatives and integrals force coupled calculus equations, Laplace swaps them for ordinary multipliers so you can solve circuits with plain algebra.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Inspect a Laplace rule',
          cases: [
            { id: 'deriv', inputLabel: 'Time slope', ruleHeadline: 'Derivative turns into multiplying by s', outputValue: 's·X(s) − x(0⁻)', tone: 'sky', plainWhy: 'Calculus slopes collapse into simple algebraic multiplication while automatically packing initial conditions.', formalRule: 'L{x′(t)} = sX(s) − x(0⁻)' },
            { id: 'intg', inputLabel: 'Accumulation', ruleHeadline: 'Integration turns into dividing by s', outputValue: 'X(s) / s', tone: 'emerald', plainWhy: 'Accumulating area over time simply scales the transform by one over s.', formalRule: 'L{∫ x} = X(s) / s' },
            { id: 'iv-fv', inputLabel: 'Start & settle', ruleHeadline: 'Check limits without inverting first', outputValue: 'IVT / FVT', tone: 'amber', plainWhy: 'Multiply by s and test large s for the start value, or small s for the settled end value when stable.', formalRule: 'FVT valid only if all poles of sX(s) have Re(s) < 0' },
          ],
        },
        prompt: 'Check Start & settle to remember the stability guard required before using the Final Value Theorem.',
        ahaText: 'Laplace transforms swap calculus for fraction algebra — just always verify poles stay left of zero before using FVT.',
      },
    ],
  },
  {
    moduleId: 'sns-m8',
    shortLabel: 'Flip & Slide',
    headline: 'How Systems Combine Every Past Input Into Now',
    subtitle: 'Picture convolution as flipping one shape, sliding it across another, and adding up how much they overlap at each instant.',
    stages: [
      {
        id: 'sns-m8-slide-wave',
        shortLabel: '1. Slide & Overlap',
        headline: 'Sliding One Pulse Past Another Measures Response',
        subtitle: 'Drag the shift slider to watch the cyan curve slide across the dashed curve — every stop computes one output point.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Slide the moving pulse',
          presets: [
            { id: 'slide', label: 'Slide Position', mode: 'wave', transformKind: 'shift', paramLabel: 'Shift t', min: -2.2, max: 2.2, step: 0.2, defaultValue: 0.0, unit: ' s', plainTakeaway: 'When the two shapes align, their overlap peaks; as they move apart, the output smoothly tapers back to zero.', formalOverlay: 'y(t) = (x * h)(t) = overlap area at shift t' },
            { id: 'width', label: 'Memory Width', mode: 'wave', transformKind: 'scale-time', paramLabel: 'Compactness', min: 0.5, max: 2.0, step: 0.1, defaultValue: 1.0, unit: '×', plainTakeaway: 'Narrower impulse responses react sharply; wider ones blur and smooth neighboring inputs together.', formalOverlay: 'Length(x * h) = Lₓ + Lₕ − 1 (DT)' },
          ],
        },
        prompt: 'Sweep Shift t from −2 to +2 and notice where the two waves overlap strongest.',
        ahaText: 'Convolution is simply flip, slide, multiply, and sum — one overlap score for every shift position.',
      },
      {
        id: 'sns-m8-conv-steps',
        shortLabel: '2. Four-Step Recipe',
        headline: 'Never Miss a Boundary When Computing Overlap',
        subtitle: 'Tap each step to review the exact order that keeps integration limits bug-free.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a convolution step',
          items: [
            { id: 'flip', visualChip: '1. Mirror h', tone: 'sky', plainMeaning: 'Reverse the impulse response left-to-right so past weights line up with past inputs.', formalSymbol: 'h(τ) → h(−τ)' },
            { id: 'shift', visualChip: '2. Slide by t', tone: 'amber', plainMeaning: 'Move the mirrored shape to sit right up against the current observation time t.', formalSymbol: 'h(t − τ)' },
            { id: 'mul-sum', visualChip: '3. Multiply & add', tone: 'emerald', plainMeaning: 'Multiply wherever both curves exist at once, then sum (or integrate) that shared area.', formalSymbol: 'DT: Σ x[k]h[n−k] · CT: ∫ x(τ)h(t−τ) dτ' },
          ],
        },
        prompt: 'Trace steps 1, 2, and 3 to lock in why only the shared region contributes.',
        ahaText: 'In discrete time, output length is always first length plus second length minus one.',
      },
    ],
  },
  {
    moduleId: 'sns-m9',
    shortLabel: 'Wave Recipes',
    headline: 'Building Sharp Shapes From Simple Smooth Sines',
    subtitle: 'Any repeating pattern can be mixed out of calm sinusoidal harmonics — and filters simply turn down the fast ones.',
    stages: [
      {
        id: 'sns-m9-harmonic-speed',
        shortLabel: '1. Fast Harmonics',
        headline: 'Comparing Slow Base Waves With Fast Detail Waves',
        subtitle: 'Drag the frequency multiplier up to watch gentle hills sharpen into tight ripples that build corners and edges.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Explore harmonic speed',
          presets: [
            { id: 'harm', label: 'Harmonic k', mode: 'wave', transformKind: 'frequency', paramLabel: 'Harmonic', min: 1, max: 3.5, step: 0.5, defaultValue: 2, unit: '×', plainTakeaway: 'Low harmonics carry the broad shape; high harmonics paint sharp corners — and removing them rounds corners cleanly.', formalOverlay: 'x(t) = a₀ + Σ [aₖ cos(kω₀t) + bₖ sin(kω₀t)]' },
            { id: 'gain', label: 'Filter Trim', mode: 'wave', transformKind: 'scale-amp', paramLabel: 'Keep', min: 0.1, max: 1.2, step: 0.1, defaultValue: 0.5, unit: '×', plainTakeaway: 'An RC low-pass filter leaves slow waves near full height while trimming fast harmonics down toward zero.', formalOverlay: '|H(jω)| = 1 / √(1 + (ωRC)²)' },
          ],
        },
        prompt: 'Slide Harmonic k up to 3.5×, then switch to Filter Trim to see attenuation.',
        ahaText: 'Repeating waves are recipes of pure sines; filters adjust the recipe’s volume knob at each frequency.',
      },
      {
        id: 'sns-m9-gibbs-sym',
        shortLabel: '2. Shortcuts & Gibbs',
        headline: 'Four Key Facts About Fourier Series',
        subtitle: 'Tap each card to catch the classic overshoot and symmetry shortcuts.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Pick a Fourier series insight',
          cases: [
            { id: 'even-c', inputLabel: 'Even wave', ruleHeadline: 'Mirror symmetry cancels all sine terms', outputValue: 'Cosines only', tone: 'sky', plainWhy: 'Because sine waves are odd, they cannot match a left-right symmetric curve.', formalRule: 'bₖ = 0 for even x(t)' },
            { id: 'odd-c', inputLabel: 'Odd wave', ruleHeadline: 'Flip symmetry cancels all cosine terms', outputValue: 'Sines only', tone: 'amber', plainWhy: 'Odd signals also have zero average height, eliminating the DC offset too.', formalRule: 'a₀ = aₖ = 0 for odd x(t)' },
            { id: 'gibbs', inputLabel: 'Sharp jump', ruleHeadline: 'Adding more waves narrows, never erases, overshoot', outputValue: '≈9% ring', tone: 'rose', plainWhy: 'Right beside a vertical jump, finite partial sums overshoot by about 9% of the step height.', formalRule: 'Gibbs phenomenon at discontinuities' },
          ],
        },
        prompt: 'Inspect Sharp jump to remember why ringing near a square edge never drops to 0%.',
        ahaText: 'Symmetry eliminates half your work instantly, while sharp jumps leave a classic 9% overshoot ring.',
      },
    ],
  },
  {
    moduleId: 'sns-m10',
    shortLabel: 'Time ↔ Freq',
    headline: 'How Stretching Time Squeezes Frequency Together',
    subtitle: 'Narrow pulses require huge frequency bandwidth; long gentle tones live cleanly at one thin spike on the dial.',
    stages: [
      {
        id: 'sns-m10-duality',
        shortLabel: '1. Time-Freq Trade',
        headline: 'Squeeze a Wave in Time, Spread It in Frequency',
        subtitle: 'Drag the time compactness slider to see how fast pulses pack rapid oscillations into a narrow window.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Squeeze or stretch the pulse',
          presets: [
            { id: 'squeeze', label: 'Pulse Width', mode: 'wave', transformKind: 'scale-time', paramLabel: 'Speed', min: 0.4, max: 2.2, step: 0.1, defaultValue: 1.5, unit: '×', plainTakeaway: 'Compressing a pulse in time forces it to contain higher frequencies, widening its frequency spectrum.', formalOverlay: 'x(a·t) ↔ (1/|a|) X(ω/a)' },
            { id: 'shift-p', label: 'Time Delay', mode: 'wave', transformKind: 'shift', paramLabel: 'Delay', min: -2, max: 2, step: 0.2, defaultValue: 1.0, unit: ' s', plainTakeaway: 'Delaying a wave in time leaves every frequency height untouched — it only twists each wave’s phase angle.', formalOverlay: 'x(t−t₀) ↔ e^(−jωt₀) X(ω)' },
          ],
        },
        prompt: 'Try both Pulse Width and Time Delay to see which one changes magnitude versus phase.',
        ahaText: 'Short pulses spread wide in frequency; pure delays preserve magnitude and only rotate phase.',
      },
      {
        id: 'sns-m10-ctft-pairs',
        shortLabel: '2. Essential Pairs',
        headline: 'Four Everyday Transforms Worth Knowing on Sight',
        subtitle: 'Tap each chip to connect the time picture with its matching frequency picture.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a transform pair',
          items: [
            { id: 'imp', visualChip: 'Instant spike', tone: 'sky', plainMeaning: 'An infinitely brief snap excites every single frequency equally.', formalSymbol: 'δ(t) ↔ 1 (flat spectrum)' },
            { id: 'dc', visualChip: 'Flat constant', tone: 'amber', plainMeaning: 'A never-changing flat line puts 100% of its strength at zero frequency.', formalSymbol: '1 ↔ 2πδ(ω)' },
            { id: 'rect', visualChip: 'Box pulse', tone: 'emerald', plainMeaning: 'A clean square box turns into a rippling central lobe with decaying side ripples.', formalSymbol: 'rect(t/T) ↔ T·sinc(ωT/2π)' },
            { id: 'conv-mul', visualChip: 'Time conv', tone: 'rose', plainMeaning: 'Hard overlap integrals in time become plain pointwise multiplication in frequency.', formalSymbol: 'x * h ↔ X(ω)·H(ω)' },
          ],
        },
        prompt: 'Compare Instant spike against Flat constant to see perfect duality.',
        ahaText: 'Convolution in time equals multiplication in frequency — the single biggest shortcut in signal analysis.',
      },
    ],
  },
  {
    moduleId: 'sns-m11',
    shortLabel: 'Fast Spectrum',
    headline: 'How Computers Compute Frequencies at Blazing Speed',
    subtitle: 'See why discrete spectra repeat periodically, how bins slice up the circle, and why FFT slashes work from quadratic to near-linear.',
    stages: [
      {
        id: 'sns-m11-dft-bins',
        shortLabel: '1. Discrete Bins',
        headline: 'Sampling a Wave Into Finite Frequency Bins',
        subtitle: 'Drag the sample count slider to see how more samples carve finer resolution across the same repeating frequency band.',
        visual: {
          kind: 'transform-plot',
          promptLabel: 'Adjust capture length',
          presets: [
            { id: 'bins', label: 'Window Samples', mode: 'wave', transformKind: 'sample', paramLabel: 'Points N', min: 4, max: 24, step: 2, defaultValue: 12, plainTakeaway: 'Doubling the captured points cuts the gap between adjacent frequency bins in half, revealing closely spaced tones.', formalOverlay: 'Bin spacing Δf = fₛ / N' },
            { id: 'tone', label: 'Bin Speed', mode: 'wave', transformKind: 'frequency', paramLabel: 'Bin k', min: 0.5, max: 2.5, step: 0.25, defaultValue: 1.5, unit: '×', plainTakeaway: 'Each DFT bin tests whether the captured window matches one whole integer number of cycles.', formalOverlay: 'ωₖ = 2πk / N' },
          ],
        },
        prompt: 'Increase Points N from 6 to 22 to feel how window length sharpens frequency spacing.',
        ahaText: 'The DFT checks exact evenly spaced points around the unit circle; longer windows create finer bins.',
      },
      {
        id: 'sns-m11-fft-speed',
        shortLabel: '2. Why FFT Wins',
        headline: 'Splitting Even and Odd Samples Saves Millions of Steps',
        subtitle: 'Tap each card to contrast direct DFT work against the divide-and-conquer FFT shortcut.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Compare discrete transforms',
          cases: [
            { id: 'dtft', inputLabel: 'DTFT', ruleHeadline: 'Smooth continuous spectrum that repeats every cycle', outputValue: '2π-periodic', tone: 'sky', plainWhy: 'Time ticks force frequency to repeat infinitely like copies on a carousel.', formalRule: 'DTFT: X(e^(jω)) continuous in ω' },
            { id: 'dft', inputLabel: 'Direct DFT', ruleHeadline: 'Multiplies every sample by every frequency bin', outputValue: 'Slow N² work', tone: 'rose', plainWhy: 'For 1024 points that takes over a million complex multiplies.', formalRule: 'Direct DFT cost = O(N²)' },
            { id: 'fft', inputLabel: 'Radix-2 FFT', ruleHeadline: 'Reuses symmetry by halving even and odd indexes', outputValue: 'Fast N·log₂N', tone: 'emerald', plainWhy: 'At 1024 points, halving ten times shrinks work from 1,000,000 down to ~10,000 steps.', formalRule: 'FFT cost = O(N log₂ N)' },
          ],
        },
        prompt: 'Contrast Direct DFT with Radix-2 FFT to appreciate why real-time audio uses FFT everywhere.',
        ahaText: 'The FFT produces the exact same numbers as the DFT — it just refuses to compute the same symmetric wave twice.',
      },
    ],
  },
];
