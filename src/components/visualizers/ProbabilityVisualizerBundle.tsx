import { memo, useState } from 'react';
import type { MathProblem, MathVisualizerKind } from '../../types/course';
import { binomialPmf, poissonPmf } from '../../utils/math/safeMathEvaluator';
import { ContinuousCurvesVisualizer } from '../math/MathContinuousVisualizer';
import {
  DerivedTowerVisualizer,
  DiscreteCdfVisualizer,
  LlnCltBoundsVisualizer,
  RandomVectorMmseVisualizer,
} from '../math/MathAdvancedVisualizers';
import { MarkovPowersVisualizer } from '../math/MathMarkovVisualizer';
import { BayesAreaVisualizer } from './BayesAreaVisualizer';
import { CorrelationEllipseVisualizer } from './CorrelationEllipseVisualizer';

function BinomialPoissonVisualizer() {
  const [n, setN] = useState(50);
  const [lambda, setLambda] = useState(2.4);
  const p = Math.min(0.95, lambda / n);
  const varRatio = 1 - p;
  const maxK = 8;

  const bars = Array.from({ length: maxK + 1 }, (_, k) => ({
    k,
    binom: k <= n ? binomialPmf(k, n, p) : 0,
    poiss: poissonPmf(k, lambda),
  }));
  const maxVal = Math.max(0.05, ...bars.flatMap((b) => [b.binom, b.poiss]));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Trials n (fixed λ = np)</span>
            <span className="text-emerald-300">n = {n} (p = {p.toFixed(3)})</span>
          </div>
          <input
            type="range"
            min={4}
            max={120}
            step={2}
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
        </label>

        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Mean rate λ = np</span>
            <span className="text-sky-300">λ = {lambda.toFixed(1)}</span>
          </div>
          <input
            type="range"
            min={0.6}
            max={4.0}
            step={0.2}
            value={lambda}
            onChange={(e) => setLambda(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
        </label>
      </div>

      <svg
        viewBox="0 0 360 112"
        className="w-full h-28 bg-[#111214] rounded border border-[#262A34]"
        role="img"
        aria-label="Comparison of Binomial and Poisson PMF bars"
      >
        {bars.map((bar, idx) => {
          const x = 18 + idx * 38;
          const bH = (bar.binom / maxVal) * 76;
          const pH = (bar.poiss / maxVal) * 76;
          return (
            <g key={bar.k}>
              <rect x={x} y={90 - bH} width={12} height={bH} fill="#10B981" rx={1.5} />
              <rect x={x + 14} y={90 - pH} width={12} height={pH} fill="#38BDF8" opacity={0.8} rx={1.5} />
              <text x={x + 13} y={104} textAnchor="middle" fill="#8B92A0" fontSize="9" fontFamily="monospace">
                {bar.k}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#9CA3AF] flex-wrap gap-2">
        <span>Green: Binomial(n, p) · Blue: Poisson(λ)</span>
        <span className={varRatio > 0.9 ? 'text-emerald-300' : 'text-amber-300'}>
          Var/E = 1 − p = {varRatio.toFixed(3)} ({varRatio > 0.9 ? 'close match' : 'Poisson overstates Var'})
        </span>
      </div>
    </div>
  );
}

function BivariateSupportVisualizer() {
  const [xVal, setXVal] = useState(0.75);
  const [yVal, setYVal] = useState(0.5);

  const inZoneA = yVal >= xVal;
  const cdfValue = inZoneA
    ? Math.pow(xVal, 4)
    : 2 * xVal * xVal * yVal * yVal - Math.pow(yVal, 4);

  const toSvgX = (u: number) => 24 + u * 120;
  const toSvgY = (v: number) => 136 - v * 120;

  const polyPoints = inZoneA
    ? `${toSvgX(0)},${toSvgY(0)} ${toSvgX(xVal)},${toSvgY(0)} ${toSvgX(xVal)},${toSvgY(xVal)}`
    : `${toSvgX(0)},${toSvgY(0)} ${toSvgX(xVal)},${toSvgY(0)} ${toSvgX(xVal)},${toSvgY(yVal)} ${toSvgX(yVal)},${toSvgY(yVal)}`;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-medium text-[#ECEEF2]">
          Joint PDF <span className="font-mono text-sky-300">f(u,v) = 8uv</span> on Triangle Support{' '}
          <span className="font-mono text-sky-300">0 ≤ v ≤ u ≤ 1</span>
        </span>
        <span className="text-[#9CA3AF]">
          Sky: Support · Emerald: CDF Region {'{u ≤ x, v ≤ y}'} · Amber dot: Query (x, y)
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-3 items-center">
        <svg
          viewBox="0 0 168 154"
          className="w-full max-w-[170px] mx-auto bg-[#111214] rounded border border-[#262A34]"
          role="img"
          aria-label="CPU triangle support 0 <= v <= u <= 1 with shaded CDF intersection"
        >
          <rect x={24} y={16} width={120} height={120} fill="none" stroke="#2D323E" strokeWidth="1" />
          <polygon
            points={`${toSvgX(0)},${toSvgY(0)} ${toSvgX(1)},${toSvgY(0)} ${toSvgX(1)},${toSvgY(1)}`}
            fill="rgba(56, 189, 248, 0.12)"
            stroke="#38BDF8"
            strokeWidth="1.2"
          />
          <polygon points={polyPoints} fill="rgba(16, 185, 129, 0.42)" stroke="#10B981" strokeWidth="1.5" />
          <circle cx={toSvgX(xVal)} cy={toSvgY(yVal)} r={3.5} fill="#F59E0B" />
          <text x={84} y={150} textAnchor="middle" fill="#8B92A0" fontSize="9" fontFamily="monospace">
            u (0 → 1)
          </text>
          <text x={11} y={76} textAnchor="middle" fill="#8B92A0" fontSize="9" fontFamily="monospace">
            v
          </text>
        </svg>

        <div className="space-y-2.5 text-xs">
          <label className="block space-y-1 text-[#C5CBD6]">
            <div className="flex justify-between font-mono tabular-nums">
              <span>Query x (u ≤ x)</span>
              <span className="text-emerald-300">x = {xVal.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.0}
              step={0.05}
              value={xVal}
              onChange={(e) => setXVal(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </label>

          <label className="block space-y-1 text-[#C5CBD6]">
            <div className="flex justify-between font-mono tabular-nums">
              <span>Query y (v ≤ y)</span>
              <span className="text-amber-300">y = {yVal.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.0}
              step={0.05}
              value={yVal}
              onChange={(e) => setYVal(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </label>

          <div className="pt-1 border-t border-[#242832] font-mono tabular-nums text-[11px] space-y-0.5">
            <div className="text-sky-300">
              {inZoneA
                ? 'Zone A (y ≥ x, top unclipped triangle): F(x, y) = x⁴'
                : 'Zone B (y < x, clipped trapezoid): F(x, y) = 2x²y² − y⁴'}
            </div>
            <div className="text-[#ECEEF2]">
              F<sub>X,Y</sub>({xVal.toFixed(2)}, {yVal.toFixed(2)}) = {cdfValue.toFixed(4)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export const ProbabilityVisualizerBundle = memo(function ProbabilityVisualizerBundle({
  kind,
  activeProblem,
}: {
  kind: MathVisualizerKind;
  activeProblem?: MathProblem;
}) {
  switch (kind) {
    case 'bayes-tree':
      return <BayesAreaVisualizer />;
    case 'discrete-cdf-steps':
      return <DiscreteCdfVisualizer />;
    case 'binomial-poisson':
      return <BinomialPoissonVisualizer />;
    case 'continuous-curves':
      return <ContinuousCurvesVisualizer activeProblem={activeProblem} />;
    case 'bivariate-support':
      return <BivariateSupportVisualizer />;
    case 'correlation-sum':
      return <CorrelationEllipseVisualizer />;
    case 'derived-tower':
      return <DerivedTowerVisualizer />;
    case 'random-vector-mmse':
      return <RandomVectorMmseVisualizer />;
    case 'lln-clt-bounds':
      return <LlnCltBoundsVisualizer />;
    case 'markov-powers':
      return <MarkovPowersVisualizer activeProblem={activeProblem} />;
    default:
      return null;
  }
});

export default ProbabilityVisualizerBundle;
