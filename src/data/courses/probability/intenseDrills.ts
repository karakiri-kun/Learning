import type { CramDrillCard } from '../../../types/cramDrill';

export const PROBABILITY_INTENSE_DRILLS: Readonly<Record<string, readonly CramDrillCard[]>> = {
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
};
