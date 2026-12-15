/**
 * Procedural Quick-ID / Recognition Blitz templates for EL3012 Microprocessor Systems.
 */

import type { BlitzTemplateSpec } from './proceduralBlitzTemplatesProb.ts';

export const MICROPROCESSOR_BLITZ_TEMPLATES: readonly BlitzTemplateSpec[] = [
  {
    courseId: 'microprocessor',
    idPrefix: 'mp-b-addr',
    conceptId: 'mp-m1-addr-space',
    stageId: 'mp-cram-s1',
    correctModel: 'Address Space Sizing',
    distractors: ['GPIO Register Bitmask', 'Hardware Timer Prescaler', 'UART 8N1 Framing', 'R-2R Ladder DAC'],
    formulaId: 'mp-m1-f1',
    formulaFallback: 'N_addr = 2^k bytes',
    build: (rng) => {
      const k = rng.pick([12, 14, 16, 20]);
      return {
        prompt: `A byte-addressable microcontroller has a ${k}-bit address bus and you need its maximum directly addressable memory capacity in KiB.`,
        cueWords: ['address bus', 'byte-addressable', 'KiB'],
        why: 'A k-bit address bus addresses 2^k unique bytes; divide by 1024 (2^10) for KiB.',
      };
    },
  },
  {
    courseId: 'microprocessor',
    idPrefix: 'mp-b-ddr',
    conceptId: 'mp-m2-bitmask',
    stageId: 'mp-cram-s1',
    correctModel: 'GPIO Register Bitmask',
    distractors: ['NPN BJT Relay Driver', 'Flash ADC Comparators', 'UART 8N1 Framing', 'FreeRTOS Mutex Lock'],
    formulaId: 'mp-m2-f1',
    formulaFallback: 'DDRx[i]=1: Out, DDRx[i]=0 & PORTx[i]=1: In+PullUp',
    build: (rng) => {
      const pinA = rng.pick([2, 3, 4]);
      const pinB = rng.pick([5, 6, 7]);
      return {
        prompt: `You must set pins P${pinA} and P${pinB} as digital outputs in a hardware register without overwriting neighboring pins.`,
        cueWords: ['digital outputs', 'hardware register', 'without overwriting'],
        why: 'Use bitwise OR with (1 << k) or atomic ESP32 W1TS/W1TC registers so neighboring bits stay intact.',
      };
    },
  },
  {
    courseId: 'microprocessor',
    idPrefix: 'mp-b-bjt',
    conceptId: 'mp-m3-led-relay',
    stageId: 'mp-cram-s2',
    correctModel: 'BJT Relay & Flyback',
    distractors: ['Direct GPIO Pull-Up', 'R-2R Ladder DAC', 'I²C Open-Drain Bus', 'FreeRTOS Delay Loop'],
    formulaId: 'mp-m3-f2',
    formulaFallback: 'I_C = V_coil / R_coil > 40 mA → BJT + Flyback Diode',
    build: (rng) => {
      const rCoil = rng.pick([50, 60, 70, 80]);
      return {
        prompt: `A 5 V inductive relay coil (${rCoil} Ω) exceeds the ESP32 40 mA GPIO pin limit and generates a turn-off voltage spike.`,
        cueWords: ['inductive relay coil', '40 mA GPIO pin limit', 'voltage spike'],
        why: 'An NPN BJT supplies the coil current while a reverse-biased flyback diode clamps inductive kickback.',
      };
    },
  },
  {
    courseId: 'microprocessor',
    idPrefix: 'mp-b-adc',
    conceptId: 'mp-m4-adc-dac',
    stageId: 'mp-cram-s2',
    correctModel: 'ADC Quantization Step',
    distractors: ['Flash ADC Comparators', 'H-Bridge PWM Duty', 'UART 8N1 Framing', 'Hyperperiod Schedule'],
    formulaId: 'mp-m4-f1',
    formulaFallback: 'Q = E_FSR / 2^M',
    build: (rng) => {
      const bits = rng.pick([8, 10, 12]);
      const vRef = rng.pick(['3.3 V', '5.0 V']);
      return {
        prompt: `You need the millivolt spacing per LSB of a ${bits}-bit ADC operating over a ${vRef} full-scale range.`,
        cueWords: ['millivolt spacing', 'LSB', 'full-scale range'],
        why: 'Divide the full-scale voltage range E_FSR by 2^M levels to obtain quantization step Q.',
      };
    },
  },
  {
    courseId: 'microprocessor',
    idPrefix: 'mp-b-timer',
    conceptId: 'mp-m5-timer-prescaler',
    stageId: 'mp-cram-s3',
    correctModel: 'Hardware Timer Prescaler',
    distractors: ['Blocking Delay Loop', 'Bilinear Filter Transform', 'UART 8N1 Framing', 'R-2R Ladder DAC'],
    formulaId: 'mp-m5-f1',
    formulaFallback: 'f_tick = f_APB / P,  N_alarm = f_tick · T',
    build: (rng) => {
      const period = rng.pick([10, 20, 25, 50]);
      return {
        prompt: `An ESP32 80 MHz peripheral clock must fire a non-blocking periodic interrupt every ${period} ms with 1 µs tick resolution.`,
        cueWords: ['80 MHz', 'non-blocking periodic interrupt', '1 µs tick'],
        why: 'Setting prescaler P = 80 divides 80 MHz to 1 MHz (1 µs/tick), so alarm ticks equal microseconds.',
      };
    },
  },
  {
    courseId: 'microprocessor',
    idPrefix: 'mp-b-uart',
    conceptId: 'mp-m6-uart-frame',
    stageId: 'mp-cram-s3',
    correctModel: 'UART 8N1 Framing',
    distractors: ['SPI Full-Duplex Bus', 'I²C Open-Drain Bus', 'Bilinear Transform', 'GPIO Register Bitmask'],
    formulaId: 'mp-m6-f2',
    formulaFallback: 'T_tx = (N_bytes · 10) / Baud',
    build: (rng) => {
      const baud = rng.pick([9600, 19200, 115200]);
      const chars = rng.pick([200, 500, 1000]);
      return {
        prompt: `Two microcontrollers stream ${chars} ASCII characters asynchronously at ${baud} bps with 1 start bit, 8 data bits, and 1 stop bit.`,
        cueWords: ['asynchronously', '1 start bit', '1 stop bit'],
        why: '8N1 framing wraps each byte into 10 wire bits, so T_tx = (N_bytes × 10) / Baud.',
      };
    },
  },
  {
    courseId: 'microprocessor',
    idPrefix: 'mp-b-bilinear',
    conceptId: 'mp-m7-bilinear-lpf',
    stageId: 'mp-cram-s4',
    correctModel: 'Bilinear Transform',
    distractors: ['UART 8N1 Framing', 'Flash ADC Comparators', 'FreeRTOS Mutex Lock', 'H-Bridge PWM Duty'],
    formulaId: 'mp-m7-f1',
    formulaFallback: 's = (2/T_s)(1 − z⁻¹)/(1 + z⁻¹)',
    build: (rng) => {
      const fs = rng.pick([100, 200, 500, 1000]);
      return {
        prompt: `You must convert a continuous-time Laplace low-pass filter H(s) into a stable microcontroller C difference equation sampled at ${fs} Hz.`,
        cueWords: ['Laplace', 'difference equation', 'sampled'],
        why: 'The Bilinear Transform substitutes s = (2/T_s)(1 − z⁻¹)/(1 + z⁻¹), preserving stability inside |z| < 1.',
      };
    },
  },
  {
    courseId: 'microprocessor',
    idPrefix: 'mp-b-rtos',
    conceptId: 'mp-m8-rtos-hyperperiod',
    stageId: 'mp-cram-s4',
    correctModel: 'FreeRTOS RMS & Mutex',
    distractors: ['Blocking Delay Loop', 'R-2R Ladder DAC', 'GPIO Pull-Up Register', 'UART 8N1 Framing'],
    formulaId: 'mp-m8-f1',
    formulaFallback: 'U = Σ(C_i / T_i) ≤ n(2^(1/n) − 1)  |  H = LCM(T_i)',
    build: (rng) => {
      const t1 = rng.pick([10, 12, 15]);
      const t2 = rng.pick([20, 25, 30]);
      return {
        prompt: `Two periodic FreeRTOS tasks (periods ${t1} ms and ${t2} ms) share one CPU core and print to the same UART without missing deadlines or garbling output.`,
        cueWords: ['periodic FreeRTOS tasks', 'share one CPU core', 'garbling output'],
        why: 'Check CPU utilization U = Σ C_i/T_i against the RM bound, use vTaskDelayUntil(), and lock the UART with a Mutex.',
      };
    },
  },
  {
    courseId: 'microprocessor',
    idPrefix: 'mp-b-soc-ulp',
    conceptId: 'mp-m9-ulp-sleep',
    stageId: 'mp-cram-s4',
    correctModel: 'ULP Deep Sleep',
    distractors: ['Full-Power Wi-Fi Loop', 'Bitmask W1TS Write', 'Bilinear Filter Transform', 'Flash ADC Comparators'],
    formulaId: 'mp-m9-f1',
    formulaFallback: 'I_avg = (I_active·t_active + I_sleep·t_sleep) / (t_active + t_sleep)',
    build: (rng) => {
      const sleepSec = rng.pick([45, 59, 118]);
      return {
        prompt: `An ESP32 wakes 1 s every minute for HTTP TX and sleeps ${sleepSec} s while its RTC domain checks a sensor in microamps.`,
        cueWords: ['sleeps', 'RTC domain', 'microamps'],
        why: 'The RTC ULP coprocessor polls sensors during deep sleep so weighted I_avg drops to ~2 mA.',
      };
    },
  },
  {
    courseId: 'microprocessor',
    idPrefix: 'mp-b-divider-10v',
    conceptId: 'mp-m3-divider-10v',
    stageId: 'mp-cram-s2',
    correctModel: '10 V Input Divider',
    distractors: ['Direct 10 V Internal Pull-Up', 'FreeRTOS Mutex Lock', 'RS-485 Twisted Pair', 'UART 8N1 Framing'],
    formulaId: 'mp-m3-f1',
    formulaFallback: 'V_in = V_src · R₂ / (R₁ + R₂) ≤ 3.3 V',
    build: (rng) => {
      const vSrc = rng.pick([9, 10, 12]);
      return {
        prompt: `A ${vSrc} V digital sensor output must be safely stepped down before connecting to an ESP32 3.3 V GPIO input.`,
        cueWords: ['stepped down', '3.3 V GPIO input'],
        why: 'ESP32 GPIOs are NOT 5–12 V tolerant; use a resistive voltage divider or level shifter.',
      };
    },
  },
  {
    courseId: 'microprocessor',
    idPrefix: 'mp-b-rs485-i2c',
    conceptId: 'mp-m6-rs485-i2c',
    stageId: 'mp-cram-s3',
    correctModel: 'MOSFET Shifter + RS-485',
    distractors: ['Resistive Divider on I²C SDA', 'Unshielded 3.3 V SPI 120m', 'Blocking delay() Loop', 'Flash ADC Comparators'],
    formulaId: 'mp-m6-f3',
    formulaFallback: 'I²C: Bidirectional MOSFET Shifter | Long Cable: Differential RS-485',
    build: (rng) => {
      const dist = rng.pick([100, 120, 200]);
      return {
        prompt: `You need bidirectional 3.3 V ↔ 5 V open-drain SDA/SCL plus a noise-immune link over ${dist} m of factory cable.`,
        cueWords: ['bidirectional', 'open-drain', 'factory cable'],
        why: 'MOSFET shifters preserve bidirectional I²C while differential RS-485 rejects long-cable noise.',
      };
    },
  },
  {
    courseId: 'microprocessor',
    idPrefix: 'mp-b-wifi-iot',
    conceptId: 'mp-m9-wifi-iot-arch',
    stageId: 'mp-cram-s5',
    correctModel: 'AP + NVS + Queue → STA',
    distractors: ['HTTP POST Inside GPIO ISR', 'Save Credentials in SRAM', 'Blocking while(1) delay()', 'AP-Only Router Bridge'],
    formulaId: 'mp-m9-f3',
    formulaFallback: 'ISR (xQueueSendFromISR) → Core 0 STA HTTP Task | NVS Flash',
    build: (rng) => {
      const ev = rng.pick(['button alarm', 'vibration trip', 'flood switch']);
      return {
        prompt: `An ESP32 saves phone-entered Wi-Fi passwords permanently and must report a hardware ${ev} ISR event via HTTP.`,
        cueWords: ['phone-entered Wi-Fi', 'hardware', 'HTTP'],
        why: 'Provision via AP into NVS Flash, decouple the ISR with xQueueSendFromISR, and upload in STA mode.',
      };
    },
  },
];
