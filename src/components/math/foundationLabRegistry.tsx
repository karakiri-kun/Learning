import type { ComponentType } from 'react';
import {
  LA_COMBINE_MISSIONS, PROB_CHANCE_MISSIONS, PROB_COMBINE_MISSIONS, SNS_SHIFT_MISSIONS,
  type WeatherMissionState,
} from '../../utils/math/courseFoundationLabs.ts';
import {
  BINARY_FOUNDATION_MISSIONS, decodeBinaryFraction, FRACTION_FOUNDATION_MISSIONS,
  HEX_FOUNDATION_MISSIONS, SCI2_FOUNDATION_MISSIONS,
  type BinarySciMissionState, type FoundationMission, type FoundationsChapterId, type LessonChapterSpec,
} from '../../utils/math/foundationsEngine.ts';
import {
  generateEndlessBinaryMission, generateEndlessFractionMission, generateEndlessHexMission,
  generateEndlessLaCombineMission, generateEndlessProbChanceMission,
  generateEndlessSci2Mission, generateEndlessSnsShiftMission,
} from '../../utils/math/endlessFoundationTargets.ts';
import type {
  FoundationMissionController,
  FoundationMissionSpec,
} from '../../hooks/useFoundationMission.ts';
import {
  LaCombineLab,
  ProbChanceLab,
  ProbCombineLab,
  SnsShiftLab,
} from './BeginnerFoundationsLabs.tsx';
import { BinaryFoundationsLab } from './BinaryFoundationsLab.tsx';
import { BinarySciFoundationsLab } from './BinarySciFoundationsLab.tsx';
import { MpBitmaskFoundationsLab } from './MpBitmaskFoundationsLab.tsx';
import { EmRowOpsFoundationsLab } from './EmRowOpsFoundationsLab.tsx';
import {
  EM_ROW_OPS_MISSIONS,
  generateEndlessEmRowOpsMission,
  INITIAL_EM_ROW_OPS,
  type EmRowOpsState,
} from '../../utils/math/emFoundationMissions.ts';
import { FractionFoundationsLab } from './FractionFoundationsLab.tsx';
import { HexFoundationsLab } from './HexFoundationsLab.tsx';
import {
  INITIAL_NORMAL_BIAS_STATE,
  NORMAL_BIAS_CHAPTER_SPEC,
  NORMAL_BIAS_FOUNDATION_MISSIONS,
  NormalBiasFoundationsLab,
  type NormalBiasMissionState,
} from './NormalBiasFoundationsLab.tsx';

export interface FoundationLabComponentProps<TState> {
  readonly ctrl: FoundationMissionController<TState>;
  readonly moduleId: string;
}

export interface FoundationLabRegistryEntry<TState = unknown> {
  readonly id: FoundationsChapterId;
  readonly moduleId: string;
  readonly order: number;
  readonly chapterSpec: LessonChapterSpec;
  readonly initialValue: TState;
  readonly missions: readonly FoundationMission<TState>[];
  readonly generateEndless?: (seed: number) => FoundationMissionSpec<TState>;
  readonly completeText: string;
  readonly Component: ComponentType<FoundationLabComponentProps<TState>>;
}

export interface FoundationPrimerRegistryEntry {
  readonly id: 'found-primer';
  readonly moduleId: string;
  readonly order: number;
  readonly chapterSpec: LessonChapterSpec;
}

function defineFoundationLab<TState>(
  entry: FoundationLabRegistryEntry<TState>
): FoundationLabRegistryEntry<unknown> {
  return entry as unknown as FoundationLabRegistryEntry<unknown>;
}

const INITIAL_WEATHER: WeatherMissionState = {
  filterMode: 'overview',
  overlapCount: 3,
};
const INITIAL_LA = { a: 1, b: 0 };
const INITIAL_SNS = { shift: 0, reversed: false };

function BinaryLabView({ ctrl }: FoundationLabComponentProps<number>) {
  return <BinaryFoundationsLab value={ctrl.value} onChangeValue={ctrl.onChange} />;
}

function FractionLabView({ ctrl }: FoundationLabComponentProps<number>) {
  const targetVal =
    ctrl.endlessMode && ctrl.activeRevealValue !== null
      ? decodeBinaryFraction(ctrl.activeRevealValue).value
      : ctrl.missionIdx === 0 && !ctrl.allComplete
        ? 0.75
        : 0.1;
  return (
    <FractionFoundationsLab
      mask={ctrl.value}
      targetValue={targetVal}
      targetLabel="Target"
      onChangeMask={ctrl.onChange}
    />
  );
}

