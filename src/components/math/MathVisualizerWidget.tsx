import { memo, useState } from 'react';
import type { MathVisualizerKind } from '../../types/course';
import { binomialPmf, erlangCdf, poissonPmf } from '../../utils/math/safeMathEvaluator';
import {
  DerivedTowerVisualizer,
  DiscreteCdfVisualizer,
  LlnCltBoundsVisualizer,
  RandomVectorMmseVisualizer,
} from './MathAdvancedVisualizers';
import { MarkovPowersVisualizer } from './MathMarkovVisualizer';
import {
  AdcSamplingVisualizer,
  PoleZeroModesVisualizer,
  SignalOpsVisualizer,
} from './SignalsCoreVisualizers';
import {
  CtftSincVisualizer,
  LaplaceSPlaneVisualizer,
} from './SignalsFrequencyVisualizers';
import {
  DftFftVisualizer,
  FourierFilterVisualizer,
  LaplaceConvVisualizer,
} from './SignalsTransformVisualizers';

interface MathVisualizerWidgetProps {
  kind: MathVisualizerKind;
}

function BayesTreeVisualizer() {
  const [prevalencePct, setPrevalencePct] = useState(1);
  const [falsePosPct, setFalsePosPct] = useState(5);
  const sensitivity = 0.99;

  const pSick = prevalencePct / 100;
  const pFalsePos = falsePosPct / 100;
  const truePos = pSick * sensitivity;
  const falsePos = (1 - pSick) * pFalsePos;
  const pPos = truePos + falsePos;
  const posteriorPct = pPos > 0 ? (truePos / pPos) * 100 : 0;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Prevalence P(Sick)</span>
            <span className="text-emerald-300">{prevalencePct.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={20}
            step={0.5}
            value={prevalencePct}
            onChange={(e) => setPrevalencePct(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
        </label>

        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>False Positive P(+ | Healthy)</span>
            <span className="text-amber-300">{falsePosPct.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={15}
            step={0.5}
            value={falsePosPct}
            onChange={(e) => setFalsePosPct(Number(e.target.value))}
            className="w-full accent-amber-500"
          />
        </label>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
          <span className="text-[#9CA3AF]">
            Share of positive tests that are truly sick: P(Sick | +)
          </span>
          <span className="text-emerald-300 font-semibold">{posteriorPct.toFixed(2)}%</span>
        </div>
        <div className="h-3 w-full rounded bg-[#111214] border border-[#262A34] overflow-hidden flex">
          <div
            className="h-full bg-emerald-500 transition-all duration-150"
            style={{ width: `${Math.max(2, posteriorPct)}%` }}
            title={`True positives: ${(truePos * 100).toFixed(2)}% of population`}
          />
          <div
            className="h-full bg-amber-500/75 transition-all duration-150"
            style={{ width: `${Math.max(0, 100 - posteriorPct)}%` }}
            title={`False positives: ${(falsePos * 100).toFixed(2)}% of population`}
          />
        </div>
        <div className="flex justify-between text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
          <span>True +: {(truePos * 100).toFixed(2)}% of pop</span>
          <span>Evidence P(+): {(pPos * 100).toFixed(2)}%</span>
          <span>False +: {(falsePos * 100).toFixed(2)}% of pop</span>
        </div>
      </div>
    </div>
  );
}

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

function ContinuousCurvesVisualizer() {
  const [k, setK] = useState(3);
  const [thresholdX, setThresholdX] = useState(6);
  const lambda = 0.5;
  const mean = k / lambda;
  const cdfVal = erlangCdf(thresholdX, k, lambda);

  const points: string[] = [];
  const maxX = 18;
  const pdf = (x: number) => {
    if (x < 0) return 0;
    let fact = 1;
    for (let i = 2; i < k; i++) fact *= i;
    return (Math.pow(lambda, k) * Math.pow(x, k - 1) * Math.exp(-lambda * x)) / fact;
  };
  let peak = 0.1;
  for (let i = 0; i <= 90; i++) {
    const x = (i / 90) * maxX;
    peak = Math.max(peak, pdf(x));
  }
  const shadePoints: string[] = [`16,92`];
  for (let i = 0; i <= 90; i++) {
    const x = (i / 90) * maxX;
    const px = 16 + (x / maxX) * 328;
    const py = 92 - (pdf(x) / peak) * 74;
    points.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    if (x <= thresholdX) {
      shadePoints.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
  }
  const cutPx = 16 + (Math.min(thresholdX, maxX) / maxX) * 328;
  shadePoints.push(`${cutPx.toFixed(1)},92`);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Erlang stages k (λ = 0.5/min)</span>
            <span className="text-emerald-300">k = {k} {k === 1 ? '(Exp)' : ''} · E[T]={mean.toFixed(1)}m</span>
          </div>
          <input
            type="range"
            min={1}
            max={5}
            step={1}
            value={k}
            onChange={(e) => setK(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
        </label>

        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Cutoff time x (minutes)</span>
            <span className="text-sky-300">P(T ≤ {thresholdX}) = {(cdfVal * 100).toFixed(2)}%</span>
          </div>
          <input
            type="range"
            min={1}
            max={16}
            step={0.5}
            value={thresholdX}
            onChange={(e) => setThresholdX(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
        </label>
      </div>

      <svg
        viewBox="0 0 360 108"
        className="w-full h-28 bg-[#111214] rounded border border-[#262A34]"
        role="img"
        aria-label="Erlang density curve with shaded cumulative area"
      >
        <polygon points={shadePoints.join(' ')} fill="rgba(16, 185, 129, 0.25)" />
        <polyline points={points.join(' ')} fill="none" stroke="#10B981" strokeWidth="2" />
        <line x1={cutPx} y1={14} x2={cutPx} y2={92} stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="3 3" />
        <line x1="16" y1="92" x2="344" y2="92" stroke="#374151" strokeWidth="1" />
        <text x={cutPx} y={104} textAnchor="middle" fill="#38BDF8" fontSize="9" fontFamily="monospace">
          x={thresholdX}m
        </text>
      </svg>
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
            {inZoneA ? 'Zone A (y ≥ x): F(x, y) = x⁴' : 'Zone B (y < x): F(x, y) = 2x²y² − y⁴'}
          </div>
          <div className="text-[#ECEEF2]">
            F<sub>X,Y</sub>({xVal.toFixed(2)}, {yVal.toFixed(2)}) = {cdfValue.toFixed(4)}
          </div>
        </div>
      </div>
    </div>
  );
}

function CorrelationSumVisualizer() {
  const [rho, setRho] = useState(0.8);
  const sigma = 8;
  const cov = rho * sigma * sigma;
  const varSum = sigma * sigma + sigma * sigma + 2 * cov;
  const stdSum = Math.sqrt(Math.max(0, varSum));
  const indStd = Math.sqrt(2 * sigma * sigma);

  return (
    <div className="space-y-3">
      <label className="block space-y-1 text-xs text-[#C5CBD6]">
        <div className="flex justify-between font-mono tabular-nums">
          <span>Dual-Core Correlation ρ (X, Y ~ N(70°C, 8²))</span>
          <span className={rho > 0 ? 'text-amber-300' : rho < 0 ? 'text-emerald-300' : 'text-sky-300'}>
            ρ = {rho >= 0 ? `+${rho.toFixed(2)}` : rho.toFixed(2)}
          </span>
        </div>
        <input
          type="range"
          min={-1}
          max={1}
          step={0.1}
          value={rho}
          onChange={(e) => setRho(Number(e.target.value))}
          className="w-full accent-emerald-500"
        />
      </label>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-xs">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Cov[X, Y]</div>
          <div className="text-[#F3F4F6] font-semibold">{cov.toFixed(1)}</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">σ(X + Y)</div>
          <div className="text-emerald-300 font-semibold">{stdSum.toFixed(2)} °C</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">If Indep (ρ=0)</div>
          <div className="text-[#9CA3AF] font-semibold">{indStd.toFixed(2)} °C</div>
        </div>
      </div>

      <p className="text-[11px] text-[#9CA3AF]">
        Notice E[X + Y] stays fixed at <span className="font-mono text-[#ECEEF2]">140.0 °C</span>{' '}
        for every ρ, while Var[X + Y] = 128 + 2·Cov[X, Y] swings from 0 to 256.
      </p>
    </div>
  );
}

export const MathVisualizerWidget = memo(function MathVisualizerWidget({
  kind,
}: MathVisualizerWidgetProps) {
  switch (kind) {
    case 'bayes-tree':
      return <BayesTreeVisualizer />;
    case 'discrete-cdf-steps':
      return <DiscreteCdfVisualizer />;
    case 'binomial-poisson':
      return <BinomialPoissonVisualizer />;
    case 'continuous-curves':
      return <ContinuousCurvesVisualizer />;
    case 'bivariate-support':
      return <BivariateSupportVisualizer />;
    case 'correlation-sum':
      return <CorrelationSumVisualizer />;
    case 'derived-tower':
      return <DerivedTowerVisualizer />;
    case 'random-vector-mmse':
      return <RandomVectorMmseVisualizer />;
    case 'lln-clt-bounds':
      return <LlnCltBoundsVisualizer />;
    case 'markov-powers':
      return <MarkovPowersVisualizer />;
    case 'sns-signal-ops':
      return <SignalOpsVisualizer />;
    case 'sns-pole-zero':
      return <PoleZeroModesVisualizer />;
    case 'sns-adc-sampling':
      return <AdcSamplingVisualizer />;
    case 'sns-laplace-splane':
      return <LaplaceSPlaneVisualizer />;
    case 'sns-laplace-conv':
      return <LaplaceConvVisualizer />;
    case 'sns-fourier-filter':
      return <FourierFilterVisualizer />;
    case 'sns-ctft-sinc':
      return <CtftSincVisualizer />;
    case 'sns-dft-fft':
      return <DftFftVisualizer />;
  }
});
