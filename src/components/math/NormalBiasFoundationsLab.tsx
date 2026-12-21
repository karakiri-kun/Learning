import { memo, useCallback, useEffect, useRef } from 'react';
import { IEEE_M1_NORMAL_BIAS_SEQUENCE } from '../../data/courses/ieee754/ieeeM1ConceptSequence';
import { ConceptSequenceRunner } from './conceptEngine/ConceptSequenceRunner';
import type { FoundationLabComponentProps } from './foundationLabRegistry.tsx';

export interface NormalBiasMissionState {
  readonly stageIdx: number;
  readonly interactedStages: readonly string[];
}

export const INITIAL_NORMAL_BIAS_STATE: NormalBiasMissionState = {
  stageIdx: 0,
  interactedStages: [],
};

export const NORMAL_BIAS_CHAPTER_SPEC = {
  id: 'found-normal-bias' as const,
  label: 'Normal & Bias',
  shortLabel: 'Normal & Bias',
  headline: 'How Normal Numbers, Bias, and Big Values Work',
  subtitle:
    'Walk through four small visual steps: count the colored bit boxes, see which two codes are set aside, slide zero to the middle, and flip switches to find the biggest normal number.',
  nextCtaLabel: 'Continue',
};

export const NORMAL_BIAS_FOUNDATION_MISSIONS = IEEE_M1_NORMAL_BIAS_SEQUENCE.map((stage, idx) => ({
  id: `normal-stage-${stage.id}`,
  prompt: stage.prompt,
  ahaText: stage.ahaText,
  revealValue: {
    stageIdx: idx,
    interactedStages: IEEE_M1_NORMAL_BIAS_SEQUENCE.slice(0, idx + 1).map((s) => s.id),
  } satisfies NormalBiasMissionState,
  check: (state: NormalBiasMissionState) => state.interactedStages.includes(stage.id),
}));

/** Thin declarative adapter hosting the 4-stage IEEE 754 Normal & Bias concept sequence. */
export const NormalBiasFoundationsLab = memo(function NormalBiasFoundationsLab({
  ctrl,
}: FoundationLabComponentProps<NormalBiasMissionState>) {
  const prevMissionIdxRef = useRef(ctrl.missionIdx);
  const valueRef = useRef(ctrl.value);
  valueRef.current = ctrl.value;

  useEffect(() => {
    if (prevMissionIdxRef.current === ctrl.missionIdx) return;
    prevMissionIdxRef.current = ctrl.missionIdx;
    const targetIdx = Math.min(IEEE_M1_NORMAL_BIAS_SEQUENCE.length - 1, Math.max(0, ctrl.missionIdx));
    if (!ctrl.allComplete && valueRef.current.stageIdx !== targetIdx) {
      ctrl.onChange({ stageIdx: targetIdx, interactedStages: valueRef.current.interactedStages });
    }
  }, [ctrl]);

  const handleChangeIdx = useCallback(
    (nextIdx: number) => {
      const clamped = Math.min(IEEE_M1_NORMAL_BIAS_SEQUENCE.length - 1, Math.max(0, nextIdx));
      ctrl.onChange({ stageIdx: clamped, interactedStages: ctrl.value.interactedStages });
    },
    [ctrl]
  );

  const handleStageInteracted = useCallback(
    (stageId: string) => {
      const existing = ctrl.value.interactedStages;
      const interactedStages = existing.includes(stageId) ? existing : [...existing, stageId];
      ctrl.onChange({ stageIdx: ctrl.value.stageIdx, interactedStages });
    },
    [ctrl]
  );

  return (
    <div data-testid="normal-bias-foundations-lab">
      <ConceptSequenceRunner
        stages={IEEE_M1_NORMAL_BIAS_SEQUENCE}
        activeIdx={ctrl.value.stageIdx}
        onChangeIdx={handleChangeIdx}
        onStageInteracted={handleStageInteracted}
        hideFooterBar
      />
    </div>
  );
});
