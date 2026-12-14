import { memo, useEffect, useMemo, useState } from 'react';
import type { MathProblem, MathVisualizerKind } from '../../types/course';
import {
  SAMPLE_LS_POINTS,
  solveCls2dKkt,
  solveTikhonovLine,
} from '../../utils/visualizers/linalgVisualizerMath';
import { extractRegularizationLambda } from '../../utils/visualizers/problemParamSync';
import { MatrixDynamicsLab, VectorGeometryLab } from './LinalgCoreLabs';

const LeastSquaresRegularizationLab = memo(function LeastSquaresRegularizationLab({
  moduleId,
  activeProblem,
}: {
  moduleId?: string;
  activeProblem?: MathProblem;
}) {
  const effectiveModuleId = moduleId ?? activeProblem?.moduleId;
  const isOlsOnlyModule = effectiveModuleId === 'la-m7' || effectiveModuleId === 'la-m8';
  const [showRidge, setShowRidge] = useState(!isOlsOnlyModule);
  const [logLambda, setLogLambda] = useState(isOlsOnlyModule ? -2 : -0.3);
  const ridgeActive = !isOlsOnlyModule || showRidge;
  useEffect(() => {
    const lam = extractRegularizationLambda(activeProblem?.prompt);
    if (lam !== null) {
      setShowRidge(true);
      setLogLambda(Math.max(-2, Math.min(2, Math.round(Math.log10(lam) * 10) / 10)));
    }
  }, [activeProblem?.id, activeProblem?.prompt]);
  const lambda = ridgeActive ? Math.pow(10, logLambda) : 0;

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

  const lx = (x: number) => 132 + x * 42;
  const ly = (y: number) => 108 - y * 21;
  const maxJ1 = Math.max(...paretoPts.map((p) => p.j1), 1);
  const maxJ2 = Math.max(...paretoPts.map((p) => p.j2), 1);
  const px = (j1: number) => 36 + (j1 / maxJ1) * 204;
  const py = (j2: number) => 148 - (j2 / maxJ2) * 116;

  return (
    <div className="space-y-4" data-testid="la-vis-ls-reg">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5 max-w-xl">
          <div className="text-sm font-semibold text-[#F5F7FA]">
            {ridgeActive ? 'Least Squares (Aᵀr = 0) & Tikhonov Pareto Trade-Off' : 'Ordinary Least Squares Fit (Aᵀr = 0)'}
          </div>
          <p className="text-xs text-[#98A1B3]">
            Red vertical bars = prediction residuals <span className="font-mono">r = y − Aθ</span>.
            {ridgeActive ? (
              <>
                {' '}Sweeping <span className="font-mono text-amber-300">λ</span> slides the amber dot along the Pareto frontier: larger λ shrinks ‖θ‖² at the cost of higher residual J₁.
              </>
            ) : (
              ' OLS picks the line minimizing the sum of squared vertical residuals J₁ = ‖Aθ − y‖².'
            )}
          </p>
        </div>
        {ridgeActive ? (
          <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
            {[
              { label: 'No Penalty (OLS, λ=0.01)', val: -2 },
              { label: 'Balanced (λ=1)', val: 0 },
              { label: 'Shrink (λ=50)', val: 1.7 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setLogLambda(preset.val)}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  Math.abs(logLambda - preset.val) < 0.08
                    ? 'bg-violet-500/25 text-violet-200 border border-violet-400/45'
                    : 'bg-white/[0.04] text-[#D1D7E2] border border-white/[0.08] hover:bg-white/[0.09]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            data-testid="la-ls-unlock-ridge"
            onClick={() => setShowRidge(true)}
            className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[#98A1B3] hover:text-white transition-colors"
          >
            + Preview Ridge λ (Topic 9)
          </button>
        )}
      </div>

      {ridgeActive && (
        <label className="block space-y-1.5 text-xs font-mono text-[#D1D7E2]">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span>
              Ridge penalty λ <span className="text-[#8B92A0]">(stacked block √λ·I = {Math.sqrt(lambda).toFixed(2)}·I)</span>
            </span>
            <span className="text-amber-300 font-semibold tabular-nums">λ = {lambda.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={-2}
            max={2}
            step={0.1}
            value={logLambda}
            onChange={(e) => setLogLambda(Number(e.target.value))}
            className="w-full accent-violet-400"
          />
        </label>
      )}

      <div className={`grid grid-cols-1 ${ridgeActive ? 'md:grid-cols-2' : ''} gap-4 min-w-0`}>
        <div className="min-w-0 rounded-lg bg-[#0B0E14] border border-white/[0.07] p-2.5">
          <svg viewBox="0 0 264 184" className="w-full h-52" role="img" aria-label="Regularized linear regression fit with vertical error residuals">
            {[-2, -1, 0, 1, 2].map((xv) => (
              <g key={xv}>
                <line x1={lx(xv)} y1="14" x2={lx(xv)} y2="148" stroke="rgba(255,255,255,0.05)" />
                <text x={lx(xv)} y="162" textAnchor="middle" fill="#8B92A0" fontSize="9" fontFamily="monospace">{xv}</text>
              </g>
            ))}
            <line x1="18" y1={ly(0)} x2="246" y2={ly(0)} stroke="rgba(255,255,255,0.2)" />
            <line x1={lx(-2.3)} y1={ly(unreg.intercept + unreg.slope * -2.3)} x2={lx(2.3)} y2={ly(unreg.intercept + unreg.slope * 2.3)} stroke="rgba(255,255,255,0.35)" strokeDasharray="4 3" strokeWidth="1.6" />
            <line x1={lx(-2.3)} y1={ly(current.intercept + current.slope * -2.3)} x2={lx(2.3)} y2={ly(current.intercept + current.slope * 2.3)} stroke="#A78BFA" strokeWidth="2.5" />
            {SAMPLE_LS_POINTS.map((pt, i) => (
              <g key={i}>
                <line x1={lx(pt.x)} y1={ly(pt.y)} x2={lx(pt.x)} y2={ly(current.intercept + current.slope * pt.x)} stroke="#F87171" strokeWidth="1.6" strokeOpacity="0.8" />
                <circle cx={lx(pt.x)} cy={ly(pt.y)} r="4" fill="#22D3EE" stroke="#0B0E14" strokeWidth="1" />
              </g>
            ))}
            <text x="14" y="178" fill="#98A1B3" fontSize="9" fontFamily="monospace">
              Purple: f̂(x)={current.intercept.toFixed(2)}+{current.slope.toFixed(2)}x · Dashed: λ=0
            </text>
          </svg>
        </div>

        {ridgeActive && (
          <div className="min-w-0 rounded-lg bg-[#0B0E14] border border-white/[0.07] p-2.5">
          <svg viewBox="0 0 264 184" className="w-full h-52" role="img" aria-label="Tikhonov regularization Pareto frontier trading data residual J1 against parameter norm J2">
            {[0, 0.5, 1].map((frac) => (
              <g key={frac}>
                <line x1="36" y1={148 - frac * 116} x2="244" y2={148 - frac * 116} stroke="rgba(255,255,255,0.06)" />
                <text x="31" y={151 - frac * 116} textAnchor="end" fill="#6B7280" fontSize="8.5" fontFamily="monospace">
                  {(frac * maxJ2).toFixed(1)}
                </text>
              </g>
            ))}
            <line x1="36" y1="148" x2="244" y2="148" stroke="rgba(255,255,255,0.22)" />
            <line x1="36" y1="22" x2="36" y2="148" stroke="rgba(255,255,255,0.22)" />
            <path
              d={paretoPts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${px(p.j1).toFixed(1)} ${py(p.j2).toFixed(1)}`).join(' ')}
              fill="none"
              stroke="#34D399"
              strokeWidth="2.4"
            />
            <text x={px(paretoPts[0].j1) + 6} y={py(paretoPts[0].j2) + 4} fill="#98A1B3" fontSize="8.5" fontFamily="monospace">OLS (λ→0)</text>
            <text x={px(paretoPts[paretoPts.length - 1].j1) - 4} y={py(paretoPts[paretoPts.length - 1].j2) - 6} textAnchor="end" fill="#98A1B3" fontSize="8.5" fontFamily="monospace">Shrink (λ→∞)</text>
            <circle cx={px(current.j1DataResidual)} cy={py(current.j2ParamNormSq)} r="5.5" fill="#FBBF24" stroke="#0B0E14" strokeWidth="1.4" />
            <text x="140" y="170" textAnchor="middle" fill="#98A1B3" fontSize="9" fontFamily="monospace">
              Data Residual J₁ = {current.j1DataResidual.toFixed(2)} →
            </text>
            <text x="42" y="20" fill="#34D399" fontSize="9" fontFamily="monospace" fontWeight="bold">
              Pareto Frontier: ‖θ‖² = {current.j2ParamNormSq.toFixed(2)}
            </text>
          </svg>
        </div>
        )}
      </div>

      <div className="rounded-lg bg-[#0B0E14] border border-white/[0.07] p-3 space-y-1 text-[11.5px] font-mono tabular-nums text-[#98A1B3]">
        <div className="text-[#8B92A0]">
          Variables: θ = (intercept {current.intercept.toFixed(2)}, slope {current.slope.toFixed(2)}) · J₁ = sum of squared residuals ‖Aθ − y‖²
          {ridgeActive ? ' · J₂ = ‖θ‖²' : ''}
        </div>
        <div className="text-[#D1D7E2]">
          {ridgeActive ? (
            <>
              <span className="text-sky-300 font-semibold">Objective:</span> J₁ + λ·J₂ = {current.j1DataResidual.toFixed(2)} + ({lambda.toFixed(2)})({current.j2ParamNormSq.toFixed(2)}) ={' '}
              <strong className="text-emerald-300">{(current.j1DataResidual + lambda * current.j2ParamNormSq).toFixed(2)}</strong>
            </>
          ) : (
            <>
              <span className="text-sky-300 font-semibold">Least-Squares Residual:</span> J₁ ={' '}
              <strong className="text-emerald-300">{current.j1DataResidual.toFixed(2)}</strong>
            </>
          )}
        </div>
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
  const sx = (x: number) => 130 + x * 23;
  const sy = (y: number) => 114 - y * 23;
  const radiusPx = Math.sqrt(sol.distSq) * 23;

  const linePts = useMemo(() => {
    const pts: Array<[number, number]> = [];
    if (Math.abs(c2) >= Math.abs(c1) && Math.abs(c2) > 1e-6) {
      pts.push([-5, (d - c1 * -5) / c2], [5, (d - c1 * 5) / c2]);
    } else if (Math.abs(c1) > 1e-6) {
      pts.push([(d - c2 * -5) / c1, -5], [(d - c2 * 5) / c1, 5]);
    }
    return pts;
  }, [c1, c2, d]);

  const isLeastNorm = b1 === 0 && b2 === 0 && c1 === 3 && c2 === 4 && d === 10;
  const isClsPreset = b1 === 4 && b2 === 0 && c1 === 1 && c2 === 1 && d === 2;

  return (
    <div className="space-y-4" data-testid="la-vis-cls-kkt">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5 max-w-xl">
          <div className="text-sm font-semibold text-[#F5F7FA]">
            Constrained Least Squares (CLS), Least Norm &amp; KKT Tangency
          </div>
          <p className="text-xs text-[#98A1B3]">
            Expand purple distance circles from target <span className="text-sky-300 font-mono">b</span> until the smallest circle kisses the amber line{' '}
            <span className="font-mono text-amber-300">{c1}x₁ + {c2}x₂ = {d}</span>. At the emerald tangency point{' '}
            <span className="text-emerald-300 font-mono">x̂</span>, the step <span className="font-mono">x̂ − b</span> is strictly perpendicular to the constraint.
          </p>
        </div>
        <div className="flex gap-1.5 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => { setB1(0); setB2(0); setC1(3); setC2(4); setD(10); }}
            className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
              isLeastNorm
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/45'
                : 'bg-white/[0.04] text-[#D1D7E2] border border-white/[0.08] hover:bg-white/[0.09]'
            }`}
          >
            Least Norm (b=0)
          </button>
          <button
            type="button"
            onClick={() => { setB1(4); setB2(0); setC1(1); setC2(1); setD(2); }}
            className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
              isClsPreset
                ? 'bg-violet-500/20 text-violet-200 border border-violet-400/45'
                : 'bg-white/[0.04] text-[#D1D7E2] border border-white/[0.08] hover:bg-white/[0.09]'
            }`}
          >
            CLS Preset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1.05fr_1fr] gap-5 items-center min-w-0">
        <div className="min-w-0 rounded-lg bg-[#0B0E14] border border-white/[0.07] p-2">
          <svg viewBox="0 0 260 236" className="w-full h-56" role="img" aria-label="KKT tangency circle kissing linear constraint line at optimal point x-hat">
            {[-4, -2, 2, 4].map((t) => (
              <g key={t}>
                <line x1={sx(t)} y1="16" x2={sx(t)} y2="208" stroke="rgba(255,255,255,0.05)" />
                <line x1="16" y1={sy(t)} x2="244" y2={sy(t)} stroke="rgba(255,255,255,0.05)" />
                <text x={sx(t)} y="126" textAnchor="middle" fill="#6B7280" fontSize="8.5" fontFamily="monospace">{t}</text>
              </g>
            ))}
            <line x1="16" y1="114" x2="244" y2="114" stroke="rgba(255,255,255,0.22)" />
            <line x1="130" y1="16" x2="130" y2="208" stroke="rgba(255,255,255,0.22)" />
            {[0.5, 1, 1.5].map((scale) => (
              <circle
                key={scale}
                cx={sx(b1)}
                cy={sy(b2)}
                r={Math.max(2, radiusPx * scale)}
                fill="none"
                stroke={scale === 1 ? '#A78BFA' : 'rgba(167,139,250,0.28)'}
                strokeWidth={scale === 1 ? '2.2' : '1'}
                strokeDasharray={scale === 1 ? undefined : '3 3'}
              />
            ))}
            {linePts.length === 2 && (
              <line x1={sx(linePts[0][0])} y1={sy(linePts[0][1])} x2={sx(linePts[1][0])} y2={sy(linePts[1][1])} stroke="#FBBF24" strokeWidth="2.4" />
            )}
            <line x1={sx(b1)} y1={sy(b2)} x2={sx(sol.x1)} y2={sy(sol.x2)} stroke="#34D399" strokeWidth="2" strokeDasharray="3 2" />
            <circle cx={sx(b1)} cy={sy(b2)} r="4.5" fill="#38BDF8" stroke="#0B0E14" strokeWidth="1" />
            <circle cx={sx(sol.x1)} cy={sy(sol.x2)} r="5" fill="#34D399" stroke="#0B0E14" strokeWidth="1" />
            <text x={sx(b1) + 7} y={sy(b2) - 5} fill="#38BDF8" fontSize="10.5" fontFamily="monospace" fontWeight="bold">b</text>
            <text x={sx(sol.x1) + 7} y={sy(sol.x2) - 5} fill="#34D399" fontSize="10.5" fontFamily="monospace" fontWeight="bold">x̂</text>
            <text x="12" y="226" fill="#E5E7EB" fontSize="9.5" fontFamily="monospace">
              x̂=({sol.x1.toFixed(2)}, {sol.x2.toFixed(2)}) · Lagrange z={sol.z.toFixed(2)} · ‖x̂−b‖²={sol.distSq.toFixed(2)}
            </text>
          </svg>
        </div>

        <div className="min-w-0 space-y-3 text-xs font-mono">
          <div className="space-y-2">
            <div className="text-[10.5px] uppercase tracking-wider text-sky-300 font-semibold">
              Target point b = (b₁, b₂)
            </div>
            {[
              { label: 'b₁ (x)', val: b1, set: setB1, min: -4, max: 4 },
              { label: 'b₂ (y)', val: b2, set: setB2, min: -4, max: 4 },
            ].map((c) => (
              <label key={c.label} className="flex items-center gap-3 text-[#D1D7E2]">
                <span className="w-14 shrink-0">{c.label}</span>
                <input type="range" min={c.min} max={c.max} step={0.5} value={c.val} onChange={(e) => c.set(Number(e.target.value))} className="flex-1 accent-sky-400" />
                <span className="w-10 text-right text-[#F5F7FA] tabular-nums">{c.val.toFixed(1)}</span>
              </label>
            ))}
          </div>

          <div className="space-y-2 pt-2 border-t border-white/[0.07]">
            <div className="text-[10.5px] uppercase tracking-wider text-amber-300 font-semibold">
              Linear equality constraint c₁x₁ + c₂x₂ = d
            </div>
            {[
              { label: 'c₁', val: c1, set: setC1, min: -4, max: 4 },
              { label: 'c₂', val: c2, set: setC2, min: -4, max: 4 },
              { label: 'd', val: d, set: setD, min: -10, max: 10 },
            ].map((c) => (
              <label key={c.label} className="flex items-center gap-3 text-[#D1D7E2]">
                <span className="w-14 shrink-0">{c.label}</span>
                <input type="range" min={c.min} max={c.max} step={0.5} value={c.val} onChange={(e) => c.set(Number(e.target.value))} className="flex-1 accent-amber-400" />
                <span className="w-10 text-right text-[#F5F7FA] tabular-nums">{c.val.toFixed(1)}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

export const LinearAlgebraVisualizerBundle = memo(function LinearAlgebraVisualizerBundle({
  kind,
  moduleId,
  activeProblem,
  draftAnswerText,
  onSendToAnswer,
}: {
  kind: MathVisualizerKind;
  moduleId?: string;
  activeProblem?: MathProblem;
  draftAnswerText?: string;
  onSendToAnswer?: (value: string) => void;
}) {
  switch (kind) {
    case 'la-vector-geometry':
      return (
        <VectorGeometryLab
          moduleId={moduleId}
          activeProblem={activeProblem}
          draftAnswerText={draftAnswerText}
          onSendToAnswer={onSendToAnswer}
        />
      );
    case 'la-matrix-dynamics':
      return (
        <MatrixDynamicsLab
          moduleId={moduleId}
          activeProblem={activeProblem}
          draftAnswerText={draftAnswerText}
          onSendToAnswer={onSendToAnswer}
        />
      );
    case 'la-ls-regularization':
      return <LeastSquaresRegularizationLab moduleId={moduleId} activeProblem={activeProblem} />;
    case 'la-cls-kkt':
      return <ClsKktGeometryLab />;
    default:
      return null;
  }
});

export default LinearAlgebraVisualizerBundle;
