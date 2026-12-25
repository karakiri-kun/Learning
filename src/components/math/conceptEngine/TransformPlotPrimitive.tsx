import { memo, useMemo, useState } from 'react';
import type { TransformPlotPreset, TransformPlotSpec } from './types';

interface TransformPlotPrimitiveProps {
  spec: TransformPlotSpec;
  onInteract?: () => void;
}

const W = 360;
const H = 150;
const MX = W / 2;
const MY = H / 2;
const X_SPAN = 4;
const AMP = 42;
const UNIT = 36;
const GRID = [-3, -2, -1, 0, 1, 2, 3];

const baseWave = (x: number) => Math.sin(x * 1.4) * Math.exp(-0.08 * x * x);

function refWave(x: number, kind: TransformPlotPreset['transformKind']): number {
  if (kind === 'sample') return Math.sin(x * 1.55);
  if (kind === 'frequency') return Math.sin(x * 1.4);
  if (kind === 'damping') return Math.sin(((x + X_SPAN) / (X_SPAN * 2)) * Math.PI * 6);
  return baseWave(x);
}

function liveWave(x: number, kind: TransformPlotPreset['transformKind'], p: number): number {
  switch (kind) {
    case 'shift': return baseWave(x - p);
    case 'scale-time': return baseWave(x * Math.max(0.25, p));
    case 'scale-amp': return baseWave(x) * p;
    case 'frequency': return Math.sin(x * 1.4 * Math.max(0.25, p));
    case 'damping': {
      const t = (x + X_SPAN) / (X_SPAN * 2);
      return Math.sin(t * Math.PI * 6) * Math.exp(-p * t * 3);
    }
    case 'sample': return Math.sin(x * 1.55);
    default: return baseWave(x);
  }
}

function buildPath(fn: (x: number) => number): string {
  const pts: string[] = [];
  for (let i = 0; i <= 96; i += 1) {
    const f = i / 96;
    const x = -X_SPAN + f * X_SPAN * 2;
    const py = MY - Math.max(-1.35, Math.min(1.35, fn(x))) * AMP;
    pts.push(`${i === 0 ? 'M' : 'L'}${(18 + f * (W - 36)).toFixed(1)},${py.toFixed(1)}`);
  }
  return pts.join(' ');
}

function basis(kind: TransformPlotPreset['transformKind'], p: number) {
  if (kind === 'scale') return { e1: [p, 0] as const, e2: [0, p * 0.75 + 0.25] as const };
  if (kind === 'rotate') {
    const r = (p * Math.PI) / 180;
    return { e1: [Math.cos(r), Math.sin(r)] as const, e2: [-Math.sin(r), Math.cos(r)] as const };
  }
  if (kind === 'shear') return { e1: [1, 0] as const, e2: [p, 1] as const };
  if (kind === 'collapse') return { e1: [1, 0] as const, e2: [1 - p, p] as const };
  return { e1: [1, 0] as const, e2: [0, 1] as const };
}

function fmt(val: number, step: number, unit?: string): string {
  const num = val.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0);
  return unit ? `${num}${unit}` : num;
}

const pt = (x: number, y: number): readonly [number, number] => [MX + x * UNIT, MY - y * UNIT];
const poly = (...ps: ReadonlyArray<readonly [number, number]>) => ps.map(([x, y]) => `${x},${y}`).join(' ');

