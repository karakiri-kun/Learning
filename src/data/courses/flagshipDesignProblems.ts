import type { MathProblem } from '../../types/course.ts';

/**
 * Phase 1 Flagship Parametric Engineering Design Labs (`kind: 'design'`):
 * Non-unique constraint-satisfaction problems graded deterministically offline in 0ms.
 */
export const MP_M3_RELAY_DRIVER_DESIGN: MathProblem = {
  id: 'mp-m3-p4',
  moduleId: 'mp-m3',
  stepNumber: 4,
  title: 'Design Lab: 12 V Relay BJT Low-Side Driver',
  category: 'case-study',
  caseStudyTitle: 'EL3012 Hardware Interface Design',
  prompt:
    'An ESP32 GPIO pin (V_GPIO = 3.3 V, max safe current 40 mA; design target ≤ 20 mA) must switch a 12 V / 168 Ω relay coil (I_coil = 71.4 mA). Design a safe driver stage using an NPN BJT (V_BE = 0.7 V, h_FE = 100) with at least 2× base overdrive into saturation.',
  givenBullets: [
    'Relay coil: V_coil = 12 V, R_coil = 168 Ω ⇒ I_coil = 71.43 mA',
    'ESP32 GPIO: V_GPIO = 3.3 V, keep I_B ≤ 20 mA for safety margin',
    'NPN saturation requirement: I_B ≥ 2 · (I_coil / h_FE) = 1.43 mA, where I_B = (3.3 − 0.7) / R_B',
  ],
  formulaHint: 'I_B = (V_GPIO − 0.7) / R_B must satisfy 1.43 mA ≤ I_B ≤ 20 mA, plus flyback diode across the coil.',
  inputLabel: 'Configure your relay driver stage',
  inputPlaceholder: 'Use the Engineering Design Workbench',
  answerSpec: {
    kind: 'design',
    params: [
      {
        id: 'topology',
        kind: 'select',
        label: 'Driver Topology',
        defaultValue: 'direct',
        options: [
          { id: 'direct', label: 'Direct GPIO to Relay Coil' },
          { id: 'npn-lowside', label: 'NPN BJT Low-Side Switch' },
          { id: 'divider', label: 'Resistive Voltage Divider' },
        ],
      },
      {
        id: 'flybackDiode',
        kind: 'boolean',
        label: 'Reverse-Biased Flyback Diode Across Coil',
        trueLabel: 'Included (Cathode → +12 V)',
        falseLabel: 'Omitted',
        defaultValue: false,
      },
      {
        id: 'rBaseOhm',
        kind: 'number',
        label: 'Base Resistor R_B',
        unit: 'Ω',
        min: 100,
        max: 4700,
        step: 50,
        defaultValue: 3300,
        helper: 'Controls base current I_B = (3.3 − 0.7) / R_B into the NPN transistor.',
      },
    ],
    evaluate: (values) => {
      const topology = String(values.topology ?? 'direct');
      const flyback = Boolean(values.flybackDiode);
      const rBase = Number(values.rBaseOhm ?? 3300);
      const iCoilMa = (12 / 168) * 1000;
      const iBaseMa = ((3.3 - 0.7) / Math.max(1, rBase)) * 1000;
      const minSatMa = 2 * (iCoilMa / 100);

      return {
        metrics: [
          { label: 'Relay Coil Current I_coil', value: `${iCoilMa.toFixed(1)} mA`, tone: 'warn' },
          { label: 'Base Current I_B', value: `${iBaseMa.toFixed(2)} mA`, tone: 'accent' },
          { label: 'Required 2× Sat I_B', value: `≥ ${minSatMa.toFixed(2)} mA`, tone: 'neutral' },
        ],
        checks: [
          {
            id: 'topology',
            label: 'External NPN transistor isolates 12 V / 71.4 mA coil from 3.3 V GPIO',
            passed: topology === 'npn-lowside',
            detail: topology === 'npn-lowside' ? 'NPN Low-Side' : topology,
            hint: 'ESP32 pins cannot supply 12 V or 71.4 mA directly — use an NPN BJT low-side switch.',
          },
          {
            id: 'flyback',
            label: 'Flyback diode protects BJT from inductive L·di/dt kickback',
            passed: flyback,
            detail: flyback ? 'Protected' : 'Missing',
            hint: 'Switching off an inductive coil generates a huge voltage spike without a reverse-biased flyback diode.',
          },
          {
            id: 'saturation',
            label: 'Base current drives BJT firmly into 2× saturation (I_B ≥ 1.43 mA)',
            passed: iBaseMa >= minSatMa,
            detail: `I_B = ${iBaseMa.toFixed(2)} mA`,
            hint: 'Lower R_B below 1,800 Ω so I_B = 2.6 V / R_B is at least 1.43 mA.',
          },
          {
            id: 'gpio-safe',
            label: 'GPIO pin current stays safely within limit (I_B ≤ 20 mA)',
            passed: iBaseMa <= 20,
            detail: `I_B = ${iBaseMa.toFixed(2)} mA`,
            hint: 'Raise R_B above 130 Ω so the ESP32 pin is not overloaded.',
          },
        ],
        summary: `${topology}, flyback=${flyback ? 'yes' : 'no'}, R_B=${rBase} Ω (I_B=${iBaseMa.toFixed(2)} mA)`,
      };
    },
    canonicalSolution: { topology: 'npn-lowside', flybackDiode: true, rBaseOhm: 1000 },
    canonicalFlawedAttempt: { topology: 'direct', flybackDiode: false, rBaseOhm: 3300 },
    canonicalDisplay: 'NPN low-side + flyback diode + any R_B ∈ [150 Ω, 1,800 Ω] (e.g., 1 kΩ → I_B = 2.6 mA)',
  },
  derivationSteps: [
    'I_coil = 12 V / 168 Ω = 71.43 mA > 40 mA and 12 V > 3.3 V, so an NPN BJT low-side switch is mandatory.',
    'Minimum 2× saturation base current: I_B,min = 2 × (71.43 mA / 100) = 1.43 mA ⇒ R_B ≤ (3.3 − 0.7) / 0.00143 = 1,818 Ω.',
    'Safety upper bound I_B ≤ 20 mA ⇒ R_B ≥ 2.6 / 0.020 = 130 Ω. Standard 1 kΩ gives I_B = 2.6 mA, plus a flyback diode across the coil.',
  ],
  takeaway: 'Real hardware design has a valid design window (here any R_B from 150 Ω to 1.8 kΩ) rather than a single magic number.',
};

