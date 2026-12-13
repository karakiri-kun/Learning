import { createSeededRng, roundTo, type ProceduralConceptFamily } from './types.ts';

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

export const MICROPROCESSOR_GENERATORS: readonly ProceduralConceptFamily[] = [
  // Stage 1: mp-m1 & mp-m2 (2 families)
  {
    conceptId: 'mp-m1-addr-space',
    stageId: 'mp-cram-s1',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m1-p1',
    title: 'Addressable Memory Space (KiB)',
    shortTag: 'Address Space',
    lesson: {
      plainEnglish: 'A k-bit byte-addressable bus reaches 2^k unique bytes; divide by 2^10 (1024) to get KiB.',
      formula: 'N_addr = 2^k bytes = 2^(k − 10) KiB',
      symbolGlossary: [
        { symbol: 'k', meaning: 'Number of address bus lines (bits)' },
        { symbol: '1 KiB', meaning: '1024 bytes = 2^10 bytes' },
      ],
      workedExample: 'k = 14 bits → 2^(14 − 10) = 2^4 = 16 KiB.',
      examTrap: 'Divide by 1024 (2^10), not 1000, when converting bytes to KiB.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 29 + tier * 7);
      const k = rng.pick([12, 13, 14, 15, 16]);
      const expected = 2 ** (k - 10);
      return {
        seed,
        conceptId: 'mp-m1-addr-space',
        stageId: 'mp-cram-s1',
        tier,
        inputMode: 'numeric',
        tag: 'Address Space',
        prompt: `A byte-addressable microcontroller has a ${k}-bit address bus. How many kibibytes (KiB, 1 KiB = 1024 bytes) can it directly address?`,
        expectedNumeric: expected,
        tolerance: 0.01,
        numericPlaceholder: 'e.g. 16',
        numericUnit: 'KiB',
        canonicalAnswer: `${expected} KiB`,
        stepByStepSolution: [
          `Total bytes = 2^${k} = ${2 ** k}`,
          `Divide by 1024 (2^10): 2^(${k} − 10) = 2^${k - 10} = ${expected} KiB`,
        ],
        why: 'Each added address bit doubles the directly addressable memory space.',
      };
    },
  },
  {
    conceptId: 'mp-m2-bitmask',
    stageId: 'mp-cram-s1',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m2-p3',
    title: 'GPIO Bitmask & Port Register Value',
    shortTag: 'GPIO Bitmask',
    lesson: {
      plainEnglish: 'Every GPIO pin k maps to bit weight 2^k inside an 8-bit or 32-bit hardware register.',
      formula: 'REG |= (1 << k)   |   DDRx[k] = 1 → Output',
      symbolGlossary: [
        { symbol: '1 << k', meaning: 'Single bit set at position k (decimal weight 2^k)' },
        { symbol: '|=', meaning: 'Bitwise OR-assign sets target pins without clearing neighbors' },
      ],
      workedExample: '(1 << 2) | (1 << 5) = 4 + 32 = 36 (0x24).',
      examTrap: 'Never add pin indices (a + b) — always sum powers of two (2^a + 2^b).',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 37 + tier * 13);
      const a = rng.int(0, 3);
      const b = rng.int(4, 7);
      const expected = (1 << a) + (1 << b);
      const hex = `0x${expected.toString(16).toUpperCase().padStart(2, '0')}`;
      return {
        seed,
        conceptId: 'mp-m2-bitmask',
        stageId: 'mp-cram-s1',
        tier,
        inputMode: 'numeric',
        tag: 'GPIO Bitmask',
        prompt: `What is the decimal value of the register bitmask (1 << ${a}) | (1 << ${b})?`,
        expectedNumeric: expected,
        tolerance: 0.01,
        numericPlaceholder: 'e.g. 36',
        canonicalAnswer: `${expected} (${hex})`,
        stepByStepSolution: [
          `1 << ${a} = 2^${a} = ${1 << a}`,
          `1 << ${b} = 2^${b} = ${1 << b}`,
          `Combine with OR: ${1 << a} + ${1 << b} = ${expected} (${hex})`,
        ],
        why: 'Each pin index k maps to bit weight 2^k inside the hardware register.',
      };
    },
  },
  // Stage 2: mp-m3 & mp-m4 (2 families)
  {
    conceptId: 'mp-m3-led-relay',
    stageId: 'mp-cram-s2',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m3-p1',
    title: 'LED Series Resistor Sizing',
    shortTag: 'LED Resistor',
    lesson: {
      plainEnglish: 'Subtract the LED forward drop V_F from the GPIO output voltage, then divide by target current I_LED.',
      formula: 'R_LED = (V_GPIO − V_F) / I_LED',
      symbolGlossary: [
        { symbol: 'V_GPIO', meaning: 'MCU HIGH output voltage (3.0–3.3 V ESP32, 5.0 V ATmega328)' },
        { symbol: 'V_F', meaning: 'LED forward voltage drop (typically 1.8–2.2 V)' },
      ],
      workedExample: 'V_GPIO = 3.0 V, V_F = 2.0 V, I = 10 mA → R = 1.0 / 0.01 = 100 Ω.',
      examTrap: 'Convert mA to A (divide by 1000) and always subtract V_F before dividing.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 43 + tier * 9);
      const vGpio = rng.pick([3.0, 3.3, 5.0]);
      const vF = rng.pick([1.8, 2.0]);
      const iMa = rng.pick([10, 20]);
      const expected = roundTo((vGpio - vF) / (iMa / 1000), 1);
      return {
        seed,
        conceptId: 'mp-m3-led-relay',
        stageId: 'mp-cram-s2',
        tier,
        inputMode: 'numeric',
        tag: 'LED Resistor',
        prompt: `An MCU drives an LED with V_GPIO = ${vGpio} V, forward drop V_F = ${vF} V, and desired current I_LED = ${iMa} mA. Compute the required resistor R in ohms (Ω).`,
        expectedNumeric: expected,
        tolerance: 0.5,
        numericPlaceholder: 'e.g. 100',
        numericUnit: 'Ω',
        canonicalAnswer: `${expected} Ω`,
        stepByStepSolution: [
          `V_R = ${vGpio} − ${vF} = ${(vGpio - vF).toFixed(1)} V`,
          `R = ${(vGpio - vF).toFixed(1)} / ${(iMa / 1000).toFixed(3)} = ${expected} Ω`,
        ],
        why: 'Ohm’s Law applies to the voltage across the resistor (V_GPIO − V_F), not the full supply.',
      };
    },
  },
  {
    conceptId: 'mp-m4-adc-dac',
    stageId: 'mp-cram-s2',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m4-p3',
    title: 'R-2R Ladder DAC Output Voltage',
    shortTag: 'R-2R DAC',
    lesson: {
      plainEnglish: 'An N-bit R-2R DAC scales V_ref linearly by D / 2^N where D is the digital input code.',
      formula: 'V_out = V_ref · (D / 2^N)   |   Q = E_FSR / 2^M',
      symbolGlossary: [
        { symbol: 'D', meaning: 'Unsigned digital input code (0 to 2^N − 1)' },
        { symbol: '2^N', meaning: 'Total quantization levels for N bits' },
      ],
      workedExample: '4-bit DAC, V_ref = 5.0 V, D = 10 → V_out = 5.0 × 10/16 = 3.125 V.',
      examTrap: 'Divide by 2^N (not 2^N − 1) for ideal R-2R ladder DACs.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 53 + tier * 17);
      const bits = rng.pick([4, 5]);
      const vRef = rng.pick([3.2, 4.0, 5.0]);
      const maxCode = 2 ** bits - 1;
      const code = rng.int(2, maxCode - 1);
      const expected = roundTo((vRef * code) / 2 ** bits, 4);
      return {
        seed,
        conceptId: 'mp-m4-adc-dac',
        stageId: 'mp-cram-s2',
        tier,
        inputMode: 'numeric',
        tag: 'R-2R DAC',
        prompt: `A ${bits}-bit R-2R Ladder DAC has V_ref = ${vRef} V and receives digital input code D = ${code}. Compute the output voltage V_out (in V).`,
        expectedNumeric: expected,
        tolerance: 0.01,
        numericPlaceholder: 'e.g. 3.125',
        numericUnit: 'V',
        canonicalAnswer: `${expected} V`,
        stepByStepSolution: [
          `2^${bits} = ${2 ** bits}`,
          `V_out = ${vRef} × (${code} / ${2 ** bits}) = ${expected} V`,
        ],
        why: 'Each DAC bit contributes a binary-weighted fraction of V_ref summing to V_ref · D / 2^N.',
      };
    },
  },
  // Stage 3: mp-m5 & mp-m6 (2 families)
  {
    conceptId: 'mp-m5-timer-prescaler',
    stageId: 'mp-cram-s3',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m5-p1',
    title: 'ESP32 80 MHz Timer Alarm Ticks',
    shortTag: 'Timer Prescaler',
    lesson: {
      plainEnglish: 'Divide ESP32’s 80 MHz APB clock by prescaler P to get f_tick, then multiply by target period T.',
      formula: 'f_tick = f_APB / P,   N_alarm = f_tick · T',
      symbolGlossary: [
        { symbol: 'P', meaning: 'Prescaler divisor (P = 80 gives 1 MHz = 1 µs/tick)' },
        { symbol: 'N_alarm', meaning: 'Compare-match tick count that fires the timer ISR' },
      ],
      workedExample: 'P = 80 (1 MHz), T = 25 ms → N_alarm = 25,000 ticks.',
      examTrap: 'Always divide f_APB by P before multiplying by T!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 59 + tier * 5);
      const prescaler = rng.pick([40, 80, 160, 800]);
      const periodMs = rng.pick([5, 10, 20, 25, 50]);
      const fTick = 80_000_000 / prescaler;
      const expected = Math.round((fTick * periodMs) / 1000);
      return {
        seed,
        conceptId: 'mp-m5-timer-prescaler',
        stageId: 'mp-cram-s3',
        tier,
        inputMode: 'numeric',
        tag: 'Timer Prescaler',
        prompt: `An ESP32 80 MHz APB timer uses prescaler P = ${prescaler}. What alarm tick count N_alarm triggers an interrupt every T = ${periodMs} ms?`,
        expectedNumeric: expected,
        tolerance: 1,
        numericPlaceholder: 'e.g. 25000',
        numericUnit: 'ticks',
        canonicalAnswer: `${expected} ticks`,
        stepByStepSolution: [
          `f_tick = 80,000,000 / ${prescaler} = ${fTick.toLocaleString()} Hz`,
          `N_alarm = ${fTick.toLocaleString()} × (${periodMs} / 1000) = ${expected} ticks`,
        ],
        why: 'The prescaler slows the 80 MHz clock down to f_tick before the hardware counter accumulates T seconds.',
      };
    },
  },
  {
    conceptId: 'mp-m6-uart-frame',
    stageId: 'mp-cram-s3',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m6-p1',
    title: 'UART 8N1 Transmission Time',
    shortTag: 'UART 8N1',
    lesson: {
      plainEnglish: 'Asynchronous UART 8N1 wraps every 8-bit byte with 1 start bit and 1 stop bit (10 bits on the wire).',
      formula: 'T_tx = (N_bytes · L_frame) / Baud   (L_frame = 10 for 8N1)',
      symbolGlossary: [
        { symbol: 'L_frame', meaning: 'Total bits per byte = 1 + N_data + N_parity + N_stop' },
        { symbol: 'Baud', meaning: 'Wire bit rate in bits per second (bps)' },
      ],
      workedExample: '1000 bytes at 9600 bps 8N1 → (1000 × 10) / 9600 ≈ 1.042 s.',
      examTrap: 'Never divide by 8 for UART 8N1 — always include start + stop bits (10 bits/byte).',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 61 + tier * 7);
      const baud = rng.pick([9600, 19200, 38400, 57600, 115200]);
      const bytes = rng.pick([100, 240, 480, 960, 1200]);
      const expected = roundTo((bytes * 10) / baud, 4);
      return {
        seed,
        conceptId: 'mp-m6-uart-frame',
        stageId: 'mp-cram-s3',
        tier,
        inputMode: 'numeric',
        tag: 'UART 8N1',
        prompt: `Compute the minimum time (in seconds, rounded to 3 decimal places) to transmit ${bytes} bytes over UART at ${baud} bps using 8N1 framing (10 bits/byte).`,
        expectedNumeric: expected,
        tolerance: 0.005,
        numericPlaceholder: 'e.g. 0.500',
        numericUnit: 's',
        canonicalAnswer: `${expected.toFixed(3)} s`,
        stepByStepSolution: [
          `Total wire bits = ${bytes} × 10 = ${bytes * 10} bits`,
          `T_tx = ${bytes * 10} / ${baud} = ${expected.toFixed(4)} s`,
        ],
        why: '8N1 transmits 10 bits per byte (1 start + 8 data + 1 stop).',
      };
    },
  },
  // Stage 4: mp-m7 & mp-m8 (2 families)
  {
    conceptId: 'mp-m7-bilinear-lpf',
    stageId: 'mp-cram-s4',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m7-p1',
    title: 'Bilinear 1st-Order LPF Gain b₀',
    shortTag: 'Bilinear LPF',
    lesson: {
      plainEnglish: 'Compute α = ω_c T_s / 2, then the bilinear feedforward coefficient is b₀ = α / (1 + α).',
      formula: 'α = (ω_c T_s) / 2,   b_0 = α / (1 + α)',
      symbolGlossary: [
        { symbol: 'ω_c', meaning: 'Analog cutoff frequency in rad/s' },
        { symbol: 'T_s', meaning: 'Sampling period 1 / f_s in seconds' },
      ],
      workedExample: 'ω_c = 100 rad/s, T_s = 0.01 s → α = 0.5 → b₀ = 0.5 / 1.5 = 0.333.',
      examTrap: 'Do not stop at α — divide α by (1 + α) to obtain b₀!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 67 + tier * 13);
      const wc = rng.pick([40, 80, 100, 200]);
      const ts = rng.pick([0.005, 0.01, 0.02]);
      const alpha = (wc * ts) / 2;
      const expected = roundTo(alpha / (1 + alpha), 4);
      return {
        seed,
        conceptId: 'mp-m7-bilinear-lpf',
        stageId: 'mp-cram-s4',
        tier,
        inputMode: 'numeric',
        tag: 'Bilinear LPF',
        prompt: `Discretize H(s) = ω_c/(s + ω_c) with ω_c = ${wc} rad/s at T_s = ${ts} s via the Bilinear Transform. Compute b_0 = α / (1 + α) where α = ω_c T_s / 2 (rounded to 3 decimal places).`,
        expectedNumeric: expected,
        tolerance: 0.005,
        numericPlaceholder: 'e.g. 0.333',
        canonicalAnswer: `${expected.toFixed(3)}`,
        stepByStepSolution: [
          `α = (${wc} × ${ts}) / 2 = ${alpha.toFixed(4)}`,
          `b_0 = ${alpha.toFixed(4)} / (1 + ${alpha.toFixed(4)}) = ${expected.toFixed(4)}`,
        ],
        why: 'Substituting s = (2/T_s)(1−z⁻¹)/(1+z⁻¹) into ω_c/(s+ω_c) produces b₀ = α/(1+α).',
      };
    },
  },
  {
    conceptId: 'mp-m8-rtos-hyperperiod',
    stageId: 'mp-cram-s4',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m8-p1',
    title: 'FreeRTOS Utilization & Hyperperiod',
    shortTag: 'FreeRTOS RMS',
    lesson: {
      plainEnglish: 'Sum C_i / T_i across all periodic tasks to check CPU utilization against the Rate-Monotonic bound n(2^(1/n) − 1).',
      formula: 'U = Σ (C_i / T_i)   |   H = LCM(T_1, ..., T_n)',
      symbolGlossary: [
        { symbol: 'C_i', meaning: 'Worst-Case Execution Time (WCET) of task i' },
        { symbol: 'T_i', meaning: 'Release period of periodic task i' },
      ],
      workedExample: 'C₁=2, T₁=10 and C₂=6, T₂=20 → U = 0.2 + 0.3 = 0.50 ≤ 0.828; H = 20 ms.',
      examTrap: 'Hyperperiod is LCM(T_i), not the product, and 2-task RM bound is 0.828 (not 1.0).',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 71 + tier * 11);
      const t1 = rng.pick([4, 5, 6, 8]);
      const t2 = rng.pick([10, 12, 15]);
      const c1 = rng.int(1, Math.floor(t1 / 2));
      const c2 = rng.int(1, Math.floor(t2 / 2));
      const expected = roundTo(c1 / t1 + c2 / t2, 4);
      const hyper = lcm(t1, t2);
      return {
        seed,
        conceptId: 'mp-m8-rtos-hyperperiod',
        stageId: 'mp-cram-s4',
        tier,
        inputMode: 'numeric',
        tag: 'FreeRTOS RMS',
        prompt: `Task 1 has WCET C₁ = ${c1} ms, period T₁ = ${t1} ms; Task 2 has WCET C₂ = ${c2} ms, period T₂ = ${t2} ms. Compute total CPU utilization U = C₁/T₁ + C₂/T₂ (as a decimal).`,
        expectedNumeric: expected,
        tolerance: 0.005,
        numericPlaceholder: 'e.g. 0.50',
        canonicalAnswer: `${expected.toFixed(3)} (H = ${hyper} ms)`,
        stepByStepSolution: [
          `U₁ = ${c1} / ${t1} = ${(c1 / t1).toFixed(4)}`,
          `U₂ = ${c2} / ${t2} = ${(c2 / t2).toFixed(4)}`,
          `U = U₁ + U₂ = ${expected.toFixed(4)} (Hyperperiod LCM = ${hyper} ms)`,
        ],
        why: 'Total utilization U sums each periodic task’s fraction of CPU time C_i / T_i.',
      };
    },
  },
  // Stage 5 Mixed Mock Exam Synthesis (2 families)
  {
    conceptId: 'mp-m3-hbridge-pwm',
    stageId: 'mp-cram-s5',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m3-p3',
    title: 'H-Bridge PWM Average Voltage',
    shortTag: 'H-Bridge PWM',
    lesson: {
      plainEnglish: 'An H-Bridge driven by PWM at duty cycle D delivers average motor voltage V_avg = D · V_supply.',
      formula: 'V_avg = D · V_supply',
      symbolGlossary: [
        { symbol: 'D', meaning: 'Duty cycle T_ON / T (as a fraction 0..1)' },
        { symbol: 'V_supply', meaning: 'Motor rail supply voltage (e.g. 12 V)' },
      ],
      workedExample: '12 V motor at 75% duty cycle → V_avg = 0.75 × 12 = 9.0 V.',
      examTrap: 'Convert percentage duty cycle (e.g. 60%) to decimal (0.60) before multiplying.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 73 + tier * 19);
      const vSupply = rng.pick([6, 12, 24]);
      const dutyPct = rng.pick([25, 40, 60, 75, 80]);
      const expected = roundTo((dutyPct / 100) * vSupply, 2);
      return {
        seed,
        conceptId: 'mp-m3-hbridge-pwm',
        stageId: 'mp-cram-s5',
        tier,
        inputMode: 'numeric',
        tag: 'H-Bridge PWM',
        prompt: `A ${vSupply} V DC motor is driven by an H-Bridge with PWM duty cycle ${dutyPct}%. Neglecting transistor drop, compute the average voltage V_avg across the motor (in V).`,
        expectedNumeric: expected,
        tolerance: 0.05,
        numericPlaceholder: 'e.g. 9',
        numericUnit: 'V',
        canonicalAnswer: `${expected} V`,
        stepByStepSolution: [
          `Duty cycle D = ${dutyPct}% = ${(dutyPct / 100).toFixed(2)}`,
          `V_avg = ${(dutyPct / 100).toFixed(2)} × ${vSupply} V = ${expected} V`,
        ],
        why: 'PWM switches rapidly between 0 V and V_supply so the motor sees the time-averaged voltage D · V_supply.',
      };
    },
  },
  {
    conceptId: 'mp-m4-flash-comp',
    stageId: 'mp-cram-s5',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m4-p2',
    title: 'Flash ADC Comparator Count',
    shortTag: 'Flash ADC',
    lesson: {
      plainEnglish: 'An M-bit Flash ADC compares V_in against all 2^M − 1 thresholds simultaneously in 1 clock cycle.',
      formula: 'N_comp = 2^M − 1',
      symbolGlossary: [
        { symbol: 'M', meaning: 'Flash ADC resolution in bits' },
        { symbol: 'N_comp', meaning: 'Number of analog comparators required' },
      ],
      workedExample: '5-bit Flash ADC → 2^5 − 1 = 31 comparators.',
      examTrap: 'Do not answer 2^M — 2^M levels are separated by 2^M − 1 thresholds.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 79 + tier * 23);
      const bits = rng.pick([3, 4, 5, 6, 8]);
      const expected = 2 ** bits - 1;
      return {
        seed,
        conceptId: 'mp-m4-flash-comp',
        stageId: 'mp-cram-s5',
        tier,
        inputMode: 'numeric',
        tag: 'Flash ADC',
        prompt: `How many analog comparators are required inside a ${bits}-bit Flash ADC?`,
        expectedNumeric: expected,
        tolerance: 0.01,
        numericPlaceholder: 'e.g. 31',
        canonicalAnswer: `${expected} comparators`,
        stepByStepSolution: [
          `2^${bits} = ${2 ** bits} quantization levels`,
          `N_comp = 2^${bits} − 1 = ${expected} comparators`,
        ],
        why: 'Every extra bit doubles the comparator count, which is why MCUs use SAR ADCs for 10–12 bits.',
      };
    },
  },
];
