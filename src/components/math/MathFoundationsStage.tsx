import { memo, useCallback, useEffect, useState } from 'react';
import {
  LA_COMBINE_MISSIONS,
  PROB_CHANCE_MISSIONS,
  PROB_COMBINE_MISSIONS,
  SNS_SHIFT_MISSIONS,
  type WeatherFilterMode,
} from '../../utils/math/courseFoundationLabs';
import {
  BINARY_FOUNDATION_MISSIONS,
  FRACTION_FOUNDATION_MISSIONS,
  HEX_FOUNDATION_MISSIONS,
  type LessonChapterId,
} from '../../utils/math/foundationsEngine';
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

interface MissionProgress {
  idx: number;
  solved: boolean;
  complete: boolean;
}

const INITIAL_MISSION: MissionProgress = { idx: 0, solved: false, complete: false };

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
  const [binaryValue, setBinaryValue] = useState(0);
  const [binaryMission, setBinaryMission] = useState<MissionProgress>(INITIAL_MISSION);

  const [fractionMask, setFractionMask] = useState(0);
  const [fractionMission, setFractionMission] = useState<MissionProgress>(INITIAL_MISSION);

  const [hexByte, setHexByte] = useState(0);
  const [hexMission, setHexMission] = useState<MissionProgress>(INITIAL_MISSION);

  const [marbleCount, setMarbleCount] = useState(3);
  const [chanceMission, setChanceMission] = useState<MissionProgress>(INITIAL_MISSION);

  const [weatherFilter, setWeatherFilter] = useState<WeatherFilterMode>('overview');
  const [weatherOverlap, setWeatherOverlap] = useState(3);
  const [combineMission, setCombineMission] = useState<MissionProgress>(INITIAL_MISSION);

  const [laScalars, setLaScalars] = useState<{ a: number; b: number }>({ a: 1, b: 1 });
  const [laMission, setLaMission] = useState<MissionProgress>(INITIAL_MISSION);

  const [snsState, setSnsState] = useState<{ shift: number; reversed: boolean }>({
    shift: 0,
    reversed: false,
  });
  const [snsMission, setSnsMission] = useState<MissionProgress>(INITIAL_MISSION);

  useEffect(() => {
    setBinaryValue(0);
    setBinaryMission(INITIAL_MISSION);
    setFractionMask(0);
    setFractionMission(INITIAL_MISSION);
    setHexByte(0);
    setHexMission(INITIAL_MISSION);
    setMarbleCount(3);
    setChanceMission(INITIAL_MISSION);
    setWeatherFilter('overview');
    setWeatherOverlap(3);
    setCombineMission(INITIAL_MISSION);
    setLaScalars({ a: 1, b: 1 });
    setLaMission(INITIAL_MISSION);
    setSnsState({ shift: 0, reversed: false });
    setSnsMission(INITIAL_MISSION);
  }, [moduleId]);

  const activeBinary = !binaryMission.complete ? BINARY_FOUNDATION_MISSIONS[binaryMission.idx] ?? null : null;
  const activeFraction = !fractionMission.complete ? FRACTION_FOUNDATION_MISSIONS[fractionMission.idx] ?? null : null;
  const activeHex = !hexMission.complete ? HEX_FOUNDATION_MISSIONS[hexMission.idx] ?? null : null;
  const activeChance = !chanceMission.complete ? PROB_CHANCE_MISSIONS[chanceMission.idx] ?? null : null;
  const activeCombine = !combineMission.complete ? PROB_COMBINE_MISSIONS[combineMission.idx] ?? null : null;
  const activeLa = !laMission.complete ? LA_COMBINE_MISSIONS[laMission.idx] ?? null : null;
  const activeSns = !snsMission.complete ? SNS_SHIFT_MISSIONS[snsMission.idx] ?? null : null;

  const advance = useCallback(
    (
      current: MissionProgress,
      total: number,
      setter: (next: MissionProgress) => void,
      doneId: LessonChapterId
    ) => {
      const nextIdx = current.idx + 1;
      if (nextIdx >= total) {
        setter({ idx: current.idx, solved: false, complete: true });
        onChapterComplete(doneId);
      } else {
        setter({ idx: nextIdx, solved: false, complete: false });
      }
    },
    [onChapterComplete]
  );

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
        <ProbChanceLab
          greenCount={marbleCount}
          onChangeCount={(next) => {
            setMarbleCount(next);
            if (activeChance && !chanceMission.solved && activeChance.check(next)) {
              setChanceMission((m) => ({ ...m, solved: true }));
            }
          }}
        />
        <LessonDiscoveryBar
          totalMissions={PROB_CHANCE_MISSIONS.length}
          missionIdx={chanceMission.idx}
          missionSolved={chanceMission.solved}
          allComplete={chanceMission.complete}
          prompt={activeChance?.prompt ?? null}
          ahaText={activeChance?.ahaText ?? null}
          completeText="That is all a probability is: favorable outcomes over total outcomes, always from 0 to 1."
          onReveal={() => {
            if (!activeChance) return;
            setMarbleCount(activeChance.revealValue);
            setChanceMission((m) => ({ ...m, solved: true }));
          }}
          onAdvance={() =>
            advance(chanceMission, PROB_CHANCE_MISSIONS.length, setChanceMission, 'found-prob-chance')
          }
          onReplay={() => {
            setMarbleCount(3);
            setChanceMission(INITIAL_MISSION);
          }}
        />
      </div>
    );
  }

  if (chapterId === 'found-prob-combine') {
    const checkCombine = (filterMode: WeatherFilterMode, overlapCount: number) => {
      if (activeCombine && !combineMission.solved && activeCombine.check({ filterMode, overlapCount })) {
        setCombineMission((m) => ({ ...m, solved: true }));
      }
    };
    return (
      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
        <ProbCombineLab
          filterMode={weatherFilter}
          overlapCount={weatherOverlap}
          onChangeFilter={(mode) => {
            setWeatherFilter(mode);
            checkCombine(mode, weatherOverlap);
          }}
          onChangeOverlap={(overlap) => {
            setWeatherOverlap(overlap);
            checkCombine(weatherFilter, overlap);
          }}
        />
        <LessonDiscoveryBar
          totalMissions={PROB_COMBINE_MISSIONS.length}
          missionIdx={combineMission.idx}
          missionSolved={combineMission.solved}
          allComplete={combineMission.complete}
          prompt={activeCombine?.prompt ?? null}
          ahaText={activeCombine?.ahaText ?? null}
          completeText="You now see AND (overlap ∩) vs OR (either ∪, subtracting the overlap once). Ready for conditioning!"
          onReveal={() => {
            if (!activeCombine) return;
            setWeatherFilter(activeCombine.revealValue.filterMode);
            setWeatherOverlap(activeCombine.revealValue.overlapCount);
            setCombineMission((m) => ({ ...m, solved: true }));
          }}
          onAdvance={() =>
            advance(combineMission, PROB_COMBINE_MISSIONS.length, setCombineMission, 'found-prob-combine')
          }
          onReplay={() => {
            setWeatherFilter('overview');
            setWeatherOverlap(3);
            setCombineMission(INITIAL_MISSION);
          }}
        />
      </div>
    );
  }

  if (chapterId === 'found-la-combine') {
    return (
      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
        <LaCombineLab
          a={laScalars.a}
          b={laScalars.b}
          onChange={(next) => {
            setLaScalars(next);
            if (activeLa && !laMission.solved && activeLa.check(next)) {
              setLaMission((m) => ({ ...m, solved: true }));
            }
          }}
        />
        <LessonDiscoveryBar
          totalMissions={LA_COMBINE_MISSIONS.length}
          missionIdx={laMission.idx}
          missionSolved={laMission.solved}
          allComplete={laMission.complete}
          prompt={activeLa?.prompt ?? null}
          ahaText={activeLa?.ahaText ?? null}
          completeText="Stacking scaled arrows tip-to-tail is the core building block behind every matrix and vector space."
          onReveal={() => {
            if (!activeLa) return;
            setLaScalars(activeLa.revealValue);
            setLaMission((m) => ({ ...m, solved: true }));
          }}
          onAdvance={() =>
            advance(laMission, LA_COMBINE_MISSIONS.length, setLaMission, 'found-la-combine')
          }
          onReplay={() => {
            setLaScalars({ a: 1, b: 1 });
            setLaMission(INITIAL_MISSION);
          }}
        />
      </div>
    );
  }

  if (chapterId === 'found-sns-shift') {
    return (
      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
        <SnsShiftLab
          shift={snsState.shift}
          reversed={snsState.reversed}
          onChange={(next) => {
            setSnsState(next);
            if (activeSns && !snsMission.solved && activeSns.check(next)) {
              setSnsMission((m) => ({ ...m, solved: true }));
            }
          }}
        />
        <LessonDiscoveryBar
          totalMissions={SNS_SHIFT_MISSIONS.length}
          missionIdx={snsMission.idx}
          missionSolved={snsMission.solved}
          allComplete={snsMission.complete}
          prompt={activeSns?.prompt ?? null}
          ahaText={activeSns?.ahaText ?? null}
          completeText="Now t − 2 (delay right) and −t (mirror across zero) feel physical instead of backward."
          onReveal={() => {
            if (!activeSns) return;
            setSnsState(activeSns.revealValue);
            setSnsMission((m) => ({ ...m, solved: true }));
          }}
          onAdvance={() =>
            advance(snsMission, SNS_SHIFT_MISSIONS.length, setSnsMission, 'found-sns-shift')
          }
          onReplay={() => {
            setSnsState({ shift: 0, reversed: false });
            setSnsMission(INITIAL_MISSION);
          }}
        />
      </div>
    );
  }

  if (chapterId === 'found-bits') {
    return (
      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
        <BinaryFoundationsLab
          value={binaryValue}
          onChangeValue={(nextVal) => {
            setBinaryValue(nextVal);
            if (activeBinary && !binaryMission.solved && activeBinary.check(nextVal)) {
              setBinaryMission((m) => ({ ...m, solved: true }));
            }
          }}
        />
        <LessonDiscoveryBar
          totalMissions={BINARY_FOUNDATION_MISSIONS.length}
          missionIdx={binaryMission.idx}
          missionSolved={binaryMission.solved}
          allComplete={binaryMission.complete}
          prompt={activeBinary?.prompt ?? null}
          ahaText={activeBinary?.ahaText ?? null}
          completeText="Nice — you have a feel for how binary switches build any whole number. Continue whenever you are ready."
          onReveal={() => {
            if (!activeBinary) return;
            setBinaryValue(activeBinary.revealValue);
            setBinaryMission((m) => ({ ...m, solved: true }));
          }}
          onAdvance={() =>
            advance(binaryMission, BINARY_FOUNDATION_MISSIONS.length, setBinaryMission, 'found-bits')
          }
          onReplay={() => {
            setBinaryValue(0);
            setBinaryMission(INITIAL_MISSION);
          }}
        />
      </div>
    );
  }

  if (chapterId === 'found-fractions') {
    const targetVal = fractionMission.idx === 0 && !fractionMission.complete ? 0.75 : 0.1;
    const targetLabel = fractionMission.idx === 0 && !fractionMission.complete ? 'Goal' : 'Target';

    return (
      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
        <FractionFoundationsLab
          mask={fractionMask}
          targetValue={targetVal}
          targetLabel={targetLabel}
          onChangeMask={(nextMask) => {
            setFractionMask(nextMask);
            if (activeFraction && !fractionMission.solved && activeFraction.check(nextMask)) {
              setFractionMission((m) => ({ ...m, solved: true }));
            }
          }}
        />
        <LessonDiscoveryBar
          totalMissions={FRACTION_FOUNDATION_MISSIONS.length}
          missionIdx={fractionMission.idx}
          missionSolved={fractionMission.solved}
          allComplete={fractionMission.complete}
          prompt={activeFraction?.prompt ?? null}
          ahaText={activeFraction?.ahaText ?? null}
          completeText="Now you can see why halves and quarters land cleanly while 0.1 leaves a tiny gap. Continue whenever you are ready."
          onReveal={() => {
            if (!activeFraction) return;
            setFractionMask(activeFraction.revealValue);
            setFractionMission((m) => ({ ...m, solved: true }));
          }}
          onAdvance={() =>
            advance(fractionMission, FRACTION_FOUNDATION_MISSIONS.length, setFractionMission, 'found-fractions')
          }
          onReplay={() => {
            setFractionMask(0);
            setFractionMission(INITIAL_MISSION);
          }}
        />
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
      <HexFoundationsLab
        byteValue={hexByte}
        onChangeByte={(nextByte) => {
          setHexByte(nextByte);
          if (activeHex && !hexMission.solved && activeHex.check(nextByte)) {
            setHexMission((m) => ({ ...m, solved: true }));
          }
        }}
      />
      <LessonDiscoveryBar
        totalMissions={HEX_FOUNDATION_MISSIONS.length}
        missionIdx={hexMission.idx}
        missionSolved={hexMission.solved}
        allComplete={hexMission.complete}
        prompt={activeHex?.prompt ?? null}
        ahaText={activeHex?.ahaText ?? null}
        completeText="You can read both binary switches and compact hex shorthand now. Continue whenever you are ready."
        onReveal={() => {
          if (!activeHex) return;
          setHexByte(activeHex.revealValue);
          setHexMission((m) => ({ ...m, solved: true }));
        }}
        onAdvance={() =>
          advance(hexMission, HEX_FOUNDATION_MISSIONS.length, setHexMission, 'found-hex')
        }
        onReplay={() => {
          setHexByte(0);
          setHexMission(INITIAL_MISSION);
        }}
      />
    </div>
  );
});
