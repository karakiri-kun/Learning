import { useState } from 'react';
import type { MathProblem } from '../../types/course';

function baseTriPulse(t: number): number {
  if (t < 0 || t > 2) return 0;
  if (t <= 1) return t;
  return 2 - t;
}

const W = 440;
const H_SINGLE = 72;
const tMin = -2.5;
const tMax = 6.5;
const xMap = (t: number) => 28 + ((t - tMin) / (tMax - tMin)) * (W - 56);
const yMapSingle = (v: number) => H_SINGLE - 18 - v * 42;
const TICKS = [-2, -1, 0, 1, 2, 3, 4, 5, 6];

function buildSinglePath(fn: (t: number) => number): string {
  const samples = 221;
  const pts: string[] = [];
  for (let i = 0; i < samples; i++) {
    const t = tMin + (i / (samples - 1)) * (tMax - tMin);
    pts.push(`${i === 0 ? 'M' : 'L'}${xMap(t).toFixed(1)},${yMapSingle(fn(t)).toFixed(1)}`);
  }
  return pts.join(' ');
}

function StepTimelineRow({
  badge,
  title,
  formula,
  supportText,
  peakT,
  fromPeakT,
  arrowLabel,
  strokeColor,
  fillColor,
  pathD,
  ghostPathD,
}: {
  badge: string;
  title: string;
  formula: string;
  supportText: string;
  peakT: number;
  fromPeakT?: number;
  arrowLabel?: string;
  strokeColor: string;
  fillColor: string;
  pathD: string;
  ghostPathD?: string;
}) {
  return (
    <div className="rounded-lg bg-surface-panel border border-subtle p-2.5 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span
            className="px-1.5 py-0.5 rounded font-mono text-[11px] font-semibold"
            style={{ backgroundColor: fillColor, color: strokeColor }}
          >
            {badge}
          </span>
          <span className="font-semibold text-ink-primary">{title}</span>
          <span className="font-mono text-[11px] text-ink-muted">{formula}</span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
          <span className="text-ink-muted">
            Interval: <strong className="text-ink-primary">{supportText}</strong>
          </span>
          <span style={{ color: strokeColor }}>
            Peak at t = <strong>{peakT.toFixed(2)}</strong>
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H_SINGLE}`}
        className="w-full h-16 rounded bg-surface-canvas border border-subtle"
        role="img"
        aria-label={`${title} timeline plot`}
      >
        <line x1={28} y1={yMapSingle(0)} x2={W - 28} y2={yMapSingle(0)} stroke="var(--border-strong)" strokeWidth="1" />
        <line
          x1={xMap(0)}
          y1={6}
          x2={xMap(0)}
          y2={H_SINGLE - 14}
          stroke="var(--border-strong)"
          strokeWidth="1"
          strokeDasharray="2 2"
        />
        {TICKS.map((tick) => (
          <g key={tick}>
            <line
              x1={xMap(tick)}
              y1={yMapSingle(0) - 2.5}
              x2={xMap(tick)}
              y2={yMapSingle(0) + 2.5}
              stroke="var(--border-strong)"
              strokeWidth="1"
            />
            <text
              x={xMap(tick)}
              y={H_SINGLE - 4}
              textAnchor="middle"
              className="fill-[var(--text-muted)] text-[11px] font-mono"
            >
              {tick}
            </text>
          </g>
        ))}

        {ghostPathD && (
          <path d={ghostPathD} fill="none" stroke="var(--text-muted)" strokeWidth="1.2" strokeDasharray="3 3" opacity={0.65} />
        )}
        <path d={pathD} fill={fillColor} stroke={strokeColor} strokeWidth="2.1" />

        {fromPeakT !== undefined && Math.abs(fromPeakT - peakT) > 0.05 && (
          <g>
            <circle cx={xMap(fromPeakT)} cy={yMapSingle(1)} r={2.4} fill="var(--text-muted)" />
            <line
              x1={xMap(fromPeakT)}
              y1={12}
              x2={xMap(peakT)}
              y2={12}
              stroke={strokeColor}
              strokeWidth="1.5"
            />
            <text
              x={(xMap(fromPeakT) + xMap(peakT)) / 2}
              y={9}
              textAnchor="middle"
              fill={strokeColor}
              className="text-[11px] font-mono font-semibold"
            >
              {arrowLabel}
            </text>
          </g>
        )}
        <circle cx={xMap(peakT)} cy={yMapSingle(1)} r={3.2} fill={strokeColor} />
      </svg>
    </div>
  );
}

function EvenOddDecompositionPanel() {
  const [decayAlpha, setDecayAlpha] = useState(0.7);
  const H_EO = 128;
  const tMinEO = -2.2;
  const tMaxEO = 2.2;
  const xEO = (t: number) => 28 + ((t - tMinEO) / (tMaxEO - tMinEO)) * (W - 56);
  const yEO = (v: number) => H_EO / 2 - v * 22;

  const sig = (t: number) => Math.exp(-decayAlpha * t) * Math.cos(2 * t);
  const evenFn = (t: number) => 0.5 * (sig(t) + sig(-t));
  const oddFn = (t: number) => 0.5 * (sig(t) - sig(-t));

  const buildEO = (fn: (t: number) => number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 180; i++) {
      const t = tMinEO + (i / 180) * (tMaxEO - tMinEO);
      const v = Math.max(-2.3, Math.min(2.3, fn(t)));
      pts.push(`${i === 0 ? 'M' : 'L'}${xEO(t).toFixed(1)},${yEO(v).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <div className="space-y-3" data-testid="signal-ops-evenodd-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-ink-primary">
            Even &amp; Odd Decomposition: x(t) = xₑ(t) + xₒ(t)
          </span>
          <p className="text-[11px] text-ink-muted">
            Mirror x(t) across t = 0 to get x(−t). Even part averages them: xₑ(t) = ½[x(t)+x(−t)]. Odd part subtracts: xₒ(t) = ½[x(t)−x(−t)].
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs font-mono text-ink-secondary bg-surface-panel border border-subtle px-2.5 py-1 rounded">
          <span>Envelope decay α</span>
          <input
            type="range"
            min={0.2}
            max={1.2}
            step={0.1}
            value={decayAlpha}
            onChange={(e) => setDecayAlpha(Number(e.target.value))}
            className="w-24 accent-emerald-400"
          />
          <span className="text-emerald-300">α = {decayAlpha.toFixed(1)}</span>
        </label>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H_EO}`}
        className="w-full h-32 rounded bg-surface-canvas border border-subtle"
        role="img"
        aria-label="Even and odd signal decomposition plot"
      >
        <line x1={28} y1={yEO(0)} x2={W - 28} y2={yEO(0)} stroke="var(--border-strong)" strokeWidth="1" />
        <line x1={xEO(0)} y1={10} x2={xEO(0)} y2={H_EO - 14} stroke="var(--border-strong)" strokeWidth="1" strokeDasharray="2 2" />
        <path d={buildEO(sig)} fill="none" stroke="var(--text-muted)" strokeWidth="1.4" strokeDasharray="3 3" />
        <path d={buildEO(evenFn)} fill="none" stroke="var(--tone-ok)" strokeWidth="2.1" />
        <path d={buildEO(oddFn)} fill="none" stroke="var(--tone-warn)" strokeWidth="1.9" />
      </svg>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-mono">
        <div className="p-2 rounded bg-surface-panel border border-subtle">
          <div className="text-ink-secondary">Original x(t) = e^(−αt)cos(2t)</div>
          <div className="text-[11px] text-ink-muted">Neither even nor odd when α ≠ 0</div>
        </div>
        <div className="p-2 rounded bg-surface-panel border border-subtle">
          <div className="text-emerald-300">Even xₑ(t) = cosh(αt)cos(2t)</div>
          <div className="text-[11px] text-ink-muted">Mirror-symmetric: xₑ(−t) = xₑ(t)</div>
        </div>
        <div className="p-2 rounded bg-surface-panel border border-subtle">
          <div className="text-amber-300">Odd xₒ(t) = −sinh(αt)cos(2t)</div>
          <div className="text-[11px] text-ink-muted">Anti-symmetric: xₒ(0) = 0 always</div>
        </div>
      </div>
    </div>
  );
}

export function SignalOpsVisualizer({
  activeProblem,
  focusTopic,
}: {
  activeProblem?: MathProblem;
  focusTopic?: 'transform' | 'evenodd';
} = {}) {
  const inferredTopic: 'transform' | 'evenodd' =
    focusTopic ??
    (activeProblem?.id === 'sns-m1-p1' ? 'evenodd' : 'transform');

  const [scaleA, setScaleA] = useState(2);
  const [shiftB, setShiftB] = useState(4);
  const [showWrongTrap, setShowWrongTrap] = useState(false);

  if (inferredTopic === 'evenodd') {
    return (
      <div data-testid="signal-ops-visualizer">
        <EvenOddDecompositionPanel />
      </div>
    );
  }

  const origPath = buildSinglePath(baseTriPulse);
  const shiftedPath = buildSinglePath((t) => baseTriPulse(t - shiftB));
  const finalPath = buildSinglePath((t) => baseTriPulse(scaleA * t - shiftB));
  const wrongOrderPath = buildSinglePath((t) => baseTriPulse(scaleA * (t - shiftB)));

  const shiftedStart = 0 + shiftB;
  const shiftedPeak = 1 + shiftB;
  const shiftedEnd = 2 + shiftB;

  const finalStart = shiftedStart / scaleA;
  const finalPeak = shiftedPeak / scaleA;
  const finalEnd = shiftedEnd / scaleA;
  const wrongStart = shiftB;
  const wrongPeak = shiftB + 1 / scaleA;
  const wrongEnd = shiftB + 2 / scaleA;

  const bExpr = shiftB === 0 ? '' : shiftB > 0 ? ` − ${shiftB}` : ` + ${Math.abs(shiftB)}`;
  const shiftWord =
    shiftB > 0
      ? `Moves pulse RIGHT by +${shiftB} sec (delayed in time)`
      : shiftB < 0
        ? `Moves pulse LEFT by ${Math.abs(shiftB)} sec (advanced in time)`
        : 'No horizontal shift (b = 0)';
  const scaleWord =
    scaleA > 1
      ? `Divides every time value by ${scaleA} → pulse plays ${scaleA}× faster (squeezed toward t = 0)`
      : scaleA < 1
        ? `Divides every time value by ${scaleA} → pulse plays ${(1 / scaleA).toFixed(1)}× slower (stretched from t = 0)`
        : 'No time scaling (a = 1)';

  return (
    <div data-testid="signal-ops-visualizer" className="space-y-3">
      {/* Plain-English Intuition Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-ink-primary">
            3-Track Step-by-Step Timeline for{' '}
            <span className="font-mono text-sky-300">
              y(t) = x({scaleA}t{bExpr})
            </span>
          </div>
          <p className="text-[11px] text-ink-muted">
            Instead of piling curves onto one messy graph, follow the pulse down the 3 aligned tracks below:
            <strong> Track 1</strong> (original) → <strong>Track 2</strong> (shift first) → <strong>Track 3</strong> (divide time by a).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="preset-x-2t-minus-4"
            onClick={() => {
              setScaleA(2);
              setShiftB(4);
            }}
            className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors ${
              scaleA === 2 && shiftB === 4
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                : 'bg-surface-panel border-subtle text-ink-secondary hover:border-sky-400/40'
            }`}
          >
            Example: x(2t − 4)
          </button>
          <button
            type="button"
            onClick={() => {
              setScaleA(2);
              setShiftB(-2);
            }}
            className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors ${
              scaleA === 2 && shiftB === -2
                ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                : 'bg-surface-panel border-subtle text-ink-secondary hover:border-sky-400/40'
            }`}
          >
            Shift Left: x(2t + 2)
          </button>
          <button
            type="button"
            onClick={() => {
              setScaleA(0.5);
              setShiftB(1);
            }}
            className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors ${
              scaleA === 0.5 && shiftB === 1
                ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                : 'bg-surface-panel border-subtle text-ink-secondary hover:border-sky-400/40'
            }`}
          >
            Stretch: x(0.5t − 1)
          </button>
        </div>
      </div>

      {/* Interactive Controls with Plain-English Meaning */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-ink-secondary">
        <label className="p-2.5 rounded-lg bg-surface-panel border border-subtle space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span className="text-amber-300 font-semibold">Step 1 · Time Shift b</span>
            <span className="text-amber-200 font-semibold">
              {shiftB > 0 ? `Shift RIGHT by +${shiftB}` : shiftB < 0 ? `Shift LEFT by ${shiftB}` : 'b = 0'}
            </span>
          </div>
          <div className="text-[11px] text-ink-muted">{shiftWord}</div>
          <input
            type="range"
            min={-2}
            max={4}
            step={0.5}
            value={shiftB}
            onChange={(e) => setShiftB(Number(e.target.value))}
            className="w-full accent-amber-500"
          />
        </label>

        <label className="p-2.5 rounded-lg bg-surface-panel border border-subtle space-y-1">
          <div className="flex justify-between gap-2 font-mono tabular-nums">
            <span className="text-sky-300 font-semibold whitespace-nowrap">Step 2 · Speed a</span>
            <span className="text-sky-200 font-semibold whitespace-nowrap">
              {scaleA}× ({scaleA > 1 ? `Compress ÷${scaleA}` : scaleA < 1 ? `Stretch ×${(1 / scaleA).toFixed(1)}` : 'Normal'})
            </span>
          </div>
          <div className="text-[11px] text-ink-muted">{scaleWord}</div>
          <input
            type="range"
            min={0.5}
            max={2.5}
            step={0.5}
            value={scaleA}
            onChange={(e) => setScaleA(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
        </label>
      </div>

      {/* 3 Separate Vertically Aligned Timeline Tracks */}
      <div className="space-y-2">
        <StepTimelineRow
          badge="START"
          title="Original Signal x(t)"
          formula="Triangle pulse on [0, 2]"
          supportText="[0.00, 2.00]"
          peakT={1}
          strokeColor="var(--text-muted)"
          fillColor="rgba(148, 163, 184, 0.16)"
          pathD={origPath}
        />

        <StepTimelineRow
          badge="STEP 1"
          title={`Shift First by b = ${shiftB >= 0 ? `+${shiftB}` : shiftB}`}
          formula={`v(t) = x(t${bExpr})`}
          supportText={`[${shiftedStart.toFixed(2)}, ${shiftedEnd.toFixed(2)}]`}
          peakT={shiftedPeak}
          fromPeakT={1}
          arrowLabel={shiftB >= 0 ? `+${shiftB} right →` : `← ${shiftB} left`}
          strokeColor="var(--tone-warn)"
          fillColor="rgba(251, 191, 36, 0.16)"
          pathD={shiftedPath}
          ghostPathD={origPath}
        />

        <StepTimelineRow
          badge="STEP 2"
          title={`Divide Every Time Coordinate by a = ${scaleA}`}
          formula={`y(t) = v(${scaleA}t) = x(${scaleA}t${bExpr})`}
          supportText={`[${finalStart.toFixed(2)}, ${finalEnd.toFixed(2)}]`}
          peakT={finalPeak}
          fromPeakT={shiftedPeak}
          arrowLabel={`÷${scaleA} toward t=0`}
          strokeColor="var(--tone-info)"
          fillColor="rgba(56, 189, 248, 0.18)"
          pathD={finalPath}
          ghostPathD={shiftedPath}
        />
      </div>

      {/* Optional Wrong-Order Comparison Track (separate row, off by default) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="text-[11px] text-ink-muted">
          <strong className="text-ink-primary">Why this order works:</strong> Inside{' '}
          <span className="font-mono text-sky-300">
            x({scaleA}t{bExpr})
          </span>
          , set the argument equal to the original landmarks: <span className="font-mono">{scaleA}t{bExpr} = 0 ⇒ t = {finalStart.toFixed(2)}</span> (start) and{' '}
          <span className="font-mono">{scaleA}t{bExpr} = 1 ⇒ t = {finalPeak.toFixed(2)}</span> (peak).
        </div>
        <button
          type="button"
          data-testid="signal-ops-wrong-order-toggle"
          onClick={() => setShowWrongTrap((v) => !v)}
          className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors ${
            showWrongTrap
              ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
              : 'bg-surface-panel border-subtle text-ink-muted hover:text-ink-primary'
          }`}
        >
          {showWrongTrap ? 'Hide Wrong-Order Comparison' : 'Compare: What if you scaled first? (Trap)'}
        </button>
      </div>

      {showWrongTrap && (
        <StepTimelineRow
          badge="WRONG ORDER"
          title={`Mistake: Scaling by ${scaleA} first, then shifting by ${shiftB}`}
          formula={`Produces x(${scaleA}(t${bExpr})) ≠ x(${scaleA}t${bExpr})`}
          supportText={`[${wrongStart.toFixed(2)}, ${wrongEnd.toFixed(2)}]`}
          peakT={wrongPeak}
          strokeColor="var(--tone-error)"
          fillColor="rgba(251, 113, 133, 0.16)"
          pathD={wrongOrderPath}
        />
      )}
    </div>
  );
}
