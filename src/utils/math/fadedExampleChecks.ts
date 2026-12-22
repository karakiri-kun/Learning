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

const FADED_EXAMPLE_CHECKS: Readonly<Record<string, FadedExampleCheck>> = {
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
};

export function getFadedExampleCheck(moduleId: string): FadedExampleCheck | null {
  return FADED_EXAMPLE_CHECKS[moduleId] ?? null;
}
