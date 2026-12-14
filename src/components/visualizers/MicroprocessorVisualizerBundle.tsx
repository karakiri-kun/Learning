import { memo, useMemo, useState } from 'react';
import type { MathProblem, MathVisualizerKind } from '../../types/course';
import {
  BilinearFsmVisualizer,
  IoDriverVisualizer,
  RtosGanttTimeline,
} from './MpDriverAndDspVisualizers';

interface MicroprocessorVisualizerBundleProps {
  kind: MathVisualizerKind;
  moduleId?: string;
  activeProblem?: MathProblem;
  draftAnswerText?: string;
  onSendToAnswer?: (value: string) => void;
}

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

function toHex8(v: number): string {
  return `0x${(v & 0xff).toString(16).toUpperCase().padStart(2, '0')}`;
}

function toBin8(v: number): string {
  return (v & 0xff).toString(2).padStart(8, '0');
}

function GpioRegisterVisualizer({ onSendToAnswer }: { onSendToAnswer?: (value: string) => void }) {
  // Default to UTS 2024 Q1: PC4, PC5, PC6 outputs (0b01110000 = 112); PC1-PC5 PORT=1 (0b00111110 = 62)
  const [ddr, setDdr] = useState(0b01110000);
  const [port, setPort] = useState(0b00111110);

  const toggleBit = (val: number, bit: number) => val ^ (1 << bit);

  return (
    <div data-testid="mp-gpio-register-visualizer" className="rounded-xl bg-[#0D1119] border border-white/[0.08] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300 font-semibold">
            8-Bit GPIO Port Register Lab (DDRx &amp; PORTx)
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Toggle pin direction (1 = Output, 0 = Input) and latch/pull-up bits to compute exact register values.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2 py-1 rounded bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 tabular-nums">
            DDR = {ddr} ({toHex8(ddr)})
          </span>
          <span className="px-2 py-1 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 tabular-nums">
            PORT = {port} ({toHex8(port)})
          </span>
        </div>
      </div>

      <div className="grid grid-cols-8 gap-1.5 text-center font-mono">
        {[7, 6, 5, 4, 3, 2, 1, 0].map((bit) => {
          const isOut = ((ddr >> bit) & 1) === 1;
          const isPortHigh = ((port >> bit) & 1) === 1;
          const role = isOut
            ? isPortHigh
              ? 'OUT HIGH'
              : 'OUT LOW'
            : isPortHigh
              ? 'IN + PU'
              : 'IN Hi-Z';
          return (
            <div key={bit} className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-1.5 space-y-1">
              <div className="text-[10px] text-[var(--text-muted)]">P{bit}</div>
              <div className="text-[9px] text-cyan-300/80">2<sup>{bit}</sup>={1 << bit}</div>
              <button
                type="button"
                onClick={() => setDdr((v) => toggleBit(v, bit))}
                className={`w-full py-1 rounded text-[10px] font-bold transition-colors ${
                  isOut
                    ? 'bg-cyan-500/25 border border-cyan-400/60 text-cyan-100'
                    : 'bg-white/[0.04] border border-white/[0.08] text-[var(--text-muted)]'
                }`}
                title="Toggle DDR bit (1 = Output, 0 = Input)"
              >
                D:{isOut ? 1 : 0}
              </button>
              <button
                type="button"
                onClick={() => setPort((v) => toggleBit(v, bit))}
                className={`w-full py-1 rounded text-[10px] font-bold transition-colors ${
                  isPortHigh
                    ? 'bg-emerald-500/25 border border-emerald-400/60 text-emerald-100'
                    : 'bg-white/[0.04] border border-white/[0.08] text-[var(--text-muted)]'
                }`}
                title="Toggle PORT bit (Output level or Input Pull-Up)"
              >
                P:{isPortHigh ? 1 : 0}
              </button>
              <div className="text-[9px] text-[var(--text-secondary)] truncate">{role}</div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[var(--text-secondary)]">
        <span>
          DDR: 0b{toBin8(ddr)} · PORT: 0b{toBin8(port)}
        </span>
        {onSendToAnswer && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSendToAnswer(String(ddr))}
              className="px-2 py-1 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 text-[11px]"
            >
              Use DDR ({ddr})
            </button>
            <button
              type="button"
              onClick={() => onSendToAnswer(String(port))}
              className="px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-[11px]"
            >
              Use PORT ({port})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function AdcTimerVisualizer({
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

function ArchBusClockVisualizer({ onSendToAnswer }: { onSendToAnswer?: (value: string) => void }) {
  const [busBits, setBusBits] = useState(14);
  const [clockMhz, setClockMhz] = useState(80);
  const totalBytes = 2 ** busBits;
  const kib = totalBytes / 1024;
  const periodNs = 1000 / clockMhz;

  return (
    <div data-testid="mp-arch-bus-visualizer" className="rounded-xl bg-[#0D1119] border border-white/[0.08] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
        <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300 font-semibold">
          MCU Address Bus (2<sup>k</sup>) &amp; Clock Period Lab
        </div>
        <span className="text-[11px] font-mono text-[var(--text-muted)]">
          Byte-Addressable Memory · T<sub>clk</sub> = 1 / f<sub>clk</sub>
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
        <label className="space-y-1">
          <div className="text-[var(--text-secondary)]">Address Bus Width k: {busBits} bits</div>
          <input type="range" min={10} max={20} value={busBits} onChange={(e) => setBusBits(Number(e.target.value))} className="w-full accent-cyan-400" />
          <div className="text-[11px] text-cyan-200">
            2<sup>{busBits}</sup> = {totalBytes.toLocaleString()} bytes = <strong>{kib} KiB</strong>
          </div>
        </label>
        <label className="space-y-1">
          <div className="text-[var(--text-secondary)]">Clock Frequency f<sub>clk</sub>: {clockMhz} MHz</div>
          <input type="range" min={16} max={240} step={8} value={clockMhz} onChange={(e) => setClockMhz(Number(e.target.value))} className="w-full accent-emerald-400" />
          <div className="text-[11px] text-emerald-200">
            T<sub>clk</sub> = 1 / {clockMhz} MHz = <strong>{periodNs.toFixed(2)} ns</strong>
          </div>
        </label>
      </div>
      {onSendToAnswer && (
        <div className="flex gap-2 font-mono text-[11px]">
          <button type="button" onClick={() => onSendToAnswer(String(kib))} className="px-2 py-1 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200">
            Use {kib} KiB
          </button>
          <button type="button" onClick={() => onSendToAnswer(periodNs.toFixed(2))} className="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">
            Use {periodNs.toFixed(2)} ns
          </button>
        </div>
      )}
    </div>
  );
}

function RtosAndSerialVisualizer({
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

const MicroprocessorVisualizerBundle = memo(function MicroprocessorVisualizerBundle({
  kind,
  moduleId,
  activeProblem,
  onSendToAnswer,
}: MicroprocessorVisualizerBundleProps) {
  const effectiveModuleId = moduleId ?? activeProblem?.moduleId;
  if (effectiveModuleId === 'mp-m3') {
    return <IoDriverVisualizer onSendToAnswer={onSendToAnswer} />;
  }
  if (effectiveModuleId === 'mp-m7') {
    return <BilinearFsmVisualizer onSendToAnswer={onSendToAnswer} />;
  }
  if (kind === 'mp-adc-timer') {
    const defaultMode = effectiveModuleId === 'mp-m5' ? 'timer' : 'adc';
    return <AdcTimerVisualizer key={defaultMode} defaultMode={defaultMode} onSendToAnswer={onSendToAnswer} />;
  }
  if (kind === 'mp-rtos-fsm') {
    const defaultMode = effectiveModuleId === 'mp-m6' ? 'serial' : 'rtos';
    return <RtosAndSerialVisualizer key={defaultMode} defaultMode={defaultMode} onSendToAnswer={onSendToAnswer} />;
  }
  if (effectiveModuleId === 'mp-m1') {
    return <ArchBusClockVisualizer onSendToAnswer={onSendToAnswer} />;
  }
  return <GpioRegisterVisualizer onSendToAnswer={onSendToAnswer} />;
});

export default MicroprocessorVisualizerBundle;