export const MP_M5_TIMER_PRESCALER_DESIGN: MathProblem = {
  id: 'mp-m5-p4',
  moduleId: 'mp-m5',
  stepNumber: 4,
  title: 'Design Lab: ESP32 25 ms Hardware Timer (P, N_alarm)',
  category: 'case-study',
  caseStudyTitle: 'Non-Unique Timer Configuration',
  prompt:
    'Design an ESP32 hardware timer (f_APB = 80 MHz) that fires an interrupt every T_target = 25.0 ms (within ±0.1%). Choose ANY valid 16-bit prescaler P (2 ≤ P ≤ 65536), compare-match N_alarm, and safe ISR pattern.',
  givenBullets: [
    'APB clock: f_APB = 80,000,000 Hz',
    'Interrupt period: T = (P × N_alarm) / 80,000,000 s (target: 25.0 ms ⇒ P × N_alarm = 2,000,000)',
    'ESP32 hardware prescaler range: integer 2 ≤ P ≤ 65536',
  ],
  formulaHint: 'P × N_alarm = f_APB × T_target = 80×10^6 × 0.025 = 2,000,000 ticks.',
  inputLabel: 'Tune prescaler P, alarm count N_alarm, and ISR strategy',
  inputPlaceholder: 'Use the Engineering Design Workbench',
  answerSpec: {
    kind: 'design',
    params: [
      {
        id: 'prescaler',
        kind: 'number',
        label: '16-Bit Prescaler P',
        min: 1,
        max: 65536,
        step: 1,
        defaultValue: 80,
        helper: 'Divides 80 MHz APB clock down to f_tick = 80 MHz / P.',
      },
      {
        id: 'nAlarm',
        kind: 'number',
        label: 'Compare-Match Count N_alarm',
        unit: 'ticks',
        min: 1,
        max: 100000,
        step: 100,
        defaultValue: 10000,
      },
      {
        id: 'isrStyle',
        kind: 'select',
        label: 'ISR Execution Pattern',
        defaultValue: 'delay-in-isr',
        options: [
          { id: 'volatile-flag', label: 'Set volatile flag / counter only' },
          { id: 'delay-in-isr', label: 'Call delay() inside ISR' },
          { id: 'serial-in-isr', label: 'Call Serial.print() inside ISR' },
        ],
      },
    ],
    evaluate: (values) => {
      const p = Number(values.prescaler ?? 80);
      const nAlarm = Number(values.nAlarm ?? 10000);
      const isrStyle = String(values.isrStyle ?? 'delay-in-isr');
      const fTickKhz = p > 0 ? 80000 / p : 0;
      const periodMs = (p * nAlarm) / 80000;
      const relErrPct = (Math.abs(periodMs - 25) / 25) * 100;

      return {
        metrics: [
          { label: 'Tick Rate f_tick', value: `${fTickKhz.toFixed(1)} kHz`, tone: 'neutral' },
          { label: 'Resulting Period T', value: `${periodMs.toFixed(3)} ms`, tone: 'accent' },
          { label: 'Timing Error', value: `${relErrPct.toFixed(2)}%`, tone: relErrPct > 0.1 ? 'warn' : 'neutral' },
        ],
        checks: [
          {
            id: 'prescaler-bounds',
            label: 'Valid ESP32 16-bit prescaler (integer 2 ≤ P ≤ 65536)',
            passed: Number.isInteger(p) && p >= 2 && p <= 65536,
            detail: `P = ${p}`,
            hint: 'ESP32 hardware timer prescalers must be integers between 2 and 65536.',
          },
          {
            id: 'alarm-positive',
            label: 'Positive integer compare-match (N_alarm ≥ 1)',
            passed: Number.isInteger(nAlarm) && nAlarm >= 1,
            detail: `N_alarm = ${nAlarm}`,
          },
          {
            id: 'period-exact',
            label: 'Interrupt period matches 25.0 ms within ±0.1%',
            passed: relErrPct <= 0.1,
            detail: `T = ${periodMs.toFixed(3)} ms`,
            hint: 'Make P × N_alarm = 2,000,000 (for example, P = 80 and N_alarm = 25,000, or P = 800 and N_alarm = 2,500).',
          },
          {
            id: 'isr-safe',
            label: 'ISR is short and non-blocking (volatile flag only)',
            passed: isrStyle === 'volatile-flag',
            detail: isrStyle === 'volatile-flag' ? 'Non-blocking' : 'Blocking ISR',
            hint: 'Never call delay() or Serial.print() inside an ISR — set a volatile flag for loop() to handle.',
          },
        ],
        summary: `P=${p}, N_alarm=${nAlarm} → T=${periodMs.toFixed(2)} ms`,
      };
    },
    canonicalSolution: { prescaler: 80, nAlarm: 25000, isrStyle: 'volatile-flag' },
    canonicalFlawedAttempt: { prescaler: 80, nAlarm: 10000, isrStyle: 'delay-in-isr' },
    canonicalDisplay: 'Any integer pair with P × N_alarm = 2,000,000 (e.g., P = 80, N_alarm = 25,000) + volatile flag ISR',
  },
  derivationSteps: [
    'Target product: P × N_alarm = f_APB × T = 80,000,000 × 0.025 = 2,000,000.',
    'Many pairs work: P = 80 gives 1 µs/tick and N_alarm = 25,000; P = 800 gives 10 µs/tick and N_alarm = 2,500.',
    'Keep the ISR minimal (set a volatile flag) so it never starves interrupts or triggers the Watchdog Timer.',
  ],
  takeaway: 'Hardware timers trade tick resolution (P) against counter span (N_alarm) — any valid factor pair hits the exact period.',
};

