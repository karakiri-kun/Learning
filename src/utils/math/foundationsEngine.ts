import { getNonIeeeTopic1FoundationChapters } from './courseFoundationLabs';

export type FoundationsChapterId = `found-${string}`;

export type LessonChapterId =
  | FoundationsChapterId
  | 'prereq-recall'
  | 'bridge'
  | 'lab'
  | 'formula'
  | 'example';

export interface LessonChapterSpec {
  readonly id: LessonChapterId;
  readonly label: string;
  readonly shortLabel: string;
  readonly headline: string;
  readonly subtitle: string;
  readonly nextCtaLabel: string | null;
}

export interface BinarySwitchBit {
  readonly index: number; // 7 (128) down to 0 (1)
  readonly exponent: number; // 7 down to 0 (2^exponent === weight)
  readonly weight: number;
  readonly value: 0 | 1;
}

export interface BinaryBreakdown {
  readonly value: number;
  readonly bits: readonly BinarySwitchBit[];
  readonly binaryString: string;
  readonly groupedBinary: string;
  readonly activeWeights: readonly number[];
  readonly decimalPlaces: readonly { readonly place: number; readonly digit: number }[];
}

export interface FractionSwitchBit {
  readonly index: number; // 1 (1/2) .. 6 (1/64)
  readonly exponent: number; // -1 .. -6 (2^exponent === decimalValue)
  readonly denominator: number;
  readonly label: string;
  readonly decimalValue: number;
  readonly value: 0 | 1;
}

export interface FractionBreakdown {
  readonly mask: number; // 6-bit mask: bit 5 = 1/2, bit 0 = 1/64
  readonly bits: readonly FractionSwitchBit[];
  readonly value: number;
  readonly binaryString: string;
  readonly activeTerms: readonly string[];
  readonly pctWidth: number;
}

export interface HexNibbleView {
  readonly value: number; // 0..15
  readonly hexChar: string;
  readonly bits: readonly { readonly weight: number; readonly bitIndex: number; readonly value: 0 | 1 }[];
}

export interface HexByteBreakdown {
  readonly byteValue: number; // 0..255
  readonly hexCode: string; // e.g. 0x4C
  readonly high: HexNibbleView;
  readonly low: HexNibbleView;
}

export interface FoundationMission<TState> {
  readonly id: string;
  readonly prompt: string;
  readonly ahaText: string;
  readonly revealValue: TState;
  readonly check: (state: TState) => boolean;
}

const FRAC_LABELS = ['½', '¼', '⅛', '¹⁄₁₆', '¹⁄₃₂', '¹⁄₆₄'] as const;

export const HEX_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'A', 'B', 'C', 'D', 'E', 'F'] as const;

export function decodeUint8Binary(raw: number): BinaryBreakdown {
  const value = ((Math.trunc(raw) % 256) + 256) % 256;
  const bits: BinarySwitchBit[] = [];
  const activeWeights: number[] = [];

  for (let i = 7; i >= 0; i -= 1) {
    const weight = 1 << i;
    const bitVal: 0 | 1 = (value & weight) !== 0 ? 1 : 0;
    bits.push({ index: i, exponent: i, weight, value: bitVal });
    if (bitVal === 1) activeWeights.push(weight);
  }

  const binaryString = bits.map((b) => String(b.value)).join('');
  const groupedBinary = `${binaryString.slice(0, 4)} ${binaryString.slice(4)}`;

  const hundreds = Math.floor(value / 100);
  const tens = Math.floor((value % 100) / 10);
  const ones = value % 10;

  return {
    value,
    bits,
    binaryString,
    groupedBinary,
    activeWeights,
    decimalPlaces: [
      { place: 100, digit: hundreds },
      { place: 10, digit: tens },
      { place: 1, digit: ones },
    ],
  };
}

export function toggleUint8Bit(value: number, bitIndex: number): number {
  const clamped = ((Math.trunc(value) % 256) + 256) % 256;
  return clamped ^ (1 << bitIndex);
}

export function stepUint8(value: number, delta: number): number {
  return (((Math.trunc(value) + delta) % 256) + 256) % 256;
}

export function decodeBinaryFraction(rawMask: number): FractionBreakdown {
  const mask = ((Math.trunc(rawMask) % 64) + 64) % 64;
  const bits: FractionSwitchBit[] = [];
  const activeTerms: string[] = [];
  let sum = 0;

  for (let offset = 0; offset < 6; offset += 1) {
    const shift = 5 - offset;
    const denominator = 1 << (offset + 1);
    const decimalValue = 1 / denominator;
    const bitVal: 0 | 1 = (mask & (1 << shift)) !== 0 ? 1 : 0;
    const label = FRAC_LABELS[offset];
    bits.push({
      index: offset + 1,
      exponent: -(offset + 1),
      denominator,
      label,
      decimalValue,
      value: bitVal,
    });
    if (bitVal === 1) {
      sum += decimalValue;
      activeTerms.push(label);
    }
  }

  const binaryString = `0.${bits.map((b) => String(b.value)).join('')}`;
  return {
    mask,
    bits,
    value: sum,
    binaryString,
    activeTerms,
    pctWidth: Math.min(100, Math.max(0, sum * 100)),
  };
}

