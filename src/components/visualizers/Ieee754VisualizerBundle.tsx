import { memo } from 'react';
import type { MathProblem, MathVisualizerKind } from '../../types/course';
import type { DecodedIeee754 } from '../../utils/visualizers/ieee754Bits';
import { Ieee754BitLab, type IeeeBitRole } from './Ieee754BitLab';
import { IeeeRoundingIntervalLab } from './ieee754/IeeeRoundingIntervalLab';
import { IeeeSpecialAndOrderLab } from './ieee754/IeeeSpecialAndOrderLab';
import { IeeeFmaAndExceptionLab } from './ieee754/IeeeFmaAndExceptionLab';
import { IeeeDecimalDpdLab } from './ieee754/IeeeDecimalDpdLab';

interface Ieee754VisualizerBundleProps {
  kind: MathVisualizerKind;
  initialPresetId?: string;
  activeProblem?: MathProblem;
  draftAnswerText?: string;
  highlightField?: IeeeBitRole | null;
  externalPresetRequest?: { presetId: string; seq: number } | null;
  onIeeeStateChange?: (decoded: DecodedIeee754, lastRole: IeeeBitRole | null) => void;
  onSendToAnswer?: (value: string) => void;
}

function presetForKind(kind: MathVisualizerKind, activeProblem?: MathProblem): string {
  switch (kind) {
    case 'ieee754-subnormal':
      return 'min-sub';
    case 'ieee754-decimal':
      return 'point-one';
    default:
      return activeProblem?.moduleId === 'ieee-m1' ? 'six' : 'one';
  }
}

/**
 * Pure mathematical IEEE Std 754-2019 interactive visualizer bundle.
 * Mounts focused clause labs with zero Rust/coding syntax.
 */
export const Ieee754VisualizerBundle = memo(function Ieee754VisualizerBundle({
  kind,
  initialPresetId,
  activeProblem,
  draftAnswerText,
  highlightField,
  externalPresetRequest,
  onIeeeStateChange,
  onSendToAnswer,
}: Ieee754VisualizerBundleProps) {
  if (kind === 'ieee754-rounding') {
    return <IeeeRoundingIntervalLab />;
  }
  if (kind === 'ieee754-special') {
    return <IeeeSpecialAndOrderLab />;
  }
  if (kind === 'ieee754-fma') {
    return <IeeeFmaAndExceptionLab mode="fma" />;
  }
  if (kind === 'ieee754-exceptions') {
    return <IeeeFmaAndExceptionLab mode="exceptions" />;
  }
  if (kind === 'ieee754-decimal') {
    return <IeeeDecimalDpdLab />;
  }

  return (
    <Ieee754BitLab
      key={`${kind}-${activeProblem?.moduleId ?? 'default'}`}
      initialFormat="f32"
      initialPresetId={initialPresetId ?? presetForKind(kind, activeProblem)}
      hideCodeSnippet
      activeProblem={activeProblem}
      draftAnswerText={draftAnswerText}
      highlightField={highlightField}
      externalPresetRequest={externalPresetRequest}
      onStateChange={onIeeeStateChange}
      onSendToAnswer={onSendToAnswer}
    />
  );
});

export default Ieee754VisualizerBundle;
