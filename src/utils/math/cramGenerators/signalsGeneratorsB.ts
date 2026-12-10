import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const SIGNALS_GENERATORS_B: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'sns-s3-nyquist',
    stageId: 'sns-cram-s3',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m6-p1',
    title: 'Nyquist Sampling Rate & Aliasing',
    shortTag: 'Nyquist & Aliasing',
    lesson: {
      plainEnglish:
        'To capture a signal whose fastest frequency is f_max without high pitches folding into fake low pitches (aliasing), you MUST sample strictly faster than TWICE f_max: f_s > 2·f_max! More ADC bits ONLY reduces vertical rounding noise — it NEVER fixes aliasing!',
      formula: 'f_s > 2 · f_max   (Nyquist Rate = 2 · f_max)',
      symbolGlossary: [
        { symbol: 'f_max', meaning: 'Highest frequency component present in the analog signal.' },
        { symbol: 'f_s', meaning: 'Sampling snapshots per second (Hz).' },
      ],
      workedExample:
        'Audio up to 20 kHz → Nyquist rate = 2 × 20 = 40 kHz (so CDs sample at 44.1 kHz).',
      examTrap: 'Forgetting the factor of 2, or thinking upgrading from 12-bit to 24-bit ADC removes aliasing!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const fMax = rng.pick([120, 250, 400, 1500, 4000, 8000, 15000]);
      const nyq = 2 * fMax;
      const prompt = `A sensor signal contains frequencies up to f_max = ${fMax} Hz. What is the Nyquist minimum sampling rate f_s (in Hz) needed to avoid aliasing?`;
      const steps = [
        `Nyquist theorem requires f_s > 2 · f_max.`,
        `Compute 2 × ${fMax} Hz = ${nyq} Hz.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Nyquist Rate',
          prompt: `${prompt} Enter the Nyquist rate in Hz.`,
          expectedNumeric: nyq,
          tolerance: 0.5,
          numericPlaceholder: 'e.g., 800',
          numericUnit: 'Hz',
          canonicalAnswer: `${nyq} Hz`,
          stepByStepSolution: steps,
          why: `f_s > 2 × ${fMax} = ${nyq} Hz.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `Strictly above ${nyq} Hz (= 2 × ${fMax} Hz)`, isCorrect: true },
        {
          label: `Strictly above ${fMax} Hz (= f_max)`,
          isCorrect: false,
          diagnosticBug: `Sampling at f_max only grabs 1 snapshot per cycle — you need > 2 snapshots per cycle (${nyq} Hz)!`,
        },
        {
          label: `Strictly above ${fMax / 2} Hz (= f_max / 2)`,
          isCorrect: false,
          diagnosticBug: `Multiply f_max by 2 (not divide by 2): 2 × ${fMax} = ${nyq} Hz!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Nyquist' : 'Applied Variation · Nyquist',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${nyq} Hz`,
        stepByStepSolution: steps,
        why: `Nyquist rate = 2 · f_max = ${nyq} Hz.`,
      };
    },
  },

  {
    conceptId: 'sns-s3-fvt',
    stageId: 'sns-cram-s3',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m7-p2',
    title: 'Laplace Final Value Theorem (Legal Check + Value)',
    shortTag: 'Laplace FVT',
    lesson: {
      plainEnglish:
        'To find what a signal x(t) settles to as t → ∞ from its Laplace transform X(s), multiply by s and plug s = 0: lim_{s→0} s·X(s). CRITICAL GATE: First check EVERY pole of s·X(s)! If ANY pole sits in the right half-plane (Re ≥ 0, like s = +2 or s = ±j3), the signal never settles and FVT is ILLEGAL!',
      formula: 'x(∞) = lim_{s→0} s·X(s)   ONLY IF all poles of s·X(s) have Re(s) < 0',
      symbolGlossary: [
        { symbol: 's·X(s)', meaning: 'Multiply X(s) by s first to cancel the 1/s step pole.' },
        { symbol: 'Re(s) < 0', meaning: 'Mandatory precondition: every remaining pole must strictly decay!' },
      ],
      workedExample:
        'X(s) = 12 / (s(s + 4)) → s·X(s) = 12/(s + 4), pole s = −4 < 0 (legal!) → plug s = 0 ⇒ 12/4 = 3.',
      examTrap: 'Blindly plugging s = 0 into s/(s² + 9) or s/(s − 2) and getting a fake "0" when the signal oscillates or explodes!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const isIllegal = tier === 2 && rng.next() < 0.45;
      if (isIllegal) {
        const w = rng.pick([2, 3, 4, 5]);
        const prompt = `A signal has X(s) = 1 / (s² + ${w * w}) (poles at s = ±j${w}). What happens if you apply the Final Value Theorem lim_{s→0} s·X(s)?`;
        const { choices, correctChoiceId } = buildShuffledChoices(rng, [
          {
            label: `FVT is ILLEGAL — poles s = ±j${w} sit on the jω-axis (it oscillates forever and never settles!)`,
            isCorrect: true,
          },
          {
            label: `It correctly proves x(∞) = 0`,
            isCorrect: false,
            diagnosticBug: `Trap! Plugging s = 0 falsely yields 0, but sin(${w}t)/${w} oscillates forever!`,
          },
          {
            label: `It proves x(∞) = 1/${w * w}`,
            isCorrect: false,
            diagnosticBug: `Never apply FVT unless ALL poles of s·X(s) satisfy strictly Re(s) < 0!`,
          },
        ]);
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'choice',
          tag: 'Applied Trap · Illegal FVT',
          prompt,
          choices,
          correctChoiceId,
          canonicalAnswer: 'FVT is illegal (jω poles)',
          stepByStepSolution: [
            `Check poles of s·X(s) = s / (s² + ${w * w}): poles are at s = ±j${w} (Re(s) = 0).`,
            `Since Re(s) is NOT strictly < 0, the signal oscillates forever → FVT does NOT apply!`,
          ],
          why: `Poles at ±j${w} have Re(s) = 0, so FVT is illegal.`,
        };
      }

      const p1 = rng.pick([2, 3, 4, 5]);
      const ans = rng.pick([2, 3, 4, 5, 6]);
      const num = p1 * ans;
      const prompt = `A stable circuit step response has X(s) = ${num} / (s(s + ${p1})). Verify legality, then compute its steady-state value x(∞).`;
      const steps = [
        `Multiply by s: s·X(s) = ${num} / (s + ${p1}).`,
        `Remaining pole is s = −${p1} < 0 (strictly in LHP → FVT is LEGAL!).`,
        `Plug s = 0: x(∞) = ${num} / (0 + ${p1}) = ${ans}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Laplace FVT',
          prompt: `${prompt} Enter x(∞).`,
          expectedNumeric: ans,
          tolerance: 0.02,
          numericPlaceholder: 'e.g., 3',
          canonicalAnswer: `${ans}`,
          stepByStepSolution: steps,
          why: `Pole −${p1} < 0 is legal → lim_{s→0} ${num}/(s + ${p1}) = ${ans}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${ans} (= ${num} / ${p1}, legal because pole s = −${p1} < 0)`, isCorrect: true },
        {
          label: `${num} (forgot to divide by ${p1})`,
          isCorrect: false,
          diagnosticBug: `Setting s = 0 leaves (0 + ${p1}) = ${p1} in the denominator: ${num}/${p1} = ${ans}!`,
        },
        {
          label: `0`,
          isCorrect: false,
          diagnosticBug: `The s in s·X(s) cancels the 1/s factor in the denominator, leaving ${num}/${p1} = ${ans}!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Laplace FVT' : 'Applied Variation · Laplace FVT',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${ans}`,
        stepByStepSolution: steps,
        why: `s·X(s) = ${num}/(s + ${p1}) at s = 0 gives ${ans}.`,
      };
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 4: Fourier Spectra, Bode Roll-Off & FFT Zero-Padding
  // ═══════════════════════════════════════════════════════════════════════════
  {
    conceptId: 'sns-s4-bode-slope',
    stageId: 'sns-cram-s4',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m9-p4',
    title: 'Bode Decade Roll-Off (−20n dB/dec)',
    shortTag: 'Bode Roll-Off',
    lesson: {
      plainEnglish:
        'Each 10× jump in frequency (a "decade") above an n-th order low-pass cutoff ω_c drops gain by −20n dB! So a 1st-order filter drops −20 dB/decade, and a 2nd-order filter drops −40 dB/decade. Remember: −3 dB cutoff means HALF power = 1/√2 ≈ 0.707 amplitude!',
      formula: 'Attenuation ≈ −20 · order · log₁₀(ω / ω_c) dB',
      symbolGlossary: [
        { symbol: 'Decade', meaning: 'Every factor of 10× in frequency (10 → 100 → 1,000).' },
        { symbol: '−20 dB/dec', meaning: 'Slope per single real pole (10× smaller amplitude per decade).' },
      ],
      workedExample:
        '1st-order cutoff ω_c = 10 rad/s evaluated at 1,000 rad/s (2 decades up) → 2 × (−20) = −40 dB.',
      examTrap: 'Using −3 dB as 0.50 amplitude (0.50 is HALF POWER = 0.707 amplitude!), or miscounting decades!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const order = rng.pick([1, 2]);
      const decades = rng.pick([1, 2, 3]);
      const wc = rng.pick([10, 20, 50, 100]);
      const w = wc * Math.pow(10, decades);
      const db = -20 * order * decades;

      const prompt = `A ${order === 1 ? '1st' : '2nd'}-order low-pass filter has cutoff ω_c = ${wc} rad/s (rolling off at ${-20 * order} dB/decade above cutoff). Roughly how many dB does it attenuate a tone at ω = ${w} rad/s?`;
      const steps = [
        `Count decades above cutoff: ${w} / ${wc} = 10^${decades} → ${decades} decade${decades > 1 ? 's' : ''}.`,
        `Multiply by slope (${-20 * order} dB/dec): ${decades} × (${-20 * order}) = ${db} dB.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Bode dB',
          prompt: `${prompt} Enter the dB value (include minus sign, e.g., -40).`,
          expectedNumeric: db,
          tolerance: 0.5,
          numericPlaceholder: 'e.g., -40',
          numericUnit: 'dB',
          canonicalAnswer: `${db} dB`,
          stepByStepSolution: steps,
          why: `${decades} decade(s) × (${-20 * order} dB/dec) = ${db} dB.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${db} dB (${decades} decade${decades > 1 ? 's' : ''} × ${-20 * order} dB/dec)`, isCorrect: true },
        {
          label: `${-20 * order} dB (only 1 decade)`,
          isCorrect: false,
          diagnosticBug: `${w} / ${wc} = 10^${decades} is ${decades} decades, not 1!`,
        },
        {
          label: `${db / 2} dB (used −10 dB/dec instead of −20 dB/dec)`,
          isCorrect: false,
          diagnosticBug: `Voltage/amplitude Bode plots use 20·log₁₀ (so −20 dB/dec per pole)!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Bode Slope' : 'Applied Variation · Bode Slope',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${db} dB`,
        stepByStepSolution: steps,
        why: `${decades} decades × (${-20 * order} dB/dec) = ${db} dB.`,
      };
    },
  },

  {
    conceptId: 'sns-s4-fft-pad',
    stageId: 'sns-cram-s4',
    courseId: 'signals-systems',
    relatedItemId: 'sns-m11-p5',
    title: 'FFT Zero-Padding Length (L + M − 1)',
    shortTag: 'FFT Zero-Pad',
    lesson: {
      plainEnglish:
        'Multiplying two N-point FFTs computes CIRCULAR convolution (wrap-around!). To make it match exact LINEAR convolution of a length-L signal and length-M filter with zero wrap-around corruption, pad both inputs with zeros to at least N ≥ L + M − 1!',
      formula: 'N_min = L + M − 1',
      symbolGlossary: [
        { symbol: 'L, M', meaning: 'Sample lengths of signal x[n] and FIR filter h[n].' },
        { symbol: 'L + M − 1', meaning: 'Smallest FFT size N with zero circular wrap-around.' },
      ],
      workedExample:
        'L = 8 and M = 5 → N_min = 8 + 5 − 1 = 12 (or 16 for Radix-2 FFT).',
      examTrap: 'Using N = max(L, M), which causes the tail of the convolution to wrap around and corrupt the beginning!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const L = rng.int(6, 20);
      const M = rng.int(4, 12);
      const ans = L + M - 1;
      const prompt = `You want exact linear convolution of a length-${L} signal and length-${M} FIR filter using FFT multiplication. What is the minimum FFT size N that prevents circular wrap-around?`;
      const steps = [
        `Linear convolution spans L + M − 1 samples.`,
        `N_min = ${L} + ${M} − 1 = ${ans}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · FFT Zero-Pad',
          prompt: `${prompt} Enter N_min.`,
          expectedNumeric: ans,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 12',
          canonicalAnswer: `N = ${ans}`,
          stepByStepSolution: steps,
          why: `N ≥ L + M − 1 = ${L} + ${M} − 1 = ${ans}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `N = ${ans} (= ${L} + ${M} − 1)`, isCorrect: true },
        {
          label: `N = ${Math.max(L, M)} (length of longer sequence)`,
          isCorrect: false,
          diagnosticBug: `Using ${Math.max(L, M)} causes ${Math.min(L, M) - 1} tail samples to wrap around and corrupt the start!`,
        },
        {
          label: `N = ${L + M} (= ${L} + ${M})`,
          isCorrect: false,
          diagnosticBug: `Exact minimum is L + M − 1 = ${ans}!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · FFT Zero-Pad' : 'Applied Variation · FFT Zero-Pad',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `N = ${ans}`,
        stepByStepSolution: steps,
        why: `Zero-pad to at least ${L} + ${M} − 1 = ${ans}.`,
      };
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 5: Exam-Day Synthesis (CTFT Area Moment & FFT Speedup)
  // ═══════════════════════════════════════════════════════════════════════════
];