export const IEEE_M2_CUSTOM_FP8_DESIGN: MathProblem = {
  id: 'ieee-m2-p4',
  moduleId: 'ieee-m2',
  stepNumber: 4,
  title: 'Design Lab: Custom 8-Bit ML Float (FP8 Bit Budget)',
  category: 'case-study',
  caseStudyTitle: 'Range vs. Precision Bit-Budget Trade-Off',
  prompt:
    'Design an 8-bit floating-point format (1 sign bit + w exponent bits + t fraction bits = 8 bits total, bias B = 2^(w−1) − 1) for neural-network activations that must simultaneously reach x_max ≥ 200 AND keep relative spacing ε_mach = 2^(−t) ≤ 0.125.',
  givenBullets: [
    'Total width budget: 1 + w + t = 8 bits',
    'Normal max finite value: x_max = (2 − 2^(−t)) × 2^(e_max), where e_max = B = 2^(w−1) − 1 (reserving E = 2^w − 1 for Inf/NaN)',
    'Relative precision at 1.0: ε_mach = 2^(−t); smallest subnormal: 2^(1 − B − t)',
  ],
  formulaHint: 'Each bit shifted from t to w squares the dynamic range but doubles the rounding gap ε_mach.',
  inputLabel: 'Allocate your 8-bit exponent (w) and fraction (t) budget',
  inputPlaceholder: 'Use the Engineering Design Workbench',
  answerSpec: {
    kind: 'design',
    params: [
      {
        id: 'w',
        kind: 'number',
        label: 'Exponent Bits w',
        unit: 'bits',
        min: 2,
        max: 6,
        step: 1,
        defaultValue: 3,
      },
      {
        id: 't',
        kind: 'number',
        label: 'Fraction Bits t',
        unit: 'bits',
        min: 1,
        max: 5,
        step: 1,
        defaultValue: 4,
      },
    ],
    evaluate: (values) => {
      const w = Math.trunc(Number(values.w ?? 3));
      const t = Math.trunc(Number(values.t ?? 4));
      const totalBits = 1 + w + t;
      const bias = Math.pow(2, w - 1) - 1;
      const eMax = bias;
      const xMax = (2 - Math.pow(2, -t)) * Math.pow(2, eMax);
      const epsMach = Math.pow(2, -t);
      const minSub = Math.pow(2, 1 - bias - t);

      return {
        metrics: [
          { label: 'Total Width (1 + w + t)', value: `${totalBits} bits`, tone: totalBits === 8 ? 'neutral' : 'warn' },
          { label: 'Max Finite x_max', value: xMax >= 1000 ? xMax.toExponential(2) : xMax.toFixed(2), tone: 'accent' },
          { label: 'Precision ε_mach = 2^(−t)', value: epsMach.toFixed(4), tone: 'accent' },
        ],
        checks: [
          {
            id: 'budget',
            label: 'Uses exact 8-bit width (1 + w + t = 8)',
            passed: totalBits === 8,
            detail: `1 + ${w} + ${t} = ${totalBits}`,
            hint: 'Make sure w + t = 7 so 1 sign bit + w + t = 8 bits.',
          },
          {
            id: 'range',
            label: 'Dynamic range reaches x_max ≥ 200',
            passed: xMax >= 200,
            detail: `x_max = ${xMax.toFixed(1)}`,
            hint: 'Increase exponent bits w to expand maximum representable range.',
          },
          {
            id: 'precision',
            label: 'Relative precision satisfies ε_mach ≤ 0.125 (2^(−3))',
            passed: epsMach <= 0.125,
            detail: `ε_mach = ${epsMach.toFixed(4)}`,
            hint: 'Keep at least t = 3 fraction bits so 2^(−t) ≤ 0.125.',
          },
          {
            id: 'subnormal',
            label: 'Gradual underflow floor reaches ≤ 0.01',
            passed: minSub <= 0.01,
            detail: `x_min,sub = ${minSub.toExponential(2)}`,
          },
        ],
        summary: `E${w}M${t} (x_max=${xMax.toFixed(1)}, ε_mach=${epsMach.toFixed(3)})`,
      };
    },
    canonicalSolution: { w: 4, t: 3 },
    canonicalFlawedAttempt: { w: 3, t: 4 },
    canonicalDisplay: 'E4M3 (w = 4, t = 3 → bias 7, x_max = 240, ε_mach = 0.125) — the real ML FP8 format!',
  },
  derivationSteps: [
    'With 1 sign bit, w + t must equal 7.',
    'Precision ε_mach = 2^(−t) ≤ 0.125 = 2^(−3) requires t ≥ 3.',
    'Trying w = 4, t = 3 (E4M3): B = 7, x_max = (2 − 1/8) × 2^7 = 240 ≥ 200, ε_mach = 0.125, and min subnormal = 2^(−9) ≈ 0.00195.',
  ],
  takeaway: 'Real AI accelerators choose between E4M3 (higher precision for activations/weights) and E5M2 (wider range for gradients) using this exact trade-off.',
};