function HexLabView({ ctrl }: FoundationLabComponentProps<number>) {
  return <HexFoundationsLab byteValue={ctrl.value} onChangeByte={ctrl.onChange} />;
}

function ProbChanceLabView({ ctrl }: FoundationLabComponentProps<number>) {
  return <ProbChanceLab greenCount={ctrl.value} onChangeCount={ctrl.onChange} />;
}

function ProbCombineLabView({ ctrl }: FoundationLabComponentProps<WeatherMissionState>) {
  return (
    <ProbCombineLab
      filterMode={ctrl.value.filterMode}
      overlapCount={ctrl.value.overlapCount}
      onChangeFilter={(filterMode) =>
        ctrl.onChange({ filterMode, overlapCount: ctrl.value.overlapCount })
      }
      onChangeOverlap={(overlapCount) =>
        ctrl.onChange({ filterMode: ctrl.value.filterMode, overlapCount })
      }
    />
  );
}

function LaCombineLabView({ ctrl }: FoundationLabComponentProps<{ a: number; b: number }>) {
  const isUnscaledStep = !ctrl.allComplete && !ctrl.endlessMode && ctrl.missionIdx === 0;
  const target =
    ctrl.endlessMode && ctrl.activeRevealValue
      ? {
          x: 2 * ctrl.activeRevealValue.a - ctrl.activeRevealValue.b,
          y: ctrl.activeRevealValue.a + 2 * ctrl.activeRevealValue.b,
        }
      : isUnscaledStep
        ? { x: 1, y: 3 }
        : undefined;
  return (
    <LaCombineLab
      a={ctrl.value.a}
      b={ctrl.value.b}
      target={target}
      lockA={isUnscaledStep}
      onChange={ctrl.onChange}
    />
  );
}

function SnsShiftLabView({ ctrl }: FoundationLabComponentProps<{ shift: number; reversed: boolean }>) {
  const allowReverse = ctrl.allComplete || ctrl.endlessMode || ctrl.missionIdx >= 1;
  const resetShiftOnReverse = !ctrl.allComplete && !ctrl.endlessMode && ctrl.missionIdx === 1;
  return (
    <SnsShiftLab
      shift={ctrl.value.shift}
      reversed={ctrl.value.reversed}
      allowReverse={allowReverse}
      resetShiftOnReverse={resetShiftOnReverse}
      onChange={ctrl.onChange}
    />
  );
}

function MpBitmaskLabView({ ctrl }: FoundationLabComponentProps<number>) {
  const progressiveStage: 0 | 1 | 'full' =
    ctrl.allComplete || ctrl.endlessMode ? 'full' : ctrl.missionIdx >= 1 ? 1 : 0;
  return (
    <MpBitmaskFoundationsLab
      value={ctrl.value}
      progressiveStage={progressiveStage}
      onChangeValue={ctrl.onChange}
    />
  );
}

function BinarySciLabView({ ctrl }: FoundationLabComponentProps<BinarySciMissionState>) {
  const progressiveStage: 0 | 1 | 2 | 'full' =
    ctrl.allComplete || ctrl.endlessMode
      ? 'full'
      : (Math.min(2, ctrl.missionIdx) as 0 | 1 | 2);
  return (
    <BinarySciFoundationsLab
      value={ctrl.value}
      progressiveStage={progressiveStage}
      onChange={ctrl.onChange}
    />
  );
}

/**
 * Single declarative registry for all mission-backed ground-zero Foundation labs.
 * Adding a new interactive foundation lab for any course takes 1 entry here:
 * MathFoundationsStage, resolveLessonChapterPlan, MathTopicLessonStage, and
 * Doctor Check [12] all read this registry automatically.
 */
