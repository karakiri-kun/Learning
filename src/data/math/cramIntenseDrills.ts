/**
 * Curated plain-English "Intense Intuition Drill" decks for all 15 Cram Stages
 * across Probability, Linear Algebra, and Signals & Systems.
 *
 * Every card uses everyday language first, explicitly defines any math terms
 * it introduces, and gives a concrete mental-math or trap explanation.
 */

import type { CramDrillCard } from '../../utils/math/cramDrillEngine';

export const CRAM_INTENSE_DRILLS: Readonly<Record<string, readonly CramDrillCard[]>> = {
  // ═══════════════════════════════════════════════════════════════════════════
  // PROBABILITY & STOCHASTICS (Stages 1–5)
  // ═══════════════════════════════════════════════════════════════════════════
  'cram-s1': [
    {
      id: 'ps1-d1',
      kind: 'intuition',
      tag: 'Core Idea · Sample Space',
      prompt:
        'You roll a fair 6-sided die. Before looking, all 6 faces {1, 2, 3, 4, 5, 6} are possible (this full list is called the "sample space"). A friend peeks and says "it’s an EVEN number." What is now the chance it is a 6?',
      choices: [
        { id: 'a', label: '1/6 — a die always has 6 sides' },
        { id: 'b', label: '1/3 — knowing it is even shrinks the list of possibilities to {2, 4, 6}' },
        { id: 'c', label: '1/2 — even numbers are half the die' },
      ],
      correctId: 'b',
      why: 'That is literally all "conditioning" means! Your clue ("even") crosses out {1, 3, 5}, shrinking your universe of possibilities from 6 faces down to 3 faces {2, 4, 6}. One of those 3 is a 6, so P(6 | Even) = 1/3.',
      glossaryTip: 'Sample space (S) = the full menu of every outcome that could possibly happen.',
    },
    {
      id: 'ps1-d2',
      kind: 'mental-math',
      tag: 'Mental Math · Bayes Funnel',
      prompt:
        'Out of 1,000 people tested, 40 are truly sick and test positive (TP), while 160 are healthy false alarms (FP). If YOUR test comes back positive, what is your chance of actually being sick?',
      choices: [
        { id: 'a', label: '4% (40 ÷ 1,000)' },
        { id: 'b', label: '20% (40 ÷ 200 positive tests)' },
        { id: 'c', label: '25% (40 ÷ 160 false alarms)' },
      ],
      correctId: 'b',
      why: 'Ignore everyone who tested negative! Only 40 + 160 = 200 people tested positive. Of those 200 flagged people, 40 are truly sick: 40 / 200 = 20%. Always divide True Positives by (True Positives + False Positives).',
    },
    {
      id: 'ps1-d3',
      kind: 'trap',
      tag: 'Exam Trap · Flipping the Bar',
      prompt:
        'A lie detector catches 95% of liars — written P(Beep | Liar) = 95%. The machine beeps on Alex. Does this mean there is a 95% chance Alex is lying?',
      choices: [
        { id: 'a', label: 'Yes — 95% accurate means 95% chance Alex lied' },
        { id: 'b', label: 'No — P(Beep | Liar) is NOT the same as P(Liar | Beep); you must know how rare liars are and the false-alarm rate' },
        { id: 'c', label: 'Yes, as long as more than 100 people are tested' },
      ],
      correctId: 'b',
      why: 'Swapping P(A | B) with P(B | A) is the #1 Bayes exam trap (the Prosecutor’s Fallacy). If almost everyone tells the truth and the machine falsely beeps on 10% of honest people, most beeps are false alarms!',
      glossaryTip: 'Read the vertical bar "|" as "GIVEN": P(Liar | Beep) = chance of lying GIVEN it beeped.',
    },
    {
      id: 'ps1-d4',
      kind: 'trap',
      tag: 'Exam Trap · Disjoint vs Independent',
      prompt:
        'Two events CANNOT happen at the same time (like rolling a 2 and rolling a 5 on one die — called "mutually exclusive" or "disjoint"). Are they independent?',
      choices: [
        { id: 'a', label: 'Yes — they do not overlap, so they do not affect each other' },
        { id: 'b', label: 'NO — if one happens, the other becomes 0% possible, so they strongly affect each other!' },
        { id: 'c', label: 'Only if both have probability 0.5' },
      ],
      correctId: 'b',
      why: 'Independent means "knowing A happened gives ZERO new information about B." Disjoint events are the EXACT OPPOSITE: knowing you rolled a 2 immediately tells you P(5 | 2) = 0 (dropped from 1/6 to 0!).',
      glossaryTip: 'Disjoint (no overlap: P(A∩B)=0) ≠ Independent (unrelated: P(A∩B)=P(A)·P(B)).',
    },
    {
      id: 'ps1-d5',
      kind: 'mental-math',
      tag: 'Mental Math · Two Factories',
      prompt:
        'Factory A makes 50% of all phones (10% broken). Factory B makes 50% (2% broken). Out of 100 phones total, how many are broken — and if you grab a broken one, what fraction came from A?',
      choices: [
        { id: 'a', label: '6 broken total; 5 out of 6 (~83%) came from Factory A' },
        { id: 'b', label: '12 broken total; 10 out of 12 came from Factory A' },
        { id: 'c', label: '6 broken total; 50% came from Factory A because both make half the phones' },
      ],
      correctId: 'a',
      why: 'Out of 100 phones: 50 come from A → 10% of 50 = 5 broken. 50 come from B → 2% of 50 = 1 broken. Total broken = 5 + 1 = 6. Given it is broken, 5/6 ≈ 83.3% came from Factory A!',
    },
    {
      id: 'ps1-d6',
      kind: 'intuition',
      tag: 'Base-Rate Gut Check',
      prompt:
        'You test for a super-rare defect (1 in 1,000 parts). Your scanner catches 100% of bad parts, but falsely flags 1% of good parts. If the scanner flags a part, roughly what is the chance it is actually bad?',
      choices: [
        { id: 'a', label: 'About 99% — only a 1% false-alarm rate!' },
        { id: 'b', label: 'About 9% — 1 real bad part vs ~10 false alarms' },
        { id: 'c', label: 'Exactly 50%' },
      ],
      correctId: 'b',
      why: 'Picture 1,000 parts: 1 is bad (1 caught) and 999 are good (1% ≈ 10 falsely flagged). Out of 11 total flags, only 1 is real: 1/11 ≈ 9.1%. Even a tiny 1% false alarm rate swamps a 0.1% defect!',
    },
  ],

  'cram-s2': [
    {
      id: 'ps2-d1',
      kind: 'intuition',
      tag: 'Story Match · Fixed n vs Waiting',
      prompt:
        'You flip a biased coin (p = 0.2 heads) 15 times and count how many heads you get. Which model fits this story?',
      choices: [
        { id: 'a', label: 'Binomial(n = 15, p = 0.2) — fixed number of tries, counting successes' },
        { id: 'b', label: 'Geometric(p = 0.2) — repeating until the first head' },
        { id: 'c', label: 'Poisson — random arrivals over continuous time' },
      ],
      correctId: 'a',
      why: 'Any time you know the total number of tries BEFORE you start (n = 15) and count how many succeed, it is Binomial(n, p). Geometric has NO fixed n — it stops the moment you hit your first success.',
    },
    {
      id: 'ps2-d2',
      kind: 'mental-math',
      tag: 'Mental Math · Window Scaling',
      prompt:
        'Customers walk into a cafe randomly (Poisson) at an average rate of λ = 3 per hour. What is the expected count μ in a 20-minute window?',
      choices: [
        { id: 'a', label: 'μ = 3 (the rate never changes)' },
        { id: 'b', label: 'μ = 1 (3 per hour × 1/3 hour)' },
        { id: 'c', label: 'μ = 60 (3 × 20 minutes)' },
      ],
      correctId: 'b',
      why: 'Always match units! 20 minutes is 1/3 of an hour, so μ = λt = 3 × (1/3) = 1 expected customer. Plugging 3 instead of 1 is the #1 Poisson mistake.',
    },
    {
      id: 'ps2-d3',
      kind: 'trap',
      tag: 'Exam Trap · Memoryless Wait',
      prompt:
        'Buses arrive with an Exponential waiting time averaging 10 minutes. You have already waited 15 minutes with no bus. What is your expected ADDITIONAL wait from right now?',
      choices: [
        { id: 'a', label: '0 minutes — a bus is overdue!' },
        { id: 'b', label: '5 minutes — half the average is left' },
        { id: 'c', label: '10 minutes — Exponential wait times have ZERO memory of how long you waited' },
      ],
      correctId: 'c',
      why: 'Memoryless means the clock completely resets every instant: past waiting does NOT make the next arrival "due." Your expected remaining wait is still the full 10 minutes.',
    },
    {
      id: 'ps2-d4',
      kind: 'intuition',
      tag: 'Bridge · Poisson ↔ Exponential',
      prompt:
        'Which statement is 100% identical to saying "the wait time until the 1st email is MORE than 5 minutes" (T₁ > 5)?',
      choices: [
        { id: 'a', label: 'Exactly 0 emails arrive during the first 5 minutes (N(5) = 0)' },
        { id: 'b', label: 'At least 1 email arrives during the first 5 minutes (N(5) ≥ 1)' },
        { id: 'c', label: 'The average email rate drops to 0' },
      ],
      correctId: 'a',
      why: 'Waiting more than 5 minutes for the 1st email is literally the exact same event as getting ZERO emails in [0, 5]! That is why P(T₁ > t) = P(N(t) = 0) = e^(−λt).',
    },
    {
      id: 'ps2-d5',
      kind: 'trap',
      tag: 'Exam Trap · Bell Curve Notation',
      prompt:
        'A sensor’s voltage follows Normal N(μ = 10, σ² = 16). To convert x = 14 into a standard z-score, what do you divide (14 − 10) by?',
      choices: [
        { id: 'a', label: 'Divide by 16 → z = 0.25' },
        { id: 'b', label: 'Divide by 4 (= √16) → z = 1.0' },
        { id: 'c', label: 'Divide by 10 → z = 0.4' },
      ],
      correctId: 'b',
      why: 'In N(μ, σ²), the second number is VARIANCE (σ² = 16), NOT standard deviation! You must take the square root first: σ = √16 = 4, so z = (14 − 10) / 4 = 1.0.',
    },
  ],

  'cram-s3': [
    {
      id: 'ps3-d1',
      kind: 'mental-math',
      tag: 'Mental Math · Adding Spreads',
      prompt:
        'Stock X has spread σ_X = 3 and Stock Y has spread σ_Y = 4, and they are uncorrelated (ρ = 0). What is the spread σ(X + Y) of their sum?',
      choices: [
        { id: 'a', label: '7 (just add 3 + 4)' },
        { id: 'b', label: '5 (variances add: √(3² + 4²) = √25 = 5)' },
        { id: 'c', label: '25 (add 3² + 4² without taking the root)' },
      ],
      correctId: 'b',
      why: 'Standard deviations NEVER add directly! Square them first into variances (9 + 16 = 25), then take the square root to get back to standard deviation (√25 = 5).',
    },
    {
      id: 'ps3-d2',
      kind: 'intuition',
      tag: 'Core Idea · Negative Correlation',
      prompt:
        'Two investments have negative correlation (ρ = −0.8): when one goes up, the other usually goes down. Compared to two independent investments, their combined portfolio X + Y has:',
      choices: [
        { id: 'a', label: 'SMALLER variance — opposite swings partially cancel out' },
        { id: 'b', label: 'LARGER variance — negative correlation increases risk' },
        { id: 'c', label: 'The exact same variance' },
      ],
      correctId: 'a',
      why: 'Var(X + Y) = Var(X) + Var(Y) + 2·Cov(X, Y). When ρ < 0, the +2·Cov term is NEGATIVE, subtracting risk and calming the combined total!',
    },
    {
      id: 'ps3-d3',
      kind: 'trap',
      tag: 'Exam Trap · Triangle Region',
      prompt:
        'A 2D pair (X, Y) only exists inside the triangle 0 ≤ y ≤ x ≤ 1 (never outside it). Can X and Y possibly be independent?',
      choices: [
        { id: 'a', label: 'Yes, if the formula f(x, y) is constant' },
        { id: 'b', label: 'NO — knowing x = 0.2 forces y ≤ 0.2, so their allowed region is not a rectangle!' },
        { id: 'c', label: 'Only if their correlation is 0' },
      ],
      correctId: 'b',
      why: 'Instant 2-second exam kill-shot: for independent variables, the allowed (x, y) region MUST be a rectangle where x’s range never restricts y’s range. Any triangle or circle immediately kills independence!',
    },
    {
      id: 'ps3-d4',
      kind: 'trap',
      tag: 'Exam Trap · Cov = 0 vs Independent',
      prompt:
        'You pick X uniformly from {−1, 0, +1} and set Y = X². Clearly Y is 100% controlled by X, yet Cov(X, Y) = 0. What does this prove?',
      choices: [
        { id: 'a', label: 'Zero covariance only rules out a STRAIGHT-LINE tilt — curved patterns can still be strongly dependent' },
        { id: 'b', label: 'X and Y are secretly independent' },
        { id: 'c', label: 'Cov(X, Y) cannot equal 0 unless Y is constant' },
      ],
      correctId: 'a',
      why: 'Correlation/covariance only measures straight-line tilt. A symmetric U-shape (Y = X²) tilts equally left and right, canceling to Cov = 0 despite 100% dependence! (Only Jointly Gaussian pairs turn Cov = 0 into independence.)',
    },
    {
      id: 'ps3-d5',
      kind: 'mental-math',
      tag: 'Mental Math · Tower Law',
      prompt:
        'A shop gets an average of 10 customers per hour, and each customer spends $6 on average (independent of crowd size). By the Tower Law E[E[Total | N]], what is the average hourly revenue?',
      choices: [
        { id: 'a', label: '$16 ($10 + $6)' },
        { id: 'b', label: '$60 (10 customers × $6 each)' },
        { id: 'c', label: 'Cannot be found without knowing the exact customer distribution' },
      ],
      correctId: 'b',
      why: 'Tower Law in plain English: pretend N is fixed (expected total = 6N), then average over N → E[6N] = 6·E[N] = 6 × 10 = $60!',
    },
  ],

  'cram-s4': [
    {
      id: 'ps4-d1',
      kind: 'mental-math',
      tag: 'Mental Math · Noise Shrinking',
      prompt:
        'One noisy thermometer reading has typical error σ = 8°. To cut the average reading’s error in HALF (down to 4°), how many independent readings must you average?',
      choices: [
        { id: 'a', label: 'n = 2 readings' },
        { id: 'b', label: 'n = 4 readings (error shrinks by 1/√n, so √4 = 2× better)' },
        { id: 'c', label: 'n = 8 readings' },
      ],
      correctId: 'b',
      why: 'Standard error of a sample average is σ / √n. To cut error by 2×, you need 2² = 4× as many samples! To cut error by 10×, you need 100× as many samples.',
    },
    {
      id: 'ps4-d2',
      kind: 'trap',
      tag: 'Exam Trap · Shared Bias',
      prompt:
        'A bathroom scale is miscalibrated by a fixed +2 kg offset, plus random jitter each time you step on it. If you weigh yourself 1,000 times and average the readings, what happens to that +2 kg offset?',
      choices: [
        { id: 'a', label: 'It averages out to 0 by the Law of Large Numbers' },
        { id: 'b', label: 'It NEVER disappears — averaging only kills independent random jitter, not a shared bias!' },
        { id: 'c', label: 'It shrinks to 2 / √1000 kg' },
      ],
      correctId: 'b',
      why: 'If the same bias B is added to EVERY reading, the average is (true + B + jitter_avg) → true + B. Averaging never fixes a shared calibration error!',
    },
    {
      id: 'ps4-d3',
      kind: 'mental-math',
      tag: 'Mental Math · LMMSE Error',
      prompt:
        'Exam score Y has variance σ_Y² = 100. You predict Y using study hours X with correlation ρ = 0.6. What is the leftover mean-squared error MSE* = (1 − ρ²)σ_Y²?',
      choices: [
        { id: 'a', label: '40 (using 1 − 0.6)' },
        { id: 'b', label: '64 (using 1 − 0.6² = 1 − 0.36 = 0.64 → 64)' },
        { id: 'c', label: '36 (just ρ² × 100)' },
      ],
      correctId: 'b',
      why: 'Always SQUARE ρ! Correlation ρ = 0.6 explains ρ² = 36% of the variance, leaving (1 − 0.36) = 64% as unexplained error (MSE* = 64).',
    },
    {
      id: 'ps4-d4',
      kind: 'mental-math',
      tag: 'Mental Math · 2-State Markov',
      prompt:
        'A server hops between Up and Down: Up→Down has prob 0.1, Down→Up has prob 0.4. In the long run, what % of time is the server Up?',
      choices: [
        { id: 'a', label: '80% — inflow rate 0.4 divided by (0.1 + 0.4)' },
        { id: 'b', label: '20% — leaving rate 0.1 divided by (0.1 + 0.4)' },
        { id: 'c', label: '50% — all 2-state chains settle to half and half' },
      ],
      correctId: 'a',
      why: 'In steady state, traffic leaving Up must equal traffic entering Up: 0.1·π_Up = 0.4·π_Down. Because it recovers 4× faster than it crashes, it spends 4× as much time Up: 0.4 / (0.1 + 0.4) = 80%!',
    },
    {
      id: 'ps4-d5',
      kind: 'trap',
      tag: 'Exam Trap · Markov Multiply Side',
      prompt:
        'In a probability Markov chain where every ROW of matrix P adds up to 1, how do you get next step’s state probabilities p(1) from starting row vector p(0)?',
      choices: [
        { id: 'a', label: 'Multiply on the LEFT: p(1) = p(0) · P' },
        { id: 'b', label: 'Multiply on the RIGHT: p(1) = P · p(0)ᵀ' },
        { id: 'c', label: 'Both give the exact same probabilities' },
      ],
      correctId: 'a',
      why: 'Row i of P holds "where you go FROM state i." Multiplying row vector p(0) on the LEFT mixes those rows with your starting weights so the resulting probabilities still sum to 1.',
    },
  ],

  'cram-s5': [
    {
      id: 'ps5-d1',
      kind: 'intuition',
      tag: 'Exam Spotter · Unknown Shape',
      prompt:
        'An exam says: "Average battery life is 50h with σ = 5h. Nothing else is known about its shape. Bound the chance it differs from 50h by at least 15h." Which tool MUST you use?',
      choices: [
        { id: 'a', label: 'Chebyshev Inequality (≤ 1/k² = 1/9) — works for ANY distribution shape' },
        { id: 'b', label: 'Normal bell curve Φ(3)' },
        { id: 'c', label: 'Poisson formula' },
      ],
      correctId: 'a',
      why: '"Nothing else known about its shape" is the neon sign for Chebyshev! Here 15h is k = 15/5 = 3 standard deviations away, so the guaranteed worst-case bound is 1/3² = 1/9 ≈ 11.1%.',
    },
    {
      id: 'ps5-d2',
      kind: 'intuition',
      tag: 'Exam Spotter · Story Cue',
      prompt:
        'Prompt reads: "Packets fail independently with prob 0.05. What is the average number of transmissions until the 1st success?" Pick the exact model and number:',
      choices: [
        { id: 'a', label: 'Geometric(p = 0.95), average = 1 / 0.95 ≈ 1.05 tries' },
        { id: 'b', label: 'Geometric(p = 0.05), average = 1 / 0.05 = 20 tries' },
        { id: 'c', label: 'Poisson(0.05)' },
      ],
      correctId: 'a',
      why: 'Watch the wording! "Fail with prob 0.05" means SUCCESS prob is p = 1 − 0.05 = 0.95! Repeating until 1st success is Geometric(p = 0.95) with E[K] = 1/0.95 ≈ 1.05.',
    },
    {
      id: 'ps5-d3',
      kind: 'trap',
      tag: 'Exam Trap · Continuity Shift',
      prompt:
        'You use a continuous bell curve (CLT) to approximate the discrete integer count P(S_50 ≤ 20). Which cutoff number do you plug into the z-score?',
      choices: [
        { id: 'a', label: '20.5 — to cover the whole histogram bar sitting on integer 20' },
        { id: 'b', label: '19.5 — to exclude 20' },
        { id: 'c', label: 'Exactly 20.0' },
      ],
      correctId: 'a',
      why: 'Integer 20 spans [19.5, 20.5]. To include all of 20 in "≤ 20", stop at 20.5! (For "≥ 20", start at 19.5.)',
    },
    {
      id: 'ps5-d4',
      kind: 'trap',
      tag: 'Exam Trap · Jensen Nonlinearity',
      prompt:
        'You drive 100 km at a random speed V (either 50 km/h or 100 km/h, 50/50 chance). Is average travel time E[100/V] equal to 100 / E[V]?',
      choices: [
        { id: 'a', label: 'Yes — averages pass straight through division' },
        { id: 'b', label: 'NO — exact average is (2h + 1h)/2 = 1.5h, which is LARGER than 100/75 = 1.33h!' },
        { id: 'c', label: 'Only when V is always positive' },
      ],
      correctId: 'b',
      why: 'Never plug an average into a curved/nonlinear function like 1/V or X²! Because 1/V curves upward (convex), Jensen’s inequality guarantees E[1/V] ≥ 1/E[V].',
    },
    {
      id: 'ps5-d5',
      kind: 'mental-math',
      tag: 'Mental Math · Rapid Bayes',
      prompt:
        'A spam filter catches 90% of spam and flags 10% of real emails. Half of all mail is spam (50/50). If an email lands in Spam, what is the chance it is actually spam?',
      choices: [
        { id: 'a', label: '90% — 45 real spam caught out of 50 total flagged (45 + 5)' },
        { id: 'b', label: '50% — because half of all mail is spam' },
        { id: 'c', label: '80% — 90% minus 10%' },
      ],
      correctId: 'a',
      why: 'Out of 100 emails: 50 spam → 45 caught. 50 real → 5 falsely flagged. Out of 50 total flagged, 45/50 = 90% are truly spam! Notice how a 50% base rate makes the test shine.',
    },
  ],

  // ═══════════════════════════════════════════════════════════════════════════
  // LINEAR ALGEBRA (VMLS · Stages 1–5)
  // ═══════════════════════════════════════════════════════════════════════════
  'la-cram-s1': [
    {
      id: 'las1-d1',
      kind: 'mental-math',
      tag: 'Mental Math · Dot Product',
      prompt:
        'Compute the dot product aᵀb for a = (2, −1, 3) and b = (4, 5, 1). What does the sign tell you about the angle between them?',
      choices: [
        { id: 'a', label: '6 (positive → angle is less than 90°, pointing generally the same way)' },
        { id: 'b', label: '16 (2×4 + 1×5 + 3×1)' },
        { id: 'c', label: '0 (they meet at 90°)' },
      ],
      correctId: 'a',
      why: 'Multiply matching slots and sum: 2(4) + (−1)(5) + 3(1) = 8 − 5 + 3 = 6. Positive dot product always means an acute angle (< 90°); 0 means 90°; negative means obtuse (> 90°).',
    },
    {
      id: 'las1-d2',
      kind: 'trap',
      tag: 'Exam Trap · Linear vs Affine',
      prompt:
        'Temperature conversion F(C) = 1.8·C + 32 is a straight line. In Linear Algebra, is F(C) a strictly LINEAR function?',
      choices: [
        { id: 'a', label: 'Yes — its graph is a straight line' },
        { id: 'b', label: 'NO — because F(0) = 32 ≠ 0, it is an AFFINE function (linear + offset)' },
        { id: 'c', label: 'Yes, because the slope 1.8 is positive' },
      ],
      correctId: 'b',
      why: 'A strictly linear function MUST pass through the origin: f(0) = 0! Adding a constant +32 makes it an affine function aᵀx + b, where weighted averages only work if the weights sum to 1.',
    },
    {
      id: 'las1-d3',
      kind: 'mental-math',
      tag: 'Mental Math · Pythagorean RMS',
      prompt:
        'A noisy audio signal has average value avg(x) = 3 and standard deviation std(x) = 4. What is its root-mean-square size rms(x)?',
      choices: [
        { id: 'a', label: '5 — because rms² = avg² + std² = 3² + 4² = 25' },
        { id: 'b', label: '7 — just add avg + std' },
        { id: 'c', label: '4 — rms is always equal to std' },
      ],
      correctId: 'a',
      why: 'Think of a right triangle: average (DC offset) and centered wiggle (std) are always 90° apart, so rms(x) = √(avg² + std²) = √(9 + 16) = 5 — regardless of how many samples n you have!',
    },
    {
      id: 'las1-d4',
      kind: 'trap',
      tag: 'Exam Trap · 90° Yet −100% Correlated',
      prompt:
        'Arrows a = (1, 0) and b = (0, 1) meet at 90° (aᵀb = 0). Why is their correlation ρ = −1 instead of 0?',
      choices: [
        { id: 'a', label: 'Because correlation first subtracts each list’s average (0.5), giving ã = (+0.5, −0.5) and b̃ = (−0.5, +0.5) — exact opposites!' },
        { id: 'b', label: 'Because all 2D unit vectors have ρ = −1' },
        { id: 'c', label: 'It actually IS 0; orthogonal always means uncorrelated' },
      ],
      correctId: 'a',
      why: 'Never skip subtracting the mean! After centering, whenever a goes up (+0.5), b goes down (−0.5) in perfect lockstep → correlation ρ = −1.',
    },
    {
      id: 'las1-d5',
      kind: 'mental-math',
      tag: 'Mental Math · Vector Chebyshev',
      prompt:
        'A list of 100 numbers has rms(x) = 2. At most how many entries can have size |xᵢ| ≥ 10?',
      choices: [
        { id: 'a', label: 'At most 4 entries — fraction ≤ (2/10)² = 4% of 100' },
        { id: 'b', label: 'At most 20 entries — fraction ≤ 2/10 = 20% of 100' },
        { id: 'c', label: 'At most 50 entries' },
      ],
      correctId: 'a',
      why: 'Vector Chebyshev says fraction ≤ (rms / threshold)² = (2 / 10)² = 0.04 = 4%. Out of 100 entries, at most 4 can reach ±10!',
    },
  ],

  'la-cram-s2': [
    {
      id: 'las2-d1',
      kind: 'intuition',
      tag: 'Core Idea · Matrix Dimensions',
      prompt:
        'A directed network has 4 nodes and 6 edges, so its incidence matrix A is 4 × 6. What does multiplying Aᵀv (6 × 4 times 4 × 1) compute?',
      choices: [
        { id: 'a', label: 'One number per EDGE: the potential drop (v_head − v_tail) across each of the 6 edges' },
        { id: 'b', label: 'One number per NODE: net flow out of each node' },
        { id: 'c', label: 'The matrix determinant' },
      ],
      correctId: 'a',
      why: 'Always check the output length! Aᵀv has length 6 (= number of edges), measuring the height difference across every edge. Ax has length 4 (= number of nodes), measuring net flow at every node.',
    },
    {
      id: 'las2-d2',
      kind: 'mental-math',
      tag: 'Mental Math · Dirichlet Energy',
      prompt:
        'Three towns in a line (1 → 2 → 3) have temperatures v = (10, 12, 16). What is the roughness (Dirichlet energy ‖Aᵀv‖²)?',
      choices: [
        { id: 'a', label: '20 — edge drops are (2, 4), so 2² + 4² = 4 + 16 = 20' },
        { id: 'b', label: '6 — sum of drops 2 + 4' },
        { id: 'c', label: '√20 ≈ 4.47' },
      ],
      correctId: 'a',
      why: 'Dirichlet energy is the SQUARED norm of all edge differences (no square root!). Drops are 12−10 = 2 and 16−12 = 4, so energy = 2² + 4² = 20.',
    },
    {
      id: 'las2-d3',
      kind: 'trap',
      tag: 'Exam Trap · Epidemic Conservation',
      prompt:
        'In the epidemic update x_{t+1} = A x_t, nobody enters or leaves the city (total population stays 100%). What must be true about matrix A?',
      choices: [
        { id: 'a', label: 'Every COLUMN of A sums to 1 (100% of each group is placed somewhere tomorrow)' },
        { id: 'b', label: 'Every ROW of A sums to 1' },
        { id: 'c', label: 'Every diagonal entry of A must equal 1' },
      ],
      correctId: 'a',
      why: 'Column j of A shows where 100% of today’s group j goes tomorrow (staying healthy, getting sick, etc.). So every COLUMN must sum to 1 (1ᵀA = 1ᵀ)!',
    },
    {
      id: 'las2-d4',
      kind: 'mental-math',
      tag: 'Mental Math · Convolution Length',
      prompt:
        'You convolve a length-5 audio snippet a with a length-3 echo filter b (c = a * b). How many samples long is the output c?',
      choices: [
        { id: 'a', label: '5 (length of longer input)' },
        { id: 'b', label: '7 (n + m − 1 = 5 + 3 − 1)' },
        { id: 'c', label: '8 (n + m = 5 + 3)' },
      ],
      correctId: 'b',
      why: 'Discrete convolution ALWAYS produces length n + m − 1 = 5 + 3 − 1 = 7 (remember: degree-4 polynomial times degree-2 polynomial has degree 6 → 7 coefficients!).',
    },
    {
      id: 'las2-d5',
      kind: 'trap',
      tag: 'Exam Trap · Jacobian Index Order',
      prompt:
        'For a multi-output function f(x) with 2 outputs (f₁, f₂) and 3 inputs (x₁, x₂, x₃), what shape is the Jacobian matrix Df(z) and what goes in row 2, column 3?',
      choices: [
        { id: 'a', label: '2 × 3 matrix; entry (2, 3) is ∂f₂/∂x₃ (output row, input column)' },
        { id: 'b', label: '3 × 2 matrix; entry (2, 3) does not exist' },
        { id: 'c', label: '2 × 3 matrix; entry (2, 3) is ∂f₃/∂x₂' },
      ],
      correctId: 'a',
      why: 'Think Df(z)·(x − z): to multiply a 3-entry input change (x − z) and produce a 2-entry output change, Df MUST be 2 × 3 (outputs × inputs), with ∂f_row / ∂x_col!',
    },
  ],

  'la-cram-s3': [
    {
      id: 'las3-d1',
      kind: 'intuition',
      tag: 'Core Idea · 90° Shadow Rule',
      prompt:
        'You solved a least-squares fit and got candidate weights x̂ with vertical error vector r̂ = Ax̂ − b. What 5-second test proves x̂ is the exact best fit?',
      choices: [
        { id: 'a', label: 'Check Aᵀr̂ = 0 (errors are 90° perpendicular to every feature column)' },
        { id: 'b', label: 'Check r̂ = 0 (errors must always be zero)' },
        { id: 'c', label: 'Check ‖x̂‖ = 1' },
      ],
      correctId: 'a',
      why: 'If the error vector still leaned along any column of A (Aᵀr̂ ≠ 0), you could slide x̂ that way to shrink the error further! Zero dot product Aᵀr̂ = 0 guarantees you hit rock bottom.',
    },
    {
      id: 'las3-d2',
      kind: 'mental-math',
      tag: 'Mental Math · 1D Best Fit',
      prompt:
        'Find the single number x̂ that makes x̂·a closest to b, where a = (1, 2) and b = (3, 6).',
      choices: [
        { id: 'a', label: 'x̂ = 3 (aᵀb / aᵀa = 15 / 5 = 3)' },
        { id: 'b', label: 'x̂ = 5 (aᵀa = 1² + 2²)' },
        { id: 'c', label: 'x̂ = 15 (just aᵀb)' },
      ],
      correctId: 'a',
      why: '1D Least Squares is just dot product divided by squared length: aᵀb = 1(3) + 2(6) = 15, aᵀa = 1 + 4 = 5, so x̂ = 15/5 = 3. (Here 3·a = b exactly!)',
    },
    {
      id: 'las3-d3',
      kind: 'trap',
      tag: 'Exam Trap · Invertible AᵀA',
      prompt:
        'A tall data table A has 100 rows and 3 columns, where Column 3 is just 2 × Column 1. Can you invert AᵀA to get a unique least-squares fit?',
      choices: [
        { id: 'a', label: 'Yes — 100 rows is way bigger than 3 columns' },
        { id: 'b', label: 'NO — Column 3 is redundant (linearly dependent), so AᵀA is singular and non-invertible!' },
        { id: 'c', label: 'Yes, as long as b has no zeros' },
      ],
      correctId: 'b',
      why: 'Being tall (m > n) is NOT enough! Because Column 3 repeats Column 1, infinitely many weight pairs give identical predictions — so AᵀA cannot be inverted (add Ridge λI to fix it!).',
    },
    {
      id: 'las3-d4',
      kind: 'trap',
      tag: 'Exam Trap · Recall vs Precision',
      prompt:
        'A cancer detector finds 80 true cases, misses 20 true cases, and triggers 10 false alarms. What is its Recall (True Positive Rate)?',
      choices: [
        { id: 'a', label: '80 / 100 = 80% (caught ÷ ALL actual cases: TP / (TP + FN))' },
        { id: 'b', label: '80 / 90 = 89% (caught ÷ ALL alarms: TP / (TP + FP))' },
        { id: 'c', label: '80 / 110 = 73%' },
      ],
      correctId: 'a',
      why: 'Recall asks: "Of the 100 people who ACTUALLY had cancer (80 caught + 20 missed), how many did we recall/catch?" → 80/100 = 80%. (80/90 is Precision!)',
    },
    {
      id: 'las3-d5',
      kind: 'intuition',
      tag: 'Core Idea · Overfitting',
      prompt:
        'A degree-10 polynomial gets 0.001 error on your 11 training dots, while a simple straight line gets 0.25. Which model should you trust on brand-new test data?',
      choices: [
        { id: 'a', label: 'Test both on held-out validation data — the degree-10 curve is almost certainly memorizing noise (overfitting)' },
        { id: 'b', label: 'Always pick the degree-10 polynomial because training error is lower' },
        { id: 'c', label: 'Pick degree 100 to drive error even lower' },
      ],
      correctId: 'a',
      why: 'An 11-knob polynomial can wiggle wildly to hit every single noisy dot (0 training error) while exploding wildly between dots. Always judge generalization on unseen validation data!',
    },
  ],

  'la-cram-s4': [
    {
      id: 'las4-d1',
      kind: 'trap',
      tag: 'Exam Trap · √λ Stacking',
      prompt:
        'You want to minimize ‖Ax − b‖² + 9‖x‖² by stacking it into a single matrix block Ã = [A ; c·I]. What number MUST c be?',
      choices: [
        { id: 'a', label: 'c = 9' },
        { id: 'b', label: 'c = 3 (= √9), because squaring ‖3x‖² gives 9‖x‖²!' },
        { id: 'c', label: 'c = 81 (= 9²)' },
      ],
      correctId: 'b',
      why: 'When you square the stacked norm ‖c·x‖², c gets squared to c²! Stacking 9 would accidentally apply a penalty of 81. Always stack √λ!',
    },
    {
      id: 'las4-d2',
      kind: 'mental-math',
      tag: 'Mental Math · Scalar Ridge',
      prompt:
        'Minimize (2x − 10)² + 1·x² (here a = 2, b = 10, penalty λ = 1). Using (a² + λ)x̂ = a·b, what is x̂?',
      choices: [
        { id: 'a', label: 'x̂ = 4 — (4 + 1)x̂ = 20 ⇒ 5x̂ = 20 ⇒ x̂ = 4' },
        { id: 'b', label: 'x̂ = 5 — ignoring the λ penalty' },
        { id: 'c', label: 'x̂ = 20 / 3' },
      ],
      correctId: 'a',
      why: 'Without penalty, 2x = 10 gives x = 5. Adding ridge penalty λ = 1 puts +1 into the denominator: x̂ = (2×10)/(2² + 1) = 20/5 = 4 — gently shrinking x toward 0!',
    },
    {
      id: 'las4-d3',
      kind: 'intuition',
      tag: 'Core Idea · Why Tikhonov Never Breaks',
      prompt:
        'Even if data matrix A has duplicate columns (so AᵀA is singular), why is Ridge regression (AᵀA + λI) ALWAYS invertible for any λ > 0?',
      choices: [
        { id: 'a', label: 'Stacking [A ; √λ I] gives the bottom block independent columns, so no nonzero vector can produce zero!' },
        { id: 'b', label: 'Because λ deletes the duplicate columns of A' },
        { id: 'c', label: 'It is only invertible when λ ≥ 1' },
      ],
      correctId: 'a',
      why: 'For any nonzero x, ‖Ax‖² + λ‖x‖² ≥ λ‖x‖² > 0 — it can NEVER hit 0! That guarantees AᵀA + λI is strictly positive definite and always invertible.',
    },
    {
      id: 'las4-d4',
      kind: 'mental-math',
      tag: 'Mental Math · Least Norm',
      prompt:
        'Infinitely many pairs (x₁, x₂) satisfy x₁ + 3x₂ = 20. What is the shortest (minimum-norm) solution x̂ = (d / CCᵀ)·c?',
      choices: [
        { id: 'a', label: '(2, 6) — since CCᵀ = 1² + 3² = 10, scale (1, 3) by 20/10 = 2' },
        { id: 'b', label: '(20, 0) — set x₂ = 0' },
        { id: 'c', label: '(5, 5) — make both entries equal' },
      ],
      correctId: 'a',
      why: 'The shortest vector hitting the line cᵀx = d walks straight perpendicular along c = (1, 3)! Check: 1(2) + 3(6) = 20, and ‖(2,6)‖² = 40 (way shorter than ‖(5,5)‖² = 50 or ‖(20,0)‖² = 400).',
    },
    {
      id: 'las4-d5',
      kind: 'trap',
      tag: 'Exam Trap · KKT Matrix Size',
      prompt:
        'You fit n = 6 weights to m = 500 data points subject to p = 2 hard linear rules (Cx = d). What is the size of the KKT matrix?',
      choices: [
        { id: 'a', label: '8 × 8 (= (n + p) × (n + p)) — the 500 data rows collapse inside AᵀA!' },
        { id: 'b', label: '502 × 502 (= m + p)' },
        { id: 'c', label: '508 × 508 (= m + n + p)' },
      ],
      correctId: 'a',
      why: 'AᵀA compresses all 500 rows into a tiny 6 × 6 block! Stack the 2 dual multipliers z below the 6 unknowns x̂ → KKT matrix is just (6 + 2) × (6 + 2) = 8 × 8.',
    },
  ],

  'la-cram-s5': [
    {
      id: 'las5-d1',
      kind: 'intuition',
      tag: 'Exam Spotter · Pick the Inverse',
      prompt:
        'Matrix C is WIDE (3 equations, 10 unknowns) with independent rows, and you want the shortest solution to Cx = d. Which formula works?',
      choices: [
        { id: 'a', label: 'Right inverse: Cᵀ(CCᵀ)⁻¹d (CCᵀ is tiny 3×3 and invertible)' },
        { id: 'b', label: 'Left inverse: (CᵀC)⁻¹Cᵀd' },
        { id: 'c', label: 'Plain C⁻¹d' },
      ],
      correctId: 'a',
      why: 'For a wide 3×10 matrix, CᵀC is 10×10 with rank 3 (hopelessly singular!), whereas CCᵀ is 3×3 and invertible. Wide = Right inverse Cᵀ(CCᵀ)⁻¹d; Tall = Left inverse (AᵀA)⁻¹Aᵀb!',
    },
    {
      id: 'las5-d2',
      kind: 'trap',
      tag: 'Exam Trap · KKT Invertibility',
      prompt:
        'In Constrained Least Squares (min ‖Ax − b‖² subject to Cx = d), what if A has two identical columns, but C separates them so [A; C] has independent columns?',
      choices: [
        { id: 'a', label: 'The KKT system is STILL invertible — A alone does NOT need independent columns!' },
        { id: 'b', label: 'KKT fails because AᵀA is singular' },
        { id: 'c', label: 'Only works when d = 0' },
      ],
      correctId: 'a',
      why: 'Classic final-exam trap! KKT only requires two things: (1) C has independent rows, and (2) the stacked matrix [A; C] has independent columns. Constraints can rescue a singular A!',
    },
    {
      id: 'las5-d3',
      kind: 'mental-math',
      tag: 'Mental Math · QR Complexity',
      prompt:
        'Solving a tall m × n least-squares problem with QR factorization takes ~2mn² operations. If you DOUBLE the number of features n (same rows m), how much slower is it?',
      choices: [
        { id: 'a', label: '4× slower (n is squared: 2² = 4)' },
        { id: 'b', label: '2× slower (linear in n)' },
        { id: 'c', label: '8× slower (n cubed)' },
      ],
      correctId: 'a',
      why: 'In 2mn², m is linear (doubling data doubles time), while n is SQUARED (doubling features quadruples time)!',
    },
    {
      id: 'las5-d4',
      kind: 'intuition',
      tag: 'Exam Spotter · Soft vs Hard',
      prompt:
        'A robot arm MUST stop at exact position x(T) = 5 (zero error tolerated), while using as little fuel ‖u‖² as possible. Is this Ridge (λ) or Constrained Least Squares (KKT/Least Norm)?',
      choices: [
        { id: 'a', label: 'Least Norm / KKT — hard "must equal" rules require exact constraints Cx = d' },
        { id: 'b', label: 'Tikhonov Ridge with λ = 1' },
        { id: 'c', label: 'Straight-line correlation' },
      ],
      correctId: 'a',
      why: 'Soft trade-off ("try to keep small") → penalty λ. Hard rule ("MUST hit exact target") → constraint Cx = d solved via Least Norm or KKT!',
    },
    {
      id: 'las5-d5',
      kind: 'mental-math',
      tag: 'Mental Math · Spline Knots',
      prompt:
        'You glue two cubic polynomials p(t) and q(t) at a single interior knot t = 2 so the curve has no jump and no sharp corner. How many linear constraint equations does that knot add?',
      choices: [
        { id: 'a', label: '2 equations: matching height p(2) = q(2) AND matching slope p′(2) = q′(2)' },
        { id: 'b', label: '1 equation: only matching height p(2) = q(2)' },
        { id: 'c', label: '4 equations' },
      ],
      correctId: 'a',
      why: 'Smooth piecewise cubic splines enforce 2 linear equations per interior knot: value continuity p(a)=q(a) plus slope continuity p′(a)=q′(a).',
    },
  ],

  // ═══════════════════════════════════════════════════════════════════════════
  // SIGNALS & SYSTEMS (EE-SNS · Stages 1–5)
  // ═══════════════════════════════════════════════════════════════════════════
  'sns-cram-s1': [
    {
      id: 'snss1-d1',
      kind: 'mental-math',
      tag: 'Mental Math · Shift Then Scale',
      prompt:
        'Original pulse x(t) has its peak at t = 2. Where does the peak move in y(t) = x(2t − 6)?',
      choices: [
        { id: 'a', label: 't = 4 — shift right by +6 (2 → 8), then divide by 2 (8 → 4)' },
        { id: 'b', label: 't = 7 — divide by 2 first (2 → 1), then shift right by +6 (1 → 7)' },
        { id: 'c', label: 't = −2' },
      ],
      correctId: 'a',
      why: 'Quick sanity check: plug t = 4 into 2t − 6 → 2(4) − 6 = 2 (the exact original peak!). Always shift FIRST (+6) and scale SECOND (÷2), or check by plugging your answer back inside x(·)!',
    },
    {
      id: 'snss1-d2',
      kind: 'trap',
      tag: 'Exam Trap · Time Compression Causality',
      prompt:
        'Is the fast-forward system y(t) = x(2t) causal (depends only on past/present) and time-invariant?',
      choices: [
        { id: 'a', label: 'NEITHER — at t = 1 it peeks into the future x(2) (non-causal), and delaying the input shifts by a different amount (time-varying)!' },
        { id: 'b', label: 'Causal and time-invariant' },
        { id: 'c', label: 'Time-invariant, just non-causal' },
      ],
      correctId: 'a',
      why: 'At t = 1 sec, y(1) needs x(2) — 1 second in the future! And shifting the input by 4 sec shifts the output by only 2 sec, breaking time-invariance.',
    },
    {
      id: 'snss1-d3',
      kind: 'mental-math',
      tag: 'Mental Math · BIBO Check',
      prompt:
        'A discrete filter has impulse response h[n] = (0.5)ⁿ for n ≥ 0. What is its BIBO sum ∑ |h[n]|, and is it BIBO stable?',
      choices: [
        { id: 'a', label: 'Sum = 2 (< ∞) → YES, BIBO stable!' },
        { id: 'b', label: 'Sum = 0.5 → YES, BIBO stable' },
        { id: 'c', label: 'Infinite sum → unstable' },
      ],
      correctId: 'a',
      why: 'Geometric series 1 + 0.5 + 0.25 + … = 1 / (1 − 0.5) = 2. Since 2 < ∞, any bounded input produces a bounded output (at most 2× as tall)!',
    },
    {
      id: 'snss1-d4',
      kind: 'trap',
      tag: 'Exam Trap · Delay Operator R vs Pole',
      prompt:
        'A feedback system has H(R) = 1 / (1 − 2R). Setting 1 − 2R = 0 gives root R = 0.5. Is the pole p equal to 0.5 (stable) or 2 (exploding)?',
      choices: [
        { id: 'a', label: 'Pole p = 2 (UNSTABLE — explodes as 2ⁿ!)' },
        { id: 'b', label: 'Pole p = 0.5 (stable, decays as 0.5ⁿ)' },
        { id: 'c', label: 'Pole p = −2' },
      ],
      correctId: 'a',
      why: 'Remember R = z⁻¹! The denominator 1 − 2R means y[n] = x[n] + 2·y[n−1] — every step DOUBLES the previous echo! Poles are always reciprocals of R-roots: p = 1/0.5 = 2.',
    },
    {
      id: 'snss1-d5',
      kind: 'mental-math',
      tag: 'Mental Math · Even Part',
      prompt:
        'A signal has values x(3) = 10 and x(−3) = 2. What is its even component x_e(3) = ½[x(3) + x(−3)]?',
      choices: [
        { id: 'a', label: '6 — the mirror-image average (10 + 2) / 2' },
        { id: 'b', label: '4 — the difference (10 − 2) / 2 (that is the odd part!)' },
        { id: 'c', label: '12' },
      ],
      correctId: 'a',
      why: 'Even part = average of left and right: (10 + 2)/2 = 6. Odd part = half-difference: (10 − 2)/2 = 4. Quick check: 6 + 4 = 10 = x(3)!',
    },
  ],

  'sns-cram-s2': [
    {
      id: 'snss2-d1',
      kind: 'intuition',
      tag: 'Core Idea · Echo Stability Fence',
      prompt:
        'A causal digital echo loop has two poles: z = 0.3 and z = −0.95. Will its impulse response eventually fade to zero?',
      choices: [
        { id: 'a', label: 'YES — both poles have |p| < 1 (strictly inside the unit circle), though (−0.95)ⁿ alternates signs slowly' },
        { id: 'b', label: 'NO — negative poles always blow up' },
        { id: 'c', label: 'NO — it blows up because |−0.95| is close to 1' },
      ],
      correctId: 'a',
      why: 'Only MAGNITUDE |p| decides decay vs explosion! Since |−0.95| = 0.95 < 1, it bounces +/− while slowly shrinking to 0.',
    },
    {
      id: 'snss2-d2',
      kind: 'trap',
      tag: 'Exam Trap · z-Plane vs s-Plane',
      prompt:
        'A student sees a discrete-time Z-transform pole at z = −2 and says "negative real part means stable!" What did they mix up?',
      choices: [
        { id: 'a', label: 'They used the Laplace s-plane rule (Re(s) < 0) instead of the z-plane unit circle rule (|z| < 1)!' },
        { id: 'b', label: 'Nothing — z = −2 really is stable' },
        { id: 'c', label: 'Poles can never be negative in the z-plane' },
      ],
      correctId: 'a',
      why: 'Memorize the two fences: Smooth continuous time (s-plane) = LEFT half (Re < 0). Stepped discrete time (z-plane) = INSIDE the circle (|z| < 1). Here |−2| = 2 > 1 → explodes as (−2)ⁿ!',
    },
    {
      id: 'snss2-d3',
      kind: 'intuition',
      tag: 'Core Idea · Ring (Annular) ROC',
      prompt:
        'X(z) has poles at |z| = 0.4 and |z| = 2.5, with valid zone (ROC) 0.4 < |z| < 2.5. What two facts do you know immediately?',
      choices: [
        { id: 'a', label: 'Two-sided (non-causal) AND BIBO stable (because the unit circle |z| = 1 sits inside the ring!)' },
        { id: 'b', label: 'Causal and unstable' },
        { id: 'c', label: 'Purely anti-causal and unstable' },
      ],
      correctId: 'a',
      why: 'A ring ROC means the inner pole (0.4) plays forward in time (causal) and the outer pole (2.5) plays backward (anti-causal). Because 0.4 < 1 < 2.5, the safety fence |z| = 1 sits inside → STABLE!',
    },
    {
      id: 'snss2-d4',
      kind: 'mental-math',
      tag: 'Mental Math · DC Steady Gain',
      prompt:
        'A causal filter satisfies y[n] = x[n] + 0.75·y[n−1]. If you feed in a constant input x[n] = 1 forever, what value does y[n] settle to?',
      choices: [
        { id: 'a', label: '4 — DC gain H(1) = 1 / (1 − 0.75) = 1 / 0.25 = 4' },
        { id: 'b', label: '1.75' },
        { id: 'c', label: '0.75' },
      ],
      correctId: 'a',
      why: 'In steady state y[n] = y[n−1] = Y, so Y = 1 + 0.75Y ⇒ 0.25Y = 1 ⇒ Y = 4! Same as plugging z = 1 into H(z) = 1/(1 − 0.75z⁻¹).',
    },
    {
      id: 'snss2-d5',
      kind: 'intuition',
      tag: 'Core Idea · Dominant Mode',
      prompt:
        'A causal system has poles at z = 0.2 and z = 0.9. After 20 steps, which pole dominates the output?',
      choices: [
        { id: 'a', label: 'z = 0.9 — because 0.9²⁰ ≈ 0.12 lingers way longer than 0.2²⁰ ≈ 0' },
        { id: 'b', label: 'z = 0.2 — smaller poles always dominate' },
        { id: 'c', label: 'Both contribute equally forever' },
      ],
      correctId: 'a',
      why: 'Poles closest to (or outside) the unit circle die out slowest (or grow fastest) and dominate long-term behavior!',
    },
  ],

  'sns-cram-s3': [
    {
      id: 'snss3-d1',
      kind: 'mental-math',
      tag: 'Mental Math · Nyquist Rate',
      prompt:
        'Human audio reaches up to f_max = 20 kHz. What is the minimum sampling rate f_s to prevent high pitches from aliasing into fake low pitches?',
      choices: [
        { id: 'a', label: 'Strictly above 40 kHz (f_s > 2 f_max — why CDs use 44.1 kHz!)' },
        { id: 'b', label: 'Strictly above 20 kHz' },
        { id: 'c', label: 'Exactly 10 kHz' },
      ],
      correctId: 'a',
      why: 'Nyquist demands strictly more than 2 snapshots per fastest cycle: f_s > 2(20 kHz) = 40 kHz. That extra margin to 44.1 kHz gives real anti-aliasing filters breathing room!',
    },
    {
      id: 'snss3-d2',
      kind: 'trap',
      tag: 'Exam Trap · Aliasing vs Bits',
      prompt:
        'You sample a 6 kHz tone at only 8 kHz (too slow!), and it sounds like a fake 2 kHz tone. Will upgrading from a 12-bit ADC to a 24-bit ADC fix that fake 2 kHz tone?',
      choices: [
        { id: 'a', label: 'NO — more bits only shrinks rounding noise; ONLY sampling faster (or low-pass filtering first) fixes aliasing!' },
        { id: 'b', label: 'Yes — 24 bits doubles the Nyquist limit' },
        { id: 'c', label: 'Yes — finer voltage steps remove frequency foldback' },
      ],
      correctId: 'a',
      why: 'Bit depth B controls vertical voltage precision (quantization noise). Sampling rate f_s controls horizontal time snapshots (aliasing). You can never fix too-slow snapshots with more bits!',
    },
    {
      id: 'snss3-d3',
      kind: 'trap',
      tag: 'Exam Trap · Illegal Final Value Theorem',
      prompt:
        'A signal has Laplace transform X(s) = 1 / (s² + 9) (which is a forever-oscillating sine wave sin(3t)/3). What happens if you blindly apply FVT lim_{s→0} s·X(s)?',
      choices: [
        { id: 'a', label: 'It lies and gives 0 — FVT is ILLEGAL because poles at s = ±j3 sit on the jω-axis (it never settles!)' },
        { id: 'b', label: 'It correctly proves sin(3t)/3 settles to 0' },
        { id: 'c', label: 'It gives 1/9' },
      ],
      correctId: 'a',
      why: 'ALWAYS check the poles of s·X(s) BEFORE plugging s = 0! FVT is only legal when every pole of s·X(s) has strictly negative real part Re(s) < 0.',
    },
    {
      id: 'snss3-d4',
      kind: 'mental-math',
      tag: 'Mental Math · Laplace FVT',
      prompt:
        'A stable RC circuit step response has X(s) = 10 / (s(s + 5)). All poles of s·X(s) are at s = −5 < 0. What voltage does it settle to as t → ∞?',
      choices: [
        { id: 'a', label: '2 V — lim_{s→0} s·X(s) = 10 / (0 + 5) = 2' },
        { id: 'b', label: '10 V' },
        { id: 'c', label: '0 V' },
      ],
      correctId: 'a',
      why: 'Multiply by s to cancel the 1/s → s·X(s) = 10/(s + 5). Pole at s = −5 is safely in the left half-plane, so plug s = 0 → 10/5 = 2 V!',
    },
    {
      id: 'snss3-d5',
      kind: 'intuition',
      tag: 'Core Idea · Convolution in Laplace',
      prompt:
        'Why do engineers love converting time-domain signals into the Laplace s-domain before passing them through an LTI filter?',
      choices: [
        { id: 'a', label: 'Messy flip-and-slide convolution y = x * h turns into simple multiplication Y(s) = X(s)·H(s)!' },
        { id: 'b', label: 'It turns unstable systems into stable ones' },
        { id: 'c', label: 'It eliminates the need for initial conditions or ROC' },
      ],
      correctId: 'a',
      why: 'Convolution in time ↔ Multiplication in frequency/s-domain is the superpower of all LTI transform analysis!',
    },
  ],

  'sns-cram-s4': [
    {
      id: 'snss4-d1',
      kind: 'intuition',
      tag: 'Core Idea · Time–Bandwidth Squeeze',
      prompt:
        'You squeeze a rectangular time pulse to HALF its original duration (T → T/2). What happens to the width of its frequency sinc main lobe?',
      choices: [
        { id: 'a', label: 'It DOUBLES wider (shorter in time = wider in frequency!)' },
        { id: 'b', label: 'It shrinks to half as wide' },
        { id: 'c', label: 'Its width stays identical' },
      ],
      correctId: 'a',
      why: 'Sharp, brief bursts need MORE high frequencies to build their sudden edges! First spectral zero is at ±2π/T, so cutting T in half doubles the bandwidth.',
    },
    {
      id: 'snss4-d2',
      kind: 'mental-math',
      tag: 'Mental Math · FFT Zero-Padding',
      prompt:
        'You convolve a length-8 signal with a length-5 filter using an FFT. What is the smallest FFT length N that avoids circular wrap-around corruption?',
      choices: [
        { id: 'a', label: 'N = 12 (L + M − 1 = 8 + 5 − 1; or next power-of-2 = 16 for Radix-2)' },
        { id: 'b', label: 'N = 8 (length of longer signal)' },
        { id: 'c', label: 'N = 40 (8 × 5)' },
      ],
      correctId: 'a',
      why: 'Linear convolution needs L + M − 1 = 12 slots. Any N < 12 causes the tail to wrap around the circle and overwrite the start!',
    },
    {
      id: 'snss4-d3',
      kind: 'trap',
      tag: 'Exam Trap · −3 dB Cutoff',
      prompt:
        'At an RC low-pass filter’s −3 dB cutoff frequency ω_c, what is its voltage amplitude gain |H(jω_c)|?',
      choices: [
        { id: 'a', label: '1 / √2 ≈ 0.707 (power is cut in HALF: 0.707² = 0.5)' },
        { id: 'b', label: '0.50 in amplitude' },
        { id: 'c', label: '0.30 in amplitude' },
      ],
      correctId: 'a',
      why: '−3 dB means HALF POWER, which equals 1/√2 ≈ 0.707 in amplitude (since power scales as amplitude squared)!',
    },
    {
      id: 'snss4-d4',
      kind: 'trap',
      tag: 'Exam Trap · Time Delay & Magnitude',
      prompt:
        'An audio recording is delayed by 5 seconds: g(t) = x(t − 5). How does its frequency magnitude chart |G(jω)| change?',
      choices: [
        { id: 'a', label: 'It does NOT change at all — delaying a song keeps the exact same pitch loudness, changing only phase!' },
        { id: 'b', label: 'Every frequency shifts right by 5 rad/s' },
        { id: 'c', label: 'Loudness drops by 1/5' },
      ],
      correctId: 'a',
      why: 'Playing a song 5 seconds later does not make the singer sound higher-pitched or quieter! Mathematically, |e^(−jω·5)| = 1, so |G(jω)| = |X(jω)|.',
    },
    {
      id: 'snss4-d5',
      kind: 'mental-math',
      tag: 'Mental Math · Bode Slope',
      prompt:
        'A 1st-order RC low-pass filter has cutoff ω_c = 10 rad/s and drops at −20 dB/decade above cutoff. Roughly how much does it attenuate a 1,000 rad/s tone?',
      choices: [
        { id: 'a', label: '−40 dB (1,000 is 2 decades above 10 → 2 × −20 dB, or 100× quieter in amplitude)' },
        { id: 'b', label: '−20 dB' },
        { id: 'c', label: '−200 dB' },
      ],
      correctId: 'a',
      why: 'Count factors of 10 (decades): 10 → 100 (1 decade, −20 dB) → 1,000 (2 decades, −40 dB)!',
    },
  ],

  'sns-cram-s5': [
    {
      id: 'snss5-d1',
      kind: 'intuition',
      tag: 'Exam Spotter · Pick the Transform',
      prompt:
        'A continuous-time square wave REPEATS forever every T = 2 seconds, and you want its 3rd harmonic amplitude. Which tool do you use?',
      choices: [
        { id: 'a', label: 'Fourier Series (periodic continuous signal → discrete harmonic spikes)' },
        { id: 'b', label: 'Z-Transform (discrete-time snapshots)' },
        { id: 'c', label: 'CTFT (single non-repeating pulse)' },
      ],
      correctId: 'a',
      why: 'Match the 2 axes: Continuous + Periodic → Fourier Series. Continuous + One-shot → CTFT. Discrete snapshots → Z-Transform / DTFT / DFT!',
    },
    {
      id: 'snss5-d2',
      kind: 'trap',
      tag: 'Exam Trap · Stability Plane Mixup',
      prompt:
        'Match BOTH causal stability rules cleanly: Continuous-time Laplace s-plane vs. Discrete-time Z-plane.',
      choices: [
        { id: 'a', label: 's-plane: Re(s) < 0 (Left Half-Plane)  |  z-plane: |z| < 1 (Inside Unit Circle)' },
        { id: 'b', label: 's-plane: |s| < 1  |  z-plane: Re(z) < 0' },
        { id: 'c', label: 'Both require Re < 0' },
      ],
      correctId: 'a',
      why: 'Because z = e^(sT), negative real part Re(s) < 0 maps directly to magnitude e^(Re(s)T) < 1 (inside the unit circle)!',
    },
    {
      id: 'snss5-d3',
      kind: 'mental-math',
      tag: 'Mental Math · FFT Speedup',
      prompt:
        'At N = 1,024 samples (log₂ 1024 = 10), roughly how many times fewer multiplications does Radix-2 FFT do vs direct DFT (ratio = 2N / log₂ N)?',
      choices: [
        { id: 'a', label: '~205× faster (2 × 1024 / 10 = 204.8×)' },
        { id: 'b', label: '~10× faster' },
        { id: 'c', label: '~1,024× faster' },
      ],
      correctId: 'a',
      why: 'Direct DFT uses 4N² real multiplications while Radix-2 FFT uses 2N·log₂N → speedup = 2N / log₂N = 2048 / 10 = 204.8×!',
    },
    {
      id: 'snss5-d4',
      kind: 'intuition',
      tag: 'Core Idea · Gibbs Ringing',
      prompt:
        'You add 10,000 sine-wave harmonics to approximate a sharp square-wave cliff. What happens to the ~9% overshoot spike right next to the jump?',
      choices: [
        { id: 'a', label: 'The spike gets skinnier, but its ~9% height NEVER shrinks away (Gibbs phenomenon)!' },
        { id: 'b', label: 'The overshoot drops to 0.01%' },
        { id: 'c', label: 'The overshoot grows to 50%' },
      ],
      correctId: 'a',
      why: 'Smooth sine waves can never turn a razor-sharp 90° corner without ringing by ~9% right next to the cliff, no matter how many harmonics you add!',
    },
    {
      id: 'snss5-d5',
      kind: 'mental-math',
      tag: 'Mental Math · DC Area Moment',
      prompt:
        'A rectangular pulse has height 3 and width 4 seconds. Without doing any hard integral, what is its CTFT value at zero frequency X(j0)?',
      choices: [
        { id: 'a', label: '12 — X(j0) is always just the total area under x(t): 3 × 4 = 12' },
        { id: 'b', label: '3 — just the peak height' },
        { id: 'c', label: '0' },
      ],
      correctId: 'a',
      why: 'At ω = 0, e^(−j0·t) = 1, so X(j0) = ∫ x(t) dt = plain total area! Instant 2-second exam shortcut.',
    },
  ],
};
