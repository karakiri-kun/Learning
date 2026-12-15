import { useState } from 'react';

type SocBlockId = 'core' | 'wireless' | 'rtc-ulp' | 'peripherals';

const SOC_BLOCK_NOTES: Readonly<Record<SocBlockId, { title: string; summary: string }>> = {
  core: {
    title: 'Dual Xtensa LX6 Cores + ROM/SRAM + Crypto',
    summary: 'Core 0 runs Wi-Fi/BT protocol stacks; Core 1 runs real-time DSP/FSM/control loops cleanly with AES/SHA/RSA hardware.',
  },
  wireless: {
    title: '2.4 GHz Wi-Fi (STA / AP) & Bluetooth (Classic / BLE)',
    summary: 'AP hosts a local setup portal; STA joins routers for HTTP Client GET/POST; BLE serves ultra-low-power phone telemetry.',
  },
  'rtc-ulp': {
    title: 'RTC Domain: PMU + ULP Coprocessor + Recovery SRAM',
    summary: 'While both main LX6 cores deep-sleep, the ULP monitors GPIO/ADC thresholds at ~0.15 mA until a threshold triggers wakeup.',
  },
  peripherals: {
    title: 'Peripherals: SPI, I²C, UART, ADC/DAC, Timers, PWM (Source 40 mA / Sink 28 mA)',
    summary: 'GPIO 34–39 are input-only with no internal pull-up/down resistors; always defer ISR events to FreeRTOS queues before Wi-Fi TX.',
  },
};

