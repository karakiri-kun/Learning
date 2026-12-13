import { memo } from 'react';
import {
  LA_COMBINE_MISSIONS,
  PROB_CHANCE_MISSIONS,
  PROB_COMBINE_MISSIONS,
  SNS_SHIFT_MISSIONS,
  type WeatherFilterMode,
} from '../../utils/math/courseFoundationLabs';
import {
  BINARY_FOUNDATION_MISSIONS,
  decodeBinaryFraction,
  FRACTION_FOUNDATION_MISSIONS,
  HEX_FOUNDATION_MISSIONS,
  type LessonChapterId,
} from '../../utils/math/foundationsEngine';
import {
  useFoundationMission,
  type FoundationMissionController,
} from '../../hooks/useFoundationMission';
import {
  generateEndlessBinaryMission,
  generateEndlessFractionMission,
  generateEndlessHexMission,
  generateEndlessLaCombineMission,
  generateEndlessProbChanceMission,
  generateEndlessSnsShiftMission,
} from '../../utils/math/endlessFoundationTargets';
import {
  LaCombineLab,
  ProbChanceLab,
  ProbCombineLab,
  SnsShiftLab,
} from './BeginnerFoundationsLabs';
import { BinaryFoundationsLab } from './BinaryFoundationsLab';
import { CourseFoundationsPrimer } from './CourseFoundationsPrimer';
import { FractionFoundationsLab } from './FractionFoundationsLab';
import { HexFoundationsLab } from './HexFoundationsLab';
import { LessonDiscoveryBar } from './LessonDiscoveryBar';

export type FoundationsChapterId =
  | 'found-bits'
  | 'found-fractions'
  | 'found-hex'
  | 'found-prob-chance'
  | 'found-prob-combine'
  | 'found-la-combine'
  | 'found-sns-shift'
  | 'found-primer';

interface MathFoundationsStageProps {
  moduleId: string;
  chapterId: FoundationsChapterId;
  onChapterComplete: (id: LessonChapterId) => void;
}

const INITIAL_WEATHER: { filterMode: WeatherFilterMode; overlapCount: number } = {
  filterMode: 'overview',
  overlapCount: 3,
};
const INITIAL_LA = { a: 1, b: 1 };
const INITIAL_SNS = { shift: 0, reversed: false };

function renderDiscoveryBar<T>(
  ctrl: FoundationMissionController<T>,
  completeText: string
) {
  return (
    <LessonDiscoveryBar
      totalMissions={ctrl.totalMissions}
      missionIdx={ctrl.missionIdx}
      missionSolved={ctrl.missionSolved}
      allComplete={ctrl.allComplete}
      prompt={ctrl.prompt}
      ahaText={ctrl.ahaText}
      completeText={completeText}
      endlessMode={ctrl.endlessMode}
      endlessStreak={ctrl.endlessStreak}
      canStartEndless={ctrl.canStartEndless}
      onReveal={ctrl.onReveal}
      onAdvance={ctrl.onAdvance}
      onReplay={ctrl.onReplay}
      onStartEndless={ctrl.onStartEndless}
    />
  );
}

/**
 * Self-contained interactive Foundations stage for ground-zero chapters across all courses:
 * IEEE 754 (Bits, Fractions, Hex), Probability (Chance, AND/OR, Conditioning),
 * Linear Algebra (Vectors, Stacking Moves), and Signals (Waves/Samples, Time Shift).
 */
