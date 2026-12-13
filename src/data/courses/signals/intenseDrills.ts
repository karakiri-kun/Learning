import type { CramDrillCard } from '../../../types/cramDrill';

export const SIGNALS_INTENSE_DRILLS: Readonly<Record<string, readonly CramDrillCard[]>> = {
  'sns-cram-s1': [
    {
      id: 'snss1-d1',
      kind: 'mental-math',
      tag: 'Mental Math · Shift Then Scale',
      prompt:
        'Original pulse x(t) has its peak at t = 2. Where does the peak move in y(t) = x(2t − 6)?',
      choices: [
        { id: 'a', label: 't = 4 — shift right by +6 (2 → 8), then divide by 2 (8 → 4)' },
        { id: 'b', label: 't = 7 — divide by 2 first (2 → 1), then shift right by +6 (1 → 7)' },
        { id: 'c', label: 't = −2' },
      ],
      correctId: 'a',
      why: 'Quick sanity check: plug t = 4 into 2t − 6 → 2(4) − 6 = 2 (the exact original peak!). Always shift FIRST (+6) and scale SECOND (÷2), or check by plugging your answer back inside x(·)!',
    },
    {
      id: 'snss1-d2',
      kind: 'trap',
      tag: 'Exam Trap · Time Compression Causality',
      prompt:
        'Is the fast-forward system y(t) = x(2t) causal (depends only on past/present) and time-invariant?',
      choices: [
        { id: 'a', label: 'NEITHER — at t = 1 it peeks into the future x(2) (non-causal), and delaying the input shifts by a different amount (time-varying)!' },
        { id: 'b', label: 'Causal and time-invariant' },
        { id: 'c', label: 'Time-invariant, just non-causal' },
      ],
      correctId: 'a',
      why: 'At t = 1 sec, y(1) needs x(2) — 1 second in the future! And shifting the input by 4 sec shifts the output by only 2 sec, breaking time-invariance.',
    },
    {
      id: 'snss1-d3',
      kind: 'mental-math',
      tag: 'Mental Math · BIBO Check',
      prompt:
        'A discrete filter has impulse response h[n] = (0.5)ⁿ for n ≥ 0. What is its BIBO sum ∑ |h[n]|, and is it BIBO stable?',
      choices: [
        { id: 'a', label: 'Sum = 2 (< ∞) → YES, BIBO stable!' },
        { id: 'b', label: 'Sum = 0.5 → YES, BIBO stable' },
        { id: 'c', label: 'Infinite sum → unstable' },
      ],
      correctId: 'a',
      why: 'Geometric series 1 + 0.5 + 0.25 + … = 1 / (1 − 0.5) = 2. Since 2 < ∞, any bounded input produces a bounded output (at most 2× as tall)!',
    },
    {
      id: 'snss1-d4',
      kind: 'trap',
      tag: 'Exam Trap · Delay Operator R vs Pole',
      prompt:
        'A feedback system has H(R) = 1 / (1 − 2R). Setting 1 − 2R = 0 gives root R = 0.5. Is the pole p equal to 0.5 (stable) or 2 (exploding)?',
      choices: [
        { id: 'a', label: 'Pole p = 2 (UNSTABLE — explodes as 2ⁿ!)' },
        { id: 'b', label: 'Pole p = 0.5 (stable, decays as 0.5ⁿ)' },
        { id: 'c', label: 'Pole p = −2' },
      ],
      correctId: 'a',
      why: 'Remember R = z⁻¹! The denominator 1 − 2R means y[n] = x[n] + 2·y[n−1] — every step DOUBLES the previous echo! Poles are always reciprocals of R-roots: p = 1/0.5 = 2.',
    },
    {
      id: 'snss1-d5',
      kind: 'mental-math',
      tag: 'Mental Math · Even Part',
      prompt:
        'A signal has values x(3) = 10 and x(−3) = 2. What is its even component x_e(3) = ½[x(3) + x(−3)]?',
      choices: [
        { id: 'a', label: '6 — the mirror-image average (10 + 2) / 2' },
        { id: 'b', label: '4 — the difference (10 − 2) / 2 (that is the odd part!)' },
        { id: 'c', label: '12' },
      ],
      correctId: 'a',
      why: 'Even part = average of left and right: (10 + 2)/2 = 6. Odd part = half-difference: (10 − 2)/2 = 4. Quick check: 6 + 4 = 10 = x(3)!',
    },
  ],

  'sns-cram-s2': [
    {
      id: 'snss2-d1',
      kind: 'intuition',
      tag: 'Core Idea · Echo Stability Fence',
      prompt:
        'A causal digital echo loop has two poles: z = 0.3 and z = −0.95. Will its impulse response eventually fade to zero?',
      choices: [
        { id: 'a', label: 'YES — both poles have |p| < 1 (strictly inside the unit circle), though (−0.95)ⁿ alternates signs slowly' },
        { id: 'b', label: 'NO — negative poles always blow up' },
        { id: 'c', label: 'NO — it blows up because |−0.95| is close to 1' },
      ],
      correctId: 'a',
      why: 'Only MAGNITUDE |p| decides decay vs explosion! Since |−0.95| = 0.95 < 1, it bounces +/− while slowly shrinking to 0.',
    },
    {
      id: 'snss2-d2',
      kind: 'trap',
      tag: 'Exam Trap · z-Plane vs s-Plane',
      prompt:
        'A student sees a discrete-time Z-transform pole at z = −2 and says "negative real part means stable!" What did they mix up?',
      choices: [
        { id: 'a', label: 'They used the Laplace s-plane rule (Re(s) < 0) instead of the z-plane unit circle rule (|z| < 1)!' },
        { id: 'b', label: 'Nothing — z = −2 really is stable' },
        { id: 'c', label: 'Poles can never be negative in the z-plane' },
      ],
      correctId: 'a',
      why: 'Memorize the two fences: Smooth continuous time (s-plane) = LEFT half (Re < 0). Stepped discrete time (z-plane) = INSIDE the circle (|z| < 1). Here |−2| = 2 > 1 → explodes as (−2)ⁿ!',
    },
    {
      id: 'snss2-d3',
      kind: 'intuition',
      tag: 'Core Idea · Ring (Annular) ROC',
      prompt:
        'X(z) has poles at |z| = 0.4 and |z| = 2.5, with valid zone (ROC) 0.4 < |z| < 2.5. What two facts do you know immediately?',
      choices: [
        { id: 'a', label: 'Two-sided (non-causal) AND BIBO stable (because the unit circle |z| = 1 sits inside the ring!)' },
        { id: 'b', label: 'Causal and unstable' },
        { id: 'c', label: 'Purely anti-causal and unstable' },
      ],
      correctId: 'a',
      why: 'A ring ROC means the inner pole (0.4) plays forward in time (causal) and the outer pole (2.5) plays backward (anti-causal). Because 0.4 < 1 < 2.5, the safety fence |z| = 1 sits inside → STABLE!',
    },
    {
      id: 'snss2-d4',
      kind: 'mental-math',
      tag: 'Mental Math · DC Steady Gain',
      prompt:
        'A causal filter satisfies y[n] = x[n] + 0.75·y[n−1]. If you feed in a constant input x[n] = 1 forever, what value does y[n] settle to?',
      choices: [
        { id: 'a', label: '4 — DC gain H(1) = 1 / (1 − 0.75) = 1 / 0.25 = 4' },
        { id: 'b', label: '1.75' },
        { id: 'c', label: '0.75' },
      ],
      correctId: 'a',
      why: 'In steady state y[n] = y[n−1] = Y, so Y = 1 + 0.75Y ⇒ 0.25Y = 1 ⇒ Y = 4! Same as plugging z = 1 into H(z) = 1/(1 − 0.75z⁻¹).',
    },
    {
      id: 'snss2-d5',
      kind: 'intuition',
      tag: 'Core Idea · Dominant Mode',
      prompt:
        'A causal system has poles at z = 0.2 and z = 0.9. After 20 steps, which pole dominates the output?',
      choices: [
        { id: 'a', label: 'z = 0.9 — because 0.9²⁰ ≈ 0.12 lingers way longer than 0.2²⁰ ≈ 0' },
        { id: 'b', label: 'z = 0.2 — smaller poles always dominate' },
        { id: 'c', label: 'Both contribute equally forever' },
      ],
      correctId: 'a',
      why: 'Poles closest to (or outside) the unit circle die out slowest (or grow fastest) and dominate long-term behavior!',
    },
  ],

  'sns-cram-s3': [
    {
      id: 'snss3-d1',
      kind: 'mental-math',
      tag: 'Mental Math · Nyquist Rate',
      prompt:
        'Human audio reaches up to f_max = 20 kHz. What is the minimum sampling rate f_s to prevent high pitches from aliasing into fake low pitches?',
      choices: [
        { id: 'a', label: 'Strictly above 40 kHz (f_s > 2 f_max — why CDs use 44.1 kHz!)' },
        { id: 'b', label: 'Strictly above 20 kHz' },
        { id: 'c', label: 'Exactly 10 kHz' },
      ],
      correctId: 'a',
      why: 'Nyquist demands strictly more than 2 snapshots per fastest cycle: f_s > 2(20 kHz) = 40 kHz. That extra margin to 44.1 kHz gives real anti-aliasing filters breathing room!',
    },
    {
      id: 'snss3-d2',
      kind: 'trap',
      tag: 'Exam Trap · Aliasing vs Bits',
      prompt:
        'You sample a 6 kHz tone at only 8 kHz (too slow!), and it sounds like a fake 2 kHz tone. Will upgrading from a 12-bit ADC to a 24-bit ADC fix that fake 2 kHz tone?',
      choices: [
        { id: 'a', label: 'NO — more bits only shrinks rounding noise; ONLY sampling faster (or low-pass filtering first) fixes aliasing!' },
        { id: 'b', label: 'Yes — 24 bits doubles the Nyquist limit' },
        { id: 'c', label: 'Yes — finer voltage steps remove frequency foldback' },
      ],
      correctId: 'a',
      why: 'Bit depth B controls vertical voltage precision (quantization noise). Sampling rate f_s controls horizontal time snapshots (aliasing). You can never fix too-slow snapshots with more bits!',
    },
    {
      id: 'snss3-d3',
      kind: 'trap',
      tag: 'Exam Trap · Illegal Final Value Theorem',
      prompt:
        'A signal has Laplace transform X(s) = 1 / (s² + 9) (which is a forever-oscillating sine wave sin(3t)/3). What happens if you blindly apply FVT lim_{s→0} s·X(s)?',
      choices: [
        { id: 'a', label: 'It lies and gives 0 — FVT is ILLEGAL because poles at s = ±j3 sit on the jω-axis (it never settles!)' },
        { id: 'b', label: 'It correctly proves sin(3t)/3 settles to 0' },
        { id: 'c', label: 'It gives 1/9' },
      ],
      correctId: 'a',
      why: 'ALWAYS check the poles of s·X(s) BEFORE plugging s = 0! FVT is only legal when every pole of s·X(s) has strictly negative real part Re(s) < 0.',
    },
    {
      id: 'snss3-d4',
      kind: 'mental-math',
      tag: 'Mental Math · Laplace FVT',
      prompt:
        'A stable RC circuit step response has X(s) = 10 / (s(s + 5)). All poles of s·X(s) are at s = −5 < 0. What voltage does it settle to as t → ∞?',
      choices: [
        { id: 'a', label: '2 V — lim_{s→0} s·X(s) = 10 / (0 + 5) = 2' },
        { id: 'b', label: '10 V' },
        { id: 'c', label: '0 V' },
      ],
      correctId: 'a',
      why: 'Multiply by s to cancel the 1/s → s·X(s) = 10/(s + 5). Pole at s = −5 is safely in the left half-plane, so plug s = 0 → 10/5 = 2 V!',
    },
    {
      id: 'snss3-d5',
      kind: 'intuition',
      tag: 'Core Idea · Convolution in Laplace',
      prompt:
        'Why do engineers love converting time-domain signals into the Laplace s-domain before passing them through an LTI filter?',
      choices: [
        { id: 'a', label: 'Messy flip-and-slide convolution y = x * h turns into simple multiplication Y(s) = X(s)·H(s)!' },
        { id: 'b', label: 'It turns unstable systems into stable ones' },
        { id: 'c', label: 'It eliminates the need for initial conditions or ROC' },
      ],
      correctId: 'a',
      why: 'Convolution in time ↔ Multiplication in frequency/s-domain is the superpower of all LTI transform analysis!',
    },
  ],

  'sns-cram-s4': [
    {
      id: 'snss4-d1',
      kind: 'intuition',
      tag: 'Core Idea · Time–Bandwidth Squeeze',
      prompt:
        'You squeeze a rectangular time pulse to HALF its original duration (T → T/2). What happens to the width of its frequency sinc main lobe?',
      choices: [
        { id: 'a', label: 'It DOUBLES wider (shorter in time = wider in frequency!)' },
        { id: 'b', label: 'It shrinks to half as wide' },
        { id: 'c', label: 'Its width stays identical' },
      ],
      correctId: 'a',
      why: 'Sharp, brief bursts need MORE high frequencies to build their sudden edges! First spectral zero is at ±2π/T, so cutting T in half doubles the bandwidth.',
    },
    {
      id: 'snss4-d2',
      kind: 'mental-math',
      tag: 'Mental Math · FFT Zero-Padding',
      prompt:
        'You convolve a length-8 signal with a length-5 filter using an FFT. What is the smallest FFT length N that avoids circular wrap-around corruption?',
      choices: [
        { id: 'a', label: 'N = 12 (L + M − 1 = 8 + 5 − 1; or next power-of-2 = 16 for Radix-2)' },
        { id: 'b', label: 'N = 8 (length of longer signal)' },
        { id: 'c', label: 'N = 40 (8 × 5)' },
      ],
      correctId: 'a',
      why: 'Linear convolution needs L + M − 1 = 12 slots. Any N < 12 causes the tail to wrap around the circle and overwrite the start!',
    },
    {
      id: 'snss4-d3',
      kind: 'trap',
      tag: 'Exam Trap · −3 dB Cutoff',
      prompt:
        'At an RC low-pass filter’s −3 dB cutoff frequency ω_c, what is its voltage amplitude gain |H(jω_c)|?',
      choices: [
        { id: 'a', label: '1 / √2 ≈ 0.707 (power is cut in HALF: 0.707² = 0.5)' },
        { id: 'b', label: '0.50 in amplitude' },
        { id: 'c', label: '0.30 in amplitude' },
      ],
      correctId: 'a',
      why: '−3 dB means HALF POWER, which equals 1/√2 ≈ 0.707 in amplitude (since power scales as amplitude squared)!',
    },
    {
      id: 'snss4-d4',
      kind: 'trap',
      tag: 'Exam Trap · Time Delay & Magnitude',
      prompt:
        'An audio recording is delayed by 5 seconds: g(t) = x(t − 5). How does its frequency magnitude chart |G(jω)| change?',
      choices: [
        { id: 'a', label: 'It does NOT change at all — delaying a song keeps the exact same pitch loudness, changing only phase!' },
        { id: 'b', label: 'Every frequency shifts right by 5 rad/s' },
        { id: 'c', label: 'Loudness drops by 1/5' },
      ],
      correctId: 'a',
      why: 'Playing a song 5 seconds later does not make the singer sound higher-pitched or quieter! Mathematically, |e^(−jω·5)| = 1, so |G(jω)| = |X(jω)|.',
    },
    {
      id: 'snss4-d5',
      kind: 'mental-math',
      tag: 'Mental Math · Bode Slope',
      prompt:
        'A 1st-order RC low-pass filter has cutoff ω_c = 10 rad/s and drops at −20 dB/decade above cutoff. Roughly how much does it attenuate a 1,000 rad/s tone?',
      choices: [
        { id: 'a', label: '−40 dB (1,000 is 2 decades above 10 → 2 × −20 dB, or 100× quieter in amplitude)' },
        { id: 'b', label: '−20 dB' },
        { id: 'c', label: '−200 dB' },
      ],
      correctId: 'a',
      why: 'Count factors of 10 (decades): 10 → 100 (1 decade, −20 dB) → 1,000 (2 decades, −40 dB)!',
    },
  ],

  'sns-cram-s5': [
    {
      id: 'snss5-d1',
      kind: 'intuition',
      tag: 'Exam Spotter · Pick the Transform',
      prompt:
        'A continuous-time square wave REPEATS forever every T = 2 seconds, and you want its 3rd harmonic amplitude. Which tool do you use?',
      choices: [
        { id: 'a', label: 'Fourier Series (periodic continuous signal → discrete harmonic spikes)' },
        { id: 'b', label: 'Z-Transform (discrete-time snapshots)' },
        { id: 'c', label: 'CTFT (single non-repeating pulse)' },
      ],
      correctId: 'a',
      why: 'Match the 2 axes: Continuous + Periodic → Fourier Series. Continuous + One-shot → CTFT. Discrete snapshots → Z-Transform / DTFT / DFT!',
    },
    {
      id: 'snss5-d2',
      kind: 'trap',
      tag: 'Exam Trap · Stability Plane Mixup',
      prompt:
        'Match BOTH causal stability rules cleanly: Continuous-time Laplace s-plane vs. Discrete-time Z-plane.',
      choices: [
        { id: 'a', label: 's-plane: Re(s) < 0 (Left Half-Plane)  |  z-plane: |z| < 1 (Inside Unit Circle)' },
        { id: 'b', label: 's-plane: |s| < 1  |  z-plane: Re(z) < 0' },
        { id: 'c', label: 'Both require Re < 0' },
      ],
      correctId: 'a',
      why: 'Because z = e^(sT), negative real part Re(s) < 0 maps directly to magnitude e^(Re(s)T) < 1 (inside the unit circle)!',
    },
    {
      id: 'snss5-d3',
      kind: 'mental-math',
      tag: 'Mental Math · FFT Speedup',
      prompt:
        'At N = 1,024 samples (log₂ 1024 = 10), roughly how many times fewer multiplications does Radix-2 FFT do vs direct DFT (ratio = 2N / log₂ N)?',
      choices: [
        { id: 'a', label: '~205× faster (2 × 1024 / 10 = 204.8×)' },
        { id: 'b', label: '~10× faster' },
        { id: 'c', label: '~1,024× faster' },
      ],
      correctId: 'a',
      why: 'Direct DFT uses 4N² real multiplications while Radix-2 FFT uses 2N·log₂N → speedup = 2N / log₂N = 2048 / 10 = 204.8×!',
    },
    {
      id: 'snss5-d4',
      kind: 'intuition',
      tag: 'Core Idea · Gibbs Ringing',
      prompt:
        'You add 10,000 sine-wave harmonics to approximate a sharp square-wave cliff. What happens to the ~9% overshoot spike right next to the jump?',
      choices: [
        { id: 'a', label: 'The spike gets skinnier, but its ~9% height NEVER shrinks away (Gibbs phenomenon)!' },
        { id: 'b', label: 'The overshoot drops to 0.01%' },
        { id: 'c', label: 'The overshoot grows to 50%' },
      ],
      correctId: 'a',
      why: 'Smooth sine waves can never turn a razor-sharp 90° corner without ringing by ~9% right next to the cliff, no matter how many harmonics you add!',
    },
    {
      id: 'snss5-d5',
      kind: 'mental-math',
      tag: 'Mental Math · DC Area Moment',
      prompt:
        'A rectangular pulse has height 3 and width 4 seconds. Without doing any hard integral, what is its CTFT value at zero frequency X(j0)?',
      choices: [
        { id: 'a', label: '12 — X(j0) is always just the total area under x(t): 3 × 4 = 12' },
        { id: 'b', label: '3 — just the peak height' },
        { id: 'c', label: '0' },
      ],
      correctId: 'a',
      why: 'At ω = 0, e^(−j0·t) = 1, so X(j0) = ∫ x(t) dt = plain total area! Instant 2-second exam shortcut.',
    },
  ],
};