export const TransformPlotPrimitive = memo(function TransformPlotPrimitive({
  spec,
  onInteract,
}: TransformPlotPrimitiveProps) {
  const first = spec.presets[0];
  const [selectedId, setSelectedId] = useState(first?.id ?? '');
  const [paramValue, setParamValue] = useState(first?.defaultValue ?? 0);
  const active = spec.presets.find((p) => p.id === selectedId) ?? first;

  const wave = useMemo(() => {
    if (!active || active.mode !== 'wave') return null;
    const isSample = active.transformKind === 'sample';
    const count =
      isSample && Number.isFinite(paramValue)
        ? Math.min(256, Math.max(3, Math.round(paramValue)))
        : 0;
    const dots = Array.from({ length: count }, (_, i) => {
      const f = count === 1 ? 0.5 : i / (count - 1);
      const x = -X_SPAN + f * X_SPAN * 2;
      return { cx: 18 + f * (W - 36), cy: MY - Math.sin(x * 1.55) * AMP };
    });
    return {
      refPath: buildPath((x) => refWave(x, active.transformKind)),
      livePath: buildPath((x) => liveWave(x, active.transformKind, paramValue)),
      dots,
    };
  }, [active, paramValue]);

  const vec = useMemo(() => {
    if (!active || active.mode !== 'vector-2d') return null;
    const { e1, e2 } = basis(active.transformKind, paramValue);
    const det = e1[0] * e2[1] - e1[1] * e2[0];
    return {
      det,
      collapsed: Math.abs(det) < 0.18,
      o: pt(0, 0),
      p1: pt(e1[0], e1[1]),
      p2: pt(e2[0], e2[1]),
      p12: pt(e1[0] + e2[0], e1[1] + e2[1]),
      u1: pt(1, 0),
      u2: pt(0, 1),
      u12: pt(1, 1),
    };
  }, [active, paramValue]);

  if (!active) return null;

  return (
    <div data-testid="transform-plot-primitive" className="space-y-4">
      <div className="space-y-2">
        {spec.promptLabel && (
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            {spec.promptLabel}
          </div>
        )}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a visual transform preset">
          {spec.presets.map((preset) => {
            const on = preset.id === active.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={on}
                data-testid={`transform-plot-preset-${preset.id}`}
                onClick={() => {
                  setSelectedId(preset.id);
                  setParamValue(preset.defaultValue);
                  onInteract?.();
                }}
                className={`rounded-xl border px-3 py-1.5 text-xs font-mono font-semibold transition-colors ${
                  on
                    ? 'bg-sky-500/20 border-sky-400/75 text-white shadow-[0_0_14px_rgba(56,189,248,0.18)]'
                    : 'bg-surface-elevated border-subtle text-ink-secondary hover:bg-surface-interactive hover:text-ink-primary'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl bg-surface-canvas/70 border border-subtle p-3.5 sm:p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-subtle">
          <span data-testid="transform-plot-readout" className="text-xs sm:text-sm font-mono font-bold text-ink-primary">
            {active.paramLabel}: <span className="text-sky-300">{fmt(paramValue, active.step, active.unit)}</span>
          </span>
          {vec ? (
            <span
              data-testid="transform-plot-area-readout"
              className={`rounded-lg border px-2 py-0.5 text-[11px] font-mono font-semibold ${
                vec.collapsed
                  ? 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                  : 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
              }`}
            >
              Area Scale: {Math.abs(vec.det).toFixed(2)}×
            </span>
          ) : (
            <span className="text-[11px] font-mono text-ink-muted">Dashed = original · Cyan = live</span>
          )}
        </div>

        <svg
          data-testid="transform-plot-svg"
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-[160px] sm:h-[180px] rounded-xl bg-surface-canvas border border-subtle"
          role="img"
          aria-label={`Interactive ${active.mode === 'wave' ? 'wave' : '2D vector'} plot: ${active.label}`}
        >
          {wave && (
            <g>
              <line x1={18} y1={MY} x2={W - 18} y2={MY} stroke="rgba(255,255,255,0.18)" />
              <line x1={MX} y1={14} x2={MX} y2={H - 18} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
              <path d={wave.refPath} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth={1.5} strokeDasharray="4 4" />
              <path d={wave.livePath} fill="none" stroke="rgb(56,189,248)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
              {wave.dots.map((d, i) => (
                <circle key={i} cx={d.cx} cy={d.cy} r={3.6} fill="rgb(251,191,36)" stroke="var(--surface-canvas)" strokeWidth={1.2} />
              ))}
              <text x={W - 18} y={H - 6} textAnchor="end" fill="rgba(255,255,255,0.48)" fontSize={10} fontFamily="monospace">
                {active.transformKind === 'sample' ? 'sample instants' : 'time / position →'}
              </text>
            </g>
          )}
          {vec && (
            <g>
              <defs>
                <marker id="tp-sky" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="rgb(56,189,248)" />
                </marker>
                <marker id="tp-amber" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="rgb(251,191,36)" />
                </marker>
              </defs>
              {GRID.map((g) => (
                <g key={g}>
                  <line x1={MX + g * UNIT} y1={10} x2={MX + g * UNIT} y2={H - 10} stroke={g === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.06)'} />
                  <line x1={18} y1={MY - g * UNIT} x2={W - 18} y2={MY - g * UNIT} stroke={g === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.06)'} />
                </g>
              ))}
              <polygon points={poly(vec.o, vec.u1, vec.u12, vec.u2)} fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.25)" strokeDasharray="3 3" />
              <polygon points={poly(vec.o, vec.p1, vec.p12, vec.p2)} fill={vec.collapsed ? 'rgba(244,63,94,0.28)' : 'rgba(52,211,153,0.22)'} stroke={vec.collapsed ? 'rgb(251,113,133)' : 'rgb(56,189,248)'} strokeWidth={1.6} />
              <line x1={vec.o[0]} y1={vec.o[1]} x2={vec.p1[0]} y2={vec.p1[1]} stroke="rgb(56,189,248)" strokeWidth={2.5} markerEnd="url(#tp-sky)" />
              <line x1={vec.o[0]} y1={vec.o[1]} x2={vec.p2[0]} y2={vec.p2[1]} stroke="rgb(251,191,36)" strokeWidth={2.5} markerEnd="url(#tp-amber)" />
              <text x={vec.p1[0] + 6} y={vec.p1[1] - 4} fill="rgb(125,211,252)" fontSize={10} fontFamily="monospace" fontWeight="bold">e₁</text>
              <text x={vec.p2[0] + 6} y={vec.p2[1] - 4} fill="rgb(252,211,77)" fontSize={10} fontFamily="monospace" fontWeight="bold">e₂</text>
            </g>
          )}
        </svg>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
            <span>{fmt(active.min, active.step, active.unit)}</span>
            <span>Drag to transform live</span>
            <span>{fmt(active.max, active.step, active.unit)}</span>
          </div>
          <input
            data-testid="transform-plot-slider"
            type="range"
            min={active.min}
            max={active.max}
            step={active.step}
            value={paramValue}
            aria-label={active.paramLabel}
            onChange={(e) => {
              setParamValue(Number(e.target.value));
              onInteract?.();
            }}
            className="w-full accent-sky-400 cursor-pointer"
          />
        </div>

        <div
          data-testid="transform-plot-callout"
          className={`rounded-xl border p-3 sm:p-3.5 space-y-2 transition-colors ${
            vec?.collapsed ? 'bg-rose-500/12 border-rose-400/40' : 'bg-sky-500/12 border-sky-400/40'
          }`}
        >
          <p className="text-xs sm:text-[13px] text-white/90 leading-relaxed">{active.plainTakeaway}</p>
          {active.formalOverlay && (
            <div className="pt-1 border-t border-white/10">
              <span className="inline-block rounded-lg bg-surface-canvas/70 border border-subtle px-2.5 py-1 text-[11px] font-mono text-white/80">
                {active.formalOverlay}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