export function toggleFractionBit(mask: number, oneBasedIndex: number): number {
  const shift = 6 - oneBasedIndex;
  if (shift < 0 || shift > 5) return mask;
  return (mask & 0x3f) ^ (1 << shift);
}

function buildNibbleView(nibbleVal: number, baseBitIndex: number): HexNibbleView {
  const v = nibbleVal & 0xf;
  const bits = [3, 2, 1, 0].map((pos) => ({
    weight: 1 << pos,
    bitIndex: baseBitIndex + pos,
    value: ((v >> pos) & 1) as 0 | 1,
  }));
  return {
    value: v,
    hexChar: HEX_DIGITS[v],
    bits,
  };
}

export function decodeHexByte(raw: number): HexByteBreakdown {
  const byteValue = ((Math.trunc(raw) % 256) + 256) % 256;
  const highVal = (byteValue >> 4) & 0xf;
  const lowVal = byteValue & 0xf;
  return {
    byteValue,
    hexCode: `0x${HEX_DIGITS[highVal]}${HEX_DIGITS[lowVal]}`,
    high: buildNibbleView(highVal, 4),
    low: buildNibbleView(lowVal, 0),
  };
}

export const BINARY_FOUNDATION_MISSIONS: readonly FoundationMission<number>[] = [
  {
    id: 'bits-make-5',
    prompt: 'Flip the switches to make 5 (try lighting 4 and 1). Later we will light 4 + 2 = 6 for our target −6.5.',
    ahaText: '4 + 1 = 5 — in binary that is 0000 0101. Every bit is just an ON/OFF switch for a power of 2.',
    revealValue: 5,
    check: (v) => v === 5,
  },
  {
    id: 'bits-make-13',
    prompt: 'Now build 13 using the switches.',
    ahaText: '8 + 4 + 1 = 13! These 8 bits are called a byte (an unsigned 8-bit integer, 0–255), with one unique pattern per number.',
    revealValue: 13,
    check: (v) => v === 13,
  },
  {
    id: 'bits-carry-8',
    prompt: 'Set the switches to 7 (4+2+1), then tap +1 to reach 8 and watch binary carry over.',
    ahaText: 'Just like 9 → 10 in decimal, 0111 + 1 rolls every 1 back to 0 and triggers a binary carry into the 8s column!',
    revealValue: 8,
    check: (v) => v === 8,
  },
];

export const FRACTION_FOUNDATION_MISSIONS: readonly FoundationMission<number>[] = [
  {
    id: 'frac-make-075',
    prompt: 'Turn on the ½ and ¼ switches to build 0.75 (0.5 alone gives the fraction half of our target 6.5).',
    ahaText: '½ + ¼ = 0.75 (0.11₂ in binary) — fractions with power-of-2 denominators are called dyadic fractions and land with zero error.',
    revealValue: 0b110000, // 0.5 + 0.25 = 0.75
    check: (mask) => Math.abs(decodeBinaryFraction(mask).value - 0.75) < 1e-9,
  },
  {
    id: 'frac-chase-01',
    prompt: 'Now try to land as close to 0.10 as possible (hint: turn on ¹⁄₁₆ and ¹⁄₃₂).',
    ahaText: '¹⁄₁₆ + ¹⁄₃₂ = 0.09375 — still 0.00625 shy of 0.10! Just like 1/3 repeats in base 10, 1/10 is a repeating binary fraction (5 never divides a power of 2), leaving a tiny representation error.',
    revealValue: 0b000110, // 1/16 + 1/32 = 0.09375
    check: (mask) => {
      const v = decodeBinaryFraction(mask).value;
      return Math.abs(v - 0.1) <= 0.01 && v > 0;
    },
  },
];

export const HEX_FOUNDATION_MISSIONS: readonly FoundationMission<number>[] = [
  {
    id: 'hex-make-a',
    prompt: 'Set the right 4-bit group to 10 (8 + 2) and see what Hex digit replaces 10.',
    ahaText: 'Past 9, hexadecimal (base-16) switches to letters A–F (10–15) so every 4-bit nibble fits in 1 character.',
    revealValue: 0x0a,
    check: (v) => (v & 0xf) === 10,
  },
  {
    id: 'hex-make-f',
    prompt: 'Turn all 4 right-side switches ON (8 + 4 + 2 + 1 = 15).',
    ahaText: '1111 in binary = 15 in decimal = F in Hex — the largest value 4 bits can hold.',
    revealValue: 0x0f,
    check: (v) => (v & 0xf) === 15,
  },
  {
    id: 'hex-make-4c',
    prompt: 'Set the left group to 4 and the right group to C (12) to spell 0x4C.',
    ahaText: '4C is 2 hex digits = 8 bits = 1 byte (2 nibbles). Now you are ready to inspect real 32-bit IEEE 754 floating-point rows!',
    revealValue: 0x4c,
    check: (v) => v === 0x4c,
  },
];

