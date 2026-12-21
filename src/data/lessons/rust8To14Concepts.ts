import type { ModuleConceptSequence } from '../../components/math/conceptEngine/types';

export const RUST_8_TO_14_CONCEPTS: readonly ModuleConceptSequence[] = [
  {
    moduleId: 'rust-8',
    shortLabel: 'Logical Ops',
    headline: 'Combining Flags With Short-Circuit Gates',
    subtitle: 'See how logical gates stop early the moment an answer is already known, and keep them distinct from bit-level operators.',
    stages: [
      {
        id: 'rust-8-short-circuit',
        shortLabel: '1. Short-Circuit',
        headline: 'Why the Right Side Often Never Runs',
        subtitle: 'Skipping the right side after false && ... prevents division-by-zero or out-of-bounds crashes because Rust stops evaluating as soon as the outcome is already guaranteed.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Choose a boolean gate input',
          cases: [
            { id: 'and-false', inputLabel: 'false && check()', ruleHeadline: 'AND already knows the result is false from the left side', outputValue: 'false (skips right)', tone: 'amber', plainWhy: 'Because both sides must be true, a false left side guarantees failure and skips calling the right side safely.', formalRule: '&& short-circuits on false' },
            { id: 'or-true', inputLabel: 'true || check()', ruleHeadline: 'OR already knows the result is true from the left side', outputValue: 'true (skips right)', tone: 'emerald', plainWhy: 'Because only one true side is needed, a true left side finishes immediately without running the right check.', formalRule: '|| short-circuits on true' },
            { id: 'not-flip', inputLabel: '!true', ruleHeadline: 'Logical NOT inverts a single boolean switch', outputValue: 'false', tone: 'sky', plainWhy: 'Flipping true yields false and flipping false yields true; it only accepts a bool.', formalRule: '!flag -> bool' },
          ],
        },
        prompt: 'Check false && check(), true || check(), and !true to trace early exits.',
        ahaText: 'Short-circuiting lets you guard risky checks on the right side behind a safe condition on the left.',
      },
      {
        id: 'rust-8-logical-vs-bitwise',
        shortLabel: '2. Flag vs Bit Lanes',
        headline: 'One Whole Flag vs Eight Independent Bit Lanes',
        subtitle: 'Toggle between logical booleans (&&, ||) and bitwise masks (&, |) to see why double symbols short-circuit one truth bit while single symbols combine every lane.',
        visual: {
          kind: 'bit-partition',
          defaultPresetId: 'log-vs-bit',
          presets: [
            {
              id: 'log-vs-bit',
              label: 'Logical (&&, ||) — 1 flag',
              totalBits: 8,
              chambers: [
                { id: 'log-pad', label: 'Unused Pad', bitCount: 7, tone: 'sky', plainRole: 'Logical gates never read these padding boxes — they test one single true-or-false state and stop early when decided.', symbolReveal: '&& and || short-circuit (bool -> bool)' },
                { id: 'log-bit', label: 'Truth Flag', bitCount: 1, tone: 'emerald', plainRole: 'Example: denom != 0 && (num / denom) > 1 skips the right division safely if the left flag is false.', symbolReveal: 'One combined boolean result' },
              ],
            },
            {
              id: 'bit-lanes',
              label: 'Bitwise (&, |) — 8 lanes',
              totalBits: 8,
              chambers: [
                { id: 'hi-lanes', label: 'High 4 Lanes', bitCount: 4, tone: 'amber', plainRole: 'Always evaluates both sides and combines bits 7..4 side by side with zero short-circuiting.', symbolReveal: '0b1100 & 0b1010 = 0b1000' },
                { id: 'lo-lanes', label: 'Low 4 Lanes', bitCount: 4, tone: 'emerald', plainRole: 'Combines bits 3..0 independently in parallel — ideal for hardware flags and masks.', symbolReveal: '& and | operate lane-by-lane on integers' },
              ],
            },
          ],
        },
        prompt: 'Switch between Logical (1 flag) and Bitwise (8 lanes) to contrast short-circuit logic vs parallel masks.',
        ahaText: 'Use double symbols (&&, ||) for boolean conditions; use single symbols (&, |) when combining individual bits.',
      },
    ],
  },
  {
    moduleId: 'rust-9',
    shortLabel: 'Binary & Fracs',
    headline: 'Hex Nibbles and Binary Fraction Switches',
    subtitle: 'Bundle four bits cleanly into one hex digit and add half, quarter, and eighth switches to see why one-tenth repeats.',
    stages: [
      {
        id: 'rust-9-hex-nibbles',
        shortLabel: '1. Hex Nibbles',
        headline: 'Splitting One Byte Into Two Four-Bit Groups',
        subtitle: 'Each group of four bit boxes maps directly to one hex character from 0 to F without dividing by ten.',
        visual: {
          kind: 'bit-partition',
          defaultPresetId: 'byte-nibbles',
          presets: [
            {
              id: 'byte-nibbles',
              label: '1 byte = 2 hex digits',
              totalBits: 8,
              chambers: [
                { id: 'hi-nib', label: 'High Nibble', bitCount: 4, tone: 'sky', plainRole: 'The top four switches form the first hex character (multiples of 16).', symbolReveal: 'e.g. 1010 = 0xA (10 × 16 = 160)' },
                { id: 'lo-nib', label: 'Low Nibble', bitCount: 4, tone: 'emerald', plainRole: 'The bottom four switches form the second hex character (0 to 15).', symbolReveal: 'e.g. 0101 = 0x5 → full byte 0xA5 (165)' },
              ],
            },
          ],
        },
        prompt: 'Tap High Nibble and Low Nibble to see how every 4 bits collapse into a single hex digit.',
        ahaText: 'Hex is simply shorthand for binary: grouping bits in fours lets you read whole bytes at a glance.',
      },
      {
        id: 'rust-9-frac-switches',
        shortLabel: '2. Fraction Switches',
        headline: 'Building Fractions From Halves, Quarters, and Eighths',
        subtitle: 'Flip the binary fraction switches on and off to hit exact powers-of-two fractions and notice why 0.1 never stops.',
        visual: {
          kind: 'switch-bar',
          leadingBase: 0,
          targetCeiling: 1,
          exponentPower: 0,
          finalProductLabel: '0.996',
          formulaReveal: 'Sum of negative powers of two (½ + ¼ + ⅛ + ...)',
          switches: [
            { id: 'h2', label: '½', denominator: 2 },
            { id: 'h4', label: '¼', denominator: 4 },
            { id: 'h8', label: '⅛', denominator: 8 },
            { id: 'h16', label: '¹⁄₁₆', denominator: 16 },
            { id: 'h32', label: '¹⁄₃₂', denominator: 32 },
            { id: 'h64', label: '¹⁄₆₄', denominator: 64 },
            { id: 'h128', label: '¹⁄₁₂₈', denominator: 128 },
            { id: 'h256', label: '¹⁄₂₅₆', denominator: 256 },
          ],
        },
        prompt: 'Try building 0.75 (½ + ¼), then try getting as close as possible to 0.1 with these switches.',
        ahaText: 'Exact fractions like 0.5 and 0.75 terminate cleanly in binary, while 0.1 repeats forever because 5 does not divide 2.',
      },
    ],
  },
  {
    moduleId: 'rust-10',
    shortLabel: 'Shifts & Masks',
    headline: 'Sliding Bit Lanes and Peeking Inside Raw Floats',
    subtitle: 'Use bit masks to isolate chosen lanes and inspect the exact unchanged bit pattern inside any floating-point value.',
    stages: [
      {
        id: 'rust-10-mask-lanes',
        shortLabel: '1. Masking Lanes',
        headline: 'Isolating Chosen Bit Chambers With Masks',
        subtitle: 'Tap each lane of a 16-bit pattern to see how shifting right moves high bits down and masking zeroes out the rest.',
        visual: {
          kind: 'bit-partition',
          defaultPresetId: 'mask16',
          presets: [
            {
              id: 'mask16',
              label: '16-bit masked view',
              totalBits: 16,
              chambers: [
                { id: 'top-flag', label: 'Top Flag', bitCount: 1, tone: 'sky', plainRole: 'Shift right by 15 to slide this single top switch down to the rightmost slot.', symbolReveal: '(bits >> 15) & 1' },
                { id: 'mid-field', label: 'Middle Field', bitCount: 5, tone: 'amber', plainRole: 'Shift right by 10, then mask with 5 ones (0x1F) to keep only this slice.', symbolReveal: '(bits >> 10) & 0x1F' },
                { id: 'low-field', label: 'Low Field', bitCount: 10, tone: 'emerald', plainRole: 'Mask directly with 10 ones (0x3FF) — no shift needed to keep bottom bits.', symbolReveal: 'bits & 0x3FF' },
              ],
            },
          ],
        },
        prompt: 'Tap Top Flag, Middle Field, and Low Field to trace shift-then-mask extraction.',
        ahaText: 'Shift right moves the field you want into the bottom lane; AND-ing with a mask of 1s erases everything above it.',
      },
      {
        id: 'rust-10-to-bits',
        shortLabel: '2. Raw Bit Peek',
        headline: 'Converting Value vs Reinterpreting Raw Bits',
        subtitle: 'Compare casting a float to an integer against reading its untouched underlying bit switches.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Compare value conversion vs bit inspection',
          cases: [
            { id: 'as-cast', inputLabel: '1.5f32 as u32', ruleHeadline: 'Drops the fraction to approximate the math value', outputValue: '1u32', tone: 'amber', plainWhy: 'Casting with as changes the bit pattern completely so the integer represents the truncated number 1.', formalRule: '1.5f32 as u32 == 1 (value conversion)' },
            { id: 'to-bits', inputLabel: '(1.5f32).to_bits()', ruleHeadline: 'Keeps every single physical bit switch frozen in place', outputValue: '0x3FC0_0000', tone: 'emerald', plainWhy: 'No rounding or conversion happens — Rust hands you the exact raw 32-bit pattern stored inside the float box.', formalRule: 'f32::to_bits(1.5) == 0x3FC0_0000u32' },
          ],
        },
        prompt: 'Compare 1.5f32 as u32 against (1.5f32).to_bits() to spot the huge difference.',
        ahaText: 'as tries to preserve the number value; .to_bits() preserves the exact raw switches so you can inspect every field.',
      },
    ],
  },
  {
    moduleId: 'rust-11',
    shortLabel: 'Float Precision',
    headline: 'Why Spacing Stretches as Numbers Grow Larger',
    subtitle: 'See the journey from an exact real number to a rounded floating-point value and notice how gaps double at each scale.',
    stages: [
      {
        id: 'rust-11-spacing-zones',
        shortLabel: '1. Scale & Gaps',
        headline: 'Same Tick Count, Wider Gaps at Higher Scales',
        subtitle: 'Slide across exponent slots to see how jumping higher spreads neighboring representable floats twice as far apart.',
        visual: {
          kind: 'zone-number-line',
          defaultPresetId: 'f32-scale',
          showBiasShift: true,
          presets: [
            { id: 'f32-scale', label: '32-bit scale track', bitWidth: 8, maxCode: 255, bias: 127, defaultCode: 127, normalRangeLabel: '1 to 254 (normal)', formulaReveal: 'Gap doubles every +1 step' },
          ],
        },
        prompt: 'Slide right from Middle (127) toward Highest Normal (254) to see scale climb.',
        ahaText: 'Because every scale interval holds the same count of fraction ticks, big floats step farther apart than small floats.',
      },
      {
        id: 'rust-11-levels',
        shortLabel: '2. Three Levels',
        headline: 'From Ideal Math Value to Stored Bit String',
        subtitle: 'Tap each level chip to separate the exact real number you meant from the rounded value and bits stored in memory.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Inspect the three representation levels',
          items: [
            { id: 'lvl-real', visualChip: 'Level 1: Exact Real', tone: 'sky', plainMeaning: 'The true mathematical value on paper with infinite precision and zero rounding error.', example: 'Exactly one-tenth (0.100000000...)', formalSymbol: 'Exact real value (Level 1)' },
            { id: 'lvl-datum', visualChip: 'Level 2: Rounded Float', tone: 'amber', plainMeaning: 'The nearest storable tick separated from neighbors by the local step size.', example: 'Closest binary64 neighbor to 0.1', formalSymbol: 'Rounded datum & quantum / ULP (Level 2)' },
            { id: 'lvl-bits', visualChip: 'Level 3: Bit String', tone: 'emerald', plainMeaning: 'The physical pattern of zeros and ones actually sitting in registers and RAM.', example: '0x3FB9_9999_9999_999A', formalSymbol: 'Encoded bit string (Level 3)' },
          ],
        },
        prompt: 'Tap Exact Real, Rounded Float, and Bit String in order.',
        ahaText: 'Separating exact math, rounded float value, and raw bits explains almost every surprising floating-point result.',
      },
    ],
  },
  {
    moduleId: 'rust-12',
    shortLabel: 'Float Layout',
    headline: 'Inside 32-Bit and 64-Bit Float Chambers',
    subtitle: 'Count the physical bit chambers first, then watch the center offset shift unsigned exponent codes around zero.',
    stages: [
      {
        id: 'rust-12-chambers',
        shortLabel: '1. Three Chambers',
        headline: 'Counting Sign, Scale, and Detail Boxes',
        subtitle: 'Toggle between 32-bit and 64-bit layouts to count every chamber before naming formal symbols.',
        visual: {
          kind: 'bit-partition',
          defaultPresetId: 'bin32',
          presets: [
            {
              id: 'bin32',
              label: '32-bit (binary32)',
              totalBits: 32,
              chambers: [
                { id: 's32', label: 'Sign', bitCount: 1, tone: 'sky', plainRole: 'One single box flips plus to minus.', symbolReveal: 's (1 bit)' },
                { id: 'w32', label: 'Scale', bitCount: 8, tone: 'amber', plainRole: 'Eight boxes choose how far left or right the binary point slides.', symbolReveal: 'w = 8 (bias 127)' },
                { id: 't32', label: 'Detail', bitCount: 23, tone: 'emerald', plainRole: 'Twenty-three boxes carry roughly 7 reliable decimal digits.', symbolReveal: 't = 23 (precision p = 24)' },
              ],
            },
            {
              id: 'bin64',
              label: '64-bit (binary64)',
              totalBits: 64,
              chambers: [
                { id: 's64', label: 'Sign', bitCount: 1, tone: 'sky', plainRole: 'One single box flips plus to minus.', symbolReveal: 's (1 bit)' },
                { id: 'w64', label: 'Scale', bitCount: 11, tone: 'amber', plainRole: 'Eleven boxes unlock vastly smaller and larger ranges.', symbolReveal: 'w = 11 (bias 1023)' },
                { id: 't64', label: 'Detail', bitCount: 52, tone: 'emerald', plainRole: 'Fifty-two boxes hold about 15 to 17 reliable decimal digits.', symbolReveal: 't = 52 (precision p = 53)' },
              ],
            },
          ],
        },
        prompt: 'Toggle 32-bit and 64-bit and tap all three chambers to compare box counts.',
        ahaText: 'Both formats share the exact same 3-chamber blueprint — 64-bit simply widens the scale and detail chambers.',
      },
      {
        id: 'rust-12-bias',
        shortLabel: '2. Centered Offset',
        headline: 'Shifting Unsigned Scale Codes Around Zero',
        subtitle: 'Slide the unsigned exponent code to see how subtracting the center offset produces both tiny and huge powers.',
        visual: {
          kind: 'zone-number-line',
          defaultPresetId: 'b32',
          showBiasShift: true,
          presets: [
            { id: 'b32', label: '32-bit (offset 127)', bitWidth: 8, maxCode: 255, bias: 127, defaultCode: 127, normalRangeLabel: '1 to 254', formulaReveal: 'code − 127 = scale' },
            { id: 'b64', label: '64-bit (offset 1023)', bitWidth: 11, maxCode: 2047, bias: 1023, defaultCode: 1023, normalRangeLabel: '1 to 2046', formulaReveal: 'code − 1023 = scale' },
          ],
        },
        prompt: 'Switch between 32-bit and 64-bit and slide to Middle to see shifted exponent zero.',
        ahaText: 'Storing an offset code keeps positive floats sortable as plain unsigned integers with zero extra hardware.',
      },
    ],
  },
  {
    moduleId: 'rust-13',
    shortLabel: 'Subnormals & -0',
    headline: 'Reaching Zero Smoothly and Keeping the Sign on Zero',
    subtitle: 'See why exponent slot 0 drops the hidden leading 1 for gradual underflow, and how minus zero keeps sign history.',
    stages: [
      {
        id: 'rust-13-underflow',
        shortLabel: '1. Zero Slot',
        headline: 'Dropping the Hidden One Inside Slot Zero',
        subtitle: 'Slide down to slot 0 to inspect the reserved zone that steps smoothly down to zero instead of snapping suddenly.',
        visual: {
          kind: 'zone-number-line',
          defaultPresetId: 'sub32',
          showBiasShift: false,
          presets: [
            { id: 'sub32', label: '32-bit zero zone', bitWidth: 8, maxCode: 255, bias: 127, defaultCode: 0, normalRangeLabel: '1 to 254 (hidden 1.)' },
          ],
        },
        prompt: 'Compare slot 0 (leading 0. for tiny numbers) against slot 1 and Middle.',
        ahaText: 'Gradual underflow trades a few trailing digits for smooth, even steps all the way down into exact zero.',
      },
      {
        id: 'rust-13-signed-zero',
        shortLabel: '2. Signed Zeros',
        headline: 'Equal in Comparisons, Opposite When Dividing',
        subtitle: 'Test how positive zero and negative zero behave inside equality checks versus division.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Pick a signed-zero expression',
          cases: [
            { id: 'eq-zero', inputLabel: '+0.0 == −0.0', ruleHeadline: 'Numeric equality treats both zeros as the exact same value', outputValue: 'true', tone: 'emerald', plainWhy: 'By design, comparing +0.0 and −0.0 always reports equal so everyday math behaves intuitively.', formalRule: '+0.0 == −0.0 is always true' },
            { id: 'div-pos', inputLabel: '1.0 / +0.0', ruleHeadline: 'Dividing a positive number by positive zero preserves sign', outputValue: '+inf', tone: 'sky', plainWhy: 'Positive divided by positive stays positive as the denominator shrinks toward zero.', formalRule: '1.0_f64 / 0.0 == f64::INFINITY' },
            { id: 'div-neg', inputLabel: '1.0 / −0.0', ruleHeadline: 'Dividing by negative zero reveals the hidden sign bit', outputValue: '−inf', tone: 'amber', plainWhy: 'Negative zero remembers you approached zero from the negative side, flipping the infinity result negative.', formalRule: '1.0_f64 / (-0.0) == f64::NEG_INFINITY' },
          ],
        },
        prompt: 'Compare equality against dividing by +0.0 and −0.0.',
        ahaText: 'Signed zeros compare equal, yet their preserved sign bit changes reciprocals and sign-sensitive math.',
      },
    ],
  },
  {
    moduleId: 'rust-14',
    shortLabel: 'Inf, NaN & Dec',
    headline: 'Special Error Values and Exact Decimal Groups',
    subtitle: 'Trace why NaN never equals itself and why exact decimal money values avoid binary rounding drift.',
    stages: [
      {
        id: 'rust-14-special-gates',
        shortLabel: '1. Inf & NaN',
        headline: 'How Invalid Math Propagates Safely Without Crashing',
        subtitle: 'Pick a special floating-point operation to inspect infinity, Not-a-Number, and safe checking methods.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Inspect a special float result',
          cases: [
            { id: 'inf-div', inputLabel: '1.0 / 0.0', ruleHeadline: 'Non-zero finite divided by zero saturates to infinity', outputValue: '+inf', tone: 'sky', plainWhy: 'Floating-point hardware does not panic on division by zero; it marks the overflow cleanly as infinity.', formalRule: 'f64::INFINITY (is_infinite() == true)' },
            { id: 'indet', inputLabel: '0.0 / 0.0', ruleHeadline: 'Undefined math produces a Not-a-Number poison marker', outputValue: 'NaN', tone: 'amber', plainWhy: 'Zero over zero has no single valid answer, so hardware emits NaN to warn every downstream step.', formalRule: '0.0_f64 / 0.0 -> NaN' },
            { id: 'nan-eq', inputLabel: 'NaN == NaN', ruleHeadline: 'An unknown value is never guaranteed equal to another unknown', outputValue: 'false', tone: 'rose', plainWhy: 'Equality with NaN is always false — even against itself! Always test with the built-in helper instead.', formalRule: 'Use x.is_nan() instead of x == f64::NAN' },
          ],
        },
        prompt: 'Test 1.0 / 0.0, 0.0 / 0.0, and NaN == NaN to see safe error handling.',
        ahaText: 'Because NaN != NaN is always true, check for invalid float results using .is_nan().',
      },
      {
        id: 'rust-14-cohorts',
        shortLabel: '2. Exact Decimals',
        headline: 'Decimal Cohorts vs Binary Float Drift in Money',
        subtitle: 'Tap each chip to see why multiple decimal encodings can mean the same amount while keeping exact cents intact.',
        visual: {
          kind: 'symbol-overlay',
          promptLabel: 'Compare decimal cohorts and binary floats',
          items: [
            { id: 'cohort-same', visualChip: '1.0 vs 1.00', tone: 'emerald', plainMeaning: 'In decimal floating-point, both encodings share the exact same numeric value while remembering different scale precision.', example: '$1.0 and $1.00 belong to the same value cohort.', formalSymbol: 'Decimal cohort (same value, distinct quantum)' },
            { id: 'binary-drift', visualChip: '0.1 + 0.2 Drift', tone: 'amber', plainMeaning: 'Binary floats cannot store one-tenth cleanly, so repeated cent additions slowly accumulate tiny hidden error.', example: '0.1 + 0.2 prints 0.30000000000000004 in binary64.', formalSymbol: 'Binary representation rounding error' },
            { id: 'money-rule', visualChip: 'Exact Cents Rule', tone: 'sky', plainMeaning: 'Store financial amounts as exact decimal values or integer minor units (cents) instead of raw binary floats.', example: 'Represent $19.99 as 1999 cents (i64) or Decimal.', formalSymbol: 'Exact base-10 arithmetic (Decimal64 / integer cents)' },
          ],
        },
        prompt: 'Tap each chip to compare decimal cohorts with binary float rounding drift.',
        ahaText: 'Decimal cohorts keep exact base-10 digits and trailing-zero scale, eliminating classic 0.1 + 0.2 money surprises.',
      },
    ],
  },
];
