export type IeeeFieldRole = 'sign' | 'exp' | 'frac';

export interface IeeeWorkedPresetSpec {
  readonly presetId: string;
  readonly buttonLabel: string;
  readonly matchHex: string;
  readonly matchLabel: string;
}

const IEEE_WORKED_PRESET_BY_MODULE: Readonly<Record<string, IeeeWorkedPresetSpec>> = {
  'ieee-m1': {
    presetId: 'neg-six-five',
    buttonLabel: 'Load −6.5 into Bit-Flipper',
    matchHex: '0xC0D00000',
    matchLabel: 'Bit-Flipper matched −6.5 (s = 1, E = 129, 1 + f = 1.625)',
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
      return 'neg-six-five';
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
