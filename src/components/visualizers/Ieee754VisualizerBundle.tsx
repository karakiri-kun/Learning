import { memo } from 'react';
import type { MathProblem, MathVisualizerKind } from '../../types/course';
import type { DecodedIeee754 } from '../../utils/visualizers/ieee754Bits';
import { Ieee754BitLab, type IeeeBitRole } from './Ieee754BitLab';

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
    case 'ieee754-special':
      return 'qnan';
    case 'ieee754-rounding':
      return 'point-one';
    default:
      return activeProblem?.moduleId === 'ieee-m1' ? 'six' : 'one';
  }
}

/**
 * Pure mathematical IEEE Std 754-2019 interactive visualizer bundle.
 * Mounts the Bit-Flipper with `hideCodeSnippet={true}` so zero Rust/coding syntax appears.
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
