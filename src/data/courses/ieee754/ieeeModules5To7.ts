import type { MathModuleSpec } from '../../../types/course.ts';

export const IEEE_MODULES_5_TO_7: readonly MathModuleSpec[] = [
  {
    id: 'ieee-m5',
    number: 5,
    weekLabel: 'Clause 6, 5.5, 5.10–5.11',
    title: 'NaN Payloads, Signed Zero, Comparisons & totalOrder',
    shortTitle: 'NaN Payloads & totalOrder',
    summary:
      'Master quiet versus signaling NaN encodings, affine infinity sign rules, quiet sign-bit operations, why NaN breaks trichotomy, and how totalOrder imposes a strict canonical chain.',
    textbookRef: 'IEEE Std 754-2019 §5.5.1, §5.10–§5.11, §6.1–§6.3 (NaNs, Quiet Ops & Ordering)',
    bilingualTerms: [
      { en: 'Quiet / Signaling NaN', id: 'NaN Tenang / Pemberi Sinyal' },
      { en: 'NaN Payload', id: 'Muatan Bit NaN' },
      { en: 'Trichotomy Failure', id: 'Kegagalan Trikotomi' },
      { en: 'Total Order Predicate', id: 'Predikat Urutan Total' },
    ],
    visualizerKind: 'ieee754-special',
    formulas: [
      {
        id: 'ieee-m5-f1',
        label: 'qNaN vs. sNaN Quiet Bit Rule',
        expression: 'E = 2^w − 1, f ≠ 0:  d₁ = 1 ⇒ qNaN,   d₁ = 0 (payload ≠ 0) ⇒ sNaN',
        condition: 'd₁ is the leading trailing-significand bit (binary32 bit 22, binary64 bit 51)',
        note: 'If d₁ = 0 and all remaining payload bits are 0, the pattern encodes ±∞ rather than sNaN.',
      },
      {
        id: 'ieee-m5-f2',
        label: 'Affine Infinity & Sign-Bit Rules',
        expression: '−∞ < x < +∞;   sign(x · y) = sign(x) ⊕ sign(y);   (+0) + (−0) = +0 (except RTN → −0)',
        condition: 'IEEE 754 uses affine (two-ended) infinity, not projective unsigned infinity',
        note: 'Product/quotient signs always XOR; canceling sums of exact zeros yield +0 except under roundTowardNegative.',
      },
      {
        id: 'ieee-m5-f3',
        label: 'Quiet Sign-Bit Operations',
        expression: 'negate(x) = flipSign(x),   abs(x) = clearSign(x),   copySign(x, y)',
        condition: 'Clause 5.5.1: pure bit-level operations that never signal Invalid, even on sNaN',
        note: 'Unlike 0 − x, negate(+0) = −0 always (even in roundTowardNegative), and negate(sNaN) leaves sNaN quiet.',
      },
      {
        id: 'ieee-m5-f4',
        label: 'Comparison Trichotomy Failure',
        expression: 'NaN unordered ⇒ ¬(x < y) = true  while  (x ≥ y) = false',
        condition: 'Clause 5.11 defines four mutually exclusive relations: <, =, >, unordered',
        note: 'Quiet predicates (==, !=) signal Invalid only on sNaN; signaling predicates (<, ≤, >, ≥) signal on qNaN too.',
      },
      {
        id: 'ieee-m5-f5',
        label: 'Canonical totalOrder Chain',
        expression: '−qNaN < −sNaN < −∞ < −1 < −0 < +0 < +1 < +∞ < +sNaN < +qNaN',
        condition: 'Clause 5.10: reflexive, antisymmetric, transitive total order across all bit patterns',
        note: 'Unlike numeric equality, totalOrder(−0, +0) is true while totalOrder(+0, −0) is false.',
      },
    ],
    problems: [
      {
        id: 'ieee-m5-p1',
        moduleId: 'ieee-m5',
        stepNumber: 1,
        title: 'Classifying a Special binary32 Hex Encoding',
        category: 'guided',
        prompt:
          'Inspect the IEEE 754 binary32 hexadecimal pattern 0xFF800001. Which special value category does Clause 6.2.1 assign to it?',
        givenBullets: [
          '0xFF800001 = 1 | 11111111 | 00000000000000000000001₂',
          'Stored exponent E = 255 (all ones)',
          'Leading fraction bit d₁ (bit 22) = 0, while remaining payload = 1 ≠ 0',
        ],
        formulaHint: 'E = all 1s, f ≠ 0: d₁ = 1 → qNaN, d₁ = 0 → sNaN',
        inputLabel: 'Choose the exact IEEE 754 classification',
        inputPlaceholder: 'Select choice',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: 'Negative infinity (−∞)' },
            { id: 'b', label: 'Negative signaling NaN (−sNaN) with payload 1' },
            { id: 'c', label: 'Negative quiet NaN (−qNaN) with payload 1' },
            { id: 'd', label: 'Negative subnormal number' },
          ],
          correctChoiceId: 'b',
          canonicalDisplay: '−sNaN (s = 1, E = 255, d₁ = 0, payload = 1)',
        },
        derivationSteps: [
          'Top 9 bits are 1 11111111₂, so sign s = 1 and E = 255 (special value).',
          'The trailing 23-bit fraction is 0x000001 (nonzero, so not −∞).',
          'Its leading quiet bit d₁ (bit 22) is 0, making it a signaling NaN (−sNaN) with payload 1.',
        ],
        takeaway: 'In binary32, bit 22 (d₁) separates qNaN (0x7FC00000 family) from sNaN (0x7F800001..0x7FBFFFFF family).',
      },
      {
        id: 'ieee-m5-p2',
        moduleId: 'ieee-m5',
        stepNumber: 2,
        title: 'Quiet negate(+0.0) vs. Arithmetic 0.0 − (+0.0)',
        category: 'guided',
        prompt:
          'Under default roundTiesToEven, compare the exact sign bits of negate(+0.0) and (+0.0) − (+0.0). What pair of signed zeros do they produce?',
        givenBullets: [
          'negate(x) is a Clause 5.5.1 quiet sign-bit operation that unconditionally flips s',
          'Exact subtraction of equal finite numbers (+0.0) − (+0.0) follows Clause 6.3 rounding rules',
          'Under roundTiesToEven, an exact zero sum/difference produces +0.0',
        ],
        formulaHint: 'negate(x) flips bit s; x − x = +0 except under roundTowardNegative',
        inputLabel: 'Select (negate(+0.0),  0.0 − (+0.0))',
        inputPlaceholder: 'Select choice',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: '(+0.0,  +0.0)' },
            { id: 'b', label: '(−0.0,  −0.0)' },
            { id: 'c', label: '(−0.0,  +0.0)' },
            { id: 'd', label: '(+0.0,  −0.0)' },
          ],
          correctChoiceId: 'c',
          canonicalDisplay: 'negate(+0.0) = −0.0,  0.0 − (+0.0) = +0.0',
        },
        derivationSteps: [
          'Clause 5.5.1 defines negate(x) as flipping the sign bit without exception: negate(+0.0) = −0.0.',
          'Clause 6.3 defines x − x = x + (−x) = +0.0 for all rounding modes except roundTowardNegative (which returns −0.0).',
          'Therefore negate(x) is NOT universally interchangeable with 0 − x.',
        ],
        takeaway: 'Never replace unary negation with 0 − x: it breaks both signed zero semantics and quiet sNaN handling.',
      },
      {
        id: 'ieee-m5-p3',
        moduleId: 'ieee-m5',
        stepNumber: 3,
        title: 'Sorting Special Values with totalOrder(x, y)',
        category: 'case-study',
        caseStudyTitle: 'Deterministic Sorting & Canonical Encoding Order',
        prompt:
          'How many of the following three totalOrder predicates evaluate to TRUE under IEEE Std 754-2019 Clause 5.10? (1) totalOrder(−qNaN, −∞), (2) totalOrder(−0.0, +0.0), (3) totalOrder(+sNaN, +qNaN).',
        givenBullets: [
          'Clause 5.10 canonical chain: −qNaN < −sNaN < −∞ < −1 < −0 < +0 < +1 < +∞ < +sNaN < +qNaN',
          'totalOrder(x, y) is true iff x precedes or equals y in that chain',
        ],
        formulaHint: '−qNaN < −sNaN < −∞ < −0 < +0 < +∞ < +sNaN < +qNaN',
        inputLabel: 'Number of true predicates (0–3)',
        inputPlaceholder: 'e.g. 1',
        answerSpec: {
          kind: 'numeric',
          expected: 3,
          tolerance: 0.01,
          canonicalDisplay: '3 (all three predicates are true)',
          commonMistakes: [
            {
              value: 2,
              diagnosis: 'Check all three: −qNaN precedes −∞ (true), −0 precedes +0 (true), and +sNaN precedes +qNaN (true) because d₁ = 0 < d₁ = 1.',
            },
            {
              value: 1,
              diagnosis: 'Unlike numeric equality, totalOrder orders signed zeros (−0 < +0) and NaNs by sign, quiet bit, and payload.',
            },
          ],
        },
        derivationSteps: [
          '(1) −qNaN has sign 1 and quiet bit 1, placing it strictly below −∞ → TRUE.',
          '(2) Signed zero order places −0.0 strictly below +0.0 → TRUE.',
          '(3) For positive NaNs, quiet bit 0 (+sNaN) precedes quiet bit 1 (+qNaN) → TRUE.',
          'Total true predicates = 3.',
        ],
        takeaway: 'totalOrder treats floating-point encodings like sign-magnitude integers, placing −qNaN lowest and +qNaN highest.',
      },
    ],
    traps: [
      {
        id: 'ieee-m5-t1',
        moduleId: 'ieee-m5',
        title: 'Trichotomy Rewrite Bug with NaN',
        statement:
          'When sorting or binary-searching IEEE 754 floats, why is rewriting `x >= y` as `!(x < y)` a semantic bug?',
        choices: [
          { id: 'a', label: 'When either operand is NaN, both (x < y) and (x >= y) are false, so !(x < y) becomes true while x >= y is false' },
          { id: 'b', label: 'Because (−0.0 < +0.0) evaluates to true' },
          { id: 'c', label: 'Because +∞ is unordered with respect to finite numbers' },
        ],
        correctChoiceId: 'a',
        explanation:
          'IEEE 754 Clause 5.11 includes a fourth relation: unordered. When x or y is NaN, x < y is false and x >= y is false, breaking the classical rewrite !(x < y) ⟺ (x >= y).',
        examRule: 'Never negate an ordered float comparison expecting the opposite ordered comparison in the presence of NaN.',
      },
      {
        id: 'ieee-m5-t2',
        moduleId: 'ieee-m5',
        title: 'Quiet vs. Signaling Comparison Flags',
        statement:
          'Which predicate triggers the Invalid Operation exception when given a quiet NaN (qNaN) operand?',
        choices: [
          { id: 'a', label: 'compareQuietEqual (==)' },
          { id: 'b', label: 'compareSignalingLess (<)' },
          { id: 'c', label: 'totalOrder(x, y)' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Clause 5.11 specifies that signaling relational operators (<, ≤, >, ≥) raise Invalid even on quiet NaNs, whereas ==, !=, and totalOrder do not signal on qNaN (and totalOrder never signals even on sNaN).',
        examRule: 'Ordered predicates (<, ≤, >, ≥) signal Invalid on qNaN; ==, != signal only on sNaN; totalOrder never signals.',
      },
    ],
  },
  {
    id: 'ieee-m6',
    number: 6,
    weekLabel: 'Clause 5.3–5.4, 5.12',
    title: 'Fused Multiply-Add, IEEE remainder, scaleB & Pmin Round-Trip',
    shortTitle: 'FMA, remainder & Pmin',
    summary:
      'Eliminate double rounding with single-rounded fusedMultiplyAdd, compute exact IEEE ties-to-even remainders, scale exponents losslessly, and size decimal round-trip precision Pmin and hex floats.',
    textbookRef: 'IEEE Std 754-2019 §5.3.1, §5.3.3, §5.4.1, §5.12.2–§5.12.3',
    bilingualTerms: [
      { en: 'Fused Multiply-Add (FMA)', id: 'Kali-Tambah Terpadu (FMA)' },
      { en: 'Double Rounding', id: 'Pembulatan Ganda' },
      { en: 'Exact Remainder', id: 'Sisa Pembagian Eksak' },
      { en: 'Round-Trip Precision (Pmin)', id: 'Presisi Bolak-Balik (Pmin)' },
    ],
    visualizerKind: 'ieee754-fma',
    formulas: [
      {
        id: 'ieee-m6-f1',
        label: 'Fused Multiply-Add (Single Rounding)',
        expression: 'fma(x, y, z) = round(x · y + z)',
        condition: 'Clause 5.4.1: exact infinite-precision product x·y plus z, rounded ONCE',
        note: 'Prevents catastrophic cancellation in (a·b) − c and enables exact error-free product residuals err = fma(a, b, −fl(a·b)).',
      },
      {
        id: 'ieee-m6-f2',
        label: 'IEEE Exact Remainder',
        expression: 'remainder(x, y) = x − y · n,   n = roundTiesToEven(x / y)',
        condition: 'Clause 5.3.1: result is always exact with |remainder(x, y)| ≤ |y| / 2',
        note: 'Never incurs rounding error and may be negative, unlike truncated modulo (fmod).',
      },
      {
        id: 'ieee-m6-f3',
        label: 'Exponent Scaling & Extraction',
        expression: 'scaleB(x, N) = x · b^N,   logB(x) = ⌊log_b |x|⌋',
        condition: 'Clause 5.3.3: exact integer exponent shifts without significand multiplication',
        note: 'For binary formats b = 2; scales finite nonzero values cleanly across normal and subnormal ranges.',
      },
      {
        id: 'ieee-m6-f4',
        label: 'Decimal Round-Trip Precision Pmin',
        expression: 'Pmin(bf) = 1 + ⌈p · log₁₀(2)⌉',
        condition: 'Clause 5.12.2: minimum decimal digits guaranteeing exact round-trip under roundTiesToEven',
        note: 'binary16 → 5, binary32 → 9, binary64 → 17, binary128 → 36 significant decimal digits.',
      },
      {
        id: 'ieee-m6-f5',
        label: 'C17 Hexadecimal Floating-Point Literal',
        expression: '±0x1.Hp±e  (value = ±(1 + H / 16^k) · 2^e)',
        condition: 'Clause 5.12.3: exact base-2 interchange format with decimal exponent e',
        note: 'Zero conversion ambiguity: every hex digit maps cleanly to 4 significand bits.',
      },
    ],
    problems: [
      {
        id: 'ieee-m6-p1',
        moduleId: 'ieee-m6',
        stepNumber: 1,
        title: 'FMA Rescuing Catastrophic Cancellation',
        category: 'guided',
        prompt:
          'In IEEE 754 binary64 (p = 53), let a = 1 + 2^(−27), b = 1 − 2^(−27), and c = −1. Separate (a × b) + c rounds a × b = 1 − 2^(−54) to 1.0 and outputs 0.0. By contrast, fma(a, b, c) is exact and equals −2^k. What is the integer exponent k?',
        givenBullets: [
          'Algebraic identity: (1 + δ)(1 − δ) − 1 = −δ²',
          'Here δ = 2^(−27), exact in binary64 (needs 28 bits ≤ 53)',
          'Evaluate −δ² = −(2^(−27))²',
        ],
        formulaHint: 'fma(a, b, c) = round(a·b + c) with zero intermediate rounding',
        inputLabel: 'Exponent k in −2^k',
        inputPlaceholder: 'e.g. -27',
        answerSpec: {
          kind: 'numeric',
          expected: -54,
          tolerance: 0.01,
          canonicalDisplay: 'k = −54 (fma = −2^(−54))',
          commonMistakes: [
            {
              value: -27,
              diagnosis: 'Remember to square δ = 2^(−27): (2^(−27))² = 2^(−54), so k = −54.',
            },
            {
              value: 54,
              diagnosis: 'Check the sign of the exponent: 2^(−54) is tiny, so k = −54 (negative).',
            },
          ],
        },
        derivationSteps: [
          'Expand exactly: a·b + c = (1 + 2^(−27))(1 − 2^(−27)) − 1 = 1 − 2^(−54) − 1 = −2^(−54).',
          'Because fma keeps the exact intermediate product before adding −1, the −2^(−54) term is preserved.',
          'Thus k = −54.',
        ],
        takeaway: 'Single-rounded FMA recovers all bits lost when subtracting two nearly equal products.',
      },
      {
        id: 'ieee-m6-p2',
        moduleId: 'ieee-m6',
        stepNumber: 2,
        title: 'IEEE Exact remainder with Midpoint Tie',
        category: 'guided',
        prompt:
          'Compute the exact IEEE Std 754-2019 value of remainder(9, 6).',
        givenBullets: [
          'Exact quotient: x / y = 9 / 6 = 1.5 (an exact midpoint tie!)',
          'Clause 5.3.1 selects integer n = roundTiesToEven(x / y)',
          'Compute remainder(x, y) = x − y · n',
        ],
        formulaHint: 'remainder(x, y) = x − y · roundTiesToEven(x / y)',
        inputLabel: 'Exact value of remainder(9, 6)',
        inputPlaceholder: 'e.g. 1.5',
        answerSpec: {
          kind: 'numeric',
          expected: -3,
          tolerance: 0.01,
          canonicalDisplay: '−3',
          commonMistakes: [
            {
              value: 3,
              diagnosis: '3 is the truncated fmod(9, 6) result (using n = 1). IEEE remainder uses roundTiesToEven(1.5) = 2, giving 9 − 6×2 = −3!',
            },
          ],
        },
        derivationSteps: [
          'Compute exact quotient: 9 / 6 = 1.5, midway between 1 (odd) and 2 (even).',
          'roundTiesToEven picks the even integer n = 2.',
          'remainder(9, 6) = 9 − 6 × 2 = 9 − 12 = −3.',
        ],
        checkpoints: [
          {
            id: 'ieee-m6-p2-s1',
            label: 'Exact quotient x / y = 9 / 6',
            placeholder: 'e.g. 9/6',
            expected: 1.5,
            tolerance: 0.001,
            hint: 'Divide 9 by 6 to get the exact midpoint 1.5.',
          },
          {
            id: 'ieee-m6-p2-s2',
            label: 'Ties-to-even integer n = roundTiesToEven(1.5)',
            placeholder: 'e.g. 2',
            expected: 2,
            tolerance: 0.01,
            hint: 'Between 1 (odd) and 2 (even), roundTiesToEven chooses 2.',
          },
          {
            id: 'ieee-m6-p2-s3',
            label: 'Exact IEEE remainder x − y · n',
            placeholder: 'e.g. 9 - 6*2',
            expected: -3,
            tolerance: 0.01,
            hint: 'Compute 9 − 6 × 2 = −3.',
          },
        ],
        takeaway: 'IEEE remainder(x, y) rounds x/y to nearest even integer, so its magnitude never exceeds |y|/2.',
      },
      {
        id: 'ieee-m6-p3',
        moduleId: 'ieee-m6',
        stepNumber: 3,
        title: 'Minimum Decimal Digits Pmin for Exact binary64 Round-Trip',
        category: 'case-study',
        caseStudyTitle: 'Lossless JSON / Text Serialization (Clause 5.12.2)',
        prompt:
          'Using Clause 5.12.2 formula Pmin(bf) = 1 + ⌈p · log₁₀(2)⌉, how many significant decimal digits are required to round-trip ANY binary64 value (p = 53) back to the exact same bits?',
        givenBullets: [
          'binary64 precision p = 53 bits',
          'log₁₀(2) ≈ 0.3010299957',
          '53 × 0.3010299957 ≈ 15.9546',
        ],
        formulaHint: 'Pmin(bf) = 1 + ⌈p · log₁₀(2)⌉',
        inputLabel: 'Minimum decimal digits Pmin(binary64)',
        inputPlaceholder: 'e.g. 9',
        answerSpec: {
          kind: 'numeric',
          expected: 17,
          tolerance: 0.01,
          canonicalDisplay: '17 decimal digits',
          commonMistakes: [
            {
              value: 16,
              diagnosis: '⌈15.9546⌉ = 16, and you must add 1 more digit (+1) for guaranteed round-trip uniqueness: 1 + 16 = 17.',
            },
            {
              value: 15,
              diagnosis: '15 digits is the guaranteed decimal-to-binary-to-decimal floor, not binary-to-decimal-to-binary Pmin = 17.',
            },
          ],
        },
        derivationSteps: [
          'Compute p · log₁₀(2) = 53 × 0.30103 ≈ 15.9546.',
          'Take ceiling: ⌈15.9546⌉ = 16.',
          'Add 1: Pmin(binary64) = 1 + 16 = 17.',
        ],
        takeaway: 'Memorize Pmin: binary16 = 5, binary32 = 9, binary64 = 17, binary128 = 36.',
      },
    ],
    traps: [
      {
        id: 'ieee-m6-t1',
        moduleId: 'ieee-m6',
        title: 'Hex-Float Exponent Base Confusion',
        statement:
          'In the C17 / IEEE 754 hex-float literal `0x1.8p+3`, what base is the exponent `+3` raised to?',
        choices: [
          { id: 'a', label: 'Base 16 (so 1.5 × 16³ = 6144)' },
          { id: 'b', label: 'Base 2 (so 1.5 × 2³ = 12)' },
          { id: 'c', label: 'Base 10 (so 1.5 × 10³ = 1500)' },
        ],
        correctChoiceId: 'b',
        explanation:
          'The `p` exponent marker in hexadecimal floating-point literals ALWAYS denotes a decimal power of 2: `0x1.8` = 1 + 8/16 = 1.5, multiplied by 2³ = 8, giving 12.0 exactly.',
        examRule: 'Hex-float literals have hex significand digits but a decimal power-of-2 exponent after `p`.',
      },
      {
        id: 'ieee-m6-t2',
        moduleId: 'ieee-m6',
        title: 'IEEE remainder vs. Programming Modulo (%)',
        statement:
          'Which statement is ALWAYS true of IEEE 754 `remainder(x, y)` for finite nonzero `y`?',
        choices: [
          { id: 'a', label: 'Its result is always inexact when x and y are large' },
          { id: 'b', label: 'Its result is always non-negative when x > 0' },
          { id: 'c', label: 'Its result is always mathematically exact and satisfies |remainder(x, y)| ≤ |y|/2' },
        ],
        correctChoiceId: 'c',
        explanation:
          'Clause 5.3.1 guarantees `remainder(x, y)` is exact in the same format (zero rounding error) and bounded in magnitude by |y|/2 because `n` is the nearest integer (ties-to-even) to x/y.',
        examRule: 'IEEE remainder is exact and centered on [−|y|/2, +|y|/2], so it can be negative even for positive x.',
      },
    ],
  },
  {
    id: 'ieee-m7',
    number: 7,
    weekLabel: 'Clause 7 & 8',
    title: 'Exceptions, Sticky Status Flags & Alternate Handling',
    shortTitle: 'Exceptions & Sticky Flags',
    summary:
      'Trace the five sticky exception flags, verify why any single standard operation raises at most two flags, distinguish exact from inexact underflow, and compare gradual underflow against abruptUnderflow.',
    textbookRef: 'IEEE Std 754-2019 §7.1–§7.6 & §8.2 (Default & Alternate Exception Handling)',
    bilingualTerms: [
      { en: 'Sticky Status Flag', id: 'Bendera Status Lengket' },
      { en: 'Invalid Operation', id: 'Operasi Tidak Valid' },
      { en: 'Tininess Before/After Rounding', id: 'Kekecilan Sebelum/Sesudah Pembulatan' },
      { en: 'Abrupt Underflow (FTZ)', id: 'Underflow Mendadak (FTZ)' },
    ],
    visualizerKind: 'ieee754-exceptions',
    formulas: [
      {
        id: 'ieee-m7-f1',
        label: 'Five Sticky Flags & Max-2-Flags Rule',
        expression: 'Flags = {INV, DZ, OFL, UFL, INX};   |raised(op)| ≤ 2',
        condition: 'Clause 7.1: flags accumulate via sticky OR until explicitly cleared',
        note: 'Only (OFL ∧ INX) or (UFL ∧ INX) can fire simultaneously on one basic arithmetic operation.',
      },
      {
        id: 'ieee-m7-f2',
        label: 'Invalid Operation (INV → qNaN)',
        expression: '0/0,  ∞−∞,  0·∞,  ∞/∞,  √(x < 0),  sNaN  ⇒  qNaN + INV',
        condition: 'Clause 7.2: no well-defined finite or infinite mathematical limit exists',
        note: 'Raises INV only (does NOT raise INX or DZ).',
      },
      {
        id: 'ieee-m7-f3',
        label: 'DivideByZero Exact Pole Rule',
        expression: 'x ≠ 0 (finite) / ±0  ⇒  ±∞ + DZ',
        condition: 'Clause 7.3: exact infinite result from finite operands',
        note: 'Also applies to logB(0) = −∞; raises DZ only (never INV or INX).',
      },
      {
        id: 'ieee-m7-f4',
        label: 'Overflow Default Result & Always-Inexact Rule',
        expression: 'OFL ⇒ INX;  RNE/RNA → ±∞,  RTZ → ±maxFinite',
        condition: 'Clause 7.4: directed modes RTP/RTN return ±maxFinite on the opposite side of zero',
        note: 'Overflow occurs whenever the rounded magnitude exceeds maxFinite (even if infinite-precision value is finite).',
      },
      {
        id: 'ieee-m7-f5',
        label: 'Underflow Inexactness & FTZ Alternate Handling',
        expression: 'UFL ⟺ tiny ∧ inexact;   exact subnormal ⇒ 0 flags',
        condition: 'Clause 7.5 (default) vs. Clause 8.2 abruptUnderflow (flush-to-zero)',
        note: 'Under gradual underflow, an exact subnormal like 2^(−126)/2 raises NO flags at all.',
      },
    ],
    problems: [
      {
        id: 'ieee-m7-p1',
        moduleId: 'ieee-m7',
        stepNumber: 1,
        title: 'Maximum Sticky Flags from One Operation',
        category: 'guided',
        prompt:
          'How many distinct sticky status flags (out of the 5 defined in Clause 7.1) can a single basic IEEE 754-2019 arithmetic operation raise AT MOST simultaneously?',
        givenBullets: [
          'The 5 flags are invalid, divideByZero, overflow, underflow, and inexact',
          'invalid and divideByZero are mutually exclusive with overflow/underflow/inexact',
          'overflow and underflow cannot occur together, and each pairs only with inexact',
        ],
        formulaHint: 'Valid pairs: {OFL, INX} or {UFL, INX}',
        inputLabel: 'Maximum flags raised by one operation',
        inputPlaceholder: 'e.g. 5',
        answerSpec: {
          kind: 'numeric',
          expected: 2,
          tolerance: 0.01,
          canonicalDisplay: '2 flags (overflow + inexact, or underflow + inexact)',
          commonMistakes: [
            {
              value: 3,
              diagnosis: 'A single operation cannot both overflow and underflow, and neither invalid nor divideByZero raises inexact. The ceiling is 2.',
            },
            {
              value: 5,
              diagnosis: '5 is the total number of sticky flags in the status register, not the maximum raised by one operation.',
            },
          ],
        },
        derivationSteps: [
          'Check disjoint groups: INV fires alone; DZ fires alone.',
          'Finite rounding exceptions are either OFL (with INX), UFL (with INX), or INX alone.',
          'Therefore any single operation raises at most 2 sticky flags.',
        ],
        takeaway: 'In standard IEEE 754 default exception handling, |raised(op)| ≤ 2 always holds.',
      },
      {
        id: 'ieee-m7-p2',
        moduleId: 'ieee-m7',
        stepNumber: 2,
        title: 'Overflow Result Under roundTowardZero vs. Default',
        category: 'guided',
        prompt:
          'When evaluating (+maxFinite) × 2 in binary32 under roundTowardZero (RTZ), what result value AND sticky flags does IEEE 754-2019 Clause 7.4 produce?',
        givenBullets: [
          'Exact magnitude 2 × maxFinite exceeds maxFinite (overflow triggers)',
          'Under RTZ, rounding moves toward 0 rather than toward +∞',
          'Overflow ALWAYS raises inexact in addition to overflow',
        ],
        formulaHint: 'OFL ⇒ INX; RTZ saturates at ±maxFinite',
        inputLabel: 'Select result and raised flags',
        inputPlaceholder: 'Select choice',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: '+∞  with  overflow only' },
            { id: 'b', label: '+∞  with  overflow + inexact' },
            { id: 'c', label: '+maxFinite  with  overflow + inexact' },
            { id: 'd', label: '+maxFinite  with  no flags' },
          ],
          correctChoiceId: 'c',
          canonicalDisplay: '+maxFinite, raising overflow + inexact',
        },
        derivationSteps: [
          'The unbounded rounded result exceeds maxFinite, so overflow fires.',
          'Clause 7.4 guarantees inexact fires alongside overflow.',
          'For positive overflow under roundTowardZero, the default result is +maxFinite (not +∞).',
        ],
        takeaway: 'Overflow only returns ±∞ for RNE/RNA (and matching-sign directed modes); RTZ saturates to ±maxFinite.',
      },
      {
        id: 'ieee-m7-p3',
        moduleId: 'ieee-m7',
        title: 'Exact Subnormal Underflow Flag Rule',
        stepNumber: 3,
        category: 'case-study',
        caseStudyTitle: 'Gradual Underflow vs. Alternate abruptUnderflow',
        prompt:
          'In binary32 with default gradual underflow enabled, compute 2^(−126) / 2 = 2^(−127). Which sticky status flags are raised?',
        givenBullets: [
          '2^(−126) is the smallest positive normal binary32 number',
          '2^(−127) is strictly less than 2^(−126) (tiny!), yet it is represented EXACTLY as a subnormal',
          'Default Clause 7.5 raises underflow only when a tiny result is also inexact',
        ],
        formulaHint: 'Default rule: UFL ⟺ tiny ∧ inexact',
        inputLabel: 'Select the raised sticky flags',
        inputPlaceholder: 'Select choice',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: 'No flags raised (0 flags)' },
            { id: 'b', label: 'underflow only' },
            { id: 'c', label: 'underflow + inexact' },
            { id: 'd', label: 'inexact only' },
          ],
          correctChoiceId: 'a',
          canonicalDisplay: 'No flags (exact subnormal under gradual underflow)',
        },
        derivationSteps: [
          'The result 2^(−127) = 0.5 × 2^(−126) sits cleanly in the binary32 subnormal grid with zero rounding error.',
          'Because it is exact (inexact = false), Clause 7.5 suppresses the underflow flag.',
          'Only if abruptUnderflow (FTZ) flushed 2^(−127) to 0 would both underflow and inexact fire.',
        ],
        takeaway: 'Gradual underflow keeps exact subnormals completely silent: no underflow, no inexact.',
      },
    ],
    traps: [
      {
        id: 'ieee-m7-t1',
        moduleId: 'ieee-m7',
        title: 'Division by Zero Is NOT Invalid Operation',
        statement:
          'Which exception flag(s) does IEEE 754-2019 raise for `1.0 / (−0.0)`?',
        choices: [
          { id: 'a', label: 'invalid only (and returns qNaN)' },
          { id: 'b', label: 'divideByZero only (and returns −∞)' },
          { id: 'c', label: 'divideByZero + overflow + inexact' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Dividing a finite nonzero number by ±0 is an exact pole yielding ±∞ with the divideByZero flag alone. Only 0/0 and ∞/∞ raise invalid.',
        examRule: '1 / ±0 → ±∞ (DZ); 0 / 0 → qNaN (INV).',
      },
      {
        id: 'ieee-m7-t2',
        moduleId: 'ieee-m7',
        title: 'Sticky Flags Never Auto-Clear',
        statement:
          'Suppose operation 1 triggers `overflow`, and operation 2 computes `2.0 + 3.0 = 5.0` cleanly. What is the value of the `overflow` status flag after operation 2?',
        choices: [
          { id: 'a', label: '0, because operation 2 succeeded cleanly' },
          { id: 'b', label: '1, because IEEE 754 flags are sticky until explicitly cleared by the program' },
          { id: 'c', label: 'Undefined until a trap handler runs' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Clause 7.1 defines status flags as sticky: clean operations never reset them. Software can run an entire loop and inspect the register once afterward.',
        examRule: 'Flags OR-accumulate across operations; clear explicitly before a measured block.',
      },
    ],
  },
];
