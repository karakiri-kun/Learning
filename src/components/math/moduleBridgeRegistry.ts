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
