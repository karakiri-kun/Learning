import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const LINALG_GENERATORS_C: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'la-s4-ridge',
    stageId: 'la-cram-s4',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m9-p1',
    title: 'Scalar Ridge & √λ Block Stacking',
    shortTag: 'Ridge & √λ',
    lesson: {
      plainEnglish:
        'Ridge (Tikhonov) regression minimizes ‖Ax − b‖² + λ‖x‖². Adding λ > 0 gently shrinks weights toward zero and GUARANTEES AᵀA + λI is always invertible! When stacking into one big least-squares block [A ; c·I], ALWAYS stack c = √λ (because squaring ‖(√λ)x‖² produces λ‖x‖²!).',
      formula: 'Scalar Ridge: x̂ = (a·b) / (a² + λ)   |   Stacked block: [A ; √λ·I]',
      symbolGlossary: [
        { symbol: 'λ > 0', meaning: 'Penalty knob controlling how hard weights are shrunk toward 0.' },
        { symbol: '√λ', meaning: 'Exact multiplier placed in the bottom block of the stacked matrix Ã.' },
      ],
      workedExample:
        'Minimize (2x − 10)² + 1·x² → x̂ = (2×10)/(2² + 1) = 20/5 = 4 (shrunk from 5).',
      examTrap: 'Stacking λ instead of √λ (accidentally applying a λ² penalty!), or omitting +λ in the denominator!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const cfg = rng.pick([
        { a: 2, lam: 1, xHat: 4 },  // (4+1)*4 = 20 -> b = 10
        { a: 3, lam: 3, xHat: 3 },  // (9+3)*3 = 36 -> b = 12
        { a: 2, lam: 4, xHat: 3 },  // (4+4)*3 = 24 -> b = 12
        { a: 4, lam: 4, xHat: 2 },  // (16+4)*2 = 40 -> b = 10
        { a: 3, lam: 6, xHat: 2 },  // (9+6)*2 = 30 -> b = 10
      ]);
      const b = ((cfg.a * cfg.a + cfg.lam) * cfg.xHat) / cfg.a;
      const unreg = roundTo(b / cfg.a, 2);

      const prompt = `Minimize the scalar Ridge objective (${cfg.a}x − ${b})² + ${cfg.lam}·x² (so a = ${cfg.a}, b = ${b}, λ = ${cfg.lam}). What is the optimal x̂?`;
      const steps = [
        `Use the normal equation (a² + λ)·x̂ = a·b.`,
        `Plug in: (${cfg.a}² + ${cfg.lam})·x̂ = ${cfg.a} × ${b} ⇒ ${cfg.a * cfg.a + cfg.lam}·x̂ = ${cfg.a * b}.`,
        `Solve: x̂ = ${cfg.a * b} / ${cfg.a * cfg.a + cfg.lam} = ${cfg.xHat} (shrunk down from unregularized ${unreg}).`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Scalar Ridge',
          prompt: `${prompt} Enter x̂.`,
          expectedNumeric: cfg.xHat,
          tolerance: 0.02,
          numericPlaceholder: 'e.g., 4',
          canonicalAnswer: `x̂ = ${cfg.xHat}`,
          stepByStepSolution: steps,
          why: `x̂ = (${cfg.a}×${b}) / (${cfg.a * cfg.a} + ${cfg.lam}) = ${cfg.xHat}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `x̂ = ${cfg.xHat} (= ${cfg.a * b} ÷ (${cfg.a * cfg.a} + ${cfg.lam}))`, isCorrect: true },
        {
          label: `x̂ = ${unreg} (ignoring the λ penalty)`,
          isCorrect: false,
          diagnosticBug: `You solved ${cfg.a}x = ${b} without adding +λ = +${cfg.lam} in the denominator!`,
        },
        {
          label: `x̂ = ${roundTo((cfg.a * b) / (cfg.a + cfg.lam), 2)} (forgot to square a in a² + λ)`,
          isCorrect: false,
          diagnosticBug: `Denominator is a² + λ = ${cfg.a * cfg.a + cfg.lam}, NOT a + λ!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Ridge' : 'Applied Variation · Ridge',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `x̂ = ${cfg.xHat}`,
        stepByStepSolution: steps,
        why: `x̂ = a·b / (a² + λ) = ${cfg.xHat}.`,
      };
    },
  },

  {
    conceptId: 'la-s4-kkt-size',
    stageId: 'la-cram-s4',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m10-p2',
    title: 'KKT Matrix Size & Minimum-Norm Scaling',
    shortTag: 'KKT & Least Norm',
    lesson: {
      plainEnglish:
        'In Constrained Least Squares (fit m data rows on n unknowns subject to p hard rules Cx = d), ALL m data rows compress inside the tiny n × n matrix AᵀA! Stacking the p Lagrange multipliers below the n unknowns creates a square KKT matrix of size (n + p) × (n + p) — totally independent of m!',
      formula: 'KKT size = (n + p) × (n + p)   |   Least Norm (1 rule cᵀx = d): x̂ = (d / ‖c‖²)·c',
      symbolGlossary: [
        { symbol: 'm', meaning: 'Number of data rows in A (collapses inside AᵀA!).' },
        { symbol: 'n', meaning: 'Number of unknown weights x.' },
        { symbol: 'p', meaning: 'Number of hard linear constraints in Cx = d.' },
      ],
      workedExample:
        'm = 500 data points, n = 6 weights, p = 2 hard rules → KKT matrix is (6 + 2) × (6 + 2) = 8 × 8!',
      examTrap: 'Adding m (500 rows) into the KKT size! KKT only depends on n + p.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const m = rng.pick([100, 250, 500, 1000, 2000]);
      const n = rng.int(4, 15);
      const p = rng.int(2, 6);
      const kktDim = n + p;
      const prompt = `You solve Constrained Least Squares with m = ${m} data rows, n = ${n} unknown parameters, and p = ${p} hard linear constraints (Cx = d). What is the dimension N of the square N × N KKT matrix?`;
      const steps = [
        `AᵀA compresses all m = ${m} rows into an ${n} × ${n} block.`,
        `Stack the ${p} dual multipliers z below the ${n} unknowns x̂ → N = n + p = ${n} + ${p} = ${kktDim}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · KKT Dimension',
          prompt: `${prompt} Enter N (so the matrix is N × N).`,
          expectedNumeric: kktDim,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 14',
          canonicalAnswer: `${kktDim} (${kktDim} × ${kktDim})`,
          stepByStepSolution: steps,
          why: `KKT size is (n + p) × (n + p) = ${kktDim} × ${kktDim}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${kktDim} × ${kktDim} (= (n + p) × (n + p); all ${m} rows compress into AᵀA)`, isCorrect: true },
        {
          label: `${m + p} × ${m + p} (= m + p)`,
          isCorrect: false,
          diagnosticBug: `All m = ${m} data rows collapse into AᵀA (${n} × ${n}); KKT size never depends on m!`,
        },
        {
          label: `${m + n + p} × ${m + n + p} (= m + n + p)`,
          isCorrect: false,
          diagnosticBug: `KKT only stacks unknowns (${n}) + multipliers (${p}) = ${kktDim}!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · KKT Size' : 'Applied Trap · KKT Size',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${kktDim} × ${kktDim}`,
        stepByStepSolution: steps,
        why: `n + p = ${n} + ${p} = ${kktDim}.`,
      };
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 5: Exam-Day Matrix Mastery (Pseudoinverse, QR Cost & Splines)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    conceptId: 'la-s5-qr-scaling',
    stageId: 'la-cram-s5',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m7-p3',
    title: 'QR Complexity Scaling (2mn²)',
    shortTag: 'QR 2mn² Scaling',
    lesson: {
      plainEnglish:
        'Solving a tall m × n least-squares problem via QR factorization takes ~2mn² floating-point operations. Notice the exponents: rows m is LINEAR (k× more data = k× slower), while features n is SQUARED (k× more features = k²× slower)!',
      formula: 'Flops ≈ 2 · m · n²',
      symbolGlossary: [
        { symbol: 'm (linear)', meaning: 'Data rows — scaling m by k multiplies time by k.' },
        { symbol: 'n² (quadratic)', meaning: 'Features — scaling n by k multiplies time by k²!' },
      ],
      workedExample:
        'Doubling features n (2×) makes QR 2² = 4× slower; tripling rows m (3×) makes QR 3× slower.',
      examTrap: 'Thinking doubling n makes QR 2× slower (or 8× slower like dense n³ inversion) — for tall least squares, n is SQUARED!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const scaleFeatures = rng.next() < 0.6;
      const k = rng.pick([2, 3, 4, 5]);
      const mult = scaleFeatures ? k * k : k;
      const prompt = scaleFeatures
        ? `Solving a tall m × n least-squares fit via QR takes ~2mn² flops. If you keep rows m fixed and multiply features n by ${k}×, how many times slower does QR become?`
        : `Solving a tall m × n least-squares fit via QR takes ~2mn² flops. If you keep features n fixed and multiply data rows m by ${k}×, how many times slower does QR become?`;
      const steps = [
        `QR complexity is 2·m·n².`,
        scaleFeatures
          ? `Scaling n → ${k}n gives 2·m·(${k}n)² = ${k * k}·(2mn²) → ${mult}× slower!`
          : `Scaling m → ${k}m gives 2·(${k}m)·n² = ${k}·(2mn²) → ${mult}× slower!`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · QR Scaling',
          prompt: `${prompt} Enter the multiplier (e.g., 9).`,
          expectedNumeric: mult,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 4',
          numericUnit: '×',
          canonicalAnswer: `${mult}×`,
          stepByStepSolution: steps,
          why: `In 2mn², ${scaleFeatures ? `n is squared (${k}² = ${mult}×)` : `m is linear (${k}×)`}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${mult}× slower`, isCorrect: true },
        {
          label: `${scaleFeatures ? k : k * k}× slower`,
          isCorrect: false,
          diagnosticBug: scaleFeatures
            ? `In 2mn², n is SQUARED (${k}² = ${mult}×), not linear!`
            : `In 2mn², m is LINEAR (${k}×), not squared!`,
        },
        {
          label: `${k * k * k}× slower (cubed)`,
          isCorrect: false,
          diagnosticBug: `Only square n×n factorization scales as n³; tall QR is 2mn²!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · QR Scaling' : 'Applied Variation · QR Scaling',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${mult}×`,
        stepByStepSolution: steps,
        why: `2mn² scales ${scaleFeatures ? 'quadratically in n' : 'linearly in m'} → ${mult}×.`,
      };
    },
  },

  {
    conceptId: 'la-s5-splines-inverse',
    stageId: 'la-cram-s5',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m10-p4',
    title: 'Cubic Spline Knots & Wide vs Tall Inverse',
    shortTag: 'Splines & Inverses',
    lesson: {
      plainEnglish:
        'Gluing cubic polynomial segments smoothly across K interior knots adds 2 linear constraints PER knot (matching height p(a) = q(a) AND matching slope p′(a) = q′(a) → 2K equations total). And for pseudoinverses: TALL matrix A → Left inverse (AᵀA)⁻¹Aᵀ; WIDE matrix C → Right inverse Cᵀ(CCᵀ)⁻¹!',
      formula: 'Knot constraints = 2 · K   |   Tall: (AᵀA)⁻¹Aᵀ   |   Wide: Cᵀ(CCᵀ)⁻¹',
      symbolGlossary: [
        { symbol: 'K', meaning: 'Number of interior joints (knots) between adjacent curve pieces.' },
        { symbol: '2·K', meaning: 'Total linear continuity equations (value + 1st derivative at every knot).' },
      ],
      workedExample:
        '5 cubic pieces glued together have K = 4 interior knots → 4 × 2 = 8 linear constraint equations.',
      examTrap: 'Confusing # of pieces (S) with # of interior knots (K = S − 1), or forgetting the slope match!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const pieces = rng.int(3, 8);
      const knots = pieces - 1;
      const eqs = 2 * knots;
      const prompt = `You smoothly join ${pieces} cubic polynomial segments end-to-end (matching both height and slope at every interior joint). How many linear knot-continuity constraint equations does this add?`;
      const steps = [
        `${pieces} adjacent segments meet at K = ${pieces} − 1 = ${knots} interior knots.`,
        `Each knot enforces 2 linear equations (height match + slope match): 2 × ${knots} = ${eqs}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Spline Knots',
          prompt: `${prompt} Enter the exact number of equations.`,
          expectedNumeric: eqs,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 6',
          canonicalAnswer: `${eqs}`,
          stepByStepSolution: steps,
          why: `${pieces} pieces have ${knots} interior knots × 2 equations = ${eqs}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${eqs} equations (${knots} interior knots × 2 equations each)`, isCorrect: true },
        {
          label: `${knots} equations (1 per interior knot)`,
          isCorrect: false,
          diagnosticBug: `Matching height alone leaves sharp corners! Each knot needs 2 equations (height + slope).`,
        },
        {
          label: `${2 * pieces} equations (2 × ${pieces} pieces)`,
          isCorrect: false,
          diagnosticBug: `${pieces} pieces only have ${pieces} − 1 = ${knots} interior knots between them!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Spline Knots' : 'Applied Variation · Spline Knots',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${eqs}`,
        stepByStepSolution: steps,
        why: `(${pieces} − 1) knots × 2 continuity equations = ${eqs}.`,
      };
    },
  },
];
