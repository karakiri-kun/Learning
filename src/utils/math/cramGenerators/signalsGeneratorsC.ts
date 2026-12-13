import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const SIGNALS_GENERATORS_C: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'sns-s5-dc-area',
    stageId: 'sns-cram-s5',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m10-p2',
    title: 'CTFT Zero-Frequency Area Shortcut X(j0)',
    shortTag: 'CTFT Area X(j0)',
    lesson: {
      plainEnglish:
        'At zero frequency (ω = 0), the complex wave e^(−j0·t) equals 1 everywhere! So the CTFT value at DC, X(j0), is ALWAYS just the plain geometric AREA under x(t) — rectangle = height × width, triangle = ½ × base × height. Zero integrals required!',
      formula: 'X(j0) = ∫_{-∞}^∞ x(t) dt = Total Area under x(t)',
      symbolGlossary: [
        { symbol: 'X(j0)', meaning: 'DC (zero-frequency) component of the Continuous-Time Fourier Transform.' },
        { symbol: 'x(t)', meaning: 'Time-domain signal whose total signed area equals X(j0).' },
      ],
      workedExample:
        'Triangle pulse with base 6 s and height 5 → X(j0) = ½ × 6 × 5 = 15.',
      examTrap: 'Trying to compute a full sinc(ω) transform when the question only asks for X(j0)!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const isTri = rng.next() < 0.5;
      const base = rng.pick([2, 4, 6, 8, 10]);
      const height = rng.pick([2, 3, 4, 5, 6]);
      const area = isTri ? (base * height) / 2 : base * height;
      const shape = isTri ? 'triangular' : 'rectangular';

      const prompt = `A ${shape} pulse x(t) has total base width ${base} seconds and peak height ${height}. Using the DC area shortcut, what is its CTFT value at zero frequency, X(j0)?`;
      const steps = [
        `At ω = 0, X(j0) = ∫ x(t) dt = plain geometric area under x(t).`,
        isTri
          ? `Triangle area = ½ × base × height = ½ × ${base} × ${height} = ${area}.`
          : `Rectangle area = width × height = ${base} × ${height} = ${area}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · CTFT Area',
          prompt: `${prompt} Enter X(j0).`,
          expectedNumeric: area,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 12',
          canonicalAnswer: `${area}`,
          stepByStepSolution: steps,
          why: `X(j0) = area of ${shape} pulse = ${area}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${area} (= ${isTri ? '½ × ' : ''}${base} × ${height})`, isCorrect: true },
        {
          label: `${isTri ? base * height : (base * height) / 2}`,
          isCorrect: false,
          diagnosticBug: isTri
            ? `Triangle area includes the ½ factor: ½ × ${base} × ${height} = ${area}!`
            : `Rectangle area is full width × height = ${area} (no ½ factor)!`,
        },
        {
          label: `${height} (just peak height)`,
          isCorrect: false,
          diagnosticBug: `X(j0) equals TOTAL AREA (width × height), not just peak height!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · CTFT Area' : 'Applied Variation · CTFT Area',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${area}`,
        stepByStepSolution: steps,
        why: `X(j0) = ∫ x(t) dt = ${area}.`,
      };
    },
  },

  {
    conceptId: 'sns-s5-fft-speedup',
    stageId: 'sns-cram-s5',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m11-p3',
    title: 'Radix-2 FFT Speedup (2N / log₂N)',
    shortTag: 'FFT Speedup',
    lesson: {
      plainEnglish:
        'A brute-force N-point DFT takes 4N² real multiplications, whereas Radix-2 FFT cuts that down to 2N·log₂(N) (each complex multiply = 4 real multiplies, so N² complex → 4N² real; FFT uses (N/2)log₂N complex → 2N·log₂N real). Dividing gives the exact speedup ratio: 2N / log₂(N).',
      formula: 'Speedup = (4N²) / (2N·log₂N) = 2N / log₂(N)',
      symbolGlossary: [
        { symbol: 'N = 2^k', meaning: 'FFT length (power of 2, so log₂N = k).' },
        { symbol: '2N / log₂N', meaning: 'How many times fewer multiplications FFT performs vs direct DFT.' },
      ],
      workedExample:
        'N = 256 (log₂ 256 = 8) → speedup = (2 × 256) / 8 = 512 / 8 = 64× faster!',
      examTrap: 'Using N / log₂N (off by a factor of 2!) or confusing N with log₂N.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const cfg = rng.pick([
        { N: 16, logN: 4 },   // 8x
        { N: 64, logN: 6 },   // 21.3x
        { N: 256, logN: 8 },  // 64x
        { N: 512, logN: 9 },  // 113.8x
        { N: 1024, logN: 10 },// 204.8x
      ]);
      const speedup = roundTo((2 * cfg.N) / cfg.logN, 1);

      const prompt = `At N = ${cfg.N} samples (log₂ ${cfg.N} = ${cfg.logN}), roughly how many times fewer real multiplications does Radix-2 FFT use vs direct DFT (ratio = 2N / log₂N)?`;
      const steps = [
        `Direct DFT: 4N² real multiplies. Radix-2 FFT: 2N·log₂N real multiplies.`,
        `Speedup = 2N / log₂N = (2 × ${cfg.N}) / ${cfg.logN} = ${2 * cfg.N} / ${cfg.logN} = ${speedup}×.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · FFT Speedup',
          prompt: `${prompt} Enter the speedup multiplier (rounded to 1 decimal if needed).`,
          expectedNumeric: speedup,
          tolerance: 0.6,
          numericPlaceholder: 'e.g., 64',
          numericUnit: '×',
          canonicalAnswer: `${speedup}×`,
          stepByStepSolution: steps,
          why: `2 × ${cfg.N} / ${cfg.logN} = ${speedup}× faster.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `~${speedup}× faster (2 × ${cfg.N} ÷ ${cfg.logN})`, isCorrect: true },
        {
          label: `~${roundTo(cfg.N / cfg.logN, 1)}× faster (N ÷ log₂N)`,
          isCorrect: false,
          diagnosticBug: `Direct DFT is 4N² and FFT is 2N·log₂N, so the ratio is 2N / log₂N = ${speedup}×!`,
        },
        {
          label: `~${cfg.N}× faster`,
          isCorrect: false,
          diagnosticBug: `Don't forget to divide by log₂N = ${cfg.logN}!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · FFT Speedup' : 'Applied Variation · FFT Speedup',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${speedup}×`,
        stepByStepSolution: steps,
        why: `2N / log₂N = ${speedup}×.`,
      };
    },
  },
];