export const MathFoundationsStage = memo(function MathFoundationsStage({
  moduleId,
  chapterId,
  onChapterComplete,
}: MathFoundationsStageProps) {
  const binary = useFoundationMission({
    resetKey: moduleId,
    initialValue: 0,
    missions: BINARY_FOUNDATION_MISSIONS,
    onAllComplete: () => onChapterComplete('found-bits'),
    generateEndlessMission: generateEndlessBinaryMission,
  });
  const fraction = useFoundationMission({
    resetKey: moduleId,
    initialValue: 0,
    missions: FRACTION_FOUNDATION_MISSIONS,
    onAllComplete: () => onChapterComplete('found-fractions'),
    generateEndlessMission: generateEndlessFractionMission,
  });
  const hex = useFoundationMission({
    resetKey: moduleId,
    initialValue: 0,
    missions: HEX_FOUNDATION_MISSIONS,
    onAllComplete: () => onChapterComplete('found-hex'),
    generateEndlessMission: generateEndlessHexMission,
  });
  const chance = useFoundationMission({
    resetKey: moduleId,
    initialValue: 3,
    missions: PROB_CHANCE_MISSIONS,
    onAllComplete: () => onChapterComplete('found-prob-chance'),
    generateEndlessMission: generateEndlessProbChanceMission,
  });
  const combine = useFoundationMission({
    resetKey: moduleId,
    initialValue: INITIAL_WEATHER,
    missions: PROB_COMBINE_MISSIONS,
    onAllComplete: () => onChapterComplete('found-prob-combine'),
  });
  const la = useFoundationMission({
    resetKey: moduleId,
    initialValue: INITIAL_LA,
    missions: LA_COMBINE_MISSIONS,
    onAllComplete: () => onChapterComplete('found-la-combine'),
    generateEndlessMission: generateEndlessLaCombineMission,
  });
  const sns = useFoundationMission({
    resetKey: moduleId,
    initialValue: INITIAL_SNS,
    missions: SNS_SHIFT_MISSIONS,
    onAllComplete: () => onChapterComplete('found-sns-shift'),
    generateEndlessMission: generateEndlessSnsShiftMission,
  });

  if (chapterId === 'found-primer') {
    return (
      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5">
        <CourseFoundationsPrimer
          moduleId={moduleId}
          onPrimerExplored={() => onChapterComplete('found-primer')}
        />
      </div>
    );
  }

  if (chapterId === 'found-prob-chance') {
    return (
      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
        <ProbChanceLab greenCount={chance.value} onChangeCount={chance.onChange} />
        {renderDiscoveryBar(
          chance,
          'Favorable outcomes (an event) divided by all possible outcomes (the sample space) is called probability, always from 0 to 1.'
        )}
      </div>
    );
  }

  if (chapterId === 'found-prob-combine') {
    return (
      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
        <ProbCombineLab
          filterMode={combine.value.filterMode}
          overlapCount={combine.value.overlapCount}
          onChangeFilter={(filterMode) =>
            combine.onChange({ filterMode, overlapCount: combine.value.overlapCount })
          }
          onChangeOverlap={(overlapCount) =>
            combine.onChange({ filterMode: combine.value.filterMode, overlapCount })
          }
        />
        {renderDiscoveryBar(
          combine,
          'In probability, AND (∩) is called the intersection, OR (∪) is the union, and subtracting the overlap once is the addition rule (Inclusion–Exclusion).'
        )}
      </div>
    );
  }

  if (chapterId === 'found-la-combine') {
    const laTarget =
      la.endlessMode && la.activeRevealValue
        ? {
            x: 2 * la.activeRevealValue.a - la.activeRevealValue.b,
            y: la.activeRevealValue.a + 2 * la.activeRevealValue.b,
          }
        : undefined;
    return (
      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
        <LaCombineLab a={la.value.a} b={la.value.b} target={laTarget} onChange={la.onChange} />
        {renderDiscoveryBar(
          la,
          'Scaling arrows by numbers (scalars) and stacking them tip-to-tail (vector addition) is called a linear combination.'
        )}
      </div>
    );
  }

  if (chapterId === 'found-sns-shift') {
    return (
      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
        <SnsShiftLab
          shift={sns.value.shift}
          reversed={sns.value.reversed}
          onChange={sns.onChange}
        />
        {renderDiscoveryBar(
          sns,
          'Sliding right (t − 2) is called a time delay (a time shift), and flipping across zero (−t) is called time reversal.'
        )}
      </div>
    );
  }

  if (chapterId === 'found-bits') {
    return (
      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
        <BinaryFoundationsLab value={binary.value} onChangeValue={binary.onChange} />
        {renderDiscoveryBar(
          binary,
          'Nice — you just built unsigned integers out of 8 bits (1 byte) in binary (base-2). Continue whenever you are ready.'
        )}
      </div>
    );
  }

  if (chapterId === 'found-fractions') {
    const targetVal =
      fraction.endlessMode && fraction.activeRevealValue !== null
        ? decodeBinaryFraction(fraction.activeRevealValue).value
        : fraction.missionIdx === 0 && !fraction.allComplete
          ? 0.75
          : 0.1;
    return (
      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
        <FractionFoundationsLab
          mask={fraction.value}
          targetValue={targetVal}
          targetLabel="Target"
          onChangeMask={fraction.onChange}
        />
        {renderDiscoveryBar(
          fraction,
          'Power-of-2 fractions (dyadic fractions) are exact in binary, while 0.1 repeats forever and leaves representation error. Continue whenever you are ready.'
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
      <HexFoundationsLab byteValue={hex.value} onChangeByte={hex.onChange} />
      {renderDiscoveryBar(
        hex,
        'You can now read binary and hexadecimal — where each 4-bit nibble is 1 hex digit and 2 hex digits make 1 byte. Continue whenever you are ready.'
      )}
    </div>
  );
});
