import type { MathModuleSpec } from '../../../types/course.ts';
import { PROB_M3_DISTRIBUTION_FLOWCHART } from '../flagshipFlowchartProblems.ts';
import { PROB_M1_BAYES_TREE_DESIGN } from '../flagshipCrossCourseLabs.ts';

export const PROBABILITY_MODULES_1_TO_3: readonly MathModuleSpec[] = [
  {
    id: 'prob-m1',
    number: 1,
    weekLabel: 'Week 1',
    title: 'Probability Axioms, Conditioning & Bayes',
    shortTitle: 'Axioms & Bayes',
    summary:
      'Set-to-event laws, the 3 Kolmogorov axioms, conditional sample-space shrinkage, Law of Total Probability, Bayes’ theorem, and Independence vs. Mutually Exclusive.',
    textbookRef: 'Yates & Goodman Ch. 1 (§1.1–§1.8)',
    bilingualTerms: [
      { en: 'Sample Space', id: 'Ruang Sampel (S)' },
      { en: 'Mutually Exclusive', id: 'Saling Lepas' },
      { en: 'Independent', id: 'Saling Bebas' },
      { en: 'Partition', id: 'Partisi' },
    ],
    visualizerKind: 'bayes-tree',
    formulas: [
      {
        id: 'm1-f1',
        label: '3 Axioms',
        expression: 'P(A) ≥ 0,   P(S) = 1,   P(⋃ Aᵢ) = ∑ P(Aᵢ)  (disjoint Aᵢ)',
      },
      {
        id: 'm1-f2',
        label: 'Inclusion–Exclusion',
        expression: 'P(A ∪ B) = P(A) + P(B) − P(A ∩ B)',
      },
      {
        id: 'm1-f3',
        label: 'Conditional Probability',
        expression: 'P(A | B) = P(A ∩ B) / P(B)',
        condition: 'P(B) > 0',
      },
      {
        id: 'm1-f4',
        label: 'Law of Total Probability',
        expression: 'P(A) = ∑ᵢ P(A | Bᵢ) · P(Bᵢ)',
        condition: '{Bᵢ} is a partition of S',
      },
      {
        id: 'm1-f5',
        label: 'Bayes’ Theorem',
        expression: 'P(B | A) = [ P(A | B) · P(B) ] / P(A)',
        note: 'Posterior = (Likelihood × Prior) / Evidence',
      },
      {
        id: 'm1-f6',
        label: 'Independence',
        expression: 'P(A ∩ B) = P(A) · P(B)',
        note: 'For n ≥ 3, pairwise independence is NOT sufficient for mutual independence.',
      },
    ],
    problems: [
      {
        id: 'prob-m1-p1',
        moduleId: 'prob-m1',
        stepNumber: 1,
        title: 'Conditional Sample Space Shrinkage',
        category: 'guided',
        prompt:
          'You draw one card at random from a standard 52-card deck. Given that the card is Red (26 red cards, containing 2 red Queens), what is P(Queen | Red)?',
        givenBullets: [
          'Standard deck: 52 cards total, 26 Red cards (Hearts + Diamonds)',
          'Red Queens: Queen of Hearts, Queen of Diamonds (2 cards)',
        ],
        formulaHint: 'P(Queen | Red) = P(Queen ∩ Red) / P(Red) = (2/52) / (26/52)',
        inputLabel: 'Probability P(Queen | Red)',
        inputPlaceholder: 'e.g. a/b or 0.25',
        unitHint: 'Enter a fraction (a/b) or decimal between 0 and 1.',
        answerSpec: {
          kind: 'numeric',
          expected: 1 / 13,
          tolerance: 0.001,
          canonicalDisplay: '1/13 ≈ 0.0769',
          scale: 'probability',
        },
        derivationSteps: [
          'Conditioning on B = {Red} shrinks the sample space from 52 cards to 26 equally likely red cards.',
          'Compute P(Queen ∩ Red) = 2/52 and P(Red) = 26/52.',
          'Divide: P(Queen | Red) = (2/52) / (26/52) = 2/26 = 1/13 ≈ 0.0769.',
          'Notice P(Queen) = 4/52 = 1/13 as well — Suit color and Rank are independent!',
        ],
        takeaway: 'Conditioning on B restricts the universe to B and renormalizes by dividing by P(B).',
      },
      {
        id: 'prob-m1-p2',
        moduleId: 'prob-m1',
        stepNumber: 2,
        title: 'Medical Test Base-Rate Paradox (Bayes’ Theorem)',
        category: 'guided',
        prompt:
          'A rare disease affects 1% of a population. A diagnostic test has 99% sensitivity P(+ | Sick) = 0.99 and a 5% false-positive rate P(+ | Healthy) = 0.05. If a person tests positive, what is P(Sick | +) in percent?',
        givenTable: {
          caption: 'Diagnostic Parameters (Week 1 Classic Bayes Example)',
          headers: ['Quantity', 'Symbol', 'Value'],
          rows: [
            ['Prior prevalence', 'P(Sick)', '0.01'],
            ['True positive (sensitivity)', 'P(+ | Sick)', '0.99'],
            ['False positive rate', 'P(+ | Healthy)', '0.05'],
          ],
        },
        formulaHint: 'First find P(+) = P(+|Sick)P(Sick) + P(+|Healthy)P(Healthy), then apply Bayes.',
        inputLabel: 'Posterior P(Sick | +) in percent',
        inputPlaceholder: 'e.g. 24.50',
        unitHint: 'Percentage (0–100), rounded to 2 decimals.',
        answerSpec: {
          kind: 'numeric',
          expected: (0.0099 / 0.0594) * 100,
          tolerance: 0.1,
          canonicalDisplay: '0.0099 / 0.0594 ≈ 16.67%',
          scale: 'percent',
          commonMistakes: [
            {
              value: 99,
              tolerance: 0.5,
              diagnosis: '99% is P(+ | Sick) (sensitivity), not P(Sick | +)! Don’t flip the conditional — apply Bayes’ theorem with the 1% prior.',
            },
            {
              value: 0.99,
              tolerance: 0.01,
              diagnosis: '0.99 is P(+ | Sick) (sensitivity), not P(Sick | +)! Apply Bayes’ theorem with the 1% base rate.',
            },
          ],
        },
        derivationSteps: [
          'Apply Law of Total Probability over partition {Sick, Healthy}:',
          'P(+) = (0.99)(0.01) + (0.05)(0.99) = 0.0099 + 0.0495 = 0.0594.',
          'Apply Bayes’ Theorem: P(Sick | +) = 0.0099 / 0.0594 = 1/6 ≈ 0.1667 = 16.67%.',
          'Because healthy people outnumber sick people 99-to-1, false positives dominate true positives.',
        ],
        checkpoints: [
          {
            id: 'prob-m1-p2-s1',
            label: 'True-positive joint probability P(+ ∩ Sick) = P(+ | Sick)·P(Sick)',
            placeholder: 'e.g. 0.99*0.01',
            expected: 0.0099,
            tolerance: 0.0002,
            hint: 'Multiply sensitivity by prevalence: 0.99 × 0.01 = 0.0099.',
          },
          {
            id: 'prob-m1-p2-s2',
            label: 'False-positive joint probability P(+ ∩ Healthy) = P(+ | Healthy)·P(Healthy)',
            placeholder: 'e.g. 0.05*0.99',
            expected: 0.0495,
            tolerance: 0.0005,
            hint: 'Remember P(Healthy) = 1 − 0.01 = 0.99, so 0.05 × 0.99 = 0.0495.',
          },
          {
            id: 'prob-m1-p2-s3',
            label: 'Total positive evidence P(+) = P(+ ∩ Sick) + P(+ ∩ Healthy)',
            placeholder: 'e.g. 0.0099 + 0.0495',
            expected: 0.0594,
            tolerance: 0.0005,
            hint: 'Sum both branches of the Law of Total Probability: 0.0099 + 0.0495 = 0.0594.',
          },
        ],
        takeaway: 'Never confuse P(+ | Sick) = 99% with P(Sick | +) = 16.67% — always weight by the prior!',
      },
      {
        id: 'prob-m1-p3',
        moduleId: 'prob-m1',
        stepNumber: 3,
        title: 'Two-Dice Overlap Independence Proof',
        category: 'guided',
        prompt:
          'Roll two fair 6-sided dice. Let A = {Die 1 = 3} and B = {Sum = 7}. Compute P(A ∩ B) to test whether A and B are independent.',
        givenBullets: [
          'P(A) = 6/36 = 1/6',
          'B = {(1,6), (2,5), (3,4), (4,3), (5,2), (6,1)} so P(B) = 6/36 = 1/6',
        ],
        formulaHint: 'Find the single outcome in A ∩ B, then compare P(A ∩ B) against P(A)·P(B).',
        inputLabel: 'Joint probability P(A ∩ B)',
        inputPlaceholder: 'e.g. a/b or 0.125',
        unitHint: 'Enter a fraction (a/b) or decimal.',
        answerSpec: {
          kind: 'numeric',
          expected: 1 / 36,
          tolerance: 0.0005,
          canonicalDisplay: '1/36 ≈ 0.0278 (= P(A)·P(B) ⇒ Independent)',
          scale: 'probability',
        },
        derivationSteps: [
          'List A ∩ B: Die 1 must be 3 and Die 1 + Die 2 = 7, so only outcome (3, 4) qualifies.',
          'Thus P(A ∩ B) = 1/36.',
          'Check product: P(A)·P(B) = (1/6)·(1/6) = 1/36 = P(A ∩ B).',
          'Therefore A and B are independent even though they overlap!',
        ],
        takeaway: 'Independent events MUST overlap when both have positive probability — disjoint events cannot be independent.',
      },
      PROB_M1_BAYES_TREE_DESIGN,
    ],
    traps: [
      {
        id: 'prob-m1-t1',
        moduleId: 'prob-m1',
        title: 'Mutually Exclusive vs. Independent',
        statement:
          'Suppose P(A) = 0.3, P(B) = 0.4, and A and B are mutually exclusive (saling lepas, A ∩ B = ∅). Are A and B independent?',
        choices: [
          { id: 'a', label: 'Yes — disjoint events cannot affect each other' },
          { id: 'b', label: 'No — P(A ∩ B) = 0 ≠ 0.12, so they are strongly dependent' },
          { id: 'c', label: 'Only if A ∪ B = S' },
        ],
        correctChoiceId: 'b',
        explanation:
          'If A occurs, B is guaranteed NOT to occur (P(B|A) = 0 ≠ 0.4). Algebraically, P(A ∩ B) = 0 ≠ P(A)P(B) = 0.12.',
        examRule: 'Positive-probability mutually exclusive events are ALWAYS dependent.',
      },
      {
        id: 'prob-m1-t2',
        moduleId: 'prob-m1',
        title: 'Conditional Independence Trap',
        statement:
          'If two events A and B are unconditionally independent (P(A ∩ B) = P(A)P(B)), does that guarantee they are conditionally independent given a third event H?',
        choices: [
          { id: 'a', label: 'Yes — independence always survives conditioning' },
          { id: 'b', label: 'No — conditioning on a shared effect or event H can couple A and B' },
          { id: 'c', label: 'Yes, as long as P(H) > 0.5' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Unconditional independence neither implies nor is implied by conditional independence. You must check P(A ∩ B | H) = P(A | H)P(B | H) explicitly (and check Hᶜ when asked).',
        examRule: 'Always verify conditional independence directly from P(A ∩ B | H) = P(A | H)P(B | H).',
      },
    ],
  },
  {
    id: 'prob-m2',
    number: 2,
    weekLabel: 'Week 2A',
    title: 'Counting, Sequential Trials & Discrete RVs',
    shortTitle: 'Counting & Discrete RVs',
    summary:
      'Permutations, combinations, multinomial coefficients, sequential sampling with vs. without replacement, and core discrete RV tools: PMF, CDF step jumps, E[X], median/mode, and Var(X).',
    textbookRef: 'Yates & Goodman Ch. 2 (§2.1–§2.8)',
    bilingualTerms: [
      { en: 'With / Without Replacement', id: 'Dengan / Tanpa Pengembalian' },
      { en: 'Discrete Random Variable', id: 'Variabel Acak Diskrit' },
      { en: 'Expected Value', id: 'Nilai Harapan E[X]' },
      { en: 'Variance', id: 'Variansi Var(X)' },
    ],
    visualizerKind: 'discrete-cdf-steps',
    formulas: [
      {
        id: 'm2-f1',
        label: 'Permutation (Order Matters)',
        expression: 'P(n, k) = n! / (n − k)!',
      },
      {
        id: 'm2-f2',
        label: 'Combination (Order Ignored)',
        expression: 'C(n, k) = n! / [ (n − k)! · k! ]',
      },
      {
        id: 'm2-f3',
        label: 'Multinomial Coefficient',
        expression: 'n! / (n₀! · n₁! · … · nₘ₋₁!)',
        condition: '∑ nᵢ = n',
      },
      {
        id: 'm2-f4',
        label: 'PMF & CDF Step Jump',
        expression: 'F_X(x) = ∑_{k ≤ x} P_X(k),   P(X = xᵢ) = F_X(xᵢ) − F_X(xᵢ − ε)',
      },
      {
        id: 'm2-f5',
        label: 'Mean & Shortcut Variance',
        expression: 'E[X] = ∑ x·P_X(x),   Var(X) = E[X²] − (E[X])²',
      },
    ],
    problems: [
      {
        id: 'prob-m2-p1',
        moduleId: 'prob-m2',
        stepNumber: 1,
        title: 'Multinomial Token Partitioning',
        category: 'guided',
        prompt:
          'You have 10 distinct network packets to assign across 3 queues: 5 packets to Queue A, 3 packets to Queue B, and 2 packets to Queue C. How many distinct assignments exist?',
        givenBullets: ['n = 10 total items', 'Group sizes: n₁ = 5, n₂ = 3, n₃ = 2 (5 + 3 + 2 = 10)'],
        formulaHint: 'Use the multinomial coefficient 10! / (5! · 3! · 2!), or comb(10,5) * comb(5,3).',
        inputLabel: 'Number of distinct assignments',
        inputPlaceholder: 'e.g. 1260',
        unitHint: 'Exact integer (you can also type fact(10)/(fact(5)*fact(3)*fact(2))).',
        answerSpec: {
          kind: 'numeric',
          expected: 2520,
          tolerance: 0.01,
          canonicalDisplay: '2520',
          scale: 'plain',
        },
        derivationSteps: [
          'Multinomial coefficient = 10! / (5! · 3! · 2!).',
          'Cancel 5!: (10 × 9 × 8 × 7 × 6) / (6 × 2) = 10 × 9 × 4 × 7 = 2520.',
          'Equivalently: C(10, 5) · C(5, 3) · C(2, 2) = 252 × 10 × 1 = 2520.',
        ],
        takeaway: 'Multinomial counting extends C(n, k) from 2 buckets to m buckets cleanly.',
      },
      {
        id: 'prob-m2-p2',
        moduleId: 'prob-m2',
        stepNumber: 2,
        title: 'Sequential Drawing Without Replacement',
        category: 'guided',
        prompt:
          'Two cards are dealt sequentially without replacement from a standard 52-card deck (4 Aces). Compute P(both cards are Aces).',
        givenBullets: [
          'Stage 1: 4 Aces out of 52 cards',
          'Stage 2 (given Stage 1 was an Ace): 3 Aces left out of 51 cards',
        ],
        formulaHint: 'General Multiplication Rule: P(A₁ ∩ A₂) = P(A₁) · P(A₂ | A₁)',
        inputLabel: 'Probability P(2 Aces)',
        inputPlaceholder: 'e.g. a/b or 0.0150',
        unitHint: 'Fraction or decimal (at least 4 decimal places).',
        answerSpec: {
          kind: 'numeric',
          expected: (4 / 52) * (3 / 51),
          tolerance: 0.0001,
          canonicalDisplay: '(4/52)·(3/51) = 1/221 ≈ 0.004525',
          scale: 'probability',
        },
        derivationSteps: [
          'Without replacement, stage 2 depends on stage 1.',
          'P(Ace 1) = 4/52 = 1/13.',
          'P(Ace 2 | Ace 1) = 3/51 = 1/17.',
          'Multiply: (1/13) × (1/17) = 1/221 ≈ 0.004525.',
        ],
        takeaway: 'With replacement ⇒ independent stages; without replacement ⇒ conditional tree multiplication.',
      },
      {
        id: 'prob-m2-p3',
        moduleId: 'prob-m2',
        stepNumber: 3,
        title: 'Discrete Uniform Die Variance via E[X²] − (E[X])²',
        category: 'guided',
        prompt:
          'Let X be the outcome of one fair 6-sided die, S_X = {1, 2, 3, 4, 5, 6}. Compute Var(X).',
        givenBullets: [
          'E[X] = (1+2+3+4+5+6)/6 = 3.5',
          'E[X²] = (1 + 4 + 9 + 16 + 25 + 36)/6 = 91/6',
        ],
        formulaHint: 'Var(X) = E[X²] − (E[X])² = 91/6 − 3.5², or Discrete Uniform formula (n² − 1)/12.',
        inputLabel: 'Variance Var(X)',
        inputPlaceholder: 'e.g. a/b or 1.75',
        unitHint: 'Enter an exact fraction (a/b) or decimal.',
        answerSpec: {
          kind: 'numeric',
          expected: 35 / 12,
          tolerance: 0.01,
          canonicalDisplay: '35/12 ≈ 2.9167',
          scale: 'plain',
        },
        derivationSteps: [
          'Compute E[X] = 3.5 ⇒ (E[X])² = 12.25 = 49/4.',
          'Compute E[X²] = 91/6.',
          'Subtract: Var(X) = 91/6 − 49/4 = (182 − 147)/12 = 35/12 ≈ 2.9167.',
          'Cross-check with Discrete Uniform(1..6): (n² − 1)/12 = (36 − 1)/12 = 35/12.',
        ],
        checkpoints: [
          {
            id: 'prob-m2-p3-s1',
            label: 'Squared mean (E[X])²',
            placeholder: 'e.g. 3.5^2',
            expected: 12.25,
            tolerance: 0.01,
            hint: 'Square E[X] = 3.5: 3.5² = 49/4 = 12.25.',
          },
          {
            id: 'prob-m2-p3-s2',
            label: 'Second moment E[X²] = (1 + 4 + 9 + 16 + 25 + 36) / 6',
            placeholder: 'e.g. 91/6',
            expected: 91 / 6,
            tolerance: 0.01,
            hint: 'Sum the squares 1² + 2² + … + 6² = 91 and divide by 6 (91/6 ≈ 15.1667).',
          },
        ],
        takeaway: 'Memorize Var(X) = E[X²] − μ² and the Discrete Uniform shortcut (n² − 1)/12.',
      },
    ],
    traps: [
      {
        id: 'prob-m2-t1',
        moduleId: 'prob-m2',
        title: 'CDF Step Height vs. CDF Value',
        statement:
          'For a discrete RV X, suppose F_X(2) = 0.70 and F_X(1) = 0.45 (with integer support). What is P(X = 2)?',
        choices: [
          { id: 'a', label: '0.70' },
          { id: 'b', label: '0.25 (the jump height F_X(2) − F_X(1))' },
          { id: 'c', label: '0.30 (1 − F_X(2))' },
        ],
        correctChoiceId: 'b',
        explanation:
          'F_X(2) = P(X ≤ 2) is cumulative. The exact mass at x = 2 is the vertical step jump: F_X(2) − F_X(1) = 0.70 − 0.45 = 0.25.',
        examRule: 'Point probability P(X = xᵢ) is the JUMP in F_X at xᵢ, never the total height F_X(xᵢ).',
      },
      {
        id: 'prob-m2-t2',
        moduleId: 'prob-m2',
        title: 'Mean vs. Median on Discrete Support',
        statement:
          'For a fair 6-sided die, E[X] = 3.5. What is the smallest integer median m satisfying F_X(m) ≥ 0.5?',
        choices: [
          { id: 'a', label: 'm = 3 (since F_X(3) = 3/6 = 0.5)' },
          { id: 'b', label: 'm = 3.5 (always equal to E[X])' },
          { id: 'c', label: 'm = 4' },
        ],
        correctChoiceId: 'a',
        explanation:
          'By definition in Week 2 slides, the discrete median is the smallest m with F_X(m) ≥ 0.5. Since F_X(3) = 0.5, m = 3.',
        examRule: 'Mean E[X] does not have to be in the support S_X; discrete CDF median checks F_X(m) ≥ 0.5.',
      },
    ],
  },
  {
    id: 'prob-m3',
    number: 3,
    weekLabel: 'Week 2B',
    title: 'Six Discrete Families & Binomial–Poisson Limit',
    shortTitle: 'Discrete Families & Crime Case',
    summary:
      'Uniform, Bernoulli, Geometric, Binomial, Pascal, and Poisson families — plus the full Crime Index Case Study comparing exact Binomial vs. Poisson approximation and sample-size scaling.',
    textbookRef: 'Yates & Goodman §2.2–§2.5 + Case Study Quiz 1',
    bilingualTerms: [
      { en: 'Successes in n trials', id: 'Binomial(n, p)' },
      { en: 'Trials to 1st / r-th success', id: 'Geometrik(p) / Pascal(r, p)' },
      { en: 'Rare-event rate', id: 'Poisson(λ)' },
    ],
    visualizerKind: 'binomial-poisson',
    formulas: [
      {
        id: 'm3-f1',
        label: 'Geometric(p)  [k = 1, 2, …]',
        expression: 'P(k) = (1−p)^{k−1} p,   E = 1/p,   Var = (1−p)/p²',
      },
      {
        id: 'm3-f2',
        label: 'Binomial(n, p)  [k = 0..n]',
        expression: 'P(k) = C(n,k) p^k (1−p)^{n−k},   E = np,   Var = np(1−p)',
      },
      {
        id: 'm3-f3',
        label: 'Pascal(r, p)  [k = r, r+1, …]',
        expression: 'P(k) = C(k−1, r−1) p^r (1−p)^{k−r},   E = r/p,   Var = r(1−p)/p²',
      },
      {
        id: 'm3-f4',
        label: 'Poisson(λ)  [k = 0, 1, 2, …]',
        expression: 'P(k) = (λ^k e^{−λ}) / k!,   E = λ,   Var = λ',
        note: 'Valid Binomial limit ONLY when n → ∞ and p → 0 with λ = np fixed.',
      },
    ],
    problems: [
      {
        id: 'prob-m3-p1',
        moduleId: 'prob-m3',
        stepNumber: 1,
        title: 'Geometric Waiting Time Until First Success',
        category: 'guided',
        prompt:
          'A wireless packet transmits independently with success probability p = 0.25 per attempt. Let X be the number of transmissions until (and including) the 1st success. What is E[X]?',
        givenBullets: ['X ~ Geometric(p = 0.25)', 'Support: k = 1, 2, 3, …'],
        formulaHint: 'For Geometric(p) counting total trials up to 1st success: E[X] = 1/p.',
        inputLabel: 'Expected attempts E[X]',
        inputPlaceholder: 'e.g. 5',
        answerSpec: {
          kind: 'numeric',
          expected: 4,
          tolerance: 0.01,
          canonicalDisplay: '4 attempts',
          scale: 'plain',
        },
        derivationSteps: [
          'Identify distribution: independent Bernoulli trials stopping at 1st success ⇒ X ~ Geometric(0.25).',
          'Apply E[X] = 1 / p = 1 / 0.25 = 4 attempts.',
        ],
        takeaway: 'Geometric(p) has mean 1/p and variance (1−p)/p²; Pascal(r, p) simply multiplies both by r.',
      },
      {
        id: 'prob-m3-p2',
        moduleId: 'prob-m3',
        stepNumber: 2,
        title: 'Case Study (Crime Index): Exact Binomial P(W = 2)',
        category: 'case-study',
        caseStudyTitle: 'Crime Index (2,000 Residents)',
        prompt:
          'A town has n = 2,000 residents and an annual incident rate of 120 per 100,000 residents (p = 0.0012). Modeling the annual count as W ~ Binomial(2000, 0.0012), compute P(W = 2) in percent.',
        givenTable: {
          caption: 'Crime Index Case Study Parameters',
          headers: ['Parameter', 'Value'],
          rows: [
            ['Population n', '2,000'],
            ['Per-resident annual probability p', '120 / 100,000 = 0.0012'],
            ['Expected annual count λ = np', '2.40'],
            ['Combinatorial factor C(2000, 2)', '1,999,000'],
          ],
        },
        formulaHint: 'P(W = 2) = comb(2000, 2) * (0.0012)^2 * (0.9988)^1998, or binom(2, 2000, 0.0012) * 100.',
        inputLabel: 'Exact P(W = 2) in percent',
        inputPlaceholder: 'e.g. 18.45',
        unitHint: 'Percentage (0–100), rounded to 2 decimals.',
        answerSpec: {
          kind: 'numeric',
          expected: 26.14,
          tolerance: 0.15,
          canonicalDisplay: '26.14% (Poisson approx gives 26.13%)',
          scale: 'percent',
        },
        derivationSteps: [
          'C(2000, 2) = 2000 × 1999 / 2 = 1,999,000.',
          'P(W = 2) = 1,999,000 × (0.0012)² × (0.9988)¹⁹⁹⁸ ≈ 0.26142 = 26.14%.',
          'Compare with Poisson(λ = 2.4): (2.4² e⁻²·⁴) / 2! ≈ 0.26127 = 26.13% — nearly identical because n is large and p is tiny!',
        ],
        takeaway: 'When n is large and p is tiny, Binomial(n, p) and Poisson(np) match to ~0.01% because Var/E = 1 − p = 0.9988 ≈ 1.',
      },
      {
        id: 'prob-m3-p3',
        moduleId: 'prob-m3',
        stepNumber: 3,
        title: 'Case Study (Crime Index): Zero-Incident Year & Noise Scaling',
        category: 'case-study',
        caseStudyTitle: 'Crime Index (2,000 Residents)',
        prompt:
          'Using the Poisson(λ = 2.4) model for the 2,000-resident town, compute P(X = 0) in percent to see whether a single zero-crime year proves the town became safer.',
        givenBullets: [
          'X ~ Poisson(λ = 2.4)',
          'Hint: A 1-in-11-year random event is NOT statistically rare enough (<1% needs k = 2 consecutive zero-years).',
        ],
        formulaHint: 'P(X = 0) = (2.4⁰ · e^{−2.4}) / 0! = exp(-2.4).',
        inputLabel: 'Probability P(X = 0) in percent',
        inputPlaceholder: 'e.g. 14.20',
        unitHint: 'Percentage (0–100), 2 decimals.',
        answerSpec: {
          kind: 'numeric',
          expected: Math.exp(-2.4) * 100,
          tolerance: 0.1,
          canonicalDisplay: 'e^{−2.4} ≈ 9.07% (wait time ≈ 11 yrs)',
          scale: 'percent',
        },
        derivationSteps: [
          'Substitute k = 0 into Poisson(2.4): P(X = 0) = e^{−2.4} ≈ 0.090718 = 9.07%.',
          'Expected waiting time between zero-incident years = 1 / 0.090718 ≈ 11.0 years.',
          'Thus 1 zero-year happens by pure chance! Two consecutive zero-years have probability 0.0907² = 0.82% < 1%.',
        ],
        takeaway: 'Always check baseline Poisson probability P(X = 0) = e^{−λ} before claiming a real trend from small counts.',
      },
      {
        id: 'prob-m3-p4',
        moduleId: 'prob-m3',
        stepNumber: 4,
        title: 'Distribution Selection: Waiting for the 3rd Valid Packet',
        category: 'guided',
        prompt:
          'A wireless receiver checks incoming frames independently, where each frame passes CRC verification with probability p = 0.20. Let X be the total number of frames checked until (and including) the 3rd valid frame is received. Which discrete family models X?',
        givenBullets: [
          'Each trial is independent Bernoulli(p = 0.20)',
          'The number of trials is NOT fixed in advance — you stop on the r = 3rd success',
          'Support: k = 3, 4, 5, …',
        ],
        formulaHint: 'Contrast fixed-n success count (Binomial) vs. random trial count to r-th success (Pascal / Negative Binomial).',
        inputLabel: 'Select the matching discrete distribution family',
        inputPlaceholder: '',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: 'Binomial(n = 3, p = 0.20) — counts successes in 3 fixed frames' },
            { id: 'b', label: 'Pascal(r = 3, p = 0.20) — counts total trials until the 3rd success (E[X] = 15)' },
            { id: 'c', label: 'Geometric(p = 0.20) — stops immediately at the 1st success' },
            { id: 'd', label: 'Poisson(λ = 3) — counts rare arrivals in a continuous time window' },
          ],
          correctChoiceId: 'b',
          canonicalDisplay: 'Pascal(r = 3, p = 0.20)',
        },
        derivationSteps: [
          'Binomial fixes the total number of trials n and counts random successes — here successes are fixed at r = 3 while trial count X is random.',
          'Geometric(p) is the special case r = 1 (waiting for the 1st success only).',
          'Waiting for the r-th independent Bernoulli success follows Pascal(r = 3, p = 0.20) with P_X(k) = C(k−1, 2)·0.2³·0.8^{k−3} and E[X] = r/p = 15 frames.',
        ],
        takeaway: 'Ask two questions first: is total trial count n fixed (Binomial) or is target success count r fixed (Geometric / Pascal)?',
      },
      PROB_M3_DISTRIBUTION_FLOWCHART,
    ],
    traps: [
      {
        id: 'prob-m3-t1',
        moduleId: 'prob-m3',
        title: 'The "Small λ" Poisson Approximation Trap',
        statement:
          'Can you accurately approximate Binomial(n = 4, p = 0.5) using Poisson(λ = 2.0) because λ = 2.0 is small?',
        choices: [
          { id: 'a', label: 'Yes — λ = 2 is small enough for Poisson' },
          { id: 'b', label: 'No — n is small and p = 0.5 is NOT small (Binomial Var = 1 vs Poisson Var = 2)' },
          { id: 'c', label: 'Yes, if you divide λ by 2' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Poisson approximation requires BOTH large n AND small p. Here Var(Binomial) = np(1−p) = 1.0, whereas Var(Poisson) = λ = 2.0 — off by a factor of 2!',
        examRule: 'Small λ alone NEVER justifies Poisson! Check large n AND small p (so 1 − p ≈ 1).',
      },
      {
        id: 'prob-m3-t2',
        moduleId: 'prob-m3',
        title: 'Sum of Independent Poissons',
        statement:
          'Server A receives X ~ Poisson(3) requests/min and independent Server B receives Y ~ Poisson(5) requests/min. What is the distribution of X + Y?',
        choices: [
          { id: 'a', label: 'Poisson(8) with E = 8 and Var = 8' },
          { id: 'b', label: 'Poisson(15) with E = 15' },
          { id: 'c', label: 'Binomial(8, 0.5)' },
        ],
        correctChoiceId: 'a',
        explanation:
          'Independent Poisson random variables are closed under addition: X + Y ~ Poisson(λ₁ + λ₂) = Poisson(8), with E = Var = 8.',
        examRule: 'Independent Poisson(λ₁) + Poisson(λ₂) = Poisson(λ₁ + λ₂).',
      },
    ],
  },
];
