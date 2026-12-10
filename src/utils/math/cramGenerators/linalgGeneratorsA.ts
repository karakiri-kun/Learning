import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const LINALG_GENERATORS_A: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'la-s1-dot-product',
    stageId: 'la-cram-s1',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m1-p2',
    title: 'Dot Product & Angle Sign',
    shortTag: 'Dot Product',
    lesson: {
      plainEnglish:
        'The dot product (inner product) aᵀb multiplies matching slots of two lists and adds them up. Its SIGN immediately tells you geometry: positive (> 0) = arrows point generally the same way (< 90°); zero (= 0) = perpendicular (90°); negative (< 0) = pointing generally opposite (> 90°).',
      formula: 'aᵀb = a₁b₁ + a₂b₂ + … + aₙbₙ = ‖a‖·‖b‖·cos(θ)',
      symbolGlossary: [
        { symbol: 'aᵀb', meaning: 'Sum of slot-by-slot products between vectors a and b.' },
        { symbol: 'aᵀb = 0', meaning: 'Orthogonal (90° right angle).' },
      ],
      workedExample:
        'a = (2, −1, 3), b = (4, 5, 1) → 2(4) + (−1)(5) + 3(1) = 8 − 5 + 3 = +6 (acute angle < 90°).',
      examTrap: 'Dropping a minus sign during multiplication, or confusing orthogonal (aᵀb = 0) with uncorrelated (centered ãᵀb̃ = 0)!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const a = [rng.int(-4, 5), rng.int(-4, 5), rng.int(-3, 4)];
      const b = [rng.int(-4, 5), rng.int(-4, 5), rng.int(-3, 4)];
      const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const absDot = Math.abs(a[0] * b[0]) + Math.abs(a[1] * b[1]) + Math.abs(a[2] * b[2]);
      const angleDesc =
        dot > 0 ? 'acute (< 90°)' : dot < 0 ? 'obtuse (> 90°)' : 'orthogonal (exact 90°)';

      const prompt = `Compute the dot product aᵀb for a = (${a.join(', ')}) and b = (${b.join(', ')}).`;
      const steps = [
        `Multiply matching entries: (${a[0]})(${b[0]}) + (${a[1]})(${b[1]}) + (${a[2]})(${b[2]}).`,
        `= ${a[0] * b[0]} + ${a[1] * b[1]} + ${a[2] * b[2]} = ${dot}.`,
        `Since ${dot} ${dot > 0 ? '> 0' : dot < 0 ? '< 0' : '= 0'}, the angle between a and b is ${angleDesc}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Dot Product',
          prompt: `${prompt} Enter the exact integer (include minus sign if negative).`,
          expectedNumeric: dot,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 6',
          canonicalAnswer: `${dot} (${angleDesc})`,
          stepByStepSolution: steps,
          why: `Slot-by-slot sum gives ${dot} → ${angleDesc}.`,
        };
      }

      const wrong1 = absDot !== dot ? absDot : dot + 4;
      const wrong2 = -dot !== dot && -dot !== wrong1 ? -dot : dot - 3;
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${dot} (${angleDesc})`, isCorrect: true },
        {
          label: `${wrong1} (dropped minus sign / arithmetic slip)`,
          isCorrect: false,
          diagnosticBug: `Check the sign of each product: ${a[0] * b[0]}, ${a[1] * b[1]}, ${a[2] * b[2]} sum to ${dot}.`,
        },
        {
          label: `${wrong2}`,
          isCorrect: false,
          diagnosticBug: `Re-check the sum ${a[0] * b[0]} + (${a[1] * b[1]}) + (${a[2] * b[2]}) = ${dot}.`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Dot Product' : 'Applied Variation · Dot Product',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${dot}`,
        stepByStepSolution: steps,
        why: `aᵀb = ${dot} (${angleDesc}).`,
      };
    },
  },

  {
    conceptId: 'la-s1-rms-pythagoras',
    stageId: 'la-cram-s1',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m3-p1',
    title: 'Pythagorean RMS & Vector Chebyshev',
    shortTag: 'RMS & Chebyshev',
    lesson: {
      plainEnglish:
        'Root-mean-square size rms(x) combines a vector’s flat average (DC offset) and its wiggle around the mean (std) like a right triangle: rms² = avg² + std²! And Vector Chebyshev says the fraction of entries reaching size ≥ a is at most (rms / a)².',
      formula: 'rms(x) = √(avg(x)² + std(x)²)   |   fraction(|xᵢ| ≥ a) ≤ (rms / a)²',
      symbolGlossary: [
        { symbol: 'avg(x)', meaning: 'Average (mean) value of entries in vector x.' },
        { symbol: 'std(x)', meaning: 'RMS wiggle of the centered vector x − avg(x)·1.' },
        { symbol: 'rms(x)', meaning: '‖x‖ / √n — typical magnitude of an entry.' },
      ],
      workedExample:
        'avg(x) = 3 and std(x) = 4 → rms(x) = √(3² + 4²) = 5 (for ANY vector length n!).',
      examTrap: 'Adding avg + std linearly instead of Pythagorean √(avg² + std²), or forgetting to square (rms / a)² in Chebyshev!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const useCheb = tier === 2 && rng.next() < 0.5;
      if (useCheb) {
        const rms = rng.pick([2, 3, 4]);
        const mult = rng.pick([4, 5, 10]);
        const thresh = rms * mult;
        const n = mult * mult * rng.pick([2, 4, 5]);
        const maxCount = Math.round(n / (mult * mult));
        const prompt = `A vector of n = ${n} sensor errors has rms(x) = ${rms}. By Vector Chebyshev, at most how many entries can satisfy |xᵢ| ≥ ${thresh}?`;
        const steps = [
          `Compute ratio rms / threshold = ${rms} / ${thresh} = 1/${mult}.`,
          `Square it: max fraction ≤ (1/${mult})² = 1/${mult * mult}.`,
          `Multiply by n = ${n}: at most ${n} / ${mult * mult} = ${maxCount} entries.`,
        ];
        const { choices, correctChoiceId } = buildShuffledChoices(rng, [
          { label: `At most ${maxCount} entries (fraction ≤ (${rms}/${thresh})² × ${n})`, isCorrect: true },
          {
            label: `At most ${Math.round(n / mult)} entries (using rms/threshold without squaring)`,
            isCorrect: false,
            diagnosticBug: `Chebyshev squares the ratio! Use (${rms}/${thresh})² = 1/${mult * mult}, NOT 1/${mult}.`,
          },
          {
            label: `At most ${Math.round(n / 2)} entries`,
            isCorrect: false,
            diagnosticBug: `Use n · (rms / threshold)² = ${n} / ${mult * mult} = ${maxCount}.`,
          },
        ]);
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'choice',
          tag: 'Applied Variation · Vector Chebyshev',
          prompt,
          choices,
          correctChoiceId,
          canonicalAnswer: `${maxCount}`,
          stepByStepSolution: steps,
          why: `Max count ≤ ${n} · (${rms}/${thresh})² = ${maxCount}.`,
        };
      }

      const triple = rng.pick([
        { a: 3, b: 4, c: 5 },
        { a: 6, b: 8, c: 10 },
        { a: 5, b: 12, c: 13 },
        { a: 8, b: 15, c: 17 },
      ]);
      const prompt = `A signal vector has average avg(x) = ${triple.a} and standard deviation std(x) = ${triple.b}. What is rms(x)?`;
      const steps = [
        `The mean component and centered wiggle are orthogonal (90° apart).`,
        `rms(x) = √(avg² + std²) = √(${triple.a}² + ${triple.b}²) = √${triple.c * triple.c} = ${triple.c}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Pythagorean RMS',
          prompt: `${prompt} Enter rms(x).`,
          expectedNumeric: triple.c,
          tolerance: 0.05,
          numericPlaceholder: 'e.g., 5',
          canonicalAnswer: `${triple.c}`,
          stepByStepSolution: steps,
          why: `√(${triple.a}² + ${triple.b}²) = ${triple.c}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${triple.c} (= √(${triple.a}² + ${triple.b}²))`, isCorrect: true },
        {
          label: `${triple.a + triple.b} (= ${triple.a} + ${triple.b})`,
          isCorrect: false,
          diagnosticBug: `Mean and std combine via Pythagoras (square, add, root), not plain addition!`,
        },
        {
          label: `${triple.c * triple.c} (forgot the square root)`,
          isCorrect: false,
          diagnosticBug: `${triple.c * triple.c} is rms², take √${triple.c * triple.c} = ${triple.c}!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · RMS' : 'Applied Variation · RMS',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${triple.c}`,
        stepByStepSolution: steps,
        why: `rms(x) = √(${triple.a}² + ${triple.b}²) = ${triple.c}.`,
      };
    },
  },

  {
    conceptId: 'la-s1-linear-affine',
    stageId: 'la-cram-s1',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m2-t1',
    title: 'Linear vs Affine Functions',
    shortTag: 'Linear vs Affine',
    lesson: {
      plainEnglish:
        'A strictly LINEAR function f(x) = aᵀx has NO constant offset — plugging in zero MUST output zero: f(0) = 0! Adding any nonzero constant b makes f(x) = aᵀx + b an AFFINE function (still a straight line/plane, just shifted off the origin).',
      formula: 'Linear: f(0) = 0 (aᵀx)   |   Affine: f(0) = b ≠ 0 (aᵀx + b)',
      symbolGlossary: [
        { symbol: 'aᵀx', meaning: 'Strictly linear part (passes through the origin).' },
        { symbol: 'b', meaning: 'Constant offset — any b ≠ 0 makes the map affine, not linear!' },
      ],
      workedExample:
        'F(C) = 1.8·C + 32 has F(0) = 32 ≠ 0 → AFFINE (not strictly linear!).',
      examTrap: 'Calling y = mx + b "linear" on a Linear Algebra exam when b ≠ 0!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const slope = rng.pick([2, 3, 4, 5, 1.8]);
      const offset = rng.pick([0, 0, 5, 12, 32, -4]);
      const isLinear = offset === 0;
      const expr = isLinear
        ? `f(x₁, x₂) = ${slope}x₁ − 2x₂`
        : `f(x₁, x₂) = ${slope}x₁ + 2x₂ ${offset > 0 ? `+ ${offset}` : `− ${Math.abs(offset)}`}`;

      const prompt = `Classify the function ${expr}. Is it strictly LINEAR or AFFINE (and what is f(0, 0))?`;
      const steps = [
        `Plug in the zero vector x = (0, 0): f(0, 0) = ${offset}.`,
        isLinear
          ? `Because f(0, 0) = 0 and it is a pure weighted sum aᵀx, it is strictly LINEAR!`
          : `Because f(0, 0) = ${offset} ≠ 0, the nonzero constant offset makes it AFFINE (NOT strictly linear)!`,
      ];

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        {
          label: isLinear
            ? `Strictly LINEAR — f(0, 0) = 0 with pure weights`
            : `AFFINE (not strictly linear) — because f(0, 0) = ${offset} ≠ 0`,
          isCorrect: true,
        },
        {
          label: isLinear
            ? `AFFINE — because of the minus sign on −2x₂`
            : `Strictly LINEAR — because its graph is a flat plane with power-1 variables`,
          isCorrect: false,
          diagnosticBug: isLinear
            ? `Negative weights are totally linear! Only a nonzero constant offset breaks linearity.`
            : `In Linear Algebra, a constant offset (${offset}) breaks f(0) = 0, making it AFFINE!`,
        },
        {
          label: `Quadratic (nonlinear)`,
          isCorrect: false,
          diagnosticBug: `All variables appear only to the 1st power, so it is linear/affine, not quadratic.`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 3 ? 'Cold Exam Proof · Linear vs Affine' : 'Exam Trap · Linear vs Affine',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: isLinear ? 'Strictly Linear' : 'Affine',
        stepByStepSolution: steps,
        why: `Test f(0) = ${offset}: ${isLinear ? 'zero ⇒ strictly linear' : 'nonzero ⇒ affine'}.`,
      };
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 2: Matrices, Graphs, Convolution & Jacobians
  // ═══════════════════════════════════════════════════════════════════════════
  {
    conceptId: 'la-s2-dirichlet',
    stageId: 'la-cram-s2',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m4-p1',
    title: 'Graph Dirichlet Energy ‖Aᵀv‖²',
    shortTag: 'Dirichlet Energy',
    lesson: {
      plainEnglish:
        'On a graph with potentials v at each node, Aᵀv computes the height drop (v_head − v_tail) across every edge. The Dirichlet Energy ‖Aᵀv‖² sums the SQUARES of every edge drop (no square root!) — measuring how "rough" or bumpy the signal is across the network.',
      formula: 'D(v) = ‖Aᵀv‖² = ∑_{edges (i,j)} (v_j − v_i)²',
      symbolGlossary: [
        { symbol: 'Aᵀv', meaning: 'Vector of potential differences across every edge.' },
        { symbol: '‖Aᵀv‖²', meaning: 'Sum of SQUARED edge differences (0 iff every connected node has the same value!).' },
      ],
      workedExample:
        'Line graph 1 → 2 → 3 with v = (10, 12, 16): edge drops are (2, 4) → energy = 2² + 4² = 20.',
      examTrap: 'Taking the square root at the end (energy is SQUARED norm ‖Aᵀv‖²!) or summing |drops| without squaring.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const v1 = rng.int(2, 10);
      const d1 = rng.int(1, 5);
      const d2 = rng.int(1, 5);
      const v2 = v1 + d1;
      const v3 = v2 + d2;
      const energy = d1 * d1 + d2 * d2;

      const prompt = `Three nodes in a chain (1 → 2 → 3) have potentials v = (${v1}, ${v2}, ${v3}). What is the Dirichlet energy ‖Aᵀv‖²?`;
      const steps = [
        `Edge 1→2 drop: ${v2} − ${v1} = ${d1}.`,
        `Edge 2→3 drop: ${v3} − ${v2} = ${d2}.`,
        `Sum the SQUARED drops: ${d1}² + ${d2}² = ${d1 * d1} + ${d2 * d2} = ${energy}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Dirichlet Energy',
          prompt: `${prompt} Enter ‖Aᵀv‖².`,
          expectedNumeric: energy,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 20',
          canonicalAnswer: `${energy}`,
          stepByStepSolution: steps,
          why: `Squared edge drops: ${d1}² + ${d2}² = ${energy}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${energy} (= ${d1}² + ${d2}²)`, isCorrect: true },
        {
          label: `${d1 + d2} (= ${d1} + ${d2} without squaring)`,
          isCorrect: false,
          diagnosticBug: `Dirichlet energy sums SQUARED edge drops: ${d1}² + ${d2}² = ${energy}!`,
        },
        {
          label: `${roundTo(Math.sqrt(energy), 2)} (= √${energy})`,
          isCorrect: false,
          diagnosticBug: `Don't take the square root — Dirichlet energy is ‖Aᵀv‖² (squared norm)!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Dirichlet Energy' : 'Applied Variation · Dirichlet Energy',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${energy}`,
        stepByStepSolution: steps,
        why: `‖Aᵀv‖² = ${d1}² + ${d2}² = ${energy}.`,
      };
    },
  },

];
