import { useEffect, useState } from 'react';
import type { MathProblem } from '../../types/course';
import { erlangCdf, standardNormalCdf } from '../../utils/math/safeMathEvaluator';

type CurveMode = 'exponential' | 'erlang' | 'gaussian' | 'uniform';

function inferCurveMode(problem?: MathProblem): CurveMode {
  if (!problem) return 'exponential';
  const hay = `${problem.id} ${problem.title} ${problem.prompt}`.toLowerCase();
  if (/gaussian|normal|standardiz|phi\(|qfunc|\u03a6/.test(hay)) return 'gaussian';
  if (/uniform/.test(hay)) return 'uniform';
  if (/erlang|k-th|3rd|4th/.test(hay)) return 'erlang';
  if (/exponential|memoryless|hazard/.test(hay)) return 'exponential';
  return 'exponential';
}

const MODE_INTUITION: Record<CurveMode, { title: string; guide: string }> = {
  exponential: {
    title: 'Exponential(λ) — Waiting Time for 1st Arrival (Memoryless)',
    guide: 'Emerald area to the left = P(T ≤ x) = 1 − e^(−λx); amber right tail = survival P(T > x) = e^(−λx). Higher λ makes arrivals faster (mean 1/λ shrinks).',
  },
  erlang: {
    title: 'Erlang(k, λ) — Waiting Time for k-th Arrival (Sum of k Exponentials)',
    guide: 'Adding k independent Exp(λ) waiting times shifts the mean right to E[T] = k/λ and creates a bell-like hump at (k − 1)/λ. At k = 1 it reduces to Exponential.',
  },
  gaussian: {
    title: 'Standard Normal Z ~ N(0, 1) — Left CDF Φ(z) vs. Right Tail Q(z)',
    guide: 'Emerald left area = Φ(z) = P(Z ≤ z); amber right tail = Q(z) = 1 − Φ(z). Always standardize first via z = (x − μ)/σ.',
  },
  uniform: {
    title: 'Uniform(0, 1) — Flat Constant Density',
    guide: 'Every sub-interval of equal width holds equal probability: left emerald rectangle has area x × 1 = x, and right amber rectangle has area 1 − x.',
  },
};

export function ContinuousCurvesVisualizer({ activeProblem }: { activeProblem?: MathProblem }) {
  const [mode, setMode] = useState<CurveMode>(() => inferCurveMode(activeProblem));
  const [k, setK] = useState(3);
  const [lambda, setLambda] = useState(0.5);
  const [thresholdX, setThresholdX] = useState(5);
  const [zCut, setZCut] = useState(1.0);
  const [uCut, setUCut] = useState(0.6);

  useEffect(() => {
    if (activeProblem) setMode(inferCurveMode(activeProblem));
  }, [activeProblem?.id]);

  const points: string[] = [];
  const leftShade: string[] = [];
  const rightShade: string[] = [];
  const baseY = 142;
  const topH = 112;
  let cutPx = 200;
  let meanPx = 200;
  let meanLabel = '';
  let leftPct = 50;
  let rightPct = 50;
  let primaryReadout = '';
  let secondaryReadout = '';
  let cutLabel = '';
  let axisTicks: Array<{ px: number; label: string }> = [];

  if (mode === 'gaussian') {
    const minZ = -3.5;
    const maxZ = 3.5;
    const toPx = (z: number) => 28 + ((z - minZ) / (maxZ - minZ)) * 356;
    const pdf = (z: number) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
    const peak = pdf(0);
    cutPx = toPx(zCut);
    meanPx = toPx(0);
    meanLabel = 'μ = 0';
    const cutY = baseY - (pdf(zCut) / peak) * topH;
    leftShade.push(`28,${baseY}`);
    rightShade.push(`${cutPx.toFixed(1)},${baseY}`, `${cutPx.toFixed(1)},${cutY.toFixed(1)}`);
    for (let i = 0; i <= 100; i++) {
      const z = minZ + (i / 100) * (maxZ - minZ);
      const px = toPx(z);
      const py = baseY - (pdf(z) / peak) * topH;
      points.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      if (z <= zCut) leftShade.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      if (z >= zCut) rightShade.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    leftShade.push(`${cutPx.toFixed(1)},${cutY.toFixed(1)}`, `${cutPx.toFixed(1)},${baseY}`);
    rightShade.push(`384,${baseY}`);
    const phiVal = standardNormalCdf(zCut);
    leftPct = phiVal * 100;
    rightPct = (1 - phiVal) * 100;
    primaryReadout = `Left Φ(${zCut.toFixed(2)}) = ${leftPct.toFixed(2)}%`;
    secondaryReadout = `Right Q(${zCut.toFixed(2)}) = ${rightPct.toFixed(2)}%`;
    cutLabel = `z = ${zCut.toFixed(2)}`;
    axisTicks = [-3, -2, -1, 0, 1, 2, 3].map((z) => ({ px: toPx(z), label: `${z}σ` }));
  } else if (mode === 'uniform') {
    const toPx = (u: number) => 28 + u * 356;
    const flatY = baseY - 88;
    cutPx = toPx(uCut);
    meanPx = toPx(0.5);
    meanLabel = 'E[U] = 0.5';
    points.push(`28,${baseY}`, `28,${flatY}`, `384,${flatY}`, `384,${baseY}`);
    leftShade.push(`28,${baseY}`, `28,${flatY}`, `${cutPx.toFixed(1)},${flatY}`, `${cutPx.toFixed(1)},${baseY}`);
    rightShade.push(`${cutPx.toFixed(1)},${baseY}`, `${cutPx.toFixed(1)},${flatY}`, `384,${flatY}`, `384,${baseY}`);
    leftPct = uCut * 100;
    rightPct = (1 - uCut) * 100;
    primaryReadout = `Left P(U ≤ ${uCut.toFixed(2)}) = ${leftPct.toFixed(1)}%`;
    secondaryReadout = `Right P(U > ${uCut.toFixed(2)}) = ${rightPct.toFixed(1)}%`;
    cutLabel = `x = ${uCut.toFixed(2)}`;
    axisTicks = [0, 0.25, 0.5, 0.75, 1].map((u) => ({ px: toPx(u), label: u.toFixed(2) }));
  } else {
    const effK = mode === 'exponential' ? 1 : k;
    const maxX = 16;
    const toPx = (x: number) => 28 + (x / maxX) * 356;
    const pdf = (x: number) => {
      if (x < 0) return 0;
      let fact = 1;
      for (let i = 2; i < effK; i++) fact *= i;
      return (Math.pow(lambda, effK) * Math.pow(x, effK - 1) * Math.exp(-lambda * x)) / fact;
    };
    let peak = 0.08;
    for (let i = 0; i <= 100; i++) peak = Math.max(peak, pdf((i / 100) * maxX));
    cutPx = toPx(Math.min(thresholdX, maxX));
    const meanVal = effK / lambda;
    meanPx = toPx(Math.min(maxX, meanVal));
    meanLabel = `E[T]=${meanVal.toFixed(1)}`;
    const cutY = baseY - (pdf(thresholdX) / peak) * topH;
    leftShade.push(`28,${baseY}`);
    rightShade.push(`${cutPx.toFixed(1)},${baseY}`, `${cutPx.toFixed(1)},${cutY.toFixed(1)}`);
    for (let i = 0; i <= 100; i++) {
      const x = (i / 100) * maxX;
      const px = toPx(x);
      const py = baseY - (pdf(x) / peak) * topH;
      points.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      if (x <= thresholdX) leftShade.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      if (x >= thresholdX) rightShade.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    leftShade.push(`${cutPx.toFixed(1)},${cutY.toFixed(1)}`, `${cutPx.toFixed(1)},${baseY}`);
    rightShade.push(`384,${baseY}`);
    const cdfVal = erlangCdf(thresholdX, effK, lambda);
    leftPct = cdfVal * 100;
    rightPct = (1 - cdfVal) * 100;
    primaryReadout = `Left P(T ≤ ${thresholdX}) = ${leftPct.toFixed(2)}%`;
    secondaryReadout = `Right P(T > ${thresholdX}) = ${rightPct.toFixed(2)}%`;
    cutLabel = `x = ${thresholdX}`;
    axisTicks = [0, 4, 8, 12, 16].map((x) => ({ px: toPx(x), label: String(x) }));
  }

  const info = MODE_INTUITION[mode];

  return (
    <div data-testid="continuous-curves-visualizer" className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="space-y-0.5 max-w-xl">
          <div className="text-sm font-semibold text-[#F5F7FA]">{info.title}</div>
          <p className="text-xs text-[#98A1B3]">{info.guide}</p>
        </div>
        <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08] shrink-0">
          {(['exponential', 'erlang', 'gaussian', 'uniform'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono capitalize whitespace-nowrap shrink-0 transition-colors ${
                mode === m ? 'bg-white/[0.14] text-white font-semibold' : 'text-[#98A1B3] hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {mode === 'gaussian' ? (
        <label className="block space-y-1.5 text-xs">
          <div className="flex justify-between font-mono tabular-nums">
            <span className="text-[#D1D7E2]">Standard Normal Cutoff z (mean 0, σ = 1)</span>
            <span className="text-sky-300 font-semibold">z = {zCut.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={-3}
            max={3}
            step={0.1}
            value={zCut}
            onChange={(e) => setZCut(Number(e.target.value))}
            className="w-full accent-sky-400"
          />
        </label>
      ) : mode === 'uniform' ? (
        <label className="block space-y-1.5 text-xs">
          <div className="flex justify-between font-mono tabular-nums">
            <span className="text-[#D1D7E2]">Uniform(0, 1) Cutoff x</span>
            <span className="text-sky-300 font-semibold">x = {uCut.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.05}
            max={0.95}
            step={0.05}
            value={uCut}
            onChange={(e) => setUCut(Number(e.target.value))}
            className="w-full accent-sky-400"
          />
        </label>
      ) : (
        <div className={`grid grid-cols-1 ${mode === 'erlang' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-4 text-xs`}>
          {mode === 'erlang' && (
            <label className="block space-y-1.5">
              <div className="flex justify-between font-mono tabular-nums">
                <span className="text-[#D1D7E2]">Wait for k-th arrival</span>
                <span className="text-emerald-300 font-semibold">k = {k}</span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={k}
                onChange={(e) => setK(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </label>
          )}
          <label className="block space-y-1.5">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-[#D1D7E2]">Rate λ (per min)</span>
              <span className="text-emerald-300 font-semibold">
                λ = {lambda.toFixed(1)} (E[T]={((mode === 'erlang' ? k : 1) / lambda).toFixed(1)})
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1.5}
              step={0.1}
              value={lambda}
              onChange={(e) => setLambda(Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
          </label>
          <label className="block space-y-1.5">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-[#D1D7E2]">Time limit x (min)</span>
              <span className="text-sky-300 font-semibold">x = {thresholdX}</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={15}
              step={0.5}
              value={thresholdX}
              onChange={(e) => setThresholdX(Number(e.target.value))}
              className="w-full accent-sky-400"
            />
          </label>
        </div>
      )}

      <div className="rounded-lg bg-[#0B0E14] border border-white/[0.07] p-3">
        <svg
          viewBox="0 0 412 172"
          className="w-full h-48"
          role="img"
          aria-label={`${mode} density curve with shaded left cumulative probability and right survival tail`}
        >
          {[0.33, 0.66, 1].map((frac) => (
            <line
              key={frac}
              x1={28}
              y1={baseY - frac * topH}
              x2={384}
              y2={baseY - frac * topH}
              stroke="rgba(255,255,255,0.05)"
            />
          ))}
          {/* Dual complementary shading: Left Emerald vs Right Amber */}
          <polygon points={leftShade.join(' ')} fill="rgba(16, 185, 129, 0.30)" />
          <polygon points={rightShade.join(' ')} fill="rgba(245, 158, 11, 0.22)" />
          <polyline points={points.join(' ')} fill="none" stroke="#34D399" strokeWidth="2.3" />
          {/* Mean reference marker */}
          <line x1={meanPx} y1={24} x2={meanPx} y2={baseY} stroke="rgba(148,163,184,0.45)" strokeWidth="1" strokeDasharray="2 3" />
          <text x={Math.min(372, Math.max(44, meanPx))} y={168} textAnchor="middle" fill="#9CA3AF" fontSize="8.5" fontFamily="monospace">
            {meanLabel}
          </text>
          {/* Active cutoff line */}
          <line x1={cutPx} y1={20} x2={cutPx} y2={baseY} stroke="#38BDF8" strokeWidth="1.8" strokeDasharray="4 3" />
          <line x1={28} y1={baseY} x2={384} y2={baseY} stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
          <text
            x={Math.min(364, Math.max(48, cutPx))}
            y={14}
            textAnchor="middle"
            fill="#7DD3FC"
            fontSize="9.5"
            fontFamily="monospace"
            fontWeight="bold"
          >
            {cutLabel}
          </text>
          {/* In-area percentage tags */}
          {cutPx > 90 && (
            <text x={Math.max(58, (28 + cutPx) / 2)} y={baseY - 14} textAnchor="middle" fill="#6EE7B7" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
              {leftPct.toFixed(1)}%
            </text>
          )}
          {cutPx < 325 && (
            <text x={Math.min(354, (cutPx + 384) / 2)} y={baseY - 14} textAnchor="middle" fill="#FDE68A" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
              {rightPct.toFixed(1)}%
            </text>
          )}
          {axisTicks.map((t) => (
            <g key={t.label}>
              <line x1={t.px} y1={baseY - 2} x2={t.px} y2={baseY + 3} stroke="#6B7280" />
              <text x={t.px} y={baseY + 14} textAnchor="middle" fill="#8B92A0" fontSize="9" fontFamily="monospace">
                {t.label}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="flex items-center justify-between gap-4 flex-wrap pt-2 border-t border-white/[0.06] text-xs font-mono tabular-nums">
        <span className="text-emerald-300 font-semibold">■ {primaryReadout}</span>
        <span className="text-amber-300 font-semibold">■ {secondaryReadout}</span>
      </div>
    </div>
  );
}
