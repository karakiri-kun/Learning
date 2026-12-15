import { memo } from 'react';
import type { MathProblem, MathVisualizerKind } from '../../types/course';
import { EmRrefMatrixLab } from './engMath/EmRrefMatrixLab';
import { EmEigenTransformLab } from './engMath/EmEigenTransformLab';
import { EmVectorFieldLab } from './engMath/EmVectorFieldLab';
import { EmJacobianLineLab } from './engMath/EmJacobianLineLab';
import { EmSurfaceFluxLab } from './engMath/EmSurfaceFluxLab';

interface EngineeringMathVisualizerBundleProps {
  kind: MathVisualizerKind;
  moduleId?: string;
  activeProblem?: MathProblem;
  draftAnswerText?: string;
  onSendToAnswer?: (value: string) => void;
}

export default memo(function EngineeringMathVisualizerBundle({
  kind,
  moduleId,
  onSendToAnswer,
}: EngineeringMathVisualizerBundleProps) {
  switch (kind) {
    case 'em-rref-matrix':
      return <EmRrefMatrixLab onSendToAnswer={onSendToAnswer} />;
    case 'em-eigen-transform':
      return <EmEigenTransformLab moduleId={moduleId} onSendToAnswer={onSendToAnswer} />;
    case 'em-vector-field':
      return <EmVectorFieldLab onSendToAnswer={onSendToAnswer} />;
    case 'em-jacobian-line':
      return <EmJacobianLineLab moduleId={moduleId} onSendToAnswer={onSendToAnswer} />;
    case 'em-surface-flux':
    default:
      return <EmSurfaceFluxLab moduleId={moduleId} onSendToAnswer={onSendToAnswer} />;
  }
});