export const SNS_M6_ADC_FRONTEND_DESIGN: MathProblem = {
  id: 'sns-m6-p5',
  moduleId: 'sns-m6',
  stepNumber: 5,
  title: 'Design Lab: End-to-End Anti-Aliasing & PCM Frontend',
  category: 'case-study',
  caseStudyTitle: 'Nyquist + Quantization + Bitrate Budget',
  prompt:
    'Design an ADC frontend for a ±5 V (V_FSR = 10 V) analog signal with bandwidth f_max = 8 kHz. Meet ALL constraints: zero aliasing with ≥10% Nyquist margin (f_s ≥ 17.6 kHz), max quantization error |e| ≤ 0.02 V, and serial link bitrate B·f_s ≤ 250 kbps.',
  givenBullets: [
    'Analog signal: f_max = 8 kHz, full-scale range V_FSR = 10 V',
    'Anti-aliasing cutoff must pass signal and reject aliases: 8 kHz ≤ f_c ≤ f_s / 2',
    'Max rounding error: Δ/2 = V_FSR / 2^(B+1) ≤ 0.02 V; PCM bitrate = B × f_s ≤ 250 kbps',
  ],
  formulaHint: 'Place the analog LPF BEFORE sampling, satisfy f_max ≤ f_c ≤ f_s/2, Δ/2 ≤ 0.02 V, and B·f_s ≤ 250 kbps.',
  inputLabel: 'Design your ADC sampling pipeline',
  inputPlaceholder: 'Use the Engineering Design Workbench',
  answerSpec: {
    kind: 'design',
    params: [
      {
        id: 'pipelineOrder',
        kind: 'select',
        label: 'Signal Chain Order',
        defaultValue: 'sampler-first',
        options: [
          { id: 'lpf-first', label: 'Analog Anti-Aliasing LPF → Sampler → Quantizer' },
          { id: 'sampler-first', label: 'Sampler → Digital LPF → Quantizer' },
        ],
      },
      {
        id: 'fcKhz',
        kind: 'number',
        label: 'Analog LPF Cutoff f_c',
        unit: 'kHz',
        min: 4,
        max: 20,
        step: 0.5,
        defaultValue: 12,
      },
      {
        id: 'fsKhz',
        kind: 'number',
        label: 'Sampling Rate f_s',
        unit: 'kHz',
        min: 10,
        max: 36,
        step: 1,
        defaultValue: 16,
      },
      {
        id: 'bits',
        kind: 'number',
        label: 'ADC Bit Depth B',
        unit: 'bits',
        min: 4,
        max: 16,
        step: 1,
        defaultValue: 6,
      },
    ],
    evaluate: (values) => {
      const order = String(values.pipelineOrder ?? 'sampler-first');
      const fc = Number(values.fcKhz ?? 12);
      const fs = Number(values.fsKhz ?? 16);
      const bits = Math.trunc(Number(values.bits ?? 6));
      const maxErrV = 10 / Math.pow(2, bits + 1);
      const bitrateKbps = bits * fs;

      return {
        metrics: [
          { label: 'Nyquist Boundary f_s/2', value: `${(fs / 2).toFixed(1)} kHz`, tone: 'neutral' },
          { label: 'Max Quantization Error Δ/2', value: `${(maxErrV * 1000).toFixed(2)} mV`, tone: 'accent' },
          { label: 'PCM Bitrate B·f_s', value: `${bitrateKbps.toFixed(0)} kbps`, tone: bitrateKbps > 250 ? 'warn' : 'accent' },
        ],
        checks: [
          {
            id: 'order',
            label: 'Anti-aliasing LPF sits BEFORE the sampler',
            passed: order === 'lpf-first',
            detail: order === 'lpf-first' ? 'LPF → Sampler' : 'Sampler first (irreversible aliasing)',
            hint: 'Once high frequencies fold during sampling, no digital filter can separate them.',
          },
          {
            id: 'nyquist',
            label: 'Sampling rate meets Nyquist with ≥10% margin (f_s ≥ 17.6 kHz)',
            passed: fs >= 17.6,
            detail: `f_s = ${fs} kHz`,
            hint: 'Choose f_s ≥ 18 kHz so there is safe guard-band margin above 2·f_max = 16 kHz.',
          },
          {
            id: 'cutoff',
            label: 'LPF cutoff passes 8 kHz and blocks above f_s/2 (8 ≤ f_c ≤ f_s/2)',
            passed: fc >= 8 && fc <= fs / 2,
            detail: `f_c = ${fc} kHz, f_s/2 = ${(fs / 2).toFixed(1)} kHz`,
            hint: 'Keep f_c between 8 kHz and f_s / 2.',
          },
          {
            id: 'quantization',
            label: 'Max quantization error Δ/2 ≤ 20 mV (0.02 V)',
            passed: maxErrV <= 0.02,
            detail: `Δ/2 = ${(maxErrV * 1000).toFixed(2)} mV`,
            hint: 'Increase bit depth B to at least 8 bits (10 / 2^9 = 19.5 mV ≤ 20 mV).',
          },
          {
            id: 'bitrate',
            label: 'Serial PCM bitrate fits 250 kbps link (B·f_s ≤ 250 kbps)',
            passed: bitrateKbps <= 250,
            detail: `${bitrateKbps.toFixed(0)} kbps`,
            hint: 'Balance f_s and B so their product does not exceed 250 kbps.',
          },
        ],
        summary: `f_c=${fc} kHz, f_s=${fs} kHz, B=${bits} bits (${bitrateKbps} kbps)`,
      };
    },
    canonicalSolution: { pipelineOrder: 'lpf-first', fcKhz: 9, fsKhz: 20, bits: 10 },
    canonicalFlawedAttempt: { pipelineOrder: 'sampler-first', fcKhz: 12, fsKhz: 16, bits: 6 },
    canonicalDisplay: 'LPF → Sampler, e.g. f_c = 9 kHz, f_s = 20 kHz, B = 10 bits (Δ/2 = 4.9 mV, 200 kbps)',
  },
  derivationSteps: [
    'Anti-aliasing MUST happen in analog BEFORE sampling; once frequencies fold, they are indistinguishable.',
    'Nyquist with 10% margin requires f_s ≥ 2.2 × 8 = 17.6 kHz, and 8 ≤ f_c ≤ f_s/2.',
    'Δ/2 = 10 / 2^(B+1) ≤ 0.02 requires 2^(B+1) ≥ 500 ⇒ B ≥ 8 bits. Pairing B = 10 and f_s = 20 kHz yields 200 kbps ≤ 250 kbps.',
  ],
  takeaway: 'Every real ADC frontend balances aliasing guard band (f_s), noise floor (B), and link bandwidth (B·f_s) together.',
};

