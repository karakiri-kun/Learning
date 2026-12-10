import { useEffect, useState } from 'react';
import type { MathProblem } from '../../types/course';
import { erlangCdf, standardNormalCdf } from '../../utils/math/safeMathEvaluator';

type CurveMode = 'exponential' | 'erlang' | 'gaussian' | 'uniform';

function inferCurveMode(problem?: MathProblem): CurveMode {
  if (!problem) return 'erlang';
  const hay = `${problem.id} ${problem.title} ${problem.prompt}`.toLowerCase();
  if (/gaussian|normal|standardiz|phi\(|qfunc|\u03a6/.test(hay)) return 'gaussian';
  if (/uniform/.test(hay)) return 'uniform';
  if (/erlang|k-th|3rd|4th/.test(hay)) return 'erlang';
  if (/exponential|memoryless|hazard/.test(hay)) return 'exponential';
  return 'erlang';
}

const MODE_INTUITION: Record<CurveMode, { title: string; guide: string }> = {
  exponential: {
    title: 'Exponential(λ) — Waiting Time for 1st Arrival (Memoryless)',
    guide: 'Shaded emerald area to the LEFT of x = P(T ≤ x) = 1 − e^(−λx). Unshaded right tail = P(T > x) = e^(−λx). Higher λ makes arrivals faster (mean 1/λ shrinks).',
  },
  erlang: {
    title: 'Erlang(k, λ) — Waiting Time for k-th Arrival (Sum of k Exponentials)',
    guide: 'Adding k independent Exp(λ) waiting times shifts the peak right to (k−1)/λ with mean E[T] = k/λ. At k = 1 it reduces to Exponential.',
  },
  gaussian: {
    title: 'Standard Normal Z ~ N(0, 1) — Cumulative Φ(z) vs. Tail Q(z)',
    guide: 'Shaded left area = Φ(z) = P(Z ≤ z). Unshaded right tail = Q(z) = 1 − Φ(z). Always standardize first via z = (x − μ)/σ!',
  },
  uniform: {
    title: 'Uniform(0, 1) — Flat Constant Density',
    guide: 'Every sub-interval of the same width has equal probability: shaded area to the left of x is simply the rectangle width x × 1 = x.',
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
  const shadePoints: string[] = [];
  let cutPx = 180;
  let primaryReadout = '';
  let secondaryReadout = '';
  let cutLabel = '';
  let axisTicks: Array<{ px: number; label: string }> = [];

  if (mode === 'gaussian') {
    const minZ = -3.5;
    const maxZ = 3.5;
    const toPx = (z: number) => 20 + ((z - minZ) / (maxZ - minZ)) * 320;
    const pdf = (z: number) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
    const peak = pdf(0);
    shadePoints.push('20,94');
    for (let i = 0; i <= 90; i++) {
      const z = minZ + (i / 90) * (maxZ - minZ);
      const px = toPx(z);
      const py = 94 - (pdf(z) / peak) * 74;
      points.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      if (z <= zCut) shadePoints.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    cutPx = toPx(zCut);
    shadePoints.push(`${cutPx.toFixed(1)},94`);
    const phiVal = standardNormalCdf(zCut);
    primaryReadout = `Left Φ(${zCut.toFixed(2)}) = ${(phiVal * 100).toFixed(2)}%`;
    secondaryReadout = `Right Q(${zCut.toFixed(2)}) = ${((1 - phiVal) * 100).toFixed(2)}%`;
    cutLabel = `z=${zCut.toFixed(2)}`;
    axisTicks = [-3, -2, -1, 0, 1, 2, 3].map((z) => ({ px: toPx(z), label: `${z}σ` }));
  } else if (mode === 'uniform') {
    const toPx = (u: number) => 20 + u * 320;
    shadePoints.push('20,94', '20,34');
    points.push('20,94', '20,34', '340,34', '340,94');
    cutPx = toPx(uCut);
    shadePoints.push(`${cutPx.toFixed(1)},34`, `${cutPx.toFixed(1)},94`);
    primaryReadout = `Left P(U ≤ ${uCut.toFixed(2)}) = ${(uCut * 100).toFixed(1)}%`;
    secondaryReadout = `Right P(U > ${uCut.toFixed(2)}) = ${((1 - uCut) * 100).toFixed(1)}%`;
    cutLabel = `x=${uCut.toFixed(2)}`;
    axisTicks = [0, 0.25, 0.5, 0.75, 1].map((u) => ({ px: toPx(u), label: u.toFixed(2) }));
  } else {
    const effK = mode === 'exponential' ? 1 : k;
    const maxX = 16;
    const toPx = (x: number) => 20 + (x / maxX) * 320;
    const pdf = (x: number) => {
      if (x < 0) return 0;
      let fact = 1;
      for (let i = 2; i < effK; i++) fact *= i;
      return (Math.pow(lambda, effK) * Math.pow(x, effK - 1) * Math.exp(-lambda * x)) / fact;
    };
    let peak = 0.1;
    for (let i = 0; i <= 90; i++) peak = Math.max(peak, pdf((i / 90) * maxX));
    shadePoints.push('20,94');
    for (let i = 0; i <= 90; i++) {
      const x = (i / 90) * maxX;
      const px = toPx(x);
      const py = 94 - (pdf(x) / peak) * 74;
      points.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      if (x <= thresholdX) shadePoints.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    cutPx = toPx(Math.min(thresholdX, maxX));
    shadePoints.push(`${cutPx.toFixed(1)},94`);
    const cdfVal = erlangCdf(thresholdX, effK, lambda);
    primaryReadout = `Left P(T ≤ ${thresholdX}) = ${(cdfVal * 100).toFixed(2)}%`;
    secondaryReadout = `Right P(T > ${thresholdX}) = ${((1 - cdfVal) * 100).toFixed(2)}%`;
    cutLabel = `x=${thresholdX}`;
    axisTicks = [0, 4, 8, 12, 16].map((x) => ({ px: toPx(x), label: String(x) }));
  }

  const info = MODE_INTUITION[mode];

  return (
    <div data-testid="continuous-curves-visualizer" className="space-y-3">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="space-y-0.5 max-w-xl">
          <div className="text-xs font-semibold text-[#ECEEF2]">{info.title}</div>
          <p className="text-[11px] text-[#9CA3AF]">{info.guide}</p>
        </div>
        <div className="inline-flex items-center gap-1 p-0.5 rounded-md bg-[var(--surface-panel)] border border-[var(--border-subtle)] shrink-0">
          {(['exponential', 'erlang', 'gaussian', 'uniform'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-2 py-1 rounded text-[11px] font-mono capitalize transition-colors ${
                mode === m ? 'bg-white/[0.12] text-white font-semibold' : 'text-[var(--text-muted)] hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {mode === 'gaussian' ? (
        <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Standard Normal Cutoff z (mean 0, σ = 1)</span>
            <span className="text-sky-300 font-semibold">z = {zCut.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={-3}
            max={3}
            step={0.1}
            value={zCut}
            onChange={(e) => setZCut(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
        </label>
      ) : mode === 'uniform' ? (
        <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Uniform(0, 1) Cutoff x</span>
            <span className="text-sky-300 font-semibold">x = {uCut.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.05}
            max={0.95}
            step={0.05}
            value={uCut}
            onChange={(e) => setUCut(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
        </label>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {mode === 'erlang' && (
            <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
              <div className="flex justify-between font-mono tabular-nums">
                <span>Stages k</span>
                <span className="text-emerald-300 font-semibold">k = {k}</span>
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
          )}
          <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
            <div className="flex justify-between font-mono tabular-nums">
              <span>Rate λ</span>
              <span className="text-emerald-300 font-semibold">
                λ = {lambda.toFixed(1)} (E[T] = {((mode === 'erlang' ? k : 1) / lambda).toFixed(1)})
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1.5}
              step={0.1}
              value={lambda}
              onChange={(e) => setLambda(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </label>
          <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
            <div className="flex justify-between font-mono tabular-nums">
              <span>Cutoff x</span>
              <span className="text-sky-300 font-semibold">x = {thresholdX}</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={15}
              step={0.5}
              value={thresholdX}
              onChange={(e) => setThresholdX(Number(e.target.value))}
              className="w-full accent-sky-500"
            />
          </label>
        </div>
      )}

      <svg
        viewBox="0 0 360 116"
        className="w-full h-32 bg-[#111214] rounded border border-[#262A34]"
        role="img"
        aria-label={`${mode} density curve with shaded cumulative area`}
      >
        <polygon points={shadePoints.join(' ')} fill="rgba(16, 185, 129, 0.28)" />
        <polyline points={points.join(' ')} fill="none" stroke="#10B981" strokeWidth="2.1" />
        <line x1={cutPx} y1={14} x2={cutPx} y2={94} stroke="#38BDF8" strokeWidth="1.6" strokeDasharray="3 3" />
        <line x1="20" y1="94" x2="340" y2="94" stroke="#374151" strokeWidth="1" />
        <text x={Math.min(326, Math.max(36, cutPx))} y={12} textAnchor="middle" fill="#7DD3FC" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
          {cutLabel}
        </text>
        {axisTicks.map((t) => (
          <g key={t.label}>
            <line x1={t.px} y1={92} x2={t.px} y2={96} stroke="#4B5563" />
            <text x={t.px} y={108} textAnchor="middle" fill="#8B92A0" fontSize="8.5" fontFamily="monospace">
              {t.label}
            </text>
          </g>
        ))}
      </svg>

      <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34] text-emerald-300 font-semibold">
          {primaryReadout}
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34] text-amber-300 font-semibold">
          {secondaryReadout}
        </div>
      </div>
    </div>
  );
}
