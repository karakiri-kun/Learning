import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const PROB_STAGE1_GENERATORS: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'prob-s1-sample-space',
    stageId: 'cram-s1',
    courseId: 'probability',
    relatedItemId: 'prob-m1-p1',
    title: 'Sample Space & Conditioning',
    shortTag: 'Sample Space',
    lesson: {
      plainEnglish:
        'A "sample space" (S) is simply the complete menu of every outcome that could possibly happen. "Conditioning" means you receive a clue (event B), so you cross out every outcome that contradicts your clue and recompute the fraction using ONLY the surviving outcomes.',
      formula: 'P(A | B) = (# outcomes in both A and B) / (# outcomes in B)',
      symbolGlossary: [
        { symbol: 'S', meaning: 'Sample space — the full menu of all possible outcomes before any clue.' },
        { symbol: 'A | B', meaning: 'Read "|" as GIVEN: chance of A happening, knowing B already happened.' },
        { symbol: 'P(B)', meaning: 'Your new shrunken denominator — ONLY outcomes consistent with your clue.' },
      ],
      workedExample:
        'Roll a fair 6-sided die (S = {1,2,3,4,5,6}). Clue: "it is EVEN." Cross out {1,3,5} → only 3 faces survive {2,4,6}. Chance it is a 6 = 1/3.',
      examTrap: 'Never keep the original total (like 6) in the denominator after receiving a clue — always shrink to the clue set!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const container = rng.pick([
        { noun: 'fair die', unit: 'faces' },
        { noun: 'jar of numbered balls', unit: 'balls' },
        { noun: 'raffle wheel', unit: 'slots' },
        { noun: 'badge drawer', unit: 'IDs' },
      ]);
      const n = rng.pick([8, 10, 12, 16, 20]);
      const cutoff = rng.int(Math.floor(n / 2) + 1, n - 3);
      const surviving = n - cutoff; // strictly greater than cutoff -> {cutoff+1 .. n}, guaranteed < cutoff
      const targetCount = tier === 1 ? 1 : rng.pick([1, 2]);
      const targetDesc =
        targetCount === 1
          ? `the exact number ${n - 1}`
          : `either ${n - 1} or ${n}`;
      const prob = targetCount / surviving;
      const probPct = roundTo(prob * 100, 1);

      const prompt = `A ${container.noun} has ${n} equally likely ${container.unit} numbered 1 to ${n} (this full list is the sample space S). Someone peeks and gives you a clue: "the outcome is strictly greater than ${cutoff}." What is the probability it is ${targetDesc}?`;
      const steps = [
        `Original sample space S has ${n} outcomes {1, 2, …, ${n}}.`,
        `Your clue ("> ${cutoff}") crosses out {1, …, ${cutoff}}, leaving ${surviving} surviving outcomes {${cutoff + 1}, …, ${n}}.`,
        `Out of those ${surviving} survivors, ${targetCount} ${targetCount === 1 ? 'matches' : 'match'} your target → P(Target | > ${cutoff}) = ${targetCount}/${surviving} (${probPct}%).`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Sample Space',
          prompt: `${prompt} Enter as a fraction or decimal (e.g., 1/4 or 0.25).`,
          expectedNumeric: prob,
          tolerance: 0.01,
          numericPlaceholder: 'e.g., 1/4 or 0.25',
          canonicalAnswer: `${targetCount}/${surviving} (${roundTo(prob, 3)})`,
          stepByStepSolution: steps,
          why: `Conditioning shrinks the denominator from ${n} down to the ${surviving} outcomes > ${cutoff}.`,
        };
      }

      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        {
          label: `${targetCount}/${surviving} (${probPct}%) — clue shrinks possibilities to {${cutoff + 1}..${n}}`,
          isCorrect: true,
        },
        {
          label: `${targetCount}/${n} (${roundTo((targetCount / n) * 100, 1)}%) — the full sample space started with ${n}`,
          isCorrect: false,
          diagnosticBug: `You kept the unconditioned denominator (${n}) instead of shrinking to the ${surviving} outcomes that match "> ${cutoff}".`,
        },
        {
          label: `${targetCount}/${cutoff} (${roundTo((targetCount / cutoff) * 100, 1)}%) — using the eliminated ${cutoff} items`,
          isCorrect: false,
          diagnosticBug: `You divided by the ${cutoff} eliminated items instead of the ${surviving} surviving items.`,
        },
        {
          label: `${surviving}/${n} (${roundTo((surviving / n) * 100, 1)}%) — chance of the clue itself`,
          isCorrect: false,
          diagnosticBug: `That is P(Clue) = ${surviving}/${n}, not P(Target | Clue)!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Sample Space' : 'Applied Variation · Sample Space',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${targetCount}/${surviving}`,
        stepByStepSolution: steps,
        why: `Clue "> ${cutoff}" shrinks the universe from ${n} down to ${surviving} items → ${targetCount}/${surviving}.`,
      };
    },
  },

  {
    conceptId: 'prob-s1-bayes-funnel',
    stageId: 'cram-s1',
    courseId: 'probability',
    relatedItemId: 'prob-m1-p2',
    title: 'Bayes Positive-Test Funnel',
    shortTag: 'Bayes Funnel',
    lesson: {
      plainEnglish:
        'When a test or alarm fires, ignore everyone who tested negative! Split 1,000 people/items into real hits caught (True Positives, TP) and healthy false alarms (False Positives, FP). Your actual probability given a positive alarm is simply TP ÷ (TP + FP).',
      formula: 'P(Real | +) = TP / (TP + FP)',
      symbolGlossary: [
        { symbol: 'TP', meaning: 'True Positives = (# truly real) × (catch rate / sensitivity).' },
        { symbol: 'FP', meaning: 'False Positives = (# actually safe/healthy) × (false-alarm rate).' },
        { symbol: 'P(Real | +)', meaning: 'Posterior chance you truly have the condition GIVEN the alarm went off.' },
      ],
      workedExample:
        'Out of 1,000 scans: 20 real cases caught (TP) and 80 false alarms (FP). Total alarms = 20 + 80 = 100 → P(Real | +) = 20/100 = 20%.',
      examTrap: 'Never divide TP by 1,000 total people (that ignores the positive test!), and never divide TP by FP alone (you forgot to add TP in the denominator!).',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const story = rng.pick([
        { pop: 'patients', bad: 'sick', good: 'healthy', test: 'lab test' },
        { pop: 'bags', bad: 'carrying contraband', good: 'safe', test: 'airport scanner' },
        { pop: 'chips', bad: 'defective', good: 'good', test: 'factory laser' },
        { pop: 'swipes', bad: 'fraudulent', good: 'legit', test: 'fraud filter' },
      ]);
      // Choose clean ratios so TP / (TP + FP) is an exact nice percentage!
      const pair = rng.pick([
        { tp: 10, fp: 40 },   // 20%
        { tp: 20, fp: 80 },   // 20%
        { tp: 15, fp: 60 },   // 20%
        { tp: 25, fp: 75 },   // 25%
        { tp: 30, fp: 70 },   // 30%
        { tp: 40, fp: 60 },   // 40%
        { tp: 10, fp: 90 },   // 10%
        { tp: 20, fp: 30 },   // 40%
        { tp: 60, fp: 40 },   // 60%
      ]);
      const totalPop = 1000;
      const totalPos = pair.tp + pair.fp;
      const postPct = roundTo((pair.tp / totalPos) * 100, 1);

      const prompt =
        tier === 1
          ? `Out of ${totalPop} ${story.pop} screened by a ${story.test}, ${pair.tp} are ${story.bad} and test positive (TP), while ${pair.fp} are ${story.good} false alarms (FP). Given a positive result, what % is actually ${story.bad}?`
          : `In a batch of 1,000 ${story.pop}, ${pair.tp} are ${story.bad} (100% caught by the ${story.test}) and the remaining ${1000 - pair.tp} are ${story.good} (generating ${pair.fp} false alarms). If the ${story.test} flags an item, what % chance is it truly ${story.bad}?`;

      const steps = [
        `Ignore all ${totalPop - totalPos} negative results — filter ONLY to positive flags.`,
        `Total positive flags = TP + FP = ${pair.tp} + ${pair.fp} = ${totalPos}.`,
        `Posterior P(Real | +) = ${pair.tp} / ${totalPos} = ${postPct}%.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Bayes Funnel',
          prompt: `${prompt} Enter the percentage number (e.g., 37.5 for 37.5%).`,
          expectedNumeric: postPct,
          tolerance: 0.5,
          numericPlaceholder: 'e.g., 37.5',
          numericUnit: '%',
          canonicalAnswer: `${postPct}% (${pair.tp}/${totalPos})`,
          stepByStepSolution: steps,
          why: `Always divide true hits (${pair.tp}) by ALL alarms (${pair.tp} + ${pair.fp} = ${totalPos}) → ${postPct}%.`,
        };
      }

      const wrongPopPct = roundTo((pair.tp / totalPop) * 100, 1);
      const wrongFpPct = roundTo((pair.tp / pair.fp) * 100, 1);
      const wrongCompPct = roundTo(100 - (pair.fp / totalPop) * 100, 1);
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${postPct}% (${pair.tp} ÷ ${totalPos} total positive flags)`, isCorrect: true },
        {
          label: `${wrongPopPct}% (${pair.tp} ÷ ${totalPop} total ${story.pop})`,
          isCorrect: false,
          diagnosticBug: `You divided by all ${totalPop} ${story.pop} instead of filtering down to the ${totalPos} positive flags!`,
        },
        {
          label: `${wrongFpPct}% (${pair.tp} ÷ ${pair.fp} false alarms only)`,
          isCorrect: false,
          diagnosticBug: `You forgot to include TP (${pair.tp}) in the denominator — total flags are TP + FP = ${totalPos}.`,
        },
        {
          label: `${wrongCompPct}% (100% minus the false-alarm rate)`,
          isCorrect: false,
          diagnosticBug: `Prosecutor's fallacy! Subtracting the false-alarm rate from 100% ignores how rare real cases are.`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Bayes Funnel' : 'Applied Variation · Bayes Funnel',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${postPct}%`,
        stepByStepSolution: steps,
        why: `Of ${totalPos} total positive alarms, ${pair.tp} are real: ${pair.tp}/${totalPos} = ${postPct}%.`,
      };
    },
  },

  {
    conceptId: 'prob-s1-two-source',
    stageId: 'cram-s1',
    courseId: 'probability',
    relatedItemId: 'prob-m1-t1',
    title: 'Total Probability & Source Attribution',
    shortTag: '2-Source Bayes',
    lesson: {
      plainEnglish:
        'When items come from two sources (like Factory A and Factory B), imagine 100 items total. Multiply each factory’s share by its failure rate to count broken items from A and from B. Total broken = Broken_A + Broken_B, and the chance a broken item came from A is Broken_A ÷ Total_Broken.',
      formula: 'P(A | Broken) = [P(A)·P(Broken | A)] / [P(A)·P(Broken | A) + P(B)·P(Broken | B)]',
      symbolGlossary: [
        { symbol: 'P(A), P(B)', meaning: 'Share of all output made by source A vs source B (they add to 100%).' },
        { symbol: 'P(Broken | A)', meaning: 'Defect rate INSIDE source A alone.' },
        { symbol: 'P(Broken)', meaning: 'Law of Total Probability: sum of broken counts from both sources.' },
      ],
      workedExample:
        'A makes 60% (5% bad → 3 bad). B makes 40% (10% bad → 4 bad). Total bad = 7; chance a bad item came from A = 3/7 ≈ 42.9%.',
      examTrap: 'Don’t just compare 5% vs 10% without multiplying by each factory’s market share (60% vs 40%)!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const story = rng.pick([
        { srcA: 'Factory A', srcB: 'Factory B', item: 'phones', bad: 'defective' },
        { srcA: 'Warehouse North', srcB: 'Warehouse South', item: 'orders', bad: 'late' },
        { srcA: 'Server Alpha', srcB: 'Server Beta', item: 'requests', bad: 'dropped' },
      ]);
      // Clean 100-item integer cases
      const cfg = rng.pick([
        { shareA: 50, rateA: 10, rateB: 2 }, // 5 vs 1 -> 5/6 (83.3%)
        { shareA: 80, rateA: 5, rateB: 20 }, // 4 vs 4 -> 50%
        { shareA: 60, rateA: 5, rateB: 15 }, // 3 vs 6 -> 33.3%
        { shareA: 40, rateA: 15, rateB: 5 }, // 6 vs 3 -> 66.7%
        { shareA: 50, rateA: 8, rateB: 2 },  // 4 vs 1 -> 80%
        { shareA: 70, rateA: 10, rateB: 10 }, // 7 vs 3 -> 70%
      ]);
      const shareB = 100 - cfg.shareA;
      const badA = (cfg.shareA * cfg.rateA) / 100;
      const badB = (shareB * cfg.rateB) / 100;
      const totalBad = badA + badB;
      const postA = roundTo((badA / totalBad) * 100, 1);

      const prompt = `${story.srcA} handles ${cfg.shareA}% of all ${story.item} (${cfg.rateA}% are ${story.bad}). ${story.srcB} handles ${shareB}% (${cfg.rateB}% are ${story.bad}). Out of 100 ${story.item}, if you pick a ${story.bad} one at random, what % chance did it come from ${story.srcA}?`;
      const steps = [
        `Picture 100 ${story.item}: ${story.srcA} makes ${cfg.shareA} → ${cfg.rateA}% of ${cfg.shareA} = ${badA} ${story.bad}.`,
        `${story.srcB} makes ${shareB} → ${cfg.rateB}% of ${shareB} = ${badB} ${story.bad}.`,
        `Total ${story.bad} = ${badA} + ${badB} = ${totalBad}. Fraction from ${story.srcA} = ${badA}/${totalBad} = ${postA}%.`,
      ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · 2-Source Bayes',
          prompt: `${prompt} Enter the percentage (e.g., 50 for 50%).`,
          expectedNumeric: postA,
          tolerance: 0.6,
          numericPlaceholder: 'e.g., 80',
          numericUnit: '%',
          canonicalAnswer: `${postA}% (${badA}/${totalBad})`,
          stepByStepSolution: steps,
          why: `Out of ${totalBad} ${story.bad} items per 100, ${badA} came from ${story.srcA} → ${postA}%.`,
        };
      }

      const rawRateShare = roundTo((cfg.rateA / (cfg.rateA + cfg.rateB)) * 100, 1);
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${postA}% (${badA} out of ${totalBad} ${story.bad} ${story.item})`, isCorrect: true },
        {
          label: `${cfg.shareA}% — same as ${story.srcA}’s overall share`,
          isCorrect: false,
          diagnosticBug: `You ignored the different failure rates (${cfg.rateA}% vs ${cfg.rateB}%)!`,
        },
        {
          label: `${rawRateShare}% (${cfg.rateA} ÷ (${cfg.rateA} + ${cfg.rateB}))`,
          isCorrect: false,
          diagnosticBug: `You compared defect rates directly without weighting by volume (${cfg.shareA}% vs ${shareB}%)!`,
        },
        {
          label: `${badA}% (just ${cfg.shareA}% × ${cfg.rateA}%)`,
          isCorrect: false,
          diagnosticBug: `That is the joint probability P(A and ${story.bad}) = ${badA}%, not divided by total ${story.bad} (${totalBad}%)!`,
        },
      ]);

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · 2-Source Bayes' : 'Applied Variation · 2-Source Bayes',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${postA}%`,
        stepByStepSolution: steps,
        why: `Weight each defect rate by its volume share: ${badA} vs ${badB} → ${badA}/${totalBad} = ${postA}%.`,
      };
    },
  },

  {
    conceptId: 'prob-s1-disjoint-indep',
    stageId: 'cram-s1',
    courseId: 'probability',
    relatedItemId: 'prob-m1-t2',
    title: 'Disjoint vs Independent & Union Rule',
    shortTag: 'Disjoint vs Indep',
    lesson: {
      plainEnglish:
        'DISJOINT (mutually exclusive) means two events can NEVER happen together — zero overlap, P(A ∩ B) = 0, so knowing A happened immediately forces B to 0% (strongly DEPENDENT!). INDEPENDENT means knowing A gives zero clue about B, so their overlap multiplies: P(A ∩ B) = P(A)·P(B).',
      formula: 'P(A ∪ B) = P(A) + P(B) − P(A ∩ B)',
      symbolGlossary: [
        { symbol: 'A ∩ B', meaning: 'BOTH A and B happen together (0 if disjoint; P(A)·P(B) if independent).' },
        { symbol: 'A ∪ B', meaning: 'AT LEAST ONE of A or B happens ("A or B").' },
        { symbol: 'Disjoint ≠ Indep', meaning: 'Nonzero disjoint events are NEVER independent!' },
      ],
      workedExample:
        'If P(A)=0.4 and P(B)=0.5 are INDEPENDENT: overlap P(A∩B) = 0.4×0.5 = 0.2, so P(A∪B) = 0.4 + 0.5 − 0.2 = 0.7. If DISJOINT: P(A∪B) = 0.4 + 0.5 = 0.9.',
      examTrap: 'Students constantly add P(A) + P(B) for independent events without subtracting the double-counted overlap P(A)·P(B)!',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const pA = rng.pick([0.2, 0.3, 0.4, 0.5]);
      const pB = rng.pick([0.2, 0.3, 0.4, 0.5]);
      const isDisjoint = rng.next() < 0.45 && pA + pB <= 0.9;
      const overlap = isDisjoint ? 0 : roundTo(pA * pB, 2);
      const union = roundTo(pA + pB - overlap, 2);

      const prompt = isDisjoint
        ? `Two events A and B are DISJOINT (mutually exclusive — they cannot happen together) with P(A) = ${pA} and P(B) = ${pB}. What is P(A ∪ B), and are they independent?`
        : `Two INDEPENDENT servers fail with probabilities P(A) = ${pA} and P(B) = ${pB}. What is the probability P(A ∪ B) that AT LEAST ONE server fails?`;

      const steps = isDisjoint
        ? [
            `Disjoint means zero overlap: P(A ∩ B) = 0.`,
            `So P(A ∪ B) = P(A) + P(B) − 0 = ${pA} + ${pB} = ${union}.`,
            `Because knowing A happened drops P(B) from ${pB} to 0, disjoint events with nonzero probability are NEVER independent!`,
          ]
        : [
            `Independent means overlap multiplies: P(A ∩ B) = ${pA} × ${pB} = ${overlap}.`,
            `Subtract the double-counted overlap: P(A ∪ B) = ${pA} + ${pB} − ${overlap} = ${union}.`,
          ];

      if (tier === 3) {
        return {
          seed,
          conceptId: this.conceptId,
          stageId: this.stageId,
          tier,
          inputMode: 'numeric',
          tag: 'Cold Numeric Proof · Union Rule',
          prompt: `Independent events have P(A) = ${pA} and P(B) = ${pB}. Compute P(A ∪ B) as a decimal.`,
          expectedNumeric: roundTo(pA + pB - pA * pB, 2),
          tolerance: 0.005,
          numericPlaceholder: 'e.g., 0.64',
          canonicalAnswer: `${roundTo(pA + pB - pA * pB, 2)}`,
          stepByStepSolution: [
            `P(A ∩ B) = ${pA} × ${pB} = ${roundTo(pA * pB, 2)}.`,
            `P(A ∪ B) = ${pA} + ${pB} − ${roundTo(pA * pB, 2)} = ${roundTo(pA + pB - pA * pB, 2)}.`,
          ],
          why: `Always subtract the overlap P(A)·P(B) so you don’t double-count when both happen.`,
        };
      }

      const rawSum = roundTo(pA + pB, 2);
      const rawProd = roundTo(pA * pB, 2);
      const { choices, correctChoiceId } = buildShuffledChoices(
        rng,
        isDisjoint
          ? [
              { label: `${union} — and they are NOT independent (if A happens, B becomes 0%)`, isCorrect: true },
              {
                label: `${union} — and they ARE independent because they do not overlap`,
                isCorrect: false,
                diagnosticBug: `Disjoint ≠ Independent! No overlap means knowing A completely rules out B.`,
              },
              {
                label: `${roundTo(pA + pB - rawProd, 2)} — subtracting P(A)·P(B)`,
                isCorrect: false,
                diagnosticBug: `Disjoint events have P(A ∩ B) = 0, NOT P(A)·P(B)!`,
              },
            ]
          : [
              { label: `${union} (${pA} + ${pB} − ${overlap} overlap)`, isCorrect: true },
              {
                label: `${rawSum} (just add ${pA} + ${pB})`,
                isCorrect: false,
                diagnosticBug: `You double-counted the overlap (${overlap}) when BOTH servers fail together!`,
              },
              {
                label: `${rawProd} (multiply ${pA} × ${pB})`,
                isCorrect: false,
                diagnosticBug: `${rawProd} is P(BOTH fail), not P(AT LEAST ONE fails)!`,
              },
            ]
      );

      return {
        seed,
        conceptId: this.conceptId,
        stageId: this.stageId,
        tier,
        inputMode: 'choice',
        tag: tier === 1 ? 'Core Intuition · Disjoint vs Indep' : 'Applied Variation · Union Rule',
        prompt,
        choices,
        correctChoiceId,
        canonicalAnswer: `${union}`,
        stepByStepSolution: steps,
        why: isDisjoint
          ? `Disjoint means overlap = 0 (strongly dependent), giving P(A ∪ B) = ${union}.`
          : `Independent overlap = ${overlap}, so P(A ∪ B) = ${pA} + ${pB} − ${overlap} = ${union}.`,
      };
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 2: Discrete & Continuous Distributions
  // ═══════════════════════════════════════════════════════════════════════════
];