export const FOUNDATION_LAB_REGISTRY: readonly FoundationLabRegistryEntry<unknown>[] = [
  defineFoundationLab<number>({
    id: 'found-bits',
    moduleId: 'ieee-m1',
    order: 1,
    chapterSpec: {
      id: 'found-bits',
      label: 'Bits & Binary',
      shortLabel: 'Bits & Binary',
      headline: 'How Computers Count With Switches',
      subtitle:
        'Everyday numbers use decimal (base-10). Inside a computer, each ON/OFF wire is called a bit, so columns double in binary (base-2).',
      nextCtaLabel: 'Continue',
    },
    initialValue: 0,
    missions: BINARY_FOUNDATION_MISSIONS,
    generateEndless: generateEndlessBinaryMission,
    completeText:
      'Nice — you just built unsigned integers out of 8 bits (1 byte) in binary (base-2). Continue whenever you are ready.',
    Component: BinaryLabView,
  }),
  defineFoundationLab<number>({
    id: 'found-fractions',
    moduleId: 'ieee-m1',
    order: 2,
    chapterSpec: {
      id: 'found-fractions',
      label: 'Binary Fractions',
      shortLabel: 'Fractions',
      headline: 'Counting Between Zero and One',
      subtitle:
        'Moving right of the binary point (the base-2 dot) splits each column in half: ½, ¼, ⅛, and so on. Flip the switches below to build fractions piece by piece.',
      nextCtaLabel: 'Continue',
    },
    initialValue: 0,
    missions: FRACTION_FOUNDATION_MISSIONS,
    generateEndless: generateEndlessFractionMission,
    completeText:
      'Power-of-2 fractions (dyadic fractions) are exact in binary, while 0.1 repeats forever and leaves representation error. Continue whenever you are ready.',
    Component: FractionLabView,
  }),
  defineFoundationLab<BinarySciMissionState>({
    id: 'found-sci2',
    moduleId: 'ieee-m1',
    order: 3,
    chapterSpec: {
      id: 'found-sci2',
      label: 'Huge & Tiny Numbers',
      shortLabel: 'Zoom & Bias',
      headline: 'How Computers Store Both Huge and Tiny Numbers',
      subtitle:
        'You built whole numbers and small fractions separately. To fit both galaxies and atoms into the same 32 switches, computers store a zoom level (power of 2) plus fine digits — just like 650 = 6.5 × 10².',
      nextCtaLabel: 'Continue',
    },
    initialValue: { fracMask: 0, exp: 0, slideStep: 0 },
    missions: SCI2_FOUNDATION_MISSIONS,
    generateEndless: generateEndlessSci2Mission,
    completeText:
      'You just discovered both core floating-point tricks: the free leading "1." and +127 exponent bias (E = e + 127). Next: 4-bit Hex shorthand before the 32-bit Float Lab!',
    Component: BinarySciLabView,
  }),
  defineFoundationLab<number>({
    id: 'found-hex',
    moduleId: 'ieee-m1',
    order: 4,
    chapterSpec: {
      id: 'found-hex',
      label: 'Hexadecimal',
      shortLabel: 'Hexadecimal',
      headline: 'A Shorter Way to Read Long Rows of Bits',
      subtitle:
        'Long rows of 0s and 1s blur together. Grouping every 4 bits (a nibble) into one hexadecimal (base-16) symbol (0–9, A–F) makes them effortless to scan.',
      nextCtaLabel: 'Continue',
    },
    initialValue: 0,
    missions: HEX_FOUNDATION_MISSIONS,
    generateEndless: generateEndlessHexMission,
    completeText:
      'You can now read binary and hexadecimal — where each 4-bit nibble is 1 hex digit and 2 hex digits make 1 byte. Continue to assemble a real 32-bit float!',
    Component: HexLabView,
  }),
  defineFoundationLab<NormalBiasMissionState>({
    id: 'found-normal-bias',
    moduleId: 'ieee-m1',
    order: 5,
    chapterSpec: NORMAL_BIAS_CHAPTER_SPEC,
    initialValue: INITIAL_NORMAL_BIAS_STATE,
    missions: NORMAL_BIAS_FOUNDATION_MISSIONS,
    completeText:
      'You just explored reserved exponent codes, centered bias B = 2^(w−1) − 1, and max finite value across binary16, binary32, and binary64. Continue to the Float Lab!',
    Component: NormalBiasFoundationsLab,
  }),
  defineFoundationLab<number>({
    id: 'found-prob-chance',
    moduleId: 'prob-m1',
    order: 1,
    chapterSpec: {
      id: 'found-prob-chance',
      label: 'What Chance Means',
      shortLabel: 'Chance',
      headline: 'What a Probability Really Is',
      subtitle:
        'Before any formulas, probability is just counting: how many outcomes match what you want out of every possible outcome.',
      nextCtaLabel: 'Continue',
    },
    initialValue: 3,
    missions: PROB_CHANCE_MISSIONS,
    generateEndless: generateEndlessProbChanceMission,
    completeText:
      'Favorable outcomes (an event) divided by all possible outcomes (the sample space) is called probability, always from 0 to 1.',
    Component: ProbChanceLabView,
  }),
  defineFoundationLab<WeatherMissionState>({
    id: 'found-prob-combine',
    moduleId: 'prob-m1',
    order: 2,
    chapterSpec: {
      id: 'found-prob-combine',
      label: 'AND vs OR',
      shortLabel: 'AND vs OR',
      headline: 'Combining Two Clues: Both vs. Either',
      subtitle:
        'Two things can happen on the same day. See the difference between requiring both (AND) versus accepting either one (OR).',
      nextCtaLabel: 'Continue',
    },
    initialValue: INITIAL_WEATHER,
    missions: PROB_COMBINE_MISSIONS,
    completeText:
      'In probability, AND (∩) is called the intersection, OR (∪) is the union, and subtracting the overlap once is the addition rule (Inclusion–Exclusion).',
    Component: ProbCombineLabView,
  }),
  defineFoundationLab<{ a: number; b: number }>({
    id: 'found-la-combine',
    moduleId: 'la-m1',
    order: 2,
    chapterSpec: {
      id: 'found-la-combine',
      label: 'Stacking Moves',
      shortLabel: 'Combining',
      headline: 'Reaching Any Spot by Stacking Two Moves',
      subtitle:
        'Scaling two vectors and placing them tip-to-tail (vector addition) is called a linear combination — all spots you can reach form their span.',
      nextCtaLabel: 'Continue',
    },
    initialValue: INITIAL_LA,
    missions: LA_COMBINE_MISSIONS,
    generateEndless: generateEndlessLaCombineMission,
    completeText:
      'Scaling arrows by numbers (scalars) and stacking them tip-to-tail (vector addition) is called a linear combination.',
    Component: LaCombineLabView,
  }),
  defineFoundationLab<{ shift: number; reversed: boolean }>({
    id: 'found-sns-shift',
    moduleId: 'sns-m1',
    order: 2,
    chapterSpec: {
      id: 'found-sns-shift',
      label: 'Shifting Time',
      shortLabel: 'Time Shift',
      headline: 'Delaying and Reversing a Recording in Time',
      subtitle:
        'Audio echoes delay a sound and rewind plays it backward. Slide the pulse to see why delaying right writes a minus sign inside x(t − t₀).',
      nextCtaLabel: 'Continue',
    },
    initialValue: INITIAL_SNS,
    missions: SNS_SHIFT_MISSIONS,
    generateEndless: generateEndlessSnsShiftMission,
    completeText:
      'Sliding right (t − 2) is called a time delay (a time shift), and flipping across zero (−t) is called time reversal.',
    Component: SnsShiftLabView,
  }),
  defineFoundationLab<number>({
    id: 'found-mp-bitmask',
    moduleId: 'mp-m2',
    order: 1,
    chapterSpec: {
      id: 'found-mp-bitmask',
      label: 'Register Bitmasks',
      shortLabel: 'Registers',
      headline: 'Controlling 8 Hardware Pins With a Single Byte',
      subtitle:
        'A microcontroller packs 8 GPIO pins into one 8-bit register so you can flip a single pin without disturbing its neighbors. Toggle the switches below to see how C bitmasks like (1 << k) target exact pins.',
      nextCtaLabel: 'Continue',
    },
    initialValue: 0,
    missions: [
      {
        id: 'mp-mask-pin2-pin5',
        prompt: 'Turn ON bit 2 (value 4) and bit 5 (value 32) — in C this is written (1 << 2) | (1 << 5) = 36.',
        ahaText: '4 + 32 = 36 (0x24)! Writing (1 << k) shifts a single 1 into bit k, and bitwise OR (|) combines pins without disturbing neighbors.',
        revealValue: 36,
        check: (v) => v === 36,
      },
      {
        id: 'mp-mask-ddrc-uts',
        prompt: 'Now turn ON bits 4, 5, and 6 (16 + 32 + 64 = 112) to set pins PC4–PC6 as Outputs in DDRC.',
        ahaText: '0b01110000 = 112 (0x70)! In ATmega328 DDRx, 1 configures an Output pin and 0 configures an Input pin.',
        revealValue: 112,
        check: (v) => v === 112,
      },
    ],
    generateEndless: generateEndlessBinaryMission,
    completeText:
      'You now control hardware registers with bitmasks — the foundation of ATmega328 DDRx/PORTx and ESP32 GPIO_ENABLE_REG.',
    Component: MpBitmaskLabView,
  }),
  defineFoundationLab<EmRowOpsState>({
    id: 'found-em-row-ops',
    moduleId: 'em-m1',
    order: 0,
    chapterSpec: {
      id: 'found-em-row-ops',
      label: 'Row Elimination',
      shortLabel: 'OBE Lab',
      headline: 'Eliminating Variables Without Moving the Solution',
      subtitle:
        'Adding a multiple of one equation to another clears entries below pivots while keeping the exact same solution. Slide k below to clear column 1, then test how c controls consistency.',
      nextCtaLabel: 'Continue',
    },
    initialValue: INITIAL_EM_ROW_OPS,
    missions: EM_ROW_OPS_MISSIONS,
    generateEndless: generateEndlessEmRowOpsMission,
    completeText:
      'You now spot how row operations clear pivots and reveal consistency conditions on parameter c.',
    Component: EmRowOpsFoundationsLab,
  }),
];

