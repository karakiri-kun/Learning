import { memo, useState } from 'react';

type ExceptionFlag = 'invalid' | 'divideByZero' | 'overflow' | 'underflow' | 'inexact';
type RoundingMode = 'RNE' | 'RTZ' | 'RTP' | 'RTN';

const ALL_FLAGS: readonly { id: ExceptionFlag; short: string }[] = [
  { id: 'invalid', short: 'INV' },
  { id: 'divideByZero', short: 'DZ' },
  { id: 'overflow', short: 'OFL' },
  { id: 'underflow', short: 'UFL' },
  { id: 'inexact', short: 'INX' },
];

const PMIN_TABLE = [
  { fmt: 'binary16', p: 11, pMin: 5 },
  { fmt: 'binary32', p: 24, pMin: 9 },
  { fmt: 'binary64', p: 53, pMin: 17 },
  { fmt: 'binary128', p: 113, pMin: 36 },
] as const;

const CLEARED_FLAGS: Record<ExceptionFlag, boolean> = {
  invalid: false, divideByZero: false, overflow: false, underflow: false, inexact: false,
};

function toHexFloat(n: number): string {
  if (!Number.isFinite(n) || n === 0) return n === 0 ? '0x0p+0' : String(n);
  const sign = n < 0 ? '−' : '';
  let mag = Math.abs(n);
  let exp = 0;
  while (mag >= 2) { mag /= 2; exp += 1; }
  while (mag < 1) { mag *= 2; exp -= 1; }
  const fracHex = mag === 1 ? '' : `.${Math.round((mag - 1) * 0x10000000000000).toString(16).replace(/0+$/, '')}`;
  return `${sign}0x1${fracHex}p${exp >= 0 ? '+' : ''}${exp}`;
}

function FmaSubLab() {
  const [k, setK] = useState(27);
  const delta = Math.pow(2, -k);
  const a = 1 + delta;
  const prodRounded = a * (1 - delta);
  const twoStep = prodRounded - 1;
  const exactFma = -Math.pow(2, -2 * k);
  const cancelled = twoStep === 0;

  return (
    <div data-testid="ieee754-fma-lab" className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-sky-300">Clause 5.4.1 · FMA Single Rounding vs. (a × b) + c</span>
        <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${cancelled ? 'border-rose-400/40 bg-rose-500/15 text-rose-200' : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'}`}>
          {cancelled ? 'DOUBLE ROUNDING LOST ALL BITS' : 'NO TOTAL CANCELLATION YET'}
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between font-mono text-[11px]">
          <span className="text-[var(--text-muted)]">Perturbation k in (1 + 2^(−k))(1 − 2^(−k)) − 1</span>
          <strong className="text-sky-200 tabular-nums">k = {k} (2k = {2 * k})</strong>
        </div>
        <input type="range" min={20} max={30} step={1} value={k} onChange={(e) => setK(Number(e.target.value))} aria-label="FMA perturbation exponent slider" className="w-full accent-sky-400 cursor-pointer" />
        <div className="font-mono text-[10px] text-[var(--text-muted)]">
          binary64 p = 53: at k ≥ 27, 2^(−2k) ≤ ½·ulp(1) vanishes during intermediate rounding.
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
        <div className="rounded-lg border border-rose-400/30 bg-rose-500/5 p-2.5 flex flex-col gap-1">
          <span className="text-[10px] uppercase text-rose-300">Separate (a × b) + (−1) · 2 roundings</span>
          <span className="text-[var(--text-muted)]">fl(a × b) = {prodRounded}</span>
          <strong className="text-rose-200 text-sm tabular-nums">result = {twoStep}</strong>
          <span className="text-[10px] text-[var(--text-muted)]">{toHexFloat(twoStep)}</span>
        </div>
        <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/5 p-2.5 flex flex-col gap-1">
          <span className="text-[10px] uppercase text-emerald-300">fusedMultiplyAdd(a, b, −1) · 1 rounding</span>
          <span className="text-[var(--text-muted)]">exact ab + c = −2^(−{2 * k})</span>
          <strong className="text-emerald-200 text-sm tabular-nums">{exactFma.toExponential(3)}</strong>
          <span className="text-[10px] text-[var(--text-muted)]">{toHexFloat(exactFma)}</span>
        </div>
      </div>

      <div className="rounded-lg border border-[var(--border-subtle)] bg-black/20 p-2.5 flex flex-col gap-1.5">
        <div className="font-mono text-[10.5px] text-amber-200 font-semibold">Clause 5.12.2 · Round-Trip Precision Pmin(bf) = 1 + ⌈p · log₁₀(2)⌉</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10.5px]">
          {PMIN_TABLE.map((row) => (
            <div key={row.fmt} className="rounded border border-[var(--border-subtle)] px-2 py-1 flex flex-col">
              <span className="text-[var(--text-muted)]">{row.fmt}</span>
              <strong className="text-sky-200">p={row.p} → Pmin={row.pMin}</strong>
            </div>
          ))}
        </div>
        <div className="font-mono text-[10px] text-[var(--text-muted)]">C17 hex-float a = {toHexFloat(a)} · exact base-2 interchange</div>
      </div>
    </div>
  );
}

