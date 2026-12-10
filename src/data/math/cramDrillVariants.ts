/**
 * Fresh Transfer-Check Variants & FSRS / Exam Item Links for every card in
 * `CRAM_INTENSE_DRILLS` (all 76 cards across 15 Cram Stages).
 *
 * Whenever a learner misses a base card in Step 4's Intense Intuition Drill:
 *  1. The engine spawns the matching `transferCard` (different numbers & story,
 *     same core intuition) 2 cards later so they prove genuine transfer rather
 *     than memorizing an option letter.
 *  2. The miss is logged against `relatedItemId` in FSRS-6 & the persistent
 *     calibration store, automatically biasing Intraday Cold Recall Gates,
 *     Surgical Drills, and Stage 5 No-Hints Mock Exams toward that weakness.
 */

import type { CramDrillCard } from '../../utils/math/cramDrillEngine';

export interface CramDrillVariantSpec {
  readonly relatedItemId: string;
  readonly conceptLabel: string;
  readonly transferCard: CramDrillCard;
}

export const CRAM_DRILL_VARIANTS: Readonly<Record<string, CramDrillVariantSpec>> = {
  // ═══════════════════════════════════════════════════════════════════════════
  // PROBABILITY & STOCHASTICS (26 cards)
  // ═══════════════════════════════════════════════════════════════════════════
  'ps1-d1': {
    relatedItemId: 'prob-m1-p1',
    conceptLabel: 'Sample Space Conditioning',
    transferCard: {
      id: 'ps1-d1__transfer',
      transferForId: 'ps1-d1',
      kind: 'intuition',
      tag: 'Transfer Check · Sample Space',
      prompt:
        'A jar holds 10 numbered balls {1, 2, …, 10}. Someone draws one ball in secret and tells you "it is strictly greater than 6." What is now the chance the ball is 9?',
      choices: [
        { id: 'a', label: '1/10 — the jar still started with 10 balls' },
        { id: 'b', label: '1/6 — because 6 balls were eliminated' },
        { id: 'c', label: '1/4 — the clue shrinks the possible list to {7, 8, 9, 10}, and 9 is 1 of those 4' },
      ],
      correctId: 'c',
      why: 'Conditioning crosses out {1..6}, leaving a shrunken sample space of 4 equally likely balls {7, 8, 9, 10}. So P(9 | > 6) = 1/4!',
      glossaryTip: 'Conditioning = shrink the denominator to ONLY the outcomes that still match your clue.',
    },
  },
  'ps1-d2': {
    relatedItemId: 'prob-m1-p2',
    conceptLabel: 'Bayes Positive-Test Funnel',
    transferCard: {
      id: 'ps1-d2__transfer',
      transferForId: 'ps1-d2',
      kind: 'mental-math',
      tag: 'Transfer Check · Bayes Funnel',
      prompt:
        'At airport security, 500 bags are scanned: 15 actually hold banned items and trigger the alarm (TP), while 60 safe bags trigger false alarms (FP). If the alarm beeps on a bag, what is the chance it truly has a banned item?',
      choices: [
        { id: 'a', label: '20% (15 real ÷ 75 total alarms = 15 / (15 + 60))' },
        { id: 'b', label: '3% (15 ÷ 500 total bags)' },
        { id: 'c', label: '25% (15 ÷ 60 false alarms)' },
      ],
      correctId: 'a',
      why: 'Ignore the 425 quiet bags! Only 15 + 60 = 75 bags set off the alarm, and 15 of those 75 are real: 15/75 = 1/5 = 20%.',
    },
  },
  'ps1-d3': {
    relatedItemId: 'prob-m1-t1',
    conceptLabel: 'Prosecutor Fallacy (P(A|B) vs P(B|A))',
    transferCard: {
      id: 'ps1-d3__transfer',
      transferForId: 'ps1-d3',
      kind: 'trap',
      tag: 'Transfer Check · Flipping the Bar',
      prompt:
        'A smoke alarm rings 99% of the time when there is a real kitchen fire: P(Alarm | Fire) = 99%. Your alarm just went off while cooking toast. Does that mean P(Fire | Alarm) = 99%?',
      choices: [
        { id: 'a', label: 'Yes — 99% reliable alarms mean 99% chance of fire' },
        { id: 'b', label: 'Yes, unless the battery is low' },
        { id: 'c', label: 'NO — real fires are super rare while burnt toast happens often, so P(Fire | Alarm) is much lower than P(Alarm | Fire)' },
      ],
      correctId: 'c',
      why: 'P(Alarm | Fire) = 99% only looks at real fires. To get P(Fire | Alarm), you MUST weigh real fires against how often burnt toast sets off false alarms!',
    },
  },
  'ps1-d4': {
    relatedItemId: 'prob-m1-t2',
    conceptLabel: 'Disjoint vs Independent',
    transferCard: {
      id: 'ps1-d4__transfer',
      transferForId: 'ps1-d4',
      kind: 'trap',
      tag: 'Transfer Check · Disjoint vs Independent',
      prompt:
        'You draw one card from a deck. Event A = "it is a Heart" (prob 1/4) and Event B = "it is a Spade" (prob 1/4). A card cannot be both. Are A and B independent?',
      choices: [
        { id: 'a', label: 'NO — knowing it is a Heart drops P(Spade) from 1/4 down to 0, so they are maximally dependent!' },
        { id: 'b', label: 'Yes — Hearts and Spades have zero cards in common' },
        { id: 'c', label: 'Yes — because both have the same probability 1/4' },
      ],
      correctId: 'a',
      why: 'If two events with nonzero probability cannot overlap (disjoint), knowing one happened kills the other completely (0% chance) — the exact opposite of independence!',
    },
  },
  'ps1-d5': {
    relatedItemId: 'prob-m1-p2',
    conceptLabel: 'Total Probability & Posterior Split',
    transferCard: {
      id: 'ps1-d5__transfer',
      transferForId: 'ps1-d5',
      kind: 'mental-math',
      tag: 'Transfer Check · Two Suppliers',
      prompt:
        'Warehouse X ships 80% of packages (5% late). Warehouse Y ships 20% (20% late). Out of 100 packages, how many arrive late — and given a package is late, what fraction came from X?',
      choices: [
        { id: 'a', label: '8 late total; 80% came from X' },
        { id: 'b', label: '8 late total (4 from X + 4 from Y); 50% (4/8) came from X' },
        { id: 'c', label: '25 late total; 5/25 came from X' },
      ],
      correctId: 'b',
      why: 'Out of 100 packages: 80 from X → 5% of 80 = 4 late. 20 from Y → 20% of 20 = 4 late. Total late = 8, split 4 vs 4 → exactly 4/8 = 50% from X!',
    },
  },
  'ps1-d6': {
    relatedItemId: 'prob-m1-p2',
    conceptLabel: 'Base-Rate Dilution',
    transferCard: {
      id: 'ps1-d6__transfer',
      transferForId: 'ps1-d6',
      kind: 'intuition',
      tag: 'Transfer Check · Base-Rate Gut Check',
      prompt:
        'Only 2 in 1,000 credit-card transactions are fraud. A detector catches 100% of fraud (2 cases), and falsely blocks 2% of legit swipes (~20 cases). If a swipe is blocked, roughly what % is actual fraud?',
      choices: [
        { id: 'a', label: 'About 98% — because false blocks are only 2%' },
        { id: 'b', label: 'About 50%' },
        { id: 'c', label: 'About 9% — 2 real frauds out of ~22 total blocked swipes' },
      ],
      correctId: 'c',
      why: '2 real catches vs ~20 false blocks out of 1,000 swipes means only 2 / 22 ≈ 9.1% of blocked swipes are truly fraud!',
    },
  },

  'ps2-d1': {
    relatedItemId: 'prob-m3-p4',
    conceptLabel: 'Binomial vs Geometric Story Match',
    transferCard: {
      id: 'ps2-d1__transfer',
      transferForId: 'ps2-d1',
      kind: 'intuition',
      tag: 'Transfer Check · Fixed n vs Waiting',
      prompt:
        'You keep shooting free throws (each goes in independently with p = 0.7) and STOP the instant you make your first basket. Which distribution models the number of shots taken?',
      choices: [
        { id: 'a', label: 'Binomial(n = 1, p = 0.7)' },
        { id: 'b', label: 'Geometric(p = 0.7) — no fixed n; repeating independent tries until the 1st success' },
        { id: 'c', label: 'Normal bell curve' },
      ],
      correctId: 'b',
      why: 'There is NO fixed number of shots ahead of time — you stop on the 1st make. That "wait until 1st success" story is always Geometric(p)!',
    },
  },
  'ps2-d2': {
    relatedItemId: 'prob-m4-p1',
    conceptLabel: 'Poisson Window Scaling (μ = λt)',
    transferCard: {
      id: 'ps2-d2__transfer',
      transferForId: 'ps2-d2',
      kind: 'mental-math',
      tag: 'Transfer Check · Window Scaling',
      prompt:
        'Support tickets arrive randomly (Poisson) at λ = 12 per hour. What is the expected number of tickets μ in a 15-minute window?',
      choices: [
        { id: 'a', label: 'μ = 12' },
        { id: 'b', label: 'μ = 180 (12 × 15)' },
        { id: 'c', label: 'μ = 3 (12 per hour × 1/4 hour)' },
      ],
      correctId: 'c',
      why: '15 minutes is 1/4 of an hour, so scale the rate linearly: μ = λt = 12 × 0.25 = 3 expected tickets!',
    },
  },
  'ps2-d3': {
    relatedItemId: 'prob-m4-t1',
    conceptLabel: 'Exponential Memorylessness',
    transferCard: {
      id: 'ps2-d3__transfer',
      transferForId: 'ps2-d3',
      kind: 'trap',
      tag: 'Transfer Check · Memoryless Wait',
      prompt:
        'A light bulb has an Exponential lifetime averaging 500 hours. It has already worked flawlessly for 900 hours. What is its expected REMAINING lifetime starting right now?',
      choices: [
        { id: 'a', label: '500 hours — Exponential parts never "age" or wear out' },
        { id: 'b', label: '0 hours — it is 400 hours past its average life' },
        { id: 'c', label: '250 hours — half of its original mean' },
      ],
      correctId: 'a',
      why: 'Memoryless means a surviving 900-hour Exponential bulb is statistically brand-new: E[T − 900 | T > 900] = E[T] = 500 hours!',
    },
  },
  'ps2-d4': {
    relatedItemId: 'prob-m4-p2',
    conceptLabel: 'Poisson-Exponential Duality',
    transferCard: {
      id: 'ps2-d4__transfer',
      transferForId: 'ps2-d4',
      kind: 'intuition',
      tag: 'Transfer Check · Poisson ↔ Exponential',
      prompt:
        'Meteors hit a detector as a Poisson process with rate λ = 2 per hour. What is the probability that ZERO meteors arrive during the next 3 hours, N(3) = 0?',
      choices: [
        { id: 'a', label: 'e^(−2) — ignoring the 3 hours' },
        { id: 'b', label: 'e^(−6) — identical to wait time T₁ > 3 with μ = 2×3 = 6' },
        { id: 'c', label: '1 − e^(−6)' },
      ],
      correctId: 'b',
      why: 'Zero arrivals in 3 hours equals waiting > 3 hours for the 1st arrival: P(N(3)=0) = P(T₁>3) = e^(−λt) = e^(−2×3) = e^(−6)!',
    },
  },
  'ps2-d5': {
    relatedItemId: 'prob-m4-p3',
    conceptLabel: 'Normal N(μ, σ²) Variance vs Std',
    transferCard: {
      id: 'ps2-d5__transfer',
      transferForId: 'ps2-d5',
      kind: 'trap',
      tag: 'Transfer Check · Bell Curve Notation',
      prompt:
        'Exam grades follow Normal N(μ = 70, σ² = 25). A student scores x = 80. What is their z-score?',
      choices: [
        { id: 'a', label: 'z = 0.4 ((80 − 70) ÷ 25)' },
        { id: 'b', label: 'z = 5.0' },
        { id: 'c', label: 'z = 2.0 ((80 − 70) ÷ √25 = 10 ÷ 5)' },
      ],
      correctId: 'c',
      why: 'Take the square root of the second parameter! σ² = 25 means σ = 5, so z = (80 − 70)/5 = +2.0 standard deviations above the mean.',
    },
  },

  'ps3-d1': {
    relatedItemId: 'prob-m6-p2',
    conceptLabel: 'Variance Addition (Pythagorean Spread)',
    transferCard: {
      id: 'ps3-d1__transfer',
      transferForId: 'ps3-d1',
      kind: 'mental-math',
      tag: 'Transfer Check · Adding Spreads',
      prompt:
        'Two independent sensors have noise standard deviations σ₁ = 6 and σ₂ = 8. What is the standard deviation σ(X₁ − X₂) of their DIFFERENCE?',
      choices: [
        { id: 'a', label: '2 (subtract 8 − 6)' },
        { id: 'b', label: '10 — variances ALWAYS ADD even when subtracting independent RVs: √(6² + 8²) = √100 = 10' },
        { id: 'c', label: '14 (add 6 + 8)' },
      ],
      correctId: 'b',
      why: 'Var(X₁ − X₂) = Var(X₁) + (−1)²Var(X₂) = 36 + 64 = 100! Subtracting two independent noisy readings still ADDS their variances → σ = √100 = 10.',
    },
  },
  'ps3-d2': {
    relatedItemId: 'prob-m6-p3',
    conceptLabel: 'Negative Covariance Risk Reduction',
    transferCard: {
      id: 'ps3-d2__transfer',
      transferForId: 'ps3-d2',
      kind: 'intuition',
      tag: 'Transfer Check · Negative Correlation',
      prompt:
        'You own 1 share of Umbrella Co (Var = 25) and 1 share of Sunscreen Co (Var = 25), with Cov(U, S) = −15. What is Var(U + S)?',
      choices: [
        { id: 'a', label: '20 — Var(U) + Var(S) + 2·Cov = 25 + 25 + 2(−15) = 20' },
        { id: 'b', label: '50 — covariance does not affect the sum' },
        { id: 'c', label: '80 — 25 + 25 + 30' },
      ],
      correctId: 'a',
      why: 'Negative covariance subtracts 2×15 = 30 from the sum of variances (50 − 30 = 20). That is literally how financial hedging cuts portfolio risk!',
    },
  },
  'ps3-d3': {
    relatedItemId: 'prob-m5-p3',
    conceptLabel: 'Non-Rectangular Support Test',
    transferCard: {
      id: 'ps3-d3__transfer',
      transferForId: 'ps3-d3',
      kind: 'trap',
      tag: 'Transfer Check · Region Support',
      prompt:
        'A dart lands uniformly inside the unit circle x² + y² ≤ 1. Can its X and Y coordinates be independent?',
      choices: [
        { id: 'a', label: 'Yes — because the density is flat and symmetric inside the circle' },
        { id: 'b', label: 'Yes — because Cov(X, Y) = 0 by symmetry' },
        { id: 'c', label: 'NO — if x = 0.99, y is squeezed near 0; non-rectangular support ALWAYS breaks independence!' },
      ],
      correctId: 'c',
      why: 'Even though Cov(X, Y) = 0 on a circle, knowing x = 0.99 forces |y| ≤ √(1 − 0.99²) ≈ 0.14! Only a rectangle can host independent variables.',
    },
  },
  'ps3-d4': {
    relatedItemId: 'prob-m6-t1',
    conceptLabel: 'Uncorrelated ≠ Independent',
    transferCard: {
      id: 'ps3-d4__transfer',
      transferForId: 'ps3-d4',
      kind: 'trap',
      tag: 'Transfer Check · Cov = 0 vs Independent',
      prompt:
        'For a random angle θ uniform on [0, 2π), set X = cos(θ) and Y = sin(θ) (so X² + Y² = 1 always). Their covariance is 0. Are X and Y independent?',
      choices: [
        { id: 'a', label: 'Yes — Cov = 0 always proves independence' },
        { id: 'b', label: 'NO — knowing X = 1 forces Y = 0; Cov = 0 only checks linear trend, not circular links!' },
        { id: 'c', label: 'Yes — sine and cosine are orthogonal functions' },
      ],
      correctId: 'b',
      why: 'Cov = 0 only means no straight-line slant! Knowing X = 1 pins Y to 0 with 100% certainty, proving strong nonlinear dependence.',
    },
  },
  'ps3-d5': {
    relatedItemId: 'prob-m7-p2',
    conceptLabel: 'Tower Law (Iterated Expectation)',
    transferCard: {
      id: 'ps3-d5__transfer',
      transferForId: 'ps3-d5',
      kind: 'mental-math',
      tag: 'Transfer Check · Tower Law',
      prompt:
        'You roll a fair 6-sided die (mean = 3.5), then flip that many fair coins (each coin averages 0.5 heads). By the Tower Law, what is the expected number of heads?',
      choices: [
        { id: 'a', label: '1.75 — E[0.5 · N] = 0.5 × 3.5 = 1.75 heads' },
        { id: 'b', label: '4.0 (3.5 + 0.5)' },
        { id: 'c', label: '3.0' },
      ],
      correctId: 'a',
      why: 'Freeze the die roll at N: expected heads given N is 0.5N. Now average over N: E[0.5N] = 0.5·E[N] = 0.5 × 3.5 = 1.75!',
    },
  },

  'ps4-d1': {
    relatedItemId: 'prob-m9-p4',
    conceptLabel: 'Sample-Mean 1/√n Error Scaling',
    transferCard: {
      id: 'ps4-d1__transfer',
      transferForId: 'ps4-d1',
      kind: 'mental-math',
      tag: 'Transfer Check · Noise Shrinking',
      prompt:
        'A GPS reading has single-sample error σ = 12 m. How many independent readings must you average to shrink the standard error 3× smaller (down to 4 m)?',
      choices: [
        { id: 'a', label: 'n = 3 readings' },
        { id: 'b', label: 'n = 6 readings' },
        { id: 'c', label: 'n = 9 readings (3² = 9, since error drops as 1/√n)' },
      ],
      correctId: 'c',
      why: 'To reduce standard error by a factor of k = 3, you need k² = 9 independent readings: 12 / √9 = 12 / 3 = 4 m!',
    },
  },
  'ps4-d2': {
    relatedItemId: 'prob-m8-p3',
    conceptLabel: 'Shared Bias Never Averages Out',
    transferCard: {
      id: 'ps4-d2__transfer',
      transferForId: 'ps4-d2',
      kind: 'trap',
      tag: 'Transfer Check · Shared Bias',
      prompt:
        'Every sensor in a 50-sensor array suffers the SAME room-temperature drift Z (Var = 4), plus independent pixel noise Wᵢ (Var = 100). As n → ∞, what does the average reading’s variance shrink toward?',
      choices: [
        { id: 'a', label: '0 — Law of Large Numbers kills all variance' },
        { id: 'b', label: '4 — the independent noise 100/n vanishes, but the shared drift Z (Var = 4) NEVER shrinks!' },
        { id: 'c', label: '104' },
      ],
      correctId: 'b',
      why: 'Average = Z + (1/n)∑Wᵢ. Its variance is Var(Z) + 100/n = 4 + 100/n → 4. Averaging only kills the independent terms!',
    },
  },
  'ps4-d3': {
    relatedItemId: 'prob-m8-p2',
    conceptLabel: 'LMMSE Residual Error (1 − ρ²)σ_Y²',
    transferCard: {
      id: 'ps4-d3__transfer',
      transferForId: 'ps4-d3',
      kind: 'mental-math',
      tag: 'Transfer Check · LMMSE Error',
      prompt:
        'House price Y has variance σ_Y² = 200. Predicting Y linearly from square footage X with correlation ρ = 0.5 leaves what LMMSE error MSE* = (1 − ρ²)σ_Y²?',
      choices: [
        { id: 'a', label: '150 — (1 − 0.5²) × 200 = 0.75 × 200 = 150' },
        { id: 'b', label: '100 — (1 − 0.5) × 200' },
        { id: 'c', label: '50 — 0.25 × 200' },
      ],
      correctId: 'a',
      why: 'Square ρ first! ρ² = 0.25 is the fraction of variance EXPLAINED, leaving 1 − 0.25 = 0.75 unexplained → 0.75 × 200 = 150.',
    },
  },
  'ps4-d4': {
    relatedItemId: 'prob-m10-p2',
    conceptLabel: '2-State Markov Stationary Balance',
    transferCard: {
      id: 'ps4-d4__transfer',
      transferForId: 'ps4-d4',
      kind: 'mental-math',
      tag: 'Transfer Check · 2-State Markov',
      prompt:
        'A Wi-Fi link flips Good→Bad with prob 0.2 and Bad→Good with prob 0.3 each second. In steady state, what % of time is the link Good?',
      choices: [
        { id: 'a', label: '40% (0.2 ÷ 0.5)' },
        { id: 'b', label: '60% — inflow 0.3 divided by (0.2 + 0.3) = 0.3 / 0.5' },
        { id: 'c', label: '70%' },
      ],
      correctId: 'b',
      why: 'Balance flow out vs flow in: 0.2·π_Good = 0.3·π_Bad ⇒ π_Good = 0.3 / (0.2 + 0.3) = 60%!',
    },
  },
  'ps4-d5': {
    relatedItemId: 'prob-m10-t1',
    conceptLabel: 'Row-Stochastic Markov Left Multiply',
    transferCard: {
      id: 'ps4-d5__transfer',
      transferForId: 'ps4-d5',
      kind: 'trap',
      tag: 'Transfer Check · Markov Multiply Side',
      prompt:
        'In a row-stochastic Markov chain (each row of P sums to 1), which equation defines the stationary distribution row vector π?',
      choices: [
        { id: 'a', label: 'π = P · πᵀ' },
        { id: 'b', label: 'π · P = π (with ∑ πᵢ = 1) — left-multiplying leaves the probability weights unchanged!' },
        { id: 'c', label: 'P · P = 0' },
      ],
      correctId: 'b',
      why: 'Because next step is p(n+1) = p(n)·P, steady state means one more step changes nothing: π·P = π (and entries sum to 1)!',
    },
  },

  'ps5-d1': {
    relatedItemId: 'prob-m9-p1',
    conceptLabel: 'Chebyshev Distribution-Free Bound',
    transferCard: {
      id: 'ps5-d1__transfer',
      transferForId: 'ps5-d1',
      kind: 'intuition',
      tag: 'Transfer Check · Unknown Shape',
      prompt:
        'Server latency has mean 40 ms and σ = 10 ms, with NO distribution shape stated. What is the tightest guaranteed upper bound on P(|X − 40| ≥ 20)?',
      choices: [
        { id: 'a', label: '1/4 = 25% — 20 ms is k = 2 standard deviations, so Chebyshev gives ≤ 1/2² = 1/4' },
        { id: 'b', label: '5% — using the Normal 2σ rule' },
        { id: 'c', label: '1/2 = 50% — using 1/k' },
      ],
      correctId: 'a',
      why: 'No shape given = Chebyshev (≤ 1/k²)! Here k = 20/10 = 2, so P(|X − μ| ≥ 2σ) ≤ 1/2² = 25% for ANY distribution!',
    },
  },
  'ps5-d2': {
    relatedItemId: 'prob-m3-p1',
    conceptLabel: 'Geometric Success-vs-Fail Parameter',
    transferCard: {
      id: 'ps5-d2__transfer',
      transferForId: 'ps5-d2',
      kind: 'intuition',
      tag: 'Transfer Check · Story Cue',
      prompt:
        'A robotic arm drops a bolt with prob 0.2 on each independent pickup. You keep retrying until the 1st clean pickup. What is the expected number of attempts?',
      choices: [
        { id: 'a', label: '5 attempts (1 / 0.2)' },
        { id: 'b', label: '1.25 attempts — success prob is p = 1 − 0.2 = 0.8, so E[K] = 1 / 0.8 = 1.25!' },
        { id: 'c', label: '0.8 attempts' },
      ],
      correctId: 'b',
      why: 'Always check whether the prompt gave FAIL prob or SUCCESS prob! Dropping is 0.2, so clean pickup is p = 0.8 → E[K] = 1/0.8 = 1.25.',
    },
  },
  'ps5-d3': {
    relatedItemId: 'prob-m9-p2',
    conceptLabel: 'CLT Continuity Correction (±0.5)',
    transferCard: {
      id: 'ps5-d3__transfer',
      transferForId: 'ps5-d3',
      kind: 'trap',
      tag: 'Transfer Check · Continuity Shift',
      prompt:
        'Using CLT to approximate the integer count P(S_100 ≥ 60), which continuity-corrected cutoff do you plug into the Normal z-score?',
      choices: [
        { id: 'a', label: '60.5 — moving past 60' },
        { id: 'b', label: '60.0 — no shift needed' },
        { id: 'c', label: '59.5 — starts at the left edge of bar 60 so the full integer 60 is included!' },
      ],
      correctId: 'c',
      why: 'The histogram bar for integer 60 covers [59.5, 60.5]. To INCLUDE 60 in "≥ 60", start at 59.5!',
    },
  },
  'ps5-d4': {
    relatedItemId: 'prob-m7-p1',
    conceptLabel: 'Jensen Inequality / E[g(X)] ≠ g(E[X])',
    transferCard: {
      id: 'ps5-d4__transfer',
      transferForId: 'ps5-d4',
      kind: 'trap',
      tag: 'Transfer Check · Jensen Nonlinearity',
      prompt:
        'A random resistor X is either 1 Ω or 3 Ω (50/50 chance, so E[X] = 2 Ω). Is average power E[X²] equal to (E[X])² = 4?',
      choices: [
        { id: 'a', label: 'NO — E[X²] = (1² + 3²)/2 = 5, which is strictly GREATER than 2² = 4 (by Var(X) = 1)!' },
        { id: 'b', label: 'Yes — squaring the mean gives E[X²]' },
        { id: 'c', label: 'NO — E[X²] is smaller than 4' },
      ],
      correctId: 'a',
      why: 'E[X²] = (E[X])² + Var(X) = 4 + 1 = 5! Whenever X varies, E[X²] is strictly bigger than (E[X])².',
    },
  },
  'ps5-d5': {
    relatedItemId: 'prob-m1-p2',
    conceptLabel: 'Symmetric Bayes Base-Rate Check',
    transferCard: {
      id: 'ps5-d5__transfer',
      transferForId: 'ps5-d5',
      kind: 'mental-math',
      tag: 'Transfer Check · Rapid Bayes',
      prompt:
        'Half of all emails are urgent (50/50). An AI tagger catches 80% of urgent mail and falsely tags 20% of normal mail. If an email gets tagged, what is the chance it is actually urgent?',
      choices: [
        { id: 'a', label: '60% (80% − 20%)' },
        { id: 'b', label: '50% — same as the base rate' },
        { id: 'c', label: '80% — 40 real urgent out of 50 total tagged (40 + 10)' },
      ],
      correctId: 'c',
      why: 'Out of 100 emails: 50 urgent → 40 tagged; 50 normal → 10 falsely tagged. 40 / (40 + 10) = 40/50 = 80%!',
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // LINEAR ALGEBRA — VMLS (25 cards)
  // ═══════════════════════════════════════════════════════════════════════════
  'las1-d1': {
    relatedItemId: 'la-m1-p2',
    conceptLabel: 'Dot Product & Angle Sign',
    transferCard: {
      id: 'las1-d1__transfer',
      transferForId: 'las1-d1',
      kind: 'mental-math',
      tag: 'Transfer Check · Dot Product',
      prompt:
        'Compute aᵀb for a = (3, −2, 1) and b = (−1, 4, 2). What does the sign tell you about the angle between them?',
      choices: [
        { id: 'a', label: '−9 (negative → obtuse angle > 90°, pointing generally opposite ways)' },
        { id: 'b', label: '+9 (acute angle < 90°)' },
        { id: 'c', label: '0 (perpendicular 90°)' },
      ],
      correctId: 'a',
      why: '3(−1) + (−2)(4) + 1(2) = −3 − 8 + 2 = −9. A negative dot product always means an obtuse angle (> 90°)!',
    },
  },
  'las1-d2': {
    relatedItemId: 'la-m2-t1',
    conceptLabel: 'Linear vs Affine Functions',
    transferCard: {
      id: 'las1-d2__transfer',
      transferForId: 'las1-d2',
      kind: 'trap',
      tag: 'Transfer Check · Linear vs Affine',
      prompt:
        'A rideshare fare is f(d, m) = 2.5d + 0.4m + 3.00 (base fee $3). Is f strictly LINEAR or AFFINE?',
      choices: [
        { id: 'a', label: 'Strictly linear because d and m have power 1' },
        { id: 'b', label: 'AFFINE — because f(0, 0) = $3 ≠ 0; a strictly linear map must map 0 to 0!' },
        { id: 'c', label: 'Nonlinear quadratic' },
      ],
      correctId: 'b',
      why: 'Any nonzero constant offset (+3.00) breaks f(0) = 0, making it an affine function aᵀx + b rather than strictly linear.',
    },
  },
  'las1-d3': {
    relatedItemId: 'la-m3-p1',
    conceptLabel: 'Pythagorean RMS Identity',
    transferCard: {
      id: 'las1-d3__transfer',
      transferForId: 'las1-d3',
      kind: 'mental-math',
      tag: 'Transfer Check · Pythagorean RMS',
      prompt:
        'A voltage trace has avg(x) = 6 V and std(x) = 8 V. What is its rms(x)?',
      choices: [
        { id: 'a', label: '14 V (6 + 8)' },
        { id: 'b', label: '7 V (average of 6 and 8)' },
        { id: 'c', label: '10 V — because rms² = avg² + std² = 36 + 64 = 100' },
      ],
      correctId: 'c',
      why: 'The mean vector and the demeaned wiggle vector are always perpendicular: rms(x) = √(6² + 8²) = √100 = 10 V!',
    },
  },
  'las1-d4': {
    relatedItemId: 'la-m3-p3',
    conceptLabel: 'Orthogonal vs Uncorrelated (Mean Centering)',
    transferCard: {
      id: 'las1-d4__transfer',
      transferForId: 'las1-d4',
      kind: 'trap',
      tag: 'Transfer Check · Centering Before Correlation',
      prompt:
        'Vectors a = (2, 0) and b = (0, 5) satisfy aᵀb = 0. After subtracting each vector’s mean, what is their correlation ρ(a, b)?',
      choices: [
        { id: 'a', label: 'ρ = −1 — centered ã = (+1, −1) and b̃ = (−2.5, +2.5) point in exact opposite directions!' },
        { id: 'b', label: 'ρ = 0 — dot product 0 always gives correlation 0' },
        { id: 'c', label: 'ρ = +1' },
      ],
      correctId: 'a',
      why: 'Correlation is the cosine of the angle AFTER subtracting each vector’s average. Here ã and b̃ are exact negative multiples → ρ = −1!',
    },
  },
  'las1-d5': {
    relatedItemId: 'la-m3-p2',
    conceptLabel: 'Vector Chebyshev Outlier Bound',
    transferCard: {
      id: 'las1-d5__transfer',
      transferForId: 'las1-d5',
      kind: 'mental-math',
      tag: 'Transfer Check · Vector Chebyshev',
      prompt:
        'A vector of 200 sensor errors has rms(x) = 3. At most how many entries can satisfy |xᵢ| ≥ 15?',
      choices: [
        { id: 'a', label: 'At most 40 entries (3/15 = 20%)' },
        { id: 'b', label: 'At most 8 entries — fraction ≤ (3/15)² = (1/5)² = 4% of 200 = 8' },
        { id: 'c', label: 'At most 20 entries' },
      ],
      correctId: 'b',
      why: 'Square the ratio! Fraction ≤ (rms / a)² = (3/15)² = 1/25 = 4%. 4% of 200 entries = at most 8 entries!',
    },
  },

  'las2-d1': {
    relatedItemId: 'la-m4-t1',
    conceptLabel: 'Incidence Matrix Dimensions (A vs Aᵀ)',
    transferCard: {
      id: 'las2-d1__transfer',
      transferForId: 'las2-d1',
      kind: 'intuition',
      tag: 'Transfer Check · Matrix Dimensions',
      prompt:
        'A power grid has 5 buses (nodes) and 9 power lines (edges), so incidence matrix A is 5 × 9. If x is a 9-vector of line currents, what does Ax compute?',
      choices: [
        { id: 'a', label: 'Voltage drop across each of the 9 lines' },
        { id: 'b', label: 'A 5-vector: net current balance (flow conservation) at each of the 5 buses!' },
        { id: 'c', label: 'Total power squared' },
      ],
      correctId: 'b',
      why: '(5 × 9) × (9 × 1) produces a 5-vector — one number per NODE, giving net flow out of every bus (Ax = 0 means Kirchhoff flow conservation)!',
    },
  },
  'las2-d2': {
    relatedItemId: 'la-m4-p1',
    conceptLabel: 'Dirichlet Energy ‖Aᵀv‖²',
    transferCard: {
      id: 'las2-d2__transfer',
      transferForId: 'las2-d2',
      kind: 'mental-math',
      tag: 'Transfer Check · Dirichlet Energy',
      prompt:
        'Three connected nodes (1 → 2 → 3) have potentials v = (5, 8, 9). What is the Dirichlet energy ‖Aᵀv‖²?',
      choices: [
        { id: 'a', label: '10 — edge drops are (3, 1), so 3² + 1² = 9 + 1 = 10' },
        { id: 'b', label: '4 — just 3 + 1' },
        { id: 'c', label: '√10 ≈ 3.16' },
      ],
      correctId: 'a',
      why: 'Square each edge drop and add (no square root!): (8−5)² + (9−8)² = 9 + 1 = 10.',
    },
  },
  'las2-d3': {
    relatedItemId: 'la-m6-p3',
    conceptLabel: 'Column-Stochastic Conservation Matrix',
    transferCard: {
      id: 'las2-d3__transfer',
      transferForId: 'las2-d3',
      kind: 'trap',
      tag: 'Transfer Check · Conservation Matrix',
      prompt:
        'In a linear dynamics model x_{t+1} = A x_t where x_t tracks fractions of users across 4 plans (always summing to 100%), what must hold for matrix A?',
      choices: [
        { id: 'a', label: 'Every row of A sums to 1' },
        { id: 'b', label: 'A must be symmetric' },
        { id: 'c', label: 'Every COLUMN of A sums to 1 so 1ᵀ(Ax_t) = 1ᵀx_t = 1!' },
      ],
      correctId: 'c',
      why: 'Because x_t is a COLUMN vector multiplied on the right (Ax_t), column j redistributes 100% of group j across tomorrow’s states → columns sum to 1!',
    },
  },
  'las2-d4': {
    relatedItemId: 'la-m4-p3',
    conceptLabel: 'Discrete Convolution Length (n + m − 1)',
    transferCard: {
      id: 'las2-d4__transfer',
      transferForId: 'las2-d4',
      kind: 'mental-math',
      tag: 'Transfer Check · Convolution Length',
      prompt:
        'You convolve a length-6 signal with a length-4 smoothing kernel (c = a * b). What is the length of c?',
      choices: [
        { id: 'a', label: '10 (6 + 4)' },
        { id: 'b', label: '9 (n + m − 1 = 6 + 4 − 1)' },
        { id: 'c', label: '6 (longer vector length)' },
      ],
      correctId: 'b',
      why: 'Always n + m − 1: 6 + 4 − 1 = 9 output samples!',
    },
  },
  'las2-d5': {
    relatedItemId: 'la-m5-p2',
    conceptLabel: 'Jacobian Shape & Index Order',
    transferCard: {
      id: 'las2-d5__transfer',
      transferForId: 'las2-d5',
      kind: 'trap',
      tag: 'Transfer Check · Jacobian Index Order',
      prompt:
        'A robot kinematic map f(x) takes 4 joint angles (x₁..x₄) and outputs 3 spatial coordinates (f₁, f₂, f₃). What shape is Jacobian Df(z) and what is entry (3, 2)?',
      choices: [
        { id: 'a', label: '4 × 3 matrix; entry (3, 2) is ∂f₂/∂x₃' },
        { id: 'b', label: '3 × 4 matrix; entry (3, 2) is ∂f₃/∂x₂ (output row 3, input col 2)' },
        { id: 'c', label: '3 × 4 matrix; entry (3, 2) is ∂f₂/∂x₃' },
      ],
      correctId: 'b',
      why: 'Jacobian shape is ALWAYS (outputs × inputs) = 3 × 4, and entry (i, j) = ∂f_i / ∂x_j → row 3, col 2 is ∂f₃/∂x₂!',
    },
  },

  'las3-d1': {
    relatedItemId: 'la-m7-p1',
    conceptLabel: 'Orthogonality of Least-Squares Residual',
    transferCard: {
      id: 'las3-d1__transfer',
      transferForId: 'las3-d1',
      kind: 'intuition',
      tag: 'Transfer Check · 90° Shadow Rule',
      prompt:
        'A teammate claims x̂ minimizes ‖Ax − b‖², with residual r̂ = Ax̂ − b. You compute Aᵀr̂ and get (0, 2.5). What does that tell you?',
      choices: [
        { id: 'a', label: 'x̂ is NOT optimal — because Aᵀr̂ ≠ 0, tweaking weight x₂ can shrink the squared error even further!' },
        { id: 'b', label: 'x̂ IS optimal, with minimum error 2.5' },
        { id: 'c', label: 'Matrix A must be singular' },
      ],
      correctId: 'a',
      why: 'At the true least-squares minimum, the residual r̂ MUST be perpendicular to every column of A (Aᵀr̂ = 0). Nonzero entry 2.5 proves you can still improve x̂!',
    },
  },
  'las3-d2': {
    relatedItemId: 'la-m7-p4',
    conceptLabel: '1D Projection / Least Squares',
    transferCard: {
      id: 'las3-d2__transfer',
      transferForId: 'las3-d2',
      kind: 'mental-math',
      tag: 'Transfer Check · 1D Best Fit',
      prompt:
        'Find the scalar x̂ minimizing ‖x̂·a − b‖² for a = (2, 1) and b = (4, 7).',
      choices: [
        { id: 'a', label: 'x̂ = 5 (aᵀa = 5)' },
        { id: 'b', label: 'x̂ = 15 (aᵀb = 15)' },
        { id: 'c', label: 'x̂ = 3 (aᵀb / aᵀa = (2×4 + 1×7) / (2² + 1²) = 15 / 5 = 3)' },
      ],
      correctId: 'c',
      why: '1D least squares is always dot(a, b) / ‖a‖² = (8 + 7) / (4 + 1) = 15 / 5 = 3!',
    },
  },
  'las3-d3': {
    relatedItemId: 'la-m7-t1',
    conceptLabel: 'Linearly Independent Columns for AᵀA',
    transferCard: {
      id: 'las3-d3__transfer',
      transferForId: 'las3-d3',
      kind: 'trap',
      tag: 'Transfer Check · Invertible AᵀA',
      prompt:
        'A housing regression matrix A (200 homes × 4 features) includes both "area in sq ft" and "area in sq meters." What happens when you try to invert AᵀA?',
      choices: [
        { id: 'a', label: 'AᵀA is SINGULAR (not invertible) because one column is a constant multiple of another!' },
        { id: 'b', label: 'It works fine because 200 ≫ 4' },
        { id: 'c', label: 'It doubles the prediction accuracy' },
      ],
      correctId: 'a',
      why: 'Duplicate/collinear features create linearly dependent columns, so AᵀA has a zero eigenvalue and cannot be inverted without dropping one column or adding Ridge λI!',
    },
  },
  'las3-d4': {
    relatedItemId: 'la-m8-p3',
    conceptLabel: 'Recall vs Precision Denominator',
    transferCard: {
      id: 'las3-d4__transfer',
      transferForId: 'las3-d4',
      kind: 'trap',
      tag: 'Transfer Check · Recall vs Precision',
      prompt:
        'A fraud model catches 40 true frauds (TP), misses 10 true frauds (FN), and flags 40 innocent people (FP). What is its PRECISION?',
      choices: [
        { id: 'a', label: '80% (40 / 50)' },
        { id: 'b', label: '50% — Precision = TP / (TP + FP) = 40 / (40 + 40) = 40 / 80' },
        { id: 'c', label: '44% (40 / 90)' },
      ],
      correctId: 'b',
      why: 'Precision asks: "Of the 80 total ALARMS (40 real + 40 false), how many were real?" → 40/80 = 50%. (Recall is 40/50 = 80%!)',
    },
  },
  'las3-d5': {
    relatedItemId: 'la-m8-t1',
    conceptLabel: 'Generalization vs Overfitting',
    transferCard: {
      id: 'las3-d5__transfer',
      transferForId: 'las3-d5',
      kind: 'intuition',
      tag: 'Transfer Check · Overfitting',
      prompt:
        'Model A has training RMS = 0.02 and validation RMS = 1.90. Model B has training RMS = 0.35 and validation RMS = 0.38. Which model generalizes better?',
      choices: [
        { id: 'a', label: 'Model A — its training error is 17× smaller' },
        { id: 'b', label: 'Model B — huge train-vs-val gap on Model A signals severe overfitting to training noise!' },
        { id: 'c', label: 'They are tied' },
      ],
      correctId: 'b',
      why: 'Only out-of-sample validation error measures real-world accuracy. Model B’s tiny gap (0.35 vs 0.38) beats Model A’s memorized 0.02→1.90 blowup!',
    },
  },

  'las4-d1': {
    relatedItemId: 'la-m9-p2',
    conceptLabel: 'Ridge √λ Block Stacking',
    transferCard: {
      id: 'las4-d1__transfer',
      transferForId: 'las4-d1',
      kind: 'trap',
      tag: 'Transfer Check · √λ Stacking',
      prompt:
        'You rewrite min ‖Ax − b‖² + 16‖x‖² as a single least-squares problem ‖[A ; c·I]x − [b ; 0]‖². What must c equal?',
      choices: [
        { id: 'a', label: 'c = 16' },
        { id: 'b', label: 'c = 256' },
        { id: 'c', label: 'c = 4 (= √16), because squaring ‖4x‖² yields 16‖x‖²!' },
      ],
      correctId: 'c',
      why: 'Inside the squared norm, ‖c·I·x‖² = c²‖x‖², so you MUST put c = √λ = √16 = 4 in the stacked matrix!',
    },
  },
  'las4-d2': {
    relatedItemId: 'la-m9-p1',
    conceptLabel: 'Scalar Ridge Shrinkage Formula',
    transferCard: {
      id: 'las4-d2__transfer',
      transferForId: 'las4-d2',
      kind: 'mental-math',
      tag: 'Transfer Check · Scalar Ridge',
      prompt:
        'Minimize (3x − 12)² + 3·x² (a = 3, b = 12, λ = 3). What is the optimal x̂ = (a·b) / (a² + λ)?',
      choices: [
        { id: 'a', label: 'x̂ = 3 — (3×12) / (9 + 3) = 36 / 12 = 3' },
        { id: 'b', label: 'x̂ = 4 — ignoring λ' },
        { id: 'c', label: 'x̂ = 6' },
      ],
      correctId: 'a',
      why: 'a² + λ = 9 + 3 = 12, and a·b = 36, so x̂ = 36/12 = 3 (shrunk down from the unregularized 4)!',
    },
  },
  'las4-d3': {
    relatedItemId: 'la-m9-t1',
    conceptLabel: 'Positive-Definite Ridge Guarantee',
    transferCard: {
      id: 'las4-d3__transfer',
      transferForId: 'las4-d3',
      kind: 'intuition',
      tag: 'Transfer Check · Why Tikhonov Never Breaks',
      prompt:
        'Even if A is the all-zeros matrix (A = 0), is AᵀA + 0.01·I invertible?',
      choices: [
        { id: 'a', label: 'NO — A = 0 has rank 0' },
        { id: 'b', label: 'YES — it equals 0.01·I, which is trivially invertible (inverse = 100·I)!' },
        { id: 'c', label: 'Only if λ ≥ 1' },
      ],
      correctId: 'b',
      why: 'For ANY matrix A and ANY λ > 0, adding λI pushes every eigenvalue up by at least λ > 0, guaranteeing AᵀA + λI is always invertible!',
    },
  },
  'las4-d4': {
    relatedItemId: 'la-m10-p1',
    conceptLabel: 'Minimum-Norm Right Inverse',
    transferCard: {
      id: 'las4-d4__transfer',
      transferForId: 'las4-d4',
      kind: 'mental-math',
      tag: 'Transfer Check · Least Norm',
      prompt:
        'Find the shortest vector x = (x₁, x₂) satisfying 2x₁ + 4x₂ = 40 using x̂ = (d / CCᵀ)·c.',
      choices: [
        { id: 'a', label: '(20, 0)' },
        { id: 'b', label: '(4, 8) — since CCᵀ = 2² + 4² = 20, scale (2, 4) by 40/20 = 2' },
        { id: 'c', label: '(8, 6)' },
      ],
      correctId: 'b',
      why: 'CCᵀ = 4 + 16 = 20. Scaling c = (2, 4) by 40/20 = 2 gives (4, 8): check 2(4) + 4(8) = 40, and it is strictly perpendicular to the constraint line!',
    },
  },
  'las4-d5': {
    relatedItemId: 'la-m10-p2',
    conceptLabel: 'KKT Block System Dimensions',
    transferCard: {
      id: 'las4-d5__transfer',
      transferForId: 'las4-d5',
      kind: 'trap',
      tag: 'Transfer Check · KKT Matrix Size',
      prompt:
        'You solve constrained least squares with m = 1,000 measurements, n = 10 parameters, and p = 4 hard constraints. What is the size of the square KKT matrix?',
      choices: [
        { id: 'a', label: '1,004 × 1,004' },
        { id: 'b', label: '1,014 × 1,014' },
        { id: 'c', label: '14 × 14 (= (n + p) × (n + p)) — the 1,000 rows compress into 10 × 10 AᵀA!' },
      ],
      correctId: 'c',
      why: 'KKT size depends ONLY on unknowns n plus constraints p: (10 + 4) × (10 + 4) = 14 × 14 — independent of m = 1,000!',
    },
  },

  'las5-d1': {
    relatedItemId: 'la-m10-p1',
    conceptLabel: 'Tall Left-Inverse vs Wide Right-Inverse',
    transferCard: {
      id: 'las5-d1__transfer',
      transferForId: 'las5-d1',
      kind: 'intuition',
      tag: 'Transfer Check · Pick the Inverse',
      prompt:
        'Matrix A is TALL (50 measurements, 4 independent unknowns) and you want the least-squares best fit to Ax ≈ b. Which pseudoinverse applies?',
      choices: [
        { id: 'a', label: 'Right inverse Aᵀ(AAᵀ)⁻¹b' },
        { id: 'b', label: 'Left inverse (AᵀA)⁻¹Aᵀb — because AᵀA is 4 × 4 and invertible!' },
        { id: 'c', label: 'Plain A⁻¹b' },
      ],
      correctId: 'b',
      why: 'Tall (more rows than cols) → AᵀA is small (4×4) and invertible → Left inverse (AᵀA)⁻¹Aᵀb. Wide → Right inverse Cᵀ(CCᵀ)⁻¹d!',
    },
  },
  'las5-d2': {
    relatedItemId: 'la-m10-t1',
    conceptLabel: 'KKT Stacked-Column Invertibility',
    transferCard: {
      id: 'las5-d2__transfer',
      transferForId: 'las5-d2',
      kind: 'trap',
      tag: 'Transfer Check · KKT Invertibility',
      prompt:
        'In min ‖Ax − b‖² subject to Cx = d, suppose C has 2 identical rows (row 2 = 3 × row 1). Even if AᵀA is invertible, is the KKT matrix invertible?',
      choices: [
        { id: 'a', label: 'NO — KKT requires C to have linearly INDEPENDENT ROWS; redundant constraint rows make KKT singular!' },
        { id: 'b', label: 'YES — because AᵀA is invertible' },
        { id: 'c', label: 'YES — as long as d₂ = 3d₁' },
      ],
      correctId: 'a',
      why: 'KKT needs BOTH conditions: (1) C has linearly independent rows, and (2) [A; C] has linearly independent columns. Duplicate rows in C immediately kill KKT invertibility!',
    },
  },
  'las5-d3': {
    relatedItemId: 'la-m7-p3',
    conceptLabel: 'QR Complexity Scaling (2mn²)',
    transferCard: {
      id: 'las5-d3__transfer',
      transferForId: 'las5-d3',
      kind: 'mental-math',
      tag: 'Transfer Check · QR Complexity',
      prompt:
        'QR least squares costs ~2mn² flops. If you keep features n fixed and TRIPLE the number of data rows m (m → 3m), how much longer does it take?',
      choices: [
        { id: 'a', label: '9× longer' },
        { id: 'b', label: '3× longer — cost is LINEAR in rows m (only n is squared!)' },
        { id: 'c', label: '27× longer' },
      ],
      correctId: 'b',
      why: 'In 2mn², m appears to the 1st power (3× rows = 3× time), whereas n appears squared!',
    },
  },
  'las5-d4': {
    relatedItemId: 'la-m9-p3',
    conceptLabel: 'Soft Penalty vs Hard Constraint',
    transferCard: {
      id: 'las5-d4__transfer',
      transferForId: 'las5-d4',
      kind: 'intuition',
      tag: 'Transfer Check · Soft vs Hard',
      prompt:
        'You want predictions Ax ≈ b while gently discouraging huge weights ‖x‖² (small trade-off allowed, no hard equality rule). Which tool fits?',
      choices: [
        { id: 'a', label: 'Tikhonov / Ridge Regularization (min ‖Ax − b‖² + λ‖x‖²) — soft trade-off knob λ' },
        { id: 'b', label: 'Hard KKT constraint Cx = d' },
        { id: 'c', label: 'Minimum-norm right inverse' },
      ],
      correctId: 'a',
      why: 'Gentle trade-off without exact equality rules → soft penalty λ (Ridge/Tikhonov). Exact "must equal" rules → KKT / Least Norm!',
    },
  },
  'las5-d5': {
    relatedItemId: 'la-m10-p4',
    conceptLabel: 'Cubic Spline Interior Knot Constraints',
    transferCard: {
      id: 'las5-d5__transfer',
      transferForId: 'las5-d5',
      kind: 'mental-math',
      tag: 'Transfer Check · Spline Knots',
      prompt:
        'You join FOUR cubic segments smoothly across 3 interior knots (matching height and slope at every knot). How many linear knot-continuity constraints does that create?',
      choices: [
        { id: 'a', label: '3 constraints' },
        { id: 'b', label: '6 constraints (2 equations per knot × 3 interior knots)' },
        { id: 'c', label: '12 constraints' },
      ],
      correctId: 'b',
      why: 'Each interior knot enforces 2 linear equations (height match + 1st-derivative slope match): 3 × 2 = 6 constraints!',
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // SIGNALS & SYSTEMS — EE-SNS (25 cards)
  // ═══════════════════════════════════════════════════════════════════════════
  'snss1-d1': {
    relatedItemId: 'sns-m1-p2',
    conceptLabel: 'Time Shift Then Scale Ordering',
    transferCard: {
      id: 'snss1-d1__transfer',
      transferForId: 'snss1-d1',
      kind: 'mental-math',
      tag: 'Transfer Check · Shift Then Scale',
      prompt:
        'A pulse x(t) starts at t = 0. Where does that start point land in y(t) = x(3t + 9)?',
      choices: [
        { id: 'a', label: 't = −3 — set 3t + 9 = 0 ⇒ 3t = −9 ⇒ t = −3 (shift left 9, then ÷3)' },
        { id: 'b', label: 't = +3' },
        { id: 'c', label: 't = −9' },
      ],
      correctId: 'a',
      why: 'Always verify by plugging back in! At t = −3, 3(−3) + 9 = 0 (the original start!). Shift first (−9), scale second (÷3).',
    },
  },
  'snss1-d2': {
    relatedItemId: 'sns-m1-t1',
    conceptLabel: 'Time-Reversal / Scaling Causality',
    transferCard: {
      id: 'snss1-d2__transfer',
      transferForId: 'snss1-d2',
      kind: 'trap',
      tag: 'Transfer Check · Reversal Causality',
      prompt:
        'Consider the time-reversal playback system y(t) = x(−t). Is it causal?',
      choices: [
        { id: 'a', label: 'Yes — it never scales the speed' },
        { id: 'b', label: 'NO — at t = −2 it needs x(+2), which is 4 seconds in the future!' },
        { id: 'c', label: 'Yes — for all negative times' },
      ],
      correctId: 'b',
      why: 'Pick t = −2: y(−2) = x(+2). Since +2 > −2, the output depends on a future input → non-causal (and time-varying)!',
    },
  },
  'snss1-d3': {
    relatedItemId: 'sns-m2-p1',
    conceptLabel: 'BIBO Impulse Sum Stability',
    transferCard: {
      id: 'snss1-d3__transfer',
      transferForId: 'snss1-d3',
      kind: 'mental-math',
      tag: 'Transfer Check · BIBO Check',
      prompt:
        'A discrete causal filter has impulse response h[n] = (0.8)ⁿ for n ≥ 0. What is ∑ |h[n]|, and is it BIBO stable?',
      choices: [
        { id: 'a', label: 'Sum = 5 (< ∞) → YES, BIBO stable (1 / (1 − 0.8) = 5)' },
        { id: 'b', label: 'Sum = 0.8 → stable' },
        { id: 'c', label: 'Sum = ∞ → unstable' },
      ],
      correctId: 'a',
      why: 'Geometric sum 1 / (1 − 0.8) = 1 / 0.2 = 5 < ∞! Since the absolute sum is finite, the system is guaranteed BIBO stable.',
    },
  },
  'snss1-d4': {
    relatedItemId: 'sns-m3-t1',
    conceptLabel: 'Delay Operator R-Root vs z-Pole Reciprocal',
    transferCard: {
      id: 'snss1-d4__transfer',
      transferForId: 'snss1-d4',
      kind: 'trap',
      tag: 'Transfer Check · Delay Operator R vs Pole',
      prompt:
        'A discrete feedback loop has H(R) = 1 / (1 − 0.4R). Setting 1 − 0.4R = 0 gives R = 2.5. What is the actual pole p, and is it stable?',
      choices: [
        { id: 'a', label: 'Pole p = 2.5 (unstable)' },
        { id: 'b', label: 'Pole p = 0.4 (= 1 / 2.5) → STABLE (decays cleanly as 0.4ⁿ!)' },
        { id: 'c', label: 'Pole p = −0.4' },
      ],
      correctId: 'b',
      why: 'Since R = z⁻¹, pole p = 1 / R_root = 1 / 2.5 = 0.4! Because |0.4| < 1, echoes shrink 60% every step → rock-solid stable!',
    },
  },
  'snss1-d5': {
    relatedItemId: 'sns-m1-p1',
    conceptLabel: 'Even / Odd Signal Decomposition',
    transferCard: {
      id: 'snss1-d5__transfer',
      transferForId: 'snss1-d5',
      kind: 'mental-math',
      tag: 'Transfer Check · Odd Part',
      prompt:
        'A signal has x(4) = 14 and x(−4) = −2. What is its ODD component x_o(4) = ½[x(4) − x(−4)]?',
      choices: [
        { id: 'a', label: '6 — that is the even part (14 + (−2)) / 2' },
        { id: 'b', label: '16' },
        { id: 'c', label: '8 — half-difference (14 − (−2)) / 2 = 16 / 2 = 8' },
      ],
      correctId: 'c',
      why: 'Odd part = ½[x(t) − x(−t)] = (14 − (−2))/2 = 16/2 = 8! Quick check: even (6) + odd (8) = 14 = x(4).',
    },
  },

  'snss2-d1': {
    relatedItemId: 'sns-m4-t1',
    conceptLabel: 'Z-Plane Unit-Circle Stability Magnitude',
    transferCard: {
      id: 'snss2-d1__transfer',
      transferForId: 'snss2-d1',
      kind: 'intuition',
      tag: 'Transfer Check · Echo Stability Fence',
      prompt:
        'A causal digital filter has complex poles at z = 0.6 ± 0.6j (distance |z| = √(0.36 + 0.36) ≈ 0.85). Is it BIBO stable?',
      choices: [
        { id: 'a', label: 'YES — |z| ≈ 0.85 < 1 sits strictly INSIDE the unit circle, so the ringing dies out!' },
        { id: 'b', label: 'NO — complex poles always oscillate forever' },
        { id: 'c', label: 'NO — positive real part 0.6 means unstable' },
      ],
      correctId: 'a',
      why: 'In the z-plane, ONLY radius |z| < 1 decides causal stability! Complex angle creates oscillation, while radius 0.85 < 1 damps it to 0.',
    },
  },
  'snss2-d2': {
    relatedItemId: 'sns-m4-t2',
    conceptLabel: 's-Plane vs z-Plane Stability Fence',
    transferCard: {
      id: 'snss2-d2__transfer',
      transferForId: 'snss2-d2',
      kind: 'trap',
      tag: 'Transfer Check · z-Plane vs s-Plane',
      prompt:
        'A continuous-time Laplace system has a causal pole at s = −5. A classmate claims "its magnitude |−5| = 5 > 1, so it’s unstable!" What did they mix up?',
      choices: [
        { id: 'a', label: 'Nothing — s = −5 really explodes' },
        { id: 'b', label: 'They applied the discrete z-plane circle rule to the continuous s-plane — Re(s) = −5 < 0 is super STABLE (e^(−5t))!' },
        { id: 'c', label: 'Laplace poles must be imaginary to be stable' },
      ],
      correctId: 'b',
      why: 'Continuous s-plane uses LEFT HALF-PLANE (Re(s) < 0 → e^(−5t) decays fast!). Magnitude < 1 is ONLY for discrete z-plane!',
    },
  },
  'snss2-d3': {
    relatedItemId: 'sns-m5-p1',
    conceptLabel: 'Ring ROC Causality & Stability',
    transferCard: {
      id: 'snss2-d3__transfer',
      transferForId: 'snss2-d3',
      kind: 'intuition',
      tag: 'Transfer Check · Ring ROC',
      prompt:
        'A Z-transform has poles at |z| = 0.2 and |z| = 0.8, with ROC 0.2 < |z| < 0.8. Is this system BIBO stable?',
      choices: [
        { id: 'a', label: 'YES — all poles are inside the unit circle' },
        { id: 'b', label: 'NO — the unit circle |z| = 1 does NOT lie inside the ring 0.2 < |z| < 0.8!' },
        { id: 'c', label: 'YES — all ring ROCs are stable' },
      ],
      correctId: 'b',
      why: 'A system is BIBO stable if and only if its ROC CONTAINS the unit circle |z| = 1! Here 1 > 0.8 sits outside the ring → unstable!',
    },
  },
  'snss2-d4': {
    relatedItemId: 'sns-m5-p2',
    conceptLabel: 'Discrete DC Steady Gain H(z = 1)',
    transferCard: {
      id: 'snss2-d4__transfer',
      transferForId: 'snss2-d4',
      kind: 'mental-math',
      tag: 'Transfer Check · DC Steady Gain',
      prompt:
        'A causal filter satisfies y[n] = 2·x[n] + 0.5·y[n−1]. Feeding constant x[n] = 1 forever makes y[n] settle to what steady value?',
      choices: [
        { id: 'a', label: '4 — H(1) = 2 / (1 − 0.5) = 2 / 0.5 = 4' },
        { id: 'b', label: '2.5' },
        { id: 'c', label: '1' },
      ],
      correctId: 'a',
      why: 'Set y[n] = y[n−1] = Y and x[n] = 1: Y = 2 + 0.5Y ⇒ 0.5Y = 2 ⇒ Y = 4!',
    },
  },
  'snss2-d5': {
    relatedItemId: 'sns-m4-p2',
    conceptLabel: 'Dominant Slowest-Decay Pole',
    transferCard: {
      id: 'snss2-d5__transfer',
      transferForId: 'snss2-d5',
      kind: 'intuition',
      tag: 'Transfer Check · Dominant Mode',
      prompt:
        'A causal continuous-time system has poles at s = −0.5 and s = −12. After 5 seconds, which mode dominates the transient?',
      choices: [
        { id: 'a', label: 's = −12 — larger number always dominates' },
        { id: 'b', label: 's = −0.5 — closest to the jω-axis (e^(−2.5) ≈ 0.08 lingers far longer than e^(−60) ≈ 0!)' },
        { id: 'c', label: 'Both decay at the exact same speed' },
      ],
      correctId: 'b',
      why: 'In continuous time, the pole closest to Re(s) = 0 decays the slowest and governs the long-term tail!',
    },
  },

  'snss3-d1': {
    relatedItemId: 'sns-m6-p1',
    conceptLabel: 'Nyquist Minimum Sampling Rate (f_s > 2 f_max)',
    transferCard: {
      id: 'snss3-d1__transfer',
      transferForId: 'snss3-d1',
      kind: 'mental-math',
      tag: 'Transfer Check · Nyquist Rate',
      prompt:
        'A biomedical ECG signal has bandwidth up to f_max = 150 Hz. What is the strict minimum sampling rate f_s needed to avoid aliasing?',
      choices: [
        { id: 'a', label: 'Strictly above 150 Hz' },
        { id: 'b', label: 'Strictly above 75 Hz' },
        { id: 'c', label: 'Strictly above 300 Hz (f_s > 2 × 150 Hz)' },
      ],
      correctId: 'c',
      why: 'Nyquist always requires strictly MORE than twice the highest frequency: f_s > 2·f_max = 300 Hz!',
    },
  },
  'snss3-d2': {
    relatedItemId: 'sns-m6-t1',
    conceptLabel: 'Aliasing vs ADC Quantization Bits',
    transferCard: {
      id: 'snss3-d2__transfer',
      transferForId: 'snss3-d2',
      kind: 'trap',
      tag: 'Transfer Check · Aliasing vs Bits',
      prompt:
        'A 10 kHz tone is sampled at 12 kHz (alias folds to 2 kHz). Which hardware change ACTUALLY eliminates that fake 2 kHz alias?',
      choices: [
        { id: 'a', label: 'Double the ADC bit depth from 10-bit to 20-bit' },
        { id: 'b', label: 'Raise the sampling rate above 20 kHz (or put an analog anti-aliasing low-pass filter BEFORE the sampler)!' },
        { id: 'c', label: 'Apply a digital filter AFTER sampling' },
      ],
      correctId: 'b',
      why: 'Once folded to 2 kHz, no digital filter or extra ADC bits can tell it apart from a real 2 kHz wave! You must sample > 20 kHz or low-pass filter BEFORE sampling.',
    },
  },
  'snss3-d3': {
    relatedItemId: 'sns-m7-t1',
    conceptLabel: 'Laplace Final Value Theorem Precondition',
    transferCard: {
      id: 'snss3-d3__transfer',
      transferForId: 'snss3-d3',
      kind: 'trap',
      tag: 'Transfer Check · Illegal FVT',
      prompt:
        'A growing signal has X(s) = 1 / (s − 2) (which is e^(2t) → ∞). What happens if you blindly apply FVT lim_{s→0} s·X(s)?',
      choices: [
        { id: 'a', label: 'It falsely outputs 0 — FVT is ILLEGAL because the pole s = +2 is in the right half-plane!' },
        { id: 'b', label: 'It accurately shows e^(2t) settles to 0' },
        { id: 'c', label: 'It returns −0.5' },
      ],
      correctId: 'a',
      why: 'Never apply FVT without checking every pole of s·X(s)! A pole at s = +2 > 0 blows up to ∞, so FVT is completely invalid.',
    },
  },
  'snss3-d4': {
    relatedItemId: 'sns-m7-p2',
    conceptLabel: 'Legal Laplace Final Value Computation',
    transferCard: {
      id: 'snss3-d4__transfer',
      transferForId: 'snss3-d4',
      kind: 'mental-math',
      tag: 'Transfer Check · Laplace FVT',
      prompt:
        'A damped system has step response X(s) = 18 / (s(s + 3)(s + 2)). All poles of s·X(s) are strictly negative (−3, −2). What is its steady-state value?',
      choices: [
        { id: 'a', label: '18' },
        { id: 'b', label: '3 — lim_{s→0} s·X(s) = 18 / (3 × 2) = 18 / 6 = 3' },
        { id: 'c', label: '0' },
      ],
      correctId: 'b',
      why: 'Cancel the s at the origin, verify remaining poles (−3, −2) are in the LHP, then plug s = 0 → 18 / (3 × 2) = 3!',
    },
  },
  'snss3-d5': {
    relatedItemId: 'sns-m8-p1',
    conceptLabel: 'Time Convolution ↔ Transform Multiplication',
    transferCard: {
      id: 'snss3-d5__transfer',
      transferForId: 'snss3-d5',
      kind: 'intuition',
      tag: 'Transfer Check · Cascade Transforms',
      prompt:
        'Two LTI filters with impulse responses h₁(t) and h₂(t) are wired in series (cascade). How do you combine their Laplace transfer functions H₁(s) and H₂(s)?',
      choices: [
        { id: 'a', label: 'Add them: H₁(s) + H₂(s)' },
        { id: 'b', label: 'Convolve them in s: H₁(s) * H₂(s)' },
        { id: 'c', label: 'Simply MULTIPLY them: H_total(s) = H₁(s) · H₂(s)!' },
      ],
      correctId: 'c',
      why: 'Series cascade in time = convolution h₁ * h₂, which becomes effortless multiplication H₁(s)·H₂(s) in the Laplace domain! (Parallel branches ADD.)',
    },
  },

  'snss4-d1': {
    relatedItemId: 'sns-m10-p1',
    conceptLabel: 'Time–Bandwidth Reciprocity',
    transferCard: {
      id: 'snss4-d1__transfer',
      transferForId: 'snss4-d1',
      kind: 'intuition',
      tag: 'Transfer Check · Time–Bandwidth Squeeze',
      prompt:
        'You stretch a rectangular time pulse to 3× its original duration (T → 3T). What happens to the width of its frequency spectrum?',
      choices: [
        { id: 'a', label: 'It compresses to 1/3 as wide (longer, smoother pulse = narrower bandwidth!)' },
        { id: 'b', label: 'It stretches 3× wider' },
        { id: 'c', label: 'It stays unchanged' },
      ],
      correctId: 'a',
      why: 'Time and frequency are inverse twins: stretching by 3× in time squeezes the spectrum by 1/3 in frequency!',
    },
  },
  'snss4-d2': {
    relatedItemId: 'sns-m11-p5',
    conceptLabel: 'FFT Zero-Padding Length (L + M − 1)',
    transferCard: {
      id: 'snss4-d2__transfer',
      transferForId: 'snss4-d2',
      kind: 'mental-math',
      tag: 'Transfer Check · FFT Zero-Padding',
      prompt:
        'You want linear convolution of a length-10 signal with a length-7 filter via FFT. What is the minimum FFT size N to prevent circular wrap-around?',
      choices: [
        { id: 'a', label: 'N = 10' },
        { id: 'b', label: 'N = 16 (L + M − 1 = 10 + 7 − 1 = 16, which is already a power of 2!)' },
        { id: 'c', label: 'N = 17' },
      ],
      correctId: 'b',
      why: 'L + M − 1 = 10 + 7 − 1 = 16! Any N < 16 wraps the tail back onto the first samples.',
    },
  },
  'snss4-d3': {
    relatedItemId: 'sns-m9-p3',
    conceptLabel: '−3 dB Cutoff = Half Power (0.707 Amplitude)',
    transferCard: {
      id: 'snss4-d3__transfer',
      transferForId: 'snss4-d3',
      kind: 'trap',
      tag: 'Transfer Check · −3 dB Cutoff',
      prompt:
        'A filter drops signal POWER to 50% of its passband value at frequency ω_c. What is the drop in decibels (dB) and the amplitude ratio?',
      choices: [
        { id: 'a', label: '−6 dB and 0.50 amplitude' },
        { id: 'b', label: '−3 dB and 1/√2 ≈ 0.707 amplitude!' },
        { id: 'c', label: '−50 dB and 0.50 amplitude' },
      ],
      correctId: 'b',
      why: '10·log₁₀(0.5) ≈ −3 dB (half power), and because power ∝ amplitude², half power corresponds to amplitude 1/√2 ≈ 0.707!',
    },
  },
  'snss4-d4': {
    relatedItemId: 'sns-m10-t1',
    conceptLabel: 'Time Delay Only Alters Phase',
    transferCard: {
      id: 'snss4-d4__transfer',
      transferForId: 'snss4-d4',
      kind: 'trap',
      tag: 'Transfer Check · Time Delay & Magnitude',
      prompt:
        'A signal is shifted earlier in time: g(t) = x(t + 10). What is the relationship between |G(jω)| and |X(jω)|?',
      choices: [
        { id: 'a', label: '|G(jω)| = |X(jω)| — shifting in time only multiplies by e^(+j10ω), whose magnitude is ALWAYS 1!' },
        { id: 'b', label: '|G(jω)| = 10·|X(jω)|' },
        { id: 'c', label: '|G(jω)| = |X(j(ω + 10))|' },
      ],
      correctId: 'a',
      why: 'A pure time shift never changes frequency amplitudes (|e^(jωt₀)| = 1) — it ONLY adds a linear phase tilt!',
    },
  },
  'snss4-d5': {
    relatedItemId: 'sns-m9-p4',
    conceptLabel: 'Bode Decade Roll-Off (−20 dB/dec per pole)',
    transferCard: {
      id: 'snss4-d5__transfer',
      transferForId: 'snss4-d5',
      kind: 'mental-math',
      tag: 'Transfer Check · Bode Slope',
      prompt:
        'A 2nd-order low-pass filter (two poles at ω_c = 50 rad/s) rolls off at −40 dB/decade above cutoff. Roughly how much does it attenuate ω = 500 rad/s?',
      choices: [
        { id: 'a', label: '−20 dB' },
        { id: 'b', label: '−40 dB (500 is 1 decade above 50 → 1 × −40 dB, or 100× smaller amplitude!)' },
        { id: 'c', label: '−80 dB' },
      ],
      correctId: 'b',
      why: '500 / 50 = 10 (exactly 1 decade). At −40 dB/decade, 1 decade gives −40 dB attenuation!',
    },
  },

  'snss5-d1': {
    relatedItemId: 'sns-m9-p1',
    conceptLabel: 'Transform Domain Selector (FS vs CTFT vs Z)',
    transferCard: {
      id: 'snss5-d1__transfer',
      transferForId: 'snss5-d1',
      kind: 'intuition',
      tag: 'Transfer Check · Pick the Transform',
      prompt:
        'A single non-repeating continuous radar chirp lasts 2 milliseconds and then is zero forever. Which transform gives its continuous frequency spectrum?',
      choices: [
        { id: 'a', label: 'Fourier Series (requires periodic repetition)' },
        { id: 'b', label: 'CTFT (Continuous-Time Fourier Transform — non-periodic continuous pulse → continuous spectrum!)' },
        { id: 'c', label: 'Z-Transform (discrete sequences only)' },
      ],
      correctId: 'b',
      why: 'Continuous + Non-periodic → CTFT! (Continuous + Periodic → Fourier Series; Discrete → DTFT/DFT/Z.)',
    },
  },
  'snss5-d2': {
    relatedItemId: 'sns-m4-t2',
    conceptLabel: 's-Plane to z-Plane Mapping (z = e^(sT))',
    transferCard: {
      id: 'snss5-d2__transfer',
      transferForId: 'snss5-d2',
      kind: 'trap',
      tag: 'Transfer Check · Stability Plane Mapping',
      prompt:
        'Under z = e^(sT), where does the continuous-time imaginary stability boundary (s = jω, Re(s) = 0) map in the discrete z-plane?',
      choices: [
        { id: 'a', label: 'Directly onto the UNIT CIRCLE |z| = 1 (since |e^(jωT)| = 1)!' },
        { id: 'b', label: 'Onto the imaginary z-axis' },
        { id: 'c', label: 'To the origin z = 0' },
      ],
      correctId: 'a',
      why: '|e^(jωT)| = 1 for every ω! That is why the jω-axis in the s-plane wraps directly onto the unit circle |z| = 1 in the z-plane.',
    },
  },
  'snss5-d3': {
    relatedItemId: 'sns-m11-p3',
    conceptLabel: 'Radix-2 FFT Speedup Formula',
    transferCard: {
      id: 'snss5-d3__transfer',
      transferForId: 'snss5-d3',
      kind: 'mental-math',
      tag: 'Transfer Check · FFT Speedup',
      prompt:
        'For N = 256 samples (log₂ 256 = 8), what is the Radix-2 FFT multiplication speedup 2N / log₂ N vs direct DFT?',
      choices: [
        { id: 'a', label: '32× faster' },
        { id: 'b', label: '256× faster' },
        { id: 'c', label: '64× faster (2 × 256 / 8 = 512 / 8 = 64×)' },
      ],
      correctId: 'c',
      why: '4N² / (2N log₂ N) = 2N / log₂ N = 512 / 8 = 64× fewer real multiplications!',
    },
  },
  'snss5-d4': {
    relatedItemId: 'sns-m9-t1',
    conceptLabel: 'Gibbs ~9% Discontinuity Overshoot',
    transferCard: {
      id: 'snss5-d4__transfer',
      transferForId: 'snss5-d4',
      kind: 'intuition',
      tag: 'Transfer Check · Gibbs Ringing',
      prompt:
        'When approximating a discontinuous square wave with N Fourier harmonics, increasing N from 50 to 5,000 makes the Gibbs ringing spike:',
      choices: [
        { id: 'a', label: 'Squeeze much NARROWER toward the jump while keeping the EXACT same ~9% peak overshoot!' },
        { id: 'b', label: 'Disappear completely to 0% overshoot' },
        { id: 'c', label: 'Spread wider across the flat plateau' },
      ],
      correctId: 'a',
      why: 'More harmonics narrow the energy of the ringing, but the peak height right next to any jump discontinuity stays locked at ~9% of the step size!',
    },
  },
  'snss5-d5': {
    relatedItemId: 'sns-m10-p2',
    conceptLabel: 'CTFT Zero-Frequency Area Property',
    transferCard: {
      id: 'snss5-d5__transfer',
      transferForId: 'snss5-d5',
      kind: 'mental-math',
      tag: 'Transfer Check · DC Area Moment',
      prompt:
        'A triangular pulse has base width 6 seconds and peak height 5 (area = ½ × base × height). What is its CTFT at ω = 0, X(j0)?',
      choices: [
        { id: 'a', label: '30 (base × height)' },
        { id: 'b', label: '15 — X(j0) equals total area = ½ × 6 × 5 = 15!' },
        { id: 'c', label: '5 (peak height)' },
      ],
      correctId: 'b',
      why: 'X(j0) = ∫ x(t) dt = area of the triangle = ½(6)(5) = 15. Zero calculus required!',
    },
  },
};
