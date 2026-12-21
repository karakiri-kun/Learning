import type { BridgeMicroStep, ModuleBridgeCheck, ModuleBridgeSpec } from './moduleBridgeRegistry.ts';

type TwoStepBridgeInput = Omit<ModuleBridgeSpec, 'chapterId' | 'quickCheck' | 'steps'> & {
  readonly steps: readonly [BridgeMicroStep, BridgeMicroStep & { readonly quickCheck: ModuleBridgeCheck }];
};

const makeBridge = (input: TwoStepBridgeInput): ModuleBridgeSpec => ({
  chapterId: 'bridge',
  ...input,
  quickCheck: input.steps[1].quickCheck,
});

/**
 * Phase 2 concept-first bridges across IEEE 754 (m5–m10), Probability (m1, m3, m6),
 * and Microprocessor Systems (m4, m5). Each entry provides 2 atomic micro-steps
 * aligned strictly with the repository's module order and formulas.
 */
export const PHASE2_MODULE_BRIDGE_SPECS: readonly ModuleBridgeSpec[] = [
  makeBridge({
    moduleId: 'ieee-m5',
    label: 'NaN & Total Order Bridge',
    shortLabel: 'NaN & Order',
    headline: 'Why NaN Breaks Equality — and How totalOrder Restores a Line',
    subtitle:
      'IEEE 754 encodes both quiet/signaling NaNs and two signed zeros. Build intuition for payload rules and canonical totalOrder in 2 short steps.',
    fromPrior: 'Reserved exponent E = all 1s marks ±∞ (fraction = 0) and NaN (fraction ≠ 0).',
    toNewIdea: 'The top fraction bit separates qNaN from sNaN, while totalOrder restores a strict order placing −NaN < −∞ < ... < −0 < +0 < ... < +∞ < +NaN.',
    steps: [
      {
        title: 'Quiet vs. Signaling NaN Payloads',
        fromPrior: 'When fraction ≠ 0 at maximum exponent E = all 1s, the bit pattern encodes a NaN.',
        toNewIdea: 'The highest fraction bit (quiet bit) distinguishes quiet NaN (qNaN, silently propagates) from signaling NaN (sNaN, raises Invalid Operation on use). Remaining fraction bits carry a diagnostic payload.',
      },
      {
        title: 'Why NaN == NaN Is False vs. totalOrder',
        fromPrior: 'Numeric comparisons treat −0 == +0 as true and fail trichotomy whenever an operand is NaN.',
        toNewIdea: 'IEEE 754 defines NaN == NaN as false (unordered). For deterministic sorting and bit-level testing, totalOrder defines a complete chain: −qNaN < −sNaN < −∞ < ... < −0 < +0 < ... < +∞ < +sNaN < +qNaN.',
        anchorTable: {
          title: 'Numeric Comparison vs. totalOrder',
          headers: ['Pair', 'Standard == / <', 'totalOrder(a, b)'],
          rows: [
            ['−0 vs. +0', '−0 == +0 is true', '−0 strictly precedes +0'],
            ['NaN vs. NaN', 'Unordered (== is false)', 'Ordered by sign, quiet bit & payload'],
            ['−∞ vs. −1.0', '−∞ < −1.0 is true', '−∞ precedes all finite negatives'],
          ],
        },
        quickCheck: {
          prompt: 'Which statement is true under IEEE 754-2019 totalOrder?',
          choices: [
            '−0 strictly precedes +0, and every NaN has a definite position',
            '−0 and +0 are tied as equal',
            'NaN comparisons always return false in totalOrder too',
          ],
          correctIndex: 0,
          ahaText: 'Right! totalOrder inspects sign, quiet bit, and payload bits directly, so −0 < +0 and every single bit pattern has a unique rank.',
        },
      },
    ],
  }),
  makeBridge({
    moduleId: 'ieee-m6',
    label: 'FMA & Exact Ops Bridge',
    shortLabel: 'FMA Bridge',
    headline: 'Why One Rounding Beats Two in Multiply-Add Arithmetic',
    subtitle:
      'Discover how fused multiply-add eliminates intermediate rounding error — plus how exact remainder, scaleB, and decimal round-trip precision work.',
    fromPrior: 'Separate multiply and add round twice: round(round(a·b) + c).',
    toNewIdea: 'fma(a, b, c) keeps the exact product a·b before adding c and rounds only once, stopping catastrophic cancellation when a·b ≈ −c.',
    steps: [
      {
        title: 'Single-Rounding fma(a, b, c)',
        fromPrior: 'Evaluating (a × b) + c in two instructions discards the lower bits of a·b before c is ever added.',
        toNewIdea: 'Fused Multiply-Add computes the exact infinite-precision product a·b + c and rounds ONCE at the very end — preserving full accuracy during cancellation and dot products.',
      },
      {
        title: 'Exact Remainder, scaleB & Round-Trip Pmin',
        fromPrior: 'Powers of 2 shift exponents cleanly, while decimal printing needs enough digits to recover the exact binary value.',
        toNewIdea: 'IEEE remainder(x, y) = x − n·y (nearest-even integer n) is ALWAYS exact; scaleB(x, N) shifts by 2^N without rounding normal values; Pmin = 9 (binary32) and 17 (binary64) digits guarantee exact decimal round-trips.',
        quickCheck: {
          prompt: 'How many rounding steps does IEEE 754 fma(a, b, c) perform?',
          choices: [
            '1 rounding step (after exact a·b + c)',
            '2 rounding steps (once after a·b, once after + c)',
            '0 rounding steps (always exact for any inputs)',
          ],
          correctIndex: 0,
          ahaText: 'Spot on! FMA computes a·b + c with unbounded precision and rounds exactly once, eliminating intermediate cancellation loss.',
        },
      },
    ],
  }),
  makeBridge({
    moduleId: 'ieee-m7',
    label: 'Exception Flags Bridge',
    shortLabel: 'Flags Bridge',
    headline: 'How Sticky Exception Flags Record Trouble Without Crashing',
    subtitle:
      'Instead of aborting a pipeline, IEEE 754 raises sticky status flags in hardware. Map all 5 flags and the exact underflow rule in 2 steps.',
    fromPrior: 'Edge operations like 0/0, 1/0, overflow, and rounding happen silently unless hardware records them.',
    toNewIdea: 'Five sticky flags (INV, DZ, OFL, UFL, INX) stay latched at 1 until software clears them; at most 2 flags fire per operation.',
    steps: [
      {
        title: 'The 5 Sticky Status Flags',
        fromPrior: 'Default exception handling returns a defined value (±∞, qNaN, or rounded number) and keeps running.',
        toNewIdea: 'Hardware latches 5 sticky flags: INV (Invalid: 0/0, √−1 → qNaN), DZ (DivideByZero: finite nonzero ÷ 0 → ±∞), OFL (Overflow, ALWAYS also sets INX), UFL (Underflow), and INX (Inexact).',
        anchorTable: {
          title: 'Five IEEE 754 Sticky Exception Flags',
          headers: ['Flag', 'Trigger', 'Default Result'],
          rows: [
            ['INV', 'Undefined op (0/0, ∞ − ∞, √−1)', 'qNaN'],
            ['DZ', 'Exact pole (finite nonzero ÷ 0)', '±∞'],
            ['OFL (+ INX)', 'Magnitude exceeds max finite', '±∞ or max finite'],
            ['UFL', 'Tiny AND inexact result', 'Subnormal or ±0'],
            ['INX', 'Rounded ≠ exact math value', 'Rounded value'],
          ],
        },
      },
      {
        title: 'Exact Subnormal Underflow & FTZ',
        fromPrior: 'Normal numbers transition smoothly into tiny subnormals below the minimum normal magnitude.',
        toNewIdea: 'Default IEEE 754 underflow requires BOTH tininess AND inexactness — an exact subnormal like 2^(−130) does NOT raise UFL. Flush-to-Zero (FTZ) is a non-default mode that replaces subnormals with ±0.',
        quickCheck: {
          prompt: 'When an IEEE 754 arithmetic operation overflows past the largest finite value, which flag pair is raised?',
          choices: [
            'Both Overflow (OFL) and Inexact (INX)',
            'Only Overflow (OFL), never Inexact',
            'Invalid Operation (INV) and DivideByZero (DZ)',
          ],
          correctIndex: 0,
          ahaText: 'Exactly! Overflow always loses accuracy relative to the exact mathematical result, so IEEE 754 mandates setting both OFL and INX.',
        },
      },
    ],
  }),
  makeBridge({
    moduleId: 'ieee-m8',
    label: 'Cohorts & DPD Bridge',
    shortLabel: 'Decimal Bridge',
    headline: 'Why 1.20 and 1.2 Are Distinct Encodings in Decimal Floating-Point',
    subtitle:
      'Financial software cares about trailing zeros (cents vs. tenths). Explore decimal cohorts, Densely Packed Decimal, and quantize(x, y) in 2 steps.',
    fromPrior: 'Binary floats normalize away trailing zeros so every finite nonzero number has one canonical representation.',
    toNewIdea: 'Decimal floats preserve the quantum exponent (so 1.20 and 1.2 share a cohort with different quanta) and pack 3 decimal digits into 10 bits via DPD.',
    steps: [
      {
        title: 'Quantum Exponents & Decimal Cohorts',
        fromPrior: 'In decimal arithmetic, 1.2 = 12 × 10^(−1) and 1.20 = 120 × 10^(−2) equal the same numeric value.',
        toNewIdea: 'IEEE 754 decimal keeps both encodings distinct inside a cohort: their significance (number of trailing zeros) reflects currency precision. quantize(x, y) reshapes x to match y’s quantum exponent.',
      },
      {
        title: 'Densely Packed Decimal (DPD) 3 Digits → 10 Bits',
        fromPrior: 'Naive BCD needs 4 bits per digit, wasting 12 bits to store only 000–999 (1000 states).',
        toNewIdea: 'Because 2^10 = 1024 ≥ 1000, DPD packs 3 decimal digits into a single 10-bit declet — saving 2 bits per triple with only simple XOR/MUX logic gates.',
        anchorTable: {
          title: '3 Decimal Digits: BCD vs. DPD',
          headers: ['Encoding', 'Bits per 3 digits', 'States available'],
          rows: [
            ['Naive BCD', '12 bits', '4096 (3096 wasted)'],
            ['DPD declet', '10 bits', '1024 (only 24 spare)'],
          ],
        },
        quickCheck: {
          prompt: 'Why can Densely Packed Decimal (DPD) fit 3 decimal digits into 10 bits?',
          choices: [
            '10 bits hold 2^10 = 1024 patterns, enough for 1000 digit triples (000–999)',
            'It drops the leading digit whenever it exceeds 7',
            'It converts digits to base 16 first',
          ],
          correctIndex: 0,
          ahaText: 'Right! 1000 < 1024 = 2^10, so DPD saves 2 bits on every 3 decimal digits compared with 12-bit BCD.',
        },
      },
    ],
  }),
  makeBridge({
    moduleId: 'ieee-m9',
    label: '2019 Min/Max & Pow Bridge',
    shortLabel: '2019 Ops Bridge',
    headline: 'How IEEE 754-2019 Cleaned Up min/max, Powers, and Half-Turn Trig',
    subtitle:
      'The 2019 revision fixed subtle NaN bugs in min/max, separated three distinct power functions, and added exact sinPi/cosPi. Step through them in 2 cards.',
    fromPrior: 'Older 2008 minNum/maxNum disagreed on ±0 ordering and signaling NaN handling.',
    toNewIdea: '2019 adds NaN-propagating minimum/maximum alongside minimumNumber/maximumNumber, splits pow/pown/powr, and defines exact sinPi/cosPi at half-turns.',
    steps: [
      {
        title: 'minimum vs. minimumNumber & Augmented Addition',
        fromPrior: 'Some algorithms must preserve any NaN poison value; others want the smallest valid reading.',
        toNewIdea: 'minimum(x, y) propagates NaNs and orders −0 < +0; minimumNumber(x, y) returns the numeric operand when the other is a quiet NaN. augmentedAddition(x, y) returns both rounded sum and exact residual error.',
      },
      {
        title: 'pow vs. pown vs. powr & Exact sinPi / cosPi',
        fromPrior: 'Computing sin(π) in radians misses 0 because π cannot be represented exactly in binary float.',
        toNewIdea: 'sinPi(x) = sin(πx) hits exact 0 at every integer x. Power splits into pow (general, pow(0,0)=1), pown (exact integer exponent, negative bases OK), and powr (exp(y·ln x), rejects negative bases).',
        quickCheck: {
          prompt: 'If one input is a quiet NaN and the other is 3.5, what do minimum(qNaN, 3.5) and minimumNumber(qNaN, 3.5) return?',
          choices: [
            'minimum → qNaN; minimumNumber → 3.5',
            'Both return 3.5',
            'Both return qNaN',
          ],
          correctIndex: 0,
          ahaText: 'Exactly! minimum propagates NaN to surface upstream errors, while minimumNumber skips a quiet NaN and returns the valid number.',
        },
      },
    ],
  }),
  makeBridge({
    moduleId: 'ieee-m10',
    label: 'Evaluation & Repro Bridge',
    shortLabel: 'Repro Bridge',
    headline: 'Why Floating-Point Algebra Breaks Compiler Shortcuts',
    subtitle:
      'Algebraic identities that hold for real numbers fail with finite rounding and signed zeros. See which optimizations are illegal and which flags stay reproducible.',
    fromPrior: 'In pure real math, (a + b) + c = a + (b + c) and 0 + x = x always hold.',
    toNewIdea: 'Finite rounding breaks associativity, (+0) + (−0) gives +0 (breaking 0 + x = x), and Clause 11 classifies INV/DZ/OFL as reproducible while UFL/INX are not.',
    steps: [
      {
        title: 'Non-Associativity & Signed-Zero Identity Traps',
        fromPrior: 'Compilers love reordering expressions or dropping "+ 0.0" to speed up loops.',
        toNewIdea: 'With rounding, (1e20 + −1e20) + 1 = 1 ≠ 1e20 + (−1e20 + 1) = 0. Even adding +0 fails at x = −0 under ties-to-even because (+0) + (−0) = +0, not −0!',
      },
      {
        title: 'Clause 11 Reproducible vs. Non-Reproducible Flags',
        fromPrior: 'Different CPUs can differ on whether subnormal tininess is detected before or after rounding.',
        toNewIdea: 'IEEE 754 Clause 11 marks INV, DZ, and OFL as reproducible across conforming platforms; UFL and INX are non-reproducible because tiny/inexact edge detection can vary across implementations.',
        anchorTable: {
          title: 'Clause 11 Flag Reproducibility',
          headers: ['Category', 'Flags', 'Why'],
          rows: [
            ['Reproducible', 'INV, DZ, OFL', 'Identical across compliant engines'],
            ['Non-reproducible', 'UFL, INX', 'Tininess/rounding edge rules may vary'],
          ],
        },
        quickCheck: {
          prompt: 'Which set of IEEE 754 exception flags does Clause 11 guarantee to be reproducible across platforms?',
          choices: ['INV, DZ, and OFL', 'UFL and INX only', 'All five flags identically in every case'],
          correctIndex: 0,
          ahaText: 'Right! INV, DZ, and OFL are reproducible under Clause 11, whereas UFL and INX can differ due to before/after-rounding tininess checks.',
        },
      },
    ],
  }),
  makeBridge({
    moduleId: 'prob-m1',
    label: 'Conditioning & Bayes Bridge',
    shortLabel: 'Bayes Bridge',
    headline: 'How New Evidence Shrinks the Sample Space in Bayes Updates',
    subtitle:
      'Before solving medical-test paradoxes, ground conditional probability P(A | B) and base rates visually in 2 calm steps.',
    fromPrior: 'You just measured P(A), P(B), and their overlap P(A ∩ B) across the full sample space Ω.',
    toNewIdea: 'Learning event B shrinks the universe to B alone, so P(A | B) = P(A ∩ B) / P(B) — and rare base rates can make false positives outnumber true positives.',
    steps: [
      {
        title: 'Sample-Space Shrinkage: Dividing by P(B)',
        fromPrior: 'Unconditional probability P(A) divides the size of A by the entire sample space Ω.',
        toNewIdea: 'Once you KNOW event B happened, outcomes outside B are impossible. We rescale the overlap A ∩ B by the new universe size P(B): P(A | B) = P(A ∩ B) / P(B).',
      },
      {
        title: 'Base-Rate Intuition Behind Bayes’ Theorem',
        fromPrior: 'A test with 99% sensitivity sounds almost infallible on its own.',
        toNewIdea: 'Bayes multiplies likelihood P(B | A) by the prior base rate P(A), then divides by ALL ways B happens (true + false positives). When A is rare, a tiny false-positive rate across a huge healthy crowd can dominate!',
        quickCheck: {
          prompt: 'When a disease is very rare (say 0.1%) and a test has a 1% false-positive rate, why can a positive result still mean low disease probability?',
          choices: [
            'The healthy group is ~999× larger, creating more false positives than true positives',
            'Sensitivity and specificity must always sum to 1',
            'Conditional probability multiplies by P(B) instead of dividing by P(B)',
          ],
          correctIndex: 0,
          ahaText: 'Exactly! Comparing absolute counts (tiny sick group vs. huge healthy group) is the fastest way to see Bayes’ base-rate effect.',
        },
      },
    ],
  }),
  makeBridge({
    moduleId: 'prob-m3',
    label: 'Discrete Family Map Bridge',
    shortLabel: 'Family Map',
    headline: 'Matching Real-World Stories to Geometric, Pascal, Binomial, or Poisson',
    subtitle:
      'Pick the right discrete PMF before plugging into formulas by spotting what is fixed and what is being counted.',
    fromPrior: 'Topic 2 introduced a single discrete random variable X and its PMF P_X(x).',
    toNewIdea: 'Four classic counting stories — wait for 1st, wait for r-th, fixed n trials, and interval rate λ — cover almost every discrete problem.',
    steps: [
      {
        title: 'The 4-Story Decision Table',
        fromPrior: 'Independent Bernoulli(p) trials each succeed with probability p or fail with 1 − p.',
        toNewIdea: 'Ask: "Am I counting trials until success, successes in n fixed trials, or random arrivals per time/space interval?"',
        anchorTable: {
          title: 'Discrete Family Story → Model Selector',
          headers: ['Story Clue', 'Family', 'Support'],
          rows: [
            ['Trials until 1st success', 'Geometric(p)', 'k = 1, 2, 3, …'],
            ['Trials until r-th success', 'Pascal / NegBin(r, p)', 'k = r, r+1, …'],
            ['# successes in fixed n trials', 'Binomial(n, p)', 'k = 0, 1, …, n'],
            ['# arrivals at rate λ per interval', 'Poisson(λ)', 'k = 0, 1, 2, …'],
          ],
        },
      },
      {
        title: 'When Binomial Blurs Into Poisson',
        fromPrior: 'Binomial(n, p) counts successes across n discrete slots.',
        toNewIdea: 'When n is huge and p is tiny (rare events) with fixed average λ = n·p, Binomial(n, p) converges directly to Poisson(λ) — no need to compute huge factorials!',
        quickCheck: {
          prompt: 'You flip a coin (p = 0.3) until you observe your 4th Heads and record the total flips X. Which family models X?',
          choices: ['Pascal / Negative Binomial(r = 4, p = 0.3)', 'Binomial(n = 4, p = 0.3)', 'Geometric(p = 0.3)'],
          correctIndex: 0,
          ahaText: 'Spot on! Fixed target count r = 4 successes with random total trials X is Pascal / Negative Binomial (Geometric is just the special case r = 1).',
        },
      },
    ],
  }),
  makeBridge({
    moduleId: 'prob-m6',
    label: 'Cov & Correlation Bridge',
    shortLabel: 'Cov / ρ Bridge',
    headline: 'Measuring Linear Co-Movement Without Confusing Zero Correlation for Independence',
    subtitle:
      'Bridge 2D joint distributions to covariance, dimensionless correlation ρ, and the classic nonlinear counterexample.',
    fromPrior: 'Topics 4–5 gave expectations E[X], E[Y] and joint densities f_{X,Y}(x, y).',
    toNewIdea: 'Cov[X, Y] = E[XY] − E[X]E[Y] tracks linear co-movement, ρ normalizes it into [−1, +1], and Cov = 0 still allows strong nonlinear dependence.',
    steps: [
      {
        title: 'Covariance & Dimensionless Correlation ρ',
        fromPrior: 'Variance E[(X − μ_X)²] measures how one variable spreads around its mean.',
        toNewIdea: 'Covariance E[(X − μ_X)(Y − μ_Y)] = E[XY] − E[X]E[Y] measures whether X and Y rise together (+), oppose (−), or drift independently. Dividing by σ_X σ_Y yields unitless ρ ∈ [−1, +1].',
      },
      {
        title: 'Why Cov = 0 Does Not Guarantee Independence',
        fromPrior: 'Independent variables always satisfy E[XY] = E[X]E[Y], so Cov[X, Y] = 0.',
        toNewIdea: 'The reverse is FALSE in general! If X is symmetric around 0 and Y = X², then Y is 100% determined by X yet E[XY] = E[X³] = 0, giving Cov = 0. (Only for jointly Gaussian pairs does Cov = 0 imply independence.)',
        quickCheck: {
          prompt: 'If X takes −1, 0, +1 equally likely and Y = X², what is true about Cov[X, Y] and independence?',
          choices: [
            'Cov[X, Y] = 0, yet X and Y are completely dependent',
            'Cov[X, Y] = 1 because Y depends deterministically on X',
            'Cov[X, Y] = 0 proves X and Y are independent',
          ],
          correctIndex: 0,
          ahaText: 'Yes! Covariance detects only LINEAR relationship. Y = X² is purely symmetric/nonlinear, so linear slope cancels to 0 despite total dependence.',
        },
      },
    ],
  }),
  makeBridge({
    moduleId: 'mp-m4',
    label: 'ADC & DAC Bridge',
    shortLabel: 'ADC/DAC Bridge',
    headline: 'Slicing Analog Voltages Into Binary Steps — and Rebuilding Them',
    subtitle:
      'Connect integer bit counts to analog quantization step Q, Flash ADC comparator hardware, and ideal DAC output voltage.',
    fromPrior: 'An N-bit unsigned register stores 2^N distinct integer codes from 0 up to 2^N − 1.',
    toNewIdea: 'An N-bit ADC divides reference voltage V_ref into 2^N steps of size Q = V_ref / 2^N, while an ideal DAC reconstructs V_out = V_ref · (D / 2^N).',
    steps: [
      {
        title: 'Quantization Step Q & Flash ADC Comparators',
        fromPrior: 'Adding 1 extra bit doubles the number of discrete binary codes (2^N).',
        toNewIdea: 'ADC step size is Q = V_ref / 2^N volts per LSB (smaller Q = finer voltage resolution). A parallel M-bit Flash ADC compares against every threshold simultaneously using 2^M − 1 comparators — super fast, but hardware doubles per bit!',
      },
      {
        title: 'Ideal N-Bit DAC Output Voltage',
        fromPrior: 'Digital code D is a fraction D / 2^N of the full-scale range.',
        toNewIdea: 'Multiplying that fraction by V_ref yields the ideal DAC output V_out = V_ref · (D / 2^N), ranging from 0 V at D = 0 up to V_ref · (1 − 2^(−N)) at D = 2^N − 1.',
        quickCheck: {
          prompt: 'How many analog comparators does a 4-bit parallel Flash ADC require?',
          choices: ['15 comparators (2^4 − 1)', '4 comparators (one per bit)', '16 comparators (2^4)'],
          correctIndex: 0,
          ahaText: 'Right! Dividing the voltage ladder into 16 bins needs 15 threshold boundaries (2^M − 1 comparators).',
        },
      },
    ],
  }),
  makeBridge({
    moduleId: 'mp-m5',
    label: 'Timers, PWM & Encoders Bridge',
    shortLabel: 'PWM & Encoders',
    headline: 'Shaping Analog Power With Pulses and Counting 4× Shaft Edges',
    subtitle:
      'Turn clock frequency intuition into PWM period/duty-cycle timing and quadrature encoder resolution in 2 concise steps.',
    fromPrior: 'Topic 1 linked clock frequency f to period T = 1 / f.',
    toNewIdea: 'PWM averages power by keeping a pin HIGH for T_ON = D·T and LOW for T_OFF = (1 − D)·T; 4× quadrature decoding counts all rising and falling edges of channels A and B (CPR = 4·PPR).',
    steps: [
      {
        title: 'PWM Period T, T_ON, and T_OFF',
        fromPrior: 'A GPIO pin outputs only full LOW (0 V) or full HIGH (V_CC), not an analog voltage in between.',
        toNewIdea: 'Switching rapidly at frequency f gives period T = 1 / f. Holding HIGH for duty cycle D ∈ [0, 1] sets T_ON = D·T and T_OFF = (1 − D)·T, delivering average voltage D·V_CC to LEDs and DC motors.',
      },
      {
        title: '4× Quadrature Encoder Resolution (CPR = 4·PPR)',
        fromPrior: 'A single optical channel emits PPR (pulses per revolution) square-wave cycles each full turn.',
        toNewIdea: 'Two 90°-shifted channels (A and B) produce 4 unique edges per cycle (A↑, B↑, A↓, B↓). Decoding all 4 edges reveals rotation direction AND multiplies resolution to CPR = 4·PPR counts per revolution.',
        quickCheck: {
          prompt: 'A rotary encoder rated at 250 PPR is decoded in 4× quadrature mode. How many counts per revolution (CPR) does the timer record?',
          choices: ['1000 CPR (4 × 250 edges per turn)', '250 CPR (one count per cycle)', '500 CPR (2 × 250 edges per turn)'],
          correctIndex: 0,
          ahaText: 'Spot on! Counting rising and falling edges on both 90°-offset channels A and B yields 4 edges per pulse: 4 × 250 = 1000 CPR.',
        },
      },
    ],
  }),
];
