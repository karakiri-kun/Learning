import { lazy, memo, Suspense } from 'react';
import type { MathProblem, MathVisualizerKind } from '../../types/course';
import type { MathVerificationResult } from '../../utils/math/mathAnswerVerifier';
import type { DecodedIeee754 } from '../../utils/visualizers/ieee754Bits';
import type { IeeeBitRole } from '../visualizers/Ieee754BitLab';
import { MathVisualBridgeBar } from './MathVisualBridgeBar';

const LazyProbabilityVisualizerBundle = lazy(
  () => import('../visualizers/ProbabilityVisualizerBundle')
);
const LazySignalsVisualizerBundle = lazy(
  () => import('../visualizers/SignalsVisualizerBundle')
);
const LazyLinearAlgebraVisualizerBundle = lazy(
  () => import('../visualizers/LinearAlgebraVisualizerBundle')
);
const LazyIeee754VisualizerBundle = lazy(
  () => import('../visualizers/Ieee754VisualizerBundle')
);
const LazyMicroprocessorVisualizerBundle = lazy(
  () => import('../visualizers/MicroprocessorVisualizerBundle')
);
const LazyEngMathVisualizerBundle = lazy(
  () => import('../visualizers/EngineeringMathVisualizerBundle')
);
const LazyGermanReadingVisualizerBundle = lazy(
  () => import('../visualizers/GermanReadingVisualizerBundle')
);

interface MathVisualizerWidgetProps {
  kind: MathVisualizerKind;
  moduleId?: string;
  initialPresetId?: string;
  activeProblem?: MathProblem;
  draftAnswerText?: string;
  verification?: MathVerificationResult | null;
  highlightField?: IeeeBitRole | null;
  externalPresetRequest?: { presetId: string; seq: number } | null;
  onIeeeStateChange?: (decoded: DecodedIeee754, lastRole: IeeeBitRole | null) => void;
  bayesStateRequest?: { prevalence: number; sensitivity: number; falsePos: number; seq: number } | null;
  onBayesStateChange?: (state: import('./lessonMissions').BayesLiveState) => void;
  onSendToAnswer?: (value: string) => void;
}

function VisualizerFallback() {
  return (
    <div className="py-6 text-xs font-mono text-ink-muted">
      Loading interactive visual lab…
    </div>
  );
}

/**
 * Thin React.lazy router splitting Probability, Signals, Linear Algebra, and IEEE 754
 * visualizers into independent course chunks while wiring live problem <-> visual state.
 */
export const MathVisualizerWidget = memo(function MathVisualizerWidget({
  kind,
  moduleId,
  initialPresetId,
  activeProblem,
  draftAnswerText = '',
  verification,
  highlightField,
  externalPresetRequest,
  onIeeeStateChange,
  bayesStateRequest,
  onBayesStateChange,
  onSendToAnswer,
}: MathVisualizerWidgetProps) {
  const isSignals = kind.startsWith('sns-');
  const isLinalg = kind.startsWith('la-');
  const isIeee = kind.startsWith('ieee754-');
  const isMicroprocessor = kind.startsWith('mp-');
  const isEngMath = kind.startsWith('em-');
  const isGermanReading = kind === 'ger-syntax-lab';

  return (
    <div className="space-y-3">
      <Suspense fallback={<VisualizerFallback />}>
        {isGermanReading ? (
          <LazyGermanReadingVisualizerBundle moduleId={moduleId} />
        ) : isSignals ? (
          <LazySignalsVisualizerBundle
            kind={kind}
            moduleId={moduleId}
            activeProblem={activeProblem}
            draftAnswerText={draftAnswerText}
            onSendToAnswer={onSendToAnswer}
          />
        ) : isLinalg ? (
          <LazyLinearAlgebraVisualizerBundle
            kind={kind}
            moduleId={moduleId}
            activeProblem={activeProblem}
            draftAnswerText={draftAnswerText}
            onSendToAnswer={onSendToAnswer}
          />
        ) : isIeee ? (
          <LazyIeee754VisualizerBundle
            kind={kind}
            initialPresetId={initialPresetId}
            activeProblem={activeProblem}
            draftAnswerText={draftAnswerText}
            highlightField={highlightField}
            externalPresetRequest={externalPresetRequest}
            onIeeeStateChange={onIeeeStateChange}
            onSendToAnswer={onSendToAnswer}
          />
        ) : isMicroprocessor ? (
          <LazyMicroprocessorVisualizerBundle
            kind={kind}
            moduleId={moduleId}
            activeProblem={activeProblem}
            draftAnswerText={draftAnswerText}
            onSendToAnswer={onSendToAnswer}
          />
        ) : isEngMath ? (
          <LazyEngMathVisualizerBundle
            kind={kind}
            moduleId={moduleId}
            activeProblem={activeProblem}
            draftAnswerText={draftAnswerText}
            onSendToAnswer={onSendToAnswer}
          />
        ) : (
          <LazyProbabilityVisualizerBundle
            kind={kind}
            activeProblem={activeProblem}
            draftAnswerText={draftAnswerText}
            bayesStateRequest={bayesStateRequest}
            onBayesStateChange={onBayesStateChange}
            onSendToAnswer={onSendToAnswer}
          />
        )}
      </Suspense>

      {!isIeee && !isGermanReading && (
        <MathVisualBridgeBar
          activeProblem={activeProblem}
          draftAnswerText={draftAnswerText}
          verification={verification}
          onSendToAnswer={onSendToAnswer}
        />
      )}
    </div>
  );
});
