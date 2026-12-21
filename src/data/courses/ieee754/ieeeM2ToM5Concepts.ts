import type { ModuleConceptSequence } from '../../../components/math/conceptEngine/types';

export const IEEE_M2_TO_M5_CONCEPT_SEQUENCES: readonly ModuleConceptSequence[] = [
  {
    moduleId: 'ieee-m2',
    shortLabel: 'Hex & Tiny Slot',
    headline: 'How Hex Digits Slice Across a Float',
    subtitle: 'See how compact hex characters line up across the three bit chambers, then inspect why the very first exponent slot changes the leading digit.',
    stages: [
      {
        id: 'ieee-m2-hex-nibbles',
        shortLabel: '1. Hex Slices',
        headline: 'Grouping 32 Bits Into Eight Hex Characters',
        subtitle: 'Each hex digit bundles exactly four bits together, so two of the digits straddle the borders between sign, exponent, and fraction.',
        visual: {
          kind: 'bit-partition',
          defaultPresetId: 'nibbles32',
          presets: [
            {
              id: 'nibbles32',
              label: '32-bit hex',
              totalBits: 32,
              chambers: [
                { id: 'nib0', label: 'Hex 0', bitCount: 4, tone: 'sky', plainRole: 'The very first hex digit holds the 1 sign box plus the top 3 exponent boxes.', symbolReveal: '0–7 means sign s = 0 (+); 8–F means sign s = 1 (−).' },
                { id: 'nib1', label: 'Hex 1', bitCount: 4, tone: 'amber', plainRole: 'The second hex digit holds 4 middle exponent boxes cleanly inside one character.', symbolReveal: 'Bits 27..24 all belong to exponent E.' },
                { id: 'nib2', label: 'Hex 2', bitCount: 4, tone: 'emerald', plainRole: 'The third hex digit mixes the last exponent box with the top 3 fraction boxes.', symbolReveal: 'Bit 23 finishes E; bits 22..20 start fraction f.' },
                { id: 'nib37', label: 'Hex 3–7', bitCount: 20, tone: 'emerald', plainRole: 'The remaining five hex digits store purely fine fraction detail with no borders crossed.', symbolReveal: 'Bits 19..0 store the lower 20 trailing fraction bits.' },
              ],
            },
            {
              id: 'fields32',
              label: '3 chambers',
              totalBits: 32,
              chambers: [
                { id: 'sign', label: 'Sign', bitCount: 1, tone: 'sky', plainRole: 'One single box flips the entire value positive or negative.', symbolReveal: 'Sign bit s at index 31.' },
                { id: 'exp', label: 'Exponent', bitCount: 8, tone: 'amber', plainRole: 'Eight boxes choose the zoom scale from tiny to huge.', symbolReveal: 'Biased exponent E (bias B = 127).' },
                { id: 'frac', label: 'Fraction', bitCount: 23, tone: 'emerald', plainRole: 'Twenty-three boxes hold roughly seven reliable decimal digits.', symbolReveal: 'Trailing significand t = 23 (total precision p = 24).' },
              ],
            },
          ],
        },
        prompt: 'Tap each hex slice or toggle "3 chambers" to compare hex boundaries against bit chambers.',
        ahaText: 'Because 4 does not line up with 1 or 9, Hex 0 and Hex 2 straddle field boundaries — check the top bit of Hex 0 for the sign.',
      },
      {
        id: 'ieee-m2-subnormal-slot',
        shortLabel: '2. Zero Slot Rule',
        headline: 'Why the First Exponent Slot Drops the Hidden One',
        subtitle: 'Normal slots automatically place a hidden 1 before the binary point. Slide to slot 0 to see why that hidden digit turns into 0.',
        visual: {
          kind: 'zone-number-line',
          defaultPresetId: 'f32',
          showBiasShift: false,
          presets: [
            { id: 'f32', label: '32-bit exponent (8 boxes)', bitWidth: 8, maxCode: 255, bias: 127, defaultCode: 127, normalRangeLabel: '1 to 254' },
          ],
        },
        prompt: 'Slide down to slot 0 (or tap "0 (0)") to see the reserved zero and tiny-number zone.',
        ahaText: 'When the exponent slot is 0, hardware drops the hidden leading 1 and uses a leading 0 instead — letting numbers shrink smoothly all the way to zero.',
      },
    ],
  },
  {
    moduleId: 'ieee-m3',
    shortLabel: 'Gaps & Tiny Step',
    headline: 'How Spacing Doubles as Numbers Grow',
    subtitle: 'Floating-point numbers are packed tightly near zero and spread wider apart at larger scales. Explore how each zoom jump doubles the gap.',
    stages: [
      {
        id: 'ieee-m3-ulp-doubling',
        shortLabel: '1. Doubling Gaps',
        headline: 'Every Exponent Step Doubles the Gap Between Neighbors',
        subtitle: 'The fraction chamber always has the same number of ticks inside each range, so jumping one exponent slot wider stretches the spacing by two.',
        visual: {
          kind: 'zone-number-line',
          defaultPresetId: 'f32',
          showBiasShift: true,
          presets: [
            { id: 'f32', label: '32-bit (8 boxes)', bitWidth: 8, maxCode: 255, bias: 127, defaultCode: 127, normalRangeLabel: '−126 to +127', formulaReveal: 'ulp = 2^(e − 23)' },
            { id: 'f16', label: '16-bit (5 boxes)', bitWidth: 5, maxCode: 31, bias: 15, defaultCode: 15, normalRangeLabel: '−14 to +15', formulaReveal: 'ulp = 2^(e − 10)' },
          ],
        },
        prompt: 'Slide right from Middle toward Highest Normal to watch the shifted exponent climb and widen every gap.',
        ahaText: 'The relative accuracy stays constant across normal numbers, while the physical gap between consecutive values doubles every power of two.',
      },
      {
        id: 'ieee-m3-machine-epsilon',
        shortLabel: '2. Step Above 1',
        headline: 'The Smallest Visible Step Right Above One',
        subtitle: 'With the hidden leading 1 anchored, flipping only the tiniest fraction switch reveals the smallest step that still changes 1.0.',
        visual: {
          kind: 'switch-bar',
          leadingBase: 1,
          targetCeiling: 2,
          exponentPower: 0,
          finalProductLabel: '1.999023',
          formulaReveal: '16-bit machine epsilon ε = smallest switch = 1/1024 = 2⁻¹⁰',
          switches: [
            { id: 'e1', label: '½', denominator: 2 },
            { id: 'e2', label: '¼', denominator: 4 },
            { id: 'e3', label: '⅛', denominator: 8 },
            { id: 'e4', label: '¹⁄₁₆', denominator: 16 },
            { id: 'e5', label: '¹⁄₃₂', denominator: 32 },
            { id: 'e6', label: '¹⁄₆₄', denominator: 64 },
            { id: 'e7', label: '¹⁄₁₂₈', denominator: 128 },
            { id: 'e8', label: '¹⁄₂₅₆', denominator: 256 },
            { id: 'e9', label: '¹⁄₅₁₂', denominator: 512 },
            { id: 'e10', label: '¹⁄₁₀₂₄', denominator: 1024 },
          ],
        },
        prompt: 'Flip the last switch (1/1024) on and off to measure the smallest gap directly above 1.0.',
        ahaText: 'Machine epsilon is the gap from 1.0 to the very next representable float — far larger than the tiniest subnormal number near zero.',
      },
    ],
  },
  {
    moduleId: 'ieee-m4',
    shortLabel: 'Rounding & Ties',
    headline: 'How Rounding Chooses Between Two Neighbors',
    subtitle: 'Most real numbers land between two storable values. See how rounding directions pick a side and how halfway ties break fairly.',
    stages: [
      {
        id: 'ieee-m4-rounding-zones',
        shortLabel: '1. Landing Zones',
        headline: 'Seeing Where Unstorable Numbers Snap',
        subtitle: 'Between zero and the overflow ceiling, every exact value either lands in the normal track or gets nudged past the boundary into infinity.',
        visual: {
          kind: 'zone-number-line',
          defaultPresetId: 'f16',
          showBiasShift: false,
          presets: [
            { id: 'f16', label: '16-bit range', bitWidth: 5, maxCode: 31, bias: 15, defaultCode: 15, normalRangeLabel: '1 to 30' },
          ],
        },
        prompt: 'Jump to Highest Normal and then Max to see where finite rounding meets overflow.',
        ahaText: 'Directed rounding pushes strictly toward plus infinity, minus infinity, or zero; nearest rounding picks the closest neighbor instead.',
      },
      {
        id: 'ieee-m4-halfway-ties',
        shortLabel: '2. Halfway Ties',
        headline: 'Breaking Exact Midpoint Ties Fairly',
        subtitle: 'When a value sits squarely halfway between two whole numbers, pick a tie case below to watch the rule gate decide.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Pick a halfway tie and rounding rule',
          cases: [
            { id: 'even-25', inputLabel: '2.5 → Ties to Even', ruleHeadline: 'Compare neighbors 2 (even) vs 3 (odd)', outputValue: '2', tone: 'emerald', plainWhy: 'Exact midpoints round to the neighbor whose last stored digit is even, preventing upward drift over millions of additions.', formalRule: 'roundTiesToEven(2.5) = 2' },
            { id: 'even-35', inputLabel: '3.5 → Ties to Even', ruleHeadline: 'Compare neighbors 3 (odd) vs 4 (even)', outputValue: '4', tone: 'emerald', plainWhy: 'Here 4 is the even neighbor, so the tie nudges up. Half of all ties go down and half go up.', formalRule: 'roundTiesToEven(3.5) = 4' },
            { id: 'away-25', inputLabel: '2.5 → Ties to Away', ruleHeadline: 'Always push exact ties away from zero', outputValue: '3', tone: 'amber', plainWhy: 'Ties-to-away ignores parity and simply pushes the magnitude outward — so −2.5 becomes −3 and +2.5 becomes +3.', formalRule: 'roundTiesToAway(2.5) = 3' },
            { id: 'zero-neg', inputLabel: '−2.9 → Toward Zero', ruleHeadline: 'Drop the leftover fraction toward zero', outputValue: '−2', tone: 'sky', plainWhy: 'Chopping toward zero shrinks magnitude on both sides of zero — turning −2.9 into −2 and +2.9 into +2.', formalRule: 'roundTowardZero(−2.9) = −2' },
          ],
        },
        prompt: 'Compare 2.5 and 3.5 under Ties to Even, then check Ties to Away and Toward Zero.',
        ahaText: 'The default rule rounds exact halfway ties to the even neighbor so repeated rounding cancels out instead of drifting upward.',
      },
    ],
  },
  {
    moduleId: 'ieee-m5',
    shortLabel: 'Specials & Order',
    headline: 'How Special Values Compare and Sort',
    subtitle: 'Not-a-Number values and signed zeros obey surprising comparison rules. Test each edge case and inspect the strict sorting track.',
    stages: [
      {
        id: 'ieee-m5-special-compare',
        shortLabel: '1. Special Rules',
        headline: 'What Happens When Zeros and Errors Meet',
        subtitle: 'Tap each special input pair to watch the rule gate separate quiet comparisons, signaling traps, and opposite-signed zeros.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Select a special comparison or operation',
          cases: [
            { id: 'nan-eq', inputLabel: 'qNaN == qNaN', ruleHeadline: 'An unknown value never equals anything', outputValue: 'false (quiet)', tone: 'amber', plainWhy: 'Two missing or invalid results could come from completely different mistakes, so ordinary equality returns false without raising an alert.', formalRule: 'compareQuietEqual(qNaN, qNaN) = false' },
            { id: 'snan-op', inputLabel: 'sNaN + 1.0', ruleHeadline: 'Signaling marker alerts and quiets itself', outputValue: 'qNaN + Invalid', tone: 'rose', plainWhy: 'A signaling NaN is a tripwire for uninitialized data. Touching it in arithmetic raises the Invalid flag and converts it to a quiet NaN.', formalRule: 'sNaN → qNaN + invalid flag' },
            { id: 'zero-eq', inputLabel: '+0.0 == −0.0', ruleHeadline: 'Ordinary equality ignores the sign of zero', outputValue: 'true', tone: 'sky', plainWhy: 'Numerically both zeros sit at the exact same spot on the number line, so standard comparison reports them equal.', formalRule: '+0.0 == −0.0 → true' },
            { id: 'div-neg-zero', inputLabel: '1.0 ÷ (−0.0)', ruleHeadline: 'Dividing keeps the sign bit of zero', outputValue: '−∞ (DivByZero)', tone: 'rose', plainWhy: 'Even though −0 equals +0 in tests, its hidden sign bit remembers which side zero was approached from and flips infinity negative.', formalRule: '1.0 / (−0.0) = −∞' },
          ],
        },
        prompt: 'Click through all four edge cases to compare quiet NaN, signaling NaN, and signed zero.',
        ahaText: 'Signed zeros test equal but preserve their sign under division; quiet NaN fails equality silently, while signaling NaN trips Invalid.',
      },
      {
        id: 'ieee-m5-total-order',
        shortLabel: '2. Total Order',
        headline: 'Putting Every Bit Pattern Into One Straight Line',
        subtitle: 'Unlike ordinary equality, total ordering gives every single pattern — even negative NaN and negative zero — one fixed seat from left to right.',
        visual: {
          kind: 'zone-number-line',
          defaultPresetId: 'order',
          showBiasShift: false,
          presets: [
            { id: 'order', label: 'Ordered seats', bitWidth: 8, maxCode: 10, bias: 5, defaultCode: 5, normalRangeLabel: '−∞ < −finite < −0 < +0 < +finite < +∞' },
          ],
        },
        prompt: 'Slide from slot 0 (negative specials) across the middle (−0 before +0) to the top slot (positive specials).',
        ahaText: 'Total order treats every value strictly like signed integers: −qNaN < −sNaN < −∞ < negatives < −0 < +0 < positives < +∞ < +sNaN < +qNaN.',
      },
    ],
  },
];
