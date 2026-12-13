import type { CramDrillVariantSpec } from '../../math/cramDrillVariants';

export const SIGNALS_DRILL_VARIANTS: Readonly<Record<string, CramDrillVariantSpec>> = {
  'snss1-d1': {
    relatedItemId: 'sns-m1-p2',
    conceptLabel: 'Time Shift Then Scale Ordering',
    transferCard: {
      id: 'snss1-d1__transfer',
      transferForId: 'snss1-d1',
      kind: 'mental-math',
      tag: 'Transfer Check · Shift Then Scale',
      prompt:
        'A pulse x(t) starts at t = 0. Where does that start point land in y(t) = x(3t + 9)?',
      choices: [
        { id: 'a', label: 't = −3 — set 3t + 9 = 0 ⇒ 3t = −9 ⇒ t = −3 (shift left 9, then ÷3)' },
        { id: 'b', label: 't = +3' },
        { id: 'c', label: 't = −9' },
      ],
      correctId: 'a',
      why: 'Always verify by plugging back in! At t = −3, 3(−3) + 9 = 0 (the original start!). Shift first (−9), scale second (÷3).',
    },
  },

  'snss1-d2': {
    relatedItemId: 'sns-m1-t1',
    conceptLabel: 'Time-Reversal / Scaling Causality',
    transferCard: {
      id: 'snss1-d2__transfer',
      transferForId: 'snss1-d2',
      kind: 'trap',
      tag: 'Transfer Check · Reversal Causality',
      prompt:
        'Consider the time-reversal playback system y(t) = x(−t). Is it causal?',
      choices: [
        { id: 'a', label: 'Yes — it never scales the speed' },
        { id: 'b', label: 'NO — at t = −2 it needs x(+2), which is 4 seconds in the future!' },
        { id: 'c', label: 'Yes — for all negative times' },
      ],
      correctId: 'b',
      why: 'Pick t = −2: y(−2) = x(+2). Since +2 > −2, the output depends on a future input → non-causal (and time-varying)!',
    },
  },

  'snss1-d3': {
    relatedItemId: 'sns-m2-p1',
    conceptLabel: 'BIBO Impulse Sum Stability',
    transferCard: {
      id: 'snss1-d3__transfer',
      transferForId: 'snss1-d3',
      kind: 'mental-math',
      tag: 'Transfer Check · BIBO Check',
      prompt:
        'A discrete causal filter has impulse response h[n] = (0.8)ⁿ for n ≥ 0. What is ∑ |h[n]|, and is it BIBO stable?',
      choices: [
        { id: 'a', label: 'Sum = 5 (< ∞) → YES, BIBO stable (1 / (1 − 0.8) = 5)' },
        { id: 'b', label: 'Sum = 0.8 → stable' },
        { id: 'c', label: 'Sum = ∞ → unstable' },
      ],
      correctId: 'a',
      why: 'Geometric sum 1 / (1 − 0.8) = 1 / 0.2 = 5 < ∞! Since the absolute sum is finite, the system is guaranteed BIBO stable.',
    },
  },

  'snss1-d4': {
    relatedItemId: 'sns-m3-t1',
    conceptLabel: 'Delay Operator R-Root vs z-Pole Reciprocal',
    transferCard: {
      id: 'snss1-d4__transfer',
      transferForId: 'snss1-d4',
      kind: 'trap',
      tag: 'Transfer Check · Delay Operator R vs Pole',
      prompt:
        'A discrete feedback loop has H(R) = 1 / (1 − 0.4R). Setting 1 − 0.4R = 0 gives R = 2.5. What is the actual pole p, and is it stable?',
      choices: [
        { id: 'a', label: 'Pole p = 2.5 (unstable)' },
        { id: 'b', label: 'Pole p = 0.4 (= 1 / 2.5) → STABLE (decays cleanly as 0.4ⁿ!)' },
        { id: 'c', label: 'Pole p = −0.4' },
      ],
      correctId: 'b',
      why: 'Since R = z⁻¹, pole p = 1 / R_root = 1 / 2.5 = 0.4! Because |0.4| < 1, echoes shrink 60% every step → rock-solid stable!',
    },
  },

  'snss1-d5': {
    relatedItemId: 'sns-m1-p1',
    conceptLabel: 'Even / Odd Signal Decomposition',
    transferCard: {
      id: 'snss1-d5__transfer',
      transferForId: 'snss1-d5',
      kind: 'mental-math',
      tag: 'Transfer Check · Odd Part',
      prompt:
        'A signal has x(4) = 14 and x(−4) = −2. What is its ODD component x_o(4) = ½[x(4) − x(−4)]?',
      choices: [
        { id: 'a', label: '6 — that is the even part (14 + (−2)) / 2' },
        { id: 'b', label: '16' },
        { id: 'c', label: '8 — half-difference (14 − (−2)) / 2 = 16 / 2 = 8' },
      ],
      correctId: 'c',
      why: 'Odd part = ½[x(t) − x(−t)] = (14 − (−2))/2 = 16/2 = 8! Quick check: even (6) + odd (8) = 14 = x(4).',
    },
  },

  'snss2-d1': {
    relatedItemId: 'sns-m4-t1',
    conceptLabel: 'Z-Plane Unit-Circle Stability Magnitude',
    transferCard: {
      id: 'snss2-d1__transfer',
      transferForId: 'snss2-d1',
      kind: 'intuition',
      tag: 'Transfer Check · Echo Stability Fence',
      prompt:
        'A causal digital filter has complex poles at z = 0.6 ± 0.6j (distance |z| = √(0.36 + 0.36) ≈ 0.85). Is it BIBO stable?',
      choices: [
        { id: 'a', label: 'YES — |z| ≈ 0.85 < 1 sits strictly INSIDE the unit circle, so the ringing dies out!' },
        { id: 'b', label: 'NO — complex poles always oscillate forever' },
        { id: 'c', label: 'NO — positive real part 0.6 means unstable' },
      ],
      correctId: 'a',
      why: 'In the z-plane, ONLY radius |z| < 1 decides causal stability! Complex angle creates oscillation, while radius 0.85 < 1 damps it to 0.',
    },
  },

  'snss2-d2': {
    relatedItemId: 'sns-m4-t2',
    conceptLabel: 's-Plane vs z-Plane Stability Fence',
    transferCard: {
      id: 'snss2-d2__transfer',
      transferForId: 'snss2-d2',
      kind: 'trap',
      tag: 'Transfer Check · z-Plane vs s-Plane',
      prompt:
        'A continuous-time Laplace system has a causal pole at s = −5. A classmate claims "its magnitude |−5| = 5 > 1, so it’s unstable!" What did they mix up?',
      choices: [
        { id: 'a', label: 'Nothing — s = −5 really explodes' },
        { id: 'b', label: 'They applied the discrete z-plane circle rule to the continuous s-plane — Re(s) = −5 < 0 is super STABLE (e^(−5t))!' },
        { id: 'c', label: 'Laplace poles must be imaginary to be stable' },
      ],
      correctId: 'b',
      why: 'Continuous s-plane uses LEFT HALF-PLANE (Re(s) < 0 → e^(−5t) decays fast!). Magnitude < 1 is ONLY for discrete z-plane!',
    },
  },

  'snss2-d3': {
    relatedItemId: 'sns-m5-p1',
    conceptLabel: 'Ring ROC Causality & Stability',
    transferCard: {
      id: 'snss2-d3__transfer',
      transferForId: 'snss2-d3',
      kind: 'intuition',
      tag: 'Transfer Check · Ring ROC',
      prompt:
        'A Z-transform has poles at |z| = 0.2 and |z| = 0.8, with ROC 0.2 < |z| < 0.8. Is this system BIBO stable?',
      choices: [
        { id: 'a', label: 'YES — all poles are inside the unit circle' },
        { id: 'b', label: 'NO — the unit circle |z| = 1 does NOT lie inside the ring 0.2 < |z| < 0.8!' },
        { id: 'c', label: 'YES — all ring ROCs are stable' },
      ],
      correctId: 'b',
      why: 'A system is BIBO stable if and only if its ROC CONTAINS the unit circle |z| = 1! Here 1 > 0.8 sits outside the ring → unstable!',
    },
  },

  'snss2-d4': {
    relatedItemId: 'sns-m5-p2',
    conceptLabel: 'Discrete DC Steady Gain H(z = 1)',
    transferCard: {
      id: 'snss2-d4__transfer',
      transferForId: 'snss2-d4',
      kind: 'mental-math',
      tag: 'Transfer Check · DC Steady Gain',
      prompt:
        'A causal filter satisfies y[n] = 2·x[n] + 0.5·y[n−1]. Feeding constant x[n] = 1 forever makes y[n] settle to what steady value?',
      choices: [
        { id: 'a', label: '4 — H(1) = 2 / (1 − 0.5) = 2 / 0.5 = 4' },
        { id: 'b', label: '2.5' },
        { id: 'c', label: '1' },
      ],
      correctId: 'a',
      why: 'Set y[n] = y[n−1] = Y and x[n] = 1: Y = 2 + 0.5Y ⇒ 0.5Y = 2 ⇒ Y = 4!',
    },
  },

  'snss2-d5': {
    relatedItemId: 'sns-m4-p2',
    conceptLabel: 'Dominant Slowest-Decay Pole',
    transferCard: {
      id: 'snss2-d5__transfer',
      transferForId: 'snss2-d5',
      kind: 'intuition',
      tag: 'Transfer Check · Dominant Mode',
      prompt:
        'A causal continuous-time system has poles at s = −0.5 and s = −12. After 5 seconds, which mode dominates the transient?',
      choices: [
        { id: 'a', label: 's = −12 — larger number always dominates' },
        { id: 'b', label: 's = −0.5 — closest to the jω-axis (e^(−2.5) ≈ 0.08 lingers far longer than e^(−60) ≈ 0!)' },
        { id: 'c', label: 'Both decay at the exact same speed' },
      ],
      correctId: 'b',
      why: 'In continuous time, the pole closest to Re(s) = 0 decays the slowest and governs the long-term tail!',
    },
  },

  'snss3-d1': {
    relatedItemId: 'sns-m6-p1',
    conceptLabel: 'Nyquist Minimum Sampling Rate (f_s > 2 f_max)',
    transferCard: {
      id: 'snss3-d1__transfer',
      transferForId: 'snss3-d1',
      kind: 'mental-math',
      tag: 'Transfer Check · Nyquist Rate',
      prompt:
        'A biomedical ECG signal has bandwidth up to f_max = 150 Hz. What is the strict minimum sampling rate f_s needed to avoid aliasing?',
      choices: [
        { id: 'a', label: 'Strictly above 150 Hz' },
        { id: 'b', label: 'Strictly above 75 Hz' },
        { id: 'c', label: 'Strictly above 300 Hz (f_s > 2 × 150 Hz)' },
      ],
      correctId: 'c',
      why: 'Nyquist always requires strictly MORE than twice the highest frequency: f_s > 2·f_max = 300 Hz!',
    },
  },

  'snss3-d2': {
    relatedItemId: 'sns-m6-t1',
    conceptLabel: 'Aliasing vs ADC Quantization Bits',
    transferCard: {
      id: 'snss3-d2__transfer',
      transferForId: 'snss3-d2',
      kind: 'trap',
      tag: 'Transfer Check · Aliasing vs Bits',
      prompt:
        'A 10 kHz tone is sampled at 12 kHz (alias folds to 2 kHz). Which hardware change ACTUALLY eliminates that fake 2 kHz alias?',
      choices: [
        { id: 'a', label: 'Double the ADC bit depth from 10-bit to 20-bit' },
        { id: 'b', label: 'Raise the sampling rate above 20 kHz (or put an analog anti-aliasing low-pass filter BEFORE the sampler)!' },
        { id: 'c', label: 'Apply a digital filter AFTER sampling' },
      ],
      correctId: 'b',
      why: 'Once folded to 2 kHz, no digital filter or extra ADC bits can tell it apart from a real 2 kHz wave! You must sample > 20 kHz or low-pass filter BEFORE sampling.',
    },
  },

  'snss3-d3': {
    relatedItemId: 'sns-m7-t1',
    conceptLabel: 'Laplace Final Value Theorem Precondition',
    transferCard: {
      id: 'snss3-d3__transfer',
      transferForId: 'snss3-d3',
      kind: 'trap',
      tag: 'Transfer Check · Illegal FVT',
      prompt:
        'A growing signal has X(s) = 1 / (s − 2) (which is e^(2t) → ∞). What happens if you blindly apply FVT lim_{s→0} s·X(s)?',
      choices: [
        { id: 'a', label: 'It falsely outputs 0 — FVT is ILLEGAL because the pole s = +2 is in the right half-plane!' },
        { id: 'b', label: 'It accurately shows e^(2t) settles to 0' },
        { id: 'c', label: 'It returns −0.5' },
      ],
      correctId: 'a',
      why: 'Never apply FVT without checking every pole of s·X(s)! A pole at s = +2 > 0 blows up to ∞, so FVT is completely invalid.',
    },
  },

  'snss3-d4': {
    relatedItemId: 'sns-m7-p2',
    conceptLabel: 'Legal Laplace Final Value Computation',
    transferCard: {
      id: 'snss3-d4__transfer',
      transferForId: 'snss3-d4',
      kind: 'mental-math',
      tag: 'Transfer Check · Laplace FVT',
      prompt:
        'A damped system has step response X(s) = 18 / (s(s + 3)(s + 2)). All poles of s·X(s) are strictly negative (−3, −2). What is its steady-state value?',
      choices: [
        { id: 'a', label: '18' },
        { id: 'b', label: '3 — lim_{s→0} s·X(s) = 18 / (3 × 2) = 18 / 6 = 3' },
        { id: 'c', label: '0' },
      ],
      correctId: 'b',
      why: 'Cancel the s at the origin, verify remaining poles (−3, −2) are in the LHP, then plug s = 0 → 18 / (3 × 2) = 3!',
    },
  },

  'snss3-d5': {
    relatedItemId: 'sns-m8-p1',
    conceptLabel: 'Time Convolution ↔ Transform Multiplication',
    transferCard: {
      id: 'snss3-d5__transfer',
      transferForId: 'snss3-d5',
      kind: 'intuition',
      tag: 'Transfer Check · Cascade Transforms',
      prompt:
        'Two LTI filters with impulse responses h₁(t) and h₂(t) are wired in series (cascade). How do you combine their Laplace transfer functions H₁(s) and H₂(s)?',
      choices: [
        { id: 'a', label: 'Add them: H₁(s) + H₂(s)' },
        { id: 'b', label: 'Convolve them in s: H₁(s) * H₂(s)' },
        { id: 'c', label: 'Simply MULTIPLY them: H_total(s) = H₁(s) · H₂(s)!' },
      ],
      correctId: 'c',
      why: 'Series cascade in time = convolution h₁ * h₂, which becomes effortless multiplication H₁(s)·H₂(s) in the Laplace domain! (Parallel branches ADD.)',
    },
  },

  'snss4-d1': {
    relatedItemId: 'sns-m10-p1',
    conceptLabel: 'Time–Bandwidth Reciprocity',
    transferCard: {
      id: 'snss4-d1__transfer',
      transferForId: 'snss4-d1',
      kind: 'intuition',
      tag: 'Transfer Check · Time–Bandwidth Squeeze',
      prompt:
        'You stretch a rectangular time pulse to 3× its original duration (T → 3T). What happens to the width of its frequency spectrum?',
      choices: [
        { id: 'a', label: 'It compresses to 1/3 as wide (longer, smoother pulse = narrower bandwidth!)' },
        { id: 'b', label: 'It stretches 3× wider' },
        { id: 'c', label: 'It stays unchanged' },
      ],
      correctId: 'a',
      why: 'Time and frequency are inverse twins: stretching by 3× in time squeezes the spectrum by 1/3 in frequency!',
    },
  },

  'snss4-d2': {
    relatedItemId: 'sns-m11-p5',
    conceptLabel: 'FFT Zero-Padding Length (L + M − 1)',
    transferCard: {
      id: 'snss4-d2__transfer',
      transferForId: 'snss4-d2',
      kind: 'mental-math',
      tag: 'Transfer Check · FFT Zero-Padding',
      prompt:
        'You want linear convolution of a length-10 signal with a length-7 filter via FFT. What is the minimum FFT size N to prevent circular wrap-around?',
      choices: [
        { id: 'a', label: 'N = 10' },
        { id: 'b', label: 'N = 16 (L + M − 1 = 10 + 7 − 1 = 16, which is already a power of 2!)' },
        { id: 'c', label: 'N = 17' },
      ],
      correctId: 'b',
      why: 'L + M − 1 = 10 + 7 − 1 = 16! Any N < 16 wraps the tail back onto the first samples.',
    },
  },

  'snss4-d3': {
    relatedItemId: 'sns-m9-p3',
    conceptLabel: '−3 dB Cutoff = Half Power (0.707 Amplitude)',
    transferCard: {
      id: 'snss4-d3__transfer',
      transferForId: 'snss4-d3',
      kind: 'trap',
      tag: 'Transfer Check · −3 dB Cutoff',
      prompt:
        'A filter drops signal POWER to 50% of its passband value at frequency ω_c. What is the drop in decibels (dB) and the amplitude ratio?',
      choices: [
        { id: 'a', label: '−6 dB and 0.50 amplitude' },
        { id: 'b', label: '−3 dB and 1/√2 ≈ 0.707 amplitude!' },
        { id: 'c', label: '−50 dB and 0.50 amplitude' },
      ],
      correctId: 'b',
      why: '10·log₁₀(0.5) ≈ −3 dB (half power), and because power ∝ amplitude², half power corresponds to amplitude 1/√2 ≈ 0.707!',
    },
  },

  'snss4-d4': {
    relatedItemId: 'sns-m10-t1',
    conceptLabel: 'Time Delay Only Alters Phase',
    transferCard: {
      id: 'snss4-d4__transfer',
      transferForId: 'snss4-d4',
      kind: 'trap',
      tag: 'Transfer Check · Time Delay & Magnitude',
      prompt:
        'A signal is shifted earlier in time: g(t) = x(t + 10). What is the relationship between |G(jω)| and |X(jω)|?',
      choices: [
        { id: 'a', label: '|G(jω)| = |X(jω)| — shifting in time only multiplies by e^(+j10ω), whose magnitude is ALWAYS 1!' },
        { id: 'b', label: '|G(jω)| = 10·|X(jω)|' },
        { id: 'c', label: '|G(jω)| = |X(j(ω + 10))|' },
      ],
      correctId: 'a',
      why: 'A pure time shift never changes frequency amplitudes (|e^(jωt₀)| = 1) — it ONLY adds a linear phase tilt!',
    },
  },

  'snss4-d5': {
    relatedItemId: 'sns-m9-p4',
    conceptLabel: 'Bode Decade Roll-Off (−20 dB/dec per pole)',
    transferCard: {
      id: 'snss4-d5__transfer',
      transferForId: 'snss4-d5',
      kind: 'mental-math',
      tag: 'Transfer Check · Bode Slope',
      prompt:
        'A 2nd-order low-pass filter (two poles at ω_c = 50 rad/s) rolls off at −40 dB/decade above cutoff. Roughly how much does it attenuate ω = 500 rad/s?',
      choices: [
        { id: 'a', label: '−20 dB' },
        { id: 'b', label: '−40 dB (500 is 1 decade above 50 → 1 × −40 dB, or 100× smaller amplitude!)' },
        { id: 'c', label: '−80 dB' },
      ],
      correctId: 'b',
      why: '500 / 50 = 10 (exactly 1 decade). At −40 dB/decade, 1 decade gives −40 dB attenuation!',
    },
  },

  'snss5-d1': {
    relatedItemId: 'sns-m9-p1',
    conceptLabel: 'Transform Domain Selector (FS vs CTFT vs Z)',
    transferCard: {
      id: 'snss5-d1__transfer',
      transferForId: 'snss5-d1',
      kind: 'intuition',
      tag: 'Transfer Check · Pick the Transform',
      prompt:
        'A single non-repeating continuous radar chirp lasts 2 milliseconds and then is zero forever. Which transform gives its continuous frequency spectrum?',
      choices: [
        { id: 'a', label: 'Fourier Series (requires periodic repetition)' },
        { id: 'b', label: 'CTFT (Continuous-Time Fourier Transform — non-periodic continuous pulse → continuous spectrum!)' },
        { id: 'c', label: 'Z-Transform (discrete sequences only)' },
      ],
      correctId: 'b',
      why: 'Continuous + Non-periodic → CTFT! (Continuous + Periodic → Fourier Series; Discrete → DTFT/DFT/Z.)',
    },
  },

  'snss5-d2': {
    relatedItemId: 'sns-m4-t2',
    conceptLabel: 's-Plane to z-Plane Mapping (z = e^(sT))',
    transferCard: {
      id: 'snss5-d2__transfer',
      transferForId: 'snss5-d2',
      kind: 'trap',
      tag: 'Transfer Check · Stability Plane Mapping',
      prompt:
        'Under z = e^(sT), where does the continuous-time imaginary stability boundary (s = jω, Re(s) = 0) map in the discrete z-plane?',
      choices: [
        { id: 'a', label: 'Directly onto the UNIT CIRCLE |z| = 1 (since |e^(jωT)| = 1)!' },
        { id: 'b', label: 'Onto the imaginary z-axis' },
        { id: 'c', label: 'To the origin z = 0' },
      ],
      correctId: 'a',
      why: '|e^(jωT)| = 1 for every ω! That is why the jω-axis in the s-plane wraps directly onto the unit circle |z| = 1 in the z-plane.',
    },
  },

  'snss5-d3': {
    relatedItemId: 'sns-m11-p3',
    conceptLabel: 'Radix-2 FFT Speedup Formula',
    transferCard: {
      id: 'snss5-d3__transfer',
      transferForId: 'snss5-d3',
      kind: 'mental-math',
      tag: 'Transfer Check · FFT Speedup',
      prompt:
        'For N = 256 samples (log₂ 256 = 8), what is the Radix-2 FFT multiplication speedup 2N / log₂ N vs direct DFT?',
      choices: [
        { id: 'a', label: '32× faster' },
        { id: 'b', label: '256× faster' },
        { id: 'c', label: '64× faster (2 × 256 / 8 = 512 / 8 = 64×)' },
      ],
      correctId: 'c',
      why: '4N² / (2N log₂ N) = 2N / log₂ N = 512 / 8 = 64× fewer real multiplications!',
    },
  },

  'snss5-d4': {
    relatedItemId: 'sns-m9-t1',
    conceptLabel: 'Gibbs ~9% Discontinuity Overshoot',
    transferCard: {
      id: 'snss5-d4__transfer',
      transferForId: 'snss5-d4',
      kind: 'intuition',
      tag: 'Transfer Check · Gibbs Ringing',
      prompt:
        'When approximating a discontinuous square wave with N Fourier harmonics, increasing N from 50 to 5,000 makes the Gibbs ringing spike:',
      choices: [
        { id: 'a', label: 'Squeeze much NARROWER toward the jump while keeping the EXACT same ~9% peak overshoot!' },
        { id: 'b', label: 'Disappear completely to 0% overshoot' },
        { id: 'c', label: 'Spread wider across the flat plateau' },
      ],
      correctId: 'a',
      why: 'More harmonics narrow the energy of the ringing, but the peak height right next to any jump discontinuity stays locked at ~9% of the step size!',
    },
  },

  'snss5-d5': {
    relatedItemId: 'sns-m10-p2',
    conceptLabel: 'CTFT Zero-Frequency Area Property',
    transferCard: {
      id: 'snss5-d5__transfer',
      transferForId: 'snss5-d5',
      kind: 'mental-math',
      tag: 'Transfer Check · DC Area Moment',
      prompt:
        'A triangular pulse has base width 6 seconds and peak height 5 (area = ½ × base × height). What is its CTFT at ω = 0, X(j0)?',
      choices: [
        { id: 'a', label: '30 (base × height)' },
        { id: 'b', label: '15 — X(j0) equals total area = ½ × 6 × 5 = 15!' },
        { id: 'c', label: '5 (peak height)' },
      ],
      correctId: 'b',
      why: 'X(j0) = ∫ x(t) dt = area of the triangle = ½(6)(5) = 15. Zero calculus required!',
    },
  },
};
