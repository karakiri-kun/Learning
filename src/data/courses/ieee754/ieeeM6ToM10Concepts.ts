import type { ModuleConceptSequence } from '../../../components/math/conceptEngine/types';

export const IEEE_M6_TO_M10_CONCEPT_SEQUENCES: readonly ModuleConceptSequence[] = [
  {
    moduleId: 'ieee-m6',
    shortLabel: 'FMA & Round-Trip',
    headline: 'Keeping Accuracy Inside Multi-Step Math',
    subtitle: 'See why combining multiply and add into one rounded step protects accuracy, then inspect the helper tools for scaling and saving numbers as text.',
    stages: [
      {
        id: 'ieee-m6-fma-rem',
        shortLabel: '1. FMA & Remainder',
        headline: 'One Rounding Step Beats Two',
        subtitle: 'Choose an operation below to compare fused arithmetic and exact remainder against their everyday cousins.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Compare single-step vs everyday operations',
          cases: [
            { id: 'fma-single', inputLabel: 'fma(a, b, c)', ruleHeadline: 'Keep full product precision, round once at end', outputValue: 'Exact tail kept', tone: 'emerald', plainWhy: 'Ordinary multiply-then-add throws away digits twice. Fused multiply-add holds the entire exact product before adding c, rescuing tiny differences.', formalRule: 'round(a·b + c) ≠ round(round(a·b) + c)' },
            { id: 'mul-add-cancel', inputLabel: '(a × b) + c', ruleHeadline: 'Round the product first, then add c', outputValue: 'Risk of wipeout', tone: 'rose', plainWhy: 'If a×b is almost equal to −c, premature rounding destroys the tiny leftover bits and can collapse the true answer to zero.', formalRule: 'double rounding → cancellation loss' },
            { id: 'ieee-rem', inputLabel: 'remainder(7, 4)', ruleHeadline: 'Pick the closest integer multiple of 4', outputValue: '−1 (exact)', tone: 'sky', plainWhy: 'Because 7 is closer to 8 (2×4) than to 4 (1×4), IEEE remainder picks 2 and returns 7 − 8 = −1, staying strictly between −2 and +2.', formalRule: 'r = x − n·y, n = nearest integer (ties even)' },
            { id: 'c-mod', inputLabel: '7 % 4 (truncate)', ruleHeadline: 'Chop quotient toward zero first', outputValue: '+3', tone: 'amber', plainWhy: 'Everyday modulo truncates 7/4 down to 1, leaving a larger leftover of +3 instead of the centered exact remainder.', formalRule: 'r_trunc = x − trunc(x/y)·y' },
          ],
        },
        prompt: 'Compare fma against separate multiply-add, then contrast IEEE remainder with ordinary modulo.',
        ahaText: 'FMA rounds only once after combining multiply and add, while IEEE remainder centers the leftover by rounding the quotient to nearest even.',
      },
      {
        id: 'ieee-m6-scale-pmin',
        shortLabel: '2. Scaling & Text',
        headline: 'Tools for Jumping Powers of Two and Saving Text',
        subtitle: 'Tap each helper chip to learn what it does in plain language before pairing it with its standard name.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a helper tool to inspect it',
          items: [
            { id: 'scaleb', visualChip: 'Shift exponent', tone: 'sky', plainMeaning: 'Multiplies a number by an exact power of two simply by adjusting its exponent — zero rounding error in the normal range.', formalSymbol: 'scaleB(x, n) = x × 2ⁿ', example: 'Shifting 1.5 up by 3 gives 12.0 directly.' },
            { id: 'logb', visualChip: 'Read exponent', tone: 'amber', plainMeaning: 'Extracts the unbiased power-of-two zoom level as a plain number, ignoring the fraction digits.', formalSymbol: 'logB(x) = ⌊log₂|x|⌋', example: 'For 6.0 (between 4 and 8), the zoom level is 2.' },
            { id: 'pmin', visualChip: 'Lossless text digits', tone: 'emerald', plainMeaning: 'The minimum number of decimal digits needed to print a binary float and read back the exact same bit pattern.', formalSymbol: 'Pmin (Clause 5.12.2 round-trip)', example: '32-bit needs 9 decimal digits; 64-bit needs 17.' },
          ],
        },
        prompt: 'Inspect all three chips to see how scaling, exponent lookup, and lossless text output work.',
        ahaText: 'Use scaleB/logB for exact power-of-two steps, and save at least 9 digits (32-bit) or 17 digits (64-bit) for lossless text round-trips.',
      },
    ],
  },
  {
    moduleId: 'ieee-m7',
    shortLabel: 'Flags & Underflow',
    headline: 'How Hardware Remembers Math Alerts',
    subtitle: 'Instead of crashing on every edge case, IEEE 754 turns on sticky warning lights. Inspect all five lights and the tiny-value rule.',
    stages: [
      {
        id: 'ieee-m7-sticky-flags',
        shortLabel: '1. Five Flags',
        headline: 'Five Sticky Warning Lights That Stay Lit',
        subtitle: 'Once any calculation trips a warning light, it stays ON until your program explicitly clears it. Tap each light to see what triggers it.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap any warning light',
          items: [
            { id: 'invalid', visualChip: 'Invalid', tone: 'rose', plainMeaning: 'Triggered when the math itself makes no sense — like square root of negative one or zero divided by zero.', formalSymbol: 'invalidOperation (default: qNaN)', example: '0.0 ÷ 0.0 or √(−1) turns this light ON.' },
            { id: 'divzero', visualChip: 'Divide by Zero', tone: 'amber', plainMeaning: 'Triggered when a nonzero finite number is divided by zero. Notice this is separate from Invalid!', formalSymbol: 'divisionByZero (default: ±∞)', example: '5.0 ÷ 0.0 returns +∞ and lights Divide by Zero.' },
            { id: 'overflow', visualChip: 'Overflow', tone: 'rose', plainMeaning: 'Triggered when the exact answer is far too huge to fit in the largest finite normal slot.', formalSymbol: 'overflow (usually also sets inexact)', example: 'Multiplying two giant numbers beyond the ceiling.' },
            { id: 'underflow', visualChip: 'Underflow', tone: 'sky', plainMeaning: 'Triggered when a tiny result dips below the smallest normal number AND loses precision when rounded.', formalSymbol: 'underflow (tiny + inexact)', example: 'A nonzero subnormal that had to drop leftover digits.' },
            { id: 'inexact', visualChip: 'Inexact', tone: 'emerald', plainMeaning: 'Triggered whenever the rounded result differs even slightly from the exact mathematical answer.', formalSymbol: 'inexact', example: '1.0 ÷ 3.0 cannot end cleanly, so Inexact turns ON.' },
          ],
        },
        prompt: 'Tap Divide by Zero and Invalid to notice why they are two different lights.',
        ahaText: 'Sticky flags accumulate safely across loops without crashing — and finite ÷ 0 sets Divide by Zero (returning ±∞), never Invalid.',
      },
      {
        id: 'ieee-m7-underflow-rule',
        shortLabel: '2. Underflow Rule',
        headline: 'When a Tiny Result Actually Raises Underflow',
        subtitle: 'Just being subnormal is not always enough to light Underflow. Test exact vs rounded tiny results below.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Test a tiny result near zero',
          cases: [
            { id: 'exact-sub', inputLabel: 'Exact subnormal', ruleHeadline: 'Below normal minimum, zero rounding loss', outputValue: 'No Underflow flag', tone: 'emerald', plainWhy: 'By default, IEEE 754 checks both tininess AND accuracy loss. If every bit fits exactly without rounding, no warning light turns on.', formalRule: 'tiny && !inexact → flag stays OFF' },
            { id: 'inexact-sub', inputLabel: 'Rounded subnormal', ruleHeadline: 'Below normal minimum AND lost bits', outputValue: 'Underflow + Inexact', tone: 'sky', plainWhy: 'When a tiny result has to drop trailing bits to squeeze into the subnormal zone, both Underflow and Inexact light up together.', formalRule: 'tiny && inexact → both flags ON' },
            { id: 'ftz-alt', inputLabel: 'Flush-to-Zero mode', ruleHeadline: 'Alternate speed mode zeroes subnormals', outputValue: '0.0 (abrupt)', tone: 'amber', plainWhy: 'Some chips offer an alternate mode that snaps subnormals straight to zero, trading gradual accuracy near zero for raw speed.', formalRule: 'abruptUnderflow → flush to ±0' },
          ],
        },
        prompt: 'Compare an exact subnormal against a rounded subnormal and flush-to-zero mode.',
        ahaText: 'Under default IEEE 754 rules, Underflow fires only when a result is both tiny AND inexact — exact subnormals stay silent.',
      },
    ],
  },
  {
    moduleId: 'ieee-m8',
    shortLabel: 'Decimal & Packing',
    headline: 'How Decimal Floats Keep Trailing Zeros',
    subtitle: 'In money and billing, 1.20 and 1.2 are not identical strings. See how decimal cohorts preserve trailing zeros and pack digits tightly.',
    stages: [
      {
        id: 'ieee-m8-cohorts',
        shortLabel: '1. Cohorts & Quantize',
        headline: 'Why 1.20 and 1.2 Keep Different Trailing Zeros',
        subtitle: 'Because billing and cents care about how many decimal places were measured, decimal floats keep trailing zeros instead of collapsing them away. Tap each chip to inspect how equal values form one group.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Tap a decimal concept chip',
          items: [
            { id: 'cohort', visualChip: '1.2 = 1.20 = 1.200', tone: 'sky', plainMeaning: 'These encodings represent the exact same numerical value with different decimal scales. Together they form one cohort.', formalSymbol: 'Same value, distinct preferred exponent', example: '12 × 10⁻¹ and 120 × 10⁻² compare equal.' },
            { id: 'quantize', visualChip: 'Match scale', tone: 'emerald', plainMeaning: 'Reshapes one decimal number so its exponent matches a template number — like forcing every price to show two cent digits.', formalSymbol: 'quantize(x, y)', example: 'Quantizing 1.2 against 0.01 produces 1.20.' },
            { id: 'q-overflow', visualChip: 'Too many digits', tone: 'rose', plainMeaning: 'If matching the requested scale forces more significant digits than the format can hold, quantize refuses and returns NaN.', formalSymbol: 'quantize overflow → qNaN + Invalid', example: 'Forcing a huge dollar amount down to tiny fractions.' },
          ],
        },
        prompt: 'Tap "Match scale" and "Too many digits" to see how decimal rounding protects financial precision.',
        ahaText: 'Unlike binary floats, decimal floats track trailing zeros cleanly via cohorts and reshape them with quantize.',
      },
      {
        id: 'ieee-m8-dpd-packing',
        shortLabel: '2. 3-Digit Packing',
        headline: 'Squeezing Three Decimal Digits Into Ten Bits',
        subtitle: 'A plain binary encoding needs 12 bits for three digits (000–999). Densely Packed Decimal fits all 1,000 combinations cleanly into 10 bits.',
        visual: {
          kind: 'bit-partition',
          defaultPresetId: 'dec32',
          presets: [
            {
              id: 'dec32',
              label: 'decimal32 (32 bits)',
              totalBits: 32,
              chambers: [
                { id: 'dsign', label: 'Sign', bitCount: 1, tone: 'sky', plainRole: 'One box picks positive or negative just like binary floats.', symbolReveal: 'Sign bit s.' },
                { id: 'dcomb', label: 'Header', bitCount: 11, tone: 'amber', plainRole: 'Combines the exponent, top decimal digit, and special-value tags in one compact block.', symbolReveal: 'Combination field G (11 bits).' },
                { id: 'ddec1', label: 'Declet 1', bitCount: 10, tone: 'emerald', plainRole: 'Packs three full decimal digits (000 to 999) into only ten binary switches.', symbolReveal: 'DPD declet: 1,000 states in 1,024 slots.' },
                { id: 'ddec2', label: 'Declet 2', bitCount: 10, tone: 'emerald', plainRole: 'Packs the final three decimal digits using the exact same ten-bit recipe.', symbolReveal: '1 top digit + 6 packed = 7 decimal digits.' },
              ],
            },
          ],
        },
        prompt: 'Tap Header and each Declet chamber to count how 7 decimal digits fit inside 32 bits.',
        ahaText: 'Because 10 bits hold 1,024 patterns and 3 digits only need 1,000, DPD packs 3 decimal digits into 10 bits with almost zero waste.',
      },
    ],
  },
  {
    moduleId: 'ieee-m9',
    shortLabel: '2019 Helpers',
    headline: 'How Newer IEEE 754 Rules Handle Edge Cases',
    subtitle: 'The 2019 revision tightened how minimum, powers, and quarter-turn angles behave when NaN, zero, or pi show up.',
    stages: [
      {
        id: 'ieee-m9-min-dispatch',
        shortLabel: '1. Minimum Rules',
        headline: 'Choosing Between NaN-Safe and Number-First Minimum',
        subtitle: 'Tap each pair of inputs to see whether the rule gate keeps the real number or passes along the error marker.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Select a minimum() or minimumNumber() case',
          cases: [
            { id: 'min-zeros', inputLabel: 'minimum(−0, +0)', ruleHeadline: 'Negative zero strictly beats positive zero', outputValue: '−0.0', tone: 'sky', plainWhy: 'The 2019 standard removes ambiguity: whenever −0 and +0 compete, −0 is always strictly smaller.', formalRule: 'minimum(−0, +0) = −0' },
            { id: 'min-nan', inputLabel: 'minimum(3.0, qNaN)', ruleHeadline: 'NaN propagates so errors never vanish', outputValue: 'qNaN', tone: 'rose', plainWhy: 'Plain minimum treats an unknown value as contagious and returns qNaN so a broken input cannot hide inside a real number.', formalRule: 'minimum(x, qNaN) = qNaN' },
            { id: 'minnum-nan', inputLabel: 'minimumNumber(3.0, qNaN)', ruleHeadline: 'Ignore quiet NaN, keep valid number', outputValue: '3.0', tone: 'emerald', plainWhy: 'When you want to pick the smallest usable measurement and skip missing quiet entries, minimumNumber returns the real number instead.', formalRule: 'minimumNumber(x, qNaN) = x' },
          ],
        },
        prompt: 'Compare minimum(3.0, qNaN) with minimumNumber(3.0, qNaN), then check the two zeros.',
        ahaText: 'Use minimum when missing data must propagate as NaN, and minimumNumber when valid measurements should win over quiet NaN.',
      },
      {
        id: 'ieee-m9-pow-pi',
        shortLabel: '2. Powers & Pi',
        headline: 'Why Exact Power Variants and Pi-Angles Exist',
        subtitle: 'Because π cannot fit exactly in binary and legacy power rules disagree with strict real math, the 2019 standard separates exact helpers from historical conventions.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Compare pow variants and exact pi-trig',
          cases: [
            { id: 'pow-1-nan', inputLabel: 'pow(1, qNaN)', ruleHeadline: 'Legacy rule treats 1 to anything as 1', outputValue: '1.0', tone: 'amber', plainWhy: 'Classic pow follows historical convention and returns 1.0 even when the exponent is unknown.', formalRule: 'pow(1, qNaN) = 1' },
            { id: 'powr-1-nan', inputLabel: 'powr(1, qNaN)', ruleHeadline: 'Strict real rule propagates unknown', outputValue: 'qNaN', tone: 'rose', plainWhy: 'Strict real powr computes exp(y·ln x), so an unknown exponent stays unknown and returns qNaN.', formalRule: 'powr(1, qNaN) = qNaN' },
            { id: 'pown-int', inputLabel: 'pown(x, integer)', ruleHeadline: 'Exact integer exponent handles negatives', outputValue: 'Defined for odd n', tone: 'sky', plainWhy: 'Knowing the exponent is an exact integer lets negative bases work cleanly with odd and even parity.', formalRule: 'pown(−2, 3) = −8' },
            { id: 'sinpi-exact', inputLabel: 'sinPi(2.0)', ruleHeadline: 'Scale by pi inside, land on exact zero', outputValue: '+0.0 (exact)', tone: 'emerald', plainWhy: 'Normal sin(2×π) suffers rounding because π cannot fit in binary. Multiplying by exact π inside gives true zero at integer inputs.', formalRule: 'sinPi(n) = 0, cosPi(n+0.5) = 0' },
          ],
        },
        prompt: 'Contrast pow(1, qNaN) with powr(1, qNaN), then inspect sinPi(2.0).',
        ahaText: 'pow keeps legacy conventions, powr enforces strict real math, pown handles integer exponents, and sinPi/cosPi eliminate π rounding error.',
      },
    ],
  },
  {
    moduleId: 'ieee-m10',
    shortLabel: 'Safe Rewrites',
    headline: 'Why Compilers Cannot Always Rearrange Float Math',
    subtitle: 'Algebra shortcuts that always hold for pure math can break bit-exact answers with floats. Test which rewrites break and which flags travel cleanly across chips.',
    stages: [
      {
        id: 'ieee-m10-illegal-rewrites',
        shortLabel: '1. Rewrite Traps',
        headline: 'Everyday Algebra Shortcuts That Break With Floats',
        subtitle: 'Tap each tempting shortcut to watch the rule gate expose the counterexample that ruins it.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Test a common compiler shortcut',
          cases: [
            { id: 'assoc', inputLabel: '(a + b) + c → a + (b + c)', ruleHeadline: 'Rounding order changes which tiny bits drop', outputValue: 'NOT safe', tone: 'rose', plainWhy: 'If a is huge and b cancels it later, adding a + b first erases c-sized detail. Regrouping can give a totally different answer.', formalRule: 'Floating-point addition is NOT associative' },
            { id: 'add-zero', inputLabel: '(+0) + x → x', ruleHeadline: 'Check what happens when x is −0', outputValue: 'Breaks sign of 0', tone: 'amber', plainWhy: 'Under default rounding, (+0) + (−0) produces +0, NOT −0 — changing the sign bit when x was negative zero!', formalRule: '(+0) + (−0) = +0 ≠ −0' },
            { id: 'double-round', inputLabel: 'Round to 64 → 32', ruleHeadline: 'First rounding can create a fake midpoint', outputValue: 'Can flip tie', tone: 'rose', plainWhy: 'A value slightly below halfway can get nudged onto exact halfway in a wider format, then round the wrong way when narrowed.', formalRule: 'Double rounding ≠ single rounding' },
            { id: 'commute', inputLabel: 'a + b → b + a', ruleHeadline: 'Exact same two inputs enter one rounding', outputValue: 'Safe (values)', tone: 'emerald', plainWhy: 'Swapping the left and right sides of a single add gives the identical numeric result, even though NaN payload bits can differ.', formalRule: 'Addition is commutative (for numeric results)' },
          ],
        },
        prompt: 'Check (+0) + x and regrouping (a + b) + c to see why compilers protect parentheses.',
        ahaText: 'Floating-point math respects parentheses: regrouping, dropping (+0), or double rounding can quietly change the final bits.',
      },
      {
        id: 'ieee-m10-repro-flags',
        shortLabel: '2. Reproducibility',
        headline: 'Which Status Flags Match Across Every Computer',
        subtitle: 'Tap each flag to see whether strict cross-platform reproducibility guarantees it will match everywhere.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Inspect cross-platform flag guarantees',
          items: [
            { id: 'rep-inv', visualChip: 'Invalid ✓', tone: 'emerald', plainMeaning: 'Guaranteed to match across every compliant machine when running reproducible code.', formalSymbol: 'Clause 11 reproducible flag (1 of 4)', example: 'Invalid operations agree everywhere.' },
            { id: 'rep-div', visualChip: 'Divide by Zero ✓', tone: 'emerald', plainMeaning: 'Guaranteed to match across machines because finite ÷ 0 is unambiguously defined.', formalSymbol: 'Clause 11 reproducible flag (2 of 4)', example: 'Nonzero ÷ 0 fires consistently.' },
            { id: 'rep-ovf', visualChip: 'Overflow ✓', tone: 'emerald', plainMeaning: 'Guaranteed to match because the normal ceiling is fixed per format.', formalSymbol: 'Clause 11 reproducible flag (3 of 4)', example: 'Overflow triggers on identical inputs.' },
            { id: 'rep-inx', visualChip: 'Inexact ✓', tone: 'emerald', plainMeaning: 'Guaranteed to match whenever the result is rounded.', formalSymbol: 'Clause 11 reproducible flag (4 of 4)', example: 'Exact vs rounded agrees across CPUs.' },
            { id: 'rep-udf', visualChip: 'Underflow ✗', tone: 'rose', plainMeaning: 'NOT guaranteed to match! Different chips detect tininess either before or after rounding, causing rare flag mismatches.', formalSymbol: 'Excluded from Clause 11 reproducible flags', example: 'One CPU sets Underflow where another stays quiet.' },
          ],
        },
        prompt: 'Tap Underflow last to see why only 4 of the 5 sticky flags are guaranteed reproducible.',
        ahaText: 'Only Invalid, Divide by Zero, Overflow, and Inexact are strictly reproducible — Underflow depends on before- vs after-rounding tininess detection.',
      },
    ],
  },
];