/**
 * Exploratory (non-mission) primer chapters interleaved into a module's Foundation sequence.
 */
export const FOUNDATION_PRIMER_REGISTRY: readonly FoundationPrimerRegistryEntry[] = [
  {
    id: 'found-primer',
    moduleId: 'prob-m1',
    order: 3,
    chapterSpec: {
      id: 'found-primer',
      label: 'Shrinking the World',
      shortLabel: 'Conditioning',
      headline: 'When a New Clue Rules Out Possibilities',
      subtitle:
        'Now imagine 100 equally likely tiles. Learning Clue B happened crosses out tiles outside B — updating odds this way is called conditional probability P(A | B).',
      nextCtaLabel: 'Continue',
    },
  },
  {
    id: 'found-primer',
    moduleId: 'la-m1',
    order: 1,
    chapterSpec: {
      id: 'found-primer',
      label: 'Arrows & Lists',
      shortLabel: 'Vectors',
      headline: 'Numbers That Point Somewhere',
      subtitle:
        'An ordered list [x, y] with direction is called a vector (with components x, y). Multiplying by a plain number (a scalar) stretches or flips it.',
      nextCtaLabel: 'Continue',
    },
  },
  {
    id: 'found-primer',
    moduleId: 'sns-m1',
    order: 1,
    chapterSpec: {
      id: 'found-primer',
      label: 'Waves & Samples',
      shortLabel: 'Signals',
      headline: 'Smooth Waves and Digital Snapshots',
      subtitle:
        'A smooth real-world wave x(t) is a continuous-time (CT) signal; evenly spaced snapshots x[n] inside a computer form a discrete-time (DT) signal.',
      nextCtaLabel: 'Continue',
    },
  },
];

const FOUNDATION_LAB_BY_ID: ReadonlyMap<string, FoundationLabRegistryEntry<unknown>> = new Map(
  FOUNDATION_LAB_REGISTRY.map((entry) => [entry.id, entry])
);

export function getFoundationLabEntry(
  chapterId: string
): FoundationLabRegistryEntry<unknown> | undefined {
  return FOUNDATION_LAB_BY_ID.get(chapterId);
}

export function isMissionBackedFoundationChapter(chapterId: string): boolean {
  return FOUNDATION_LAB_BY_ID.has(chapterId);
}

export function getFoundationChaptersForModule(moduleId: string): LessonChapterSpec[] {
  const combined: Array<{ order: number; spec: LessonChapterSpec }> = [];
  for (const lab of FOUNDATION_LAB_REGISTRY) {
    if (lab.moduleId === moduleId) {
      combined.push({ order: lab.order, spec: lab.chapterSpec });
    }
  }
  for (const primer of FOUNDATION_PRIMER_REGISTRY) {
    if (primer.moduleId === moduleId) {
      combined.push({ order: primer.order, spec: primer.chapterSpec });
    }
  }
  combined.sort((a, b) => a.order - b.order);
  return combined.map((item) => item.spec);
}
