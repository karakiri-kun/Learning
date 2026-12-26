import type { MathModuleSpec } from '../../../types/course.ts';
import { IEEE_M2_CUSTOM_FP8_DESIGN } from '../flagshipDesignProblems.ts';
import { IEEE_M4_DECODER_FLOWCHART } from '../flagshipFlowchartProblems.ts';

export const IEEE_MODULES_1_TO_4: readonly MathModuleSpec[] = [
  {
    id: 'ieee-m1',
    number: 1,
    weekLabel: 'Clause 3.2–3.4',
    title: 'Floating-Point Representation, Sign, Bias & Normalization',
    shortTitle: 'Representation & Bias',
    summary:
      'See how floating-point numbers split into sign, exponent, and fraction parts, and how an exponent offset lets computers store both huge and tiny values.',
    textbookRef: 'IEEE Std 754-2019 §3.2–§3.4 (Levels of Specification & Formats)',
    bilingualTerms: [
      { en: 'Significand / Mantissa', id: 'Signifikan / Mantisa' },
      { en: 'Biased Exponent', id: 'Eksponen Berbias' },
      { en: 'Hidden Leading Bit', id: 'Bit Awal Tersembunyi' },
      { en: 'Precision (p)', id: 'Presisi (p)' },
    ],
    visualizerKind: 'ieee754-bits',
    formulas: [
      {
        id: 'ieee-m1-f1',
        label: 'Normal Floating-Point Value',
        expression: 'x = (−1)^s · (1 + f) · 2^(E − B)',
        condition: '1 ≤ E ≤ 2^w − 2 (normal numbers)',
        note: 'Hidden leading 1 gives p = t + 1 bits of significand precision.',
      },
      {
        id: 'ieee-m1-f2',
        label: 'Exponent Bias Formula',
        expression: 'B = 2^(w−1) − 1',
        condition: 'w = exponent field width in bits',
        note: 'binary16: 15, binary32: 127, binary64: 1023, binary128: 16383.',
      },
      {
        id: 'ieee-m1-f3',
        label: 'Unbiased Exponent Range',
        expression: 'e_max = B,   e_min = 1 − e_max',
        condition: 'E = 0 and E = 2^w − 1 are reserved',
        note: 'binary32: e ∈ [−126, +127]; binary64: e ∈ [−1022, +1023].',
      },
      {
        id: 'ieee-m1-f4',
        label: 'Stored Biased Exponent',
        expression: 'E = e + B',
        condition: 'Unsigned integer stored in w-bit field',
        note: 'Makes positive floats lexicographically ordered as unsigned integers.',
      },
      {
        id: 'ieee-m1-f5',
        label: 'Exact Trailing Fraction Sum',
        expression: 'f = Σ_{k=1}^{t} b_k · 2^(−k)',
        condition: 't = p − 1 stored trailing significand bits',
        note: '0 ≤ f ≤ 1 − 2^(−t), so normal significand 1 + f ∈ [1, 2).',
      },
    ],
    problems: [
      {
        id: 'ieee-m1-p1',
        moduleId: 'ieee-m1',
        stepNumber: 1,
        title: 'Biased Exponent Encoding for a Negative Power',
        category: 'guided',
        prompt:
          'In IEEE 754 binary32 (w = 8 exponent bits, bias B = 127), what unsigned stored exponent integer E encodes the number x = 0.375 = 1.5 × 2^(−2)?',
        givenBullets: [
          'Radix β = 2, exponent field width w = 8',
          'Bias B = 2^(8−1) − 1 = 127',
          'Normalized form: 0.375 = 3/8 = 1.5 × 2^(−2), so true exponent e = −2',
        ],
        formulaHint: 'E = e + B',
        inputLabel: 'Stored unsigned exponent E',
        inputPlaceholder: 'e.g. 129',
        answerSpec: {
          kind: 'numeric',
          expected: 125,
          tolerance: 0.01,
          canonicalDisplay: '125 (0b01111101)',
          commonMistakes: [
            {
              value: 129,
              diagnosis: 'You added +2 instead of −2. Since 0.375 < 1, the true exponent e is negative (−2), so E = 127 + (−2) = 125.',
            },
            {
              value: 126,
              diagnosis: 'Check the normalization: 0.375 = 1.5 × 2^(−2), not 0.75 × 2^(−1). Normal binary significands always lie in [1, 2).',
            },
          ],
        },
        derivationSteps: [
          'Normalize 0.375 = 3/8 into [1, 2) × 2^e: 0.375 = 1.5 × 2^(−2), giving true exponent e = −2.',
          'Compute the binary32 bias: B = 2^(8−1) − 1 = 127.',
          'Add bias: E = e + B = −2 + 127 = 125.',
        ],
        checkpoints: [
          {
            id: 'ieee-m1-p1-s1',
            label: 'True unbiased exponent e in 0.375 = 1.5 × 2^e',
            placeholder: 'e.g. -2',
            expected: -2,
            tolerance: 0.01,
            hint: '0.375 = 3/8 = 1.5 / 4 = 1.5 × 2^(−2), so e = −2.',
          },
          {
            id: 'ieee-m1-p1-s2',
            label: 'binary32 exponent bias B = 2^(w−1) − 1',
            placeholder: 'e.g. 2^7 - 1',
            expected: 127,
            tolerance: 0.01,
            hint: 'For w = 8 exponent bits, B = 2^(8−1) − 1 = 128 − 1 = 127.',
          },
          {
            id: 'ieee-m1-p1-s3',
            label: 'Stored unsigned exponent E = e + B',
            placeholder: 'e.g. -2 + 127',
            expected: 125,
            tolerance: 0.01,
            hint: 'Add the true exponent and bias: E = −2 + 127 = 125.',
          },
        ],
        takeaway: 'Every normal floating-point number has significand in [1, 2) and stores E = e + B as an unsigned integer.',
      },
      {
        id: 'ieee-m1-p2',
        moduleId: 'ieee-m1',
        stepNumber: 2,
        title: 'Decoding a Normalized Binary Representation',
        category: 'guided',
        prompt:
          'A binary32 floating-point number has sign bit s = 1, stored exponent E = 130, and trailing fraction bits beginning with 101000... (all remaining fraction bits 0). Compute its exact decimal value x.',
        givenBullets: [
          'Sign bit s = 1 ⇒ negative',
          'Stored exponent E = 130 with bias B = 127 ⇒ e = 130 − 127 = 3',
          'Trailing bits 101₂ ⇒ f = 2^(−1) + 2^(−3) = 0.5 + 0.125 = 0.625',
        ],
        formulaHint: 'x = (−1)^s · (1 + f) · 2^(E − B)',
        inputLabel: 'Exact decimal value x',
        inputPlaceholder: 'e.g. -6.5',
        answerSpec: {
          kind: 'numeric',
          expected: -13,
          tolerance: 0.01,
          canonicalDisplay: '−13',
          commonMistakes: [
            {
              value: 13,
              diagnosis: 'Sign bit s = 1 means negative ((−1)^1 = −1).',
            },
            {
              value: -5,
              diagnosis: 'You forgot the implicit hidden leading 1! Normal numbers use (1 + f) = 1.625, not just f = 0.625.',
            },
          ],
        },
        derivationSteps: [
          'Sign factor: (−1)^1 = −1.',
          'Unbiased exponent: e = E − B = 130 − 127 = 3, so 2^e = 8.',
          'Significand with hidden bit: 1 + f = 1 + 1/2 + 1/8 = 1.625.',
          'Multiply: x = −1 × 1.625 × 8 = −13.',
        ],
        checkpoints: [
          {
            id: 'ieee-m1-p2-s1',
            label: 'Unbiased exponent e = E − B',
            placeholder: 'e.g. 130 - 127',
            expected: 3,
            tolerance: 0.01,
            hint: 'Subtract the binary32 bias B = 127 from E = 130.',
          },
          {
            id: 'ieee-m1-p2-s2',
            label: 'Normal significand with hidden bit: 1 + f',
            placeholder: 'e.g. 1 + 1/2 + 1/8',
            expected: 1.625,
            tolerance: 0.001,
            hint: 'Include the implicit leading 1: 1 + 2^(−1) + 2^(−3) = 1 + 0.5 + 0.125 = 1.625.',
          },
          {
            id: 'ieee-m1-p2-s3',
            label: 'Signed value x = (−1)^s · (1 + f) · 2^e',
            placeholder: 'e.g. -1.625 * 8',
            expected: -13,
            tolerance: 0.01,
            hint: 'With s = 1, multiply −1 × 1.625 × 2^3 = −13.',
          },
        ],
        takeaway: 'Never omit the hidden leading 1 when E is neither 0 nor all-ones.',
      },
      {
        id: 'ieee-m1-p3',
        moduleId: 'ieee-m1',
        stepNumber: 3,
        title: 'Custom Interchange Format Bias & Precision',
        category: 'case-study',
        caseStudyTitle: 'IEEE 754 binary16 (Half Precision) Specification',
        prompt:
          'IEEE 754 binary16 uses 1 sign bit, w = 5 exponent bits, and t = 10 trailing fraction bits. What is the maximum normal finite value (2 − 2^(−t)) × 2^(e_max) in binary16?',
        givenBullets: [
          'w = 5 ⇒ B = e_max = 2^4 − 1 = 15',
          't = 10 ⇒ max significand is 2 − 2^(−10) = 2047 / 1024',
          'Multiply (2047 / 1024) × 2^15 = 2047 × 2^5',
        ],
        formulaHint: 'x_max = (2 − 2^(−t)) · 2^(2^(w−1) − 1)',
        inputLabel: 'Maximum finite binary16 value',
        inputPlaceholder: 'e.g. 32768',
        answerSpec: {
          kind: 'numeric',
          expected: 65504,
          tolerance: 0.5,
          canonicalDisplay: '65504',
          commonMistakes: [
            {
              value: 65536,
              diagnosis: '65536 = 2^16 overflows binary16! The largest significand is 2 − 2^(−10), not 2, giving 65536 − 32 = 65504.',
            },
          ],
        },
        derivationSteps: [
          'Bias and maximum exponent: B = e_max = 2^(5−1) − 1 = 15.',
          'Largest normal significand: 1 + (1 − 2^(−10)) = 2 − 2^(−10).',
          'x_max = (2 − 2^(−10)) × 2^15 = 2^16 − 2^5 = 65536 − 32 = 65504.',
        ],
        checkpoints: [
          {
            id: 'ieee-m1-p3-s1',
            label: 'Maximum normal exponent e_max = B = 2^(w−1) − 1',
            placeholder: 'e.g. 2^4 - 1',
            expected: 15,
            tolerance: 0.01,
            hint: 'With w = 5 exponent bits, B = e_max = 2^4 − 1 = 15.',
          },
          {
            id: 'ieee-m1-p3-s2',
            label: 'Largest normal significand: 2 − 2^(−10)',
            placeholder: 'e.g. 2047/1024',
            expected: 1.9990234375,
            tolerance: 0.0005,
            hint: 'With t = 10 trailing bits all set to 1, significand = 2 − 2^(−10) = 2047/1024 ≈ 1.99902.',
          },
          {
            id: 'ieee-m1-p3-s3',
            label: 'Maximum finite value x_max = (2 − 2^(−10)) × 2^15',
            placeholder: 'e.g. 65536 - 32',
            expected: 65504,
            tolerance: 0.5,
            hint: 'Compute 2^16 − 2^5 = 65536 − 32 = 65504.',
          },
        ],
        takeaway: 'Every IEEE 754 binary format has exact maximum finite value (2 − 2^(1−p)) · 2^(e_max).',
      },
    ],
    traps: [
      {
        id: 'ieee-m1-t1',
        moduleId: 'ieee-m1',
        title: 'Bias Formula Off-By-One Trap',
        statement:
          'Why is the binary32 exponent bias B = 127 instead of 128, even though an 8-bit field spans 0..255?',
        choices: [
          { id: 'a', label: 'So E = 0 and E = 255 can be reserved, yielding a nearly symmetric range e ∈ [−126, +127]' },
          { id: 'b', label: 'Because 128 cannot be represented in an 8-bit unsigned integer' },
          { id: 'c', label: 'Because negative exponents use two’s complement rather than bias' },
        ],
        correctChoiceId: 'a',
        explanation:
          'With B = 2^(w−1) − 1 = 127, reserving E = 0 (zero/subnormals) and E = 255 (±∞/NaN) leaves E ∈ [1, 254], mapping to e ∈ [−126, +127] so reciprocals of most normal numbers do not overflow.',
        examRule: 'Always compute B = 2^(w−1) − 1, e_max = B, and e_min = 1 − B.',
      },
      {
        id: 'ieee-m1-t2',
        moduleId: 'ieee-m1',
        title: 'Stored Bits vs. Total Precision (p vs. t)',
        statement:
          'How many total bits of significand precision p does binary64 provide, given its 1 + 11 + 52 bit layout?',
        choices: [
          { id: 'a', label: 'p = 52 bits, equal to the stored trailing field' },
          { id: 'b', label: 'p = 53 bits, because normal numbers include 1 implicit leading bit plus 52 stored fraction bits' },
          { id: 'c', label: 'p = 63 bits, because the exponent bits also extend precision' },
        ],
        correctChoiceId: 'b',
        explanation:
          'IEEE 754 defines precision p as total significand digits: p = t + 1 = 52 + 1 = 53 bits for binary64 (and p = 24 bits for binary32).',
        examRule: 'Distinguish stored fraction width t from full significand precision p = t + 1.',
      },
    ],
  },
  {
    id: 'ieee-m2',
    number: 2,
    weekLabel: 'Clause 3.4–3.6',
    title: 'binary32 & binary64 Encoding, Precision & Hex Decoding',
    shortTitle: 'binary32 & binary64',
    summary:
      'Decode real 32-bit and 64-bit computer numbers from hex, see when integers lose exact precision, and learn why 0.1 cannot be written finitely in base 2.',
    textbookRef: 'IEEE Std 754-2019 §3.4 & §3.6 (Interchange Format Parameters)',
    bilingualTerms: [
      { en: 'Exact Integer Limit', id: 'Batas Bilangan Bulat Eksak' },
      { en: 'Repeating Binary Fraction', id: 'Pecahan Biner Berulang' },
      { en: 'Hexadecimal Encoding', id: 'Pengkodean Heksadesimal' },
      { en: 'Dynamic Range', id: 'Rentang Dinamis' },
    ],
    visualizerKind: 'ieee754-bits',
    formulas: [
      {
        id: 'ieee-m2-f1',
        label: 'binary32 Format Parameters',
        expression: 'k = 32,  w = 8,  t = 23,  p = 24,  B = 127',
        condition: '≈ 7.22 significant decimal digits',
        note: 'e ∈ [−126, +127], exact consecutive integers up to 2^24 = 16,777,216.',
      },
      {
        id: 'ieee-m2-f2',
        label: 'binary64 Format Parameters',
        expression: 'k = 64,  w = 11,  t = 52,  p = 53,  B = 1023',
        condition: '≈ 15.95 significant decimal digits',
        note: 'e ∈ [−1022, +1023], exact consecutive integers up to 2^53 = 9,007,199,254,740,992.',
      },
      {
        id: 'ieee-m2-f3',
        label: 'Consecutive Exact Integer Ceiling',
        expression: 'N_exact = 2^p',
        condition: 'Smallest positive integer whose successor N_exact + 1 cannot be represented',
        note: 'Beyond 2^p, ULP spacing becomes ≥ 2 so odd integers are skipped.',
      },
      {
        id: 'ieee-m2-f4',
        label: 'Decimal-to-Binary Exactness Criterion',
        expression: 'm / 10^d is exact in base 2  ⟺  reduced denominator is 2^a',
        condition: 'Any prime factor 5 remaining in the denominator causes an infinite repeating binary expansion',
        note: '0.1₁₀ = 1/10 = 0.0001100110011...₂ repeats with period 4.',
      },
      {
        id: 'ieee-m2-f5',
        label: 'Decimal Precision Equivalent',
        expression: 'd_dec ≈ p · log₁₀(2) ≈ 0.30103 · p',
        condition: 'Approximate significant decimal digits carried by p binary bits',
        note: 'p = 24 → 7.22 digits; p = 53 → 15.95 digits.',
      },
    ],
    problems: [
      {
        id: 'ieee-m2-p1',
        moduleId: 'ieee-m2',
        stepNumber: 1,
        title: 'Decoding a binary32 Hex Pattern to Decimal',
        category: 'guided',
        prompt:
          'Decode the IEEE 754 binary32 hexadecimal pattern 0xC1280000 into its exact decimal value.',
        givenBullets: [
          '0xC1280000 in binary: 1 | 10000010 | 0101000 00000000 00000000',
          'Sign s = 1, stored exponent E = 10000010₂ = 130',
          'Fraction bits: 0101₂ → f = 2^(−2) + 2^(−4) = 0.25 + 0.0625 = 0.3125',
        ],
        formulaHint: 'x = (−1)^s · (1 + f) · 2^(E − 127)',
        inputLabel: 'Exact decimal value',
        inputPlaceholder: 'e.g. -6.25',
        answerSpec: {
          kind: 'numeric',
          expected: -10.5,
          tolerance: 0.001,
          canonicalDisplay: '−10.5',
          commonMistakes: [
            {
              value: 10.5,
              diagnosis: 'Leading hex nibble C = 1100₂ has MSB s = 1, so the value is negative (−10.5).',
            },
            {
              value: -2.5,
              diagnosis: 'Remember the implicit hidden 1! (1 + 0.3125) × 8 = 10.5, whereas 0.3125 × 8 = 2.5.',
            },
          ],
        },
        derivationSteps: [
          'Expand top 16 bits 0xC128 = 1100 0001 0010 1000₂.',
          'Split 1 | 8 | 23: s = 1, E = 10000010₂ = 130 (e = 130 − 127 = 3), f = 0.0101₂ = 5/16.',
          'Value = −(1 + 5/16) × 2^3 = −(21/16) × 8 = −10.5.',
        ],
        checkpoints: [
          {
            id: 'ieee-m2-p1-s1',
            label: 'Unbiased exponent e = E − 127 (from E = 130)',
            placeholder: 'e.g. 130 - 127',
            expected: 3,
            tolerance: 0.01,
            hint: 'Exponent field 10000010₂ = 128 + 2 = 130, so e = 130 − 127 = 3.',
          },
          {
            id: 'ieee-m2-p1-s2',
            label: 'Trailing fraction f from bits 0101₂',
            placeholder: 'e.g. 5/16',
            expected: 0.3125,
            tolerance: 0.001,
            hint: 'Evaluate 2^(−2) + 2^(−4) = 1/4 + 1/16 = 5/16 = 0.3125.',
          },
          {
            id: 'ieee-m2-p1-s3',
            label: 'Final decoded value −(1 + f) × 2^e',
            placeholder: 'e.g. -1.3125 * 8',
            expected: -10.5,
            tolerance: 0.001,
            hint: 'Sign bit s = 1 gives −(1 + 0.3125) × 8 = −10.5.',
          },
        ],
        takeaway: 'Group hex nibbles into 4 bits, peel off 1 sign bit and 8 exponent bits, and evaluate (−1)^s (1 + f) 2^(E−127).',
      },
      {
        id: 'ieee-m2-p2',
        moduleId: 'ieee-m2',
        stepNumber: 2,
        title: 'First Unrepresentable Positive Integer in binary32',
        category: 'guided',
        prompt:
          'What is the smallest positive integer that CANNOT be represented exactly in IEEE 754 binary32 (p = 24)?',
        givenBullets: [
          'Between 2^23 and 2^24, ULP spacing is 2^(23−23) = 1 (every integer is exact)',
          'At 2^24 = 16,777,216, the exponent steps up to e = 24',
          'For [2^24, 2^25), ULP spacing doubles to 2^(24−23) = 2',
        ],
        formulaHint: 'First missing integer = 2^p + 1',
        inputLabel: 'Smallest unrepresentable integer',
        inputPlaceholder: 'e.g. 8388608',
        answerSpec: {
          kind: 'numeric',
          expected: 16777217,
          tolerance: 0.5,
          canonicalDisplay: '2²⁴ + 1 = 16,777,217',
          commonMistakes: [
            {
              value: 16777216,
              diagnosis: '2^24 = 16,777,216 IS exact (1.0 × 2^24)! The first integer that cannot be represented is 2^24 + 1 = 16,777,217.',
            },
            {
              value: 8388609,
              diagnosis: '8,388,609 = 2^23 + 1 IS exact because binary32 has p = 24 total bits (including the hidden bit), not 23.',
            },
          ],
        },
        derivationSteps: [
          'binary32 has p = 24 bits of significand precision (1 hidden + 23 stored).',
          'All integers up to 2^24 = 16,777,216 are exact.',
          'At e = 24, spacing between consecutive floats is 2^(24−23) = 2, so 16,777,217 is skipped.',
        ],
        takeaway: 'Every integer in [−2^p, +2^p] is exact; 2^p + 1 is the first positive integer lost to spacing = 2.',
      },
      {
        id: 'ieee-m2-p3',
        moduleId: 'ieee-m2',
        stepNumber: 3,
        title: 'Why 0.1 + 0.2 ≠ 0.3 in Binary Floating-Point',
        category: 'case-study',
        caseStudyTitle: 'Base-10 Fractions vs. Dyadic Rationals',
        prompt:
          'Which of the following decimal fractions has an EXACT finite representation in IEEE 754 binary32 and binary64?',
        givenBullets: [
          'A fraction is exact in radix 2 iff its reduced denominator is a pure power of 2',
          'Reduce each decimal fraction to lowest terms and factor its denominator',
        ],
        formulaHint: 'Exact in base 2 ⟺ reduced denominator = 2^a',
        inputLabel: 'Choose the exact binary fraction',
        inputPlaceholder: 'Select choice',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: '0.1 = 1/10 (denominator 2 × 5)' },
            { id: 'b', label: '0.3 = 3/10 (denominator 2 × 5)' },
            { id: 'c', label: '0.6875 = 11/16 (denominator 2⁴)' },
            { id: 'd', label: '0.2 = 1/5 (denominator 5)' },
          ],
          correctChoiceId: 'c',
          canonicalDisplay: '0.6875 = 11/16 = 0.1011₂',
        },
        derivationSteps: [
          'Check reduced denominators: 1/10, 3/10, and 1/5 all contain prime factor 5, so they repeat infinitely in base 2.',
          '0.6875 = 11/16 = 1/2 + 1/8 + 1/16 = 0.1011₂ has denominator 2^4, so it terminates cleanly.',
        ],
        takeaway: 'Only dyadic rationals m / 2^a are exact in binary IEEE 754; decimal tenths always incur rounding error.',
      },
      IEEE_M2_CUSTOM_FP8_DESIGN,
    ],
    traps: [
      {
        id: 'ieee-m2-t1',
        moduleId: 'ieee-m2',
        title: '0x3F800000 Landmark Identification',
        statement:
          'Which exact floating-point value is encoded by binary32 hex 0x3F800000?',
        choices: [
          { id: 'a', label: '+0.5 (E = 126, f = 0)' },
          { id: 'b', label: '+1.0 (s = 0, E = 127, f = 0)' },
          { id: 'c', label: '+2.0 (E = 128, f = 0)' },
        ],
        correctChoiceId: 'b',
        explanation:
          '0x3F800000 = 0 | 01111111 | 0...0 has s = 0, E = 127 (e = 0), f = 0, giving +1.0 × 2^0 = +1.0.',
        examRule: 'Memorize landmark hex encodings: +1.0 is 0x3F800000 (binary32) and 0x3FF0000000000000 (binary64).',
      },
      {
        id: 'ieee-m2-t2',
        moduleId: 'ieee-m2',
        title: 'Doubling Precision Does Not Double Exponent Range Equally',
        statement:
          'How do binary64 exponent bits (w = 11) compare to binary32 (w = 8) in maximum normal scale?',
        choices: [
          { id: 'a', label: 'binary64 adds 3 exponent bits, expanding e_max from 127 (~10^38) to 1023 (~10^308)' },
          { id: 'b', label: 'binary64 doubles e_max from 127 to 254' },
          { id: 'c', label: 'binary64 keeps the same exponent range and uses all 32 extra bits for the fraction' },
        ],
        correctChoiceId: 'a',
        explanation:
          'Each extra exponent bit roughly doubles e_max: going from w = 8 to w = 11 multiplies e_max by ~8 (127 → 1023), extending decimal range from ~3.4×10^38 to ~1.8×10^308.',
        examRule: 'binary32 is (1, 8, 23); binary64 is (1, 11, 52).',
      },
    ],
  },
  {
    id: 'ieee-m3',
    number: 3,
    weekLabel: 'Clause 3.3–3.4',
    title: 'Subnormals, Gradual Underflow, ULP & Machine Epsilon',
    shortTitle: 'Subnormals & ULP',
    summary:
      'Explore the spacing between neighboring floats, how tiny subnormal numbers fill the gap near zero, and why precision shrinks as numbers grow.',
    textbookRef: 'IEEE Std 754-2019 §3.3 & §3.4 (Subnormal Numbers & Spacing)',
    bilingualTerms: [
      { en: 'Subnormal / Denormal', id: 'Bilangan Subnormal' },
      { en: 'Gradual Underflow', id: 'Underflow Bertahap' },
      { en: 'Unit in the Last Place (ULP)', id: 'Satuan di Posisi Terakhir (ULP)' },
      { en: 'Machine Epsilon (ε)', id: 'Epsilon Mesin (ε)' },
    ],
    visualizerKind: 'ieee754-subnormal',
    formulas: [
      {
        id: 'ieee-m3-f1',
        label: 'Subnormal Value Formula',
        expression: 'x = (−1)^s · (0 + f) · 2^(e_min)',
        condition: 'E = 0 and f ≠ 0 (NO hidden leading 1; fixed exponent e_min = 1 − B)',
        note: 'For binary32, e_min = −126 (NOT −127!), guaranteeing seamless spacing across 2^(−126).',
      },
      {
        id: 'ieee-m3-f2',
        label: 'Smallest Positive Subnormal',
        expression: 'x_min,sub = 2^(e_min − (p − 1)) = 2^(1 − B − t)',
        condition: 'E = 0, LSB of fraction = 1',
        note: 'binary32: 2^(−126 − 23) = 2^(−149); binary64: 2^(−1022 − 52) = 2^(−1074).',
      },
      {
        id: 'ieee-m3-f3',
        label: 'Unit in the Last Place (ULP)',
        expression: 'ulp(x) = 2^(e − (p − 1)) = 2^(e − t)',
        condition: 'For normal x with unbiased exponent e = ⌊log₂|x|⌋',
        note: 'Spacing is uniform within each binade [2^e, 2^(e+1)) and doubles every power of 2.',
      },
      {
        id: 'ieee-m3-f4',
        label: 'Machine Epsilon & Unit Roundoff',
        expression: 'ε_mach = ulp(1) = 2^(1 − p),   u = (1/2) ε_mach = 2^(−p)',
        condition: 'Maximum relative rounding error in round-to-nearest is u = 2^(−p)',
        note: 'binary32: ε = 2^(−23) ≈ 1.19×10^(−7); binary64: ε = 2^(−52) ≈ 2.22×10^(−16).',
      },
      {
        id: 'ieee-m3-f5',
        label: 'Gradual Underflow Guarantee',
        expression: 'x ≠ y  ⟹  fl(x − y) ≠ 0',
        condition: 'Holds for ALL finite floats when subnormals are supported',
        note: 'Prevents surprise division-by-zero in guards like `if x != y { 1 / (x - y) }`.',
      },
    ],
    problems: [
      {
        id: 'ieee-m3-p1',
        moduleId: 'ieee-m3',
        stepNumber: 1,
        title: 'ULP Spacing Across Binades',
        category: 'guided',
        prompt:
          'In binary32 (t = 23), what is the exact gap ulp(x) between x = 2^25 and the next larger representable binary32 number?',
        givenBullets: [
          'x = 2^25 has unbiased exponent e = 25',
          'binary32 trailing fraction width is t = p − 1 = 23',
          'ulp(x) = 2^(e − t)',
        ],
        formulaHint: 'ulp(x) = 2^(e − t)',
        inputLabel: 'Exact ULP spacing ulp(2^25)',
        inputPlaceholder: 'e.g. 2 or 8',
        answerSpec: {
          kind: 'numeric',
          expected: 4,
          tolerance: 0.001,
          canonicalDisplay: '2^(25 − 23) = 4',
          commonMistakes: [
            {
              value: 2,
              diagnosis: 'Check the exponent: 25 − 23 = 2, and 2^2 = 4 (not 2!).',
            },
            {
              value: 8,
              diagnosis: 'binary32 has t = 23 trailing fraction bits, so ulp(2^25) = 2^(25−23) = 4.',
            },
          ],
        },
        derivationSteps: [
          'Identify the binade exponent of x = 2^25: e = 25.',
          'Apply ulp(x) = 2^(e − t) = 2^(25 − 23) = 2^2 = 4.',
        ],
        checkpoints: [
          {
            id: 'ieee-m3-p1-s1',
            label: 'ULP exponent difference e − t',
            placeholder: 'e.g. 25 - 23',
            expected: 2,
            tolerance: 0.01,
            hint: 'Subtract t = 23 trailing bits from binade exponent e = 25.',
          },
          {
            id: 'ieee-m3-p1-s2',
            label: 'ULP spacing 2^(e − t)',
            placeholder: 'e.g. 2^2',
            expected: 4,
            tolerance: 0.001,
            hint: 'Evaluate 2^2 = 4.',
          },
        ],
        takeaway: 'Floating-point numbers are NOT uniformly spaced: ULP doubles every time |x| crosses a power of 2.',
      },
      {
        id: 'ieee-m3-p2',
        moduleId: 'ieee-m3',
        stepNumber: 2,
        title: 'Subnormal Exponent Trap (e_min = −126, NOT −127)',
        category: 'guided',
        prompt:
          'A binary32 bit pattern has s = 0, E = 0, and trailing fraction MSB = 1 with all other 22 fraction bits 0 (i.e., f = 2^(−1)). Express its exact value as 2^k — what is the integer exponent k?',
        givenBullets: [
          'E = 0 and f ≠ 0 ⇒ subnormal number (NO hidden leading 1)',
          'Subnormal fixed exponent in binary32 is e_min = 1 − B = −126',
          'Value = f × 2^(−126) = 2^(−1) × 2^(−126)',
        ],
        formulaHint: 'x = (0 + f) · 2^(1 − B)',
        inputLabel: 'Exponent k in 2^k',
        inputPlaceholder: 'e.g. -130',
        answerSpec: {
          kind: 'numeric',
          expected: -127,
          tolerance: 0.01,
          canonicalDisplay: 'k = −127 (value = 2^(−127))',
          commonMistakes: [
            {
              value: -128,
              diagnosis: 'Classic IEEE 754 trap! Subnormals use e_min = 1 − B = −126 (NOT 0 − 127 = −127). So 2^(−1) × 2^(−126) = 2^(−127).',
            },
            {
              value: -126,
              diagnosis: 'Since E = 0, there is NO hidden leading 1; the significand is 0.5 = 2^(−1), giving 2^(−1) × 2^(−126) = 2^(−127).',
            },
          ],
        },
        derivationSteps: [
          'Since E = 0 and f ≠ 0, use the subnormal rule: leading bit is 0 and exponent is fixed at e_min = −126.',
          'f = 2^(−1), so x = 2^(−1) × 2^(−126) = 2^(−127).',
          'Hence k = −127.',
        ],
        checkpoints: [
          {
            id: 'ieee-m3-p2-s1',
            label: 'Fixed subnormal exponent e_min = 1 − B in binary32',
            placeholder: 'e.g. 1 - 127',
            expected: -126,
            tolerance: 0.01,
            hint: 'Subnormals use e_min = 1 − B = 1 − 127 = −126 (NOT −127!).',
          },
          {
            id: 'ieee-m3-p2-s2',
            label: 'Combined exponent k in 2^(−1) × 2^(e_min) = 2^k',
            placeholder: 'e.g. -1 + (-126)',
            expected: -127,
            tolerance: 0.01,
            hint: 'Add exponents: −1 + (−126) = −127.',
          },
        ],
        takeaway: 'Using e_min = 1 − B instead of −B ensures the largest subnormal sits exactly 1 ULP below the smallest normal 2^(e_min).',
      },
      {
        id: 'ieee-m3-p3',
        moduleId: 'ieee-m3',
        stepNumber: 3,
        title: 'Smallest Positive Subnormal Exponent in binary64',
        category: 'case-study',
        caseStudyTitle: 'Gradual Underflow Floor',
        prompt:
          'In IEEE 754 binary64 (B = 1023, t = 52), the smallest positive subnormal has bit pattern 0x0000000000000001 and equals 2^k. What is the integer exponent k?',
        givenBullets: [
          'Minimum normal exponent e_min = 1 − 1023 = −1022',
          'Only the least-significant fraction bit is 1: f = 2^(−52)',
          'Multiply 2^(−52) × 2^(−1022)',
        ],
        formulaHint: 'x_min,sub = 2^(e_min − t)',
        inputLabel: 'Exponent k in 2^k',
        inputPlaceholder: 'e.g. -1024',
        answerSpec: {
          kind: 'numeric',
          expected: -1074,
          tolerance: 0.01,
          canonicalDisplay: 'k = −1074 (2^(−1074) ≈ 4.94×10^(−324))',
          commonMistakes: [
            {
              value: -1075,
              diagnosis: 'Subnormals use e_min = −1022 (not −1023), so −1022 − 52 = −1074.',
            },
          ],
        },
        derivationSteps: [
          'binary64 minimum normal exponent is e_min = 1 − 1023 = −1022.',
          'Smallest non-zero fraction is 2^(−52).',
          'Product: 2^(−1022) × 2^(−52) = 2^(−1074), so k = −1074.',
        ],
        takeaway: 'Smallest positive subnormal is 2^(−149) in binary32 and 2^(−1074) in binary64.',
      },
    ],
    traps: [
      {
        id: 'ieee-m3-t1',
        moduleId: 'ieee-m3',
        title: 'Machine Epsilon vs. Smallest Positive Float',
        statement:
          'Which statement correctly defines machine epsilon ε_mach in IEEE 754?',
        choices: [
          { id: 'a', label: 'The smallest positive representable subnormal number (2^(−149) in binary32)' },
          { id: 'b', label: 'The gap between 1.0 and the next larger representable float, ulp(1) = 2^(1−p)' },
          { id: 'c', label: 'The smallest positive normal number (2^(−126) in binary32)' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Machine epsilon ε_mach = ulp(1) = 2^(1−p) measures relative precision near 1.0 (≈ 1.19×10^(−7) for binary32), NOT the underflow floor 2^(−149)!',
        examRule: 'ε_mach = 2^(1−p) is spacing at 1.0; x_min,sub = 2^(e_min − t) is the smallest positive subnormal.',
      },
      {
        id: 'ieee-m3-t2',
        moduleId: 'ieee-m3',
        title: 'Why IEEE 754 Includes Subnormals',
        statement:
          'What critical algebraic invariant breaks if a hardware unit flushes all subnormals to zero (FTZ)?',
        choices: [
          { id: 'a', label: 'x − y = 0 can evaluate to true even when x ≠ y' },
          { id: 'b', label: 'Positive integers above 2^24 stop working' },
          { id: 'c', label: 'Negative zero (−0.0) disappears from the format' },
        ],
        correctChoiceId: 'a',
        explanation:
          'Without subnormals, subtracting two distinct tiny normal numbers near 2^(e_min) flushes their difference to 0, breaking x − y = 0 ⟺ x = y.',
        examRule: 'Subnormals provide gradual underflow and preserve x − y = 0 ⟺ x = y.',
      },
    ],
  },
  {
    id: 'ieee-m4',
    number: 4,
    weekLabel: 'Clause 4.3 & 3.7',
    title: 'Rounding Modes, Special Values (±∞, NaN, −0) & Decimal Formats',
    shortTitle: 'Rounding, NaN & Decimals',
    summary:
      'Compare all five IEEE 754-2019 rounding-direction attributes (including ties-to-even, ties-to-away, and directed modes), overflow thresholds, and extended/decimal formats.',
    textbookRef: 'IEEE Std 754-2019 §3.5, §3.7, §4.3, §6.2–§6.3 (Rounding, Extended & Special Values)',
    bilingualTerms: [
      { en: 'Round Ties to Even', id: 'Pembulatan Seri ke Genap' },
      { en: 'Signed Zero (−0)', id: 'Nol Bertanda (−0)' },
      { en: 'Not a Number (NaN)', id: 'Bukan Bilangan (NaN)' },
      { en: 'Decimal Floating-Point', id: 'Titik Mengambang Desimal' },
    ],
    visualizerKind: 'ieee754-rounding',
    formulas: [
      {
        id: 'ieee-m4-f1',
        label: 'Default IEEE 754 Rounding Mode',
        expression: 'roundTiesToEven: midpoint x + 0.5·ulp → neighbor with LSB = 0',
        condition: 'Exact ties round to the representable neighbor whose last bit is even (0)',
        note: 'Eliminates systematic upward bias during repeated summations.',
      },
      {
        id: 'ieee-m4-f2',
        label: 'Special Bit-Field Encodings (E = 2^w − 1)',
        expression: 'E = all 1s, f = 0 → ±∞;   E = all 1s, f ≠ 0 → NaN',
        condition: 'Quiet NaN (qNaN) sets MSB of f = 1; Signaling NaN (sNaN) sets MSB = 0 with payload ≠ 0',
        note: 'All NaN comparisons return false (including NaN == NaN → false), except NaN != NaN → true.',
      },
      {
        id: 'ieee-m4-f3',
        label: 'Signed Zero Algebraic Laws',
        expression: '(+0.0 == −0.0) = true,   1/(+0.0) = +∞,   1/(−0.0) = −∞',
        condition: 'Sign bit differs: +0.0 is 0x00000000, −0.0 is 0x80000000 (binary32)',
        note: 'Preserves sign information across underflow and complex branch cuts.',
      },
      {
        id: 'ieee-m4-f4',
        label: 'Invalid Operation Sources (⇒ qNaN)',
        expression: '0/0,  ∞ − ∞,  0 × ∞,  ∞/∞,  √(−1)  ⟶  qNaN',
        condition: 'Undefined indeterminate forms raise the Invalid Operation flag',
        note: 'By contrast, 1.0 / 0.0 = +∞ raises DivideByZero, NOT Invalid.',
      },
      {
        id: 'ieee-m4-f5',
        label: 'IEEE 754 Decimal Format Value',
        expression: 'x = (−1)^s · c · 10^q',
        condition: 'Radix β = 10; decimal64 carries p = 16 exact decimal digits',
        note: 'Represents 0.1, 0.01, and financial currency cents with zero base-conversion error.',
      },
    ],
    problems: [
      {
        id: 'ieee-m4-p1',
        moduleId: 'ieee-m4',
        stepNumber: 1,
        title: 'Round-Ties-to-Even at Exact Midpoints',
        category: 'guided',
        prompt:
          'Under IEEE 754 default roundTiesToEven, suppose a binary32 calculation produces exact real value 2^24 + 1 = 16,777,217, which lies exactly halfway between representable neighbors 16,777,216 (LSB = 0) and 16,777,218 (LSB = 1). What exact integer result is stored?',
        givenBullets: [
          'In binade [2^24, 2^25), ULP spacing is 2',
          '16,777,216 = 2^24 has trailing fraction LSB = 0 (even)',
          '16,777,218 = 2^24 + 2 has trailing fraction LSB = 1 (odd)',
        ],
        formulaHint: 'roundTiesToEven breaks exact ties toward LSB = 0',
        inputLabel: 'Rounded binary32 integer value',
        inputPlaceholder: 'e.g. 33554432',
        answerSpec: {
          kind: 'numeric',
          expected: 16777216,
          tolerance: 0.5,
          canonicalDisplay: '16,777,216 (LSB = 0)',
          commonMistakes: [
            {
              value: 16777218,
              diagnosis: '16,777,218 has significand LSB = 1 (odd in ULP units). roundTiesToEven picks 16,777,216 whose LSB = 0!',
            },
          ],
        },
        derivationSteps: [
          'In [2^24, 2^25), consecutive binary32 numbers differ by ulp = 2: 16,777,216 (LSB 0) and 16,777,218 (LSB 1).',
          '16,777,217 is an exact tie (distance 1 from both).',
          'roundTiesToEven picks the neighbor with LSB = 0: 16,777,216.',
        ],
        takeaway: 'At exact half-ULP ties, IEEE 754 rounds to the representable neighbor with last significand bit 0.',
      },
      {
        id: 'ieee-m4-p2',
        moduleId: 'ieee-m4',
        stepNumber: 2,
        title: 'Signed Zero and Indeterminate Arithmetic',
        category: 'guided',
        prompt:
          'Evaluate the three IEEE 754 expressions: (1) +0.0 == −0.0, (2) 1.0 / (−0.0), and (3) (+∞) − (+∞).',
        givenBullets: [
          'Numeric equality ignores the sign of zero',
          'Division of finite nonzero by ±0 yields signed infinity',
          'Subtracting two infinities of the same sign is indeterminate',
        ],
        formulaHint: 'Compare Clause 6.2 & 6.3 rules',
        inputLabel: 'Choose the exact triple of results',
        inputPlaceholder: 'Select choice',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: 'true,  −∞,  NaN' },
            { id: 'b', label: 'false,  −∞,  0.0' },
            { id: 'c', label: 'true,  +∞,  0.0' },
            { id: 'd', label: 'false,  NaN,  NaN' },
          ],
          correctChoiceId: 'a',
          canonicalDisplay: 'true, −∞, NaN',
        },
        derivationSteps: [
          'Clause 5.11: +0.0 and −0.0 compare numerically equal → true.',
          'Clause 6.3: 1.0 / (−0.0) carries sign (+)/(−) = − → −∞ (DivideByZero flag).',
          'Clause 7.2: (+∞) − (+∞) is an indeterminate form → quiet NaN (Invalid Operation flag).',
        ],
        takeaway: 'Signed zero compares equal to +0.0 yet flips the sign of 1/x, while ∞ − ∞ produces NaN, never 0.',
      },
      {
        id: 'ieee-m4-p3',
        moduleId: 'ieee-m4',
        stepNumber: 3,
        title: 'Decimal64 Precision vs. Binary64 Representation',
        category: 'case-study',
        caseStudyTitle: 'Financial & Tax Arithmetic under IEEE 754-2019 §3.5',
        prompt:
          'How many exact significant base-10 digits p does IEEE 754 decimal64 store, allowing 0.10 + 0.20 = 0.30 with zero rounding error?',
        givenBullets: [
          'IEEE 754 defines decimal32 (p = 7), decimal64 (p = 16), and decimal128 (p = 34)',
          'decimal64 stores (−1)^s × c × 10^q in 64 bits via DPD or BID encoding',
        ],
        formulaHint: 'decimal32 → 7,  decimal64 → 16,  decimal128 → 34',
        inputLabel: 'Decimal64 significant digits p',
        inputPlaceholder: 'e.g. 7 or 34',
        answerSpec: {
          kind: 'numeric',
          expected: 16,
          tolerance: 0.01,
          canonicalDisplay: '16 significant decimal digits',
          commonMistakes: [
            {
              value: 53,
              diagnosis: '53 is the binary bit precision of binary64. decimal64 uses radix β = 10 and stores p = 16 exact decimal digits.',
            },
          ],
        },
        derivationSteps: [
          'IEEE 754-2019 Table 3.6 specifies decimal32: p = 7, decimal64: p = 16, decimal128: p = 34.',
          'Because radix β = 10, decimal fractions like 0.1 = 1 × 10^(−1) are represented exactly.',
        ],
        takeaway: 'IEEE 754 includes radix-10 formats (decimal32/64/128) specifically so base-10 tenths never repeat.',
      },
      IEEE_M4_DECODER_FLOWCHART,
    ],
    traps: [
      {
        id: 'ieee-m4-t1',
        moduleId: 'ieee-m4',
        title: 'Floating-Point Associativity Myth',
        statement:
          'Is IEEE 754 floating-point addition associative, i.e., does (a ⊕ b) ⊕ c always equal a ⊕ (b ⊕ c)?',
        choices: [
          { id: 'a', label: 'Yes, IEEE 754 guarantees associativity when roundTiesToEven is active' },
          { id: 'b', label: 'No — e.g., (10^20 + (−10^20)) + 1.0 = 1.0, whereas 10^20 + ((−10^20) + 1.0) = 0.0' },
          { id: 'c', label: 'Only when all three numbers are normal positive binary64 values' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Rounding after each operation breaks associativity: adding 1.0 to −10^20 absorbs 1.0 into the rounding error (since ulp(10^20) ≫ 1), leaving 0.0 instead of 1.0.',
        examRule: 'Floating-point addition is commutative (a ⊕ b = b ⊕ a) but NOT associative!',
      },
      {
        id: 'ieee-m4-t2',
        moduleId: 'ieee-m4',
        title: 'NaN Reflexivity & Total Ordering Trap',
        statement:
          'What does the IEEE 754 comparison (NaN == NaN) evaluate to, and why?',
        choices: [
          { id: 'a', label: 'true, because every value equals itself' },
          { id: 'b', label: 'false, because NaN is unordered with respect to every value — including itself' },
          { id: 'c', label: 'NaN, because comparisons return floats' },
        ],
        correctChoiceId: 'b',
        explanation:
          'IEEE 754 Clause 5.11 defines four comparison relations (<, =, >, unordered). Any ordered comparison involving NaN returns false, so NaN == NaN is false and NaN != NaN is true.',
        examRule: 'NaN == NaN is ALWAYS false; use an explicit isNaN predicate (or IEEE 754 totalOrder) instead.',
      },
    ],
  },
];
