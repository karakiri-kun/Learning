import { memo, useMemo, useState } from 'react';
import {
  computeVectorGeometry,
  simulateSirdDynamics,
} from '../../utils/visualizers/linalgVisualizerMath';

export const VectorGeometryLab = memo(function VectorGeometryLab() {
  const [ax, setAx] = useState(3);
  const [ay, setAy] = useState(1);
  const [bx, setBx] = useState(1);
  const [by, setBy] = useState(3);

  const m = useMemo(() => computeVectorGeometry(ax, ay, bx, by), [ax, ay, bx, by]);
  const toSvgX = (x: number) => 120 + x * 22;
  const toSvgY = (y: number) => 110 - y * 22;

  return (
    <div className="rounded-xl border border-violet-500/20 bg-violet-950/15 p-3.5 space-y-3" data-testid="la-vis-vector">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-violet-300">
            Interactive Lab · Vector Angle, Projection &amp; De-Meaned Correlation
          </p>
          <p className="text-[11.5px] text-gray-300">
            Amber thick line = shadow <span className="font-mono text-amber-300">proj_a(b)</span> cast by <span className="text-cyan-300 font-mono">b</span> onto <span className="text-violet-300 font-mono">a</span>; dashed amber drop = perpendicular residual. Correlation <span className="font-mono text-amber-300">ρ</span> first subtracts each vector&apos;s own average!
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
          Orthogonal Trap: (1,0) vs (0,1) → aᵀb=0 yet ρ=−1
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
          {[-4, -2, 2, 4].map((t) => (
            <g key={t}>
              <line x1={toSvgX(t)} y1="16" x2={toSvgX(t)} y2="200" stroke="rgba(255,255,255,0.05)" />
              <line x1="16" y1={toSvgY(t)} x2="224" y2={toSvgY(t)} stroke="rgba(255,255,255,0.05)" />
              <text x={toSvgX(t)} y="122" textAnchor="middle" fill="#6b7280" fontSize="8" fontFamily="monospace">{t}</text>
              <text x="114" y={toSvgY(t) + 3} textAnchor="end" fill="#6b7280" fontSize="8" fontFamily="monospace">{t}</text>
            </g>
          ))}
          <line x1="16" y1="110" x2="224" y2="110" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
          <line x1="120" y1="16" x2="120" y2="200" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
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
            strokeWidth="3.5"
            strokeOpacity="0.7"
          />
          <line x1={toSvgX(0)} y1={toSvgY(0)} x2={toSvgX(ax)} y2={toSvgY(ay)} stroke="#a78bfa" strokeWidth="2.5" />
          <circle cx={toSvgX(ax)} cy={toSvgY(ay)} r="4" fill="#a78bfa" />
          <line x1={toSvgX(0)} y1={toSvgY(0)} x2={toSvgX(bx)} y2={toSvgY(by)} stroke="#22d3ee" strokeWidth="2.5" />
          <circle cx={toSvgX(bx)} cy={toSvgY(by)} r="4" fill="#22d3ee" />
          <text x={Math.min(224, toSvgX(ax) + 6)} y={Math.max(20, toSvgY(ay) - 4)} fill="#c4b5fd" fontSize="10.5" fontFamily="monospace">a</text>
          <text x={Math.min(224, toSvgX(bx) + 6)} y={Math.max(20, toSvgY(by) - 4)} fill="#67e8f9" fontSize="10.5" fontFamily="monospace">b</text>
          <text x="12" y="213" fill="#9ca3af" fontSize="9" fontFamily="monospace">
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
          <div className="pt-1 text-[11px] text-amber-300/90 space-y-1">
            <div>
              proj_a(b) = ({m.projX.toFixed(2)}, {m.projY.toFixed(2)}) · {Math.abs(m.dot) < 1e-6 ? 'Orthogonal (90°)' : 'Non-orthogonal'}
            </div>
            <div className="text-cyan-200/90">
              After subtracting each mean: ã=({m.deMeanedA[0].toFixed(2)}, {m.deMeanedA[1].toFixed(2)}), b̃=({m.deMeanedB[0].toFixed(2)}, {m.deMeanedB[1].toFixed(2)}) ⇒ ρ = {m.correlationRho.toFixed(2)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export const MatrixDynamicsLab = memo(function MatrixDynamicsLab() {
  const [tab, setTab] = useState<'sird' | 'transform'>('sird');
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

  const tx = (x: number) => 120 + x * 32;
  const ty = (y: number) => 110 - y * 32;
  const p0 = [tx(0), ty(0)];
  const p1 = [tx(a11), ty(a21)];
  const p2 = [tx(a11 + a12), ty(a21 + a22)];
  const p3 = [tx(a12), ty(a22)];

  const sirdPath = (key: 'S' | 'I' | 'R' | 'D') =>
    sird
      .map((row, idx) => `${idx === 0 ? 'M' : 'L'} ${(28 + (row.t / 40) * 256).toFixed(1)} ${(138 - row[key] * 116).toFixed(1)}`)
      .join(' ');

  return (
    <div className="rounded-xl border border-violet-500/20 bg-violet-950/15 p-3.5 space-y-3" data-testid="la-vis-dynamics">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="inline-flex rounded-md bg-white/[0.04] border border-white/[0.08] p-0.5 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setTab('sird')}
              className={`px-2.5 py-0.5 rounded ${tab === 'sird' ? 'bg-violet-500/25 text-violet-200 font-semibold' : 'text-gray-400'}`}
            >
              SIRD Epidemic LDS (1ᵀA = 1ᵀ)
            </button>
            <button
              type="button"
              onClick={() => setTab('transform')}
              className={`px-2.5 py-0.5 rounded ${tab === 'transform' ? 'bg-violet-500/25 text-violet-200 font-semibold' : 'text-gray-400'}`}
            >
              2D Linear Map Ax (Area = |det A|)
            </button>
          </div>
          <p className="text-[11px] text-[#9CA3AF]">
            {tab === 'sird'
              ? 'Each step multiplies state vector x(t+1) = A·x(t). Because every column of A sums to 1 (1ᵀA = 1ᵀ), total population S+I+R+D stays locked at 100%.'
              : 'Columns of A tell you where basis arrows e₁ (emerald) and e₂ (sky) land; the dashed unit square morphs into the purple parallelogram of area |det(A)|.'}
          </p>
        </div>
        {tab === 'transform' ? (
          <div className="flex gap-1.5 text-[11px] font-mono">
            <span className="px-2 py-0.5 rounded bg-violet-500/15 text-violet-200">det(A) = {det.toFixed(2)}</span>
            <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-200">‖A‖_F = {frob.toFixed(2)}</span>
          </div>
        ) : (
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-200 text-[11px] font-mono">
            Mass Conserved (Sum = 100%)
          </span>
        )}
      </div>

      {tab === 'transform' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
          <svg viewBox="0 0 240 220" className="w-full h-48 rounded-lg bg-black/35 border border-white/[0.07]">
            {[-2, -1, 1, 2].map((t) => (
              <g key={t}>
                <line x1={tx(t)} y1="14" x2={tx(t)} y2="198" stroke="rgba(255,255,255,0.06)" />
                <line x1="14" y1={ty(t)} x2="226" y2={ty(t)} stroke="rgba(255,255,255,0.06)" />
                <text x={tx(t)} y="122" textAnchor="middle" fill="#6b7280" fontSize="8" fontFamily="monospace">{t}</text>
              </g>
            ))}
            <line x1="14" y1="110" x2="226" y2="110" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
            <line x1="120" y1="14" x2="120" y2="198" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
            <rect x={tx(0)} y={ty(1)} width={32} height={32} fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.3)" strokeDasharray="3 3" />
            <polygon
              points={`${p0[0]},${p0[1]} ${p1[0]},${p1[1]} ${p2[0]},${p2[1]} ${p3[0]},${p3[1]}`}
              fill="rgba(167,139,250,0.24)"
              stroke="#a78bfa"
              strokeWidth="2"
            />
            <line x1={p0[0]} y1={p0[1]} x2={p1[0]} y2={p1[1]} stroke="#34d399" strokeWidth="2.5" />
            <line x1={p0[0]} y1={p0[1]} x2={p3[0]} y2={p3[1]} stroke="#38bdf8" strokeWidth="2.5" />
            <text x="12" y="213" fill="#9ca3af" fontSize="9" fontFamily="monospace">
              Col 1 A·e₁=({a11.toFixed(1)},{a21.toFixed(1)}) · Col 2 A·e₂=({a12.toFixed(1)},{a22.toFixed(1)})
            </text>
          </svg>
          <div className="space-y-2 text-xs font-mono">
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => { setA11(0.71); setA12(-0.71); setA21(0.71); setA22(0.71); }} className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-gray-200">Rot 45° (det=1)</button>
              <button type="button" onClick={() => { setA11(1); setA12(0.8); setA21(0); setA22(1); }} className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-gray-200">Shear (det=1)</button>
              <button type="button" onClick={() => { setA11(1); setA12(1); setA21(0.5); setA22(0.5); }} className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200">Singular (det=0)</button>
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
          <svg viewBox="0 0 300 172" className="w-full h-44 rounded-lg bg-black/35 border border-white/[0.07]">
            {[0, 0.5, 1].map((v) => (
              <g key={v}>
                <line x1="28" y1={138 - v * 116} x2="286" y2={138 - v * 116} stroke="rgba(255,255,255,0.08)" />
                <text x="24" y={141 - v * 116} textAnchor="end" fill="#6b7280" fontSize="8" fontFamily="monospace">{v * 100}%</text>
              </g>
            ))}
            <line x1="28" y1="138" x2="286" y2="138" stroke="rgba(255,255,255,0.22)" />
            <line x1="28" y1="18" x2="28" y2="138" stroke="rgba(255,255,255,0.22)" />
            <path d={sirdPath('S')} fill="none" stroke="#38bdf8" strokeWidth="2" />
            <path d={sirdPath('I')} fill="none" stroke="#f87171" strokeWidth="2.2" />
            <path d={sirdPath('R')} fill="none" stroke="#34d399" strokeWidth="2" />
            <path d={sirdPath('D')} fill="none" stroke="#a1a1aa" strokeWidth="1.8" strokeDasharray="3 2" />
            {[0, 10, 20, 30, 40].map((day) => (
              <text key={day} x={28 + (day / 40) * 256} y="150" textAnchor="middle" fill="#6b7280" fontSize="8" fontFamily="monospace">
                d={day}
              </text>
            ))}
            <text x="28" y="165" fill="#38bdf8" fontSize="8.5" fontFamily="monospace">S (Susceptible)</text>
            <text x="112" y="165" fill="#f87171" fontSize="8.5" fontFamily="monospace">I (Infected)</text>
            <text x="180" y="165" fill="#34d399" fontSize="8.5" fontFamily="monospace">R (Recov)</text>
            <text x="244" y="165" fill="#a1a1aa" fontSize="8.5" fontFamily="monospace">D (Deceased)</text>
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