export function MpSocWirelessLab({ onSendToAnswer }: { onSendToAnswer?: (value: string) => void }) {
  const [selectedBlock, setSelectedBlock] = useState<SocBlockId>('rtc-ulp');
  const [activeMa, setActiveMa] = useState(120);
  const [activeSec, setActiveSec] = useState(1);
  const [sleepSec, setSleepSec] = useState(59);
  const [batteryMah, setBatteryMah] = useState(2000);

  const totalSec = activeSec + sleepSec;
  const iAvgMa = (activeMa * activeSec + 0.15 * sleepSec) / totalSec;
  const batteryHours = batteryMah / iAvgMa;
  const block = SOC_BLOCK_NOTES[selectedBlock];

  return (
    <div data-testid="mp-soc-wireless-visualizer" className="rounded-xl bg-[#0D1119] border border-white/[0.08] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300 font-semibold">
            ESP32 SoC Block Diagram, Wireless Stack &amp; ULP Deep-Sleep Lab
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Inspect each ESP32 subsystem block or adjust ULP wake-up intervals to compute average current I_avg and battery runtime.
          </p>
        </div>
        <span className="px-2 py-1 rounded bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 font-mono text-xs tabular-nums">
          I_avg = {iAvgMa.toFixed(2)} mA · {Math.round(batteryHours)} h
        </span>
      </div>

      {/* Interactive SVG SoC Block Map (inspired by ESP32 Functional Block Diagram) */}
      <svg viewBox="0 0 540 165" className="w-full h-auto rounded-lg bg-black/30 border border-white/[0.06]" role="img" aria-label="ESP32 SoC Subsystem Map">
        <g onClick={() => setSelectedBlock('peripherals')} className="cursor-pointer">
          <rect x="12" y="14" width="132" height="136" rx="8" fill={selectedBlock === 'peripherals' ? '#0891B233' : '#1E293B88'} stroke={selectedBlock === 'peripherals' ? '#22D3EE' : '#475569'} strokeWidth="1.5" />
          <text x="78" y="34" textAnchor="middle" fill="#E2E8F0" fontSize="10.5" fontFamily="monospace" fontWeight="700">PERIPHERALS</text>
          <text x="78" y="54" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">SPI · I²C · UART</text>
          <text x="78" y="72" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">ADC (11dB) · DAC</text>
          <text x="78" y="90" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">Timers · PWM · PCNT</text>
          <text x="78" y="112" textAnchor="middle" fill="#67E8F9" fontSize="8" fontFamily="monospace">Src 40mA / Sink 28mA</text>
          <text x="78" y="130" textAnchor="middle" fill="#FBBF24" fontSize="8" fontFamily="monospace">GPIO34-39: Ext PU</text>
        </g>

        <g onClick={() => setSelectedBlock('wireless')} className="cursor-pointer">
          <rect x="158" y="14" width="370" height="44" rx="8" fill={selectedBlock === 'wireless' ? '#0891B233' : '#1E293B88'} stroke={selectedBlock === 'wireless' ? '#22D3EE' : '#475569'} strokeWidth="1.5" />
          <text x="343" y="32" textAnchor="middle" fill="#E2E8F0" fontSize="10.5" fontFamily="monospace" fontWeight="700">2.4 GHz WIRELESS &amp; RF (Core 0 Stack)</text>
          <text x="343" y="48" textAnchor="middle" fill="#67E8F9" fontSize="8.5" fontFamily="monospace">Bluetooth Classic / BLE · Wi-Fi STA / AP · HTTP Client/Server</text>
        </g>

        <g onClick={() => setSelectedBlock('core')} className="cursor-pointer">
          <rect x="158" y="66" width="218" height="42" rx="8" fill={selectedBlock === 'core' ? '#0891B233' : '#1E293B88'} stroke={selectedBlock === 'core' ? '#22D3EE' : '#475569'} strokeWidth="1.5" />
          <text x="267" y="84" textAnchor="middle" fill="#E2E8F0" fontSize="10" fontFamily="monospace" fontWeight="700">2× Xtensa LX6 + SRAM/NVS</text>
          <text x="267" y="99" textAnchor="middle" fill="#94A3B8" fontSize="8" fontFamily="monospace">Core 0 Net | Core 1 RT · AES/SHA/RSA</text>
        </g>

        <g onClick={() => setSelectedBlock('rtc-ulp')} className="cursor-pointer">
          <rect x="158" y="114" width="370" height="36" rx="8" fill={selectedBlock === 'rtc-ulp' ? '#0891B233' : '#1E293B88'} stroke={selectedBlock === 'rtc-ulp' ? '#22D3EE' : '#475569'} strokeWidth="1.5" />
          <text x="343" y="130" textAnchor="middle" fill="#34D399" fontSize="10" fontFamily="monospace" fontWeight="700">RTC &amp; ULP COPROCESSOR (Deep Sleep ~0.15 mA)</text>
          <text x="343" y="143" textAnchor="middle" fill="#94A3B8" fontSize="8" fontFamily="monospace">PMU · ULP Sensor Polling · Wakeup via xQueueSendFromISR Flow</text>
        </g>

        <rect x="384" y="66" width="144" height="42" rx="8" fill="#1E293B66" stroke="#475569" strokeWidth="1.2" />
        <text x="456" y="84" textAnchor="middle" fill="#CBD5E1" fontSize="9.5" fontFamily="monospace" fontWeight="700">Flash NVS</text>
        <text x="456" y="99" textAnchor="middle" fill="#94A3B8" fontSize="8" fontFamily="monospace">Persistent Wi-Fi Config</text>
      </svg>

      <div className="rounded-lg bg-cyan-500/[0.06] border border-cyan-400/25 px-3 py-2 text-xs">
        <div className="font-mono font-semibold text-cyan-200">{block.title}</div>
        <div className="text-[var(--text-secondary)] mt-0.5">{block.summary}</div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
        <label className="space-y-1">
          <div className="text-[var(--text-secondary)]">Active TX: {activeMa} mA</div>
          <input type="range" min={60} max={200} step={10} value={activeMa} onChange={(e) => setActiveMa(Number(e.target.value))} className="w-full accent-cyan-400" />
        </label>
        <label className="space-y-1">
          <div className="text-[var(--text-secondary)]">t_active: {activeSec} s</div>
          <input type="range" min={1} max={10} value={activeSec} onChange={(e) => setActiveSec(Number(e.target.value))} className="w-full accent-cyan-400" />
        </label>
        <label className="space-y-1">
          <div className="text-[var(--text-secondary)]">t_sleep: {sleepSec} s</div>
          <input type="range" min={10} max={120} step={1} value={sleepSec} onChange={(e) => setSleepSec(Number(e.target.value))} className="w-full accent-emerald-400" />
        </label>
        <label className="space-y-1">
          <div className="text-[var(--text-secondary)]">Cell: {batteryMah} mAh</div>
          <input type="range" min={500} max={3500} step={250} value={batteryMah} onChange={(e) => setBatteryMah(Number(e.target.value))} className="w-full accent-emerald-400" />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] border border-white/[0.07] p-3 font-mono text-xs">
        <span>
          I_avg = ({activeMa}×{activeSec} + 0.15×{sleepSec}) / {totalSec} ={' '}
          <strong className="text-cyan-200">{iAvgMa.toFixed(2)} mA</strong> · Lifetime ≈{' '}
          <strong className="text-emerald-200">{Math.round(batteryHours)} h</strong>
        </span>
        {onSendToAnswer && (
          <button
            type="button"
            onClick={() => onSendToAnswer(iAvgMa.toFixed(2))}
            className="px-2 py-1 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[11px]"
          >
            Use I_avg ({iAvgMa.toFixed(2)})
          </button>
        )}
      </div>
    </div>
  );
}
