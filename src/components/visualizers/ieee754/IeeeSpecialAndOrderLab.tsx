import { memo, useMemo, useState } from 'react';

type OrderTokenId = '-qnan' | '-snan' | '-inf' | '-one' | '-zero' | '+zero' | '+one' | '+inf' | '+snan' | '+qnan';

const TOTAL_ORDER_STRIP: readonly { id: OrderTokenId; label: string; rank: number; kind: 'nan' | 'inf' | 'finite' | 'zero'; numeric?: number }[] = [
  { id: '-qnan', label: '−qNaN', rank: 0, kind: 'nan' },
  { id: '-snan', label: '−sNaN', rank: 1, kind: 'nan' },
  { id: '-inf', label: '−∞', rank: 2, kind: 'inf', numeric: -Infinity },
  { id: '-one', label: '−1', rank: 3, kind: 'finite', numeric: -1 },
  { id: '-zero', label: '−0', rank: 4, kind: 'zero', numeric: -0 },
  { id: '+zero', label: '+0', rank: 5, kind: 'zero', numeric: +0 },
  { id: '+one', label: '+1', rank: 6, kind: 'finite', numeric: 1 },
  { id: '+inf', label: '+∞', rank: 7, kind: 'inf', numeric: Infinity },
  { id: '+snan', label: '+sNaN', rank: 8, kind: 'nan' },
  { id: '+qnan', label: '+qNaN', rank: 9, kind: 'nan' },
];

