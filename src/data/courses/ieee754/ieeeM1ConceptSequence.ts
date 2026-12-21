import type { ConceptStageSpec } from '../../../components/math/conceptEngine/types';

export const IEEE_M1_NORMAL_BIAS_SEQUENCE: readonly ConceptStageSpec[] = [
  {
    id: 'bit-chambers',
    shortLabel: '1. Bit Boxes',
    headline: 'How a Float Splits Its Bits',
    subtitle:
      'A fixed row of bits cannot span tiny atoms and giant galaxies at flat spacing, so floats split memory into three colored chambers: sign, scale, and detail.',
    visual: {
      kind: 'bit-partition',
      defaultPresetId: 'f16',
      presets: [
        {
          id: 'f16',
          label: '16-bit',
          totalBits: 16,
          chambers: [
            { id: 'sign', label: 'Sign', bitCount: 1, tone: 'sky', plainRole: 'One single box decides whether the number is positive (+) or negative (−).', symbolReveal: 'The standard writes this single sign box as s.' },
            { id: 'exponent', label: 'Exponent', bitCount: 5, tone: 'amber', plainRole: 'These 5 boxes hold the zoom level — how big or small the jump in scale is.', symbolReveal: 'The standard calls this box count exponent width w = 5.' },
            { id: 'fraction', label: 'Fraction', bitCount: 10, tone: 'emerald', plainRole: 'These 10 boxes store the fine detail digits after the leading 1.', symbolReveal: 'The standard calls this box count trailing width t = 10.' },
          ],
        },
        {
          id: 'f32',
          label: '32-bit',
          totalBits: 32,
          chambers: [
            { id: 'sign', label: 'Sign', bitCount: 1, tone: 'sky', plainRole: 'Still just one box for positive (+) or negative (−).', symbolReveal: 'The standard writes this single sign box as s.' },
            { id: 'exponent', label: 'Exponent', bitCount: 8, tone: 'amber', plainRole: '8 boxes give 256 possible zoom codes — plenty for everyday science and graphics.', symbolReveal: 'The standard calls this box count exponent width w = 8.' },
            { id: 'fraction', label: 'Fraction', bitCount: 23, tone: 'emerald', plainRole: '23 boxes give about 7 reliable decimal digits of precision.', symbolReveal: 'The standard calls this box count trailing width t = 23.' },
          ],
        },
        {
          id: 'f64',
          label: '64-bit',
          totalBits: 64,
          chambers: [
            { id: 'sign', label: 'Sign', bitCount: 1, tone: 'sky', plainRole: 'Even in double precision, only one box is needed for the sign.', symbolReveal: 'The standard writes this single sign box as s.' },
            { id: 'exponent', label: 'Exponent', bitCount: 11, tone: 'amber', plainRole: '11 boxes create 2,048 zoom codes, stretching across astronomical scales.', symbolReveal: 'The standard calls this box count exponent width w = 11.' },
            { id: 'fraction', label: 'Fraction', bitCount: 52, tone: 'emerald', plainRole: '52 boxes give about 15 to 17 reliable decimal digits of precision.', symbolReveal: 'The standard calls this box count trailing width t = 52.' },
          ],
        },
      ],
    },
    prompt: 'Switch between 16-bit, 32-bit, and 64-bit or tap any colored chamber to see its job.',
    ahaText:
      'All three formats share the same three chambers — Sign, Exponent, and Fraction — only the box counts grow.',
  },
  {
    id: 'normal-vs-reserved',
    shortLabel: '2. Normal vs. Reserved',
    headline: 'Why Two Exponent Codes Are Set Aside',
    subtitle:
      'Every regular binary number starts with a hidden 1. (just like 1.5 × 10³ starts with 1–9). Because 1.0 × 2^e can never equal 0, engineers reserve all-zeros to turn the hidden 1. off, and all-ones as an infinity/error alarm.',
    visual: {
      kind: 'zone-number-line',
      defaultPresetId: 'f16',
      showBiasShift: false,
      presets: [
        { id: 'f16', label: '16-bit (5 boxes)', bitWidth: 5, maxCode: 31, bias: 15, defaultCode: 15, normalRangeLabel: '1 to 30' },
      ],
    },
    prompt: 'Slide to 0 (00000) and 31 (11111) to watch the hidden 1. switch off for zero and trigger the infinity alarm.',
    ahaText:
      'All-zeros turns off the hidden 1. so 0 can exist, all-ones flags infinity/errors, and every code in between (1–30) is a normal number with a hidden 1. in front.',
  },
  {
    id: 'centered-bias',
    shortLabel: '3. Centered Bias',
    headline: 'Why the Bias Is 15, 127, and 1023',
    subtitle:
      'Because unsigned exponent codes cannot hold a minus sign directly, we shift zero to the exact middle so plain integer comparison still orders positive floats cleanly.',
    visual: {
      kind: 'zone-number-line',
      defaultPresetId: 'f16',
      showBiasShift: true,
      presets: [
        { id: 'f16', label: '16-bit (5 boxes)', bitWidth: 5, maxCode: 31, bias: 15, defaultCode: 15, normalRangeLabel: '−14 to +15', formulaReveal: 'B = 2^(w−1) − 1 = 15' },
        { id: 'f32', label: '32-bit (8 boxes)', bitWidth: 8, maxCode: 255, bias: 127, defaultCode: 127, normalRangeLabel: '−126 to +127', formulaReveal: 'B = 2^(w−1) − 1 = 127' },
        { id: 'f64', label: '64-bit (11 boxes)', bitWidth: 11, maxCode: 2047, bias: 1023, defaultCode: 1023, normalRangeLabel: '−1022 to +1023', formulaReveal: 'B = 2^(w−1) − 1 = 1023' },
      ],
    },
    prompt: 'Switch between 16-bit, 32-bit, and 64-bit to watch zero slide to the middle.',
    ahaText:
      'Half of all unsigned codes minus 1 puts zero right in the center: 15 for 16-bit, 127 for 32-bit, and 1023 for 64-bit.',
  },
  {
    id: 'max-normal-value',
    shortLabel: '4. Biggest Normal',
    headline: 'How Big Can a Normal Number Get?',
    subtitle:
      'Each extra fraction switch adds only half of the gap left before 2.0 — turn them all ON to see why a finite row of switches can never quite reach 2 before scaling by the largest normal exponent.',
    visual: {
      kind: 'switch-bar',
      leadingBase: 1,
      targetCeiling: 2,
      exponentPower: 15,
      finalProductLabel: '65,504',
      formulaReveal: '(2 − 2⁻¹⁰) × 2¹⁵ = 2047/1024 × 32,768 = 65,504',
      switches: [
        { id: 's1', label: '½', denominator: 2 },
        { id: 's2', label: '¼', denominator: 4 },
        { id: 's3', label: '⅛', denominator: 8 },
        { id: 's4', label: '¹⁄₁₆', denominator: 16 },
        { id: 's5', label: '¹⁄₃₂', denominator: 32 },
        { id: 's6', label: '¹⁄₆₄', denominator: 64 },
        { id: 's7', label: '¹⁄₁₂₈', denominator: 128 },
        { id: 's8', label: '¹⁄₂₅₆', denominator: 256 },
        { id: 's9', label: '¹⁄₅₁₂', denominator: 512 },
        { id: 's10', label: '¹⁄₁₀₂₄', denominator: 1024 },
      ],
    },
    prompt: 'Click a fraction switch or "Turn All ON" to see how close the bar gets to 2.0.',
    ahaText:
      'With all 10 switches ON, the bar stops 1/1024 shy of 2 — multiplying by 2¹⁵ lands on 65,504.',
  },
];
