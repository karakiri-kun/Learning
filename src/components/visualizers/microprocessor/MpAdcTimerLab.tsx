import { useState } from 'react';

export function AdcTimerVisualizer({
  defaultMode = 'adc',
  onSendToAnswer,
}: {
  defaultMode?: 'adc' | 'timer';
  onSendToAnswer?: (value: string) => void;
}) {
  const [mode, setMode] = useState<'adc' | 'timer'>(defaultMode);
  const [bits, setBits] = useState(12);
  const [vRef, setVRef] = useState(3.3);
  const [vIn, setVIn] = useState(1.65);
  const [prescaler, setPrescaler] = useState(80);
  const [periodMs, setPeriodMs] = useState(25);

  const levels = 2 ** bits;
  const qMv = (vRef * 1000) / levels;
  const digitalCode = Math.min(levels - 1, Math.max(0, Math.round((vIn / vRef) * levels)));
  const flashComparators = levels - 1;

  const fTickHz = 80_000_000 / prescaler;
  const alarmTicks = Math.round((fTickHz * periodMs) / 1000);

  return (
    <div data-testid="mp-adc-timer-visualizer" className="rounded-xl bg-[#0D1119] border border-white/[0.08] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
        <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300 font-semibold">
          {mode === 'adc' ? 'ADC Quantizer & Flash Comparator Lab' : 'ESP32 80 MHz Timer Prescaler Lab'}
        </div>
        <div className="inline-flex rounded-lg bg-white/[0.04] p-0.5 border border-white/[0.08] text-[11px] font-mono">
          <button
            type="button"
            onClick={() => setMode('adc')}
            className={`px-2.5 py-1 rounded-md ${mode === 'adc' ? 'bg-cyan-500/25 text-cyan-100' : 'text-[var(--text-muted)]'}`}
          >
            ADC / DAC
          </button>
          <button
            type="button"
            onClick={() => setMode('timer')}
            className={`px-2.5 py-1 rounded-md ${mode === 'timer' ? 'bg-cyan-500/25 text-cyan-100' : 'text-[var(--text-muted)]'}`}
          >
            Timer 80 MHz
          </button>
        </div>
      </div>

      {mode === 'adc' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">Resolution M: {bits} bits</div>
              <input type="range" min={3} max={12} value={bits} onChange={(e) => setBits(Number(e.target.value))} className="w-full accent-cyan-400" />
            </label>
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">Full-Scale V_ref: {vRef.toFixed(1)} V</div>
              <input type="range" min={1.0} max={5.0} step={0.1} value={vRef} onChange={(e) => setVRef(Number(e.target.value))} className="w-full accent-cyan-400" />
            </label>
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">Input V_in: {vIn.toFixed(2)} V</div>
              <input type="range" min={0} max={vRef} step={0.05} value={Math.min(vIn, vRef)} onChange={(e) => setVIn(Number(e.target.value))} className="w-full accent-emerald-400" />
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
            <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-2.5">
              <div className="text-[10px] text-[var(--text-muted)]">Step Q (mV/LSB)</div>
              <div className="text-sm font-bold text-cyan-200 tabular-nums">{qMv.toFixed(3)} mV</div>
            </div>
            <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-2.5">
              <div className="text-[10px] text-[var(--text-muted)]">Digital Code D</div>
              <div className="text-sm font-bold text-emerald-200 tabular-nums">{digitalCode} / {levels - 1}</div>
            </div>
            <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-2.5">
              <div className="text-[10px] text-[var(--text-muted)]">Flash Comparators</div>
              <div className="text-sm font-bold text-amber-200 tabular-nums">{flashComparators}</div>
            </div>
            <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-2.5 flex items-center justify-center">
              {onSendToAnswer ? (
                <button
                  type="button"
                  onClick={() => onSendToAnswer(qMv.toFixed(3))}
                  className="px-2 py-1 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[11px]"
                >
                  Use Q ({qMv.toFixed(3)})
                </button>
              ) : (
                <span className="text-[10px] text-[var(--text-muted)]">Max err ±{(qMv / 2).toFixed(3)} mV</span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">Prescaler P: {prescaler} (f_tick = {(fTickHz / 1000).toFixed(0)} kHz)</div>
              <input type="range" min={10} max={800} step={10} value={prescaler} onChange={(e) => setPrescaler(Number(e.target.value))} className="w-full accent-cyan-400" />
            </label>
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">Target Period T: {periodMs} ms</div>
              <input type="range" min={1} max={100} value={periodMs} onChange={(e) => setPeriodMs(Number(e.target.value))} className="w-full accent-emerald-400" />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] border border-white/[0.07] p-3 font-mono text-xs">
            <span>
              N_alarm = ({(fTickHz / 1_000_000).toFixed(2)} MHz) × ({periodMs} ms) ={' '}
              <strong className="text-cyan-200">{alarmTicks.toLocaleString()} ticks</strong>
            </span>
            {onSendToAnswer && (
              <button
                type="button"
                onClick={() => onSendToAnswer(String(alarmTicks))}
                className="px-2 py-1 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[11px]"
              >
                Use {alarmTicks}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
