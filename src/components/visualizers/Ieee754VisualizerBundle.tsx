import { memo } from 'react';
import type { MathProblem, MathVisualizerKind } from '../../types/course';
import { Ieee754BitLab } from './Ieee754BitLab';

interface Ieee754VisualizerBundleProps {
  kind: MathVisualizerKind;
  activeProblem?: MathProblem;
}

function presetForKind(kind: MathVisualizerKind): string {
  switch (kind) {
    case 'ieee754-subnormal':
      return 'min-subnormal';
    case 'ieee754-special':
      return 'qnan';
    case 'ieee754-rounding':
      return 'point-one';
    default:
      return 'point-one';
  }
}

/**
 * Pure mathematical IEEE Std 754-2019 interactive visualizer bundle.
 * Mounts the Bit-Flipper with `hideCodeSnippet={true}` so zero Rust/coding syntax appears.
 */
export const Ieee754VisualizerBundle = memo(function Ieee754VisualizerBundle({
  kind,
}: Ieee754VisualizerBundleProps) {
  return (
    <Ieee754BitLab
      key={kind}
      initialFormat="f32"
      initialPresetId={presetForKind(kind)}
      hideCodeSnippet
    />
  );
});

export default Ieee754VisualizerBundle;