export const IeeeSpecialAndOrderLab = memo(function IeeeSpecialAndOrderLab() {
  const [nanSign, setNanSign] = useState<0 | 1>(0);
  const [quietBit, setQuietBit] = useState<0 | 1>(1);
  const [payload, setPayload] = useState<number>(17);
  const [xId, setXId] = useState<OrderTokenId>('+qnan');
  const [yId, setYId] = useState<OrderTokenId>('+one');

  const isInfPattern = quietBit === 0 && payload === 0;
  const nanKindLabel = isInfPattern ? (nanSign ? '−∞ (not NaN!)' : '+∞ (not NaN!)') : quietBit === 1 ? 'qNaN (quiet)' : 'sNaN (signaling)';
  const hexBits = useMemo(
    () => `0x${(((nanSign << 31) | (0xff << 23) | (quietBit << 22) | (payload & 0x3fffff)) >>> 0).toString(16).toUpperCase().padStart(8, '0')}`,
    [nanSign, quietBit, payload]
  );

  const xTok = TOTAL_ORDER_STRIP.find((t) => t.id === xId) ?? TOTAL_ORDER_STRIP[0];
  const yTok = TOTAL_ORDER_STRIP.find((t) => t.id === yId) ?? TOTAL_ORDER_STRIP[6];
  const hasNaN = xTok.kind === 'nan' || yTok.kind === 'nan';
  const hasSNaN = xId === '-snan' || xId === '+snan' || yId === '-snan' || yId === '+snan';
  const eq = !hasNaN && xTok.numeric === yTok.numeric;
  const lt = !hasNaN && (xTok.numeric as number) < (yTok.numeric as number);
  const ge = !hasNaN && (xTok.numeric as number) >= (yTok.numeric as number);
  const notLt = !lt;
  const trichotomyBroken = notLt !== ge;
  const totalOrderXY = xTok.rank <= yTok.rank;

  return (
    <div
      data-testid="ieee754-special-order-lab"
      className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5 text-xs"
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-rose-300">
            Clause 6.2 · qNaN vs sNaN Inspector
          </span>
          <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
            isInfPattern ? 'border-sky-400/40 bg-sky-500/15 text-sky-200' : quietBit === 1 ? 'border-amber-400/40 bg-amber-500/15 text-amber-200' : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
          }`}>
            {nanKindLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <button type="button" onClick={() => setNanSign((s) => (s === 0 ? 1 : 0))} className="rounded border border-rose-400/40 bg-rose-500/15 px-2 py-1 text-rose-200 hover:bg-rose-500/25">
            s = {nanSign}
          </button>
          <span className="rounded border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-amber-200">E = 11111111 (all 1s)</span>
          <button
            type="button"
            onClick={() => setQuietBit((d) => (d === 1 ? 0 : 1))}
            className={`rounded border px-2 py-1 font-semibold transition-colors ${quietBit === 1 ? 'border-amber-400/50 bg-amber-500/20 text-amber-100' : 'border-rose-400/50 bg-rose-500/20 text-rose-100'}`}
          >
            d₁ (quiet bit) = {quietBit}
          </button>
          <span className="ml-auto font-bold text-sky-200 tabular-nums">{hexBits}</span>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between font-mono text-[10.5px] text-[var(--text-muted)]">
            <span>Payload bits (d₂…d₂₃ low value)</span>
            <strong className="text-[var(--text-primary)] tabular-nums">{payload} ({payload.toString(2).padStart(6, '0')}₂)</strong>
          </div>
          <input
            type="range"
            min={0}
            max={63}
            step={1}
            value={payload}
            onChange={(e) => setPayload(Number(e.target.value))}
            aria-label="NaN payload value slider"
            className="w-full accent-rose-400 cursor-pointer"
          />
          {isInfPattern && (
            <div className="text-[10px] text-sky-300 font-mono">
              With d₁ = 0 and payload = 0, fraction f = 0 encodes ±∞ instead of sNaN.
            </div>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-[var(--border-subtle)] bg-black/20 p-2.5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px]">
          <span className="text-[var(--text-secondary)]">Clause 5.11 · Comparison &amp; Trichotomy</span>
          <div className="flex items-center gap-1.5">
            {([['x', xId, setXId], ['y', yId, setYId]] as const).map(([lbl, val, setter]) => (
              <label key={lbl} className="text-[var(--text-muted)]">
                {lbl}:
                <select value={val} onChange={(e) => setter(e.target.value as OrderTokenId)} className="ml-1 rounded border border-[var(--border-subtle)] bg-neutral-900 px-1.5 py-0.5 text-[var(--text-primary)]">
                  {TOTAL_ORDER_STRIP.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </label>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10.5px]">
          {([
            ['x == y', eq, eq ? 'text-emerald-300' : 'text-rose-300'],
            ['x < y', lt, lt ? 'text-emerald-300' : 'text-rose-300'],
            ['!(x < y)', notLt, notLt ? 'text-amber-300' : 'text-sky-300'],
            ['x >= y', ge, ge ? 'text-emerald-300' : 'text-rose-300'],
          ] as const).map(([label, v, cls]) => (
            <div key={label} className="rounded border border-[var(--border-subtle)] px-2 py-1 flex justify-between">
              <span className="text-[var(--text-muted)]">{label}</span>
              <strong className={cls}>{String(v)}</strong>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
          <span className={trichotomyBroken ? 'text-amber-300 font-semibold' : 'text-emerald-300'}>
            {trichotomyBroken ? 'Trichotomy broken: !(x < y) is true, yet x >= y is false!' : 'Ordered pair: !(x < y) agrees with x >= y.'}
          </span>
          <span className="text-[var(--text-muted)]">
            {hasSNaN ? 'Invalid flag: YES (sNaN)' : hasNaN ? 'Invalid flag: qNaN signals on <, >= only' : 'Invalid flag: none'}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between font-mono text-[10.5px]">
          <span className="text-sky-300">Clause 5.10 · totalOrder(x, y)</span>
          <strong className={totalOrderXY ? 'text-emerald-300' : 'text-rose-300'}>
            totalOrder({xTok.label}, {yTok.label}) = {String(totalOrderXY)}
          </strong>
        </div>
        <div className="flex flex-wrap gap-1">
          {TOTAL_ORDER_STRIP.map((t) => {
            const isX = t.id === xId;
            const isY = t.id === yId;
            return (
              <span
                key={t.id}
                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                  isX && isY ? 'border-amber-300 bg-amber-500/25 text-amber-100 font-bold' : isX ? 'border-sky-400 bg-sky-500/20 text-sky-100 font-bold' : isY ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100 font-bold' : 'border-[var(--border-subtle)] bg-white/[0.02] text-[var(--text-muted)]'
                }`}
              >
                {t.label}{isX ? ' (x)' : isY ? ' (y)' : ''}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
});

export default IeeeSpecialAndOrderLab;
