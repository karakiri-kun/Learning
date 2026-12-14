import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const PROB_STAGE4_GENERATORS: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'prob-s4-sample-mean',
    stageId: 'cram-s4',
    courseId: 'probability',
    relatedItemId: 'prob-m9-p4',
    title: 'Sample-Mean 1/√n Noise Reduction',
    shortTag: '1/√n Scaling',
    lesson: {
      plainEnglish:
        'Averaging n independent noisy readings shrinks the typical error (standard error) by 1/√n — NOT 1/n! So to make your estimate k times more accurate, you must pay k² times as many samples (2× sharper = 4× samples; 3× sharper = 9× samples). Note: a SHARED bias on every reading NEVER averages out!',
      formula: 'SE(X̄) = σ / √n   ⇒   n = (σ / target_SE)²',
      symbolGlossary: [
        { symbol: 'σ', meaning: 'Error (standard deviation) of a SINGLE reading.' },
        { symbol: 'n', meaning: 'Number of independent readings averaged together.' },
        { symbol: 'σ / √n', meaning: 'Standard error of the average X̄.' },
      ],
      workedExample:
        'Single reading error σ = 12 m. To cut error 3× down to 4 m, you need n = 3² = 9 independent readings.',
      examTrap: 'Thinking 2× as many samples cuts error in half (you need 4×!), or thinking averaging eliminates a shared +2 kg calibration offset.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const k = rng.pick([2, 3, 4, 5, 10]);
      const targetSe = rng.pick([1, 2, 3, 4]);
      const sigma = k * targetSe;
      const neededN = k * k;
      const sensor = rng.pick(['thermometer', 'GPS receiver', 'voltmeter', 'scale']);

      const prompt = `A single ${sensor} reading has independent random error σ = ${sigma}. How many independent readings n must you average to shrink the standard error ${k}× smaller (down to ${targetSe})?`;
      const steps = [
        `Standard error of an average is σ / √n = ${sigma} / √n.`,
        `Set ${sigma} / √n = ${targetSe} ⇒ √n = ${sigma}/${targetSe} = ${k}.`,
        `Square both sides: n = ${k}² = ${neededN} readings.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · 1/√n Scaling',
          prompt: `${prompt} Enter n.`,
          expectedNumeric: neededN,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 9',
          canonicalAnswer: `n = ${neededN}`,
          stepByStepSolution: steps,
          why: `Cutting error by ${k}× requires ${k}² = ${neededN} independent samples.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `n = ${neededN} readings (${k}² = ${neededN}, since error shrinks by 1/√n)`, isCorrect: true },
        {
          label: `n = ${k} readings (linear scaling)`,
          isCorrect: false,
          diagnosticBug: `Error shrinks by 1/√n, NOT 1/n! You must SQUARE the improvement factor ${k} → ${neededN}.`,
        },
        {
          label: `n = ${k * 2} readings`,
          isCorrect: false,
          diagnosticBug: `Square ${k} (${k}² = ${neededN}), don't double it!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · 1/√n Noise' : 'Applied Variation · 1/√n Noise',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `n = ${neededN}`,
        stepByStepSolution: steps,
        why: `σ / √${neededN} = ${sigma} / ${k} = ${targetSe}.`,
      };
    },
  },

  {
    conceptId: 'prob-s4-lmmse',
    stageId: 'cram-s4',
    courseId: 'probability',
    relatedItemId: 'prob-m8-p2',
    title: 'LMMSE Prediction Error (1 − ρ²)σ_Y²',
    shortTag: 'LMMSE MSE*',
    lesson: {
      plainEnglish:
        'When you predict Y using the best straight line from X, correlation ρ explains a fraction ρ² of Y’s variance. The leftover prediction error (minimum mean-squared error MSE*) is simply the remaining fraction (1 − ρ²) multiplied by Var(Y)!',
      formula: 'MSE* = (1 − ρ²) · σ_Y²',
      symbolGlossary: [
        { symbol: 'ρ', meaning: 'Correlation between X and Y (between −1 and +1).' },
        { symbol: 'ρ²', meaning: 'Fraction of Y’s variance EXPLAINED by X (remember to SQUARE ρ!).' },
        { symbol: 'σ_Y²', meaning: 'Original variance of Y before seeing X.' },
      ],
      workedExample:
        'Var(Y) = 100 and ρ = 0.6: ρ² = 0.36 is explained, leaving 1 − 0.36 = 0.64 → MSE* = 0.64 × 100 = 64.',
      examTrap: 'Using (1 − ρ) instead of (1 − ρ²)! Also remember negative ρ = −0.8 gives the EXACT same ρ² = 0.64 as +0.8!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const rho = rng.pick([-0.8, -0.6, 0.5, 0.6, 0.8]);
      const varY = rng.pick([100, 200, 400]);
      const rhoSq = roundTo(rho * rho, 2);
      const mse = roundTo((1 - rhoSq) * varY, 1);

      const prompt = `Target Y has variance σ_Y² = ${varY}. You predict Y linearly from feature X with correlation ρ = ${rho}. What is the leftover LMMSE error MSE* = (1 − ρ²)σ_Y²?`;
      const steps = [
        `Square the correlation: ρ² = (${rho})² = ${rhoSq} (${Math.round(rhoSq * 100)}% of variance explained).`,
        `Leftover unexplained fraction = 1 − ${rhoSq} = ${roundTo(1 - rhoSq, 2)}.`,
        `Multiply by σ_Y²: MSE* = ${roundTo(1 - rhoSq, 2)} × ${varY} = ${mse}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · LMMSE Error',
          prompt: `${prompt} Enter MSE*.`,
          expectedNumeric: mse,
          tolerance: 0.2,
          numericPlaceholder: 'e.g., 64',
          canonicalAnswer: `${mse}`,
          stepByStepSolution: steps,
          why: `(1 − (${rho})²) × ${varY} = ${roundTo(1 - rhoSq, 2)} × ${varY} = ${mse}.`,
        };
      }

      const wrongLinear = roundTo((1 - Math.abs(rho)) * varY, 1);
      const wrongExplained = roundTo(rhoSq * varY, 1);
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${mse} (= (1 − ${rhoSq}) × ${varY})`, isCorrect: true },
        {
          label: `${wrongLinear} (= (1 − ${Math.abs(rho)}) × ${varY})`,
          isCorrect: false,
          diagnosticBug: `You forgot to SQUARE ρ! Use (1 − ρ²), NOT (1 − |ρ|).`,
        },
        {
          label: `${wrongExplained} (= ρ² × ${varY})`,
          isCorrect: false,
          diagnosticBug: `ρ²·σ_Y² = ${wrongExplained} is the variance EXPLAINED; leftover error is (1 − ρ²)·σ_Y² = ${mse}!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · LMMSE' : 'Applied Variation · LMMSE',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${mse}`,
        stepByStepSolution: steps,
        why: `Always square ρ first: (1 − ${rhoSq}) × ${varY} = ${mse}.`,
      };
    },
  },

  {
    conceptId: 'prob-s4-markov-steady',
    stageId: 'cram-s4',
    courseId: 'probability',
    relatedItemId: 'prob-m10-p2',
    title: '2-State Markov Steady-State Balance',
    shortTag: 'Markov Steady',
    lesson: {
      plainEnglish:
        'In a 2-state Markov chain (Up ↔ Down), steady state happens when traffic LEAVING Up equals traffic ENTERING Up: α·π_Up = β·π_Down. That gives the instant shortcut: the long-run fraction of time spent in Up is simply (inflow rate β) ÷ (outflow α + inflow β)!',
      formula: 'π_Up = β / (α + β)   |   p(n+1) = p(n) · P',
      symbolGlossary: [
        { symbol: 'α', meaning: 'Probability of LEAVING Up (Up → Down) on the next step.' },
        { symbol: 'β', meaning: 'Probability of ENTERING Up (Down → Up) on the next step.' },
        { symbol: 'π_Up', meaning: 'Long-run steady-state % of time spent in Up.' },
      ],
      workedExample:
        'Up→Down α = 0.1, Down→Up β = 0.4: recovers 4× faster than it crashes → π_Up = 0.4 / (0.1 + 0.4) = 80%.',
      examTrap: 'Putting the LEAVING rate α on top instead of the ENTERING rate β! Remember: faster recovery (bigger β) means MORE time Up.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const cfg = rng.pick([
        { a: 0.1, b: 0.4 }, // 80%
        { a: 0.2, b: 0.3 }, // 60%
        { a: 0.3, b: 0.2 }, // 40%
        { a: 0.15, b: 0.35 }, // 70%
        { a: 0.2, b: 0.6 }, // 75%
        { a: 0.4, b: 0.1 }, // 20%
        { a: 0.3, b: 0.7 }, // 70%
      ]);
      const piUpPct = roundTo((cfg.b / (cfg.a + cfg.b)) * 100, 1);
      const piDownPct = roundTo(100 - piUpPct, 1);
      const story = rng.pick([
        { s1: 'Online', s2: 'Offline' },
        { s1: 'Good', s2: 'Congested' },
        { s1: 'Sunny', s2: 'Rainy' },
      ]);

      const prompt = `A 2-state Markov chain transitions ${story.s1} → ${story.s2} with prob α = ${cfg.a}, and ${story.s2} → ${story.s1} with prob β = ${cfg.b}. In steady state, what % of the time is it ${story.s1}?`;
      const steps = [
        `Balance flow out of ${story.s1} against flow into ${story.s1}: ${cfg.a}·π₁ = ${cfg.b}·π₂.`,
        `Solve using π₁ + π₂ = 1: π₁ = β / (α + β) = ${cfg.b} / (${cfg.a} + ${cfg.b}) = ${piUpPct}%.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Markov Balance',
          prompt: `${prompt} Enter the percentage (e.g., 60 for 60%).`,
          expectedNumeric: piUpPct,
          tolerance: 0.5,
          numericPlaceholder: 'e.g., 60',
          numericUnit: '%',
          canonicalAnswer: `${piUpPct}%`,
          stepByStepSolution: steps,
          why: `Inflow β = ${cfg.b} divided by (${cfg.a} + ${cfg.b}) gives ${piUpPct}%.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${piUpPct}% (= inflow ${cfg.b} ÷ (${cfg.a} + ${cfg.b}))`, isCorrect: true },
        {
          label: `${piDownPct}% (= outflow ${cfg.a} ÷ (${cfg.a} + ${cfg.b}))`,
          isCorrect: false,
          diagnosticBug: `Flipped numerator! Put the ENTERING rate β (${cfg.b}) on top, not the leaving rate α (${cfg.a}).`,
        },
        {
          label: `${roundTo((1 - cfg.a) * 100, 0)}% (= 1 − ${cfg.a})`,
          isCorrect: false,
          diagnosticBug: `1 − α is just the 1-step stay probability, ignoring how fast it returns from ${story.s2}!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Markov Steady' : 'Applied Variation · Markov Steady',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${piUpPct}%`,
        stepByStepSolution: steps,
        why: `π(${story.s1}) = β / (α + β) = ${cfg.b} / ${roundTo(cfg.a + cfg.b, 2)} = ${piUpPct}%.`,
      };
    },
  },

  {
    conceptId: 'prob-s4-shared-bias',
    stageId: 'cram-s4',
    courseId: 'probability',
    relatedItemId: 'prob-m8-p3',
    title: 'Shared Bias vs Independent Noise',
    shortTag: 'Shared Bias',
    lesson: {
      plainEnglish:
        'Averaging n readings ONLY cancels INDEPENDENT random noise (its variance drops as σ²/n → 0). If the exact same calibration bias or common drift Z is added to EVERY reading, averaging does NOTHING to Z: the leftover variance floors at Var(Z)!',
      formula: 'Var(X̄) = Var(Z_shared) + σ_indep² / n  →  Var(Z_shared)',
      symbolGlossary: [
        { symbol: 'Z_shared', meaning: 'Common error affecting every sample identically (never averages out).' },
        { symbol: 'σ_indep² / n', meaning: 'Independent noise variance — shrinks toward 0 as n grows.' },
      ],
      workedExample:
        'Shared drift Var(Z) = 9 plus independent noise Var = 100 across n = 25 sensors → Var(Avg) = 9 + 100/25 = 13 (and as n → ∞, it stops at 9, NEVER 0!).',
      examTrap: 'Applying the Law of Large Numbers blindly to correlated/shared-bias measurements and claiming variance goes to 0!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const varZ = rng.pick([4, 5, 9, 12, 16]);
      const n = rng.pick([4, 10, 20, 25]);
      const indepPerN = rng.pick([2, 4, 5, 8]);
      const varIndep = indepPerN * n;
      const totalVar = varZ + indepPerN;

      const prompt = `You average n = ${n} sensors that all share the SAME room drift Z (Var(Z) = ${varZ}), plus independent per-sensor noise Wᵢ (Var(Wᵢ) = ${varIndep}). What is the variance of the sample average X̄?`;
      const steps = [
        `Write X̄ = Z + (1/${n})∑Wᵢ.`,
        `The shared drift Z stays untouched: Var(Z) = ${varZ}.`,
        `Independent noise shrinks by 1/${n}: ${varIndep}/${n} = ${indepPerN}.`,
        `Total variance = ${varZ} + ${indepPerN} = ${totalVar}.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Shared Bias',
          prompt: `${prompt} Enter Var(X̄).`,
          expectedNumeric: totalVar,
          tolerance: 0.05,
          numericPlaceholder: 'e.g., 13',
          canonicalAnswer: `${totalVar}`,
          stepByStepSolution: steps,
          why: `Shared drift (${varZ}) never divides by n; only independent noise divides by ${n} (${indepPerN}) → ${totalVar}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${totalVar} (= ${varZ} shared + ${varIndep}/${n} independent)`, isCorrect: true },
        {
          label: `${roundTo((varZ + varIndep) / n, 2)} (dividing BOTH variances by ${n})`,
          isCorrect: false,
          diagnosticBug: `Shared drift Z does NOT divide by n! Every reading carries the exact same Z.`,
        },
        {
          label: `${varZ + varIndep} (neither variance shrinks)`,
          isCorrect: false,
          diagnosticBug: `Independent noise Wᵢ DOES shrink by 1/n (${varIndep}/${n} = ${indepPerN})!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Shared Bias' : 'Applied Trap · Shared Bias',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${totalVar}`,
        stepByStepSolution: steps,
        why: `Var(X̄) = ${varZ} + ${varIndep}/${n} = ${totalVar}.`,
      };
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 5: Exam-Day Inequalities, CLT Continuity & Jensen
  // ═══════════════════════════════════════════════════════════════════════════
];
