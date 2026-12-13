import { memo, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';

interface CourseFoundationsPrimerProps {
  moduleId: string;
  onPrimerExplored?: () => void;
}

/**
 * Zero-prerequisite interactive visual primers for Topic 1 of non-IEEE math courses:
 * - prob-m1: 100-Tile World showing what "Conditioning on B" literally does
 * - la-m1: 2D Vector Arrow + Ordered List + Scalar Stretch
 * - sns-m1: Continuous Wave x(t) vs Discrete Sampled Dots x[n] + Time Delay
 */
export const CourseFoundationsPrimer = memo(function CourseFoundationsPrimer({
  moduleId,
  onPrimerExplored,
}: CourseFoundationsPrimerProps) {
  // Probability 100-tile state
  const [conditioned, setConditioned] = useState(false);
  const [eventBCols, setEventBCols] = useState(4); // 40 tiles out of 100

  // Linear Algebra vector state
  const [vx, setVx] = useState(2);
  const [vy, setVy] = useState(1);
  const [scale, setScale] = useState(1);

  // Signals & Systems wave state
  const [isDiscrete, setIsDiscrete] = useState(false);

  if (moduleId === 'prob-m1') {
    const totalTiles = 100;
    const bCount = eventBCols * 10;
    const overlapCols = Math.min(2, eventBCols);
    const abCount = overlapCols * 5; // 10 tiles when eventBCols >= 2
    const pctUncond = abCount;
    const pctCond = bCount > 0 ? Math.round((abCount / bCount) * 100) : 0;

    return (
      <div data-testid="prob-foundations-primer" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 pb-2.5 border-b border-white/[0.08]">
          <div className="space-y-0.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300 font-semibold">
              100-Tile World · Updating Odds With a Clue
            </div>
            <p className="text-xs sm:text-[13px] text-[var(--text-secondary)]">
              {conditioned
                ? `Clue B happened — so the other ${totalTiles - bCount} tiles are ruled out. Only ${bCount} tiles can still happen!`
                : `All 100 tiles start possible. ${bCount} match Clue B, and ${abCount} of those also match A (green).`}
            </p>
          </div>

          <div className="sm:text-right shrink-0">
            <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
              {conditioned
                ? 'Conditional Probability · P(A | B)  (| = "given")'
                : 'Joint Probability · P(A ∩ B)  (∩ = AND)'}
            </div>
            <div
              data-testid="prob-primer-readout"
              className="text-xl sm:text-2xl font-mono font-bold text-emerald-300 tabular-nums mt-0.5"
            >
              {conditioned ? `${abCount}/${bCount} = ${pctCond}%` : `${abCount}/100 = ${pctUncond}%`}
            </div>
          </div>
        </div>

        {/* 10x10 Interactive Tile World */}
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_300px] gap-4 items-center">
          <div className="grid grid-cols-10 gap-1 max-w-[210px] mx-auto w-full">
            {Array.from({ length: 100 }).map((_, idx) => {
              const row = Math.floor(idx / 10);
              const col = idx % 10;
              const inB = col < eventBCols;
              const inA = row < 5 && col < 2;
              const isOverlap = inA && inB;
              const dimmed = conditioned && !inB;

              return (
                <div
                  key={idx}
                  className={`aspect-square rounded border transition-all duration-200 ${
                    dimmed
                      ? 'bg-white/[0.015] border-white/[0.04] opacity-20 scale-90'
                      : isOverlap
                        ? 'bg-emerald-400/80 border-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.3)]'
                        : inB
                          ? 'bg-sky-500/30 border-sky-400/50'
                          : 'bg-white/[0.05] border-white/[0.08]'
                  }`}
                />
              );
            })}
          </div>

          <div className="space-y-3">
            <button
              type="button"
              data-testid="prob-primer-condition-btn"
              onClick={() => {
                setConditioned((prev) => !prev);
                onPrimerExplored?.();
              }}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-[13px] font-semibold transition-all ${
                conditioned
                  ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-100'
                  : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/[0.12] text-white'
              }`}
            >
              {conditioned
                ? 'Clue B is True (Click to restore all 100)'
                : 'Suppose Clue B Happened (Rule Out the Rest)'}
            </button>

            <label className="block space-y-1">
              <div className="flex items-center justify-between text-xs font-mono text-[var(--text-secondary)]">
                <span>Tiles matching Clue B</span>
                <span className="tabular-nums text-sky-300">{bCount} tiles</span>
              </div>
              <input
                type="range"
                min={2}
                max={8}
                step={1}
                value={eventBCols}
                onChange={(e) => {
                  setEventBCols(Number(e.target.value));
                  onPrimerExplored?.();
                }}
                className="w-full accent-sky-400"
              />
            </label>

            <div className="flex items-center gap-4 text-[11px] font-mono text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                Both A &amp; B ({abCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-500/50" />
                Rest of B ({bCount - abCount})
              </span>
            </div>
          </div>
        </div>

        {conditioned ? (
          <div
            data-testid="prob-primer-aha"
            className="rounded-xl bg-emerald-500/[0.09] border border-emerald-400/35 px-3.5 py-2.5 flex items-center gap-2.5 text-xs sm:text-[13px] text-emerald-100"
          >
            <Check className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
            <span>
              That is called <strong className="text-white">conditional probability</strong> P(A | B): shrinking the sample space from 100 down to {bCount} makes those same {abCount} green tiles jump from {pctUncond}% to {pctCond}%!
            </span>
          </div>
        ) : (
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] px-3.5 py-2.5 flex items-center gap-2.5 text-xs sm:text-[13px] text-[var(--text-secondary)]">
            <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
            <span>
              Click <strong className="text-white">Suppose Clue B Happened</strong> to watch impossible tiles vanish and the odds jump.
            </span>
          </div>
        )}
      </div>
    );
  }

  if (moduleId === 'la-m1') {
    const sx = Number((vx * scale).toFixed(1));
    const sy = Number((vy * scale).toFixed(1));
    const cx = 140;
    const cy = 110;
    const unit = 24;
    const tipX = Math.max(16, Math.min(264, cx + sx * unit));
    const tipY = Math.max(16, Math.min(204, cy - sy * unit));

    return (
      <div data-testid="la-foundations-primer" className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_280px] gap-4 items-center">
          <svg
            viewBox="0 0 280 220"
            className="w-full max-w-[340px] mx-auto rounded-xl bg-[#090D14] border border-white/[0.08]"
            role="img"
            aria-label={`Vector arrow from origin to (${sx}, ${sy})`}
          >
            {/* Subtle coordinate grid */}
            {[-4, -2, 0, 2, 4].map((g) => (
              <g key={g}>
                <line
                  x1={cx + g * unit}
                  y1={14}
                  x2={cx + g * unit}
                  y2={206}
                  stroke={g === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.06)'}
                  strokeWidth={g === 0 ? 1.5 : 1}
                />
                <line
                  x1={14}
                  y1={cy - g * unit}
                  x2={266}
                  y2={cy - g * unit}
                  stroke={g === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.06)'}
                  strokeWidth={g === 0 ? 1.5 : 1}
                />
              </g>
            ))}
            <line
              x1={cx}
              y1={cy}
              x2={tipX}
              y2={tipY}
              stroke="#38BDF8"
              strokeWidth={3}
              strokeLinecap="round"
            />
            <circle cx={tipX} cy={tipY} r={5.5} fill="#38BDF8" />
            <text
              x={Math.min(220, tipX + 10)}
              y={Math.max(24, tipY - 8)}
              fill="#E0F2FE"
              fontSize="12"
              fontFamily="monospace"
            >
              [{sx}, {sy}]
            </text>
          </svg>

          <div className="space-y-4">
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-1">
              <div className="text-[10px] font-mono uppercase tracking-wider text-sky-300/90">
                Vector &amp; Scalar Multiplication
              </div>
              <div className="font-mono text-sm text-sky-200 tabular-nums">
                {scale} × [{vx}, {vy}] = <strong className="text-white">[{sx}, {sy}]</strong>
              </div>
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs font-mono text-[var(--text-secondary)]">
                <span>Horizontal component (x)</span>
                <span className="tabular-nums text-white">{vx}</span>
              </div>
              <input
                type="range"
                min={-3}
                max={3}
                step={1}
                value={vx}
                onChange={(e) => {
                  setVx(Number(e.target.value));
                  onPrimerExplored?.();
                }}
                className="w-full accent-sky-400"
              />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs font-mono text-[var(--text-secondary)]">
                <span>Vertical component (y)</span>
                <span className="tabular-nums text-white">{vy}</span>
              </div>
              <input
                type="range"
                min={-3}
                max={3}
                step={1}
                value={vy}
                onChange={(e) => {
                  setVy(Number(e.target.value));
                  onPrimerExplored?.();
                }}
                className="w-full accent-sky-400"
              />
            </label>
            <div className="flex items-center gap-1.5 flex-wrap">
              {([-1, 0.5, 1, 2] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setScale(s);
                    onPrimerExplored?.();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors ${
                    scale === s
                      ? 'bg-sky-500/25 border-sky-400/75 text-white font-semibold'
                      : 'bg-white/[0.04] border-white/[0.08] text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  ×{s}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Signals & Systems: Continuous x(t) vs Discrete x[n]
  const samples = Array.from({ length: 13 }, (_, i) => i - 6);
  const waveValue = (t: number) => Math.exp(-Math.pow(t / 1.8, 2));
  const pathD = Array.from({ length: 81 }, (_, i) => {
    const t = -6 + (i / 80) * 12;
    const x = 20 + ((t + 6) / 12) * 320;
    const y = 135 - waveValue(t) * 95;
    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');

  return (
    <div data-testid="sns-foundations-primer" className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_280px] gap-4 items-center">
        <svg
          viewBox="0 0 360 170"
          className="w-full max-w-[420px] mx-auto rounded-xl bg-[#090D14] border border-white/[0.08]"
          role="img"
          aria-label="Signal waveform comparing continuous wave and discrete samples"
        >
          <line x1={20} y1={135} x2={340} y2={135} stroke="rgba(255,255,255,0.2)" />
          <line x1={180} y1={20} x2={180} y2={145} stroke="rgba(255,255,255,0.14)" strokeDasharray="3 3" />
          <path
            d={pathD}
            fill="none"
            stroke="#38BDF8"
            strokeWidth={isDiscrete ? 1.5 : 3}
            strokeOpacity={isDiscrete ? 0.3 : 1}
          />
          {isDiscrete &&
            samples.map((n) => {
              const x = 20 + ((n + 6) / 12) * 320;
              const y = 135 - waveValue(n) * 95;
              return (
                <g key={n}>
                  <line x1={x} y1={135} x2={x} y2={y} stroke="#34D399" strokeWidth={2} />
                  <circle cx={x} cy={y} r={4} fill="#34D399" />
                </g>
              );
            })}
        </svg>

        <div className="space-y-4">
          <div className="inline-flex rounded-xl bg-white/[0.04] border border-white/[0.08] p-1 w-full">
            <button
              type="button"
              onClick={() => {
                setIsDiscrete(false);
                onPrimerExplored?.();
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${
                !isDiscrete ? 'bg-sky-500/25 text-white font-semibold' : 'text-[var(--text-muted)] hover:text-white'
              }`}
            >
              Continuous x(t)
            </button>
            <button
              type="button"
              onClick={() => {
                setIsDiscrete(true);
                onPrimerExplored?.();
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${
                isDiscrete ? 'bg-emerald-500/25 text-white font-semibold' : 'text-[var(--text-muted)] hover:text-white'
              }`}
            >
              Discrete x[n]
            </button>
          </div>

          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {isDiscrete
              ? 'Capturing a smooth wave at regular clock ticks is called sampling, creating a discrete-time (DT) signal x[n] (square brackets [n] = whole-number step index) — like frames in a movie or samples in an MP3.'
              : 'A smooth wave with a value at every instant is called a continuous-time (CT) signal x(t) (round parentheses (t) = real-number time) — like sound pressure moving through the air.'}
          </p>
        </div>
      </div>
    </div>
  );
});
