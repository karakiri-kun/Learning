import { memo, useMemo, useState } from 'react';

type RoundingModeId = 'RNE' | 'RNA' | 'RTP' | 'RTN' | 'RTZ';

const FORMAT_THRESHOLDS = [
  { id: 'f16', name: 'binary16', maxFinite: '65,504', threshold: '65,520' },
  { id: 'f32', name: 'binary32', maxFinite: '3.40282347 × 10³⁸', threshold: '3.40282357 × 10³⁸' },
  { id: 'f64', name: 'binary64', maxFinite: '1.79769313 × 10³⁰⁸', threshold: '1.79769313 × 10³⁰⁸ + ½ ulp' },
] as const;

const PRESETS = [
  { label: '+2.5', step: 20, neg: false },
  { label: '+3.5', step: 28, neg: false },
  { label: '−2.5', step: 20, neg: true },
  { label: '−3.5', step: 28, neg: true },
  { label: '+1.25', step: 10, neg: false },
  { label: '−0.5', step: 4, neg: true },
] as const;

function roundTiesToEven(x: number): number {
  const fl = Math.floor(x);
  return Math.abs(x - fl - 0.5) < 1e-12 ? (fl % 2 === 0 ? fl : fl + 1) : Math.round(x);
}

function roundTiesToAway(x: number): number {
  const r = Math.floor(Math.abs(x) + 0.5 + 1e-12);
  return x < 0 ? (r === 0 ? 0 : -r) : r;
}

const fmtSigned = (n: number) => (Object.is(n, -0) ? '−0' : n === 0 ? '0' : n < 0 ? `−${Math.abs(n)}` : `+${n}`);

export const IeeeRoundingIntervalLab = memo(function IeeeRoundingIntervalLab() {
  const [step, setStep] = useState(20);
  const [negative, setNegative] = useState(false);
  const [fmtId, setFmtId] = useState<(typeof FORMAT_THRESHOLDS)[number]['id']>('f16');

  const exact = negative ? -(step / 8) : step / 8;
  const isExactTie = step % 8 === 4;
  const isExactInt = step % 8 === 0;
  const loInt = Math.floor(exact);
  const hiInt = Math.ceil(exact);
  const posPct = isExactInt ? 0 : Math.min(100, Math.max(0, (exact - loInt) * 100));
  const fmt = FORMAT_THRESHOLDS.find((f) => f.id === fmtId) ?? FORMAT_THRESHOLDS[0];

  const rows: { id: RoundingModeId; name: string; direction: string; value: number }[] = useMemo(
    () => [
      { id: 'RNE', name: 'roundTiesToEven', direction: 'nearest, ties → even', value: roundTiesToEven(exact) },
      { id: 'RNA', name: 'roundTiesToAway', direction: 'nearest, ties → away', value: roundTiesToAway(exact) },
      { id: 'RTP', name: 'roundTowardPositive', direction: '⌈x⌉ toward +∞', value: Math.ceil(exact) },
      { id: 'RTN', name: 'roundTowardNegative', direction: '⌊x⌋ toward −∞', value: Math.floor(exact) },
      { id: 'RTZ', name: 'roundTowardZero', direction: 'trunc(x) toward 0', value: Math.trunc(exact) },
    ],
    [exact]
  );

  return (
    <div
      data-testid="ieee754-rounding-lab"
      className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-sky-300">
            Clause 4.3 · 5 Rounding Modes
          </span>
          {isExactTie && (
            <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
              EXACT TIE
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setNegative((prev) => !prev)}
          className="rounded-md border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] text-rose-200 hover:bg-rose-500/25 transition-colors"
        >
          Sign: {negative ? '− (negative)' : '+ (positive)'}
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between font-mono text-[11.5px]">
          <span className="text-[var(--text-muted)]">Exact real value x</span>
          <strong className="text-sky-200 tabular-nums text-sm">
            {negative ? `−${(step / 8).toFixed(3)}` : `+${(step / 8).toFixed(3)}`}
            {step % 8 > 0 ? `  (frac = ${step % 8}/8)` : '  (exact integer)'}
          </strong>
        </div>
        <input
          type="range"
          min={0}
          max={40}
          step={1}
          value={step}
          onChange={(e) => setStep(Number(e.target.value))}
          aria-label="Exact fractional value slider"
          className="w-full accent-sky-400 cursor-pointer"
        />
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => { setStep(p.step); setNegative(p.neg); }}
              className={`rounded border px-2 py-0.5 font-mono text-[10.5px] transition-colors ${
                step === p.step && negative === p.neg
                  ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                  : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-[var(--border-subtle)] bg-black/20 px-3 py-2.5">
        <div className="relative h-6 flex items-center">
          <div className="h-[2px] w-full bg-white/15" />
          <span className="absolute left-0 h-3 w-[2px] bg-emerald-400" />
          <span className="absolute left-1/2 -translate-x-1/2 h-2.5 w-[1px] bg-amber-400/70" />
          <span className="absolute right-0 h-3 w-[2px] bg-sky-400" />
          <span
            className="absolute -translate-x-1/2 h-3.5 w-3.5 rounded-full border-2 border-white bg-sky-400 shadow"
            style={{ left: `${posPct}%` }}
          />
        </div>
        <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)] mt-0.5">
          <span>⌊x⌋ = {fmtSigned(loInt)}</span>
          <span className="text-amber-300/90">midpoint {isExactInt ? '—' : fmtSigned(loInt + 0.5)}</span>
          <span>⌈x⌉ = {fmtSigned(isExactInt ? loInt + 1 : hiInt)}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-1.5">
        {rows.map((row) => (
          <div
            key={row.id}
            className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] ${
              row.id === 'RNE' ? 'border-sky-400/40 bg-sky-500/10' : 'border-[var(--border-subtle)] bg-white/[0.02]'
            }`}
          >
            <div className="min-w-0">
              <div className="font-semibold text-[var(--text-primary)]">{row.name}</div>
              <div className="text-[10px] text-[var(--text-muted)]">{row.direction}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isExactTie && (row.id === 'RNE' || row.id === 'RNA') && (
                <span className="text-[9.5px] text-amber-300">{row.id === 'RNE' ? 'even' : 'away'}</span>
              )}
              <span className="min-w-[3.5ch] rounded bg-black/30 px-2 py-0.5 text-right text-xs font-bold text-emerald-300 tabular-nums">
                {fmtSigned(row.value)}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="font-mono text-[10.5px] text-amber-200 font-semibold">
            Overflow Threshold: b^e_max · (b − ½·b^(1−p))
          </span>
          <div className="flex gap-1">
            {FORMAT_THRESHOLDS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFmtId(f.id)}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                  fmtId === f.id ? 'bg-amber-400/25 text-amber-100 border border-amber-400/50' : 'text-[var(--text-muted)] hover:text-white'
                }`}
              >
                {f.name}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between font-mono text-[10.5px] text-[var(--text-secondary)] flex-wrap gap-1">
          <span>maxFinite = {fmt.maxFinite}</span>
          <span className="text-amber-300">threshold = {fmt.threshold}</span>
        </div>
        <div className="text-[10px] text-[var(--text-muted)]">
          For |x| ≥ threshold: RNE/RNA overflow to ±∞; RTZ always returns ±maxFinite.
        </div>
      </div>
    </div>
  );
});

export default IeeeRoundingIntervalLab;
