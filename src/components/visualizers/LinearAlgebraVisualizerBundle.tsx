import { memo, useMemo, useState } from 'react';
import type { MathVisualizerKind } from '../../types/course';
import {
  computeVectorGeometry,
  SAMPLE_LS_POINTS,
  simulateSirdDynamics,
  solveCls2dKkt,
  solveTikhonovLine,
} from '../../utils/visualizers/linalgVisualizerMath';

const VectorGeometryLab = memo(function VectorGeometryLab() {
  const [ax, setAx] = useState(3);
  const [ay, setAy] = useState(1);
  const [bx, setBx] = useState(1);
  const [by, setBy] = useState(3);

  const m = useMemo(() => computeVectorGeometry(ax, ay, bx, by), [ax, ay, bx, by]);
  const toSvgX = (x: number) => 120 + x * 24;
  const toSvgY = (y: number) => 110 - y * 24;

  return (
    <div className="rounded-xl border border-violet-500/20 bg-violet-950/15 p-3.5 space-y-3" data-testid="la-vis-vector">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-violet-300">
            Interactive Lab · Vector Angle, Projection, Cauchy–Schwarz &amp; De-Meaned Correlation
          </p>
          <p className="text-xs text-gray-300">
            Adjust <span className="text-violet-300 font-mono">a</span> and{' '}
            <span className="text-cyan-300 font-mono">b</span> to compare raw inner product{' '}
            <span className="font-mono">aᵀb</span> vs. de-meaned correlation{' '}
            <span className="font-mono text-amber-300">ρ = cos∠(ã, b̃)</span>.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
          <span className="px-2 py-0.5 rounded bg-violet-500/15 text-violet-200 border border-violet-400/25">
            aᵀb = {m.dot.toFixed(2)}
          </span>
          <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-200 border border-cyan-400/25">
            ∠(a,b) = {m.angleDeg.toFixed(1)}°
          </span>
          <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/25">
            ρ(ã,b̃) = {m.correlationRho.toFixed(2)}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
        <span className="text-gray-400">Presets:</span>
        <button
          type="button"
          onClick={() => { setAx(1); setAy(0); setBx(0); setBy(1); }}
          className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/30 hover:bg-amber-500/30"
        >
          Orthogonal Trap: a=(1,0), b=(0,1) → aᵀb=0 but ρ=−1
        </button>
        <button
          type="button"
          onClick={() => { setAx(3); setAy(1); setBx(1); setBy(3); }}
          className="px-2 py-0.5 rounded bg-white/[0.06] text-gray-200 hover:bg-white/[0.12]"
        >
          Default: a=(3,1), b=(1,3)
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
        <svg viewBox="0 0 240 220" className="w-full h-48 rounded-lg bg-black/35 border border-white/[0.07]">
          <line x1="10" y1="110" x2="230" y2="110" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
          <line x1="120" y1="10" x2="120" y2="210" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
          <line
            x1={toSvgX(bx)}
            y1={toSvgY(by)}
            x2={toSvgX(m.projX)}
            y2={toSvgY(m.projY)}
            stroke="#fbbf24"
            strokeDasharray="3 3"
            strokeWidth="1.5"
          />
          <line
            x1={toSvgX(0)}
            y1={toSvgY(0)}
            x2={toSvgX(m.projX)}
            y2={toSvgY(m.projY)}
            stroke="#fbbf24"
            strokeWidth="3"
            strokeOpacity="0.65"
          />
          <line x1={toSvgX(0)} y1={toSvgY(0)} x2={toSvgX(ax)} y2={toSvgY(ay)} stroke="#a78bfa" strokeWidth="2.5" />
          <circle cx={toSvgX(ax)} cy={toSvgY(ay)} r="4" fill="#a78bfa" />
          <line x1={toSvgX(0)} y1={toSvgY(0)} x2={toSvgX(bx)} y2={toSvgY(by)} stroke="#22d3ee" strokeWidth="2.5" />
          <circle cx={toSvgX(bx)} cy={toSvgY(by)} r="4" fill="#22d3ee" />
          <text x={toSvgX(ax) + 6} y={toSvgY(ay) - 4} fill="#c4b5fd" fontSize="11" fontFamily="monospace">a</text>
          <text x={toSvgX(bx) + 6} y={toSvgY(by) - 4} fill="#67e8f9" fontSize="11" fontFamily="monospace">b</text>
          <text x="12" y="206" fill="#9ca3af" fontSize="9.5" fontFamily="monospace">
            ‖a‖={m.normA.toFixed(2)}  ‖b‖={m.normB.toFixed(2)}  ‖a−b‖={m.distAB.toFixed(2)}
          </text>
        </svg>

        <div className="space-y-2 text-xs font-mono">
          {[
            { label: 'a₁', val: ax, set: setAx, color: 'accent-violet-400' },
            { label: 'a₂', val: ay, set: setAy, color: 'accent-violet-400' },
            { label: 'b₁', val: bx, set: setBx, color: 'accent-cyan-400' },
            { label: 'b₂', val: by, set: setBy, color: 'accent-cyan-400' },
          ].map((ctrl) => (
            <label key={ctrl.label} className="flex items-center gap-2 text-gray-300">
              <span className="w-8">{ctrl.label}</span>
              <input
                type="range"
                min={-4}
                max={4}
                step={0.5}
                value={ctrl.val}
                onChange={(e) => ctrl.set(Number(e.target.value))}
                className={`flex-1 ${ctrl.color}`}
              />
              <span className="w-10 text-right text-white">{ctrl.val.toFixed(1)}</span>
            </label>
          ))}
          <div className="pt-1 text-[11px] text-amber-300/90 space-y-0.5">
            <div>
              proj_a(b) = ({m.projX.toFixed(2)}, {m.projY.toFixed(2)}) · {Math.abs(m.dot) < 1e-6 ? 'Orthogonal (90°)' : 'Non-orthogonal'}
            </div>
            <div className="text-cyan-200/90">
              De-meaned: ã=({m.deMeanedA[0].toFixed(2)}, {m.deMeanedA[1].toFixed(2)}), b̃=({m.deMeanedB[0].toFixed(2)}, {m.deMeanedB[1].toFixed(2)}) ⇒ ρ = {m.correlationRho.toFixed(2)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

const MatrixDynamicsLab = memo(function MatrixDynamicsLab() {
  const [tab, setTab] = useState<'transform' | 'sird'>('sird');
  const [a11, setA11] = useState(1);
  const [a12, setA12] = useState(0.5);
  const [a21, setA21] = useState(0);
  const [a22, setA22] = useState(1);

  const [beta, setBeta] = useState(0.08);
  const [gamma, setGamma] = useState(0.1);
  const [mu, setMu] = useState(0.01);

  const sird = useMemo(() => simulateSirdDynamics({ beta, gamma, mu, steps: 40 }), [beta, gamma, mu]);
  const det = a11 * a22 - a12 * a21;
  const frob = Math.hypot(a11, a12, a21, a22);

  const tx = (x: number) => 120 + x * 36;
  const ty = (y: number) => 110 - y * 36;
  const p0 = [tx(0), ty(0)];
  const p1 = [tx(a11), ty(a21)];
  const p2 = [tx(a11 + a12), ty(a21 + a22)];
  const p3 = [tx(a12), ty(a22)];

  const sirdPath = (key: 'S' | 'I' | 'R' | 'D') =>
    sird
      .map((row, idx) => `${idx === 0 ? 'M' : 'L'} ${(16 + (row.t / 40) * 268).toFixed(1)} ${(145 - row[key] * 125).toFixed(1)}`)
      .join(' ');

  return (
    <div className="rounded-xl border border-violet-500/20 bg-violet-950/15 p-3.5 space-y-3" data-testid="la-vis-dynamics">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-md bg-white/[0.04] border border-white/[0.08] p-0.5 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => setTab('sird')}
            className={`px-2.5 py-0.5 rounded ${tab === 'sird' ? 'bg-violet-500/25 text-violet-200' : 'text-gray-400'}`}
          >
            SIRD Epidemic LDS (1ᵀA = 1ᵀ)
          </button>
          <button
            type="button"
            onClick={() => setTab('transform')}
            className={`px-2.5 py-0.5 rounded ${tab === 'transform' ? 'bg-violet-500/25 text-violet-200' : 'text-gray-400'}`}
          >
            2D Linear Map Ax
          </button>
        </div>
        {tab === 'transform' ? (
          <div className="flex gap-1.5 text-[11px] font-mono">
            <span className="px-2 py-0.5 rounded bg-violet-500/15 text-violet-200">det(A) = {det.toFixed(2)}</span>
            <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-200">‖A‖_F = {frob.toFixed(2)}</span>
          </div>
        ) : (
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-200 text-[11px] font-mono">
            1ᵀA = 1ᵀ (Columns sum to 1 → Mass Conserved)
          </span>
        )}
      </div>

      {tab === 'transform' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
          <svg viewBox="0 0 240 220" className="w-full h-48 rounded-lg bg-black/35 border border-white/[0.07]">
            <line x1="10" y1="110" x2="230" y2="110" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
            <line x1="120" y1="10" x2="120" y2="210" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
            <rect x={tx(0)} y={ty(1)} width={36} height={36} fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.25)" strokeDasharray="3 3" />
            <polygon
              points={`${p0[0]},${p0[1]} ${p1[0]},${p1[1]} ${p2[0]},${p2[1]} ${p3[0]},${p3[1]}`}
              fill="rgba(167,139,250,0.22)"
              stroke="#a78bfa"
              strokeWidth="2"
            />
            <line x1={p0[0]} y1={p0[1]} x2={p1[0]} y2={p1[1]} stroke="#34d399" strokeWidth="2.5" />
            <line x1={p0[0]} y1={p0[1]} x2={p3[0]} y2={p3[1]} stroke="#38bdf8" strokeWidth="2.5" />
            <text x="12" y="206" fill="#9ca3af" fontSize="9.5" fontFamily="monospace">
              A·e₁=({a11.toFixed(1)},{a21.toFixed(1)})  A·e₂=({a12.toFixed(1)},{a22.toFixed(1)})
            </text>
          </svg>
          <div className="space-y-2 text-xs font-mono">
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => { setA11(0.71); setA12(-0.71); setA21(0.71); setA22(0.71); }} className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-gray-200">Rot 45°</button>
              <button type="button" onClick={() => { setA11(1); setA12(0.8); setA21(0); setA22(1); }} className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-gray-200">Shear</button>
              <button type="button" onClick={() => { setA11(0.2); setA12(1.4); setA21(0.8); setA22(0); }} className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-gray-200">Leslie</button>
            </div>
            {[
              { label: 'A₁₁', val: a11, set: setA11 },
              { label: 'A₁₂', val: a12, set: setA12 },
              { label: 'A₂₁', val: a21, set: setA21 },
              { label: 'A₂₂', val: a22, set: setA22 },
            ].map((c) => (
              <label key={c.label} className="flex items-center gap-2 text-gray-300">
                <span className="w-8">{c.label}</span>
                <input type="range" min={-2} max={2} step={0.1} value={c.val} onChange={(e) => c.set(Number(e.target.value))} className="flex-1 accent-violet-400" />
                <span className="w-10 text-right text-white">{c.val.toFixed(1)}</span>
              </label>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
          <svg viewBox="0 0 300 165" className="w-full h-44 rounded-lg bg-black/35 border border-white/[0.07]">
            <line x1="16" y1="145" x2="286" y2="145" stroke="rgba(255,255,255,0.2)" />
            <line x1="16" y1="16" x2="16" y2="145" stroke="rgba(255,255,255,0.2)" />
            <path d={sirdPath('S')} fill="none" stroke="#38bdf8" strokeWidth="2" />
            <path d={sirdPath('I')} fill="none" stroke="#f87171" strokeWidth="2.2" />
            <path d={sirdPath('R')} fill="none" stroke="#34d399" strokeWidth="2" />
            <path d={sirdPath('D')} fill="none" stroke="#a1a1aa" strokeWidth="1.8" strokeDasharray="3 2" />
            <text x="24" y="159" fill="#38bdf8" fontSize="9" fontFamily="monospace">S (Susceptible)</text>
            <text x="105" y="159" fill="#f87171" fontSize="9" fontFamily="monospace">I (Infected)</text>
            <text x="172" y="159" fill="#34d399" fontSize="9" fontFamily="monospace">R (Recovered)</text>
            <text x="244" y="159" fill="#a1a1aa" fontSize="9" fontFamily="monospace">D</text>
          </svg>
          <div className="space-y-2 text-xs font-mono">
            {[
              { label: 'Infect β', val: beta, set: setBeta, max: 0.25 },
              { label: 'Recov γ', val: gamma, set: setGamma, max: 0.3 },
              { label: 'Death μ', val: mu, set: setMu, max: 0.08 },
            ].map((c) => (
              <label key={c.label} className="flex items-center gap-2 text-gray-300">
                <span className="w-16">{c.label}</span>
                <input type="range" min={0.01} max={c.max} step={0.01} value={c.val} onChange={(e) => c.set(Number(e.target.value))} className="flex-1 accent-violet-400" />
                <span className="w-12 text-right text-white">{(c.val * 100).toFixed(0)}%</span>
              </label>
            ))}
            <div className="text-[11px] text-gray-300">
              Day 40: S={(sird[40].S * 100).toFixed(0)}% · I={(sird[40].I * 100).toFixed(0)}% · R={(sird[40].R * 100).toFixed(0)}% · D={(sird[40].D * 100).toFixed(0)}% (Sum = 100%)
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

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

  const lx = (x: number) => 120 + x * 42;
  const ly = (y: number) => 115 - y * 24;
  const maxJ1 = Math.max(...paretoPts.map((p) => p.j1), 1);
  const maxJ2 = Math.max(...paretoPts.map((p) => p.j2), 1);
  const px = (j1: number) => 24 + (j1 / maxJ1) * 196;
  const py = (j2: number) => 142 - (j2 / maxJ2) * 116;

  return (
    <div className="rounded-xl border border-violet-500/20 bg-violet-950/15 p-3.5 space-y-3" data-testid="la-vis-ls-reg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-violet-300">
            Interactive Lab · Least Squares (Aᵀr = 0) &amp; Tikhonov Pareto Trade-Off
          </p>
          <p className="text-xs text-gray-300">
            Sweep <span className="font-mono text-amber-300">λ</span> in{' '}
            <span className="font-mono">‖Aθ − y‖² + λ‖θ‖²</span> (stacked block uses{' '}
            <span className="font-mono text-violet-300">√λ·I</span> with{' '}
            <span className="font-mono text-violet-300">√λ = {Math.sqrt(lambda).toFixed(2)}</span>).
          </p>
        </div>
        <div className="flex gap-1.5 text-[11px] font-mono">
          <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-200">λ = {lambda.toFixed(2)}</span>
          <span className="px-2 py-0.5 rounded bg-violet-500/15 text-violet-200">J₁ = {current.j1DataResidual.toFixed(2)}</span>
          <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-200">‖θ‖² = {current.j2ParamNormSq.toFixed(2)}</span>
        </div>
      </div>

      <label className="flex items-center gap-3 text-xs font-mono text-gray-300">
        <span>log₁₀(λ)</span>
        <input
          type="range"
          min={-2}
          max={2}
          step={0.1}
          value={logLambda}
          onChange={(e) => setLogLambda(Number(e.target.value))}
          className="flex-1 accent-violet-400"
        />
        <span className="w-24 text-right text-amber-300">λ = {lambda.toFixed(2)}</span>
      </label>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <svg viewBox="0 0 240 165" className="w-full h-40 rounded-lg bg-black/35 border border-white/[0.07]">
          <line x1="12" y1={ly(0)} x2="228" y2={ly(0)} stroke="rgba(255,255,255,0.14)" />
          <line x1={lx(-2.4)} y1={ly(unreg.intercept + unreg.slope * -2.4)} x2={lx(2.4)} y2={ly(unreg.intercept + unreg.slope * 2.4)} stroke="rgba(255,255,255,0.3)" strokeDasharray="3 3" strokeWidth="1.5" />
          <line x1={lx(-2.4)} y1={ly(current.intercept + current.slope * -2.4)} x2={lx(2.4)} y2={ly(current.intercept + current.slope * 2.4)} stroke="#a78bfa" strokeWidth="2.4" />
          {SAMPLE_LS_POINTS.map((pt, i) => (
            <g key={i}>
              <line x1={lx(pt.x)} y1={ly(pt.y)} x2={lx(pt.x)} y2={ly(current.intercept + current.slope * pt.x)} stroke="#f87171" strokeWidth="1.2" strokeOpacity="0.65" />
              <circle cx={lx(pt.x)} cy={ly(pt.y)} r="3.5" fill="#22d3ee" />
            </g>
          ))}
          <text x="10" y="155" fill="#9ca3af" fontSize="9" fontFamily="monospace">
            f̂(x) = {current.intercept.toFixed(2)} + {current.slope.toFixed(2)}x (dashed: λ=0)
          </text>
        </svg>

        <svg viewBox="0 0 240 165" className="w-full h-40 rounded-lg bg-black/35 border border-white/[0.07]">
          <line x1="24" y1="142" x2="224" y2="142" stroke="rgba(255,255,255,0.2)" />
          <line x1="24" y1="16" x2="24" y2="142" stroke="rgba(255,255,255,0.2)" />
          <path
            d={paretoPts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${px(p.j1).toFixed(1)} ${py(p.j2).toFixed(1)}`).join(' ')}
            fill="none"
            stroke="#34d399"
            strokeWidth="2.2"
          />
          <circle cx={px(current.j1DataResidual)} cy={py(current.j2ParamNormSq)} r="5" fill="#fbbf24" stroke="#000" strokeWidth="1" />
          <text x="90" y="157" fill="#9ca3af" fontSize="9" fontFamily="monospace">J₁ = ‖Aθ − y‖² →</text>
          <text x="28" y="24" fill="#34d399" fontSize="9" fontFamily="monospace">Pareto Optimal Curve (J₂ = ‖θ‖²)</text>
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
  const sx = (x: number) => 120 + x * 22;
  const sy = (y: number) => 110 - y * 22;
  const radiusPx = Math.sqrt(sol.distSq) * 22;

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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-violet-300">
            Interactive Lab · Constrained LS (CLS), Least Norm &amp; KKT Tangency
          </p>
          <p className="text-xs text-gray-300">
            Minimize <span className="font-mono">‖x − b‖²</span> subject to{' '}
            <span className="font-mono text-amber-300">{c1}x₁ + {c2}x₂ = {d}</span> (purple circles: level sets of ‖x−b‖²; amber line: constraint hyperplane).
          </p>
        </div>
        <div className="flex gap-1.5 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => { setB1(0); setB2(0); setC1(3); setC2(4); setD(10); }}
            className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/30 hover:bg-cyan-500/30"
          >
            Least Norm Preset (b=0)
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
          <line x1="10" y1="110" x2="230" y2="110" stroke="rgba(255,255,255,0.16)" />
          <line x1="120" y1="10" x2="120" y2="210" stroke="rgba(255,255,255,0.16)" />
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
          <text x="10" y="208" fill="#e5e7eb" fontSize="9.5" fontFamily="monospace">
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
