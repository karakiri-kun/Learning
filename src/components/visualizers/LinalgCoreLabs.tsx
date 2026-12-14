import { memo, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import type { MathProblem } from '../../types/course';
import {
  computeVectorGeometry,
  simulateSirdDynamics,
} from '../../utils/visualizers/linalgVisualizerMath';

export interface LinalgLabProps {
  moduleId?: string;
  activeProblem?: MathProblem;
  draftAnswerText?: string;
  onSendToAnswer?: (value: string) => void;
}

export const VectorGeometryLab = memo(function VectorGeometryLab({
  moduleId,
  activeProblem,
  onSendToAnswer,
}: LinalgLabProps) {
  const effectiveModuleId = moduleId ?? activeProblem?.moduleId;
  const isIntroVectorModule = effectiveModuleId === 'la-m1' || effectiveModuleId === 'la-m2';
  const [ax, setAx] = useState(3);
  const [ay, setAy] = useState(1);
  const [bx, setBx] = useState(1);
  const [by, setBy] = useState(3);
  const [showMore, setShowMore] = useState(false);
  const [unlockAdvanced, setUnlockAdvanced] = useState(!isIntroVectorModule);
  const showAdvancedMetrics = !isIntroVectorModule || unlockAdvanced;

  useEffect(() => {
    if (!activeProblem) return;
    const hay = `${activeProblem.title} ${activeProblem.prompt}`.toLowerCase();
    if (/orthog|perpendicular|angle|90/.test(hay)) {
      setAx(1); setAy(0); setBx(0); setBy(1);
    } else {
      setAx(3); setAy(1); setBx(1); setBy(3);
    }
  }, [activeProblem?.id]);

  const m = useMemo(() => computeVectorGeometry(ax, ay, bx, by), [ax, ay, bx, by]);
  const toSvgX = (x: number) => 130 + x * 24;
  const toSvgY = (y: number) => 116 - y * 24;

  const isOrthoTrap = ax === 1 && ay === 0 && bx === 0 && by === 1;
  const isDefault = ax === 3 && ay === 1 && bx === 1 && by === 3;

  return (
    <div className="space-y-3.5" data-testid="la-vis-vector">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#D1D7E2] flex-wrap">
          <span>Dot aᵀb = <strong className="text-violet-300">{m.dot.toFixed(2)}</strong></span>
          {showAdvancedMetrics ? (
            <>
              <span className="text-white/20" aria-hidden="true">·</span>
              <span>Angle = <strong className="text-cyan-300">{m.angleDeg.toFixed(1)}°</strong></span>
              <span className="text-white/20" aria-hidden="true">·</span>
              <span>Corr ρ = <strong className="text-amber-300">{m.correlationRho.toFixed(2)}</strong></span>
            </>
          ) : (
            <button
              type="button"
              data-testid="la-vec-unlock-advanced"
              onClick={() => setUnlockAdvanced(true)}
              className="text-[10.5px] px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[#98A1B3] hover:text-white transition-colors"
            >
              + Angle &amp; Projection (Topic 3+)
            </button>
          )}
        </div>

        <button
          type="button"
          aria-expanded={showMore}
          onClick={() => setShowMore((v) => !v)}
          className="text-[11px] text-[#98A1B3] hover:text-white inline-flex items-center gap-1 whitespace-nowrap transition-colors"
        >
          <span>{showMore ? 'Less details' : 'Presets & formulas'}</span>
          {showMore ? (
            <ChevronUp className="w-3 h-3" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3 h-3" aria-hidden="true" />
          )}
        </button>
      </div>

      {showMore && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => { setAx(1); setAy(0); setBx(0); setBy(1); }}
            className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
              isOrthoTrap
                ? 'bg-amber-500/20 text-amber-200 border border-amber-400/45'
                : 'bg-white/[0.04] text-[#D1D7E2] border border-white/[0.08] hover:bg-white/[0.09]'
            }`}
          >
            Orthogonal Trap: (1,0) vs (0,1)
          </button>
          <button
            type="button"
            onClick={() => { setAx(3); setAy(1); setBx(1); setBy(3); }}
            className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
              isDefault
                ? 'bg-violet-500/20 text-violet-200 border border-violet-400/45'
                : 'bg-white/[0.04] text-[#D1D7E2] border border-white/[0.08] hover:bg-white/[0.09]'
            }`}
          >
            Default: a=(3,1), b=(1,3)
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-[1.05fr_1fr] gap-5 items-center min-w-0">
        <div className="min-w-0 rounded-lg bg-[#0B0E14]/90 p-2">
          <svg viewBox="0 0 260 236" className="w-full h-56" role="img" aria-label="2D vector geometry plane showing vectors a, b, and orthogonal projection">
            <defs>
              <marker id="vec-arrow-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#A78BFA" />
              </marker>
              <marker id="vec-arrow-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#22D3EE" />
              </marker>
            </defs>
            {[-4, -2, 2, 4].map((t) => (
              <g key={t}>
                <line x1={toSvgX(t)} y1="16" x2={toSvgX(t)} y2="212" stroke="rgba(255,255,255,0.05)" />
                <line x1="18" y1={toSvgY(t)} x2="242" y2={toSvgY(t)} stroke="rgba(255,255,255,0.05)" />
                <text x={toSvgX(t)} y="128" textAnchor="middle" fill="#6B7280" fontSize="8.5" fontFamily="monospace">{t}</text>
                <text x="124" y={toSvgY(t) + 3} textAnchor="end" fill="#6B7280" fontSize="8.5" fontFamily="monospace">{t}</text>
              </g>
            ))}
            <line x1="18" y1="116" x2="242" y2="116" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
            <line x1="130" y1="16" x2="130" y2="212" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
            {/* Residual drop & projection shadow (unlocked for Topic 3+) */}
            {showAdvancedMetrics && (
              <>
                <line
                  x1={toSvgX(bx)}
                  y1={toSvgY(by)}
                  x2={toSvgX(m.projX)}
                  y2={toSvgY(m.projY)}
                  stroke="#FBBF24"
                  strokeDasharray="3 3"
                  strokeWidth="1.6"
                />
                <line
                  x1={toSvgX(0)}
                  y1={toSvgY(0)}
                  x2={toSvgX(m.projX)}
                  y2={toSvgY(m.projY)}
                  stroke="#FBBF24"
                  strokeWidth="4"
                  strokeOpacity="0.72"
                />
                <circle cx={toSvgX(m.projX)} cy={toSvgY(m.projY)} r="3.2" fill="#FBBF24" />
              </>
            )}
            {/* Vector a & b with crisp arrowheads */}
            <line x1={toSvgX(0)} y1={toSvgY(0)} x2={toSvgX(ax)} y2={toSvgY(ay)} stroke="#A78BFA" strokeWidth="2.5" markerEnd="url(#vec-arrow-a)" />
            <line x1={toSvgX(0)} y1={toSvgY(0)} x2={toSvgX(bx)} y2={toSvgY(by)} stroke="#22D3EE" strokeWidth="2.5" markerEnd="url(#vec-arrow-b)" />
            <text x={Math.min(242, toSvgX(ax) + 8)} y={Math.max(22, toSvgY(ay) - 5)} fill="#C4B5FD" fontSize="11" fontFamily="monospace" fontWeight="bold">a</text>
            <text x={Math.min(242, toSvgX(bx) + 8)} y={Math.max(22, toSvgY(by) - 5)} fill="#67E8F9" fontSize="11" fontFamily="monospace" fontWeight="bold">b</text>
            <text x="14" y="229" fill="#98A1B3" fontSize="9.5" fontFamily="monospace">
              {showAdvancedMetrics
                ? `Euclidean norm ‖a‖=${m.normA.toFixed(2)} · Yellow = orthogonal projection`
                : `a = (${ax.toFixed(1)}, ${ay.toFixed(1)}) · b = (${bx.toFixed(1)}, ${by.toFixed(1)}) · aᵀb = ${m.dot.toFixed(2)}`}
            </text>
          </svg>
        </div>

        <div className="min-w-0 space-y-3 text-xs font-mono">
          {[
            { label: 'a₁ (purple x)', val: ax, set: setAx, color: 'accent-violet-400' },
            { label: 'a₂ (purple y)', val: ay, set: setAy, color: 'accent-violet-400' },
            { label: 'b₁ (cyan x)', val: bx, set: setBx, color: 'accent-cyan-400' },
            { label: 'b₂ (cyan y)', val: by, set: setBy, color: 'accent-cyan-400' },
          ].map((ctrl) => (
            <label key={ctrl.label} className="flex items-center gap-3 pr-1.5 text-[#D1D7E2]">
              <span className="w-24 shrink-0 text-[11px]">{ctrl.label}</span>
              <input
                type="range"
                min={-4}
                max={4}
                step={0.5}
                value={ctrl.val}
                onChange={(e) => ctrl.set(Number(e.target.value))}
                className={`flex-1 min-w-0 ${ctrl.color}`}
              />
              <span className="w-10 shrink-0 text-right text-[#F5F7FA] tabular-nums">{ctrl.val.toFixed(1)}</span>
            </label>
          ))}
          {showMore && (
            <div className="pt-3 border-t border-white/[0.08] text-[11.5px] space-y-1.5">
              <div className="text-[#D1D7E2]">
                Dot: aᵀb = ({ax.toFixed(1)})({bx.toFixed(1)}) + ({ay.toFixed(1)})({by.toFixed(1)}) ={' '}
                <strong className="text-violet-300">{m.dot.toFixed(2)}</strong>
              </div>
              <div className="text-amber-300">
                Orthogonal projection proj<sub>a</sub>(b) = (aᵀb / ‖a‖²)·a = ({m.projX.toFixed(2)}, {m.projY.toFixed(2)})
              </div>
              <div className="text-cyan-200/90">
                Centered: ã=({m.deMeanedA[0].toFixed(2)}, {m.deMeanedA[1].toFixed(2)}), b̃=({m.deMeanedB[0].toFixed(2)}, {m.deMeanedB[1].toFixed(2)}) ⇒ ρ = {m.correlationRho.toFixed(2)}
              </div>
            </div>
          )}

          {onSendToAnswer && activeProblem?.answerSpec.kind === 'numeric' && (
            <div className="pt-2 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => onSendToAnswer(String(Number(m.dot.toFixed(2))))}
                className="px-2.5 py-1 rounded bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-[11px] font-mono text-violet-200 inline-flex items-center gap-1 transition-colors"
              >
                <span>Use aᵀb = {m.dot.toFixed(2)}</span>
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export const MatrixDynamicsLab = memo(function MatrixDynamicsLab({
  moduleId,
  activeProblem,
  onSendToAnswer,
}: LinalgLabProps) {
  const effectiveModuleId = moduleId ?? activeProblem?.moduleId;
  const defaultTab: 'sird' | 'transform' = effectiveModuleId === 'la-m6' ? 'sird' : 'transform';
  const [tab, setTab] = useState<'sird' | 'transform'>(defaultTab);
  const [a11, setA11] = useState(1);
  const [a12, setA12] = useState(0.5);
  const [a21, setA21] = useState(0);
  const [a22, setA22] = useState(1);

  const [beta, setBeta] = useState(0.08);
  const [gamma, setGamma] = useState(0.1);
  const [mu, setMu] = useState(0.01);

  useEffect(() => {
    if (!activeProblem) return;
    const hay = `${activeProblem.title} ${activeProblem.prompt}`.toLowerCase();
    if (/det|transform|inverse|rotation|orthogonal matrix|rank|gram/.test(hay)) {
      setTab('transform');
    } else if (/epidemic|sird|markov|dynamic|population|state/.test(hay)) {
      setTab('sird');
    }
  }, [activeProblem?.id]);

  const sird = useMemo(() => simulateSirdDynamics({ beta, gamma, mu, steps: 40 }), [beta, gamma, mu]);
  const det = a11 * a22 - a12 * a21;
  const frob = Math.hypot(a11, a12, a21, a22);

  const tx = (x: number) => 130 + x * 36;
  const ty = (y: number) => 116 - y * 36;
  const p0 = [tx(0), ty(0)];
  const p1 = [tx(a11), ty(a21)];
  const p2 = [tx(a11 + a12), ty(a21 + a22)];
  const p3 = [tx(a12), ty(a22)];

  const sirdPath = (key: 'S' | 'I' | 'R' | 'D') =>
    sird
      .map((row, idx) => `${idx === 0 ? 'M' : 'L'} ${(34 + (row.t / 40) * 288).toFixed(1)} ${(148 - row[key] * 124).toFixed(1)}`)
      .join(' ');

  return (
    <div className="space-y-4" data-testid="la-vis-dynamics">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="inline-flex rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setTab('sird')}
              className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
                tab === 'sird' ? 'bg-violet-500/25 text-violet-200 font-semibold' : 'text-[#98A1B3] hover:text-white'
              }`}
            >
              SIRD Epidemic Dynamical System (1ᵀA = 1ᵀ)
            </button>
            <button
              type="button"
              onClick={() => setTab('transform')}
              className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
                tab === 'transform' ? 'bg-violet-500/25 text-violet-200 font-semibold' : 'text-[#98A1B3] hover:text-white'
              }`}
            >
              2D Linear Map Ax (Area = |det A|)
            </button>
          </div>
          <p className="text-xs text-[#98A1B3]">
            {tab === 'sird'
              ? 'Each step multiplies state vector x(t+1) = A·x(t). Because every column of A sums to 1 (1ᵀA = 1ᵀ), total population S+I+R+D stays locked at 100%.'
              : 'Columns of A tell you where basis arrows e₁ (emerald) and e₂ (sky) land; the dashed unit square morphs into the purple parallelogram of area |det(A)|.'}
          </p>
        </div>

        <div className="text-xs font-mono tabular-nums text-[#D1D7E2]">
          {tab === 'transform' ? (
            <span>
              det(A) = <strong className={Math.abs(det) < 0.01 ? 'text-rose-300' : 'text-violet-300'}>{det.toFixed(2)}</strong> · Frobenius norm ‖A‖<sub>F</sub> = <strong className="text-cyan-300">{frob.toFixed(2)}</strong>
            </span>
          ) : (
            <span className="text-emerald-300">Mass Conserved · Sum = 100%</span>
          )}
        </div>
      </div>

      {tab === 'transform' ? (
        <div className="grid grid-cols-1 md:grid-cols-[1.05fr_1fr] gap-5 items-center min-w-0">
          <div className="min-w-0 rounded-lg bg-[#0B0E14]/90 p-2">
            <svg viewBox="0 0 260 236" className="w-full h-56" role="img" aria-label="2D linear transformation parallelogram showing basis vectors and determinant area">
              <defs>
                <marker id="mat-e1" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#34D399" />
                </marker>
                <marker id="mat-e2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#38BDF8" />
                </marker>
              </defs>
              {[-2, -1, 1, 2].map((t) => (
                <g key={t}>
                  <line x1={tx(t)} y1="16" x2={tx(t)} y2="212" stroke="rgba(255,255,255,0.06)" />
                  <line x1="16" y1={ty(t)} x2="244" y2={ty(t)} stroke="rgba(255,255,255,0.06)" />
                  <text x={tx(t)} y="128" textAnchor="middle" fill="#6B7280" fontSize="8.5" fontFamily="monospace">{t}</text>
                </g>
              ))}
              <line x1="16" y1="116" x2="244" y2="116" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
              <line x1="130" y1="16" x2="130" y2="212" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
              <rect x={tx(0)} y={ty(1)} width={36} height={36} fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.32)" strokeDasharray="3 3" />
              <polygon
                points={`${p0[0]},${p0[1]} ${p1[0]},${p1[1]} ${p2[0]},${p2[1]} ${p3[0]},${p3[1]}`}
                fill={Math.abs(det) < 0.01 ? 'rgba(244,63,94,0.24)' : 'rgba(167,139,250,0.26)'}
                stroke={Math.abs(det) < 0.01 ? '#FB7185' : '#A78BFA'}
                strokeWidth="2"
              />
              <line x1={p0[0]} y1={p0[1]} x2={p1[0]} y2={p1[1]} stroke="#34D399" strokeWidth="2.5" markerEnd="url(#mat-e1)" />
              <line x1={p0[0]} y1={p0[1]} x2={p3[0]} y2={p3[1]} stroke="#38BDF8" strokeWidth="2.5" markerEnd="url(#mat-e2)" />
              <text x="14" y="229" fill="#98A1B3" fontSize="9.5" fontFamily="monospace">
                A·e₁=({a11.toFixed(1)},{a21.toFixed(1)}) · A·e₂=({a12.toFixed(1)},{a22.toFixed(1)})
              </text>
            </svg>
          </div>
          <div className="min-w-0 space-y-3 text-xs font-mono">
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => { setA11(0.71); setA12(-0.71); setA21(0.71); setA22(0.71); }} className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.11] text-[#D1D7E2]">Rot 45° (det=1)</button>
              <button type="button" onClick={() => { setA11(1); setA12(0.8); setA21(0); setA22(1); }} className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.11] text-[#D1D7E2]">Shear (det=1)</button>
              <button type="button" onClick={() => { setA11(1); setA12(1); setA21(0.5); setA22(0.5); }} className="px-2.5 py-1 rounded-md bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/30">Singular (det=0)</button>
            </div>
            {[
              { label: 'A₁₁', val: a11, set: setA11 },
              { label: 'A₁₂', val: a12, set: setA12 },
              { label: 'A₂₁', val: a21, set: setA21 },
              { label: 'A₂₂', val: a22, set: setA22 },
            ].map((c) => (
              <label key={c.label} className="flex items-center gap-3 text-[#D1D7E2]">
                <span className="w-7">{c.label}</span>
                <input type="range" min={-2} max={2} step={0.1} value={c.val} onChange={(e) => c.set(Number(e.target.value))} className="flex-1 accent-violet-400" />
                <span className="w-10 text-right text-[#F5F7FA] tabular-nums">{c.val.toFixed(1)}</span>
              </label>
            ))}
            {onSendToAnswer && activeProblem?.answerSpec.kind === 'numeric' && (
              <button
                type="button"
                onClick={() => onSendToAnswer(String(Number(det.toFixed(2))))}
                className="px-2 py-1 rounded bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-[11px] font-mono text-violet-200 inline-flex items-center gap-1 transition-colors"
              >
                <span>Use det(A) = {det.toFixed(2)}</span>
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[1.15fr_1fr] gap-5 items-center min-w-0">
          <div className="min-w-0 rounded-lg bg-[#0B0E14]/90 p-2.5">
            <svg viewBox="0 0 340 186" className="w-full h-48" role="img" aria-label="SIRD epidemic linear dynamical system trajectories over 40 days">
              {[0, 0.5, 1].map((v) => (
                <g key={v}>
                  <line x1="34" y1={148 - v * 124} x2="322" y2={148 - v * 124} stroke="rgba(255,255,255,0.07)" />
                  <text x="29" y={151 - v * 124} textAnchor="end" fill="#6B7280" fontSize="8.5" fontFamily="monospace">{v * 100}%</text>
                </g>
              ))}
              <line x1="34" y1="148" x2="322" y2="148" stroke="rgba(255,255,255,0.22)" />
              <line x1="34" y1="20" x2="34" y2="148" stroke="rgba(255,255,255,0.22)" />
              <path d={sirdPath('S')} fill="none" stroke="#38BDF8" strokeWidth="2.2" />
              <path d={sirdPath('I')} fill="none" stroke="#F87171" strokeWidth="2.4" />
              <path d={sirdPath('R')} fill="none" stroke="#34D399" strokeWidth="2.2" />
              <path d={sirdPath('D')} fill="none" stroke="#A1A1AA" strokeWidth="1.9" strokeDasharray="4 3" />
              {[0, 10, 20, 30, 40].map((day) => (
                <text key={day} x={34 + (day / 40) * 288} y="162" textAnchor="middle" fill="#8B92A0" fontSize="8.5" fontFamily="monospace">
                  d={day}
                </text>
              ))}
              <text x="34" y="178" fill="#38BDF8" fontSize="9" fontFamily="monospace">S (Susceptible)</text>
              <text x="128" y="178" fill="#F87171" fontSize="9" fontFamily="monospace">I (Infected)</text>
              <text x="206" y="178" fill="#34D399" fontSize="9" fontFamily="monospace">R (Recov)</text>
              <text x="268" y="178" fill="#A1A1AA" fontSize="9" fontFamily="monospace">D (Deceased)</text>
            </svg>
          </div>
          <div className="min-w-0 space-y-3 text-xs font-mono">
            {[
              { label: 'Infect β', val: beta, set: setBeta, max: 0.25 },
              { label: 'Recov γ', val: gamma, set: setGamma, max: 0.3 },
              { label: 'Death μ', val: mu, set: setMu, max: 0.08 },
            ].map((c) => (
              <label key={c.label} className="flex items-center gap-3 text-[#D1D7E2]">
                <span className="w-16">{c.label}</span>
                <input type="range" min={0.01} max={c.max} step={0.01} value={c.val} onChange={(e) => c.set(Number(e.target.value))} className="flex-1 accent-violet-400" />
                <span className="w-12 text-right text-[#F5F7FA] tabular-nums">{(c.val * 100).toFixed(0)}%</span>
              </label>
            ))}
            <div className="pt-3 border-t border-white/[0.08] text-[11.5px] text-[#D1D7E2] tabular-nums">
              Day 40: S={(sird[40].S * 100).toFixed(0)}% · I={(sird[40].I * 100).toFixed(0)}% · R={(sird[40].R * 100).toFixed(0)}% · D={(sird[40].D * 100).toFixed(0)}% (Sum = 100%)
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
