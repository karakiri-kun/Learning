import type { CramDifficultyTier } from '../cramBktMastery.ts';
import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const MICROPROCESSOR_BLUEPRINT_GENERATORS: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'mp-m3-divider-10v',
    stageId: 'mp-cram-s2',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m3-p5',
    title: '10 V → 3.3 V Digital Input Divider Sizing',
    shortTag: '10V Divider',
    lesson: {
      plainEnglish:
        'Scale high-voltage 10 V sensors down into safe 0–3.3 V ESP32 GPIO logic via V_in = V_src · R₂ / (R₁ + R₂).',
      formula: 'V_in = V_src · R₂ / (R₁ + R₂)',
      symbolGlossary: [
        { symbol: 'R₁', meaning: 'Top resistor connected to the 10 V sensor output' },
        { symbol: 'R₂', meaning: 'Bottom resistor from GPIO pin to GND' },
      ],
      workedExample: 'V_src = 10 V, R₁ = 22 kΩ, R₂ = 10 kΩ ⇒ V_in = 10 × 10 / 32 = 3.125 V.',
      examTrap: 'Never swap R₁ and R₂ or exceed 3.3 V abs max on ESP32 GPIO input pins.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed * 37 + tier * 11);
      const vSrc = rng.pick([9, 10, 12]);
      const r2 = rng.pick([10, 12, 15]);
      const r1 = rng.pick([22, 27, 33, 39]);
      const vIn = roundTo((vSrc * r2) / (r1 + r2), 2);
      const swapped = roundTo((vSrc * r1) / (r1 + r2), 2);
      const prompt = `A ${vSrc} V digital sensor feeds ESP32 GPIO through divider R₁ = ${r1} kΩ (top) and R₂ = ${r2} kΩ (to GND). Compute GPIO input voltage V_in (in V).`;
      const steps = [
        `Apply resistive divider ratio: V_in = ${vSrc} × ${r2} / (${r1} + ${r2}).`,
        `Evaluate: V_in = ${vSrc * r2} / ${r1 + r2} = ${vIn} V.`,
      ];
      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Solve · Divider',
          prompt,
          expectedNumeric: vIn,
          tolerance: 0.05,
          numericPlaceholder: 'Enter voltage in V',
          numericUnit: 'V',
          canonicalAnswer: `${vIn} V`,
          stepByStepSolution: steps,
          why: `V_in = ${vSrc} · ${r2}/(${r1}+${r2}) = ${vIn} V.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${vIn} V`, isCorrect: true },
        { label: `${swapped} V`, isCorrect: false, diagnosticBug: 'Swapped R₁ and R₂ in the numerator — that exceeds 3.3 V!' },
        { label: `${roundTo((vSrc * r2) / r1, 2)} V`, isCorrect: false, diagnosticBug: 'Divided by R₁ instead of total series resistance (R₁ + R₂).' },
        { label: `${roundTo(vIn / 2, 2)} V`, isCorrect: false, diagnosticBug: 'Halved the divider ratio.' },
      ]);
      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: 'Input Divider',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${vIn} V`,
        stepByStepSolution: steps,
        why: `V_in = ${vIn} V.`,
      };
    },
  },
  {
    conceptId: 'mp-m4-adc-atten',
    stageId: 'mp-cram-s2',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m4-p4',
    title: 'ESP32 ADC Bit-Width & Attenuation Resolution',
    shortTag: 'ADC Atten',
    lesson: {
      plainEnglish:
        'ESP32 software selects ADC bit width (9–12 bits) and input attenuation (0–11 dB) to match sensor span V_span.',
      formula: 'Q = V_span / 2^M',
      symbolGlossary: [
        { symbol: 'M', meaning: 'Software-configured ADC bit width (9..12 bits on ESP32)' },
        { symbol: 'V_span', meaning: 'Attenuator effective full-scale voltage in mV' },
      ],
      workedExample: 'M = 10 bits, 11 dB span = 3100 mV ⇒ Q = 3100 / 1024 = 3.03 mV/LSB.',
      examTrap: 'Leaving 0 dB attenuation (~1100 mV ceiling) clips any 2.5–3.0 V sensor at max code!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed * 41 + tier * 13);
      const bits = rng.pick([9, 10, 11, 12]);
      const spanMv = rng.pick([1100, 1500, 2200, 3100]);
      const levels = 2 ** bits;
      const qMv = roundTo(spanMv / levels, 3);
      const prompt = `ESP32 software configures ADC width M = ${bits} bits and full-scale span ${spanMv} mV via attenuation. Compute step Q in mV/LSB.`;
      const steps = [
        `Levels = 2^${bits} = ${levels}.`,
        `Q = ${spanMv} / ${levels} = ${qMv} mV/LSB.`,
      ];
      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Compute · ADC Q',
          prompt,
          expectedNumeric: qMv,
          tolerance: 0.02,
          numericPlaceholder: 'Enter mV value',
          numericUnit: 'mV',
          canonicalAnswer: `${qMv} mV`,
          stepByStepSolution: steps,
          why: `Q = ${spanMv} / 2^${bits} = ${qMv} mV.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${qMv} mV`, isCorrect: true },
        { label: `${roundTo(spanMv / bits, 3)} mV`, isCorrect: false, diagnosticBug: 'Divided by bit count M instead of 2^M levels.' },
        { label: `${roundTo(qMv * 2, 3)} mV`, isCorrect: false, diagnosticBug: 'Off by 1 bit width (divided by 2^(M−1)).' },
        { label: `${roundTo(spanMv / (levels - 1), 3)} mV`, isCorrect: false, diagnosticBug: 'Standard step uses 2^M quantization bins.' },
      ]);
      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: 'ADC Attenuation',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${qMv} mV`,
        stepByStepSolution: steps,
        why: `Q = ${qMv} mV/LSB.`,
      };
    },
  },
  {
    conceptId: 'mp-m6-rs485-i2c',
    stageId: 'mp-cram-s3',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m6-p4',
    title: 'RS-485 Differential Bus & I²C Level Shifting',
    shortTag: 'RS-485 & I²C',
    lesson: {
      plainEnglish:
        'Pick BSS138 MOSFET bidirectional shifters for 3.3 V ↔ 5 V open-drain I²C, and differential RS-485 for long noisy runs.',
      formula: 'I²C: MOSFET Bidir Shifter  |  Long Industrial: RS-485 (A/B + DE/RE)',
      symbolGlossary: [
        { symbol: 'BSS138', meaning: 'N-MOSFET stage passing LOW pulses in both directions on I²C SDA/SCL' },
        { symbol: 'V_A − V_B', meaning: 'Differential twisted-pair RS-485 signal canceling common noise' },
      ],
      workedExample: '150 m noisy factory bus between 8 nodes ⇒ differential RS-485 over twisted pair.',
      examTrap: 'Using a 1-way resistive divider on bidirectional open-drain I²C SDA breaks ACK/slave replies.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed * 47 + tier * 19);
      const distM = rng.pick([80, 120, 200, 300]);
      const vSlave = rng.pick([5.0, 5.5]);
      const useRs485 = seed % 2 === 0;
      const prompt = useRs485
        ? `An ESP32 node must exchange half-duplex sensor packets across a ${distM} m factory cable with heavy motor noise. Which physical bus + interface handles this reliably?`
        : `An ESP32 (3.3 V) must read/write bidirectional open-drain I²C SDA/SCL with a local ${vSlave} V OLED module. Which voltage converter is required?`;
      const correct = useRs485
        ? 'Differential half-duplex RS-485 transceiver (A/B twisted pair + DE/RE)'
        : `Bidirectional N-MOSFET (BSS138) level shifter with 3.3 V & ${vSlave} V pull-ups`;
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: correct, isCorrect: true },
        {
          label: `One-way resistive voltage divider between ESP32 and ${distM} m bus`,
          isCorrect: false,
          diagnosticBug: 'One-way resistor dividers break bidirectional I²C and offer zero noise immunity over long cables.',
        },
        {
          label: `Unshifted 3.3 V GPIO tied straight to ${vSlave} V / ${distM} m wires`,
          isCorrect: false,
          diagnosticBug: 'Single-ended GPIO attenuates over long runs and risks over-voltage damage.',
        },
        {
          label: `Bare SPI bus over ${distM} m unshielded ribbon cable without CS/transceivers`,
          isCorrect: false,
          diagnosticBug: 'High-speed single-ended SPI fails quickly past a few meters due to capacitance and crosstalk.',
        },
      ]);
      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: useRs485 ? 'RS-485 Bus' : 'I²C Level Shift',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: correct,
        stepByStepSolution: [
          useRs485
            ? `Single-ended UART/I²C fails across ${distM} m of inductive factory noise.`
            : `I²C SDA requires bidirectional LOW/HIGH transitions between 3.3 V and ${vSlave} V rails.`,
          `Select: ${correct}.`,
        ],
        why: useRs485
          ? 'Differential A/B signaling cancels common-mode noise across long cables.'
          : 'A MOSFET level shifter preserves bidirectional open-drain signaling safely.',
      };
    },
  },
  {
    conceptId: 'mp-m9-ulp-sleep',
    stageId: 'mp-cram-s4',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m9-p2',
    title: 'ESP32 ULP Deep-Sleep Average Current (I_avg)',
    shortTag: 'ULP Sleep',
    lesson: {
      plainEnglish:
        'Weight active Wi-Fi TX current and microamp ULP deep-sleep current by their exact time fractions over one cycle.',
      formula: 'I_avg = (I_active·t_active + I_sleep·t_sleep) / (t_active + t_sleep)',
      symbolGlossary: [
        { symbol: 'I_active', meaning: 'Burst Wi-Fi/CPU active current during wake window (mA)' },
        { symbol: 'I_sleep', meaning: 'ULP RTC deep-sleep draw (typically ~0.10–0.20 mA)' },
      ],
      workedExample: '120 mA for 1 s, 0.15 mA for 59 s ⇒ (120 + 8.85)/60 = 2.15 mA.',
      examTrap: 'Never compute unweighted (I_active + I_sleep)/2 — weight by t_active and t_sleep!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed * 59 + tier * 23);
      const iAct = rng.pick([100, 120, 150, 160]);
      const tAct = rng.pick([1, 2]);
      const total = rng.pick([40, 60, 100]);
      const tSlp = total - tAct;
      const iSlp = rng.pick([0.1, 0.15, 0.2]);
      const iAvg = roundTo((iAct * tAct + iSlp * tSlp) / total, 2);
      const prompt = `An ESP32 wakes for ${tAct} s at I_active = ${iAct} mA and sleeps in ULP mode for ${tSlp} s at ${iSlp} mA (${total} s cycle). Compute average current I_avg in mA.`;
      const steps = [
        `Total charge Q_cycle = (${iAct} × ${tAct}) + (${iSlp} × ${tSlp}) = ${roundTo(iAct * tAct + iSlp * tSlp, 2)} mA·s.`,
        `I_avg = Q_cycle / ${total} s = ${iAvg} mA.`,
      ];
      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Solve · ULP Duty',
          prompt,
          expectedNumeric: iAvg,
          tolerance: 0.04,
          numericPlaceholder: 'Enter current in mA',
          numericUnit: 'mA',
          canonicalAnswer: `${iAvg} mA`,
          stepByStepSolution: steps,
          why: `Weighted cycle average gives ${iAvg} mA.`,
        };
      }
      const unweighted = roundTo((iAct + iSlp) / 2, 2);
      const noSleep = roundTo((iAct * tAct) / total, 2);
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${iAvg} mA`, isCorrect: true },
        { label: `${unweighted} mA`, isCorrect: false, diagnosticBug: 'Forgot to weight currents by active vs. sleep time!' },
        { label: `${roundTo(iAvg * 2, 2)} mA`, isCorrect: false, diagnosticBug: 'Check cycle divisor (t_active + t_sleep).' },
        { label: `${noSleep !== iAvg ? noSleep : roundTo(iAvg + 0.5, 2)} mA`, isCorrect: false, diagnosticBug: 'Omitted ULP deep-sleep current contribution.' },
      ]);
      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: 'ULP Deep Sleep',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${iAvg} mA`,
        stepByStepSolution: steps,
        why: `I_avg = ${iAvg} mA.`,
      };
    },
  },
  {
    conceptId: 'mp-m9-wifi-iot-arch',
    stageId: 'mp-cram-s5',
    courseId: 'microprocessor',
    relatedItemId: 'mp-m9-p1',
    title: 'ESP32 Wireless Mode (STA/AP/BLE) & ISR Handoff',
    shortTag: 'Wi-Fi / IoT Arch',
    lesson: {
      plainEnglish:
        'Use AP for local setup, NVS Flash for persistent credentials, STA for HTTP Client uploads, and FreeRTOS queues between ISRs and Wi-Fi.',
      formula: 'ISR (xQueueSendFromISR) → Core 0 Wi-Fi/HTTP Task  |  User Config → NVS Flash',
      symbolGlossary: [
        { symbol: 'STA vs AP', meaning: 'Station connects to router; Access Point hosts own local SSID' },
        { symbol: 'xQueueSendFromISR', meaning: 'Non-blocking ISR-safe push decoupling interrupts from TCP' },
      ],
      workedExample: 'Phone setup → AP + NVS save → switch to STA + HTTP POST telemetry.',
      examTrap: 'Calling Wi-Fi/HTTP POST directly inside an ISR blocks interrupts and triggers Watchdog panic.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed * 61 + tier * 29);
      const periodSec = rng.pick([10, 30, 60]);
      const sensor = rng.pick(['vibration spike', 'door alarm', 'gas threshold', 'water flow pulse']);
      const prompt = `An ESP32 detects a ${sensor} via hardware GPIO ISR and uploads JSON every ${periodSec} s over a router using user-configured credentials. Which firmware architecture is safe?`;
      const correct = 'GPIO ISR pushes event via xQueueSendFromISR → Core 0 STA HTTP task + AP/NVS config';
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: correct, isCorrect: true },
        {
          label: `Call HTTP Client POST directly inside the GPIO ISR while saving credentials in SRAM`,
          isCorrect: false,
          diagnosticBug: 'Blocking TCP/HTTP inside an ISR triggers WDT panic and SRAM loses config on reboot.',
        },
        {
          label: `Run AP-only forever without STA and disable FreeRTOS timers`,
          isCorrect: false,
          diagnosticBug: 'AP-only cannot reach an external router without STA uplink.',
        },
        {
          label: `Poll HTTP sockets inside a busy-wait while(1) delay(${periodSec * 1000}) on Core 0`,
          isCorrect: false,
          diagnosticBug: 'Blocking delay stalls all other tasks and wastes power.',
        },
      ]);
      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: 'IoT Architecture',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: correct,
        stepByStepSolution: [
          'Keep the GPIO ISR non-blocking using xQueueSendFromISR() to notify a network task.',
          'Provision credentials via AP + NVS Flash, upload via STA HTTP Client on Core 0.',
        ],
        why: 'Decoupling ISRs from Wi-Fi via Queues + NVS persistence guarantees stability and reboot survival.',
      };
    },
  },
];
