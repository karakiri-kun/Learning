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
};

export function getFadedExampleCheck(moduleId: string): FadedExampleCheck | null {
  return FADED_EXAMPLE_CHECKS[moduleId] ?? null;
}
