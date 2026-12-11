import { lazy, memo, Suspense } from 'react';
import type { MathProblem, MathVisualizerKind } from '../../types/course';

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

interface MathVisualizerWidgetProps {
  kind: MathVisualizerKind;
  activeProblem?: MathProblem;
}

function VisualizerFallback() {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-black/20 p-4 text-xs font-mono text-[var(--text-muted)]">
      Loading interactive visual lab…
    </div>
  );
}

/**
 * Thin React.lazy router splitting Probability, Signals, Linear Algebra, and IEEE 754
 * visualizers into independent course chunks so MathWorkbenchWorkspace stays lean.
 */
export const MathVisualizerWidget = memo(function MathVisualizerWidget({
  kind,
  activeProblem,
}: MathVisualizerWidgetProps) {
  const isSignals = kind.startsWith('sns-');
  const isLinalg = kind.startsWith('la-');
  const isIeee = kind.startsWith('ieee754-');
  return (
    <Suspense fallback={<VisualizerFallback />}>
      {isSignals ? (
        <LazySignalsVisualizerBundle kind={kind} activeProblem={activeProblem} />
      ) : isLinalg ? (
        <LazyLinearAlgebraVisualizerBundle kind={kind} activeProblem={activeProblem} />
      ) : isIeee ? (
        <LazyIeee754VisualizerBundle kind={kind} activeProblem={activeProblem} />
      ) : (
        <LazyProbabilityVisualizerBundle kind={kind} activeProblem={activeProblem} />
      )}
    </Suspense>
  );
});
