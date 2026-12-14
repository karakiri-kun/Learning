import { memo } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import {
  computeMarbleChance,
  computeVectorCombination,
  computeWeatherOverlap,
  describeTimeTransform,
  type WeatherFilterMode,
} from '../../utils/math/courseFoundationLabs';

interface ProbChanceLabProps {
  greenCount: number;
  onChangeCount: (next: number) => void;
}

/**
 * Ground-zero Probability Chapter 1: 10 tactile marbles showing chance = winning / total
 * and why probability always lives between 0 and 1 with opposite = 1 - p.
 */
export const ProbChanceLab = memo(function ProbChanceLab({
  greenCount,
  onChangeCount,
}: ProbChanceLabProps) {
  const s = computeMarbleChance(greenCount, 10);

  return (
    <div data-testid="prob-chance-lab" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <div className="space-y-0.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300 font-semibold">
            Bag of 10 Marbles (Sample Space) · Pick 1 Blindfolded
          </div>
          <p className="text-xs sm:text-[13px] text-[var(--text-secondary)]">
            {s.zoneLabel} · <strong className="text-[var(--text-primary)]">Complement</strong> (not green, 1 − P(A)):{' '}
            <strong className="font-mono text-[var(--text-primary)] tabular-nums">
              {s.notCount}/{s.total} = {s.notDecimalText} ({s.notPct}%)
            </strong>
          </p>
        </div>

        <div className="sm:text-right shrink-0">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
            Chance of Green
          </div>
          <div
            data-testid="prob-chance-readout"
            className="text-2xl sm:text-3xl font-mono font-bold text-emerald-300 tabular-nums leading-none mt-0.5"
          >
            {s.greenCount}/{s.total} = {s.decimalText}{' '}
            <span className="text-base sm:text-lg text-emerald-200/80">({s.pct}%)</span>
          </div>
        </div>
      </div>

      {/* 10 Interactive Marble Switches */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] flex-wrap">
          <span>Tap marbles to toggle them green (or step − / +):</span>
          <div className="inline-flex items-center gap-1.5 font-mono">
            <button
              type="button"
              data-testid="prob-chance-dec-btn"
              aria-label="Remove one green marble"
              onClick={() => onChangeCount(Math.max(0, s.greenCount - 1))}
              className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.1] text-white inline-flex items-center justify-center transition-colors"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span className="min-w-[5ch] text-center text-xs text-emerald-200 tabular-nums">
              {s.greenCount} / 10
            </span>
            <button
              type="button"
              data-testid="prob-chance-inc-btn"
              aria-label="Add one green marble"
              onClick={() => onChangeCount(Math.min(10, s.greenCount + 1))}
              className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.1] text-white inline-flex items-center justify-center transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
          {Array.from({ length: 10 }, (_, idx) => {
            const isGreen = idx < s.greenCount;
            return (
              <button
                key={idx}
                type="button"
                data-testid={`prob-marble-${idx}`}
                aria-pressed={isGreen}
                aria-label={`Marble ${idx + 1}, ${isGreen ? 'green' : 'gray'}`}
                onClick={() => onChangeCount(isGreen ? idx : idx + 1)}
                className={`h-11 rounded-xl border font-mono text-xs font-semibold flex items-center justify-center transition-all duration-150 ${
                  isGreen
                    ? 'bg-emerald-500/25 border-emerald-400/80 text-emerald-100 shadow-[0_0_16px_rgba(52,211,153,0.18)]'
                    : 'bg-white/[0.03] border-white/[0.08] text-[var(--text-muted)] hover:bg-white/[0.08]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full transition-transform ${
                    isGreen ? 'bg-emerald-400 scale-110' : 'bg-white/20'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* 0..1 Probability Scale */}
      <div className="space-y-1.5">
        <div className="h-2.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-200"
            style={{ width: `${s.pct}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
          <span>0 · Impossible</span>
          <span>0.5 · Coin Flip</span>
          <span>1 · Certain</span>
        </div>
      </div>
    </div>
  );
});

interface ProbCombineLabProps {
  filterMode: WeatherFilterMode;
  overlapCount: number;
  onChangeFilter: (mode: WeatherFilterMode) => void;
  onChangeOverlap: (overlap: number) => void;
}

/**
 * Ground-zero Probability Chapter 2: 20 days of weather (Rainy vs Windy) teaching
 * AND (intersection ∩) vs OR (union ∪) and why double-counted overlap gets subtracted once.
 */
export const ProbCombineLab = memo(function ProbCombineLab({
  filterMode,
  overlapCount,
  onChangeFilter,
  onChangeOverlap,
}: ProbCombineLabProps) {
  const s = computeWeatherOverlap(overlapCount);
  const shownCount = filterMode === 'and' ? s.overlapCount : s.eitherCount;
  const shownPct = Math.round((shownCount / s.total) * 100);

  return (
    <div data-testid="prob-combine-lab" className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 pb-2.5 border-b border-white/[0.08]">
        <div className="space-y-0.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300 font-semibold">
            20 Days of Weather · Rainy ({s.rainCount}) &amp; Windy ({s.windCount})
          </div>
          <p className="text-xs sm:text-[13px] text-[var(--text-secondary)]">
            {filterMode === 'and'
              ? `Only the ${s.overlapCount} green days are Rainy AND Windy at once — called the intersection (Rain ∩ Wind, arch ∩ = AND).`
              : filterMode === 'or'
                ? `${s.rainCount} Rainy + ${s.windCount} Windy − ${s.overlapCount} overlap = ${s.eitherCount} days — called the union (Rain ∪ Wind, cup ∪ = OR) via Inclusion–Exclusion.`
                : `${s.overlapCount} green days are both Rainy and Windy. Switch between Intersection (AND ∩) and Union (OR ∪) below.`}
          </p>
        </div>

        <div className="sm:text-right shrink-0">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
            {filterMode === 'and' ? 'Intersection · AND (∩)' : 'Union · OR (∪)'}
          </div>
          <div
            data-testid="prob-combine-readout"
            className="text-xl sm:text-2xl font-mono font-bold text-emerald-300 tabular-nums mt-0.5"
          >
            {shownCount}/{s.total} = {shownPct}%
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_270px] gap-4 items-center">
        {/* 20-Day Calendar Grid (5x4) */}
        <div className="grid grid-cols-5 gap-1.5 max-w-[340px] mx-auto w-full">
          {s.cells.map((cell) => {
            const isBoth = cell.rainy && cell.windy;
            const isEither = cell.rainy || cell.windy;
            const highlighted =
              filterMode === 'and'
                ? isBoth
                : filterMode === 'or'
                  ? isEither
                  : isEither;

            const tone = isBoth
              ? 'bg-emerald-400/75 border-emerald-300 text-[#07140e]'
              : cell.rainy
                ? 'bg-sky-500/35 border-sky-400/60 text-sky-100'
                : cell.windy
                  ? 'bg-amber-500/35 border-amber-400/60 text-amber-100'
                  : 'bg-white/[0.03] border-white/[0.07] text-[var(--text-muted)]';

            return (
              <div
                key={cell.index}
                className={`h-9 rounded-lg border text-[10px] font-mono font-semibold flex items-center justify-center transition-all duration-150 ${tone} ${
                  highlighted ? 'opacity-100' : 'opacity-20 scale-95'
                }`}
              >
                {isBoth ? 'Both' : cell.rainy ? 'Rain' : cell.windy ? 'Wind' : 'Clear'}
              </div>
            );
          })}
        </div>

        {/* Mode Switcher + Overlap Slider */}
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/[0.04] border border-white/[0.08] p-1">
            {(
              [
                { id: 'overview' as const, label: 'All Days' },
                { id: 'and' as const, label: 'Both (AND)' },
                { id: 'or' as const, label: 'Either (OR)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`prob-combine-mode-${opt.id}`}
                onClick={() => onChangeFilter(opt.id)}
                className={`py-1.5 px-1 rounded-lg text-[11px] font-medium transition-colors ${
                  filterMode === opt.id
                    ? 'bg-emerald-500/25 text-white font-semibold'
                    : 'text-[var(--text-muted)] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--text-secondary)]">
              <span>Days that are BOTH</span>
              <span className="tabular-nums text-emerald-300">{s.overlapCount} days</span>
            </div>
            <input
              type="range"
              min={0}
              max={6}
              step={1}
              value={s.overlapCount}
              onChange={(e) => onChangeOverlap(Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
          </label>

          <div className="flex items-center gap-3 text-[10.5px] font-mono text-[var(--text-muted)] flex-wrap">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" /> Both ({s.overlapCount})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-400/70" /> Rain ({s.rainCount})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400/70" /> Wind ({s.windCount})
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});

interface LaCombineLabProps {
  a: number;
  b: number;
  target?: { x: number; y: number };
  /** When true (Mission 1), locks scalar a = 1 so learners first experience unscaled u + v tip-to-tail addition. */
  lockA?: boolean;
  onChange: (next: { a: number; b: number }) => void;
}

/**
 * Ground-zero Linear Algebra Chapter 2: Stack two scaled arrows tip-to-tail to reach a star.
 */
export const LaCombineLab = memo(function LaCombineLab({ a, b, target, lockA = false, onChange }: LaCombineLabProps) {
  const s = computeVectorCombination(a, b, target);
  const cx = 130;
  const cy = 128;
  const unit = 20;
  const toX = (x: number) => Math.max(14, Math.min(266, cx + x * unit));
  const toY = (y: number) => Math.max(14, Math.min(186, cy - y * unit));

  const uTipX = toX(s.ux);
  const uTipY = toY(s.uy);
  const endX = toX(s.x);
  const endY = toY(s.y);
  const starX = toX(s.targetX);
  const starY = toY(s.targetY);

  return (
    <div data-testid="la-combine-lab" className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_270px] gap-4 items-center">
      <svg
        viewBox="0 0 280 200"
        className="w-full max-w-[360px] mx-auto rounded-xl bg-[#090D14] border border-white/[0.08]"
        role="img"
        aria-label={`Stacked moves landing at (${s.x}, ${s.y}) targeting (${s.targetX}, ${s.targetY})`}
      >
        {[-4, -2, 0, 2, 4, 6].map((g) => (
          <line
            key={`v-${g}`}
            x1={cx + g * unit}
            y1={12}
            x2={cx + g * unit}
            y2={188}
            stroke={g === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.06)'}
            strokeWidth={g === 0 ? 1.5 : 1}
          />
        ))}
        {[-2, 0, 2, 4].map((g) => (
          <line
            key={`h-${g}`}
            x1={12}
            y1={cy - g * unit}
            x2={268}
            y2={cy - g * unit}
            stroke={g === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.06)'}
            strokeWidth={g === 0 ? 1.5 : 1}
          />
        ))}
        {/* Target star */}
        <circle cx={starX} cy={starY} r={8} fill="rgba(251,191,36,0.18)" stroke="#FBBF24" strokeWidth={1.5} />
        <text x={starX + 10} y={starY + 4} fill="#FCD34D" fontSize="11" fontFamily="monospace">
          ★ [{s.targetX}, {s.targetY}]
        </text>
        {/* Move 1: a * u */}
        <line x1={cx} y1={cy} x2={uTipX} y2={uTipY} stroke="#38BDF8" strokeWidth={3} strokeLinecap="round" />
        <circle cx={uTipX} cy={uTipY} r={4} fill="#38BDF8" />
        {/* Move 2: b * v starting from tip of Move 1 */}
        <line x1={uTipX} y1={uTipY} x2={endX} y2={endY} stroke="#34D399" strokeWidth={3} strokeLinecap="round" />
        {/* Combined dashed landing line */}
        <line x1={cx} y1={cy} x2={endX} y2={endY} stroke="rgba(255,255,255,0.55)" strokeWidth={1.5} strokeDasharray="4 3" />
        <circle cx={endX} cy={endY} r={5.5} fill={s.hitTarget ? '#FBBF24' : '#F8FAFC'} />
      </svg>

      <div className="space-y-3">
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 font-mono text-xs space-y-1 tabular-nums">
          <div className="text-sky-300">
            {s.a} × [2, 1] = [{s.ux}, {s.uy}]
          </div>
          <div className="text-emerald-300">
            + {s.b} × [−1, 2] = [{s.vx}, {s.vy}]
          </div>
          <div className="pt-1 border-t border-white/[0.08] text-sm font-bold text-white">
            Linear combination: [{s.x}, {s.y}]
          </div>
        </div>

        {!lockA && (
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-mono text-sky-300">
              <span>Scalar a × vector u</span>
              <span className="tabular-nums">a = {s.a}</span>
            </div>
            <input
              type="range"
              min={-2}
              max={3}
              step={1}
              value={s.a}
              onChange={(e) => onChange({ a: Number(e.target.value), b: s.b })}
              className="w-full accent-sky-400"
            />
          </label>
        )}

        <label className="block space-y-1">
          <div className="flex justify-between text-xs font-mono text-emerald-300">
            <span>Scalar b × vector v</span>
            <span className="tabular-nums">b = {s.b}</span>
          </div>
          <input
            type="range"
            min={-2}
            max={3}
            step={1}
            value={s.b}
            onChange={(e) => onChange({ a: s.a, b: Number(e.target.value) })}
            className="w-full accent-emerald-400"
          />
        </label>
      </div>
    </div>
  );
});

interface SnsShiftLabProps {
  shift: number;
  reversed: boolean;
  /** Gate Reverse Time until Mission 1 (Time Delay) is done so learners don't hit x(−t − 2) cold. */
  allowReverse?: boolean;
  /** Reset shift to 0 when toggling Reverse Time during pure reversal mission. */
  resetShiftOnReverse?: boolean;
  onChange: (next: { shift: number; reversed: boolean }) => void;
}

/**
 * Ground-zero Signals Chapter 2: Dedicated time-shift and time-reversal sandbox.
 */
export const SnsShiftLab = memo(function SnsShiftLab({
  shift,
  reversed,
  allowReverse = true,
  resetShiftOnReverse = false,
  onChange,
}: SnsShiftLabProps) {
  const s = describeTimeTransform(shift, reversed);
  const pulse = (u: number) => Math.exp(-Math.pow((u - 0.5) / 1.1, 2)) + 0.45 * Math.exp(-Math.pow((u + 0.9) / 0.7, 2));
  const buildPath = (fn: (t: number) => number) =>
    Array.from({ length: 81 }, (_, i) => {
      const t = -6 + (i / 80) * 12;
      const x = 20 + ((t + 6) / 12) * 320;
      const y = 135 - Math.min(1.15, fn(t)) * 88;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');

  const refPath = buildPath((t) => pulse(t));
  const livePath = buildPath((t) => pulse((s.reversed ? -t : t) - s.shift));

  return (
    <div data-testid="sns-shift-lab" className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_270px] gap-4 items-center">
      <svg
        viewBox="0 0 360 165"
        className="w-full max-w-[420px] mx-auto rounded-xl bg-[#090D14] border border-white/[0.08]"
        role="img"
        aria-label={`Transformed signal ${s.formulaText}`}
      >
        <line x1={20} y1={135} x2={340} y2={135} stroke="rgba(255,255,255,0.2)" />
        <line x1={180} y1={16} x2={180} y2={145} stroke="rgba(255,255,255,0.16)" strokeDasharray="3 3" />
        <text x={184} y={28} fill="rgba(255,255,255,0.45)" fontSize="10" fontFamily="monospace">
          t = 0
        </text>
        <path d={refPath} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={2} strokeDasharray="4 4" />
        <path d={livePath} fill="none" stroke="#38BDF8" strokeWidth={3} />
      </svg>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] border border-white/[0.08] px-3 py-2">
          <span className="font-mono text-base font-bold text-sky-300">{s.formulaText}</span>
          {(s.shift !== 0 || s.reversed) && (
            <button
              type="button"
              onClick={() => onChange({ shift: 0, reversed: false })}
              className="text-[11px] font-mono text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <label className="block space-y-1">
          <div className="flex justify-between text-xs font-mono text-[var(--text-secondary)]">
            <span>Advance ← Time Shift → Delay</span>
            <span className="tabular-nums text-sky-300">{s.shift >= 0 ? `+${s.shift}s` : `${s.shift}s`}</span>
          </div>
          <input
            type="range"
            min={-3}
            max={3}
            step={1}
            value={s.shift}
            onChange={(e) => onChange({ shift: Number(e.target.value), reversed: s.reversed })}
            className="w-full accent-sky-400"
          />
        </label>

        {allowReverse && (
          <button
            type="button"
            data-testid="sns-reverse-toggle-btn"
            onClick={() => onChange({ shift: resetShiftOnReverse && !s.reversed ? 0 : s.shift, reversed: !s.reversed })}
            className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${s.reversed ? 'bg-sky-500/20 border-sky-400/75 text-sky-100' : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1] text-white'}`}
          >
            {s.reversed ? 'Time Reversed (−t) · Click to restore' : 'Reverse Time (Flip Across t = 0)'}
          </button>
        )}

        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{s.plainEnglish}</p>
      </div>
    </div>
  );
});
