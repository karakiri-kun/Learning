export interface FadedExampleCheckChoice {
  readonly id: string;
  readonly label: string;
  readonly isCorrect: boolean;
  readonly feedback: string;
}

export interface FadedExampleCheck {
  readonly prompt: string;
  readonly choices: readonly FadedExampleCheckChoice[];
}

export const FADED_EXAMPLE_CHECKS: Readonly<Record<string, FadedExampleCheck>> = {
  'ieee-m1': {
    prompt: 'Your turn before Practice: in 16-bit float (B = 15), what stored exponent E encodes e = +3?',
    choices: [
      {
        id: '12',
        label: '12',
        isCorrect: false,
        feedback: 'That subtracts the bias (15 − 3). Packing adds the bias: E = e + B.',
      },
      {
        id: '18',
        label: '18',
        isCorrect: true,
        feedback: 'Spot on: E = e + B = 3 + 15 = 18 (10010₂).',
      },
      {
        id: '130',
        label: '130',
        isCorrect: false,
        feedback: '130 uses the 32-bit bias (127 + 3). For 16-bit float, B = 15.',
      },
    ],
  },
  'ieee-m2': {
    prompt: 'Your turn before Practice: what single hex digit represents the 4-bit nibble 1100 (12)?',
    choices: [
      {
        id: 'a',
        label: 'A',
        isCorrect: false,
        feedback: 'A stands for 10 (1010₂). Count two more: 10 → A, 11 → B, 12 → C.',
      },
      {
        id: 'c',
        label: 'C',
        isCorrect: true,
        feedback: 'Exact match: 8 + 4 = 12, and hex counts A=10, B=11, C=12.',
      },
      {
        id: 'e',
        label: 'E',
        isCorrect: false,
        feedback: 'E stands for 14 (1110₂). Here only the 8 and 4 switches are ON (12).',
      },
    ],
  },
  'ieee-m3': {
    prompt: 'Your turn before Practice: in binary32, what is the gap ULP(2.0) compared to ULP(1.0) = 2⁻²³?',
    choices: [
      {
        id: '2-22',
        label: '2⁻²² (doubles)',
        isCorrect: true,
        feedback: 'Exact: stepping from e = 0 up to e = 1 doubles the spacing from 2⁻²³ to 2⁻²².',
      },
      {
        id: '2-23',
        label: '2⁻²³ (unchanged)',
        isCorrect: false,
        feedback: 'The fraction still has 23 bits, so each exponent jump stretches the gap by ×2.',
      },
      {
        id: '2-149',
        label: '2⁻¹⁴⁹ (subnormal step)',
        isCorrect: false,
        feedback: '2⁻¹⁴⁹ is only the frozen subnormal step near zero (E = 0), not around 2.0.',
      },
    ],
  },
  'ieee-m4': {
    prompt: 'Your turn before Practice: under Round-to-Nearest-Even, what does the exact tie 4.5 round to?',
    choices: [
      {
        id: '4',
        label: '4 (even LSB)',
        isCorrect: true,
        feedback: 'Exact: 4 is even and 5 is odd, so Ties-to-Even picks 4 to avoid upward drift.',
      },
      {
        id: '5',
        label: '5 (always up)',
        isCorrect: false,
        feedback: 'Always rounding .5 upward biases long sums high; Ties-to-Even breaks exact ties to even.',
      },
      {
        id: '4-5',
        label: '4.5 (stays tie)',
        isCorrect: false,
        feedback: 'When rounding to integers, an exact halfway tie must pick the even integer neighbor (4).',
      },
    ],
  },
  'ieee-m6': {
    prompt: 'Your turn before Practice: why does fma(a, b, c) beat (a * b) + c when a*b nearly cancels c?',
    choices: [
      {
        id: 'single',
        label: 'Rounds once at the very end',
        isCorrect: true,
        feedback: 'Exact: keeping the full unrounded product prevents catastrophic loss before adding c.',
      },
      {
        id: 'double',
        label: 'Rounds twice in opposite directions',
        isCorrect: false,
        feedback: 'Two separate roundings lose low bits permanently instead of canceling cleanly.',
      },
      {
        id: 'ignore-c',
        label: 'Skips adding c when small',
        isCorrect: false,
        feedback: 'Dropping c would hide the residual entirely; FMA preserves every bit through the sum.',
      },
    ],
  },
  'prob-m1': {
    prompt: 'Your turn before Practice: in a 100-person rare test (1 sick caught + 5 healthy false alarms), what is P(Sick | +)?',
    choices: [
      {
        id: '1-6',
        label: '1 / 6 (≈ 16.7%)',
        isCorrect: true,
        feedback: 'Exact match: zoom into the 6 positive alerts — only 1 of them is actually sick.',
      },
      {
        id: '1-100',
        label: '1 / 100 (1%)',
        isCorrect: false,
        feedback: '1/100 is the prior before seeing the positive test. Conditioning discards the 94 negative people.',
      },
      {
        id: '5-6',
        label: '5 / 6 (≈ 83.3%)',
        isCorrect: false,
        feedback: '5/6 is the false-alarm share P(Healthy | +), not the true-positive share P(Sick | +).',
      },
    ],
  },
  'prob-m2': {
    prompt: 'Your turn before Practice: if E[X] = 3 and E[X²] = 13, what is Var(X)?',
    choices: [
      {
        id: '4',
        label: '4 (13 − 3²)',
        isCorrect: true,
        feedback: 'Exact: Var(X) = E[X²] − (E[X])² = 13 − 9 = 4.',
      },
      {
        id: '10',
        label: '10 (13 − 3)',
        isCorrect: false,
        feedback: 'Remember to square E[X]: subtract 3² = 9, not 3.',
      },
      {
        id: '22',
        label: '22 (13 + 3²)',
        isCorrect: false,
        feedback: 'Variance subtracts (E[X])² rather than adding it — spread is always smaller than E[X²].',
      },
    ],
  },
  'prob-m4': {
    prompt: 'Your turn before Practice: for T ~ Exp(λ), you already waited 4 min with no event. What equals P(T > 7 | T > 4)?',
    choices: [
      {
        id: 'gt3',
        label: 'P(T > 3) = e^(−3λ)',
        isCorrect: true,
        feedback: 'Memorylessness cancels the first 4 min cleanly, leaving only the extra 7 − 4 = 3 min.',
      },
      {
        id: 'gt7',
        label: 'P(T > 7) = e^(−7λ)',
        isCorrect: false,
        feedback: 'That ignores the conditioning event T > 4; divide by e^(−4λ) first.',
      },
      {
        id: 'gt11',
        label: 'P(T > 11) = e^(−11λ)',
        isCorrect: false,
        feedback: 'Adding 7 + 4 double-counts the wait instead of subtracting the 4 min already elapsed.',
      },
    ],
  },
  'prob-m6': {
    prompt: 'Your turn before Practice: for X ~ N(50, 10²), what is the Z-score of X = 70?',
    choices: [
      {
        id: 'z2',
        label: '+2.0',
        isCorrect: true,
        feedback: 'Exact: Z = (70 − 50) / 10 = +2.0 standard deviations above the mean.',
      },
      {
        id: 'z02',
        label: '+0.2',
        isCorrect: false,
        feedback: 'That divided by variance σ² = 100 instead of standard deviation σ = 10.',
      },
      {
        id: 'z-2',
        label: '−2.0',
        isCorrect: false,
        feedback: '70 sits above μ = 50, so X − μ is positive (+20), giving Z = +2.0.',
      },
    ],
  },
  'prob-m9': {
    prompt: 'Your turn before Practice: when n grows from 25 to 100 (4× larger), how does Standard Error σ/√n change?',
    choices: [
      {
        id: 'half',
        label: 'Cuts in half (÷ 2)',
        isCorrect: true,
        feedback: 'Exact: √4 = 2, so quadrupling sample size only halves standard error.',
      },
      {
        id: 'quarter',
        label: 'Drops 4× (÷ 4)',
        isCorrect: false,
        feedback: 'Variance drops 4×, so standard error (square root of variance) drops by √4 = 2×.',
      },
      {
        id: 'double',
        label: 'Doubles (× 2)',
        isCorrect: false,
        feedback: 'More independent samples shrink wobble around the true mean, never widen it.',
      },
    ],
  },
  'la-m1': {
    prompt: 'Your turn before Practice: what is the dot product of v = [2, 1] and w = [−1, 2], and what angle does it reveal?',
    choices: [
      {
        id: '4-acute',
        label: '4 (Acute < 90°)',
        isCorrect: false,
        feedback: 'Check the sign on the first pair: 2 × (−1) = −2, not +2.',
      },
      {
        id: '0-ortho',
        label: '0 (Orthogonal 90°)',
        isCorrect: true,
        feedback: 'Exact match: 2·(−1) + 1·2 = −2 + 2 = 0, so the two arrows meet at a crisp 90° angle.',
      },
      {
        id: '-4-obtuse',
        label: '−4 (Obtuse > 90°)',
        isCorrect: false,
        feedback: 'You subtracted the second pair instead of adding: −2 + (+2) cancels cleanly to 0.',
      },
    ],
  },
  'la-m3': {
    prompt: 'Your turn before Practice: if aᵀb = 6, ‖a‖ = 4, and ‖b‖ = 3, what is cos θ?',
    choices: [
      {
        id: '0-5',
        label: '0.5 (60°)',
        isCorrect: true,
        feedback: 'Exact: cos θ = (aᵀb)/(‖a‖·‖b‖) = 6 / (4 × 3) = 6 / 12 = 0.5.',
      },
      {
        id: '1-5',
        label: '1.5',
        isCorrect: false,
        feedback: 'Dividing by only ‖a‖ = 4 breaks Cauchy–Schwarz — cosine can never exceed 1.0.',
      },
      {
        id: '0-86',
        label: '6 / 7 (≈ 0.86)',
        isCorrect: false,
        feedback: 'Multiply the two lengths (4 × 3 = 12), do not add them (4 + 3 = 7).',
      },
    ],
  },
  'la-m7': {
    prompt: 'Your turn before Practice: once A = Q R is factored, which clean system solves least squares for x̂?',
    choices: [
      {
        id: 'rx-qtb',
        label: 'R x̂ = Qᵀ b',
        isCorrect: true,
        feedback: 'Exact: QᵀQ = I drops right out, leaving a fast, stable upper-triangular back-substitution.',
      },
      {
        id: 'qx-rtb',
        label: 'Q x̂ = Rᵀ b',
        isCorrect: false,
        feedback: 'Multiply Q R x̂ ≈ b on the left by Qᵀ (not Rᵀ) to turn QᵀQ into I.',
      },
      {
        id: 'rx-qb',
        label: 'R x̂ = Q b',
        isCorrect: false,
        feedback: 'Remember the transpose on Qᵀ b so the inner product projects b onto the columns of Q.',
      },
    ],
  },
  'la-m10': {
    prompt: 'Your turn before Practice: in the KKT system [[2AᵀA, Cᵀ], [C, 0]] [x; z] = [2Aᵀb; d], what does the bottom row enforce?',
    choices: [
      {
        id: 'cxd',
        label: 'Exact constraint C x = d',
        isCorrect: true,
        feedback: 'Exact: C·x + 0·z = d locks the solution strictly onto the allowed equality line.',
      },
      {
        id: 'z0',
        label: 'Multiplier z = 0',
        isCorrect: false,
        feedback: 'The zero sits in the bottom-right matrix block so z is free to enforce C x = d.',
      },
      {
        id: 'min-x',
        label: 'Least-squares residual = 0',
        isCorrect: false,
        feedback: 'With extra equations, Ax − b usually stays nonzero; the bottom row strictly enforces C x = d.',
      },
    ],
  },
  'sns-m1': {
    prompt: 'Your turn before Practice: if a pulse peak sits at t = 0 with height 1, where does the peak move in y(t) = 2·x(t − 1)?',
    choices: [
      {
        id: 't1-h2',
        label: 't = +1 s, height 2',
        isCorrect: true,
        feedback: 'Spot on: t − 1 = 0 solves to t = +1 s (delayed right), and multiplying by 2 doubles the height.',
      },
      {
        id: 't-1-h2',
        label: 't = −1 s, height 2',
        isCorrect: false,
        feedback: 't = −1 shifts left (advances in time). Set the inside equal to zero: t − 1 = 0 ⇒ t = +1 s.',
      },
      {
        id: 't1-h1',
        label: 't = +1 s, height 1',
        isCorrect: false,
        feedback: 'Good delay to t = +1 s, but remember the outside ×2 gain doubles the vertical peak height.',
      },
    ],
  },
  'sns-m5': {
    prompt: 'Your turn before Practice: a causal discrete filter has poles at z = 0.4 and z = −0.9. What is its ROC and stability?',
    choices: [
      {
        id: 'gt09-stable',
        label: '|z| > 0.9 · BIBO Stable',
        isCorrect: true,
        feedback: 'Exact: causal ROC sits outside |p_max| = 0.9, and since 1 > 0.9, the unit circle lies inside.',
      },
      {
        id: 'lt04-stable',
        label: '|z| < 0.4 · Causal & Stable',
        isCorrect: false,
        feedback: 'An interior disk is anti-causal and does not even contain the unit circle |z| = 1.',
      },
      {
        id: 'gt09-unst',
        label: '|z| > 0.9 · Unstable',
        isCorrect: false,
        feedback: 'Check |p_max|: 0.9 < 1, so the unit circle |z| = 1 sits safely inside |z| > 0.9.',
      },
    ],
  },
  'sns-m6': {
    prompt: 'Your turn before Practice: a signal peaks at f_max = 6 kHz. What minimum sampling rate avoids aliasing?',
    choices: [
      {
        id: 'gt12',
        label: 'Strictly above 12 kHz',
        isCorrect: true,
        feedback: 'Exact: Nyquist requires f_s > 2·f_max = 2 × 6 kHz = 12 kHz.',
      },
      {
        id: '6k',
        label: '6 kHz (equal to f_max)',
        isCorrect: false,
        feedback: 'Sampling once per cycle misses the wave oscillation completely and aliases down to DC.',
      },
      {
        id: '3k',
        label: '3 kHz (half of f_max)',
        isCorrect: false,
        feedback: 'You halved instead of doubling — Nyquist doubles f_max so every cycle gets > 2 dots.',
      },
    ],
  },
  'sns-m8': {
    prompt: 'Your turn before Practice: if x[n] has length 4 and h[n] has length 3, how many samples are in x * h?',
    choices: [
      {
        id: '6',
        label: '6 samples (4 + 3 − 1)',
        isCorrect: true,
        feedback: 'Exact: discrete convolution length is always Lₓ + Lₕ − 1 = 4 + 3 − 1 = 6.',
      },
      {
        id: '7',
        label: '7 samples (4 + 3)',
        isCorrect: false,
        feedback: 'Subtract 1 because the very first overlap shares index 0 rather than stacking end-to-end.',
      },
      {
        id: '12',
        label: '12 samples (4 × 3)',
        isCorrect: false,
        feedback: 'Add the two lengths and subtract 1 — multiplying counts pairs, not output shifts.',
      },
    ],
  },
  'em-m1': {
    prompt: 'Your turn before Practice: given R1 = [2 1 | 5] and R2 = [4 3 | 11], what row remains after R2 ← R2 − 2·R1?',
    choices: [
      {
        id: '0-1-1',
        label: '[0  1 | 1]',
        isCorrect: true,
        feedback: 'Clean elimination: [4, 3 | 11] − [4, 2 | 10] = [0, 1 | 1], so y = 1 pops right out.',
      },
      {
        id: '0-1-6',
        label: '[0  1 | 6]',
        isCorrect: false,
        feedback: 'Remember to apply −2·R1 to the right-hand side too: 11 − 2·5 = 1, not 11 − 5.',
      },
      {
        id: '0-2-1',
        label: '[0  2 | 1]',
        isCorrect: false,
        feedback: 'Check the y entry: 3 − 2·1 = 1, leaving [0  1 | 1].',
      },
    ],
  },
  'em-m2': {
    prompt: 'Your turn before Practice: for A x = b with det(A) = 4 and det(A₁) = 12, what is x₁ by Cramer’s rule?',
    choices: [
      {
        id: '3',
        label: 'x₁ = 3 (12 / 4)',
        isCorrect: true,
        feedback: 'Exact: x₁ = det(A₁) / det(A) = 12 / 4 = 3.',
      },
      {
        id: '1-3',
        label: 'x₁ = 1/3 (4 / 12)',
        isCorrect: false,
        feedback: 'Put the swapped determinant on top: x₁ = det(A₁) / det(A), not inverted.',
      },
      {
        id: '48',
        label: 'x₁ = 48 (12 × 4)',
        isCorrect: false,
        feedback: 'Divide by det(A) = 4 to remove the area stretch factor instead of multiplying.',
      },
    ],
  },
  'em-m6': {
    prompt: 'Your turn before Practice: a 2×2 matrix has trace 9 and determinant 14. What are its eigenvalues?',
    choices: [
      {
        id: '7-2',
        label: 'λ = 7 and λ = 2',
        isCorrect: true,
        feedback: 'Exact: 7 + 2 = 9 (matches trace) and 7 × 2 = 14 (matches determinant).',
      },
      {
        id: '6-3',
        label: 'λ = 6 and λ = 3',
        isCorrect: false,
        feedback: '6 + 3 = 9 matches trace, yet 6 × 3 = 18 ≠ 14 fails the determinant check.',
      },
      {
        id: '14-1',
        label: 'λ = 14 and λ = 1',
        isCorrect: false,
        feedback: '14 × 1 = 14 matches determinant, yet 14 + 1 = 15 ≠ 9 misses the trace.',
      },
    ],
  },
  'em-m12': {
    prompt: 'Your turn before Practice: you need the outward flux of F across a sealed closed cube. Which theorem converts it directly?',
    choices: [
      {
        id: 'gauss',
        label: 'Gauss Divergence: ∭ (∇·F) dV',
        isCorrect: true,
        feedback: 'Exact: sealed 3D shells turn outward flux into the triple integral of divergence inside.',
      },
      {
        id: 'stokes',
        label: 'Stokes: ∬ (∇×F)·dS',
        isCorrect: false,
        feedback: 'Stokes pairs an open surface with its boundary loop rim, not a closed shell’s outward flux.',
      },
      {
        id: 'green',
        label: 'Green’s Theorem: ∬ (Qₓ − Pᵧ) dA',
        isCorrect: false,
        feedback: 'Green’s theorem only applies to flat 2D loops in the plane, not 3D closed cubes.',
      },
    ],
  },
  'mp-m1': {
    prompt: 'Your turn before Practice: which memory block keeps Wi-Fi credentials and calibration offsets safe after a power loss?',
    choices: [
      {
        id: 'sram',
        label: 'SRAM (volatile RAM)',
        isCorrect: false,
        feedback: 'SRAM is fast working memory for live buffers, so it wipes completely clean the moment power drops.',
      },
      {
        id: 'flash',
        label: 'Flash / NVS',
        isCorrect: true,
        feedback: 'Spot on: Flash / NVS is non-volatile, preserving firmware and calibration data across power cycles.',
      },
      {
        id: 'ulp',
        label: 'ULP coprocessor',
        isCorrect: false,
        feedback: 'The ULP coprocessor is a low-power helper CPU that monitors pins during sleep, not persistent storage.',
      },
    ],
  },
  'mp-m2': {
    prompt: 'Your turn before Practice: which C write sets ONLY GPIO pin 4 HIGH without disturbing any other pin on PORT?',
    choices: [
      {
        id: 'or-mask',
        label: 'PORT |= (1 << 4)',
        isCorrect: true,
        feedback: 'Exact: bitwise OR with 0x10 flips bit 4 ON while every 0 bit leaves neighbors untouched.',
      },
      {
        id: 'assign',
        label: 'PORT = (1 << 4)',
        isCorrect: false,
        feedback: 'Plain assignment overwrites all 7 neighboring pins with 0, shutting off unrelated hardware.',
      },
      {
        id: 'and-mask',
        label: 'PORT &= (1 << 4)',
        isCorrect: false,
        feedback: 'ANDing with 0x10 clears every neighbor bit while never even setting bit 4 to 1 if it was 0.',
      },
    ],
  },
  'mp-m4': {
    prompt: 'Your turn before Practice: for a 10-bit ADC (0..1023) with V_ref = 5 V, what raw code represents 2.5 V?',
    choices: [
      {
        id: '512',
        label: '≈ 512 (mid-scale)',
        isCorrect: true,
        feedback: 'Exact: 2.5 V is half of 5 V, landing right at midpoint 512 / 1023.',
      },
      {
        id: '1023',
        label: '1023 (full scale)',
        isCorrect: false,
        feedback: '1023 corresponds to the full 5.0 V ceiling, not the 2.5 V midpoint.',
      },
      {
        id: '256',
        label: '256 (quarter scale)',
        isCorrect: false,
        feedback: '256 represents ~1.25 V (a quarter of 5 V). Mid-scale 2.5 V maps to ≈ 512.',
      },
    ],
  },
  'mp-m5': {
    prompt: 'Your turn before Practice: why must a flag written inside an ISR and read in loop() be declared volatile?',
    choices: [
      {
        id: 'reread',
        label: 'Stops compiler from caching stale value',
        isCorrect: true,
        feedback: 'Exact: volatile forces the CPU to re-read live RAM on every check so ISR updates are never missed.',
      },
      {
        id: 'faster',
        label: 'Makes the interrupt run twice as fast',
        isCorrect: false,
        feedback: 'volatile actually skips register caching to guarantee freshness — correctness over speed.',
      },
      {
        id: 'flash',
        label: 'Stores the variable safely in Flash',
        isCorrect: false,
        feedback: 'volatile lives in SRAM; non-volatile Flash is for saving data across power loss.',
      },
    ],
  },
};
