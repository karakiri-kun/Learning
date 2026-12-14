import type { FoundationMission } from './foundationsEngine.ts';

export interface EmRowOpsState {
  readonly row2Multiplier: number; // -3..3
  readonly rhsBottom: number; // -4..4
}

export const INITIAL_EM_ROW_OPS: EmRowOpsState = {
  row2Multiplier: 0,
  rhsBottom: 2,
};

export const EM_ROW_OPS_MISSIONS: readonly FoundationMission<EmRowOpsState>[] = [
  {
    id: 'em-obe-eliminate',
    prompt: 'Set the Row-2 elimination multiplier k so R₂ + k·R₁ clears the first entry (2 + k·1 = 0).',
    ahaText: 'k = −2 turns [2, 5, 1 | 7] into [0, 1, 3 | 1] without changing the intersection of the planes!',
    revealValue: { row2Multiplier: -2, rhsBottom: 2 },
    check: (s) => s.row2Multiplier === -2,
  },
  {
    id: 'em-obe-inconsistent',
    prompt: 'Now keep k = −2 and change the bottom constant c from 2 to 5 to see an inconsistent [0 0 0 | c − 2] row.',
    ahaText: 'When [0 0 0 | 3] appears, 0 = 3 is impossible — proving the system is consistent ONLY when c = 2!',
    revealValue: { row2Multiplier: -2, rhsBottom: 5 },
    check: (s) => s.row2Multiplier === -2 && s.rhsBottom === 5,
  },
];

export function generateEndlessEmRowOpsMission(seed: number): FoundationMission<EmRowOpsState> {
  const kOptions = [-3, -2, -1, 1, 2, 3];
  const k = kOptions[Math.abs(seed) % kOptions.length];
  const targetC = 2;
  return {
    id: `em-obe-endless-${seed}`,
    prompt: `Set the elimination multiplier k = ${k} and restore consistency c = ${targetC}.`,
    ahaText: `With k = ${k} and c = ${targetC}, the bottom row balances cleanly to [0 0 0 | 0].`,
    revealValue: { row2Multiplier: k, rhsBottom: targetC },
    check: (s) => s.row2Multiplier === k && s.rhsBottom === targetC,
  };
}
