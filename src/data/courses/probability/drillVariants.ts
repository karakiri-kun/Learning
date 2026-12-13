import type { CramDrillVariantSpec } from '../../math/cramDrillVariants';

export const PROBABILITY_DRILL_VARIANTS: Readonly<Record<string, CramDrillVariantSpec>> = {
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
};
