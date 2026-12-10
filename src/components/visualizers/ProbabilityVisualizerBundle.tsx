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
  const maxK = 9;

  const bars = Array.from({ length: maxK + 1 }, (_, k) => ({
    k,
    binom: k <= n ? binomialPmf(k, n, p) : 0,
    poiss: poissonPmf(k, lambda),
  }));
  const maxVal = Math.max(0.05, ...bars.flatMap((b) => [b.binom, b.poiss]));

  return (
    <div data-testid="binomial-poisson-visualizer" className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-[#ECEEF2]">
            Law of Rare Events: Binomial(n, p) → Poisson(λ = np)
          </span>
          <p className="text-[11px] text-[#9CA3AF]">
            Hold mean λ = np fixed while increasing trials n (so p = λ/n shrinks). When p is small, Binomial and Poisson bars overlap almost perfectly; when p is large, Binomial has tighter variance np(1−p) &lt; λ.
          </p>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => { setN(100); setLambda(2.0); }}
            className="px-2 py-0.5 text-[10.5px] font-mono rounded bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/25"
          >
            Rare Limit (n=100)
          </button>
          <button
            type="button"
            onClick={() => { setN(6); setLambda(2.4); }}
            className="px-2 py-0.5 text-[10.5px] font-mono rounded bg-amber-500/15 border border-amber-400/35 text-amber-200 hover:bg-amber-500/25"
          >
            Breakdown Trap (n=6)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Trials n (fixed λ = np)</span>
            <span className="text-emerald-300 font-semibold">n = {n} (p = {p.toFixed(3)})</span>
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

        <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Mean rate λ = np</span>
            <span className="text-sky-300 font-semibold">λ = {lambda.toFixed(1)}</span>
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
        viewBox="0 0 380 120"
        className="w-full h-32 bg-[#111214] rounded border border-[#262A34]"
        role="img"
        aria-label="Comparison of Binomial and Poisson PMF bars"
      >
        <line x1={16} y1={96} x2={366} y2={96} stroke="#374151" strokeWidth="1" />
        {bars.map((bar, idx) => {
          const x = 18 + idx * 35;
          const bH = (bar.binom / maxVal) * 74;
          const pH = (bar.poiss / maxVal) * 74;
          return (
            <g key={bar.k}>
              <rect x={x} y={96 - bH} width={12} height={bH} fill="#10B981" rx={1.5} />
              <rect x={x + 13} y={96 - pH} width={12} height={pH} fill="#38BDF8" opacity={0.85} rx={1.5} />
              <text x={x + 12} y={110} textAnchor="middle" fill="#8B92A0" fontSize="9" fontFamily="monospace">
                k={bar.k}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#9CA3AF] flex-wrap gap-2">
        <span>Emerald: Binomial(n, p) · Sky: Poisson(λ)</span>
        <span className={varRatio > 0.9 ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
          Var(Bin)/Var(Pois) = 1 − p = {varRatio.toFixed(3)} ({varRatio > 0.9 ? 'tight rare-event match' : 'p too large — Poisson overstates spread'})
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

  const toSvgX = (u: number) => 28 + u * 116;
  const toSvgY = (v: number) => 134 - v * 116;

  const polyPoints = inZoneA
    ? `${toSvgX(0)},${toSvgY(0)} ${toSvgX(xVal)},${toSvgY(0)} ${toSvgX(xVal)},${toSvgY(xVal)}`
    : `${toSvgX(0)},${toSvgY(0)} ${toSvgX(xVal)},${toSvgY(0)} ${toSvgX(xVal)},${toSvgY(yVal)} ${toSvgX(yVal)},${toSvgY(yVal)}`;

  return (
    <div data-testid="bivariate-support-visualizer" className="space-y-2.5">
      <div>
        <span className="text-xs font-semibold text-[#ECEEF2]">
          Joint PDF <span className="font-mono text-sky-300">f(u,v) = 8uv</span> on Triangle Support{' '}
          <span className="font-mono text-sky-300">0 ≤ v ≤ u ≤ 1</span> (Why CDF Splits Into 2 Zones!)
        </span>
        <p className="text-[11px] text-[#9CA3AF]">
          F(x, y) integrates the joint density over the bottom-left rectangle {'{u ≤ x, v ≤ y}'} intersected with the blue support triangle. When y ≥ x the diagonal clips the top (Zone A triangle); when y &lt; x the flat roof v = y clips it (Zone B trapezoid).
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-3 items-center">
        <svg
          viewBox="0 0 176 156"
          className="w-full max-w-[180px] mx-auto bg-[#111214] rounded border border-[#262A34]"
          role="img"
          aria-label="CPU triangle support 0 <= v <= u <= 1 with shaded CDF intersection"
        >
          <rect x={28} y={18} width={116} height={116} fill="none" stroke="#2D323E" strokeWidth="1" />
          {/* Dashed query box {u <= x, v <= y} */}
          <rect
            x={toSvgX(0)}
            y={toSvgY(yVal)}
            width={Math.max(0, toSvgX(xVal) - toSvgX(0))}
            height={Math.max(0, toSvgY(0) - toSvgY(yVal))}
            fill="rgba(245, 158, 11, 0.08)"
            stroke="#F59E0B"
            strokeWidth="1"
            strokeDasharray="3 2"
          />
          <polygon
            points={`${toSvgX(0)},${toSvgY(0)} ${toSvgX(1)},${toSvgY(0)} ${toSvgX(1)},${toSvgY(1)}`}
            fill="rgba(56, 189, 248, 0.12)"
            stroke="#38BDF8"
            strokeWidth="1.3"
          />
          <polygon points={polyPoints} fill="rgba(16, 185, 129, 0.45)" stroke="#10B981" strokeWidth="1.6" />
          <circle cx={toSvgX(xVal)} cy={toSvgY(yVal)} r={3.8} fill="#F59E0B" />
          <text x={toSvgX(0)} y={147} textAnchor="middle" fill="#8B92A0" fontSize="8.5" fontFamily="monospace">0</text>
          <text x={toSvgX(1)} y={147} textAnchor="middle" fill="#8B92A0" fontSize="8.5" fontFamily="monospace">1 (u)</text>
          <text x={18} y={toSvgY(1) + 3} textAnchor="end" fill="#8B92A0" fontSize="8.5" fontFamily="monospace">1</text>
          <text x={18} y={toSvgY(0) + 3} textAnchor="end" fill="#8B92A0" fontSize="8.5" fontFamily="monospace">0</text>
        </svg>

        <div className="space-y-2.5 text-xs">
          <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-[#C5CBD6]">
            <div className="flex justify-between font-mono tabular-nums">
              <span>Query x (vertical wall u ≤ x)</span>
              <span className="text-emerald-300 font-semibold">x = {xVal.toFixed(2)}</span>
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

          <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-[#C5CBD6]">
            <div className="flex justify-between font-mono tabular-nums">
              <span>Query y (horizontal roof v ≤ y)</span>
              <span className="text-amber-300 font-semibold">y = {yVal.toFixed(2)}</span>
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

          <div className="p-2 rounded bg-[#111214] border border-[#262A34] font-mono tabular-nums text-[11px] space-y-0.5">
            <div className="text-sky-300 font-semibold">
              {inZoneA
                ? 'Zone A (y ≥ x → full sub-triangle): F(x, y) = x⁴'
                : 'Zone B (y < x → top clipped trapezoid): F(x, y) = 2x²y² − y⁴'}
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
