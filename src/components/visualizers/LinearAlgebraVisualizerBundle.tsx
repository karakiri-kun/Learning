import { memo, useMemo, useState } from 'react';
import type { MathProblem, MathVisualizerKind } from '../../types/course';
import {
  SAMPLE_LS_POINTS,
  solveCls2dKkt,
  solveTikhonovLine,
} from '../../utils/visualizers/linalgVisualizerMath';
import { MatrixDynamicsLab, VectorGeometryLab } from './LinalgCoreLabs';

const LeastSquaresRegularizationLab = memo(function LeastSquaresRegularizationLab() {
  const [logLambda, setLogLambda] = useState(-0.3);
  const lambda = Math.pow(10, logLambda);

  const unreg = useMemo(() => solveTikhonovLine(SAMPLE_LS_POINTS, 0), []);
  const current = useMemo(() => solveTikhonovLine(SAMPLE_LS_POINTS, lambda), [lambda]);
  const paretoPts = useMemo(() => {
    const out: Array<{ j1: number; j2: number }> = [];
    for (let i = -20; i <= 20; i++) {
      const l = Math.pow(10, i / 10);
      const res = solveTikhonovLine(SAMPLE_LS_POINTS, l);
      out.push({ j1: res.j1DataResidual, j2: res.j2ParamNormSq });
    }
    return out;
  }, []);

  const lx = (x: number) => 122 + x * 40;
  const ly = (y: number) => 116 - y * 22;
  const maxJ1 = Math.max(...paretoPts.map((p) => p.j1), 1);
  const maxJ2 = Math.max(...paretoPts.map((p) => p.j2), 1);
  const px = (j1: number) => 28 + (j1 / maxJ1) * 192;
  const py = (j2: number) => 138 - (j2 / maxJ2) * 110;

  return (
    <div className="rounded-xl border border-violet-500/20 bg-violet-950/15 p-3.5 space-y-3" data-testid="la-vis-ls-reg">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-violet-300">
            Interactive Lab · Least Squares (Aᵀr = 0) &amp; Tikhonov Pareto Trade-Off
          </p>
          <p className="text-[11.5px] text-gray-300">
            Red vertical bars = prediction errors <span className="font-mono">r = y − Aθ</span>. Sweeping <span className="font-mono text-amber-300">λ</span> slides the amber dot along the Pareto curve: larger λ flattens the purple line (smaller ‖θ‖²) at the cost of higher residual J₁.
          </p>
        </div>
        <div className="flex flex-wrap gap-1 text-[10.5px] font-mono">
          <button type="button" onClick={() => setLogLambda(-2)} className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-gray-200">OLS (λ=0.01)</button>
          <button type="button" onClick={() => setLogLambda(0)} className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200">Balanced (λ=1)</button>
          <button type="button" onClick={() => setLogLambda(1.7)} className="px-2 py-0.5 rounded bg-violet-500/20 hover:bg-violet-500/30 text-violet-200">Shrink (λ=50)</button>
        </div>
      </div>

      <label className="flex items-center gap-3 text-xs font-mono text-gray-300">
        <span>Penalty log₁₀(λ) (block √λ·I = {Math.sqrt(lambda).toFixed(2)}·I)</span>
        <input
          type="range"
          min={-2}
          max={2}
          step={0.1}
          value={logLambda}
          onChange={(e) => setLogLambda(Number(e.target.value))}
          className="flex-1 accent-violet-400"
        />
        <span className="w-24 text-right text-amber-300 font-semibold">λ = {lambda.toFixed(2)}</span>
      </label>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <svg viewBox="0 0 240 168" className="w-full h-44 rounded-lg bg-black/35 border border-white/[0.07]">
          {[-2, -1, 0, 1, 2].map((xv) => (
            <g key={xv}>
              <line x1={lx(xv)} y1="14" x2={lx(xv)} y2="140" stroke="rgba(255,255,255,0.05)" />
              <text x={lx(xv)} y="150" textAnchor="middle" fill="#6b7280" fontSize="8" fontFamily="monospace">{xv}</text>
            </g>
          ))}
          <line x1="16" y1={ly(0)} x2="226" y2={ly(0)} stroke="rgba(255,255,255,0.18)" />
          <line x1={lx(-2.3)} y1={ly(unreg.intercept + unreg.slope * -2.3)} x2={lx(2.3)} y2={ly(unreg.intercept + unreg.slope * 2.3)} stroke="rgba(255,255,255,0.35)" strokeDasharray="3 3" strokeWidth="1.5" />
          <line x1={lx(-2.3)} y1={ly(current.intercept + current.slope * -2.3)} x2={lx(2.3)} y2={ly(current.intercept + current.slope * 2.3)} stroke="#a78bfa" strokeWidth="2.4" />
          {SAMPLE_LS_POINTS.map((pt, i) => (
            <g key={i}>
              <line x1={lx(pt.x)} y1={ly(pt.y)} x2={lx(pt.x)} y2={ly(current.intercept + current.slope * pt.x)} stroke="#f87171" strokeWidth="1.4" strokeOpacity="0.75" />
              <circle cx={lx(pt.x)} cy={ly(pt.y)} r="3.5" fill="#22d3ee" />
            </g>
          ))}
          <text x="10" y="163" fill="#9ca3af" fontSize="8.5" fontFamily="monospace">
            Purple: f̂(x)={current.intercept.toFixed(2)}+{current.slope.toFixed(2)}x · Dashed: λ=0
          </text>
        </svg>

        <svg viewBox="0 0 240 168" className="w-full h-44 rounded-lg bg-black/35 border border-white/[0.07]">
          <line x1="28" y1="138" x2="224" y2="138" stroke="rgba(255,255,255,0.2)" />
          <line x1="28" y1="18" x2="28" y2="138" stroke="rgba(255,255,255,0.2)" />
          <path
            d={paretoPts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${px(p.j1).toFixed(1)} ${py(p.j2).toFixed(1)}`).join(' ')}
            fill="none"
            stroke="#34d399"
            strokeWidth="2.2"
          />
          <circle cx={px(current.j1DataResidual)} cy={py(current.j2ParamNormSq)} r="5" fill="#fbbf24" stroke="#000" strokeWidth="1" />
          <text x="86" y="156" fill="#9ca3af" fontSize="8.5" fontFamily="monospace">Data Error J₁ = {current.j1DataResidual.toFixed(2)} →</text>
          <text x="32" y="24" fill="#34d399" fontSize="8.5" fontFamily="monospace">Pareto Frontier: ‖θ‖² = {current.j2ParamNormSq.toFixed(2)}</text>
        </svg>
      </div>
    </div>
  );
});

const ClsKktGeometryLab = memo(function ClsKktGeometryLab() {
  const [b1, setB1] = useState(4);
  const [b2, setB2] = useState(0);
  const [c1, setC1] = useState(1);
  const [c2, setC2] = useState(1);
  const [d, setD] = useState(2);

  const sol = useMemo(() => solveCls2dKkt(b1, b2, c1, c2, d), [b1, b2, c1, c2, d]);
  const sx = (x: number) => 120 + x * 21;
  const sy = (y: number) => 108 - y * 21;
  const radiusPx = Math.sqrt(sol.distSq) * 21;

  const linePts = useMemo(() => {
    const pts: Array<[number, number]> = [];
    if (Math.abs(c2) >= Math.abs(c1) && Math.abs(c2) > 1e-6) {
      pts.push([-5, (d - c1 * -5) / c2], [5, (d - c1 * 5) / c2]);
    } else if (Math.abs(c1) > 1e-6) {
      pts.push([(d - c2 * -5) / c1, -5], [(d - c2 * 5) / c1, 5]);
    }
    return pts;
  }, [c1, c2, d]);

  return (
    <div className="rounded-xl border border-violet-500/20 bg-violet-950/15 p-3.5 space-y-3" data-testid="la-vis-cls-kkt">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-violet-300">
            Interactive Lab · Constrained LS (CLS), Least Norm &amp; KKT Tangency
          </p>
          <p className="text-[11.5px] text-gray-300">
            Expand purple distance circles from target <span className="text-sky-300 font-mono">b</span> until the smallest circle kisses the amber line <span className="font-mono text-amber-300">{c1}x₁ + {c2}x₂ = {d}</span>. At the green tangency point <span className="text-emerald-300 font-mono">x̂</span>, the step <span className="font-mono">x̂ − b</span> is strictly perpendicular to the constraint!
          </p>
        </div>
        <div className="flex gap-1.5 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => { setB1(0); setB2(0); setC1(3); setC2(4); setD(10); }}
            className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/30 hover:bg-cyan-500/30"
          >
            Least Norm (b=0)
          </button>
          <button
            type="button"
            onClick={() => { setB1(4); setB2(0); setC1(1); setC2(1); setD(2); }}
            className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-200 border border-violet-400/30 hover:bg-violet-500/30"
          >
            CLS Preset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
        <svg viewBox="0 0 240 220" className="w-full h-48 rounded-lg bg-black/35 border border-white/[0.07]">
          {[-4, -2, 2, 4].map((t) => (
            <g key={t}>
              <line x1={sx(t)} y1="14" x2={sx(t)} y2="196" stroke="rgba(255,255,255,0.05)" />
              <line x1="14" y1={sy(t)} x2="226" y2={sy(t)} stroke="rgba(255,255,255,0.05)" />
              <text x={sx(t)} y="120" textAnchor="middle" fill="#6b7280" fontSize="8" fontFamily="monospace">{t}</text>
            </g>
          ))}
          <line x1="14" y1="108" x2="226" y2="108" stroke="rgba(255,255,255,0.2)" />
          <line x1="120" y1="14" x2="120" y2="196" stroke="rgba(255,255,255,0.2)" />
          {[0.5, 1, 1.5].map((scale) => (
            <circle
              key={scale}
              cx={sx(b1)}
              cy={sy(b2)}
              r={Math.max(2, radiusPx * scale)}
              fill="none"
              stroke={scale === 1 ? '#a78bfa' : 'rgba(167,139,250,0.28)'}
              strokeWidth={scale === 1 ? '2' : '1'}
              strokeDasharray={scale === 1 ? undefined : '3 3'}
            />
          ))}
          {linePts.length === 2 && (
            <line x1={sx(linePts[0][0])} y1={sy(linePts[0][1])} x2={sx(linePts[1][0])} y2={sy(linePts[1][1])} stroke="#fbbf24" strokeWidth="2.2" />
          )}
          <line x1={sx(b1)} y1={sy(b2)} x2={sx(sol.x1)} y2={sy(sol.x2)} stroke="#34d399" strokeWidth="1.8" strokeDasharray="3 2" />
          <circle cx={sx(b1)} cy={sy(b2)} r="4" fill="#38bdf8" />
          <circle cx={sx(sol.x1)} cy={sy(sol.x2)} r="4.5" fill="#34d399" />
          <text x={sx(b1) + 6} y={sy(b2) - 4} fill="#38bdf8" fontSize="10" fontFamily="monospace">b</text>
          <text x={sx(sol.x1) + 6} y={sy(sol.x2) - 4} fill="#34d399" fontSize="10" fontFamily="monospace">x̂</text>
          <text x="10" y="212" fill="#e5e7eb" fontSize="9" fontFamily="monospace">
            x̂=({sol.x1.toFixed(2)}, {sol.x2.toFixed(2)})  z={sol.z.toFixed(2)}  ‖x̂−b‖²={sol.distSq.toFixed(2)}
          </text>
        </svg>

        <div className="space-y-2 text-xs font-mono">
          {[
            { label: 'b₁', val: b1, set: setB1, min: -4, max: 4 },
            { label: 'b₂', val: b2, set: setB2, min: -4, max: 4 },
            { label: 'c₁', val: c1, set: setC1, min: -4, max: 4 },
            { label: 'c₂', val: c2, set: setC2, min: -4, max: 4 },
            { label: 'd', val: d, set: setD, min: -10, max: 10 },
          ].map((c) => (
            <label key={c.label} className="flex items-center gap-2 text-gray-300">
              <span className="w-8">{c.label}</span>
              <input type="range" min={c.min} max={c.max} step={0.5} value={c.val} onChange={(e) => c.set(Number(e.target.value))} className="flex-1 accent-violet-400" />
              <span className="w-10 text-right text-white">{c.val.toFixed(1)}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
});

export const LinearAlgebraVisualizerBundle = memo(function LinearAlgebraVisualizerBundle({
  kind,
}: {
  kind: MathVisualizerKind;
  activeProblem?: MathProblem;
}) {
  switch (kind) {
    case 'la-vector-geometry':
      return <VectorGeometryLab />;
    case 'la-matrix-dynamics':
      return <MatrixDynamicsLab />;
    case 'la-ls-regularization':
      return <LeastSquaresRegularizationLab />;
    case 'la-cls-kkt':
      return <ClsKktGeometryLab />;
    default:
      return null;
  }
});

export default LinearAlgebraVisualizerBundle;
