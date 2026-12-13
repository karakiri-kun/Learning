import { memo, useEffect, useState } from 'react';
import type { MathProblem, MathVisualizerKind } from '../../types/course';
import { binomialPmf, poissonPmf } from '../../utils/math/safeMathEvaluator';
import { extractBinomialPoissonParams } from '../../utils/visualizers/problemParamSync';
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

function BinomialPoissonVisualizer({ activeProblem }: { activeProblem?: MathProblem }) {
  const [n, setN] = useState(50);
  const [lambda, setLambda] = useState(2.4);

  useEffect(() => {
    const parsed = extractBinomialPoissonParams(activeProblem?.prompt);
    if (!parsed) return;
    if (parsed.n !== undefined) setN(parsed.n);
    if (parsed.lambda !== undefined) setLambda(parsed.lambda);
  }, [activeProblem?.id, activeProblem?.prompt]);
  const p = Math.min(0.95, lambda / n);
  const varBinom = lambda * (1 - p);
  const varRatio = 1 - p;
  const maxK = 9;

  const bars = Array.from({ length: maxK + 1 }, (_, k) => ({
    k,
    binom: k <= n ? binomialPmf(k, n, p) : 0,
    poiss: poissonPmf(k, lambda),
  }));
  const maxVal = Math.max(0.25, ...bars.flatMap((b) => [b.binom, b.poiss]));
  const yCeiling = Math.ceil(maxVal * 10) / 10;
  const yTicks = [0, yCeiling * 0.5, yCeiling];

  const toY = (val: number) => 136 - (val / yCeiling) * 112;
  const meanX = 42 + lambda * 36 + 13;

  return (
    <div data-testid="binomial-poisson-visualizer" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-sm font-semibold text-[#F5F7FA]">
            Law of Rare Events: Binomial(n, p) → Poisson(λ = np)
          </div>
          <p className="text-xs text-[#98A1B3]">
            Hold mean λ = np fixed while increasing trials n. As p = λ/n shrinks, Binomial bars lock onto Poisson; when p is large, Binomial variance np(1−p) is noticeably tighter than λ.
          </p>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => { setN(100); setLambda(2.0); }}
            className={`px-2.5 py-1 text-[11px] font-mono rounded-md whitespace-nowrap shrink-0 transition-colors ${
              n === 100 && lambda === 2.0
                ? 'bg-emerald-500/20 border border-emerald-400/45 text-emerald-200'
                : 'bg-white/[0.04] border border-white/[0.08] text-[#D1D7E2] hover:bg-white/[0.09]'
            }`}
          >
            Rare Limit (n=100)
          </button>
          <button
            type="button"
            onClick={() => { setN(6); setLambda(2.4); }}
            className={`px-2.5 py-1 text-[11px] font-mono rounded-md whitespace-nowrap shrink-0 transition-colors ${
              n === 6 && lambda === 2.4
                ? 'bg-amber-500/20 border border-amber-400/45 text-amber-200'
                : 'bg-white/[0.04] border border-white/[0.08] text-[#D1D7E2] hover:bg-white/[0.09]'
            }`}
          >
            Breakdown Trap (n=6)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <label className="space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span className="text-[#D1D7E2]">Trials n (fixed λ = np)</span>
            <span className="text-emerald-300 font-semibold">n = {n} (p = {p.toFixed(3)})</span>
          </div>
          <input
            type="range"
            min={4}
            max={120}
            step={2}
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
            className="w-full accent-emerald-400"
          />
        </label>

        <label className="space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span className="text-[#D1D7E2]">Mean rate λ = np</span>
            <span className="text-sky-300 font-semibold">λ = {lambda.toFixed(1)}</span>
          </div>
          <input
            type="range"
            min={0.6}
            max={4.0}
            step={0.2}
            value={lambda}
            onChange={(e) => setLambda(Number(e.target.value))}
            className="w-full accent-sky-400"
          />
        </label>
      </div>

      <div className="rounded-lg bg-[#0B0E14] border border-white/[0.07] p-3">
        <svg
          viewBox="0 0 416 164"
          className="w-full h-48"
          role="img"
          aria-label="Comparison of Binomial and Poisson PMF bars"
        >
          {yTicks.map((yt) => (
            <g key={yt}>
              <line x1={38} y1={toY(yt)} x2={404} y2={toY(yt)} stroke="rgba(255,255,255,0.07)" />
              <text x={32} y={toY(yt) + 3} textAnchor="end" fill="#6B7280" fontSize="9" fontFamily="monospace">
                {yt.toFixed(2)}
              </text>
            </g>
          ))}
          <line x1={38} y1={136} x2={404} y2={136} stroke="rgba(255,255,255,0.22)" />
          {/* Dashed mean marker mu = lambda */}
          <line x1={meanX} y1={16} x2={meanX} y2={136} stroke="#FBBF24" strokeWidth="1.2" strokeDasharray="3 3" />
          <text x={meanX} y={12} textAnchor="middle" fill="#FDE68A" fontSize="8.5" fontFamily="monospace">
            μ = {lambda.toFixed(1)}
          </text>
          {bars.map((bar, idx) => {
            const x = 42 + idx * 36;
            const bH = Math.max(0, 136 - toY(bar.binom));
            const pH = Math.max(0, 136 - toY(bar.poiss));
            const isPeak = bar.k === Math.round(lambda);
            return (
              <g key={bar.k}>
                <rect x={x} y={136 - bH} width={12} height={bH} fill="#10B981" rx={2} />
                <rect x={x + 14} y={136 - pH} width={12} height={pH} fill="#38BDF8" opacity={0.85} rx={2} />
                {isPeak && (
                  <text x={x + 13} y={Math.min(136 - bH, 136 - pH) - 4} textAnchor="middle" fill="#D1D7E2" fontSize="8" fontFamily="monospace">
                    {bar.binom.toFixed(2)} / {bar.poiss.toFixed(2)}
                  </text>
                )}
                <text x={x + 13} y={152} textAnchor="middle" fill="#8B92A0" fontSize="9.5" fontFamily="monospace">
                  {bar.k}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#98A1B3] flex-wrap gap-2 pt-1 border-t border-white/[0.06]">
        <span>
          <span className="text-emerald-300">■ Binomial Var = {varBinom.toFixed(2)}</span> ·{' '}
          <span className="text-sky-300">■ Poisson Var = {lambda.toFixed(2)}</span>
        </span>
        <span className={varRatio > 0.9 ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
          Ratio 1 − p = {varRatio.toFixed(3)} ({varRatio > 0.9 ? 'tight rare-event match' : 'p too large — Poisson overstates spread'})
        </span>
      </div>
    </div>
  );
}

function BivariateSupportVisualizer() {
  const [xVal, setXVal] = useState(0.75);
  const [yVal, setYVal] = useState(0.45);

  const inZoneA = yVal >= xVal;
  const cdfValue = inZoneA
    ? Math.pow(xVal, 4)
    : 2 * xVal * xVal * yVal * yVal - Math.pow(yVal, 4);

  const toSvgX = (u: number) => 36 + u * 168;
  const toSvgY = (v: number) => 190 - v * 168;

  const polyPoints = inZoneA
    ? `${toSvgX(0)},${toSvgY(0)} ${toSvgX(xVal)},${toSvgY(0)} ${toSvgX(xVal)},${toSvgY(xVal)}`
    : `${toSvgX(0)},${toSvgY(0)} ${toSvgX(xVal)},${toSvgY(0)} ${toSvgX(xVal)},${toSvgY(yVal)} ${toSvgX(yVal)},${toSvgY(yVal)}`;

  return (
    <div data-testid="bivariate-support-visualizer" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-sm font-semibold text-[#F5F7FA]">
            Joint PDF <span className="font-mono text-sky-300">f(u, v) = 8uv</span> on Triangle Support{' '}
            <span className="font-mono text-sky-300">0 ≤ v ≤ u ≤ 1</span>
          </div>
          <p className="text-xs text-[#98A1B3]">
            F(x, y) integrates over the intersection of the amber query box {'{u ≤ x, v ≤ y}'} and the blue support triangle. Watch the green region change from a full triangle (Zone A) to a clipped trapezoid (Zone B)!
          </p>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => { setXVal(0.6); setYVal(0.85); }}
            className={`px-2.5 py-1 text-[11px] font-mono rounded-md whitespace-nowrap shrink-0 transition-colors ${
              inZoneA
                ? 'bg-emerald-500/20 border border-emerald-400/45 text-emerald-200'
                : 'bg-white/[0.04] border border-white/[0.08] text-[#D1D7E2] hover:bg-white/[0.09]'
            }`}
          >
            Zone A (y ≥ x)
          </button>
          <button
            type="button"
            onClick={() => { setXVal(0.8); setYVal(0.45); }}
            className={`px-2.5 py-1 text-[11px] font-mono rounded-md whitespace-nowrap shrink-0 transition-colors ${
              !inZoneA
                ? 'bg-amber-500/20 border border-amber-400/45 text-amber-200'
                : 'bg-white/[0.04] border border-white/[0.08] text-[#D1D7E2] hover:bg-white/[0.09]'
            }`}
          >
            Zone B (y &lt; x)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-5 items-center min-w-0">
        <div className="min-w-0 rounded-lg bg-[#0B0E14] border border-white/[0.07] p-2">
          <svg
            viewBox="0 0 226 218"
            className="w-full h-52"
            role="img"
            aria-label="Triangle support 0 <= v <= u <= 1 with shaded CDF intersection"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <g key={t}>
                <line x1={toSvgX(t)} y1={22} x2={toSvgX(t)} y2={190} stroke="rgba(255,255,255,0.06)" />
                <line x1={36} y1={toSvgY(t)} x2={204} y2={toSvgY(t)} stroke="rgba(255,255,255,0.06)" />
                <text x={toSvgX(t)} y={205} textAnchor="middle" fill="#8B92A0" fontSize="8.5" fontFamily="monospace">
                  {t === 0 || t === 1 ? t : t.toFixed(2)}
                </text>
                <text x={28} y={toSvgY(t) + 3} textAnchor="end" fill="#8B92A0" fontSize="8.5" fontFamily="monospace">
                  {t === 0 || t === 1 ? t : t.toFixed(2)}
                </text>
              </g>
            ))}
            <rect x={36} y={22} width={168} height={168} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
            {/* Support triangle 0 <= v <= u <= 1 */}
            <polygon
              points={`${toSvgX(0)},${toSvgY(0)} ${toSvgX(1)},${toSvgY(0)} ${toSvgX(1)},${toSvgY(1)}`}
              fill="rgba(56, 189, 248, 0.12)"
              stroke="#38BDF8"
              strokeWidth="1.5"
            />
            {/* Dashed query box {u <= x, v <= y} */}
            <rect
              x={toSvgX(0)}
              y={toSvgY(yVal)}
              width={Math.max(0, toSvgX(xVal) - toSvgX(0))}
              height={Math.max(0, toSvgY(0) - toSvgY(yVal))}
              fill="rgba(245, 158, 11, 0.08)"
              stroke="#F59E0B"
              strokeWidth="1.3"
              strokeDasharray="4 3"
            />
            {/* Shaded green intersection */}
            <polygon points={polyPoints} fill="rgba(16, 185, 129, 0.48)" stroke="#34D399" strokeWidth="1.8" />
            {/* Diagonal label */}
            <text x={toSvgX(0.36)} y={toSvgY(0.46)} fill="#7DD3FC" fontSize="9" fontFamily="monospace" transform={`rotate(-45 ${toSvgX(0.36)} ${toSvgY(0.46)})`}>
              v = u
            </text>
            <text x={toSvgX(0.24)} y={toSvgY(0.84)} fill="#6B7280" fontSize="8.5" fontFamily="monospace">
              Zero density
            </text>
            <circle cx={toSvgX(xVal)} cy={toSvgY(yVal)} r={4.5} fill="#F59E0B" stroke="#0B0E14" strokeWidth="1.2" />
            <text
              x={Math.min(182, Math.max(58, toSvgX(xVal) + 8))}
              y={Math.max(34, toSvgY(yVal) - 6)}
              fill="#FDE68A"
              fontSize="9"
              fontFamily="monospace"
              fontWeight="bold"
            >
              ({xVal.toFixed(2)}, {yVal.toFixed(2)})
            </text>
            <text x={208} y={205} fill="#98A1B3" fontSize="9" fontFamily="monospace">u</text>
            <text x={28} y={16} textAnchor="end" fill="#98A1B3" fontSize="9" fontFamily="monospace">v</text>
          </svg>
        </div>

        <div className="min-w-0 space-y-4 text-xs">
          <label className="block space-y-1.5">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-[#D1D7E2]">Query x (right wall u ≤ x)</span>
              <span className="text-emerald-300 font-semibold">x = {xVal.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.0}
              step={0.05}
              value={xVal}
              onChange={(e) => setXVal(Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-[#D1D7E2]">Query y (top roof v ≤ y)</span>
              <span className="text-amber-300 font-semibold">y = {yVal.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.0}
              step={0.05}
              value={yVal}
              onChange={(e) => setYVal(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>

          <div className="pt-3 border-t border-white/[0.08] font-mono tabular-nums space-y-1">
            <div className={inZoneA ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
              {inZoneA
                ? 'Zone A (y ≥ x → full sub-triangle): F(x, y) = x⁴'
                : 'Zone B (y < x → top-clipped trapezoid): F(x, y) = 2x²y² − y⁴'}
            </div>
            <div className="text-lg font-bold text-[#F5F7FA]">
              F<sub>X,Y</sub>({xVal.toFixed(2)}, {yVal.toFixed(2)}) = {cdfValue.toFixed(4)}
            </div>
            <p className="text-[11px] font-sans text-[#98A1B3]">
              {inZoneA
                ? 'Raising y further adds zero probability because the point (x, y) sits in the empty upper half above v = u.'
                : 'Both walls cut through the blue triangle, creating a trapezoid whose area splits into u ∈ [0, y] plus u ∈ [y, x].'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export const ProbabilityVisualizerBundle = memo(function ProbabilityVisualizerBundle({
  kind,
  activeProblem,
  draftAnswerText,
  bayesStateRequest,
  onBayesStateChange,
  onSendToAnswer,
}: {
  kind: MathVisualizerKind;
  activeProblem?: MathProblem;
  draftAnswerText?: string;
  bayesStateRequest?: { prevalence: number; sensitivity: number; falsePos: number; seq: number } | null;
  onBayesStateChange?: (state: import('../math/lessonMissions').BayesLiveState) => void;
  onSendToAnswer?: (value: string) => void;
}) {
  switch (kind) {
    case 'bayes-tree':
      return (
        <BayesAreaVisualizer
          activeProblem={activeProblem}
          draftAnswerText={draftAnswerText}
          externalStateRequest={bayesStateRequest}
          onStateChange={onBayesStateChange}
          onSendToAnswer={onSendToAnswer}
        />
      );
    case 'discrete-cdf-steps':
      return <DiscreteCdfVisualizer />;
    case 'binomial-poisson':
      return <BinomialPoissonVisualizer activeProblem={activeProblem} />;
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
