/**
 * Interactive Guided Stage Lessons & 60-Second "Spot the Transform" Blitz
 * for Signals & Systems (EE-SNS) 1-Day Cram.
 */

import type {
  DistributionBlitzItem,
  GuidedStageLessonSpec,
} from '../probability/cramLessonsData.ts';

export const SIGNALS_GUIDED_STAGE_LESSONS: Readonly<Record<string, GuidedStageLessonSpec>> = {
  'sns-cram-s1': {
    stageId: 'sns-cram-s1',
    stageNumber: 1,
    title: 'Signal Ops, BIBO Stability & Delay Operator R',
    visualizerKind: 'sns-signal-ops',
    intuitionPrimer: {
      coreIdea:
        'Think of a signal as a recording playing on a timeline. Writing x(2t − 4) does two things to that recording: shifting it later in time, and playing it at 2× fast-forward speed. Order matters! Always slide the clip right or left FIRST, then speed up or slow down around t = 0 SECOND — otherwise your clip ends up in the wrong spot on the timeline.',
      quickLegend: [
        { symbol: 't − b', meaning: 'delays the signal (slides it RIGHT by b seconds)' },
        { symbol: 'a · t', meaning: 'speeds up playback by a× (squeezes the shape narrower by a)' },
        { symbol: 'BIBO stable', meaning: 'calm input always produces a calm output (never blows up to ∞)' },
      ],
      sandboxGuide:
        'Follow the triangle pulse down the 3 stacked tracks below: Track 1 is the original clip, Track 2 slides it right by +4, and Track 3 squeezes it 2× narrower so the peak lands at t = 2.50.',
    },
    predictPrompt:
      'To plot x(2t − 4) from x(t), which operation order gives the right waveform?',
    predictChoices: [
      { id: 'a', label: 'Compress horizontally by 2 first, then shift right by 4' },
      { id: 'b', label: 'Shift right by 4 first, then compress horizontally by 2 (net shift = 2)' },
      { id: 'c', label: 'Shift left by 4 first, then stretch horizontally by 2' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'Factor x(2(t − 2)): shifting right by 4 then compressing by 2 moves the origin to t = 2 (and the triangle peak from 1 → 5 → 2.5). Compressing first would put the origin at t = 4 and peak at t = 4.5 (wrong!).',
    formulaId: 'sns-m2-f1',
    formulaFallback: 'y[n] = ∑ h[k] x[n − k],  BIBO ⇔ ∑ |h[k]| < ∞',
    decoderTokens: [
      { symbol: 'x(at − b)', label: 'Shift & Scale', meaning: 'Time-scaled & shifted signal', examTrap: 'Always shift by b BEFORE scaling by a (center moves to b/a).' },
      { symbol: '∑ |h[k]| < ∞', label: 'BIBO Bound', meaning: 'Absolute summability of impulse response', examTrap: 'Forgetting absolute value bars — alternating signs can still blow up for a bounded alternating input!' },
      { symbol: 'R', label: 'Delay Operator', meaning: 'Right-shift (1-sample delay) operator: R{x[n]} = x[n−1]', examTrap: 'Confusing R with z: remember R = z⁻¹, so a root R = r gives pole p = 1/r.' },
    ],
    fadedExample: {
      title: '3-Point Moving Average BIBO Gain',
      scenario: 'A 3-point causal moving average has h[n] = (1/3)(δ[n] + δ[n−1] + δ[n−2]) (where δ[n] is a single height-1 spike at n = 0, so δ[n−k] puts a spike at n = k). Find its exact BIBO gain bound ∑|h[k]|.',
      givenSteps: [
        'Step 1: List nonzero impulse response samples: h[0] = 1/3, h[1] = 1/3, h[2] = 1/3.',
        'Step 2: Sum their absolute values: |1/3| + |1/3| + |1/3|.',
      ],
      fadedPrompt: 'Compute ∑|h[k]|',
      placeholder: 'e.g. 1',
      expected: 1,
      tolerance: 0.01,
      canonicalAnswer: '1',
      explanation: 'The 3 equal weights of 1/3 sum to 1, so |y[n]| ≤ 1·M_x for any input bounded by M_x.',
    },
  },
  'sns-cram-s2': {
    stageId: 'sns-cram-s2',
    stageNumber: 2,
    title: 'Feedback Poles, Modes & Z-Transform ROC',
    visualizerKind: 'sns-pole-zero',
    visualizerTabs: [
      { kind: 'sns-pole-zero', label: 'Z-Plane Poles & Bode' },
      { kind: 'sns-laplace-conv', label: 'LTI Convolution' },
    ],
    intuitionPrimer: {
      coreIdea:
        'Think of an echo chamber or microphone feedback loop: every beat, the system multiplies the previous echo by a number p (called a "pole"). If |p| is less than 1 (say 0.8), each echo gets quieter until it fades away — safe and stable! If |p| is greater than 1 (even −1.2), each echo gets louder and explodes into deafening screeching!',
      quickLegend: [
        { symbol: 'Pole ×', meaning: 'system’s built-in echo multiplier p (decays if |p| < 1, blows up if |p| > 1)' },
        { symbol: 'Unit circle |z|=1', meaning: 'the BIBO stability safety fence — all poles inside means echoes fade away' },
        { symbol: 'ROC', meaning: 'Region of Convergence — valid zone of z values where the transform formula converges' },
      ],
      sandboxGuide:
        'Drag the pole × inside vs. outside the dashed safety circle below and watch the system’s response switch from dying out to exploding.',
    },
    predictPrompt:
      'A causal discrete-time LTI system has poles at z = 0.5 and z = −1.2. Is it BIBO stable?',
    predictChoices: [
      { id: 'a', label: 'Yes — the average pole magnitude is below 1' },
      { id: 'b', label: 'No — the pole at z = −1.2 lies outside the unit circle (|p| > 1)' },
      { id: 'c', label: 'Yes — negative real poles always decay' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'For a causal DT system, EVERY pole must satisfy |p_k| < 1 so the unit circle |z| = 1 lies inside the ROC |z| > max|p_k|. Here (−1.2)^n explodes in magnitude!',
    formulaId: 'sns-m5-f1',
    formulaFallback: 'X(z) = 1 / (1 − a z^{-1}),  ROC: |z| > |a| (causal)',
    decoderTokens: [
      { symbol: '|p_k| < 1', label: 'Unit Circle Stability', meaning: 'All poles strictly inside the unit circle', examTrap: 'In z-plane stability is |p| < 1 (unit circle), NOT Re(p) < 0 (that is Laplace s-plane!).' },
      { symbol: 'r₁ < |z| < r₂', label: 'Annular ROC', meaning: 'Ring-shaped Region of Convergence for two-sided signals', examTrap: 'Inner pole r₁ is right-sided (causal), outer pole r₂ is left-sided (anti-causal).' },
      { symbol: '|z| = 1 ∈ ROC', label: 'DTFT Existence', meaning: 'Unit circle inside ROC ⇔ BIBO stable & DTFT exists', examTrap: 'A non-causal two-sided system CAN be stable if the unit circle sits inside its annular ROC!' },
    ],
    fadedExample: {
      title: 'First-Order Feedback DC Gain',
      scenario: 'A causal feedback loop satisfies y[n] − 0.8 y[n−1] = x[n]. Find its DC steady-state gain H(z=1).',
      givenSteps: [
        'Step 1: Take the Z-transform: H(z) = 1 / (1 − 0.8 z⁻¹).',
        'Step 2: Since |0.8| < 1, the system is stable and DC gain is H(1) = 1 / (1 − 0.8).',
      ],
      fadedPrompt: 'Compute H(1)',
      placeholder: 'e.g. 5',
      expected: 5,
      tolerance: 0.05,
      canonicalAnswer: '5',
      explanation: '1 / (1 − 0.8) = 1 / 0.2 = 5.',
    },
  },
  'sns-cram-s3': {
    stageId: 'sns-cram-s3',
    stageNumber: 3,
    title: 'Nyquist Sampling, Laplace s-Plane & Convolution',
    visualizerKind: 'sns-adc-sampling',
    visualizerTabs: [
      { kind: 'sns-adc-sampling', label: 'Nyquist & ADC' },
      { kind: 'sns-laplace-splane', label: 'Laplace s-Plane' },
      { kind: 'sns-laplace-conv', label: 'Convolution' },
    ],
    intuitionPrimer: {
      coreIdea:
        'Turning smooth real-world sound into digital snapshots is like filming a spinning wagon wheel: if your camera takes snapshots too slowly, the wheel appears to spin backward! The minimum threshold 2·f_max is called the Nyquist rate — sampling below it causes high pitches to disguise themselves as fake low pitches (aliasing).',
      quickLegend: [
        { symbol: 'f_s (sample rate)', meaning: 'how many digital snapshots you capture per second' },
        { symbol: 'Aliasing', meaning: 'high frequency masquerading as a fake slow wave when sampled too slowly' },
        { symbol: 's-Plane (Re < 0)', meaning: 'continuous-time safety zone — poles on the LEFT half decay safely' },
      ],
      sandboxGuide:
        'Slow down the sampling rate f_s below until it drops under 2× the signal frequency and watch the digital dots connect into a fake slow wave!',
    },
    predictPrompt:
      'A continuous-time signal has highest frequency f_max = 4 kHz. What is the minimum Nyquist sampling rate f_s to avoid aliasing?',
    predictChoices: [
      { id: 'a', label: 'Strictly greater than 4 kHz' },
      { id: 'b', label: 'Strictly greater than 8 kHz (f_s > 2 f_max)' },
      { id: 'c', label: 'Exactly 2 kHz' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'Nyquist-Shannon requires f_s > 2 f_max = 8 kHz so shifted spectral replicas do not overlap.',
    formulaId: 'sns-m7-f1',
    formulaFallback: 'f_s > 2 f_{max},  Re(s_k) < 0 (CT stability),  y = x * h',
    decoderTokens: [
      { symbol: 'f_s > 2 f_max', label: 'Nyquist Rate', meaning: 'Strict Nyquist sampling inequality', examTrap: 'Sampling at exactly 2 f_max can sample a sine wave only at its zero crossings!' },
      { symbol: 'Re(s) < 0', label: 'LHP Stability', meaning: 'Open Left Half-Plane (CT stability)', examTrap: 'Do not confuse s-plane LHP (Re(s) < 0) with z-plane unit circle (|z| < 1).' },
      { symbol: 'lim s X(s)', label: 'Final Value Theorem', meaning: 'Steady-state limit as t → ∞ evaluated at s → 0', examTrap: 'Invalid if sX(s) has any pole on the jω-axis or in the RHP!' },
    ],
    fadedExample: {
      title: 'Laplace Final Value Theorem Check',
      scenario: 'A causal 1st-order system has X(s) = 6 / (s(s + 3)). All poles of sX(s) are at s = −3 (LHP). Find lim_{t→∞} x(t).',
      givenSteps: [
        'Step 1: Multiply by s: s X(s) = 6 / (s + 3).',
        'Step 2: Check poles of s X(s): only s = −3 < 0 (valid!). Evaluate at s = 0.',
      ],
      fadedPrompt: 'Compute lim_{s→0} s X(s)',
      placeholder: 'e.g. 2',
      expected: 2,
      tolerance: 0.02,
      canonicalAnswer: '2',
      explanation: 'Evaluating 6 / (0 + 3) = 2.',
    },
  },
  'sns-cram-s4': {
    stageId: 'sns-cram-s4',
    stageNumber: 4,
    title: 'Fourier Series, CTFT & DTFT / DFT / FFT',
    visualizerKind: 'sns-dft-fft',
    visualizerTabs: [
      { kind: 'sns-dft-fft', label: 'DFT / FFT & Zero-Pad' },
      { kind: 'sns-ctft-sinc', label: 'CTFT Sinc' },
      { kind: 'sns-fourier-filter', label: 'RC Bode Filter' },
    ],
    intuitionPrimer: {
      coreIdea:
        'Every signal is secretly a recipe of pure musical notes (frequencies) — the Fourier Transform reveals that recipe. In digital computers, the fast FFT treats your clip like a looping circle, so if you filter a signal without adding enough silent padding zeros at the end, the echo tail wraps around and crashes into the beginning!',
      quickLegend: [
        { symbol: 'Spectrum', meaning: 'bar chart showing how much of each pitch/frequency is inside a signal' },
        { symbol: 'Zero-padding', meaning: 'adding extra zeros (to length L + M − 1) so echoes never wrap around' },
        { symbol: '−3 dB cutoff', meaning: 'pitch where a filter cuts signal power in half (amplitude × 0.707)' },
      ],
      sandboxGuide:
        'Inspect the FFT zero-padding lab below, then click "CTFT Sinc" to see how squeezing a pulse shorter in time stretches its frequency recipe wider.',
    },
    predictPrompt:
      'You want to compute the linear convolution of a length-10 signal with a length-7 filter using an FFT. What is the minimum DFT length N?',
    predictChoices: [
      { id: 'a', label: 'N = 10 (length of the longer sequence)' },
      { id: 'b', label: 'N = 16 (L + M − 1 = 10 + 7 − 1)' },
      { id: 'c', label: 'N = 17 (L + M)' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'Linear convolution of length L and M produces length L + M − 1 = 16. Any N < 16 causes time-domain wrap-around aliasing from circular convolution!',
    formulaId: 'sns-m11-f5',
    formulaFallback: 'N_{FFT} ≥ L + M − 1,  |H(jω_c)| = 1/√2 (−3 dB)',
    decoderTokens: [
      { symbol: 'L + M − 1', label: 'Zero-Padding Bound', meaning: 'Exact support length of linear convolution', examTrap: 'Using N = max(L, M) causes circular wrap-around corruption.' },
      { symbol: '1 / √2', label: '-3 dB Cutoff', meaning: 'Half-power magnitude gain at cutoff ω_c', examTrap: '−3 dB is 0.707 in amplitude (0.5 in power), NOT 0.5 in amplitude!' },
      { symbol: '2N / log₂ N', label: 'FFT Speedup', meaning: 'Real-mult speedup: 4N² / (2N log₂ N) = 2N / log₂ N', examTrap: 'At N = 1024, log₂(1024) = 10 ⇒ 2(1024)/10 = 204.8× faster than direct DFT!' },
    ],
    fadedExample: {
      title: 'DTFT DC Gain of Geometric Sequence',
      scenario: 'For a causal geometric sequence x[n] = (0.5)^n u[n], compute its DTFT DC gain X(e^{j0}) = ∑ (0.5)^n.',
      givenSteps: [
        'Step 1: At Ω = 0, e^{-j0·n} = 1, so X(e^{j0}) = ∑_{n=0}^∞ (0.5)^n.',
        'Step 2: Apply geometric series sum 1 / (1 − r) with r = 0.5.',
      ],
      fadedPrompt: 'Compute X(e^{j0})',
      placeholder: 'e.g. 2',
      expected: 2,
      tolerance: 0.02,
      canonicalAnswer: '2',
      explanation: '1 / (1 − 0.5) = 2.',
    },
  },
  'sns-cram-s5': {
    stageId: 'sns-cram-s5',
    stageNumber: 5,
    title: 'Exam Synthesis: Domain & Transform Recognition',
    visualizerKind: 'sns-pole-zero',
    visualizerTabs: [
      { kind: 'sns-pole-zero', label: 'Z-Plane Annular ROC' },
      { kind: 'sns-fourier-filter', label: 'Bode Rolloff' },
    ],
    intuitionPrimer: {
      coreIdea:
        'Every Signals exam question gives away its exact tool in the first sentence: check whether time is continuous-time (CT, smooth t → Laplace / Fourier) or discrete-time (DT, stepped snapshots n → Z-Transform / DFT), and whether the signal repeats forever (Fourier Series) or happens once (Fourier Transform). For BIBO stability, just ask: does the safety boundary sit inside the Region of Convergence (ROC)?',
      quickLegend: [
        { symbol: 'Continuous-time t', meaning: 'CT safety boundary is left half-plane (Re(s) < 0)' },
        { symbol: 'Discrete-time n', meaning: 'DT safety boundary is inside the unit circle (|z| = 1)' },
        { symbol: 'Ring ROC', meaning: 'two-sided Region of Convergence — BIBO stable whenever the ring encloses |z| = 1' },
      ],
      sandboxGuide:
        'Inspect the Z-Plane safety circle below to see how poles determine BIBO stability, or switch to Bode Rolloff to check the high-frequency roll-off slope of an RC filter.',
    },
    predictPrompt:
      'On the final exam, a prompt gives an annular ROC 0.5 < |z| < 2 for X(z). What does that immediately tell you about x[n]?',
    predictChoices: [
      { id: 'a', label: 'Causal and unstable' },
      { id: 'b', label: 'Two-sided (non-causal) AND BIBO stable (unit circle |z|=1 is inside the ROC)' },
      { id: 'c', label: 'Finite-duration FIR sequence' },
    ],
    correctPredictId: 'b',
    intuitionReveal:
      'An annular ROC always corresponds to a two-sided sequence, and because 0.5 < 1 < 2, the unit circle |z| = 1 lies inside the ROC — guaranteeing BIBO stability and existence of the DTFT.',
    formulaId: 'sns-m5-f1',
    formulaFallback: '0.5 < |z| < 2 ⇒ two-sided + stable (|z|=1 ∈ ROC)',
    decoderTokens: [
      { symbol: 'DT vs CT', label: 'Domain Check', meaning: 'Check n (unit circle |z|<1) vs t (LHP Re(s)<0)', examTrap: 'Mixing up s-plane and z-plane stability boundaries under exam stress.' },
      { symbol: 'Periodic vs Aperiodic', label: 'Spectrum Choice', meaning: 'Periodic CT → Fourier Series; Aperiodic CT → CTFT', examTrap: 'Using CTFT integrals when a discrete harmonic Fourier Series coefficient is asked.' },
    ],
    fadedExample: {
      title: 'Bode Rolloff Two Decades Above Cutoff',
      scenario: 'An RC low-pass filter rolls off at −20 dB/decade above ω_c. Find the attenuation magnitude (in dB) 2 decades above ω_c.',
      givenSteps: [
        'Step 1: First-order Bode asymptotic slope is −20 dB per decade.',
        'Step 2: Multiply 20 dB/decade × 2 decades.',
      ],
      fadedPrompt: 'Attenuation in dB (positive number)',
      placeholder: 'e.g. 40',
      expected: 40,
      tolerance: 1,
      canonicalAnswer: '40',
      explanation: '2 decades (10² = 100× frequency) × 20 dB/decade = 40 dB drop, meaning 10^(40/20) = 100× smaller amplitude.',
    },
  },
};

export const SIGNALS_BLITZ_ITEMS: readonly DistributionBlitzItem[] = [
  {
    id: 'sns-blitz-1',
    prompt: 'Find the output of a causal LTI system when a rectangular boxcar pulse enters a decaying exponential impulse response.',
    correctModel: 'Convolution',
    choices: ['Convolution', 'Z-Transform', 'Fourier Series', 'Nyquist / ADC'],
    cueWords: ['output', 'LTI system', 'impulse response'],
    formulaId: 'sns-m8-f1',
    formulaFallback: 'y(t) = ∫ x(τ) h(t − τ) dτ',
    why: 'Time-domain output of an LTI system from input + impulse response is Convolution.',
  },
  {
    id: 'sns-blitz-2',
    prompt: 'Invert X(z) = 1/((1 − 0.4 z⁻¹)(1 − 3 z⁻¹)) given the annular region of convergence 0.4 < |z| < 3.',
    correctModel: 'Z-Transform',
    choices: ['Z-Transform', 'Laplace Transform', 'DFT / FFT', 'CTFT'],
    cueWords: ['X(z)', 'annular', 'region of convergence'],
    formulaId: 'sns-m5-f1',
    formulaFallback: '|z| > 0.4 (causal) + |z| < 3 (anti-causal)',
    why: 'Discrete-time rational function with an annular ROC is a classic two-sided Z-Transform inversion.',
  },
  {
    id: 'sns-blitz-3',
    prompt: 'Determine the minimum sampling frequency and 12-bit bipolar LSB step size for a 5 kHz audio sensor.',
    correctModel: 'Nyquist / ADC',
    choices: ['Nyquist / ADC', 'Fourier Series', 'Convolution', 'Delay Operator R'],
    cueWords: ['sampling frequency', '12-bit', 'LSB'],
    formulaId: 'sns-m6-f1',
    formulaFallback: 'f_s > 2 f_{max},  Δ = V_{FSR} / 2^B',
    why: 'Sampling rate + bit-depth LSB step size belong directly to Nyquist & ADC Quantization.',
  },
  {
    id: 'sns-blitz-4',
    prompt: 'Find the steady-state limit lim_{t→∞} y(t) and damping ratio ζ of a continuous-time RLC differential equation.',
    correctModel: 'Laplace Transform',
    choices: ['Laplace Transform', 'Z-Transform', 'DTFT', 'Fourier Series'],
    cueWords: ['damping ratio', 'RLC', 'differential equation'],
    formulaId: 'sns-m7-f1',
    formulaFallback: 's² + 2ζω_n s + ω_n²,  lim_{s→0} s Y(s)',
    why: 'Continuous-time ODEs, RLC damping ζ, and Final Value Theorem live in the Laplace s-plane.',
  },
  {
    id: 'sns-blitz-5',
    prompt: 'Compute the 3rd harmonic amplitude of a periodic square wave passing through an RC low-pass filter.',
    correctModel: 'Fourier Series',
    choices: ['Fourier Series', 'CTFT', 'DFT / FFT', 'Z-Transform'],
    cueWords: ['harmonic', 'periodic', 'square wave', 'RC low-pass'],
    formulaId: 'sns-m9-f4',
    formulaFallback: 'y(t) = ∑ a_k H(jkω_0) e^{jkω_0 t}',
    why: 'Periodic CT signals filtered by LTI circuits decompose into discrete Fourier Series harmonics.',
  },
  {
    id: 'sns-blitz-6',
    prompt: 'Find the first spectral zero crossing and DC area peak of a single aperiodic rectangular pulse of width T.',
    correctModel: 'CTFT',
    choices: ['CTFT', 'Fourier Series', 'Laplace Transform', 'Nyquist / ADC'],
    cueWords: ['aperiodic', 'rectangular pulse', 'zero crossing'],
    formulaId: 'sns-m10-f1',
    formulaFallback: 'X(jω) = T · sinc(ωT / 2)  [unnormalized sinc(u) = sin(u)/u]',
    why: 'A single aperiodic CT pulse transforms to a continuous sinc spectrum via the CTFT.',
  },
  {
    id: 'sns-blitz-7',
    prompt: 'Choose the minimum zero-padded power-of-2 length to compute linear convolution of two finite sequences via Radix-2.',
    correctModel: 'DFT / FFT',
    choices: ['DFT / FFT', 'Z-Transform', 'CTFT', 'Convolution'],
    cueWords: ['zero-padded', 'power-of-2', 'Radix-2'],
    formulaId: 'sns-m11-f5',
    formulaFallback: 'N_{FFT} ≥ L + M − 1 (next 2^k)',
    why: 'Zero-padding to avoid circular wrap-around in Radix-2 fast convolution is DFT / FFT.',
  },
  {
    id: 'sns-blitz-8',
    prompt: 'Find the dominant geometric growth mode of the Fibonacci feedback block diagram y[n] = x[n] + y[n−1] + y[n−2].',
    correctModel: 'Delay Operator R',
    choices: ['Delay Operator R', 'CTFT', 'Nyquist / ADC', 'Fourier Series'],
    cueWords: ['feedback', 'block diagram', 'y[n−1]', 'dominant'],
    formulaId: 'sns-m4-f1',
    formulaFallback: 'H(R) = 1 / (1 − R − R²),  p₁ = (1 + √5)/2',
    why: 'Difference-equation feedback loops and dominant modes use the Delay Operator R & Poles.',
  },
  {
    id: 'sns-blitz-9',
    prompt: 'Sketch y(t) = x(2t − 6) from a triangular pulse x(t) without misplacing its center.',
    correctModel: 'Signal Ops',
    choices: ['Signal Ops', 'Convolution', 'CTFT', 'Laplace Transform'],
    cueWords: ['x(2t − 6)', 'center', 'Sketch'],
    formulaId: 'sns-m1-f1',
    formulaFallback: 'x(2(t − 3)): shift right by 6 FIRST, then compress by 2 (center at t = 3)',
    why: 'Argument transformations x(at − b) require shift-before-scale precedence (Signal Ops, M1).',
  },
  {
    id: 'sns-blitz-10',
    prompt: 'Decide if y(t) = x(2t) is causal and time-invariant when a bounded input is applied.',
    correctModel: 'LTI Properties',
    choices: ['LTI Properties', 'Nyquist / ADC', 'Fourier Series', 'Z-Transform'],
    cueWords: ['causal', 'time-invariant', 'x(2t)'],
    formulaId: 'sns-m2-f1',
    formulaFallback: 'Time-compressor y(t) = x(2t) is Linear, NON-Causal (peeks at 2t), Time-Varying',
    why: 'Testing linearity, causality, and time-invariance is System Classification (LTI Properties, M2).',
  },
  {
    id: 'sns-blitz-11',
    prompt: 'A discrete-time denominator in the delay operator is 1 − 2R. Determine whether the causal system blows up.',
    correctModel: 'Delay Operator R',
    choices: ['Delay Operator R', 'Laplace Transform', 'CTFT', 'Nyquist / ADC'],
    cueWords: ['delay operator', '1 − 2R', 'blows up'],
    formulaId: 'sns-m4-f1',
    formulaFallback: 'Root R = 1/2 ⇒ pole p = 1/R = 2 (|p| > 1 ⇒ unstable 2ⁿ mode)',
    why: 'Poles are reciprocals of roots in R: R = 0.5 means pole p = 2 outside the unit circle.',
  },
  {
    id: 'sns-blitz-12',
    prompt: 'An RF carrier occupies 9.5–10.5 MHz (bandwidth 1 MHz). Find the lowest alias-free sampling rate below 21 MHz.',
    correctModel: 'Nyquist / ADC',
    choices: ['Nyquist / ADC', 'DFT / FFT', 'Fourier Series', 'Convolution'],
    cueWords: ['RF carrier', 'bandwidth 1 MHz', 'sampling rate'],
    formulaId: 'sns-m6-f3',
    formulaFallback: '2 f_H / n ≤ F_s ≤ 2 f_L / (n − 1),  n = ⌊f_H / B⌋',
    why: 'Narrowband RF signals use the Bandpass Sampling Theorem rather than lowpass 2 f_H.',
  },
  {
    id: 'sns-blitz-13',
    prompt: 'A student plugs s → 0 into s·X(s) = s / (s² + 4) and claims the sinusoid settles to 0 as t → ∞. Spot the flaw.',
    correctModel: 'Laplace Transform',
    choices: ['Laplace Transform', 'Z-Transform', 'Convolution', 'Signal Ops'],
    cueWords: ['s → 0', 's·X(s)', 's² + 4'],
    formulaId: 'sns-m7-f4',
    formulaFallback: 'FVT invalid: poles at s = ±j2 lie on the jω-axis (persistent oscillation!)',
    why: 'Final Value Theorem is only legal when ALL poles of s·X(s) have strictly negative Re(s) < 0.',
  },
  {
    id: 'sns-blitz-14',
    prompt: 'Two identical causal exponentials (0.6)ⁿu[n] are cascaded in series. Find the combined impulse response.',
    correctModel: 'Convolution',
    choices: ['Convolution', 'Nyquist / ADC', 'Fourier Series', 'CTFT'],
    cueWords: ['cascaded in series', 'combined impulse response'],
    formulaId: 'sns-m8-f3',
    formulaFallback: '(αⁿ u[n]) * (αⁿ u[n]) = (n + 1) αⁿ u[n]',
    why: 'Cascading two LTI systems convolves their impulse responses (growth-then-decay ramp mode).',
  },
  {
    id: 'sns-blitz-15',
    prompt: 'You sum 50,000 harmonics of a discontinuous square wave and still observe ~9% ringing near each jump.',
    correctModel: 'Fourier Series',
    choices: ['Fourier Series', 'DFT / FFT', 'Laplace Transform', 'Z-Transform'],
    cueWords: ['harmonics', 'discontinuous square wave', '9% ringing'],
    formulaId: 'sns-m9-f2',
    formulaFallback: 'Gibbs overshoot (~9%) persists for all finite N at jump discontinuities',
    why: 'Persistent ~9% overshoot at step jumps is the Fourier Series Gibbs phenomenon.',
  },
  {
    id: 'sns-blitz-16',
    prompt: 'An audio pulse is delayed by 4 seconds: g(t) = x(t − 4). How does its magnitude spectrum |G(jω)| change?',
    correctModel: 'CTFT',
    choices: ['CTFT', 'Convolution', 'Nyquist / ADC', 'Delay Operator R'],
    cueWords: ['delayed by 4 seconds', 'magnitude spectrum'],
    formulaId: 'sns-m10-f4',
    formulaFallback: 'x(t − t₀) ↔ e^{−jωt₀} X(jω) ⇒ |G(jω)| = |X(jω)| (only linear phase changes)',
    why: 'CTFT time shifting multiplies by unit-magnitude phase factor e^{−jωt₀}, leaving |X(jω)| untouched.',
  },
  {
    id: 'sns-blitz-17',
    prompt: 'A sensor signal is sampled in time and periodic in time. What does its frequency-domain spectrum look like?',
    correctModel: 'DFT / FFT',
    choices: ['DFT / FFT', 'CTFT', 'Laplace Transform', 'Fourier Series'],
    cueWords: ['sampled in time', 'periodic in time', 'spectrum'],
    formulaId: 'sns-m11-f3',
    formulaFallback: 'Discrete ↔ Periodic duality: DT periodic signal ↔ Discrete periodic DFT spectrum',
    why: 'Discrete-in-time AND periodic-in-time maps to discrete-and-periodic in frequency (DFT).',
  },
  {
    id: 'sns-blitz-18',
    prompt: 'A single-pole RC low-pass filter has cutoff ω_c = 100 rad/s. Estimate its attenuation in dB at ω = 1000 rad/s.',
    correctModel: 'Fourier Series',
    choices: ['Fourier Series', 'Z-Transform', 'Nyquist / ADC', 'Delay Operator R'],
    cueWords: ['RC low-pass', 'cutoff', 'attenuation in dB'],
    formulaId: 'sns-m9-f6',
    formulaFallback: '1 decade above ω_c ⇒ −20 dB (exact: 20 log₁₀(1/√101) ≈ −20.04 dB)',
    why: 'First-order RC low-pass Bode plots roll off at −20 dB/decade above ω_c (M9).',
  },
];