function ExceptionsSubLab() {
  const [sticky, setSticky] = useState<Record<ExceptionFlag, boolean>>(CLEARED_FLAGS);
  const [rounding, setRounding] = useState<RoundingMode>('RNE');
  const [ftz, setFtz] = useState(false);
  const [lastLog, setLastLog] = useState('Click an operation below to inspect raised sticky flags.');
  const [lastRaised, setLastRaised] = useState<ExceptionFlag[]>([]);

  const applyOp = (label: string, result: string, raised: ExceptionFlag[]) => {
    setLastRaised(raised);
    setLastLog(`${label}  →  ${result}  (${raised.length === 0 ? '0 flags' : raised.join(' + ')})`);
    setSticky((prev) => raised.reduce((acc, f) => ({ ...acc, [f]: true }), prev));
  };

  const overflowResult = rounding === 'RTZ' || rounding === 'RTN' ? '+maxFinite (saturated)' : '+∞';
  const ops: { label: string; sub: string; hover: string; run: () => void }[] = [
    { label: '0 / 0', sub: 'indeterminate', hover: 'hover:border-rose-400/50', run: () => applyOp('0 / 0', 'qNaN', ['invalid']) },
    { label: '1 / (−0)', sub: 'exact pole', hover: 'hover:border-amber-400/50', run: () => applyOp('1 / (−0)', '−∞', ['divideByZero']) },
    { label: 'maxFinite × 2', sub: 'overflow test', hover: 'hover:border-amber-400/50', run: () => applyOp(`maxFinite × 2 (${rounding})`, overflowResult, ['overflow', 'inexact']) },
    { label: '2^(−126) / 2', sub: 'exact subnormal', hover: 'hover:border-emerald-400/50', run: () => (ftz ? applyOp('2^(−126) / 2 [FTZ]', '+0.0 (flushed)', ['underflow', 'inexact']) : applyOp('2^(−126) / 2 [gradual]', '2^(−127) exact subnormal', [])) },
    { label: '2^(−149) / 2', sub: 'inexact subnormal', hover: 'hover:border-sky-400/50', run: () => applyOp('2^(−149) / 2', '+0.0', ['underflow', 'inexact']) },
    { label: '∞ − ∞', sub: 'invalid form', hover: 'hover:border-rose-400/50', run: () => applyOp('∞ − ∞', 'qNaN', ['invalid']) },
  ];

  return (
    <div data-testid="ieee754-exceptions-lab" className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-amber-300">Clause 7 &amp; 8 · Sticky FPU Status Register</span>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setFtz((v) => !v)} className={`rounded border px-2 py-0.5 font-mono text-[10px] ${ftz ? 'border-rose-400/50 bg-rose-500/20 text-rose-100' : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'}`}>
            abruptUnderflow (FTZ): {ftz ? 'ON' : 'OFF'}
          </button>
          <button type="button" onClick={() => { setSticky(CLEARED_FLAGS); setLastRaised([]); setLastLog('Sticky status register cleared (all 5 flags = 0).'); }} className="rounded border border-[var(--border-subtle)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)] hover:text-white">
            Clear Flags
          </button>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {ALL_FLAGS.map((flag) => {
          const active = sticky[flag.id];
          const justHit = lastRaised.includes(flag.id);
          return (
            <div key={flag.id} className={`rounded-lg border px-1.5 py-2 text-center font-mono transition-colors ${active ? (justHit ? 'border-amber-300 bg-amber-500/25 text-amber-100' : 'border-rose-400/50 bg-rose-500/15 text-rose-200') : 'border-[var(--border-subtle)] bg-black/20 text-[var(--text-muted)]'}`}>
              <div className="text-[10px] font-bold">{flag.short}</div>
              <div className="text-sm font-bold leading-tight">{active ? '1' : '0'}</div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
        <span className="text-[var(--text-muted)]">Rounding:</span>
        {(['RNE', 'RTZ', 'RTP', 'RTN'] as const).map((m) => (
          <button key={m} type="button" onClick={() => setRounding(m)} className={`rounded border px-2 py-0.5 ${rounding === m ? 'border-sky-400/60 bg-sky-500/20 text-sky-100' : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white'}`}>
            {m}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono text-[10.5px]">
        {ops.map((op) => (
          <button key={op.label} type="button" onClick={op.run} className={`rounded-lg border border-[var(--border-subtle)] bg-white/[0.03] px-2 py-1.5 text-left ${op.hover}`}>
            {op.label} <span className="block text-[9.5px] text-[var(--text-muted)]">{op.sub}</span>
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-[var(--border-subtle)] bg-black/25 px-2.5 py-2 font-mono text-[10.5px] text-[var(--text-secondary)]">
        {lastLog}
      </div>
    </div>
  );
}

export const IeeeFmaAndExceptionLab = memo(function IeeeFmaAndExceptionLab({ mode }: { mode: 'fma' | 'exceptions' }) {
  return mode === 'fma' ? <FmaSubLab /> : <ExceptionsSubLab />;
});

export default IeeeFmaAndExceptionLab;