export interface BinarySciMissionState {
  readonly fracMask: number;
  readonly exp: number;
  readonly slideStep?: number;
}

export const SCI2_FOUNDATION_MISSIONS: readonly {
  readonly id: string;
  readonly prompt: string;
  readonly ahaText: string;
  readonly revealValue: BinarySciMissionState;
  readonly check: (value: BinarySciMissionState) => boolean;
}[] = [
  {
    id: 'sci2-normalize-65',
    prompt: 'Slide the binary point left on 6.5 = 110.1₂ until only a single 1 sits left of the dot.',
    ahaText: '6.5 = 110.1₂ becomes 1.101₂ × 2². Because binary only has 0 and 1, every normalized number starts with "1." — so hardware gets that leading 1 for free!',
    revealValue: { fracMask: 4, exp: 2, slideStep: 2 },
    check: (v) => (v.slideStep ?? 0) === 2,
  },
  {
    id: 'sci2-neg-scale',
    prompt: 'Turn ON +½ (so 1.5) and step exponent e down to −2 to shrink it below 1 (1.5 × 2⁻² = 0.375).',
    ahaText: 'Negative exponents shrink numbers below 1 — you can zoom way down without changing the leading 1.5!',
    revealValue: { fracMask: 4, exp: -2, slideStep: 2 },
    check: (v) => v.exp === -2 && v.fracMask === 4,
  },
  {
    id: 'sci2-zoom-scale',
    prompt: 'Now step exponent e up to +2 (keeping +½ ON) to zoom 1.5 × 2² straight up to 6.0.',
    ahaText: 'Every +1 step in exponent e doubles the value (2² = 4× zoom). Next chapter shows how hardware stores negative and positive e using centered bias!',
    revealValue: { fracMask: 4, exp: 2, slideStep: 2 },
    check: (v) => v.exp === 2 && v.fracMask === 4,
  },
];

export interface LessonChapterPlan {
  readonly chapters: readonly LessonChapterSpec[];
  readonly defaultChapterId: LessonChapterId;
  readonly hasFoundations: boolean;
}

/**
 * Builds the calm, unrushed chapter sequence for a math topic lesson.
 * Topic 1 of IEEE 754 starts from true ground-zero (Bits & Binary -> Binary Fractions ->
 * Normalize & Zoom -> Normal & Bias -> Put It Together) before introducing 32-bit floating-point;
 * Topic 1 of other math courses starts with a zero-prerequisite visual primer before the course visualizer.
 */
