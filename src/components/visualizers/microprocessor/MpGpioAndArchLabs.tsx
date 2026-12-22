import { useState } from 'react';

function toHex8(v: number): string {
  return `0x${(v & 0xff).toString(16).toUpperCase().padStart(2, '0')}`;
}

function toBin8(v: number): string {
  return (v & 0xff).toString(2).padStart(8, '0');
}

export function GpioRegisterVisualizer({ onSendToAnswer }: { onSendToAnswer?: (value: string) => void }) {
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
              <div className="text-[11px] text-[var(--text-muted)]">P{bit}</div>
              <div className="text-[11px] text-cyan-300/80">2<sup>{bit}</sup>={1 << bit}</div>
              <button
                type="button"
                onClick={() => setDdr((v) => toggleBit(v, bit))}
                className={`w-full py-1 rounded text-[11px] font-bold transition-colors ${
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
                className={`w-full py-1 rounded text-[11px] font-bold transition-colors ${
                  isPortHigh
                    ? 'bg-emerald-500/25 border border-emerald-400/60 text-emerald-100'
                    : 'bg-white/[0.04] border border-white/[0.08] text-[var(--text-muted)]'
                }`}
                title="Toggle PORT bit (Output level or Input Pull-Up)"
              >
                P:{isPortHigh ? 1 : 0}
              </button>
              <div className="text-[11px] text-[var(--text-secondary)] truncate">{role}</div>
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

export function ArchBusClockVisualizer({ onSendToAnswer }: { onSendToAnswer?: (value: string) => void }) {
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
