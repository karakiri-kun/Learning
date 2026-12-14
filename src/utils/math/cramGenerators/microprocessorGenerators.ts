import type { CramDifficultyTier } from '../cramBktMastery.ts';
import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type GeneratedDrillProblem,
  type ProceduralConceptFamily,
  type SeededRng,
} from './types.ts';
import { MICROPROCESSOR_GENERATORS_ADVANCED } from './microprocessorGeneratorsAdvanced.ts';
import { MICROPROCESSOR_GENERATORS_EXPANDED } from './microprocessorGeneratorsExpanded.ts';

export function buildTieredMpProblem(args: {
  readonly rng: SeededRng;
  readonly seed: number;
  readonly tier: CramDifficultyTier;
  readonly conceptId: string;
  readonly stageId: string;
  readonly tag: string;
  readonly prompt: string;
  readonly expected: number;
  readonly tolerance: number;
  readonly numericPlaceholder: string;
  readonly numericUnit?: string;
  readonly canonicalAnswer: string;
  readonly distractors: readonly { readonly label: string; readonly diagnosticBug: string }[];
  readonly stepByStepSolution: readonly string[];
  readonly why: string;
}): GeneratedDrillProblem {
  if (args.tier === 3) {
    return {
      seed: args.seed,
      conceptId: args.conceptId,
      stageId: args.stageId,
      tier: args.tier,
      inputMode: 'numeric',
      tag: args.tag,
      prompt: args.prompt,
      expectedNumeric: args.expected,
      tolerance: args.tolerance,
      numericPlaceholder: args.numericPlaceholder,
      numericUnit: args.numericUnit,
      canonicalAnswer: args.canonicalAnswer,
      stepByStepSolution: args.stepByStepSolution,
      why: args.why,
    };
  }
  const seen = new Set<string>([args.canonicalAnswer.trim()]);
  const uniqueDistractors: Array<{ label: string; diagnosticBug: string }> = [];
  for (const d of args.distractors) {
    const trimmed = d.label.trim();
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      uniqueDistractors.push({ label: trimmed, diagnosticBug: d.diagnosticBug });
    }
  }
  const { choices, correctChoiceId } = buildShuffledChoices(args.rng, [
    { label: args.canonicalAnswer, isCorrect: true },
    ...uniqueDistractors.slice(0, 3).map((d) => ({
      label: d.label,
      isCorrect: false,
      diagnosticBug: d.diagnosticBug,
    })),
  ]);
  return {
    seed: args.seed,
    conceptId: args.conceptId,
    stageId: args.stageId,
    tier: args.tier,
    inputMode: 'choice',
    tag: args.tag,
    prompt: args.prompt,
    choices,
    correctChoiceId,
    canonicalAnswer: args.canonicalAnswer,
    stepByStepSolution: args.stepByStepSolution,
    why: args.why,
  };
}

