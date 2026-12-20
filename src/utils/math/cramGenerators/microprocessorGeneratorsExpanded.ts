import { createSeededRng, roundTo, type ProceduralConceptFamily } from './types.ts';
import { buildTieredMpProblem } from './microprocessorProblemBuilder.ts';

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

/**
 * 8 additional EL3012 Microprocessor exam families expanding Cram coverage from 10 -> 18:
 * - S1: DDRx/PORTx pin direction & pull-up mask (mp-m2-p1)
 * - S2: NPN BJT Relay coil current (mp-m3-p2) & ADC Quantization Step Q (mp-m4-p1)
 * - S3: PWM T_OFF ms (mp-m5-p2), UART 8E1 byte rate (mp-m6-p2), SPI pin count (mp-m6-p3)
 * - S4: Extended FSM non-blocking tick count (mp-m7-p3)
 * - S5: 3-Task FreeRTOS Hyperperiod LCM synthesis (mp-m8-p2)
 */
export const MICROPROCESSOR_GENERATORS_EXPANDED: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'mp-m2-ddrx-portx',
    stageId: 'mp-cram-s1',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m2-p1',
    title: 'ATmega328 DDRx Output Direction Register',
    shortTag: 'DDRx Direction',
    lesson: {
      plainEnglish: 'In ATmega328 DDRx, bit k = 1 configures pin k as an Output and bit k = 0 configures it as an Input.',
      formula: 'DDRx = \\sum_{k \\in \\text{out}} 2^k',
      symbolGlossary: [
        { symbol: 'DDRx', meaning: 'Data Direction Register (1 = Output, 0 = Input)' },
        { symbol: 'PORTx', meaning: 'Drives HIGH/LOW on outputs or enables internal Pull-Up on inputs' },
      ],
      workedExample: 'Outputs on PC4, PC5, PC6 → 2^4 + 2^5 + 2^6 = 16 + 32 + 64 = 112 (0x70).',
      examTrap: 'Never set DDRx bit = 1 for an input button — inputs must be 0 in DDRx!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 83 + tier * 7);
      const combos: readonly (readonly [number, number, number])[] = [
        [4, 5, 6],
        [3, 4, 5],
        [2, 4, 6],
        [1, 3, 5],
        [5, 6, 7],
      ];
      const [p1, p2, p3] = rng.pick(combos);
      const expected = (1 << p1) + (1 << p2) + (1 << p3);
      const inv = 255 - expected;
      const dropLow = (1 << p2) + (1 << p3);
      const shiftUp = Math.min(254, expected + (1 << Math.max(0, p1 - 1)));
      return buildTieredMpProblem({
        rng,
        seed,
        tier,
        conceptId: 'mp-m2-ddrx-portx',
        stageId: 'mp-cram-s1',
        tag: 'DDRx Direction',
        prompt: `Configure ATmega328 Port C so pins PC${p1}, PC${p2}, and PC${p3} are Outputs and all other Port C pins are Inputs. What decimal value must be written to DDRC?`,
        expected,
        tolerance: 0.01,
        numericPlaceholder: 'e.g. 112',
        canonicalAnswer: `${expected}`,
        distractors: [
          { label: `${inv}`, diagnosticBug: 'Inverted DDRx logic (0 = Output instead of 1 = Output).' },
          { label: `${dropLow}`, diagnosticBug: `Omitted bit PC${p1} (weight ${1 << p1}).` },
          { label: `${shiftUp}`, diagnosticBug: 'Included an extra bit or shifted pin indices by 1.' },
        ],
        stepByStepSolution: [
          `Set bits ${p1}, ${p2}, and ${p3} to 1: 2^${p1} + 2^${p2} + 2^${p3}`,
          `DDRC = ${1 << p1} + ${1 << p2} + ${1 << p3} = ${expected} (0x${expected.toString(16).toUpperCase().padStart(2, '0')})`,
        ],
        why: 'DDRx uses 1 for Output and 0 for Input, with each pin k weighted by 2^k.',
      });
    },
  },
  {
    conceptId: 'mp-m3-bjt-relay',
    stageId: 'mp-cram-s2',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m3-p2',
    title: 'BJT Relay Coil Current & GPIO Limit',
    shortTag: 'Relay Coil I_C',
    lesson: {
      plainEnglish: 'Compute relay coil current I_coil = V_coil / R_coil in mA; whenever I_coil exceeds the MCU GPIO limit (~40 mA), drive it through an NPN BJT switch with a flyback diode.',
      formula: 'I_coil = V_coil / R_coil,   I_B \\ge I_coil / h_FE',
      symbolGlossary: [
        { symbol: 'R_coil', meaning: 'DC resistance of the electromagnetic relay coil (Ω)' },
        { symbol: 'Flyback', meaning: 'Reverse-biased diode absorbing inductive kickback v = L·di/dt' },
      ],
      workedExample: 'V_coil = 5 V, R_coil = 70 Ω → I_coil = 5 / 70 = 71.43 mA (> 40 mA → requires BJT).',
      examTrap: 'Convert Amps to mA (× 1000) and never connect a >40 mA relay coil directly to a GPIO pin.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 89 + tier * 11);
      const vCoil = rng.pick([5, 12]);
      const rCoil = vCoil === 5 ? rng.pick([50, 70, 80, 100]) : rng.pick([120, 150, 200, 240]);
      const expected = roundTo((vCoil / rCoil) * 1000, 2);
      const half = roundTo(expected / 2, 2);
      const dbl = roundTo(expected * 1.5, 2);
      const off = roundTo(((vCoil - 0.7) / rCoil) * 1000, 2);
      return buildTieredMpProblem({
        rng,
        seed,
        tier,
        conceptId: 'mp-m3-bjt-relay',
        stageId: 'mp-cram-s2',
        tag: 'Relay Coil',
        prompt: `A ${vCoil} V electromagnetic relay has coil resistance R_coil = ${rCoil} Ω and is switched by an NPN BJT in saturation (V_CE,sat ≈ 0 V). Compute the coil current I_coil in milliamps (mA).`,
        expected,
        tolerance: 0.5,
        numericPlaceholder: 'e.g. 71.43',
        numericUnit: 'mA',
        canonicalAnswer: `${expected} mA`,
        distractors: [
          { label: `${off} mA`, diagnosticBug: 'Subtracted V_BE = 0.7 V from the collector coil loop instead of the base loop.' },
          { label: `${half} mA`, diagnosticBug: 'Halved the coil current; apply Ohm’s Law I = V_coil / R_coil directly.' },
          { label: `${dbl} mA`, diagnosticBug: 'Overestimated current by 1.5×; check V_coil / R_coil × 1000.' },
        ],
        stepByStepSolution: [
          `I_coil = V_coil / R_coil = ${vCoil} / ${rCoil} = ${(vCoil / rCoil).toFixed(5)} A`,
          `Convert to mA: × 1000 = ${expected} mA`,
        ],
        why: 'Ohm’s Law sets collector/coil current I_coil = V_coil / R_coil; a flyback diode protects the BJT at turn-off.',
      });
    },
  },
  {
    conceptId: 'mp-m4-adc-q',
    stageId: 'mp-cram-s2',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m4-p1',
    title: 'ADC Quantization Step Size Q (mV)',
    shortTag: 'ADC Step Q',
    lesson: {
      plainEnglish: 'An M-bit ADC divides full-scale range E_FSR into 2^M quantization steps, each of width Q = E_FSR / 2^M.',
      formula: 'Q = E_FSR / 2^M   |   e_max = \\pm Q/2',
      symbolGlossary: [
        { symbol: 'E_FSR', meaning: 'Full-scale analog input voltage span (e.g. 3.3 V = 3300 mV)' },
        { symbol: 'M', meaning: 'ADC resolution in bits (e.g. 10-bit AVR, 12-bit ESP32)' },
      ],
      workedExample: '12-bit ESP32, E_FSR = 3.3 V → Q = 3300 / 4096 = 0.806 mV.',
      examTrap: 'Divide by 2^M (1024 for 10-bit, 4096 for 12-bit), and watch V vs mV units.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 97 + tier * 13);
      const bits = rng.pick([8, 10, 12]);
      const vFsr = rng.pick([3.3, 5.0, 2.56]);
      const expected = roundTo((vFsr * 1000) / 2 ** bits, 3);
      const halfQ = roundTo(expected / 2, 3);
      const dblQ = roundTo(expected * 2, 3);
      const quadQ = roundTo(expected * 4, 3);
      return buildTieredMpProblem({
        rng,
        seed,
        tier,
        conceptId: 'mp-m4-adc-q',
        stageId: 'mp-cram-s2',
        tag: 'ADC Step Q',
        prompt: `A ${bits}-bit microcontroller ADC has full-scale range E_FSR = ${vFsr} V. Compute the quantization step size Q in millivolts (mV, rounded to 3 decimal places).`,
        expected,
        tolerance: 0.01,
        numericPlaceholder: 'e.g. 0.806',
        numericUnit: 'mV',
        canonicalAnswer: `${expected.toFixed(3)} mV`,
        distractors: [
          { label: `${halfQ.toFixed(3)} mV`, diagnosticBug: 'Computed max quantization error Q/2 instead of full step size Q.' },
          { label: `${dblQ.toFixed(3)} mV`, diagnosticBug: 'Used 2^(M−1) levels instead of 2^M.' },
          { label: `${quadQ.toFixed(3)} mV`, diagnosticBug: 'Off by 2 bits in resolution (2^(M−2)).' },
        ],
        stepByStepSolution: [
          `Total quantization levels = 2^${bits} = ${2 ** bits}`,
          `Q = (${vFsr} × 1000 mV) / ${2 ** bits} = ${expected.toFixed(3)} mV`,
        ],
        why: 'Each additional ADC bit halves the quantization step Q = E_FSR / 2^M.',
      });
    },
  },
  {
    conceptId: 'mp-m5-pwm-toff',
    stageId: 'mp-cram-s3',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m5-p2',
    title: 'PWM Period, T_ON & T_OFF Duration (ms)',
    shortTag: 'PWM T_OFF',
    lesson: {
      plainEnglish: 'PWM period is T = 1 / f_PWM; at duty cycle D, the signal is HIGH for T_ON = D·T and LOW for T_OFF = (1 − D)·T.',
      formula: 'T = 1/f_PWM,   T_ON = D·T,   T_OFF = (1 - D)·T',
      symbolGlossary: [
        { symbol: 'T_ON', meaning: 'HIGH pulse width per PWM cycle' },
        { symbol: 'T_OFF', meaning: 'LOW duration per PWM cycle = T − T_ON' },
      ],
      workedExample: 'f = 100 Hz (T = 10 ms), D = 20% → T_ON = 2 ms, T_OFF = 8 ms.',
      examTrap: 'Read carefully whether the exam asks for T_ON or T_OFF!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 101 + tier * 5);
      const freqHz = rng.pick([50, 100, 200, 250]);
      const dutyPct = rng.pick([20, 25, 30, 40, 60, 75]);
      const periodMs = 1000 / freqHz;
      const tOn = roundTo(periodMs * (dutyPct / 100), 2);
      const expected = roundTo(periodMs - tOn, 2);
      const halfT = roundTo(periodMs * 0.5, 2);
      const tOnAlt = tOn === expected ? roundTo(periodMs * 0.25, 2) : tOn;
      return buildTieredMpProblem({
        rng,
        seed,
        tier,
        conceptId: 'mp-m5-pwm-toff',
        stageId: 'mp-cram-s3',
        tag: 'PWM T_OFF',
        prompt: `A microcontroller outputs a ${freqHz} Hz PWM waveform with duty cycle D = ${dutyPct}%. Compute the LOW time T_OFF per cycle in milliseconds (ms).`,
        expected,
        tolerance: 0.05,
        numericPlaceholder: 'e.g. 8',
        numericUnit: 'ms',
        canonicalAnswer: `${expected} ms`,
        distractors: [
          { label: `${tOnAlt} ms`, diagnosticBug: 'Computed T_ON = D·T instead of T_OFF = (1 − D)·T.' },
          { label: `${periodMs} ms`, diagnosticBug: 'Returned the full PWM period T = 1/f without multiplying by (1 − D).' },
          { label: `${halfT === expected ? roundTo(periodMs * 0.75, 2) : halfT} ms`, diagnosticBug: 'Assumed 50% duty cycle instead of the specified D.' },
        ],
        stepByStepSolution: [
          `PWM Period T = 1000 / ${freqHz} = ${periodMs} ms`,
          `T_OFF = (1 − ${(dutyPct / 100).toFixed(2)}) × ${periodMs} ms = ${expected} ms`,
        ],
        why: 'Duty cycle D is the HIGH fraction T_ON / T, so the LOW duration is (1 − D)·T.',
      });
    },
  },
  {
    conceptId: 'mp-m6-uart-8e1',
    stageId: 'mp-cram-s3',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m6-p2',
    title: 'UART 8E1 Parity Framing Byte Rate',
    shortTag: 'UART 8E1 Rate',
    lesson: {
      plainEnglish: 'UART 8E1 adds 1 even-parity bit to 8N1, giving L_frame = 1 start + 8 data + 1 parity + 1 stop = 11 bits/byte.',
      formula: 'R_byte = Baud / L_frame   (L_frame = 11 for 8E1)',
      symbolGlossary: [
        { symbol: '8E1', meaning: '8 data bits, Even parity (1 bit), 1 stop bit (+ 1 start = 11 bits)' },
        { symbol: 'R_byte', meaning: 'Maximum payload throughput in bytes per second (B/s)' },
      ],
      workedExample: '115200 bps at 8E1 → 115200 / 11 ≈ 10473 B/s.',
      examTrap: 'Do not divide by 10 (8N1) or 8 when parity (E or O) is enabled — divide by 11!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 103 + tier * 7);
      const baud = rng.pick([9600, 19200, 38400, 57600, 115200]);
      const expected = Math.round(baud / 11);
      const tenBit = Math.round(baud / 10);
      const eightBit = Math.round(baud / 8);
      const twelveBit = Math.round(baud / 12);
      return buildTieredMpProblem({
        rng,
        seed,
        tier,
        conceptId: 'mp-m6-uart-8e1',
        stageId: 'mp-cram-s3',
        tag: 'UART 8E1',
        prompt: `A UART link runs at ${baud} bps using 8E1 framing (1 start, 8 data, 1 even-parity, 1 stop bit). Compute the maximum byte throughput R_byte (rounded to nearest integer B/s).`,
        expected,
        tolerance: 2,
        numericPlaceholder: 'e.g. 10473',
        numericUnit: 'B/s',
        canonicalAnswer: `${expected} B/s`,
        distractors: [
          { label: `${tenBit} B/s`, diagnosticBug: 'Divided by 10 (8N1) and forgot the 1 parity bit in 8E1 (11 bits/byte).' },
          { label: `${eightBit} B/s`, diagnosticBug: 'Divided by 8 data bits only, ignoring start, parity, and stop overhead.' },
          { label: `${twelveBit} B/s`, diagnosticBug: 'Divided by 12 (8E2); 8E1 has only 1 stop bit (11 bits/byte).' },
        ],
        stepByStepSolution: [
          `8E1 frame length L_frame = 1 + 8 + 1 + 1 = 11 bits/byte`,
          `R_byte = ${baud} / 11 ≈ ${expected} B/s`,
        ],
        why: 'Every extra framing bit reduces payload byte rate to Baud / L_frame.',
      });
    },
  },
  {
    conceptId: 'mp-m6-spi-pins',
    stageId: 'mp-cram-s3',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m6-p3',
    title: 'SPI Bus Total MCU Pin Count (3 + N)',
    shortTag: 'SPI Pins',
    lesson: {
      plainEnglish: 'SPI shares 3 bus lines (MOSI, MISO, SCK) across all devices and adds 1 dedicated Chip-Select (CS/SS) pin per slave.',
      formula: 'N_SPI = 3 + N_slaves   |   N_I2C = 2',
      symbolGlossary: [
        { symbol: 'MOSI/MISO/SCK', meaning: '3 shared full-duplex SPI bus lines' },
        { symbol: 'CS / SS', meaning: 'Active-low Chip Select line — 1 dedicated GPIO per slave' },
      ],
      workedExample: '4 SPI sensors → 3 shared + 4 CS = 7 MCU pins (whereas I²C uses only 2).',
      examTrap: 'Do not multiply 4 × N_slaves — MOSI, MISO, and SCK are shared!',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 107 + tier * 9);
      const nSlaves = rng.pick([3, 4, 5, 6, 8]);
      const expected = 3 + nSlaves;
      const fourShared = 4 + nSlaves;
      const twoShared = 2 + nSlaves;
      const unshared = 4 * nSlaves;
      return buildTieredMpProblem({
        rng,
        seed,
        tier,
        conceptId: 'mp-m6-spi-pins',
        stageId: 'mp-cram-s3',
        tag: 'SPI Pins',
        prompt: `An ESP32 communicates with ${nSlaves} independent SPI sensor peripherals using standard Chip-Select (CS) wiring. How many total MCU GPIO pins are required?`,
        expected,
        tolerance: 0.01,
        numericPlaceholder: 'e.g. 7',
        numericUnit: 'pins',
        canonicalAnswer: `${expected} pins`,
        distractors: [
          { label: `${fourShared} pins`, diagnosticBug: 'Counted 4 shared lines instead of 3 (MOSI, MISO, SCK).' },
          { label: `${twoShared} pins`, diagnosticBug: 'Counted only 2 shared lines (like I²C SDA/SCL) instead of 3 SPI lines.' },
          { label: `${unshared} pins`, diagnosticBug: 'Multiplied 4 × N_slaves instead of sharing MOSI, MISO, and SCK.' },
        ],
        stepByStepSolution: [
          `Shared SPI bus lines = 3 (MOSI, MISO, SCK)`,
          `Total pins = 3 + ${nSlaves} CS lines = ${expected} pins`,
        ],
        why: 'SPI needs 3 + N_slaves pins, whereas I²C uses 2 pins (SDA, SCL) regardless of slave count.',
      });
    },
  },
  {
    conceptId: 'mp-m7-fsm-ticks',
    stageId: 'mp-cram-s4',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m7-p3',
    title: 'Extended FSM Non-Blocking Tick Counter',
    shortTag: 'FSM Tick Count',
    lesson: {
      plainEnglish: 'An Extended FSM avoids blocking delay() by counting periodic timer ticks: N_ticks = T_state / T_tick.',
      formula: 'N_ticks = T_state / T_tick',
      symbolGlossary: [
        { symbol: 'T_state', meaning: 'Desired state hold duration (ms)' },
        { symbol: 'T_tick', meaning: 'Periodic non-blocking FSM poll interval (ms)' },
      ],
      workedExample: '900 ms state on a 50 ms tick → 900 / 50 = 18 ticks.',
      examTrap: 'Match units (both in ms) before dividing T_state / T_tick.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 109 + tier * 11);
      const tTick = rng.pick([10, 20, 25, 50]);
      const expected = rng.pick([12, 15, 18, 20, 24, 30]);
      const tState = tTick * expected;
      return buildTieredMpProblem({
        rng,
        seed,
        tier,
        conceptId: 'mp-m7-fsm-ticks',
        stageId: 'mp-cram-s4',
        tag: 'Extended FSM',
        prompt: `A non-blocking Extended FSM executes every T_tick = ${tTick} ms. How many ticks must elapse in a state to hold an output ON for exactly T_state = ${tState} ms?`,
        expected,
        tolerance: 0.01,
        numericPlaceholder: 'e.g. 18',
        numericUnit: 'ticks',
        canonicalAnswer: `${expected} ticks`,
        distractors: [
          { label: `${expected + 1} ticks`, diagnosticBug: 'Off by 1 tick: N_ticks = T_state / T_tick.' },
          { label: `${Math.max(2, Math.round(expected / 2))} ticks`, diagnosticBug: 'Halved the tick count; check T_state / T_tick.' },
          { label: `${expected * 2} ticks`, diagnosticBug: 'Doubled the tick count; check T_tick scaling.' },
        ],
        stepByStepSolution: [
          `Confirm both durations use matching units: T_state = ${tState} ms, T_tick = ${tTick} ms.`,
          `Divide N_ticks = ${tState} / ${tTick} = ${expected} ticks.`,
        ],
        why: 'Extended FSM counters let one CPU loop track long delays without freezing other tasks via delay().',
      });
    },
  },
  {
    conceptId: 'mp-m8-rtos-lcm3',
    stageId: 'mp-cram-s5',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m8-p2',
    title: '3-Task FreeRTOS Hyperperiod (LCM)',
    shortTag: 'RTOS Hyperperiod',
    lesson: {
      plainEnglish: 'A periodic multi-task RTOS schedule repeats identically every hyperperiod H = LCM(T_1, T_2, T_3).',
      formula: 'H = \\operatorname{LCM}(T_1, T_2, T_3)',
      symbolGlossary: [
        { symbol: 'H', meaning: 'Hyperperiod — least common multiple of all task periods' },
        { symbol: 'Mutex', meaning: 'Mutual-exclusion lock with priority inheritance for shared peripherals' },
      ],
      workedExample: 'LCM(4, 6, 10) = 60 ms.',
      examTrap: 'Hyperperiod is the LEAST common multiple, never the raw product T_1 × T_2 × T_3.',
    },
    generate: (seed, tier) => {
      const rng = createSeededRng(seed * 113 + tier * 17);
      const triples: readonly (readonly [number, number, number])[] = [
        [4, 6, 10],
        [4, 6, 8],
        [6, 8, 12],
        [5, 10, 15],
        [4, 10, 15],
      ];
      const [t1, t2, t3] = rng.pick(triples);
      const expected = lcm(lcm(t1, t2), t3);
      const sumT = t1 + t2 + t3;
      const prodT = t1 * t2 * t3;
      const pairLcm = lcm(t1, t2) === expected ? expected * 2 : lcm(t1, t2);
      return buildTieredMpProblem({
        rng,
        seed,
        tier,
        conceptId: 'mp-m8-rtos-lcm3',
        stageId: 'mp-cram-s5',
        tag: 'RTOS Hyperperiod',
        prompt: `Three periodic FreeRTOS tasks have release periods T₁ = ${t1} ms, T₂ = ${t2} ms, and T₃ = ${t3} ms. Compute the schedule hyperperiod H = LCM(T₁, T₂, T₃) in milliseconds.`,
        expected,
        tolerance: 0.01,
        numericPlaceholder: 'e.g. 60',
        numericUnit: 'ms',
        canonicalAnswer: `${expected} ms`,
        distractors: [
          { label: `${prodT} ms`, diagnosticBug: 'Multiplied T₁ × T₂ × T₃ instead of computing the Least Common Multiple.' },
          { label: `${sumT} ms`, diagnosticBug: 'Summed the periods T₁ + T₂ + T₃ instead of taking LCM.' },
          { label: `${pairLcm} ms`, diagnosticBug: 'Only matched two of the three periods instead of all three.' },
        ],
        stepByStepSolution: [
          `LCM(${t1}, ${t2}) = ${lcm(t1, t2)} ms`,
          `H = LCM(${lcm(t1, t2)}, ${t3}) = ${expected} ms`,
        ],
        why: 'All three tasks realign simultaneously every H = LCM(T₁, T₂, T₃) milliseconds.',
      });
    },
  },
];