export function resolveLessonChapterPlan(params: {
  moduleId: string;
  moduleNumber: number;
  moduleTitle: string;
  moduleShortTitle: string;
  coreIdea: string;
  isIeee: boolean;
  doneCount: number;
  foundationChapters?: readonly LessonChapterSpec[];
  bridgeChapters?: readonly LessonChapterSpec[];
}): LessonChapterPlan {
  const {
    moduleId,
    moduleNumber,
    moduleTitle,
    coreIdea,
    isIeee,
    doneCount,
    foundationChapters: providedFoundations,
    bridgeChapters: providedBridges,
  } = params;

  const buildIeeeTail = (): LessonChapterSpec[] => [
    {
      id: 'lab',
      label: 'Floating-Point Lab',
      shortLabel: 'Float Lab',
      headline: 'Packing Huge and Tiny Numbers Into One Row',
      subtitle:
        'Now assemble sign (+/−), biased exponent (E = e + 127), and hidden-1 fraction into one 32-bit IEEE 754 row — one chamber at a time.',
      nextCtaLabel: 'Continue',
    },
    {
      id: 'formula',
      label: 'Formula & Pieces',
      shortLabel: 'Formula',
      headline: 'Putting It Into One Formula',
      subtitle:
        'Every switch you just moved has a matching symbol below. Tap any symbol to see its role.',
      nextCtaLabel: 'Continue',
    },
    {
      id: 'example',
      label: 'Worked Example',
      shortLabel: 'Example',
      headline: 'Try One Together',
      subtitle:
        'Predict the result of one full example, then reveal how each piece fits together.',
      nextCtaLabel: null,
    },
  ];

  const buildStandardTail = (withFoundations: boolean): LessonChapterSpec[] => {
    const isGerman = moduleId.startsWith('ger-');
    const labLabel = isIeee ? 'Float Lab' : isGerman ? 'Clause Lab' : 'Interactive Lab';
    return [
      {
        id: 'lab',
        label: labLabel,
        shortLabel: labLabel,
        headline: moduleTitle,
        subtitle: coreIdea,
        nextCtaLabel: 'Continue',
      },
      {
        id: 'formula',
        label: isGerman ? 'Grammar Pattern' : 'Formula & Symbols',
        shortLabel: isGerman ? 'Pattern' : 'Formula',
        headline: isGerman ? 'Putting It Into One Grammar Pattern' : 'Putting It Into One Formula',
        subtitle: withFoundations
          ? isGerman
            ? 'Every German clue you just explored boils down to the reading rule below. Tap any piece to inspect it.'
            : 'Every slider and visual you just explored translates cleanly into these symbols. Tap any piece to inspect it.'
          : isGerman
            ? 'See how the clause slots from the lab combine into one reliable reading rule.'
            : 'See how the moving pieces from the lab fit into the exact mathematical relationship.',
        nextCtaLabel: 'Continue',
      },
      {
        id: 'example',
        label: 'Worked Example',
        shortLabel: 'Example',
        headline: 'Try One Together',
        subtitle: withFoundations
          ? 'Predict the result of one clean example, then reveal the step-by-step breakdown.'
          : 'Walk through one complete calculation step by step so the pattern feels natural.',
        nextCtaLabel: null,
      },
    ];
  };

  if (providedFoundations && providedFoundations.length > 0) {
    const tail = moduleId === 'ieee-m1' ? buildIeeeTail() : buildStandardTail(true);
    const bridges = providedBridges ?? [];
    const chapters: LessonChapterSpec[] = [...providedFoundations, ...bridges, ...tail];
    return {
      chapters,
      defaultChapterId: doneCount > 0 ? 'lab' : providedFoundations[0].id,
      hasFoundations: true,
    };
  }

  if (moduleId === 'ieee-m1') {
    const ieeeFoundations: LessonChapterSpec[] = [
      {
        id: 'found-bits',
        label: 'Bits & Binary',
        shortLabel: 'Bits & Binary',
        headline: 'How Computers Count With Switches',
        subtitle:
          'Everyday numbers use decimal (base-10). Inside a computer, each ON/OFF wire is called a bit, so columns double in binary (base-2).',
        nextCtaLabel: 'Continue',
      },
      {
        id: 'found-fractions',
        label: 'Binary Fractions',
        shortLabel: 'Fractions',
        headline: 'Counting Between Zero and One',
        subtitle:
          'Moving right of the binary point (the base-2 dot) splits each column in half: ½, ¼, ⅛, and so on. Flip the switches below to build fractions piece by piece.',
        nextCtaLabel: 'Continue',
      },
      {
        id: 'found-sci2',
        label: 'Normalize & Zoom',
        shortLabel: 'Normalize',
        headline: 'How Computers Normalize and Scale Numbers',
        subtitle:
          'You built whole numbers and fractions separately. Slide the dot on 6.5 = 110.1₂ to see the hidden leading "1.", then see how the exponent e zooms values smaller or larger.',
        nextCtaLabel: 'Continue',
      },
      {
        id: 'found-normal-bias',
        label: 'Normal & Bias',
        shortLabel: 'Normal & Bias',
        headline: 'How Normal Numbers, Bias, and Big Values Work',
        subtitle:
          'Walk through four small visual steps: count the colored bit boxes, see which two codes are set aside, slide zero to the middle, and flip switches to find the biggest normal number.',
        nextCtaLabel: 'Continue',
      },
    ];
    return {
      chapters: [...ieeeFoundations, ...(providedBridges ?? []), ...buildIeeeTail()],
      defaultChapterId: doneCount > 0 ? 'lab' : 'found-bits',
      hasFoundations: true,
    };
  }

  const nonIeeeFoundations =
    moduleNumber === 1 ? getNonIeeeTopic1FoundationChapters(moduleId) : null;

  if (nonIeeeFoundations && nonIeeeFoundations.length > 0) {
    return {
      chapters: [...nonIeeeFoundations, ...(providedBridges ?? []), ...buildStandardTail(true)],
      defaultChapterId: doneCount > 0 ? 'lab' : nonIeeeFoundations[0].id,
      hasFoundations: true,
    };
  }

  if (providedBridges && providedBridges.length > 0) {
    return {
      chapters: [...providedBridges, ...buildStandardTail(true)],
      defaultChapterId: doneCount > 0 ? 'lab' : providedBridges[0].id,
      hasFoundations: true,
    };
  }

  return {
    chapters: buildStandardTail(false),
    defaultChapterId: 'lab',
    hasFoundations: false,
  };
}
