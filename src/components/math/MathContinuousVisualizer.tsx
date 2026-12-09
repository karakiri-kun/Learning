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

  if (mode === 'gaussian') {
    const minZ = -3.5;
    const maxZ = 3.5;
    const pdf = (z: number) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
    const peak = pdf(0);
    shadePoints.push('16,92');
    for (let i = 0; i <= 90; i++) {
      const z = minZ + (i / 90) * (maxZ - minZ);
      const px = 16 + ((z - minZ) / (maxZ - minZ)) * 328;
      const py = 92 - (pdf(z) / peak) * 74;
      points.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      if (z <= zCut) shadePoints.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    cutPx = 16 + ((zCut - minZ) / (maxZ - minZ)) * 328;
    shadePoints.push(`${cutPx.toFixed(1)},92`);
    const phiVal = standardNormalCdf(zCut);
    primaryReadout = `Φ(${zCut.toFixed(2)}) = ${(phiVal * 100).toFixed(2)}%`;
    secondaryReadout = `Q(${zCut.toFixed(2)}) = ${((1 - phiVal) * 100).toFixed(2)}%`;
    cutLabel = `z=${zCut.toFixed(2)}`;
  } else if (mode === 'uniform') {
    shadePoints.push('16,92', '16,32');
    points.push('16,92', '16,32', '344,32', '344,92');
    cutPx = 16 + uCut * 328;
    shadePoints.push(`${cutPx.toFixed(1)},32`, `${cutPx.toFixed(1)},92`);
    primaryReadout = `P(U ≤ ${uCut.toFixed(2)}) = ${(uCut * 100).toFixed(1)}%`;
    secondaryReadout = `P(U > ${uCut.toFixed(2)}) = ${((1 - uCut) * 100).toFixed(1)}%`;
    cutLabel = `x=${uCut.toFixed(2)}`;
  } else {
    const effK = mode === 'exponential' ? 1 : k;
    const maxX = 16;
    const pdf = (x: number) => {
      if (x < 0) return 0;
      let fact = 1;
      for (let i = 2; i < effK; i++) fact *= i;
      return (Math.pow(lambda, effK) * Math.pow(x, effK - 1) * Math.exp(-lambda * x)) / fact;
    };
    let peak = 0.1;
    for (let i = 0; i <= 90; i++) peak = Math.max(peak, pdf((i / 90) * maxX));
    shadePoints.push('16,92');
    for (let i = 0; i <= 90; i++) {
      const x = (i / 90) * maxX;
      const px = 16 + (x / maxX) * 328;
      const py = 92 - (pdf(x) / peak) * 74;
      points.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      if (x <= thresholdX) shadePoints.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    cutPx = 16 + (Math.min(thresholdX, maxX) / maxX) * 328;
    shadePoints.push(`${cutPx.toFixed(1)},92`);
    const cdfVal = erlangCdf(thresholdX, effK, lambda);
    primaryReadout = `P(T ≤ ${thresholdX}) = ${(cdfVal * 100).toFixed(2)}%`;
    secondaryReadout = `P(T > ${thresholdX}) = ${((1 - cdfVal) * 100).toFixed(2)}%`;
    cutLabel = `x=${thresholdX}`;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex items-center gap-1 p-0.5 rounded-md bg-[var(--surface-panel)] border border-[var(--border-subtle)]">
          {(['exponential', 'erlang', 'gaussian', 'uniform'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-2 py-1 rounded text-[11px] font-mono capitalize transition-colors ${
                mode === m ? 'bg-white/[0.12] text-white' : 'text-[var(--text-muted)] hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="text-[11px] font-mono tabular-nums flex items-center gap-2">
          <span className="text-emerald-300">{primaryReadout}</span>
          <span className="text-amber-300">{secondaryReadout}</span>
        </div>
      </div>

      {mode === 'gaussian' ? (
        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Standard Normal Cutoff z</span>
            <span className="text-sky-300">z = {zCut.toFixed(2)}</span>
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
        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Uniform(0, 1) Cutoff x</span>
            <span className="text-sky-300">x = {uCut.toFixed(2)}</span>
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {mode === 'erlang' ? (
            <label className="block space-y-1 text-xs text-[#C5CBD6]">
              <div className="flex justify-between font-mono tabular-nums">
                <span>Erlang stages k (λ = {lambda.toFixed(1)})</span>
                <span className="text-emerald-300">k = {k} · E[T] = {(k / lambda).toFixed(1)}</span>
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
          ) : (
            <label className="block space-y-1 text-xs text-[#C5CBD6]">
              <div className="flex justify-between font-mono tabular-nums">
                <span>Rate λ (E[T] = 1/λ)</span>
                <span className="text-emerald-300">λ = {lambda.toFixed(2)} · E[T] = {(1 / lambda).toFixed(1)}</span>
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
          )}

          <label className="block space-y-1 text-xs text-[#C5CBD6]">
            <div className="flex justify-between font-mono tabular-nums">
              <span>Cutoff x</span>
              <span className="text-sky-300">x = {thresholdX}</span>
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
        viewBox="0 0 360 108"
        className="w-full h-28 bg-[#111214] rounded border border-[#262A34]"
        role="img"
        aria-label={`${mode} density curve with shaded cumulative area`}
      >
        <polygon points={shadePoints.join(' ')} fill="rgba(16, 185, 129, 0.25)" />
        <polyline points={points.join(' ')} fill="none" stroke="#10B981" strokeWidth="2" />
        <line x1={cutPx} y1={14} x2={cutPx} y2={92} stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="3 3" />
        <line x1="16" y1="92" x2="344" y2="92" stroke="#374151" strokeWidth="1" />
        <text x={cutPx} y={104} textAnchor="middle" fill="#38BDF8" fontSize="9" fontFamily="monospace">
          {cutLabel}
        </text>
      </svg>
    </div>
  );
}