const MICROPROCESSOR_GENERATORS_CORE: readonly ProceduralConceptFamily[] = [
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
      return buildTieredMpProblem({
        rng,
        seed,
        tier,
        conceptId: 'mp-m1-addr-space',
        stageId: 'mp-cram-s1',
        tag: 'Address Space',
        prompt: `A byte-addressable microcontroller has a ${k}-bit address bus. How many kibibytes (KiB, 1 KiB = 1024 bytes) can it directly address?`,
        expected,
        tolerance: 0.01,
        numericPlaceholder: 'e.g. 16',
        numericUnit: 'KiB',
        canonicalAnswer: `${expected} KiB`,
        distractors: [
          { label: `${expected * 2} KiB`, diagnosticBug: 'Off by one address bit: 2^(k−10), not 2^(k−9).' },
          { label: `${Math.max(1, expected / 2)} KiB`, diagnosticBug: 'Halved the addressable range; check exponent k − 10.' },
          { label: `${k * 2} KiB`, diagnosticBug: 'Address space grows exponentially (2^k), not linearly with k.' },
        ],
        stepByStepSolution: [
          `Total bytes = 2^${k} = ${2 ** k}`,
          `Divide by 1024 (2^10): 2^(${k} − 10) = 2^${k - 10} = ${expected} KiB`,
        ],
        why: 'Each added address bit doubles the directly addressable memory space.',
      });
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
      return buildTieredMpProblem({
        rng,
        seed,
        tier,
        conceptId: 'mp-m2-bitmask',
        stageId: 'mp-cram-s1',
        tag: 'GPIO Bitmask',
        prompt: `What is the decimal value of the register bitmask (1 << ${a}) | (1 << ${b})?`,
        expected,
        tolerance: 0.01,
        numericPlaceholder: 'e.g. 36',
        canonicalAnswer: `${expected} (${hex})`,
        distractors: [
          { label: `${a + b} (0x${(a + b).toString(16).toUpperCase().padStart(2, '0')})`, diagnosticBug: 'Added pin indices (a + b) instead of bit weights (2^a + 2^b).' },
          { label: `${1 << b} (0x${(1 << b).toString(16).toUpperCase().padStart(2, '0')})`, diagnosticBug: 'Dropped the lower bit (1 << a) when combining with bitwise OR.' },
          { label: `${expected + 1} (0x${(expected + 1).toString(16).toUpperCase().padStart(2, '0')})`, diagnosticBug: 'Off by 1: double-check 2^0 = 1 vs 2^1 = 2.' },
        ],
        stepByStepSolution: [
          `1 << ${a} = 2^${a} = ${1 << a}`,
          `1 << ${b} = 2^${b} = ${1 << b}`,
          `Combine with OR: ${1 << a} + ${1 << b} = ${expected} (${hex})`,
        ],
        why: 'Each pin index k maps to bit weight 2^k inside the hardware register.',
      });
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
      const forgotVf = roundTo(vGpio / (iMa / 1000), 1);
      const forgotMa = roundTo((vGpio - vF) / iMa, 3);
      return buildTieredMpProblem({
        rng,
        seed,
        tier,
        conceptId: 'mp-m3-led-relay',
        stageId: 'mp-cram-s2',
        tag: 'LED Resistor',
        prompt: `An MCU drives an LED with V_GPIO = ${vGpio} V, forward drop V_F = ${vF} V, and desired current I_LED = ${iMa} mA. Compute the required resistor R in ohms (Ω).`,
        expected,
        tolerance: 0.5,
        numericPlaceholder: 'e.g. 100',
        numericUnit: 'Ω',
        canonicalAnswer: `${expected} Ω`,
        distractors: [
          { label: `${forgotVf} Ω`, diagnosticBug: 'Forgot to subtract LED forward drop V_F from V_GPIO before dividing by I_LED.' },
          { label: `${forgotMa} Ω`, diagnosticBug: 'Divided by mA directly without converting milliamps to amps (× 1000).' },
          { label: `${roundTo(expected * 2, 1)} Ω`, diagnosticBug: 'Off by a factor of 2 in current scaling.' },
        ],
        stepByStepSolution: [
          `V_R = ${vGpio} − ${vF} = ${(vGpio - vF).toFixed(1)} V`,
          `R = ${(vGpio - vF).toFixed(1)} / ${(iMa / 1000).toFixed(3)} = ${expected} Ω`,
        ],
        why: 'Ohm’s Law applies to the voltage across the resistor (V_GPIO − V_F), not the full supply.',
      });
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
      const minusOneDenom = roundTo((vRef * code) / maxCode, 4);
      const halfScale = roundTo(expected / 2, 4);
      return buildTieredMpProblem({
        rng,
        seed,
        tier,
        conceptId: 'mp-m4-adc-dac',
        stageId: 'mp-cram-s2',
        tag: 'R-2R DAC',
        prompt: `A ${bits}-bit R-2R Ladder DAC has V_ref = ${vRef} V and receives digital input code D = ${code}. Compute the output voltage V_out (in V).`,
        expected,
        tolerance: 0.01,
        numericPlaceholder: 'e.g. 3.125',
        numericUnit: 'V',
        canonicalAnswer: `${expected} V`,
        distractors: [
          { label: `${minusOneDenom} V`, diagnosticBug: 'Divided by 2^N − 1 instead of 2^N for an ideal R-2R ladder DAC.' },
          { label: `${halfScale} V`, diagnosticBug: 'Shifted the binary weight down by 1 bit (divided by 2^(N+1)).' },
          { label: `${roundTo(vRef - expected, 4)} V`, diagnosticBug: 'Computed the complement (V_ref − V_out) instead of V_out.' },
        ],
        stepByStepSolution: [
          `2^${bits} = ${2 ** bits}`,
          `V_out = ${vRef} × (${code} / ${2 ** bits}) = ${expected} V`,
        ],
        why: 'Each DAC bit contributes a binary-weighted fraction of V_ref summing to V_ref · D / 2^N.',
      });
    },
  },
];

export const MICROPROCESSOR_GENERATORS: readonly ProceduralConceptFamily[] = [
  ...MICROPROCESSOR_GENERATORS_CORE,
  ...MICROPROCESSOR_GENERATORS_ADVANCED,
  ...MICROPROCESSOR_GENERATORS_EXPANDED,
];
