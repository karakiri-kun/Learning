import { memo, useMemo } from 'react';
import { Cpu, RotateCcw } from 'lucide-react';
import {
  getDefaultDiagramValues,
  parseDiagramValues,
  serializeDiagramValues,
  type DiagramAnswerSpec,
} from '../../utils/math/signalFlowEvaluator';
import type { DesignParamValue } from '../../utils/math/designConstraintVerifier';
import { MathInlineText } from './MathInlineText';

interface DiagramWorkbenchFormProps {
  spec: DiagramAnswerSpec;
  serializedValues: string;
  isVerified: boolean;
  onChangeSerialized: (next: string) => void;
}

/**
 * Interactive Structural Diagram Workbench (`kind: 'diagram'`) supporting:
 * - Direct Form II signal-flow block diagrams + live impulse response sparkline
 * - z-Plane conjugate pole-zero filter placement SVG
 * - KKT 2×2 block-matrix assembly preview
 */
export const DiagramWorkbenchForm = memo(function DiagramWorkbenchForm({
  spec,
  serializedValues,
  isVerified,
  onChangeSerialized,
}: DiagramWorkbenchFormProps) {
  const values = useMemo(
    () => parseDiagramValues(serializedValues, spec),
    [serializedValues, spec]
  );

  const liveEval = useMemo(() => spec.evaluate(values), [spec, values]);

  const updateParam = (id: string, nextVal: DesignParamValue) => {
    onChangeSerialized(serializeDiagramValues({ ...values, [id]: nextVal }));
  };

  const handleReset = () => {
    onChangeSerialized(serializeDiagramValues(getDefaultDiagramValues(spec)));
  };

  const titleLabel =
    spec.diagramType === 'direct-form-2'
      ? 'Direct Form II Signal-Flow Builder'
      : spec.diagramType === 'pole-zero'
        ? 'z-Plane Pole-Zero Filter Designer'
        : 'KKT Block-Matrix Assembler';

  return (
    <div
      data-testid="diagram-workbench-form"
      data-diagram-type={spec.diagramType}
      className="rounded-xl border border-white/[0.09] bg-[#0D1119] p-4 space-y-4"
    >
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-violet-300 font-semibold">
          <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{titleLabel}</span>
        </div>
        <button
          type="button"
          data-testid="diagram-reset-btn"
          onClick={handleReset}
          className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--text-muted)] hover:text-white transition-colors"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* Live Structural SVG Preview */}
      {spec.diagramType === 'direct-form-2' && liveEval.impulseSamples && (
        <div className="rounded-lg bg-black/35 border border-white/[0.07] p-3 space-y-2">
          <div className="text-[10.5px] font-mono text-[var(--text-muted)]">
            Live Impulse Response h[0..9] (from your Direct Form II gains)
          </div>
          <svg viewBox="0 0 360 92" className="w-full h-24" role="img" aria-label="Direct Form II impulse response stem plot">
            <line x1="18" y1="54" x2="346" y2="54" stroke="#334155" strokeWidth="1" />
            {liveEval.impulseSamples.slice(0, 10).map((val, n) => {
              const x = 32 + n * 33;
              const clamped = Math.max(-1.6, Math.min(1.8, val));
              const y = 54 - clamped * 24;
              return (
                <g key={n}>
                  <line x1={x} y1={54} x2={x} y2={y} stroke="#38BDF8" strokeWidth="2" />
                  <circle cx={x} cy={y} r="3.2" fill="#7DD3FC" />
                  <text x={x} y="82" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                    {n}
                  </text>
                  <text x={x} y={Math.max(11, y - 6)} textAnchor="middle" fill="#E2E8F0" fontSize="8" fontFamily="monospace">
                    {val.toFixed(2)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {spec.diagramType === 'pole-zero' && liveEval.poleZeroPlot && (
        <div className="rounded-lg bg-black/35 border border-white/[0.07] p-2 flex justify-center">
          <svg viewBox="0 0 220 180" className="w-56 h-44" role="img" aria-label="z-Plane unit circle with poles and zeros">
            <line x1="18" y1="90" x2="202" y2="90" stroke="#334155" strokeWidth="1" />
            <line x1="110" y1="12" x2="110" y2="168" stroke="#334155" strokeWidth="1" />
            <circle cx="110" cy="90" r="64" fill="none" stroke="#475569" strokeDasharray="4 3" strokeWidth="1.2" />
            <text x="178" y="86" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">|z|=1</text>
            {liveEval.poleZeroPlot.zeros.map((z, idx) => (
              <circle
                key={`z-${idx}`}
                cx={110 + z.re * 64}
                cy={90 - z.im * 64}
                r="5"
                fill="none"
                stroke="#34D399"
                strokeWidth="2"
              />
            ))}
            {liveEval.poleZeroPlot.poles.map((p, idx) => {
              const px = 110 + p.re * 64;
              const py = 90 - p.im * 64;
              return (
                <g key={`p-${idx}`} stroke="#F472B6" strokeWidth="2">
                  <line x1={px - 4.5} y1={py - 4.5} x2={px + 4.5} y2={py + 4.5} />
                  <line x1={px + 4.5} y1={py - 4.5} x2={px - 4.5} y2={py + 4.5} />
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {spec.diagramType === 'kkt-blocks' && liveEval.kktBlocks && (
        <div className="rounded-lg bg-black/35 border border-white/[0.07] p-3 font-mono text-xs flex flex-wrap items-center justify-center gap-3">
          <div className="grid grid-cols-2 gap-1.5 border-x-2 border-violet-400/60 px-2.5 py-2 rounded">
            <div className="px-3 py-1.5 rounded bg-violet-500/15 text-violet-200 text-center">{liveEval.kktBlocks.tl}</div>
            <div className="px-3 py-1.5 rounded bg-sky-500/15 text-sky-200 text-center">{liveEval.kktBlocks.tr}</div>
            <div className="px-3 py-1.5 rounded bg-sky-500/15 text-sky-200 text-center">{liveEval.kktBlocks.bl}</div>
            <div className="px-3 py-1.5 rounded bg-white/[0.06] text-gray-200 text-center">{liveEval.kktBlocks.br}</div>
          </div>
          <div className="border-x-2 border-white/30 px-2 py-2 rounded flex flex-col gap-1.5 text-center text-[var(--text-secondary)]">
            <span>x̂</span>
            <span>z</span>
          </div>
          <span className="text-[var(--text-muted)]">=</span>
          <div className="border-x-2 border-emerald-400/60 px-2.5 py-2 rounded flex flex-col gap-1.5 text-center">
            <span className="text-emerald-200">{liveEval.kktBlocks.rhsTop}</span>
            <span className="text-emerald-200">{liveEval.kktBlocks.rhsBot}</span>
          </div>
          <span className="text-[10.5px] text-[var(--text-muted)]">{liveEval.kktBlocks.dimLabel}</span>
        </div>
      )}

      {/* Live Metrics */}
      {liveEval.metrics.length > 0 && (
        <div data-testid="diagram-live-metrics" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {liveEval.metrics.map((m) => (
            <div key={m.label} className="rounded-lg bg-black/30 border border-white/[0.07] px-3 py-2 space-y-0.5">
              <div className="text-[10.5px] font-mono text-[var(--text-muted)]">
                <MathInlineText text={m.label} />
              </div>
              <div
                className={`text-xs font-mono font-semibold tabular-nums ${
                  m.tone === 'warn'
                    ? 'text-amber-300'
                    : m.tone === 'accent'
                      ? 'text-violet-200'
                      : 'text-[var(--text-primary)]'
                }`}
              >
                {m.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {spec.params.map((param) => {
          const current = values[param.id];
          if (param.kind === 'number') {
            const numVal = typeof current === 'number' ? current : param.defaultValue;
            return (
              <div key={param.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor={`diag-${param.id}`} className="font-medium text-[var(--text-primary)]">
                    <MathInlineText text={param.label} />
                  </label>
                  <div className="inline-flex items-center gap-1 font-mono">
                    <input
                      id={`diag-${param.id}`}
                      data-testid={`diagram-num-${param.id}`}
                      type="number"
                      min={param.min}
                      max={param.max}
                      step={param.step}
                      value={numVal}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v)) updateParam(param.id, v);
                      }}
                      className="w-20 px-2 py-0.5 rounded bg-black/40 border border-white/[0.12] text-right text-xs text-white tabular-nums"
                    />
                    {param.unit && <span className="text-[10.5px] text-[var(--text-muted)]">{param.unit}</span>}
                  </div>
                </div>
                <input
                  type="range"
                  aria-label={param.label}
                  min={param.min}
                  max={param.max}
                  step={param.step}
                  value={Math.max(param.min, Math.min(param.max, numVal))}
                  onChange={(e) => updateParam(param.id, Number(e.target.value))}
                  className="w-full accent-violet-400"
                />
              </div>
            );
          }

          if (param.kind === 'select') {
            const selVal = typeof current === 'string' ? current : param.defaultValue;
            return (
              <label key={param.id} className="space-y-1 block">
                <div className="text-xs font-medium text-[var(--text-primary)]">
                  <MathInlineText text={param.label} />
                </div>
                <select
                  data-testid={`diagram-select-${param.id}`}
                  value={selVal}
                  onChange={(e) => updateParam(param.id, e.target.value)}
                  className="w-full rounded-md bg-black/50 border border-white/[0.12] px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-violet-400"
                >
                  {param.options.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            );
          }

          if (param.kind === 'boolean') {
            const boolVal = typeof current === 'boolean' ? current : param.defaultValue;
            return (
              <div
                key={param.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.02] border border-white/[0.07] px-3 py-2 sm:col-span-2"
              >
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  <MathInlineText text={param.label} />
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={boolVal}
                  data-testid={`diagram-toggle-${param.id}`}
                  onClick={() => updateParam(param.id, !boolVal)}
                  className={`px-2.5 py-1 rounded border text-xs font-mono font-semibold ${
                    boolVal
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      : 'bg-white/[0.04] border-white/[0.12] text-[var(--text-muted)]'
                  }`}
                >
                  {boolVal ? (param.trueLabel ?? 'Yes') : (param.falseLabel ?? 'No')}
                </button>
              </div>
            );
          }

          return null;
        })}
      </div>

      <div className="pt-2 border-t border-white/[0.07]">
        <button
          type="submit"
          data-testid="math-verify-btn"
          disabled={isVerified}
          style={
            isVerified
              ? undefined
              : {
                  backgroundColor: 'var(--course-accent)',
                  color: 'var(--course-accent-fg)',
                }
          }
          className={
            isVerified
              ? 'px-4 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium whitespace-nowrap'
              : 'tactile-primary px-5 py-2.5 rounded-lg hover:brightness-110 disabled:opacity-45 text-xs font-semibold whitespace-nowrap transition-all'
          }
        >
          {isVerified ? 'Diagram Verified ✓' : 'Verify Structural Diagram'}
        </button>
      </div>
    </div>
  );
});
