import type { DecodedIeee754 } from '../../utils/visualizers/ieee754Bits';

export type IeeeFieldRole = 'sign' | 'exp' | 'frac';

export interface IeeeWorkedPresetSpec {
  readonly presetId: string;
  readonly buttonLabel: string;
  readonly matchHex: string;
  readonly matchLabel: string;
}

export interface LiveIeeeEquationTelemetry {
  readonly signFactor: string;
  readonly expFactor: string;
  readonly sigFactor: string;
  readonly expSummary: string;
  readonly fracSummary: string;
  readonly reactionNote: string | null;
}

const IEEE_ROLE_MAP_BY_MODULE: Readonly<Record<string, readonly IeeeFieldRole[]>> = {
  'ieee-m1': ['sign', 'exp', 'frac'],
  'ieee-m2': ['frac', 'frac', 'frac'],
  'ieee-m3': ['frac', 'frac', 'exp'],
  'ieee-m4': ['frac', 'exp', 'frac'],
};

const IEEE_WORKED_PRESET_BY_MODULE: Readonly<Record<string, IeeeWorkedPresetSpec>> = {
  'ieee-m1': {
    presetId: 'six',
    buttonLabel: 'Load 6.0 into Bit-Flipper',
    matchHex: '0x40C00000',
    matchLabel: 'Bit-Flipper matched 6.0 (E = 129, 1 + f = 1.5)',
  },
  'ieee-m2': {
    presetId: 'point-one',
    buttonLabel: 'Load 0.1 into Bit-Flipper',
    matchHex: '0x3DCCCCCD',
    matchLabel: 'Bit-Flipper loaded 0.1 (~0.10000000149...)',
  },
  'ieee-m3': {
    presetId: 'min-sub',
    buttonLabel: 'Load Min Subnormal',
    matchHex: '0x00000001',
    matchLabel: 'Bit-Flipper loaded E = 0 subnormal',
  },
  'ieee-m4': {
    presetId: 'qnan',
    buttonLabel: 'Load qNaN into Bit-Flipper',
    matchHex: '0x7FC00000',
    matchLabel: 'Bit-Flipper loaded E = 255 quiet NaN',
  },
};

export function getModuleInitialPresetId(moduleId: string): string {
  switch (moduleId) {
    case 'ieee-m1':
      return 'one';
    case 'ieee-m2':
      return 'point-one';
    case 'ieee-m3':
      return 'min-norm';
    case 'ieee-m4':
      return 'qnan';
    default:
      return 'one';
  }
}

export function resolveModuleWorkedPreset(moduleId: string): IeeeWorkedPresetSpec | null {
  return IEEE_WORKED_PRESET_BY_MODULE[moduleId] ?? null;
}

export function inferVariableFieldRole(
  moduleId: string,
  index: number
): IeeeFieldRole | null {
  const roles = IEEE_ROLE_MAP_BY_MODULE[moduleId];
  if (!roles || roles.length === 0) return null;
  return roles[index] ?? roles[0];
}

export function findVariableIndexForRole(
  moduleId: string,
  role: IeeeFieldRole
): number {
  const roles = IEEE_ROLE_MAP_BY_MODULE[moduleId];
  if (!roles) return 0;
  const idx = roles.indexOf(role);
  return idx >= 0 ? idx : 0;
}

function formatSignificandShort(decoded: DecodedIeee754): string {
  const maxExp = (1 << decoded.expBitCount) - 1;
  if (decoded.exponentRaw === maxExp) {
    return decoded.fractionBits === 0n ? 'f = 0 (±∞)' : 'f ≠ 0 (NaN)';
  }
  const leading = decoded.exponentRaw === 0 ? 0 : 1;
  if (decoded.fractionBits === 0n) {
    return leading === 1 ? '1' : '0';
  }
  // Exact short decimal when trailing bits after the top 6 fractional bits are all zero
  const lowShift = BigInt(Math.max(0, decoded.fracBitCount - 6));
  if ((decoded.fractionBits & ((1n << lowShift) - 1n)) === 0n) {
    const topSix = Number(decoded.fractionBits >> lowShift);
    const val = leading + topSix / 64;
    return Number.isInteger(val) ? `${val}` : String(val);
  }
  const binPrefix = decoded.fractionBits
    .toString(2)
    .padStart(decoded.fracBitCount, '0')
    .slice(0, 6);
  return `${leading}.${binPrefix}…₂`;
}

