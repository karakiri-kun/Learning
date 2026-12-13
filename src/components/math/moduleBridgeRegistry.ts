import type { LessonChapterSpec } from '../../utils/math/foundationsEngine.ts';

export interface ModuleBridgeCheck {
  readonly prompt: string;
  readonly choices: readonly string[];
  readonly correctIndex: number;
  readonly ahaText: string;
}

export interface ModuleBridgeSpec {
  readonly chapterId: 'prereq-recall' | 'bridge';
  readonly moduleId: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly headline: string;
  readonly subtitle: string;
  readonly fromPrior: string;
  readonly toNewIdea: string;
  readonly anchorTable?: {
    readonly title: string;
    readonly headers: readonly string[];
    readonly rows: readonly (readonly string[])[];
  };
  readonly quickCheck: ModuleBridgeCheck;
}

/**
 * Lightweight 60-second warm-up bridges for Module 2+ transitions where a course
 * pivots to a new representation, domain, or notation.
 */
export const MODULE_BRIDGE_REGISTRY: readonly ModuleBridgeSpec[] = [
  {
    chapterId: 'bridge',
    moduleId: 'ieee-m2',
    label: 'Hex ↔ 3-Field Bridge',
    shortLabel: 'Hex Bridge',
    headline: 'How 8 Hex Digits Slice Across Sign, Exponent, and Fraction',
    subtitle:
      'In Topic 1 you saw 1 | 8 | 23 bits in three chambers. In memory dumps, those same 32 bits are grouped into eight 4-bit hex nibbles.',
    fromPrior: 'Topic 1: 1 sign bit + 8 biased-exponent bits + 23 fraction bits = 32 bits total.',
    toNewIdea: 'Hex groups every 4 bits (a nibble), so nibble 0 holds 1 sign bit + the top 3 exponent bits, and nibble 2 holds the last exponent bit + top 3 fraction bits.',
    quickCheck: {
      prompt: 'For 0xC0000000 (first nibble C = 1100₂), what is the sign bit?',
      choices: ['1 (negative — the very first bit of C = 1100₂)', '0 (positive)', '12 (the full hex value of C)'],
      correctIndex: 0,
      ahaText: 'Exactly! Bit 31 (the leftmost bit of the first hex nibble) is always the sign bit: 0–7 → positive, 8–F → negative.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'prob-m2',
    label: 'Outcome → Number Bridge',
    shortLabel: 'RV Bridge',
    headline: 'Turning Outcomes Into Numbers (Random Variables)',
    subtitle:
      'Topic 1 assigned probabilities to events like "Rain" or "Heads". Topic 2 maps each outcome to a number X so we can compute averages E[X] and spread Var(X).',
    fromPrior: 'Topic 1: Events A, B have probabilities P(A) between 0 and 1.',
    toNewIdea: 'A Random Variable X simply attaches a numeric score to each outcome; PMF P_X(x) lists the probability of each number, and CDF F_X(x) sums all probabilities ≤ x.',
    quickCheck: {
      prompt: 'If X = number of Heads in 2 fair coin flips, what is P_X(1)?',
      choices: ['1/4 (only HT)', '1/2 (both HT and TH give X = 1)', '1/3 (three values 0, 1, 2)'],
      correctIndex: 1,
      ahaText: 'Right! Multiple outcomes (HT and TH) can map to the same value X = 1, so we add their probabilities: 1/4 + 1/4 = 1/2.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'prob-m4',
    label: 'Bars → Smooth Area Bridge',
    shortLabel: 'PDF Bridge',
    headline: 'Why Probability Becomes Area Instead of Bar Height',
    subtitle:
      'For discrete counts (Topic 3), each value has a bar height P(X = k). For continuous measurements (time, voltage), any single exact point has 0 width — so probability is shaded area.',
    fromPrior: 'Topic 3: Discrete PMF bars sum to 1 (Σ P(X = k) = 1).',
    toNewIdea: 'Continuous PDF f(x) is density (height per unit width): total area ∫ f(x) dx = 1, and f(x) can even exceed 1 on narrow intervals (like Uniform on [0, 0.25] with height 4)!',
    quickCheck: {
      prompt: 'For Uniform(0, 0.25), what is the constant PDF height f(x) so total area = 1?',
      choices: ['0.25', '1.0', '4.0 (width 0.25 × height 4 = area 1)'],
      correctIndex: 2,
      ahaText: 'Yes! Density f(x) is NOT a probability — area (width × height) is. That is why f(x) > 1 is completely legal as long as total area = 1.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'la-m4',
    label: 'Vectors → Matrix Bridge',
    shortLabel: 'Matrix Bridge',
    headline: 'A Matrix Product Ax Is Just a Linear Combination of Columns',
    subtitle:
      'Topics 1–3 worked with single vectors. A matrix A simply packs several column vectors side-by-side so y = Ax mixes those columns using weights x.',
    fromPrior: 'Topics 1–3: Stacking scaled vectors a·u + b·v and dot products aᵀb.',
    toNewIdea: 'Multiplying matrix A by vector x computes x₁·col₁(A) + x₂·col₂(A) + … (or equivalently, each entry y_i is the dot product of row i of A with x).',
    quickCheck: {
      prompt: 'If A has columns [1, 0] and [0, 2], what is A·[3, 5]?',
      choices: ['[3, 10] (3·[1,0] + 5·[0,2])', '[3, 5]', '[8, 2]'],
      correctIndex: 0,
      ahaText: 'Clean! Seeing Ax as a weighted blend of A’s columns makes rotations, graph incidence, and convolution much easier to read.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'la-m7',
    label: 'Overdetermined Bridge',
    shortLabel: 'LS Bridge',
    headline: 'What To Do When 3 Equations Have Only 2 Unknowns',
    subtitle:
      'Real sensor data has more measurements than unknowns (m > n), so no exact x solves Ax = b. Least Squares picks x̂ that minimizes the squared residual ‖Ax − b‖².',
    fromPrior: 'Topics 4–6: Exact matrix outputs y = Ax.',
    toNewIdea: 'When Ax = b has no exact solution, the closest fit x̂ makes the error vector r = Ax̂ − b strictly perpendicular to every column of A: Aᵀ(Ax̂ − b) = 0.',
    quickCheck: {
      prompt: 'At the Least Squares optimum x̂, what is the dot product between every column of A and the residual r = Ax̂ − b?',
      choices: ['0 (the error is perpendicular to the column space)', '1 (unit length)', 'Equal to ‖b‖²'],
      correctIndex: 0,
      ahaText: 'Spot on! Aᵀr = 0 immediately rearranges into the Normal Equations (AᵀA)x̂ = Aᵀb.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'sns-m3',
    label: 'Delay → Pole Bridge',
    shortLabel: 'Pole Bridge',
    headline: 'How a 1-Sample Delay Turns Feedback Into a Pole',
    subtitle:
      'Topic 2 tested system properties on input/output formulas. Topic 3 introduces the right-shift delay operator ℛ (where ℛ{x[n]} = x[n−1]) so feedback equations become algebra.',
    fromPrior: 'Topic 2: Difference equations like y[n] = x[n] + p₀ y[n−1].',
    toNewIdea: 'Writing y[n−1] as ℛy[n] turns y = x + p₀ℛy into H(ℛ) = 1/(1 − p₀ℛ), whose impulse response is the geometric mode h[n] = p₀^n u[n]!',
    quickCheck: {
      prompt: 'For causal feedback y[n] = x[n] + p₀ y[n−1], when does h[n] = p₀^n u[n] decay to 0 (BIBO stable)?',
      choices: ['When |p₀| < 1 (pole inside the unit circle)', 'When p₀ > 1', 'Only when p₀ = 1'],
      correctIndex: 0,
      ahaText: 'Exactly! |p₀| < 1 shrinks every step, |p₀| = 1 stays constant, and |p₀| > 1 blows up.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'mp-m3',
    label: 'Logic vs Power Bridge',
    shortLabel: 'Driver Bridge',
    headline: 'Why a GPIO Pin Is a Signal — Not a Power Supply',
    subtitle:
      'Topic 2 flipped 0/1 register bits on GPIO pins. Topic 3 connects those tiny 3.3 V / 20–40 mA pins to real-world LEDs, relays, and motors without frying the MCU.',
    fromPrior: 'Topic 2: Setting DDRx/PORTx bits drives a pin HIGH (3.3 V or 5 V) or LOW (0 V).',
    toNewIdea: 'GPIO pins safely drive only ~20–40 mA. LEDs need a series resistor R = (V_GPIO − V_F)/I_LED, while heavy relays/motors use a BJT/MOSFET or H-Bridge switch + flyback diode.',
    quickCheck: {
      prompt: 'Why can’t an ESP32 GPIO pin (max ~40 mA) directly power a 12 V / 80 mA relay coil?',
      choices: [
        'Both voltage (12 V > 3.3 V) and current (80 mA > 40 mA) exceed pin limits — plus inductive kickback',
        'GPIO pins only output AC voltage',
        'Relays require I²C serial packets',
      ],
      correctIndex: 0,
      ahaText: 'Right! A tiny GPIO base current switches a BJT/MOSFET that handles the heavy 12 V coil current, and a flyback diode absorbs L·di/dt.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'mp-m7',
    label: 'z⁻¹ = x_prev Bridge',
    shortLabel: 'Bilinear Bridge',
    headline: 'How Laplace H(s) Becomes 1 Line of C Code (z⁻¹ = x_prev)',
    subtitle:
      'In embedded DSP, z⁻¹ is not abstract math — it simply means "the previous sample stored in a C variable x_prev". The Bilinear Transform turns continuous s into (2/T_s)(1−z⁻¹)/(1+z⁻¹).',
    fromPrior: 'Continuous RC low-pass filter H(s) = ω_c / (s + ω_c) and discrete sample period T_s = 1 / f_s.',
    toNewIdea: 'Define α = ω_c·T_s/2. Substituting the Bilinear rule gives b₀ = α/(1+α) and y[n] = b₀(x[n] + x[n−1]) − a₁y[n−1] — literally 1 line of C firmware!',
    quickCheck: {
      prompt: 'In an embedded C filter loop running every T_s seconds, what does z⁻¹·x[n] mean?',
      choices: [
        'The previous input sample x[n−1] saved in a variable x_prev',
        '1 divided by the current ADC voltage',
        'The derivative of x[n] with respect to frequency',
      ],
      correctIndex: 0,
      ahaText: 'Spot on! z⁻¹ is just a 1-sample memory register (x_prev), turning transfer functions directly into real-time C code.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'mp-m8',
    label: 'FSM → FreeRTOS Bridge',
    shortLabel: 'RTOS Bridge',
    headline: 'From a Single Loop to Preemptive Tasks (RMS & Mutexes)',
    subtitle:
      'Topic 7 ran one non-blocking FSM loop. Topic 8 lets FreeRTOS automatically pause a slower task whenever a higher-priority (shorter-period) task wakes up.',
    fromPrior: 'Topic 7: Single super-loop polling flags and tick counters.',
    toNewIdea: 'Each periodic task has execution time C_i and period T_i. Total CPU load U = Σ C_i/T_i repeats every Hyperperiod H = LCM(T_i); use Mutexes for shared resources and FromISR APIs inside interrupts.',
    quickCheck: {
      prompt: 'Under Rate-Monotonic Scheduling (RMS), which periodic task gets higher priority?',
      choices: [
        'The task with the SHORTER period T_i (runs more frequently)',
        'The task with the LARGER execution time C_i',
        'Whichever task was created last in setup()',
      ],
      correctIndex: 0,
      ahaText: 'Right! Shorter period = higher rate = higher RMS priority, guaranteed schedulable for 2 tasks when U ≤ 0.828.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'prob-m8',
    label: 'Scalar → 2×2 Matrix Bridge',
    shortLabel: 'Matrix Bridge',
    headline: 'Why Random Vectors Pack Variances Into a Matrix C_X',
    subtitle:
      'Topic 6 computed Cov(X, Y) for two scalar variables. Topic 8 stacks variables into a vector X = [X₁, X₂]ᵀ so every variance and covariance sits in one symmetric table C_X.',
    fromPrior: 'Topic 6: Var(a₁X₁ + a₂X₂) = a₁²Var(X₁) + 2a₁a₂Cov(X₁,X₂) + a₂²Var(X₂).',
    toNewIdea: 'That exact 3-term expansion equals the compact quadratic form aᵀ C_X a, where C_X has variances on the diagonal and Cov(X_i, X_j) off the diagonal!',
    anchorTable: {
      title: '2×2 Covariance Matrix C_X',
      headers: ['Entry', 'Meaning', 'Property'],
      rows: [
        ['C₁₁, C₂₂ (diagonal)', 'Var(X₁), Var(X₂)', 'Always ≥ 0'],
        ['C₁₂ = C₂₁ (off-diag)', 'Cov(X₁, X₂)', 'Symmetric (C = Cᵀ)'],
        ['aᵀ C_X a', 'Var(aᵀX)', 'Always ≥ 0 (PSD)'],
      ],
    },
    quickCheck: {
      prompt: 'If X₁ and X₂ are uncorrelated, what do the off-diagonal entries C₁₂ and C₂₁ of C_X equal?',
      choices: ['0 (so C_X is a diagonal matrix)', '1', 'Var(X₁) + Var(X₂)'],
      correctIndex: 0,
      ahaText: 'Exactly! Uncorrelated components make C_X diagonal, and aᵀC_Xa collapses to a₁²Var(X₁) + a₂²Var(X₂).',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'sns-m1',
    label: 'Even/Odd & cosh Warm-Up',
    shortLabel: 'Symmetry Warm-Up',
    headline: 'Splitting Any Signal Into Even + Odd (and Where cosh Comes From)',
    subtitle:
      'Before Problem 1 combines exponentials with cosines, see the 2-line recipe for even/odd decomposition and why (e^u + e^(-u))/2 is written cosh(u).',
    fromPrior: 'Time reversal flips x(t) across t = 0 to produce x(−t).',
    toNewIdea: 'Any signal splits uniquely into x_e(t) = ½[x(t) + x(−t)] (mirror-symmetric) and x_o(t) = ½[x(t) − x(−t)] (anti-symmetric). For exponentials, ½(e^(at) + e^(-at)) is literally cosh(at)!',
    quickCheck: {
      prompt: 'For x(t) = e^(−2t), what is its even part x_e(t) = ½[e^(−2t) + e^(+2t)]?',
      choices: ['cosh(2t)', 'sinh(2t)', '0'],
      correctIndex: 0,
      ahaText: 'Yes! Because cos(t) is already even, multiplying e^(−2t)·cos(t) gives even part cosh(2t)·cos(t) immediately.',
    },
  },
  {
    chapterId: 'bridge',
    moduleId: 'sns-m11',
    label: '2×2 Fourier Anchor Matrix',
    shortLabel: 'Fourier Map',
    headline: 'How FS, CTFT, DTFT, and DFT Fit Into One 2×2 Grid',
    subtitle:
      'Before computing N-point DFT twiddle factors W_N and FFT butterfly costs, anchor all four Fourier transforms by two simple questions: Continuous vs Discrete, and Periodic vs Aperiodic.',
    fromPrior: 'Modules 9–10: Continuous-time Fourier Series (FS) and Continuous-Time Fourier Transform (CTFT).',
    toNewIdea: 'Sampling in time makes the spectrum periodic (DTFT); sampling in frequency makes time periodic (DFT) — which is why linear convolution needs zero-padding to N ≥ L + M − 1.',
    anchorTable: {
      title: 'The 4 Fourier Representations',
      headers: ['Time Domain', 'Periodic Time → Discrete Freq', 'Aperiodic Time → Continuous Freq'],
      rows: [
        ['Continuous Time x(t)', 'Fourier Series (FS, Mod 9)', 'CTFT X(jω) (Mod 10)'],
        ['Discrete Time x[n]', 'DFT / FFT X[k] (Mod 11)', 'DTFT X(e^{jΩ}) (Mod 11)'],
      ],
    },
    quickCheck: {
      prompt: 'To compute linear convolution of lengths L = 4 and M = 3 via N-point DFT/FFT without circular wrap-around, what is the minimum N?',
      choices: ['N = 6 (L + M − 1 = 4 + 3 − 1)', 'N = 4 (max(L, M))', 'N = 7 (L + M)'],
      correctIndex: 0,
      ahaText: 'Spot on! Linear convolution has length L + M − 1, so zero-padding both sequences to N ≥ L + M − 1 prevents circular aliasing.',
    },
  },
];

export function getModuleBridgeChapters(moduleId: string): readonly LessonChapterSpec[] {
  return MODULE_BRIDGE_REGISTRY.filter((b) => b.moduleId === moduleId).map((b) => ({
    id: b.chapterId,
    label: b.label,
    shortLabel: b.shortLabel,
    headline: b.headline,
    subtitle: b.subtitle,
    nextCtaLabel: 'Continue to Lab',
  }));
}

export function getModuleBridgeSpec(
  moduleId: string,
  chapterId: 'prereq-recall' | 'bridge'
): ModuleBridgeSpec | null {
  return MODULE_BRIDGE_REGISTRY.find((b) => b.moduleId === moduleId && b.chapterId === chapterId) ?? null;
}
