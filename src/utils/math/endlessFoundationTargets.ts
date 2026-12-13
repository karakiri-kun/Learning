import { createSeededRng } from '../seededPrimitives.ts';
import {
  decodeBinaryFraction,
  decodeHexByte,
  decodeUint8Binary,
  type BinarySciMissionState,
} from './foundationsEngine.ts';
import type { FoundationMissionSpec } from '../../hooks/useFoundationMission.ts';

/**
 * Procedural "Endless Target" generators unlocked after a learner completes
 * the curated ground-zero intro missions in MathFoundationsStage.
 */

export function generateEndlessBinaryMission(seed: number): FoundationMissionSpec<number> {
  const rng = createSeededRng(seed * 37 + 11);
  const target = rng.int(3, 250);
  const decoded = decodeUint8Binary(target);
  return {
    prompt: `Endless Target: Flip switches to build decimal ${target} in 8-bit binary.`,
    ahaText: `${target} = ${decoded.groupedBinary}₂ (${decoded.activeWeights.join(' + ')}).`,
    revealValue: target,
    check: (v) => v === target,
  };
}

export function generateEndlessFractionMission(seed: number): FoundationMissionSpec<number> {
  const rng = createSeededRng(seed * 41 + 19);
  // Pick a clean 4-bit binary fraction k/16 (mask in top 4 of 6 bits: bit5=1/2, bit4=1/4, bit3=1/8, bit2=1/16)
  const sixteenths = rng.int(1, 15);
  const mask = sixteenths << 2;
  const decoded = decodeBinaryFraction(mask);
  const decimalStr = decoded.value.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
  return {
    prompt: `Endless Target: Combine ½, ¼, ⅛, and ¹⁄₁₆ switches to match ${decimalStr} exactly.`,
    ahaText: `${decimalStr} = ${sixteenths}/16 — exact in binary because its denominator is a power of 2!`,
    revealValue: mask,
    check: (m) => Math.abs(decodeBinaryFraction(m).value - decoded.value) < 1e-6,
  };
}

export function generateEndlessHexMission(seed: number): FoundationMissionSpec<number> {
  const rng = createSeededRng(seed * 53 + 7);
  const target = rng.int(0x11, 0xfe);
  const decoded = decodeHexByte(target);
  return {
    prompt: `Endless Target: Set the left (×16) and right (×1) 4-bit groups to spell ${decoded.hexCode} (decimal ${target}).`,
    ahaText: `${decoded.hexCode} = ${decoded.high.hexChar} (${decoded.high.value}) × 16 + ${decoded.low.hexChar} (${decoded.low.value}) × 1 = ${target}.`,
    revealValue: target,
    check: (v) => v === target,
  };
}

export function generateEndlessProbChanceMission(seed: number): FoundationMissionSpec<number> {
  const rng = createSeededRng(seed * 29 + 3);
  const target = rng.int(1, 9);
  const pct = target * 10;
  return {
    prompt: `Endless Target: Set the green marbles to make a ${pct}% (${(target / 10).toFixed(1)}) chance.`,
    ahaText: `${target} out of 10 marbles = ${(target / 10).toFixed(1)} = ${pct}%, leaving ${100 - pct}% complement.`,
    revealValue: target,
    check: (count) => count === target,
  };
}

export function generateEndlessLaCombineMission(
  seed: number
): FoundationMissionSpec<{ a: number; b: number }> {
  const rng = createSeededRng(seed * 61 + 13);
  const a = rng.pick([-2, -1, 1, 2, 3]);
  const b = rng.pick([-2, -1, 1, 2, 3]);
  // Base vectors in LaCombineLab are u = [2, 1] and v = [-1, 2] -> target = a*u + b*v
  const tx = 2 * a - b;
  const ty = a + 2 * b;
  return {
    prompt: `Endless Target: Adjust a and b to land on [${tx}, ${ty}] using a·[2, 1] + b·[−1, 2].`,
    ahaText: `a = ${a}, b = ${b} lands squarely on [${tx}, ${ty}] by stacking your two scaled arrows tip-to-tail.`,
    revealValue: { a, b },
    check: ({ a: ca, b: cb }) => 2 * ca - cb === tx && ca + 2 * cb === ty,
  };
}

export function generateEndlessSnsShiftMission(
  seed: number
): FoundationMissionSpec<{ shift: number; reversed: boolean }> {
  const rng = createSeededRng(seed * 47 + 5);
  const shift = rng.pick([-3, -2, -1, 1, 2, 3]);
  const reversed = rng.next() > 0.5;
  const dir = shift > 0 ? `${shift}s later (right)` : `${Math.abs(shift)}s earlier (left)`;
  return {
    prompt: `Endless Target: Slide the wave ${dir} with Reverse Time ${reversed ? 'ON' : 'OFF'}.`,
    ahaText: `Matched shift = ${shift > 0 ? `+${shift}` : shift} with Reverse Time ${reversed ? 'ON' : 'OFF'}.`,
    revealValue: { shift, reversed },
    check: ({ shift: s, reversed: r }) => s === shift && r === reversed,
  };
}

export function generateEndlessSci2Mission(
  seed: number
): FoundationMissionSpec<BinarySciMissionState> {
  const rng = createSeededRng(seed * 67 + 23);
  const exp = rng.pick([-3, -2, -1, 1, 2, 3]);
  const fracMask = rng.int(1, 7);
  const frac = ((fracMask >> 2) & 1) * 0.5 + ((fracMask >> 1) & 1) * 0.25 + (fracMask & 1) * 0.125;
  const sig = 1 + frac;
  const val = Number((sig * Math.pow(2, exp)).toFixed(6));
  return {
    prompt: `Endless Target: Build ${val} = ${sig} × 2^(${exp >= 0 ? `+${exp}` : exp}) using the hidden 1, fraction switches, and exponent e.`,
    ahaText: `${val} = ${sig} × 2^(${exp >= 0 ? `+${exp}` : exp}) with stored biased exponent E = ${exp + 127}.`,
    revealValue: { fracMask, exp },
    check: (v) => v.fracMask === fracMask && v.exp === exp,
  };
}
