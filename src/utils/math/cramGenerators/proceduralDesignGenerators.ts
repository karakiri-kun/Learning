import type { MathProblem } from '../../../types/course.ts';

function pickBySeed<T>(items: readonly T[], seed: number): T {
  const idx = Math.abs(Math.trunc(seed)) % items.length;
  return items[idx];
}

/**
 * Deterministic seeded procedural Design Lab generator:
 * produces fresh exam specifications for ESP32 Timer, Relay BJT Driver,
 * Signals ADC Frontend, and Linear Algebra Ridge Pareto Design Labs.
 */
export function generateProceduralDesignVariation(
  baseProblem: MathProblem,
  seed: number
): MathProblem | null {
  if (baseProblem.id === 'mp-m5-p4') {
    const targetMs = pickBySeed([10, 20, 25, 40, 50, 100], seed);
    const targetTicks = Math.round(80_000 * targetMs);
    const canonicalP = 80;
    const canonicalN = Math.round(targetTicks / canonicalP);

    return {
      ...baseProblem,
      title: `Design Lab: ESP32 ${targetMs} ms Hardware Timer (P, N_alarm)`,
      prompt: `Design an ESP32 hardware timer (f_APB = 80 MHz) that fires an interrupt every T_target = ${targetMs}.0 ms (within ±0.1%). Choose ANY valid 16-bit prescaler P (2 ≤ P ≤ 65536), compare-match N_alarm, and safe ISR pattern.`,
      givenBullets: [
        'APB clock: f_APB = 80,000,000 Hz',
        `Interrupt period: T = (P × N_alarm) / 80,000,000 s (target: ${targetMs}.0 ms ⇒ P × N_alarm = ${targetTicks.toLocaleString()})`,
        'ESP32 hardware prescaler range: integer 2 ≤ P ≤ 65536',
      ],
      formulaHint: `P × N_alarm = 80×10^6 × ${(targetMs / 1000).toFixed(3)} = ${targetTicks.toLocaleString()} ticks.`,
      answerSpec: {
        kind: 'design',
        params: [
          { id: 'prescaler', kind: 'number', label: '16-Bit Prescaler P', min: 1, max: 65536, step: 1, defaultValue: 80 },
          { id: 'nAlarm', kind: 'number', label: 'Compare-Match Count N_alarm', unit: 'ticks', min: 1, max: 150000, step: 100, defaultValue: 5000 },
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
          const nAlarm = Number(values.nAlarm ?? 5000);
          const isrStyle = String(values.isrStyle ?? 'delay-in-isr');
          const periodMs = (p * nAlarm) / 80000;
          const relErrPct = (Math.abs(periodMs - targetMs) / targetMs) * 100;
          return {
            metrics: [
              { label: 'Tick Rate f_tick', value: `${(80000 / Math.max(1, p)).toFixed(1)} kHz`, tone: 'neutral' },
              { label: 'Resulting Period T', value: `${periodMs.toFixed(3)} ms`, tone: 'accent' },
              { label: 'Target Period', value: `${targetMs}.0 ms`, tone: relErrPct > 0.1 ? 'warn' : 'neutral' },
            ],
            checks: [
              { id: 'prescaler-bounds', label: 'Valid ESP32 16-bit prescaler (2 ≤ P ≤ 65536)', passed: Number.isInteger(p) && p >= 2 && p <= 65536, detail: `P=${p}` },
              { id: 'period-exact', label: `Period matches ${targetMs}.0 ms within ±0.1%`, passed: relErrPct <= 0.1, detail: `T=${periodMs.toFixed(3)} ms`, hint: `Choose P × N_alarm = ${targetTicks.toLocaleString()}.` },
              { id: 'isr-safe', label: 'Non-blocking ISR (volatile flag only)', passed: isrStyle === 'volatile-flag', detail: isrStyle },
            ],
            summary: `P=${p}, N_alarm=${nAlarm} → T=${periodMs.toFixed(2)} ms`,
          };
        },
        canonicalSolution: { prescaler: canonicalP, nAlarm: canonicalN, isrStyle: 'volatile-flag' },
        canonicalFlawedAttempt: { prescaler: 80, nAlarm: 5000, isrStyle: 'delay-in-isr' },
        canonicalDisplay: `Any integer pair with P × N_alarm = ${targetTicks.toLocaleString()} (e.g., P=80, N_alarm=${canonicalN})`,
      },
    };
  }

  if (baseProblem.id === 'mp-m3-p4') {
    const spec = pickBySeed(
      [
        { vCoil: 12, rCoil: 150, hfe: 100 },
        { vCoil: 12, rCoil: 200, hfe: 100 },
        { vCoil: 24, rCoil: 240, hfe: 100 },
      ],
      seed
    );
    const iCoilMa = (spec.vCoil / spec.rCoil) * 1000;
    const minSatMa = 2 * (iCoilMa / spec.hfe);
    const maxRb = Math.floor(2600 / minSatMa);

    return {
      ...baseProblem,
      title: `Design Lab: ${spec.vCoil} V / ${spec.rCoil} Ω Relay BJT Driver`,
      prompt: `An ESP32 (V_GPIO = 3.3 V, safe target I_B ≤ 20 mA) must switch a ${spec.vCoil} V / ${spec.rCoil} Ω relay coil (I_coil = ${iCoilMa.toFixed(1)} mA). Design a safe NPN BJT (V_BE = 0.7 V, h_FE = ${spec.hfe}) low-side driver with ≥2× saturation overdrive.`,
      givenBullets: [
        `Relay coil: V_coil = ${spec.vCoil} V, R_coil = ${spec.rCoil} Ω ⇒ I_coil = ${iCoilMa.toFixed(1)} mA`,
        `2× saturation: I_B ≥ ${minSatMa.toFixed(2)} mA ⇒ R_B ≤ ${maxRb} Ω (keep I_B ≤ 20 mA ⇒ R_B ≥ 130 Ω)`,
      ],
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
          { id: 'flybackDiode', kind: 'boolean', label: 'Reverse-Biased Flyback Diode Across Coil', defaultValue: false },
          { id: 'rBaseOhm', kind: 'number', label: 'Base Resistor R_B', unit: 'Ω', min: 100, max: 4700, step: 50, defaultValue: 3300 },
        ],
        evaluate: (values) => {
          const topology = String(values.topology ?? 'direct');
          const flyback = Boolean(values.flybackDiode);
          const rBase = Number(values.rBaseOhm ?? 3300);
          const iBaseMa = (2.6 / Math.max(1, rBase)) * 1000;
          return {
            metrics: [
              { label: 'Relay Current I_coil', value: `${iCoilMa.toFixed(1)} mA`, tone: 'warn' },
              { label: 'Base Current I_B', value: `${iBaseMa.toFixed(2)} mA`, tone: 'accent' },
              { label: '2× Sat Target', value: `≥ ${minSatMa.toFixed(2)} mA`, tone: 'neutral' },
            ],
            checks: [
              { id: 'topology', label: 'NPN low-side driver isolates high-power coil from GPIO', passed: topology === 'npn-lowside' },
              { id: 'flyback', label: 'Flyback diode absorbs inductive kickback', passed: flyback },
              { id: 'sat', label: `Base current saturates BJT (I_B ≥ ${minSatMa.toFixed(2)} mA)`, passed: iBaseMa >= minSatMa, detail: `${iBaseMa.toFixed(2)} mA` },
              { id: 'safe', label: 'GPIO pin current stays ≤ 20 mA', passed: iBaseMa <= 20, detail: `${iBaseMa.toFixed(2)} mA` },
            ],
            summary: `${topology}, flyback=${flyback}, R_B=${rBase} Ω`,
          };
        },
        canonicalSolution: { topology: 'npn-lowside', flybackDiode: true, rBaseOhm: 1000 },
        canonicalFlawedAttempt: { topology: 'direct', flybackDiode: false, rBaseOhm: 3300 },
        canonicalDisplay: `NPN low-side + flyback + R_B ∈ [150 Ω, ${maxRb} Ω]`,
      },
    };
  }

  if (baseProblem.id === 'sns-m6-p5') {
    const fMax = pickBySeed([4, 6, 8, 10], seed);
    const fsMin = Number((2.2 * fMax).toFixed(1));
    const maxBitrate = Math.round(fMax * 32);
    const canonicalFs = Math.ceil(fsMin + 2);
    const canonicalFc = fMax + 1;

    return {
      ...baseProblem,
      title: `Design Lab: ${fMax} kHz Anti-Aliasing & PCM Frontend`,
      prompt: `Design an ADC frontend for a ±5 V (V_FSR = 10 V) signal with bandwidth f_max = ${fMax} kHz. Meet: ≥10% Nyquist margin (f_s ≥ ${fsMin} kHz), |e| ≤ 0.02 V, and bitrate B·f_s ≤ ${maxBitrate} kbps.`,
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
          { id: 'fcKhz', kind: 'number', label: 'Analog LPF Cutoff f_c', unit: 'kHz', min: 2, max: 24, step: 0.5, defaultValue: fMax + 4 },
          { id: 'fsKhz', kind: 'number', label: 'Sampling Rate f_s', unit: 'kHz', min: 8, max: 40, step: 1, defaultValue: Math.max(8, fMax * 2 - 2) },
          { id: 'bits', kind: 'number', label: 'ADC Bit Depth B', unit: 'bits', min: 4, max: 16, step: 1, defaultValue: 6 },
        ],
        evaluate: (values) => {
          const order = String(values.pipelineOrder ?? 'sampler-first');
          const fc = Number(values.fcKhz ?? fMax + 4);
          const fs = Number(values.fsKhz ?? fMax * 2);
          const bits = Math.trunc(Number(values.bits ?? 6));
          const maxErrV = 10 / Math.pow(2, bits + 1);
          const bitrate = bits * fs;
          return {
            metrics: [
              { label: 'Nyquist f_s/2', value: `${(fs / 2).toFixed(1)} kHz`, tone: 'neutral' },
              { label: 'Quant Error Δ/2', value: `${(maxErrV * 1000).toFixed(1)} mV`, tone: 'accent' },
              { label: 'Bitrate B·f_s', value: `${bitrate} / ${maxBitrate} kbps`, tone: bitrate > maxBitrate ? 'warn' : 'accent' },
            ],
            checks: [
              { id: 'order', label: 'Analog LPF sits BEFORE sampler', passed: order === 'lpf-first' },
              { id: 'nyquist', label: `Sampling rate f_s ≥ ${fsMin} kHz`, passed: fs >= fsMin, detail: `${fs} kHz` },
              { id: 'cutoff', label: `Cutoff ${fMax} ≤ f_c ≤ f_s/2`, passed: fc >= fMax && fc <= fs / 2, detail: `f_c=${fc} kHz` },
              { id: 'quant', label: 'Quantization error Δ/2 ≤ 20 mV', passed: maxErrV <= 0.02, detail: `${(maxErrV * 1000).toFixed(1)} mV` },
              { id: 'bitrate', label: `Bitrate ≤ ${maxBitrate} kbps`, passed: bitrate <= maxBitrate, detail: `${bitrate} kbps` },
            ],
            summary: `f_c=${fc} kHz, f_s=${fs} kHz, B=${bits} (${bitrate} kbps)`,
          };
        },
        canonicalSolution: { pipelineOrder: 'lpf-first', fcKhz: canonicalFc, fsKhz: canonicalFs, bits: 10 },
        canonicalFlawedAttempt: { pipelineOrder: 'sampler-first', fcKhz: fMax + 4, fsKhz: fMax, bits: 6 },
        canonicalDisplay: `LPF→Sampler, f_c=${canonicalFc} kHz, f_s=${canonicalFs} kHz, B=10`,
      },
    };
  }

  if (baseProblem.id === 'la-m9-p4') {
    const bTarget = pickBySeed([4, 6, 8], seed);
    const j1Cap = Number(((bTarget / 2) ** 2 * 1.4).toFixed(1));
    const j2Cap = Number(((bTarget / 2) ** 2 * 1.15).toFixed(1));

    return {
      ...baseProblem,
      title: `Design Lab: Ridge Pareto & Stacked-Matrix Weight (b = ${bTarget})`,
      prompt: `For min (x − ${bTarget})² + λ·x² (optimum x̂(λ) = ${bTarget}/(1 + λ)), choose λ > 0 and stacked weight c in Ã = [1 ; c] so J₁(x̂) ≤ ${j1Cap} AND J₂(x̂) ≤ ${j2Cap}.`,
      answerSpec: {
        kind: 'design',
        params: [
          { id: 'lambda', kind: 'number', label: 'Regularization Weight λ', min: 0.1, max: 4.0, step: 0.1, defaultValue: 0.2 },
          { id: 'stackWeight', kind: 'number', label: 'Stacked Weight c (in Ã = [1 ; c])', min: 0.1, max: 4.0, step: 0.05, defaultValue: 0.2 },
        ],
        evaluate: (values) => {
          const lam = Math.max(0.01, Number(values.lambda ?? 0.2));
          const c = Number(values.stackWeight ?? 0.2);
          const xHat = bTarget / (1 + lam);
          const j1 = (xHat - bTarget) ** 2;
          const j2 = xHat ** 2;
          return {
            metrics: [
              { label: 'Optimum x̂(λ)', value: xHat.toFixed(2), tone: 'neutral' },
              { label: 'Data Error J₁', value: `${j1.toFixed(2)} (≤ ${j1Cap})`, tone: j1 > j1Cap ? 'warn' : 'accent' },
              { label: 'Energy J₂', value: `${j2.toFixed(2)} (≤ ${j2Cap})`, tone: j2 > j2Cap ? 'warn' : 'accent' },
            ],
            checks: [
              { id: 'sqrt', label: 'Stacked weight equals √λ', passed: Math.abs(c - Math.sqrt(lam)) <= 0.08, detail: `c=${c.toFixed(2)}, √λ=${Math.sqrt(lam).toFixed(2)}` },
              { id: 'j1', label: `Data residual J₁ ≤ ${j1Cap}`, passed: j1 <= j1Cap, detail: j1.toFixed(2) },
              { id: 'j2', label: `Energy J₂ ≤ ${j2Cap}`, passed: j2 <= j2Cap, detail: j2.toFixed(2) },
            ],
            summary: `λ=${lam.toFixed(1)}, c=${c.toFixed(2)} → J₁=${j1.toFixed(2)}, J₂=${j2.toFixed(2)}`,
          };
        },
        canonicalSolution: { lambda: 1.0, stackWeight: 1.0 },
        canonicalFlawedAttempt: { lambda: 0.2, stackWeight: 0.2 },
        canonicalDisplay: `λ = 1.0, c = 1.0 (x̂ = ${bTarget / 2}, J₁ = J₂ = ${(bTarget / 2) ** 2})`,
      },
    };
  }

  return null;
}
