import type { MathVisualizerKind } from '../../../types/course';

export type MicroprocessorSpecimenKey =
  | 'mp-arch-memory'
  | 'mp-gpio-regs'
  | 'mp-io-relay-motor'
  | 'mp-adc-dac'
  | 'mp-timers-pwm'
  | 'mp-serial-uart'
  | 'mp-bilinear-fsm'
  | 'mp-freertos-sync'
  | 'mp-iot-wireless';

const MP_SPECIMEN_BY_MODULE: Readonly<Record<string, MicroprocessorSpecimenKey>> = {
  'mp-m1': 'mp-arch-memory',
  'mp-m2': 'mp-gpio-regs',
  'mp-m3': 'mp-io-relay-motor',
  'mp-m4': 'mp-adc-dac',
  'mp-m5': 'mp-timers-pwm',
  'mp-m6': 'mp-serial-uart',
  'mp-m7': 'mp-bilinear-fsm',
  'mp-m8': 'mp-freertos-sync',
  'mp-m9': 'mp-iot-wireless',
};

export function resolveMicroprocessorSpecimenKey(
  kind: MathVisualizerKind,
  moduleId?: string
): MicroprocessorSpecimenKey | null {
  if (moduleId && MP_SPECIMEN_BY_MODULE[moduleId]) {
    return MP_SPECIMEN_BY_MODULE[moduleId];
  }
  if (kind === 'mp-soc-wireless') return 'mp-iot-wireless';
  if (kind === 'mp-gpio-register') return 'mp-gpio-regs';
  if (kind === 'mp-adc-timer') return 'mp-adc-dac';
  if (kind === 'mp-rtos-fsm') return 'mp-freertos-sync';
  return null;
}

function MpArchMemorySvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" className="w-full h-full select-none" aria-hidden="true">
      <rect x="26" y="22" width="76" height="58" rx="6" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.4" />
      <text x="64" y="47" textAnchor="middle" fill="currentColor" fontSize="10" fontFamily="monospace" fontWeight="700">CPU</text>
      <text x="64" y="61" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="8" fontFamily="monospace">ALU · CU</text>
      <line x1="102" y1="40" x2="178" y2="40" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.5" />
      <line x1="102" y1="62" x2="178" y2="62" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.3" strokeDasharray="3 2" />
      <text x="140" y="34" textAnchor="middle" fill="currentColor" fillOpacity="0.85" fontSize="8.5" fontFamily="monospace">Addr Bus 2^k</text>
      <text x="140" y="74" textAnchor="middle" fill="currentColor" fillOpacity="0.6" fontSize="8" fontFamily="monospace">Data Bus</text>
      <rect x="178" y="18" width="116" height="28" rx="5" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.2" />
      <text x="236" y="36" textAnchor="middle" fill="currentColor" fontSize="9" fontFamily="monospace">SRAM (Volatile)</text>
      <rect x="178" y="54" width="116" height="28" rx="5" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
      <text x="236" y="72" textAnchor="middle" fill="currentColor" fillOpacity="0.85" fontSize="9" fontFamily="monospace">Flash / NVS (NV)</text>
      <text x="160" y="104" textAnchor="middle" fill="currentColor" fillOpacity="0.7" fontSize="8.5" fontFamily="monospace">
        N_addr = 2^k bytes · T_clk = 1 / f_APB
      </text>
    </svg>
  );
}

function MpGpioRegsSvg() {
  const bits = [0, 1, 1, 1, 0, 0, 0, 0];
  return (
    <svg viewBox="0 0 320 120" fill="none" className="w-full h-full select-none" aria-hidden="true">
      <text x="26" y="24" fill="currentColor" fillOpacity="0.75" fontSize="8.5" fontFamily="monospace">DDRC = 0x70 (112)</text>
      <text x="294" y="24" textAnchor="end" fill="currentColor" fillOpacity="0.55" fontSize="8" fontFamily="monospace">PC7 .. PC0</text>
      {bits.map((b, i) => {
        const x = 26 + i * 34;
        return (
          <g key={i}>
            <rect
              x={x}
              y="34"
              width="28"
              height="34"
              rx="5"
              fill="currentColor"
              fillOpacity={b === 1 ? 0.22 : 0.05}
              stroke="currentColor"
              strokeOpacity={b === 1 ? 0.8 : 0.3}
              strokeWidth="1.2"
            />
            <text x={x + 14} y="55" textAnchor="middle" fill="currentColor" fontSize="12" fontFamily="monospace" fontWeight="700">
              {b}
            </text>
            <text x={x + 14} y="80" textAnchor="middle" fill="currentColor" fillOpacity="0.6" fontSize="7.5" fontFamily="monospace">
              b{7 - i}
            </text>
          </g>
        );
      })}
      <text x="160" y="103" textAnchor="middle" fill="currentColor" fillOpacity="0.75" fontSize="8.5" fontFamily="monospace">
        REG |= (1 &lt;&lt; k) · W1TS / W1TC Atomic Mask
      </text>
    </svg>
  );
}

function MpIoRelayMotorSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" className="w-full h-full select-none" aria-hidden="true">
      {/* MCU Pin -> Base Resistor -> NPN BJT -> Relay Coil + Flyback */}
      <rect x="20" y="44" width="48" height="28" rx="5" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.2" />
      <text x="44" y="61" textAnchor="middle" fill="currentColor" fontSize="8.5" fontFamily="monospace">GPIO</text>
      <line x1="68" y1="58" x2="94" y2="58" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.4" />
      <rect x="94" y="51" width="32" height="14" rx="3" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.2" />
      <text x="110" y="45" textAnchor="middle" fill="currentColor" fillOpacity="0.75" fontSize="8" fontFamily="monospace">R_B</text>
      <line x1="126" y1="58" x2="156" y2="58" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.4" />
      {/* BJT Circle */}
      <circle cx="172" cy="58" r="16" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.2" />
      <line x1="164" y1="48" x2="164" y2="68" stroke="currentColor" strokeWidth="2" />
      <line x1="164" y1="54" x2="180" y2="42" stroke="currentColor" strokeWidth="1.4" />
      <line x1="164" y1="62" x2="180" y2="74" stroke="currentColor" strokeWidth="1.4" />
      <text x="172" y="90" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="8" fontFamily="monospace">NPN BJT</text>
      {/* Relay Coil + Flyback Diode */}
      <rect x="214" y="24" width="78" height="36" rx="5" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.2" />
      <text x="253" y="41" textAnchor="middle" fill="currentColor" fontSize="9" fontFamily="monospace" fontWeight="700">RELAY 5V</text>
      <text x="253" y="53" textAnchor="middle" fill="currentColor" fillOpacity="0.7" fontSize="7.5" fontFamily="monospace">+ Flyback D</text>
      <line x1="180" y1="42" x2="214" y2="42" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.4" />
      <text x="160" y="108" textAnchor="middle" fill="currentColor" fillOpacity="0.75" fontSize="8.5" fontFamily="monospace">
        I_C = V/R_coil &gt; 40 mA · V_avg = D · V_s
      </text>
    </svg>
  );
}

function MpAdcDacSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" className="w-full h-full select-none" aria-hidden="true">
      {/* Axes */}
      <line x1="34" y1="88" x2="286" y2="88" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
      <line x1="34" y1="20" x2="34" y2="88" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
      {/* Smooth analog ramp */}
      <line x1="34" y1="88" x2="274" y2="24" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.4" strokeDasharray="4 3" />
      {/* Quantized ADC staircase */}
      <polyline
        points="34,88 74,88 74,75 114,75 114,62 154,62 154,49 194,49 194,36 234,36 234,24 274,24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <text x="274" y="42" textAnchor="end" fill="currentColor" fontSize="8.5" fontFamily="monospace" fontWeight="700">Q = E_FSR / 2^M</text>
      <text x="274" y="56" textAnchor="end" fill="currentColor" fillOpacity="0.65" fontSize="8" fontFamily="monospace">Flash: 2^M − 1 comp</text>
      <text x="160" y="106" textAnchor="middle" fill="currentColor" fillOpacity="0.75" fontSize="8.5" fontFamily="monospace">
        12-bit ESP32: 0.806 mV/LSB · DAC = V_ref · D/2^N
      </text>
    </svg>
  );
}

function MpTimersPwmSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" className="w-full h-full select-none" aria-hidden="true">
      {/* 20% Duty Cycle PWM wave */}
      <polyline
        points="24,72 44,72 44,30 76,30 76,72 164,72 164,30 196,30 196,72 284,72 284,30 298,30"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      {/* T_ON / T_OFF brackets */}
      <line x1="44" y1="22" x2="76" y2="22" stroke="currentColor" strokeOpacity="0.8" strokeWidth="1.2" />
      <text x="60" y="17" textAnchor="middle" fill="currentColor" fontSize="8" fontFamily="monospace">T_ON</text>
      <line x1="76" y1="82" x2="164" y2="82" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.2" />
      <text x="120" y="92" textAnchor="middle" fill="currentColor" fillOpacity="0.7" fontSize="8" fontFamily="monospace">T_OFF (80%)</text>
      <text x="242" y="24" textAnchor="middle" fill="currentColor" fillOpacity="0.85" fontSize="8.5" fontFamily="monospace">80 MHz / P = f_tick</text>
      <text x="160" y="109" textAnchor="middle" fill="currentColor" fillOpacity="0.75" fontSize="8.5" fontFamily="monospace">
        N_alarm = f_tick · T · volatile ISR
      </text>
    </svg>
  );
}

function MpSerialUartSvg() {
  const frames = ['S', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'P'];
  return (
    <svg viewBox="0 0 320 120" fill="none" className="w-full h-full select-none" aria-hidden="true">
      <text x="20" y="24" fill="currentColor" fillOpacity="0.8" fontSize="8.5" fontFamily="monospace" fontWeight="700">
        UART 8N1 Frame (10 bits/byte)
      </text>
      {frames.map((lbl, i) => {
        const x = 20 + i * 28;
        const isEdge = i === 0 || i === 9;
        return (
          <g key={lbl}>
            <rect
              x={x}
              y="34"
              width="25"
              height="32"
              rx="4"
              fill="currentColor"
              fillOpacity={isEdge ? 0.24 : 0.08}
              stroke="currentColor"
              strokeOpacity={isEdge ? 0.85 : 0.45}
              strokeWidth="1.2"
            />
            <text x={x + 12.5} y="54" textAnchor="middle" fill="currentColor" fontSize="8.5" fontFamily="monospace" fontWeight={isEdge ? '700' : '500'}>
              {lbl}
            </text>
          </g>
        );
      })}
      <text x="160" y="84" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="8" fontFamily="monospace">
        Start (0) + 8 Data Bits + Stop (1)
      </text>
      <text x="160" y="104" textAnchor="middle" fill="currentColor" fillOpacity="0.75" fontSize="8.5" fontFamily="monospace">
        T_tx = (N · 10) / Baud · SPI (3+N) · I²C (2w)
      </text>
    </svg>
  );
}

function MpBilinearFsmSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" className="w-full h-full select-none" aria-hidden="true">
      {/* Two FSM state bubbles + Bilinear label */}
      <circle cx="74" cy="48" r="22" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeOpacity="0.75" strokeWidth="1.4" />
      <text x="74" y="47" textAnchor="middle" fill="currentColor" fontSize="9" fontFamily="monospace" fontWeight="700">ON</text>
      <text x="74" y="58" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="7" fontFamily="monospace">cnt &lt; 2</text>

      <circle cx="176" cy="48" r="22" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.4" />
      <text x="176" y="47" textAnchor="middle" fill="currentColor" fontSize="9" fontFamily="monospace" fontWeight="700">OFF</text>
      <text x="176" y="58" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="7" fontFamily="monospace">cnt &lt; 18</text>

      <path d="M 96 38 Q 125 20 154 38" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.3" />
      <path d="M 154 58 Q 125 76 96 58" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.3" />

      <rect x="218" y="28" width="82" height="40" rx="6" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.2" />
      <text x="259" y="45" textAnchor="middle" fill="currentColor" fontSize="8.5" fontFamily="monospace" fontWeight="700">H(s) → y[n]</text>
      <text x="259" y="58" textAnchor="middle" fill="currentColor" fillOpacity="0.7" fontSize="7.5" fontFamily="monospace">Bilinear z⁻¹</text>

      <text x="160" y="104" textAnchor="middle" fill="currentColor" fillOpacity="0.75" fontSize="8.5" fontFamily="monospace">
        s = (2/T_s)(1−z⁻¹)/(1+z⁻¹) · Extended FSM
      </text>
    </svg>
  );
}

function MpFreertosSyncSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" className="w-full h-full select-none" aria-hidden="true">
      {/* Task 1 timeline */}
      <text x="20" y="34" fill="currentColor" fontSize="8.5" fontFamily="monospace" fontWeight="700">T1</text>
      <line x1="42" y1="30" x2="296" y2="30" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" />
      {[42, 122, 202].map((x) => (
        <rect key={x} x={x} y="20" width="26" height="18" rx="3" fill="currentColor" fillOpacity="0.32" stroke="currentColor" strokeWidth="1.2" />
      ))}
      {/* Task 2 timeline */}
      <text x="20" y="64" fill="currentColor" fillOpacity="0.8" fontSize="8.5" fontFamily="monospace" fontWeight="700">T2</text>
      <line x1="42" y1="60" x2="296" y2="60" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" />
      {[68, 148, 228].map((x) => (
        <rect key={x} x={x} y="50" width="44" height="18" rx="3" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.2" />
      ))}
      {/* Mutex badge */}
      <rect x="196" y="76" width="100" height="16" rx="4" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1" />
      <text x="246" y="87" textAnchor="middle" fill="currentColor" fontSize="7.5" fontFamily="monospace">Mutex · DelayUntil</text>
      <text x="160" y="108" textAnchor="middle" fill="currentColor" fillOpacity="0.75" fontSize="8.5" fontFamily="monospace">
        U = Σ(C_i / T_i) ≤ 0.828 · H = LCM(T_i)
      </text>
    </svg>
  );
}

function MpIotWirelessSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" className="w-full h-full select-none" aria-hidden="true">
      <rect x="26" y="22" width="112" height="68" rx="7" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.4" />
      <text x="82" y="42" textAnchor="middle" fill="currentColor" fontSize="9.5" fontFamily="monospace" fontWeight="700">ESP32 SoC</text>
      <text x="82" y="56" textAnchor="middle" fill="currentColor" fillOpacity="0.7" fontSize="8" fontFamily="monospace">Core 0: Wi-Fi/BLE</text>
      <text x="82" y="69" textAnchor="middle" fill="currentColor" fillOpacity="0.7" fontSize="8" fontFamily="monospace">Core 1: RT · ULP</text>
      <line x1="138" y1="48" x2="188" y2="48" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.4" strokeDasharray="4 2" />
      <path d="M 198 62 A 22 22 0 0 1 198 34" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.5" fill="none" />
      <path d="M 210 70 A 32 32 0 0 1 210 26" stroke="currentColor" strokeOpacity="0.8" strokeWidth="1.6" fill="none" />
      <rect x="228" y="28" width="68" height="40" rx="6" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.3" />
      <text x="262" y="47" textAnchor="middle" fill="currentColor" fontSize="9" fontFamily="monospace" fontWeight="700">STA / AP</text>
      <text x="262" y="60" textAnchor="middle" fill="currentColor" fillOpacity="0.7" fontSize="8" fontFamily="monospace">HTTP · NVS</text>
      <text x="160" y="108" textAnchor="middle" fill="currentColor" fillOpacity="0.75" fontSize="8.5" fontFamily="monospace">
        I_avg = (I_act·t_act + I_ulp·t_slp)/T · xQueueFromISR
      </text>
    </svg>
  );
}

export function renderMicroprocessorSpecimenSvg(key: MicroprocessorSpecimenKey) {
  switch (key) {
    case 'mp-arch-memory':
      return <MpArchMemorySvg />;
    case 'mp-gpio-regs':
      return <MpGpioRegsSvg />;
    case 'mp-io-relay-motor':
      return <MpIoRelayMotorSvg />;
    case 'mp-adc-dac':
      return <MpAdcDacSvg />;
    case 'mp-timers-pwm':
      return <MpTimersPwmSvg />;
    case 'mp-serial-uart':
      return <MpSerialUartSvg />;
    case 'mp-bilinear-fsm':
      return <MpBilinearFsmSvg />;
    case 'mp-freertos-sync':
      return <MpFreertosSyncSvg />;
    case 'mp-iot-wireless':
      return <MpIotWirelessSvg />;
  }
}
