import { memo, useState } from 'react';
import type { MathVisualizerKind } from '../../types/course';
import {
  AdcSamplingVisualizer,
  SignalOpsVisualizer,
} from '../math/SignalsCoreVisualizers';
import { CtftSincVisualizer } from '../math/SignalsFrequencyVisualizers';
import {
  DftFftVisualizer,
  FourierFilterVisualizer,
} from '../math/SignalsTransformVisualizers';
import { AnimatedConvolutionLab } from './AnimatedConvolutionLab';
import { AsymptoticBodeLab } from './AsymptoticBodeLab';
import { DraggablePoleZeroBode } from './DraggablePoleZeroBode';

const FourierAndBodeLab = memo(function FourierAndBodeLab({
  activeProblem,
}: {
  activeProblem?: import('../../types/course').MathProblem;
}) {
  const isBodeProblem =
    activeProblem != null && /bode|db|decade|asymptot|corner|cutoff/i.test(`${activeProblem.title} ${activeProblem.prompt}`);
  const [subMode, setSubMode] = useState<'bode' | 'harmonics'>(isBodeProblem ? 'bode' : 'harmonics');
  return (
    <div className="space-y-2.5">
      <div className="inline-flex rounded-md bg-white/[0.04] border border-white/[0.08] p-0.5 text-[11px] font-mono">
        <button
          type="button"
          data-testid="sns-m9-tab-bode"
          onClick={() => setSubMode('bode')}
          className={`px-2.5 py-0.5 rounded font-medium ${
            subMode === 'bode' ? 'bg-amber-500/20 text-amber-200' : 'text-ink-muted hover:text-white'
          }`}
        >
          Log-Freq Asymptotic Bode
        </button>
        <button
          type="button"
          data-testid="sns-m9-tab-harmonics"
          onClick={() => setSubMode('harmonics')}
          className={`px-2.5 py-0.5 rounded font-medium ${
            subMode === 'harmonics' ? 'bg-amber-500/20 text-amber-200' : 'text-ink-muted hover:text-white'
          }`}
        >
          RC Square-Wave Harmonics
        </button>
      </div>
      {subMode === 'bode' ? <AsymptoticBodeLab /> : <FourierFilterVisualizer />}
    </div>
  );
});

export const SignalsVisualizerBundle = memo(function SignalsVisualizerBundle({
  kind,
  moduleId,
  activeProblem,
}: {
  kind: MathVisualizerKind;
  moduleId?: string;
  activeProblem?: import('../../types/course').MathProblem;
  draftAnswerText?: string;
  onSendToAnswer?: (value: string) => void;
}) {
  switch (kind) {
    case 'sns-signal-ops':
      return <SignalOpsVisualizer activeProblem={activeProblem} />;
    case 'sns-pole-zero':
      return <DraggablePoleZeroBode domain="z" moduleId={moduleId} activeProblem={activeProblem} />;
    case 'sns-adc-sampling':
      return <AdcSamplingVisualizer activeProblem={activeProblem} />;
    case 'sns-laplace-splane':
      return <DraggablePoleZeroBode domain="s" moduleId={moduleId} activeProblem={activeProblem} />;
    case 'sns-laplace-conv':
      return <AnimatedConvolutionLab />;
    case 'sns-fourier-filter':
      return <FourierAndBodeLab key={activeProblem?.id ?? 'default'} activeProblem={activeProblem} />;
    case 'sns-ctft-sinc':
      return <CtftSincVisualizer />;
    case 'sns-dft-fft':
      return <DftFftVisualizer activeProblem={activeProblem} />;
    default:
      return null;
  }
});

export default SignalsVisualizerBundle;