export const LA_M9_RIDGE_PARETO_DESIGN: MathProblem = {
  id: 'la-m9-p4',
  moduleId: 'la-m9',
  stepNumber: 4,
  title: 'Design Lab: Ridge Pareto & Stacked-Matrix Weighting',
  category: 'case-study',
  caseStudyTitle: 'Multi-Objective Least Squares Design',
  prompt:
    'For the scalar Ridge problem min (x − 4)² + λ·x² (optimum x̂(λ) = 4 / (1 + λ)), choose BOTH a regularization parameter λ > 0 AND the bottom stacked-matrix weight c in Ã = [1 ; c] so that data error J₁(x̂) ≤ 6.0 AND parameter energy J₂(x̂) ≤ 4.5.',
  givenBullets: [
    'Optimum: x̂(λ) = 4 / (1 + λ)',
    'Data residual: J₁(x̂) = (x̂ − 4)² (must be ≤ 6.0)',
    'Parameter energy: J₂(x̂) = x̂² (must be ≤ 4.5); stacked matrix satisfies ‖Ãx − b̃‖² = J₁ + c²·J₂',
  ],
  formulaHint: 'In stacked form Ã = [A₁ ; √λ A₂], the weight is c = √λ (not λ!). Tune λ into the Pareto sweet spot.',
  inputLabel: 'Tune λ and stacked-matrix block weight c',
  inputPlaceholder: 'Use the Engineering Design Workbench',
  answerSpec: {
    kind: 'design',
    params: [
      {
        id: 'lambda',
        kind: 'number',
        label: 'Regularization Weight λ',
        min: 0.1,
        max: 4.0,
        step: 0.1,
        defaultValue: 0.2,
      },
      {
        id: 'stackWeight',
        kind: 'number',
        label: 'Stacked-Matrix Weight c (in Ã = [1 ; c])',
        min: 0.1,
        max: 4.0,
        step: 0.05,
        defaultValue: 0.2,
        helper: 'Recall that least squares squares every row of Ã.',
      },
    ],
    evaluate: (values) => {
      const lam = Math.max(0.01, Number(values.lambda ?? 0.2));
      const c = Number(values.stackWeight ?? 0.2);
      const xHat = 4 / (1 + lam);
      const j1 = (xHat - 4) ** 2;
      const j2 = xHat ** 2;
      const sqrtLam = Math.sqrt(lam);

      return {
        metrics: [
          { label: 'Optimum x̂(λ)', value: xHat.toFixed(3), tone: 'neutral' },
          { label: 'Data Error J₁(x̂)', value: j1.toFixed(2), tone: j1 > 6 ? 'warn' : 'accent' },
          { label: 'Energy J₂(x̂)', value: j2.toFixed(2), tone: j2 > 4.5 ? 'warn' : 'accent' },
        ],
        checks: [
          {
            id: 'stack-sqrt',
            label: 'Stacked block weight equals √λ (c² ≈ λ)',
            passed: Math.abs(c - sqrtLam) <= 0.08,
            detail: `c = ${c.toFixed(2)}, √λ = ${sqrtLam.toFixed(2)}`,
            hint: 'Because ‖Ãx‖² squares the bottom block, use c = √λ instead of λ!',
          },
          {
            id: 'j1-bound',
            label: 'Primary data residual meets J₁(x̂) ≤ 6.0',
            passed: j1 <= 6.0,
            detail: `J₁ = ${j1.toFixed(2)}`,
            hint: 'Reduce λ slightly so x̂ stays closer to 4.',
          },
          {
            id: 'j2-bound',
            label: 'Parameter energy meets J₂(x̂) ≤ 4.5',
            passed: j2 <= 4.5,
            detail: `J₂ = ${j2.toFixed(2)}`,
            hint: 'Increase λ slightly to shrink x̂ toward 0.',
          },
        ],
        summary: `λ=${lam.toFixed(1)}, c=${c.toFixed(2)} → J₁=${j1.toFixed(2)}, J₂=${j2.toFixed(2)}`,
      };
    },
    canonicalSolution: { lambda: 1.0, stackWeight: 1.0 },
    canonicalFlawedAttempt: { lambda: 0.2, stackWeight: 0.2 },
    canonicalDisplay: 'Any λ ∈ [0.9, 1.5] with c = √λ (e.g., λ = 1.0, c = 1.0 → J₁ = 4.0, J₂ = 4.0)',
  },
  derivationSteps: [
    'J₂(x̂) = (4/(1+λ))² ≤ 4.5 ⇒ 1 + λ ≥ 4/√4.5 = 1.886 ⇒ λ ≥ 0.89.',
    'J₁(x̂) = (4λ/(1+λ))² ≤ 6.0 ⇒ 4λ/(1+λ) ≤ 2.449 ⇒ λ ≤ 1.58.',
    'Any λ ∈ [0.9, 1.5] satisfies both Pareto bounds, and the stacked matrix uses c = √λ (e.g. λ = 1.0, c = 1.0).',
  ],
  takeaway: 'Regularization design picks λ inside the feasible Pareto window — and stacked-matrix formulations always scale by √λ.',
};
