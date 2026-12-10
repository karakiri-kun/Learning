import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const LINALG_GENERATORS_B: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'la-s2-conv-length',
    stageId: 'la-cram-s2',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m4-p3',
    title: 'Discrete Convolution Length (n + m − 1)',
    shortTag: 'Conv Length',
    lesson: {
      plainEnglish:
        'Convolving a length-n vector a with a length-m filter b (c = a * b) ALWAYS outputs length n + m − 1 — just like multiplying a degree-(n−1) polynomial by a degree-(m−1) polynomial gives degree (n + m − 2), which has n + m − 1 coefficients!',
      formula: 'len(a * b) = n + m − 1',
      symbolGlossary: [
        { symbol: 'n, m', meaning: 'Lengths of input signal a and kernel b.' },
        { symbol: 'n + m − 1', meaning: 'Exact length of full discrete convolution c = a * b.' },
      ],
      workedExample:
        'Length-5 audio × length-3 echo filter → 5 + 3 − 1 = 7 output samples.',
      examTrap: 'Forgetting the "− 1" and answering n + m!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const n = rng.int(4, 15);
      const m = rng.int(3, 9);
      const ans = n + m - 1;
      const prompt = `You convolve a length-${n} signal a with a length-${m} filter b (c = a * b). How many entries long is the output vector c?`;
      const steps = [
        `Discrete convolution length is always n + m − 1.`,
        `Plug in: ${n} + ${m} − 1 = ${ans}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Conv Length',
          prompt: `${prompt} Enter the exact length.`,
          expectedNumeric: ans,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 7',
          canonicalAnswer: `${ans}`,
          stepByStepSolution: steps,
          why: `len(a * b) = ${n} + ${m} − 1 = ${ans}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${ans} (= ${n} + ${m} − 1)`, isCorrect: true },
        {
          label: `${n + m} (= ${n} + ${m})`,
          isCorrect: false,
          diagnosticBug: `Forgot the "− 1"! Full convolution length is always n + m − 1 = ${ans}.`,
        },
        {
          label: `${Math.max(n, m)} (length of longer vector)`,
          isCorrect: false,
          diagnosticBug: `The filter tail extends the output beyond ${Math.max(n, m)} to n + m − 1 = ${ans}!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Conv Length' : 'Applied Variation · Conv Length',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${ans}`,
        stepByStepSolution: steps,
        why: `n + m − 1 = ${n} + ${m} − 1 = ${ans}.`,
      };
    },
  },

  {
    conceptId: 'la-s2-jacobian-shape',
    stageId: 'la-cram-s2',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m5-p2',
    title: 'Jacobian Matrix Shape & Index Order',
    shortTag: 'Jacobian Df',
    lesson: {
      plainEnglish:
        'For a function f(x) that takes n inputs and produces m outputs, its Jacobian matrix Df(z) has shape m × n (OUTPUTS × INPUTS) so it can multiply an n-vector step (x − z) and produce an m-vector change! Entry (row i, col j) is always ∂f_i / ∂x_j (output row, input column).',
      formula: 'Df(z) ∈ ℝ^(m × n)   with   [Df(z)]_{i,j} = ∂f_i / ∂x_j',
      symbolGlossary: [
        { symbol: 'm (rows)', meaning: 'Number of OUTPUT components of f(x).' },
        { symbol: 'n (cols)', meaning: 'Number of INPUT variables in x.' },
        { symbol: '∂f_i / ∂x_j', meaning: 'How output i reacts to a tiny nudge in input j.' },
      ],
      workedExample:
        '2 outputs, 5 inputs → 2 × 5 Jacobian; entry (2, 4) = ∂f₂ / ∂x₄.',
      examTrap: 'Transposing the shape to (inputs × outputs) or swapping i and j in ∂f_i / ∂x_j!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const m = rng.int(2, 5);
      const n = rng.pick([2, 3, 4, 5, 6].filter((v) => v !== m));
      const row = rng.int(1, m);
      const colCandidates = Array.from({ length: n }, (_, idx) => idx + 1).filter((c) => c !== row);
      const col = rng.pick(colCandidates);
      const prompt = `A map f(x) takes ${n} input variables (x₁…x_${n}) and produces ${m} outputs (f₁…f_${m}). What is the shape of Jacobian Df(z) and what derivative sits in row ${row}, column ${col}?`;
      const steps = [
        `Shape is ALWAYS (outputs × inputs) = ${m} × ${n} so Df(z)·Δx maps ℝ^${n} → ℝ^${m}.`,
        `Row ${row} corresponds to output f_${row}; column ${col} corresponds to input x_${col} → ∂f_${row}/∂x_${col}.`,
      ];

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${m} × ${n} matrix; entry (${row}, ${col}) is ∂f_${row}/∂x_${col}`, isCorrect: true },
        {
          label: `${n} × ${m} matrix; entry (${row}, ${col}) is ∂f_${col}/∂x_${row}`,
          isCorrect: false,
          diagnosticBug: `Transposed! Rows = outputs (${m}), columns = inputs (${n}), and entry (i, j) = ∂f_i/∂x_j.`,
        },
        {
          label: `${m} × ${n} matrix; entry (${row}, ${col}) is ∂f_${col}/∂x_${row}`,
          isCorrect: false,
          diagnosticBug: `Shape ${m} × ${n} is right, but index order is ∂(row output)/∂(col input) = ∂f_${row}/∂x_${col}!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 3 ? 'Cold Exam Proof · Jacobian' : 'Exam Trap · Jacobian',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${m}×${n}, ∂f_${row}/∂x_${col}`,
        stepByStepSolution: steps,
        why: `Outputs × Inputs = ${m} × ${n}, with ∂f_${row}/∂x_${col} at (${row}, ${col}).`,
      };
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 3: Least Squares, Projection & Classifier Metrics
  // ═══════════════════════════════════════════════════════════════════════════
  {
    conceptId: 'la-s3-1d-ls',
    stageId: 'la-cram-s3',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m7-p4',
    title: '1D Least Squares Projection (aᵀb / aᵀa)',
    shortTag: '1D Least Squares',
    lesson: {
      plainEnglish:
        'To pick the single best multiplier x̂ so that x̂·a sits as close as possible to target vector b, simply take the dot product aᵀb and divide by the squared length aᵀa = ‖a‖². At that exact x̂, the leftover error r̂ = x̂·a − b stands 90° perpendicular to a (aᵀr̂ = 0)!',
      formula: 'x̂ = (aᵀb) / (aᵀa) = (aᵀb) / ‖a‖²',
      symbolGlossary: [
        { symbol: 'aᵀb', meaning: 'Alignment (dot product) between feature vector a and target b.' },
        { symbol: 'aᵀa', meaning: 'Squared length ‖a‖² = a₁² + a₂² + … of vector a.' },
      ],
      workedExample:
        'a = (1, 2), b = (3, 6): aᵀb = 15, aᵀa = 5 → x̂ = 15/5 = 3.',
      examTrap: 'Dividing by ‖a‖ (square root) instead of ‖a‖² = aᵀa, or forgetting to divide by aᵀa altogether!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const base = rng.pick([
        { a: [1, 2], normSq: 5 },
        { a: [2, 1], normSq: 5 },
        { a: [1, 3], normSq: 10 },
        { a: [2, 2], normSq: 8 },
        { a: [1, 1, 2], normSq: 6 },
      ]);
      const xTrue = rng.pick([2, 3, 4, 5]);
      // Add an orthogonal residual so it's a genuine imperfect least-squares fit in tier >= 2!
      const orth =
        base.a.length === 2 ? [-base.a[1], base.a[0]] : [1, -1, 0];
      const noiseScale = tier === 1 ? 0 : rng.pick([1, -1]);
      const b = base.a.map((v, i) => v * xTrue + noiseScale * orth[i]);
      const dot = base.a.reduce((s, v, i) => s + v * b[i], 0);

      const prompt = `Find the least-squares scalar x̂ minimizing ‖x̂·a − b‖² for a = (${base.a.join(', ')}) and b = (${b.join(', ')}).`;
      const steps = [
        `Compute dot product aᵀb = ${dot}.`,
        `Compute squared norm aᵀa = ${base.normSq}.`,
        `Divide: x̂ = aᵀb / aᵀa = ${dot} / ${base.normSq} = ${xTrue}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · 1D Least Squares',
          prompt: `${prompt} Enter x̂.`,
          expectedNumeric: xTrue,
          tolerance: 0.02,
          numericPlaceholder: 'e.g., 3',
          canonicalAnswer: `x̂ = ${xTrue}`,
          stepByStepSolution: steps,
          why: `x̂ = aᵀb / aᵀa = ${dot} / ${base.normSq} = ${xTrue}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `x̂ = ${xTrue} (= ${dot} / ${base.normSq})`, isCorrect: true },
        {
          label: `x̂ = ${dot} (just aᵀb without dividing by aᵀa)`,
          isCorrect: false,
          diagnosticBug: `Remember to divide aᵀb (${dot}) by aᵀa (${base.normSq})!`,
        },
        {
          label: `x̂ = ${base.normSq} (that is aᵀa)`,
          isCorrect: false,
          diagnosticBug: `${base.normSq} is the denominator aᵀa; divide aᵀb / aᵀa = ${xTrue}.`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · 1D Least Squares' : 'Applied Variation · 1D Least Squares',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `x̂ = ${xTrue}`,
        stepByStepSolution: steps,
        why: `x̂ = (aᵀb) / (aᵀa) = ${dot}/${base.normSq} = ${xTrue}.`,
      };
    },
  },

  {
    conceptId: 'la-s3-recall-precision',
    stageId: 'la-cram-s3',
    courseId: 'linear-algebra',
    relatedItemId: 'la-m8-p3',
    title: 'Confusion Matrix: Recall vs Precision',
    shortTag: 'Recall vs Precision',
    lesson: {
      plainEnglish:
        'RECALL asks: "Out of everyone who ACTUALLY had the condition (TP + FN), what fraction did we catch?" PRECISION asks: "Out of every ALARM we raised (TP + FP), what fraction was real?" Same numerator (TP), completely different denominators!',
      formula: 'Recall = TP / (TP + FN)   |   Precision = TP / (TP + FP)',
      symbolGlossary: [
        { symbol: 'TP', meaning: 'True Positives — real cases successfully caught.' },
        { symbol: 'FN', meaning: 'False Negatives — real cases we MISSED.' },
        { symbol: 'FP', meaning: 'False Positives — innocent false ALARMS.' },
      ],
      workedExample:
        '80 caught (TP), 20 missed (FN), 10 false alarms (FP): Recall = 80/(80+20) = 80%; Precision = 80/(80+10) = 88.9%.',
      examTrap: 'Swapping FN and FP in the denominator — remember: RECALL = denominator is ALL REAL CASES; PRECISION = denominator is ALL ALARMS!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const cfg = rng.pick([
        { tp: 40, fn: 10, fp: 40 }, // Rec 80%, Prec 50%
        { tp: 60, fn: 40, fp: 20 }, // Rec 60%, Prec 75%
        { tp: 30, fn: 20, fp: 10 }, // Rec 60%, Prec 75%
        { tp: 80, fn: 20, fp: 20 }, // Rec 80%, Prec 80% -> skip? let's make distinct!
        { tp: 45, fn: 5, fp: 45 },  // Rec 90%, Prec 50%
        { tp: 36, fn: 24, fp: 4 },  // Rec 60%, Prec 90%
      ].filter((c) => c.fn !== c.fp));
      const askRecall = rng.next() < 0.5;
      const denom = askRecall ? cfg.tp + cfg.fn : cfg.tp + cfg.fp;
      const otherDenom = askRecall ? cfg.tp + cfg.fp : cfg.tp + cfg.fn;
      const pct = roundTo((cfg.tp / denom) * 100, 1);
      const otherPct = roundTo((cfg.tp / otherDenom) * 100, 1);
      const metricName = askRecall ? 'RECALL (True Positive Rate)' : 'PRECISION';

      const prompt = `A detector catches ${cfg.tp} real defects (TP), misses ${cfg.fn} real defects (FN), and raises ${cfg.fp} false alarms (FP). What is its ${metricName} (%)?`;
      const steps = [
        askRecall
          ? `Recall = TP / (TP + FN) = caught ÷ ALL real defects.`
          : `Precision = TP / (TP + FP) = caught ÷ ALL alarms raised.`,
        `Plug in: ${cfg.tp} / (${cfg.tp} + ${askRecall ? cfg.fn : cfg.fp}) = ${cfg.tp} / ${denom} = ${pct}%.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: `Cold Numeric Proof · ${askRecall ? 'Recall' : 'Precision'}`,
          prompt: `${prompt} Enter the percentage (e.g., 75 for 75%).`,
          expectedNumeric: pct,
          tolerance: 0.5,
          numericPlaceholder: 'e.g., 75',
          numericUnit: '%',
          canonicalAnswer: `${pct}%`,
          stepByStepSolution: steps,
          why: `${askRecall ? 'Recall' : 'Precision'} = ${cfg.tp} / ${denom} = ${pct}%.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${pct}% (${cfg.tp} ÷ ${denom})`, isCorrect: true },
        {
          label: `${otherPct}% (${cfg.tp} ÷ ${otherDenom})`,
          isCorrect: false,
          diagnosticBug: `Swapped metrics! ${cfg.tp}/${otherDenom} is ${askRecall ? 'Precision (TP/(TP+FP))' : 'Recall (TP/(TP+FN))'}, not ${askRecall ? 'Recall' : 'Precision'}!`,
        },
        {
          label: `${roundTo((cfg.tp / (cfg.tp + cfg.fn + cfg.fp)) * 100, 1)}% (${cfg.tp} ÷ ${cfg.tp + cfg.fn + cfg.fp})`,
          isCorrect: false,
          diagnosticBug: `Don't add both FN and FP together in the denominator!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Classifier Metrics' : 'Applied Trap · Classifier Metrics',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${pct}%`,
        stepByStepSolution: steps,
        why: `${askRecall ? 'Recall = TP/(TP+FN)' : 'Precision = TP/(TP+FP)'} = ${cfg.tp}/${denom} = ${pct}%.`,
      };
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 4: Regularization (Ridge) & Constrained Least Squares (KKT)
  // ═══════════════════════════════════════════════════════════════════════════
];
