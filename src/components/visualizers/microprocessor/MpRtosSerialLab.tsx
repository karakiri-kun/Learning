import { useMemo, useState } from 'react';
import { RtosGanttTimeline } from '../MpDriverAndDspVisualizers';

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function lcm(a: number, b: number): number {
  return (a / gcd(a, b)) * b;
}

export function RtosAndSerialVisualizer({
  defaultMode = 'rtos',
  onSendToAnswer,
}: {
  defaultMode?: 'rtos' | 'serial';
  onSendToAnswer?: (value: string) => void;
}) {
  const [tab, setTab] = useState<'rtos' | 'serial'>(defaultMode);
  const [c1, setC1] = useState(2);
  const [t1, setT1] = useState(10);
  const [c2, setC2] = useState(6);
  const [t2, setT2] = useState(20);
  const [baud, setBaud] = useState(9600);
  const [frameBits, setFrameBits] = useState<10 | 11>(10);
  const [numBytes, setNumBytes] = useState(1000);

  const metrics = useMemo(() => {
    const u1 = c1 / t1;
    const u2 = c2 / t2;
    const uTotal = u1 + u2;
    const rmBound = 2 * (Math.SQRT2 - 1);
    const hyperperiod = lcm(t1, t2);
    return { u1, u2, uTotal, rmBound, hyperperiod };
  }, [c1, t1, c2, t2]);

  const txSeconds = (numBytes * frameBits) / baud;
  const byteRate = baud / frameBits;

  const statusText =
    metrics.uTotal <= metrics.rmBound
      ? 'RMS Guaranteed Schedulable (U ≤ 0.828)'
      : metrics.uTotal <= 1
        ? 'EDF Schedulable (Check exact RM timeline)'
        : 'Overloaded (U > 1.00 — Deadline Miss!)';

  return (
    <div data-testid="mp-rtos-fsm-visualizer" className="rounded-xl bg-[#0D1119] border border-white/[0.08] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
        <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300 font-semibold">
          {tab === 'serial' ? 'UART Serial Frame & Throughput Lab' : 'FreeRTOS Periodic Utilization & Hyperperiod Lab'}
        </div>
        <div className="inline-flex rounded-lg bg-white/[0.04] p-0.5 border border-white/[0.08] text-[11px] font-mono">
          <button
            type="button"
            onClick={() => setTab('serial')}
            className={`px-2.5 py-1 rounded-md ${tab === 'serial' ? 'bg-cyan-500/25 text-cyan-100' : 'text-[var(--text-muted)]'}`}
          >
            UART Serial
          </button>
          <button
            type="button"
            onClick={() => setTab('rtos')}
            className={`px-2.5 py-1 rounded-md ${tab === 'rtos' ? 'bg-cyan-500/25 text-cyan-100' : 'text-[var(--text-muted)]'}`}
          >
            FreeRTOS RMS
          </button>
        </div>
      </div>

      {tab === 'serial' ? (
        <div className="space-y-3 text-xs font-mono">
          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="px-2 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200">1 Start</span>
            <span className="px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-100">8 Data Bits (1 Byte)</span>
            {frameBits === 11 && (
              <span className="px-2 py-1 rounded bg-violet-500/20 border border-violet-400/40 text-violet-200">1 Parity</span>
            )}
            <span className="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">1 Stop</span>
            <span className="text-[11px] text-[var(--text-muted)] ml-1">= {frameBits} wire bits/byte</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">Baud Rate</div>
              <select value={baud} onChange={(e) => setBaud(Number(e.target.value))} className="w-full rounded bg-black/40 border border-white/10 px-2 py-1 text-cyan-200">
                {[9600, 19200, 38400, 57600, 115200].map((b) => (
                  <option key={b} value={b}>{b} bps</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">Framing</div>
              <select value={frameBits} onChange={(e) => setFrameBits(Number(e.target.value) as 10 | 11)} className="w-full rounded bg-black/40 border border-white/10 px-2 py-1 text-cyan-200">
                <option value={10}>8N1 (10 bits/byte)</option>
                <option value={11}>8E1 (11 bits/byte)</option>
              </select>
            </label>
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">Payload: {numBytes} bytes</div>
              <input type="range" min={100} max={2000} step={100} value={numBytes} onChange={(e) => setNumBytes(Number(e.target.value))} className="w-full accent-cyan-400" />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] border border-white/[0.07] p-3">
            <span>
              Rate = <strong className="text-emerald-200">{Math.round(byteRate).toLocaleString()} B/s</strong> · T_tx ={' '}
              <strong className="text-cyan-200">{txSeconds.toFixed(3)} s</strong>
            </span>
            {onSendToAnswer && (
              <button type="button" onClick={() => onSendToAnswer(txSeconds.toFixed(3))} className="px-2 py-1 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[11px]">
                Use {txSeconds.toFixed(3)} s
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="flex justify-end">
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                metrics.uTotal <= metrics.rmBound
                  ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/35'
                  : metrics.uTotal <= 1
                    ? 'bg-amber-500/15 text-amber-200 border border-amber-400/35'
                    : 'bg-rose-500/15 text-rose-200 border border-rose-400/35'
              }`}
            >
              {statusText}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">Task 1 C₁: {c1} ms</div>
              <input type="range" min={1} max={10} value={c1} onChange={(e) => setC1(Number(e.target.value))} className="w-full accent-cyan-400" />
            </label>
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">Task 1 T₁: {t1} ms</div>
              <input type="range" min={4} max={30} value={t1} onChange={(e) => setT1(Number(e.target.value))} className="w-full accent-cyan-400" />
            </label>
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">Task 2 C₂: {c2} ms</div>
              <input type="range" min={1} max={15} value={c2} onChange={(e) => setC2(Number(e.target.value))} className="w-full accent-emerald-400" />
            </label>
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">Task 2 T₂: {t2} ms</div>
              <input type="range" min={6} max={40} value={t2} onChange={(e) => setT2(Number(e.target.value))} className="w-full accent-emerald-400" />
            </label>
          </div>
          <RtosGanttTimeline c1={c1} t1={t1} c2={c2} t2={t2} hyperperiod={metrics.hyperperiod} />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] border border-white/[0.07] p-3 font-mono text-xs">
            <span>
              U = {c1}/{t1} + {c2}/{t2} ={' '}
              <strong className="text-cyan-200">{metrics.uTotal.toFixed(3)}</strong> ({(metrics.uTotal * 100).toFixed(1)}%)
              {' · '}Hyperperiod H = <strong className="text-emerald-200">{metrics.hyperperiod} ms</strong>
            </span>
            {onSendToAnswer && (
              <button
                type="button"
                onClick={() => onSendToAnswer(metrics.uTotal.toFixed(3))}
                className="px-2 py-1 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[11px]"
              >
                Use U ({metrics.uTotal.toFixed(2)})
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