export function describeLiveIeeeTelemetry(
  decoded: DecodedIeee754,
  lastRole: IeeeFieldRole | null
): LiveIeeeEquationTelemetry {
  const maxExp = (1 << decoded.expBitCount) - 1;
  const signFactor = decoded.sign === 1 ? '(−1)¹' : '(−1)⁰';
  const sigFactor = formatSignificandShort(decoded);

  let expFactor: string;
  let expSummary: string;
  if (decoded.exponentRaw === maxExp) {
    expFactor = `E = ${maxExp}`;
    expSummary = `E = ${maxExp} (special all-1s band)`;
  } else if (decoded.exponentRaw === 0) {
    expFactor = `2^(${1 - decoded.bias})`;
    expSummary = `E = 0 → fixed e = ${1 - decoded.bias}`;
  } else {
    const signedExp =
      decoded.unbiasedExponent >= 0
        ? `+${decoded.unbiasedExponent}`
        : `${decoded.unbiasedExponent}`;
    expFactor = `2^(${decoded.exponentRaw}−${decoded.bias})`;
    expSummary = `E = ${decoded.exponentRaw} → e = ${signedExp}`;
  }

  const fracSummary =
    decoded.exponentRaw === maxExp
      ? decoded.fractionBits === 0n
        ? 'fraction = 0 → Infinity'
        : 'fraction ≠ 0 → NaN payload'
      : decoded.exponentRaw === 0
        ? `subnormal 0 + f = ${sigFactor}`
        : `normal 1 + f = ${sigFactor}`;

  let reactionNote: string | null = null;
  if (lastRole === 'sign') {
    reactionNote =
      decoded.sign === 1
        ? 'Sign bit s = 1 flipped the entire value negative.'
        : 'Sign bit s = 0 restored a positive sign (+1).';
  } else if (lastRole === 'exp') {
    reactionNote =
      decoded.exponentRaw === maxExp
        ? `Exponent hit max E = ${maxExp}: leaves finite numbers for ±∞ / NaN.`
        : decoded.exponentRaw === 0
          ? `Exponent dropped to E = 0: hidden leading 1 disabled (subnormal/zero).`
          : `Exponent E = ${decoded.exponentRaw} scales magnitude by 2^(${decoded.unbiasedExponent >= 0 ? `+${decoded.unbiasedExponent}` : decoded.unbiasedExponent}).`;
  } else if (lastRole === 'frac') {
    reactionNote =
      decoded.exponentRaw === maxExp
        ? `Fraction payload modified: controls whether bits mean Infinity or NaN.`
        : `Fraction adjusted inside this 2^e binade (ULP step ${decoded.ulpDisplay}).`;
  }

  return {
    signFactor,
    expFactor,
    sigFactor,
    expSummary,
    fracSummary,
    reactionNote,
  };
}

export function getIeeeBitCellClass(options: {
  role: IeeeFieldRole;
  value: 0 | 1;
  highlightField: IeeeFieldRole | null;
  problemFocused: boolean;
}): string {
  const { role, value, highlightField, problemFocused } = options;
  const spotlightMatched = highlightField === role;
  const spotlightDimmed = highlightField !== null && highlightField !== role;
  const spotlightClass = spotlightMatched
    ? role === 'sign'
      ? 'ring-2 ring-rose-300/80 scale-[1.03]'
      : role === 'exp'
        ? 'ring-2 ring-amber-300/80 scale-[1.03]'
        : 'ring-2 ring-sky-300/80 scale-[1.03]'
    : spotlightDimmed
      ? 'opacity-45'
      : problemFocused
        ? 'ring-1 ring-white/25'
        : '';
  if (role === 'sign') {
    return `${spotlightClass} ${
      value === 1
        ? 'bg-rose-500/35 text-rose-100 border-rose-400/70'
        : 'bg-rose-500/10 text-rose-300/75 border-rose-500/30 hover:bg-rose-500/20'
    }`;
  }
  if (role === 'exp') {
    return `${spotlightClass} ${
      value === 1
        ? 'bg-amber-500/30 text-amber-100 border-amber-400/70'
        : 'bg-amber-500/10 text-amber-300/75 border-amber-500/30 hover:bg-amber-500/20'
    }`;
  }
  return `${spotlightClass} ${
    value === 1
      ? 'bg-sky-500/30 text-sky-100 border-sky-400/70'
      : 'bg-sky-500/10 text-sky-300/75 border-sky-500/30 hover:bg-sky-500/20'
  }`;
}

export function stripDirectionalVisualCue(prompt: string): string {
  return prompt
    .replace(/\s+below(?=[.,!?]|\s+(?:to|and|until|for|\(|in)\b)/g, '')
    .replace(/\s+below$/g, '');
}
