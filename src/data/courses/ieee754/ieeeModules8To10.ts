import type { MathModuleSpec } from '../../../types/course.ts';

export const IEEE_MODULES_8_TO_10: readonly MathModuleSpec[] = [
  {
    id: 'ieee-m8',
    number: 8,
    weekLabel: 'Clause 3.5, 5.2, 5.3.2',
    title: 'Decimal Cohorts, DPD Encodings & quantize(x, y)',
    shortTitle: 'Decimal Cohorts & DPD',
    summary:
      'Represent exact base-10 cohorts, derive decimal32/64/128 format parameters, pack three decimal digits into a 10-bit Densely Packed Decimal declet, track preferred exponents, and apply quantize(x, y).',
    textbookRef: 'IEEE Std 754-2019 §3.5.1–§3.5.2, Table 3.3–3.6, §5.2 & §5.3.2',
    bilingualTerms: [
      { en: 'Decimal Cohort', id: 'Kohort Desimal' },
      { en: 'Densely Packed Decimal (DPD)', id: 'Desimal Terkemas Rapat (DPD)' },
      { en: 'Preferred Exponent', id: 'Eksponen Pilihan' },
      { en: 'Quantum Matching (quantize)', id: 'Penyelarasan Kuantum (quantize)' },
    ],
    visualizerKind: 'ieee754-decimal',
    formulas: [
      {
        id: 'ieee-m8-f1',
        label: 'Decimal Cohort & Max Cohort Size',
        expression: 'x = (−1)^s · 10^q · c,   max cohort size = p − n + 1',
        condition: 'Clause 3.5.1: c ∈ [0, 10^p − 1]; n is the minimum significant decimal digit count',
        note: 'Unlike binary floats, 1.2 (c=12, q=−1) and 1.20 (c=120, q=−2) are distinct encodings of the same numeric cohort.',
      },
      {
        id: 'ieee-m8-f2',
        label: 'Decimal Interchange Parameters (Table 3.6)',
        expression: 'decimal32: p=7, emax=96, B=101 | decimal64: p=16, emax=384, B=398 | decimal128: p=34, emax=6144, B=6176',
        condition: 'Bias formula: B = emax + p − 2, and emin = 1 − emax',
        note: 'Because q shifts the integer significand c rather than a 1.f fraction, B includes the (p − 2) offset.',
      },
      {
        id: 'ieee-m8-f3',
        label: 'DPD 3-Digit to 10-Bit Declet Packing',
        expression: '3 digits (1000 values) → 10 bits (1024 patterns = 1000 canonical + 24 non-canonical)',
        condition: 'Tables 3.3–3.4: indicator bit b6 = 0 iff all 3 digits are in {0..7}',
        note: 'Saves 2 bits per 3-digit group over 12-bit BCD while preserving single-gate combinational encode/decode.',
      },
      {
        id: 'ieee-m8-f4',
        label: 'Preferred Exponent Rules (Clause 5.2)',
        expression: 'Q_pref(x ± y) = min(Q(x), Q(y)),   Q_pref(x · y) = Q(x) + Q(y)',
        condition: 'Applies when the exact mathematical result fits within precision p',
        note: 'Preserves trailing decimal zeros for financial arithmetic (e.g., 1.20 + 0.30 keeps quantum q = −2 → 1.50).',
      },
      {
        id: 'ieee-m8-f5',
        label: 'Quantum Matching quantize(x, y)',
        expression: 'quantize(x, y): value ≈ x with Q(result) = Q(y)',
        condition: 'Clause 5.3.2: if the rounded coefficient exceeds 10^p − 1, return qNaN + Invalid',
        note: 'Never raises overflow on quantum mismatch — oversized coefficient signals Invalid Operation instead.',
      },
    ],
    problems: [
      {
        id: 'ieee-m8-p1',
        moduleId: 'ieee-m8',
        stepNumber: 1,
        title: 'Maximum Cohort Size for 1.2 in decimal32',
        category: 'guided',
        prompt:
          'In IEEE 754 decimal32 (precision p = 7), the value 1.2 requires n = 2 minimum significant digits (12 × 10^(−1)). Using Clause 3.5.1, how many distinct cohort encodings represent the number 1.2 in decimal32?',
        givenBullets: [
          'decimal32 precision p = 7 decimal digits',
          'Minimal representation of 1.2 is c = 12 (n = 2 digits), q = −1',
          'Each trailing zero increases digit count by 1 up to p digits total',
        ],
        formulaHint: 'max cohort size = p − n + 1',
        inputLabel: 'Number of distinct cohort members',
        inputPlaceholder: 'e.g. 5',
        answerSpec: {
          kind: 'numeric',
          expected: 6,
          tolerance: 0.01,
          canonicalDisplay: '6 encodings (1.2, 1.20, 1.200, 1.2000, 1.20000, 1.200000)',
          commonMistakes: [
            {
              value: 5,
              diagnosis: 'Remember to include the minimal 2-digit member 1.2 itself: p − n + 1 = 7 − 2 + 1 = 6.',
            },
            {
              value: 7,
              diagnosis: 'c = 12 takes 2 digits, so you cannot fit 7 distinct shifts inside p = 7 digits.',
            },
          ],
        },
        derivationSteps: [
          'Minimal significand c = 12 has n = 2 digits (q = −1).',
          'Valid coefficients inside p = 7 digits are c = 12, 120, 1200, 12000, 120000, 1200000.',
          'Count = p − n + 1 = 7 − 2 + 1 = 6 distinct cohort members.',
        ],
        takeaway: 'Every nonzero decimal value carries trailing-zero precision metadata inside its cohort.',
      },
      {
        id: 'ieee-m8-p2',
        moduleId: 'ieee-m8',
        stepNumber: 2,
        title: 'Exponent Bias of decimal64 (Table 3.6)',
        category: 'guided',
        prompt:
          'Compute the IEEE Std 754-2019 exponent bias B for decimal64, which has precision p = 16 decimal digits and maximum exponent emax = 384.',
        givenBullets: [
          'decimal64 precision p = 16',
          'decimal64 maximum exponent emax = 384',
          'Table 3.6 bias formula: B = emax + p − 2',
        ],
        formulaHint: 'B = emax + p − 2',
        inputLabel: 'Exponent bias B for decimal64',
        inputPlaceholder: 'e.g. 384',
        answerSpec: {
          kind: 'numeric',
          expected: 398,
          tolerance: 0.01,
          canonicalDisplay: 'B = 398',
          commonMistakes: [
            {
              value: 384,
              diagnosis: '384 is emax; decimal bias also adds (p − 2) = 14, giving 384 + 14 = 398.',
            },
            {
              value: 400,
              diagnosis: 'Do not forget the −2 term in B = emax + p − 2 = 384 + 16 − 2 = 398.',
            },
          ],
        },
        derivationSteps: [
          'Substitute emax = 384 and p = 16 into Table 3.6: B = emax + p − 2.',
          'B = 384 + 16 − 2 = 400 − 2 = 398.',
          'Check decimal32: 96 + 7 − 2 = 101; decimal128: 6144 + 34 − 2 = 6176.',
        ],
        checkpoints: [
          {
            id: 'ieee-m8-p2-s1',
            label: 'Precision offset (p − 2) for decimal64',
            placeholder: 'e.g. 16 - 2',
            expected: 14,
            tolerance: 0.01,
            hint: 'decimal64 has p = 16 digits, so p − 2 = 14.',
          },
          {
            id: 'ieee-m8-p2-s2',
            label: 'Decimal64 exponent bias B = emax + (p − 2)',
            placeholder: 'e.g. 384 + 14',
            expected: 398,
            tolerance: 0.01,
            hint: 'Add emax = 384 and (p − 2) = 14 to obtain B = 398.',
          },
        ],
        takeaway: 'Memorize Table 3.6 biases: decimal32 → 101, decimal64 → 398, decimal128 → 6176.',
      },
      {
        id: 'ieee-m8-p3',
        moduleId: 'ieee-m8',
        stepNumber: 3,
        title: 'quantize(x, y) Invalid Overflow Rule',
        category: 'case-study',
        caseStudyTitle: 'Financial Rounding Guardrail (Clause 5.3.2)',
        prompt:
          'In decimal32 (p = 7 digits), what does quantize(12345.0, 0.001) return? Notice that matching quantum q = −3 requires representing 12345.000, which has 8 digits.',
        givenBullets: [
          'decimal32 can hold at most p = 7 significant digits (c ≤ 9,999,999)',
          'Target quantum exponent Q(0.001) = −3',
          'Required coefficient c = 12,345,000 exceeds 9,999,999',
        ],
        formulaHint: 'If quantize(x, y) cannot fit in p digits at quantum Q(y), return qNaN + INV',
        inputLabel: 'Select the Clause 5.3.2 result',
        inputPlaceholder: 'Select choice',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: '12345.00 (truncated to 7 digits with quantum −2)' },
            { id: 'b', label: '+∞ with overflow + inexact flags' },
            { id: 'c', label: 'qNaN with Invalid Operation (INV) flag' },
            { id: 'd', label: '12345 with inexact flag only' },
          ],
          correctChoiceId: 'c',
          canonicalDisplay: 'qNaN + Invalid Operation (INV)',
        },
        derivationSteps: [
          'Target quantum is Q(0.001) = −3.',
          'Scaling 12345 to quantum 10^(−3) produces c = 12,345,000, which needs 8 decimal digits > p = 7.',
          'By Clause 5.3.2, quantize signals Invalid Operation and returns qNaN rather than silently altering the quantum.',
        ],
        takeaway: 'quantize(x, y) guarantees quantum Q(y) or fails loudly with qNaN + INV — it never drops trailing digits to fit.',
      },
    ],
    traps: [
      {
        id: 'ieee-m8-t1',
        moduleId: 'ieee-m8',
        title: 'Non-Canonical DPD Bit Patterns',
        statement:
          'A 10-bit DPD declet holds 2^10 = 1024 bit patterns, while 3 decimal digits need only 1000 values. How many patterns are non-canonical?',
        choices: [
          { id: 'a', label: '0 — every 10-bit pattern is unique and canonical' },
          { id: 'b', label: '24 non-canonical patterns (1024 − 1000 = 24)' },
          { id: 'c', label: '256 non-canonical patterns' },
        ],
        correctChoiceId: 'b',
        explanation:
          'In IEEE 754 Table 3.4, when b3b4b6b7b8 = 11111, canonical all-{8,9} encodings fix b0b1 = 00. The remaining 3 values of b0b1 ∈ {01, 10, 11} times 8 choices for (d, h, m) yield 24 non-canonical declets.',
        examRule: 'DPD packs 3 digits into 10 bits: 1000 canonical + 24 non-canonical = 1024 patterns.',
      },
      {
        id: 'ieee-m8-t2',
        moduleId: 'ieee-m8',
        title: 'Preferred Exponent of Addition vs. Multiplication',
        statement:
          'Under IEEE 754 Clause 5.2, if x = 1.20 (Q = −2) and y = 0.5 (Q = −1), what are the preferred exponents of (x + y) and (x × y)?',
        choices: [
          { id: 'a', label: 'Add: −1 (max);  Multiply: −2 (min)' },
          { id: 'b', label: 'Add: −2 (min);  Multiply: −3 (sum)' },
          { id: 'c', label: 'Add: −3 (sum);  Multiply: −2 (min)' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Clause 5.2 sets Q_pref(x + y) = min(Q(x), Q(y)) = min(−2, −1) = −2 (result 1.70), and Q_pref(x × y) = Q(x) + Q(y) = −2 + (−1) = −3 (result 0.600).',
        examRule: 'Preferred exponent: min for ±, sum for ×, difference for ÷.',
      },
    ],
  },
  {
    id: 'ieee-m9',
    number: 9,
    weekLabel: 'Clause 9.2, 9.4–9.7',
    title: '2019 Augmented Arithmetic, min/max, π-Trig, pow Variants & Reductions',
    shortTitle: '2019 Augmented & min/max',
    summary:
      'Use IEEE 754-2019 error-free augmentedAddition pairs, distinguish minimum from minimumNumber on NaN and signed zero, evaluate exact sinPi/cosPi and pow/pown/powr, and inspect Clause 9.4 reductions and NaN payload operations.',
    textbookRef: 'IEEE Std 754-2019 §9.2.1, §9.4, §9.5, §9.6 & §9.7',
    bilingualTerms: [
      { en: 'Augmented Addition', id: 'Penjumlahan Tertambah (Bebas Galat)' },
      { en: 'NaN-Propagating Minimum', id: 'Minimum Perambat NaN' },
      { en: 'Half-Turn Trigonometry (sinPi)', id: 'Trigonometri Setengah-Putaran (sinPi)' },
      { en: 'Exact Reduction (dot/sum)', id: 'Reduksi Eksak (dot/sum)' },
    ],
    visualizerKind: 'ieee754-fma',
    formulas: [
      {
        id: 'ieee-m9-f1',
        label: 'Error-Free augmentedAddition (Clause 9.5)',
        expression: 'augmentedAddition(x, y) = (head, tail),   head = roundTiesTowardZero(x + y),   head + tail = x + y',
        condition: 'Exact mathematical splitting when head is finite (zero rounding error lost)',
        note: '2019 revision introduced augmentedAddition, augmentedSubtraction, and augmentedMultiplication using roundTiesTowardZero.',
      },
      {
        id: 'ieee-m9-f2',
        label: 'minimum / maximum vs. minimumNumber (Clause 9.6)',
        expression: 'minimum(−0, +0) = −0,   minimum(qNaN, 1) = qNaN   |   minimumNumber(qNaN, 1) = 1',
        condition: 'Replaced 2008 minNum/maxNum to make NaN handling associative and explicit',
        note: 'minimum/maximum propagate NaN and strictly order −0 < +0; minimumNumber/maximumNumber skip a single qNaN.',
      },
      {
        id: 'ieee-m9-f3',
        label: 'Exact Half-Turn Trig sinPi & cosPi (Clause 9.2.1)',
        expression: 'sinPi(x) = sin(πx),   cosPi(x) = cos(πx);   cosPi(n + 1/2) = +0',
        condition: 'Avoids π range-reduction error on integer and half-integer multiples',
        note: 'For any integer n, sinPi(n) = ±0 (matching sign of n) and cosPi(n + 1/2) = +0 exactly.',
      },
      {
        id: 'ieee-m9-f4',
        label: 'Power Family: pow vs. pown vs. powr (Clause 9.2.1)',
        expression: 'pow(1, qNaN) = 1,   pow(qNaN, 0) = 1   |   powr(1, qNaN) = qNaN,   powr(0, 0) = qNaN',
        condition: 'pown(x, n) restricts n to an exact signed integer; powr defines exp(y · ln(x))',
        note: 'pow follows historical C99 special rules, while powr enforces strict real-analytic continuity.',
      },
      {
        id: 'ieee-m9-f5',
        label: 'Reductions & NaN Payload Ops (Clauses 9.4 & 9.7)',
        expression: 'sum, dot, scaledProd (single final rounding);   getPayload(x), setPayload(pl), setPayloadSignaling(pl)',
        condition: 'Clause 9.4 reductions prevent intermediate rounding drift; Clause 9.7 manipulates NaN metadata',
        note: 'getPayload returns −1.0 for non-NaN inputs; setPayload produces a quiet NaN with the requested payload.',
      },
    ],
    problems: [
      {
        id: 'ieee-m9-p1',
        moduleId: 'ieee-m9',
        stepNumber: 1,
        title: 'Comparing pow(1, qNaN) vs. powr(1, qNaN)',
        category: 'guided',
        prompt:
          'Under IEEE Std 754-2019 Clause 9.2.1, what exact pair of results do (pow(1, qNaN), powr(1, qNaN)) return?',
        givenBullets: [
          'pow(1, y) returns 1 for all y, including y = ±∞ and y = qNaN',
          'powr(x, y) is defined mathematically as exp(y · ln(x)), so NaN propagates',
        ],
        formulaHint: 'pow(1, qNaN) = 1;  powr(1, qNaN) = qNaN',
        inputLabel: 'Select (pow(1, qNaN), powr(1, qNaN))',
        inputPlaceholder: 'Select choice',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: '(1,  1)' },
            { id: 'b', label: '(qNaN,  qNaN)' },
            { id: 'c', label: '(1,  qNaN)' },
            { id: 'd', label: '(qNaN,  1)' },
          ],
          correctChoiceId: 'c',
          canonicalDisplay: 'pow(1, qNaN) = 1,  powr(1, qNaN) = qNaN',
        },
        derivationSteps: [
          'Clause 9.2.1 specifies pow(1, y) = 1 even when y is qNaN (matching legacy C library convention).',
          'Clause 9.2.1 defines powr(x, y) strictly from exp(y · ln(x)): ln(1) = 0, and qNaN · 0 = qNaN.',
          'Thus the pair is (1, qNaN).',
        ],
        takeaway: 'Use powr when strict NaN propagation and real-analytic 0^0 = qNaN semantics are required.',
      },
      {
        id: 'ieee-m9-p2',
        moduleId: 'ieee-m9',
        stepNumber: 2,
        title: 'Exact cosPi(3.5) and sinPi(2.0)',
        category: 'guided',
        prompt:
          'What is the exact IEEE 754-2019 Clause 9.2.1 value of cosPi(3.5) + sinPi(2.0)?',
        givenBullets: [
          'cosPi(x) = cos(πx), with exact zero +0 at every half-integer n + 1/2',
          'sinPi(x) = sin(πx), with exact zero +0 at every positive integer n',
        ],
        formulaHint: 'cosPi(n + 1/2) = +0,  sinPi(n) = ±0',
        inputLabel: 'Exact value of cosPi(3.5) + sinPi(2.0)',
        inputPlaceholder: 'e.g. 1',
        answerSpec: {
          kind: 'numeric',
          expected: 0,
          tolerance: 0.001,
          canonicalDisplay: '+0 (exact zero with zero π-reduction error)',
          commonMistakes: [
            {
              value: 1,
              diagnosis: '3.5π is an odd multiple of π/2 so cos(3.5π) = 0, and sin(2π) = 0.',
            },
            {
              value: -1,
              diagnosis: 'cosPi(3.5) = cos(7π/2) = 0, not −1.',
            },
          ],
        },
        derivationSteps: [
          'cosPi(3.5) = cos(7π/2) = +0 exactly (no rounding artifact like 6.12e−17).',
          'sinPi(2.0) = sin(2π) = +0 exactly.',
          'Sum = (+0) + (+0) = 0.',
        ],
        takeaway: 'sinPi and cosPi eliminate the unavoidable rounding error of representing π as a finite binary float.',
      },
      {
        id: 'ieee-m9-p3',
        moduleId: 'ieee-m9',
        stepNumber: 3,
        title: 'Rounding Attribute of augmentedAddition(x, y)',
        category: 'case-study',
        caseStudyTitle: 'Error-Free Transformations (Clause 9.5)',
        prompt:
          'Which rounding direction attribute does IEEE Std 754-2019 Clause 9.5 mandate for the primary result head in augmentedAddition(x, y) = (head, tail)?',
        givenBullets: [
          'augmentedAddition returns two numbers (head, tail) such that head + tail = x + y exactly',
          'The 2019 standard introduced a dedicated rounding attribute specifically for augmented operations',
        ],
        formulaHint: 'head = roundTiesTowardZero(x + y)',
        inputLabel: 'Select the mandated rounding attribute',
        inputPlaceholder: 'Select choice',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: 'roundTiesToEven (default)' },
            { id: 'b', label: 'roundTowardZero (truncation)' },
            { id: 'c', label: 'roundTiesTowardZero (2019 tie-breaking rule)' },
            { id: 'd', label: 'roundTiesToAway' },
          ],
          correctChoiceId: 'c',
          canonicalDisplay: 'roundTiesTowardZero',
        },
        derivationSteps: [
          'Standard roundTiesToEven breaks halfway ties toward even LSB.',
          'IEEE 754-2019 Clause 9.5 specifically requires roundTiesTowardZero so that head is symmetric and |tail| is cleanly bounded for double-rounding-free multi-term summation.',
        ],
        takeaway: 'augmentedAddition uses roundTiesTowardZero — never confuse it with roundTiesToEven or roundTowardZero.',
      },
      {
        id: 'ieee-m9-p4',
        moduleId: 'ieee-m9',
        stepNumber: 4,
        title: 'Flowchart Lab: IEEE 754-2019 minimum(x, y) & minimumNumber(x, y) Dispatch',
        category: 'case-study',
        caseStudyTitle: 'Clause 9.6 NaN & Signed-Zero Decision Tree',
        prompt:
          'Wire the IEEE 754-2019 Clause 9.6 decision flowchart for minimum-style selection given operands (x, y). Route sNaN to qNaN + INV, qNaN according to whether NaN-propagation mode (minimum vs minimumNumber) is active, equal zeros to −0, and otherwise select the smaller numeric value.',
        givenBullets: [
          'Any sNaN input always signals Invalid and yields qNaN (for both minimum and minimumNumber)',
          'If one operand is qNaN: minimum propagates qNaN, while minimumNumber returns the numeric operand',
          'If both are zeros of opposite sign (−0, +0): IEEE 754-2019 strictly returns −0',
        ],
        formulaHint: 'sNaN → qNaN + INV; qNaN? (propagate → qNaN, number → Other); ±0 → −0; else min(x, y)',
        inputLabel: 'Wire the Clause 9.6 minimum dispatch flowchart',
        inputPlaceholder: 'Use the Decision Flowchart Builder',
        answerSpec: {
          kind: 'flowchart',
          mode: 'decision',
          initialNodeId: 'has_snan',
          nodes: [
            { id: 'has_snan', label: 'Any sNaN?', shape: 'decision', x: 100, y: 60, predicateKey: 'hasSNaN' },
            { id: 'has_qnan', label: 'One qNaN?', shape: 'decision', x: 260, y: 60, predicateKey: 'hasQNaN' },
            { id: 'prop_mode', label: 'minimum() mode?', shape: 'decision', x: 260, y: 155, predicateKey: 'propagateNaN' },
            { id: 'both_zero', label: 'Both ±0?', shape: 'decision', x: 425, y: 60, predicateKey: 'bothZero' },
            { id: 'out_inv', label: 'qNaN + INV', shape: 'terminal', x: 100, y: 235, output: 'qNaN + INV' },
            { id: 'out_qnan', label: 'qNaN', shape: 'terminal', x: 210, y: 235, output: 'qNaN' },
            { id: 'out_other', label: 'Numeric Operand', shape: 'terminal', x: 325, y: 235, output: 'Numeric Operand' },
            { id: 'out_neg0', label: '−0.0', shape: 'terminal', x: 425, y: 155, output: '−0.0' },
            { id: 'out_num', label: 'Smaller Value', shape: 'terminal', x: 465, y: 235, output: 'Smaller Value' },
          ],
          slots: [
            { id: 'sn-y', from: 'has_snan', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'out_qnan', allowedTargets: ['out_inv', 'out_qnan', 'out_other'] },
            { id: 'sn-n', from: 'has_snan', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'has_qnan', locked: true },
            { id: 'qn-y', from: 'has_qnan', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'prop_mode', locked: true },
            { id: 'qn-n', from: 'has_qnan', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'both_zero', locked: true },
            { id: 'pm-y', from: 'prop_mode', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'out_other', allowedTargets: ['out_qnan', 'out_other', 'out_inv'] },
            { id: 'pm-n', from: 'prop_mode', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'out_qnan', allowedTargets: ['out_qnan', 'out_other', 'out_num'] },
            { id: 'bz-y', from: 'both_zero', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'out_num', allowedTargets: ['out_neg0', 'out_num', 'out_qnan'] },
            { id: 'bz-n', from: 'both_zero', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'out_neg0', allowedTargets: ['out_neg0', 'out_num', 'out_other'] },
          ],
          testCases: [
            {
              id: 'tc-snan',
              label: 'Signaling NaN input: minimumNumber(sNaN, 5.0)',
              predicates: { hasSNaN: 'yes', hasQNaN: 'no', propagateNaN: 'no', bothZero: 'no' },
              expectedTerminal: 'qNaN + INV',
              hint: 'An sNaN always triggers Invalid Operation and produces qNaN even in minimumNumber.',
            },
            {
              id: 'tc-min-qnan',
              label: 'NaN-propagating: minimum(qNaN, 5.0)',
              predicates: { hasSNaN: 'no', hasQNaN: 'yes', propagateNaN: 'yes', bothZero: 'no' },
              expectedTerminal: 'qNaN',
              hint: 'Clause 9.6 minimum() propagates qNaN instead of silently discarding it.',
            },
            {
              id: 'tc-minnum-qnan',
              label: 'Numeric fallback: minimumNumber(qNaN, 5.0)',
              predicates: { hasSNaN: 'no', hasQNaN: 'yes', propagateNaN: 'no', bothZero: 'no' },
              expectedTerminal: 'Numeric Operand',
              hint: 'minimumNumber() returns the finite/infinite numeric operand when the other is qNaN.',
            },
            {
              id: 'tc-signed-zero',
              label: 'Signed zero tie: minimum(+0.0, −0.0)',
              predicates: { hasSNaN: 'no', hasQNaN: 'no', propagateNaN: 'yes', bothZero: 'yes' },
              expectedTerminal: '−0.0',
              hint: 'Clause 9.6 strictly orders −0.0 < +0.0, so minimum always yields −0.0.',
            },
            {
              id: 'tc-normal',
              label: 'Distinct finite numbers: minimum(3.0, −2.0)',
              predicates: { hasSNaN: 'no', hasQNaN: 'no', propagateNaN: 'yes', bothZero: 'no' },
              expectedTerminal: 'Smaller Value',
              hint: 'For distinct non-NaN numbers, return the mathematically smaller value.',
            },
          ],
          canonicalSolution: {
            edges: {
              'sn-y': 'out_inv',
              'sn-n': 'has_qnan',
              'qn-y': 'prop_mode',
              'qn-n': 'both_zero',
              'pm-y': 'out_qnan',
              'pm-n': 'out_other',
              'bz-y': 'out_neg0',
              'bz-n': 'out_num',
            },
          },
          canonicalFlawedAttempt: {
            edges: {
              'sn-y': 'out_qnan',
              'sn-n': 'has_qnan',
              'qn-y': 'prop_mode',
              'qn-n': 'both_zero',
              'pm-y': 'out_other',
              'pm-n': 'out_qnan',
              'bz-y': 'out_num',
              'bz-n': 'out_neg0',
            },
          },
          canonicalDisplay: 'sNaN → qNaN + INV; one qNaN → (minimum: qNaN, minimumNumber: Numeric); both ±0 → −0.0; else Smaller',
        },
        derivationSteps: [
          'Check sNaN first: both minimum and minimumNumber signal Invalid and yield qNaN.',
          'Check single qNaN next: minimum propagates qNaN, whereas minimumNumber returns the numeric operand.',
          'Check signed zeros: Clause 9.6 fixes −0.0 < +0.0 regardless of operand order.',
          'All remaining pairs compare numerically and return the smaller value.',
        ],
        takeaway: 'IEEE 754-2019 eliminated 2008 minNum/maxNum ambiguities by making sNaN, qNaN, and −0 < +0 ordering explicit.',
      },
    ],
    traps: [
      {
        id: 'ieee-m9-t1',
        moduleId: 'ieee-m9',
        title: 'minimum(−0, +0) Is NOT Implementation-Defined',
        statement:
          'What does IEEE Std 754-2019 Clause 9.6 specify for `minimum(+0.0, −0.0)`?',
        choices: [
          { id: 'a', label: 'It may return either +0.0 or −0.0 depending on hardware' },
          { id: 'b', label: 'It always returns −0.0 (ordering −0 < +0)' },
          { id: 'c', label: 'It signals Invalid because +0 == −0' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Unlike the deprecated 2008 minNum operation, Clause 9.6 minimum, maximum, minimumNumber, and maximumNumber all strictly order −0.0 < +0.0.',
        examRule: 'In IEEE 754-2019 Clause 9.6, −0.0 is strictly less than +0.0 across all min/max variants.',
      },
      {
        id: 'ieee-m9-t2',
        moduleId: 'ieee-m9',
        title: 'getPayload on a Non-NaN Input',
        statement:
          'Under Clause 9.7, what does `getPayload(x)` return when `x` is a finite number like `42.0` (not a NaN)?',
        choices: [
          { id: 'a', label: '0.0' },
          { id: 'b', label: '−1.0' },
          { id: 'c', label: 'qNaN + Invalid' },
        ],
        correctChoiceId: 'b',
        explanation:
          'Clause 9.7 defines getPayload(x) to return −1.0 (without raising Invalid) when x is not a NaN, so callers can distinguish any non-NaN from a NaN with payload 0.',
        examRule: 'getPayload returns −1.0 for finite/infinite inputs and the non-negative integer payload for NaNs.',
      },
    ],
  },
  {
    id: 'ieee-m10',
    number: 10,
    weekLabel: 'Clause 10 & 11',
    title: 'Expression Evaluation Rules, Value-Changing Optimizations & Reproducibility',
    shortTitle: 'Eval Rules & Reproducibility',
    summary:
      'Prevent subtle double-rounding bugs under preferredWidth attributes, reject illegal value-changing compiler rewrites, and verify all Clause 11 requirements for bit-identical reproducible floating-point programs.',
    textbookRef: 'IEEE Std 754-2019 §10.1–§10.4 & §11 (Expression Evaluation & Reproducibility)',
    bilingualTerms: [
      { en: 'Literal Meaning', id: 'Makna Harfiah Ekspresi' },
      { en: 'Value-Changing Optimization', id: 'Optimasi Pengubah Nilai' },
      { en: 'Reproducible Format', id: 'Format Reproduksibel' },
      { en: 'Reproducible Status Flags', id: 'Bendera Status Reproduksibel' },
    ],
    visualizerKind: 'ieee754-exceptions',
    formulas: [
      {
        id: 'ieee-m10-f1',
        label: 'Expression Evaluation Width (Clauses 10.1–10.3)',
        expression: 'preferredWidthNone → operand width | preferredWidthFormat → widened (risk: double rounding)',
        condition: 'Narrowing a wider intermediate back to target format rounds a second time',
        note: 'Evaluated at destination width if no widening attribute is requested; double rounding can break ties wrongly.',
      },
      {
        id: 'ieee-m10-f2',
        label: 'Literal Meaning vs. Illegal Rewrites (Clause 10.4)',
        expression: '(a + b) + c ≠ a + (b + c);   a · b + c ≠ fma(a, b, c);   (+0) + x ≠ x (at x = −0)',
        condition: 'Value-changing optimizations violate literal IEEE 754 evaluation order',
        note: 'Under roundTiesToEven, (+0) + (−0) = +0, NOT −0 — so folding 0 + x to x is only valid when signed zeros cannot occur.',
      },
      {
        id: 'ieee-m10-f3',
        label: 'Reproducible Formats (Clause 11)',
        expression: 'Reproducible Formats = Arithmetic Formats ∩ Interchange Formats',
        condition: 'Excludes non-interchange extended formats like x87 80-bit double-extended',
        note: 'Standard examples: binary32, binary64, binary128, decimal32, decimal64, decimal128.',
      },
      {
        id: 'ieee-m10-f4',
        label: 'Reproducible vs. Non-Reproducible Flags (Clause 11)',
        expression: 'Reproducible = {INV, DZ, OFL};   Non-reproducible = {UFL, INX}',
        condition: 'Tininess before vs. after rounding makes underflow implementation-dependent',
        note: 'Clause 11 guarantees bit-identical results and identical {INV, DZ, OFL} flags across conformant platforms.',
      },
      {
        id: 'ieee-m10-f5',
        label: 'Reproducible Program Checklist (Clause 11)',
        expression: 'Reproducible ⟺ no value-changing opt ∧ no sNaN ∧ no fma(0, ∞, qNaN) ∧ unbounded H',
        condition: 'Also requires reproducible formats, operations, and rounding attributes',
        note: 'fma(0, ∞, qNaN) is implementation-defined for whether Invalid is raised, so reproducible code forbids it.',
      },
    ],
    problems: [
      {
        id: 'ieee-m10-p1',
        moduleId: 'ieee-m10',
        stepNumber: 1,
        title: 'Why (+0) + x Cannot Always Be Folded to x',
        category: 'guided',
        prompt:
          'Under default roundTiesToEven, a compiler proposes the algebraic rewrite `0.0 + x → x`. For which exact value of `x` does this rewrite produce the WRONG sign bit?',
        givenBullets: [
          'By Clause 6.3, exact zero cancellation yields +0.0 under all rounding modes except roundTowardNegative',
          'Check x = +0.0, x = −0.0, x = +1.0, and x = −∞',
        ],
        formulaHint: '(+0.0) + (−0.0) = +0.0 under roundTiesToEven',
        inputLabel: 'Select the failing operand x',
        inputPlaceholder: 'Select choice',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: 'x = +0.0' },
            { id: 'b', label: 'x = −0.0' },
            { id: 'c', label: 'x = −1.0' },
            { id: 'd', label: 'x = −∞' },
          ],
          correctChoiceId: 'b',
          canonicalDisplay: 'x = −0.0 ((+0.0) + (−0.0) = +0.0 ≠ −0.0)',
        },
        derivationSteps: [
          'Evaluate literal expression at x = −0.0: (+0.0) + (−0.0) = +0.0 under roundTiesToEven.',
          'Evaluate rewritten expression: x = −0.0.',
          'The sign bits disagree (+0.0 vs −0.0), so folding 0 + x → x is a value-changing optimization forbidden by Clause 10.4.',
        ],
        takeaway: 'Signed zeros break seemingly harmless identities: +0 + x ≠ x when x = −0.',
      },
      {
        id: 'ieee-m10-p2',
        moduleId: 'ieee-m10',
        stepNumber: 2,
        title: 'Counting Reproducible Status Flags (Clause 11)',
        category: 'guided',
        prompt:
          'Out of the 5 IEEE 754 sticky status flags {invalid, divideByZero, overflow, underflow, inexact}, how many are guaranteed to be reproducible across conformant implementations under Clause 11?',
        givenBullets: [
          'invalid, divideByZero, and overflow behave identically regardless of tininess detection',
          'underflow differs between before-rounding and after-rounding tininess checks',
          'inexact may differ on certain transcendental/alternate paths',
        ],
        formulaHint: 'Reproducible = {INV, DZ, OFL}',
        inputLabel: 'Count of reproducible status flags',
        inputPlaceholder: 'e.g. 5',
        answerSpec: {
          kind: 'numeric',
          expected: 3,
          tolerance: 0.01,
          canonicalDisplay: '3 flags (invalid, divideByZero, overflow)',
          commonMistakes: [
            {
              value: 5,
              diagnosis: 'Underflow (tininess before vs after rounding) and inexact are NOT guaranteed reproducible in Clause 11.',
            },
            {
              value: 2,
              diagnosis: 'Don’t forget overflow: all three of {invalid, divideByZero, overflow} are reproducible.',
            },
          ],
        },
        derivationSteps: [
          'List the 5 flags: INV, DZ, OFL, UFL, INX.',
          'Exclude UFL (tininess detection varies across CPUs) and INX.',
          'Count the reproducible set {INV, DZ, OFL} → 3 flags.',
        ],
        takeaway: 'Clause 11 reproducible status flags are exactly {INV, DZ, OFL}.',
      },
      {
        id: 'ieee-m10-p3',
        moduleId: 'ieee-m10',
        stepNumber: 3,
        title: 'Identifying an Illegal Reproducibility Corner Case',
        category: 'case-study',
        caseStudyTitle: 'Cross-Platform Bit-Exact Verification (Clause 11)',
        prompt:
          'Why does IEEE Std 754-2019 Clause 11 forbid executing `fma(0.0, +∞, qNaN)` inside a strictly reproducible program?',
        givenBullets: [
          'Clause 7.2 allows two valid implementations of fma(0, ∞, qNaN)',
          'Both return qNaN, but they differ on one observable side effect',
        ],
        formulaHint: 'fma(0, ∞, qNaN) may or may not raise Invalid Operation (INV)',
        inputLabel: 'Select the Clause 11 reason',
        inputPlaceholder: 'Select choice',
        answerSpec: {
          kind: 'choice',
          choices: [
            { id: 'a', label: 'One platform returns +0.0 while another returns +∞' },
            { id: 'b', label: 'Raising the Invalid Operation (INV) flag is implementation-defined for fma(0, ∞, qNaN)' },
            { id: 'c', label: 'fma is not a reproducible operation even on finite numbers' },
            { id: 'd', label: 'It overflows the exponent register' },
          ],
          correctChoiceId: 'b',
          canonicalDisplay: 'Raising INV is implementation-defined for fma(0, ∞, qNaN)',
        },
        derivationSteps: [
          'Multiplying 0 × ∞ is invalid, yet adding qNaN already forces a qNaN result.',
          'IEEE 754 lets hardware choose whether to raise INV or stay quiet on fma(0, ∞, qNaN).',
          'Because INV IS a reproducible flag, programs must avoid fma(0, ∞, qNaN) to guarantee Clause 11 reproducibility.',
        ],
        takeaway: 'Cross-platform reproducible code bans sNaN, fma(0, ∞, qNaN), and value-changing optimizations.',
      },
      {
        id: 'ieee-m10-p4',
        moduleId: 'ieee-m10',
        stepNumber: 4,
        title: 'Design Lab: Clause 11 Reproducible Execution Profile',
        category: 'case-study',
        caseStudyTitle: 'Cross-Platform IEEE 754-2019 Audit Workbench',
        prompt:
          'Configure an execution profile that satisfies ALL IEEE Std 754-2019 Clause 11 requirements for bit-identical cross-platform reproducibility and reproducible status flags.',
        givenBullets: [
          'Format must lie in Arithmetic ∩ Interchange (binary32, binary64, or decimal64 — NOT x87 80-bit extended)',
          'Disable value-changing optimizations (no reassociation, no implicit FMA contraction, no 0 + x → x)',
          'Guard against sNaN and fma(0, ∞, qNaN), and keep reproducible flag count ≤ 3 ({INV, DZ, OFL})',
        ],
        formulaHint: 'Clause 11: interchange format + no value-changing opt + no sNaN/fma(0,∞,qNaN) + {INV, DZ, OFL}',
        inputLabel: 'Configure the Clause 11 reproducible profile',
        inputPlaceholder: 'Use the Reproducibility Design Workbench',
        answerSpec: {
          kind: 'design',
          params: [
            {
              id: 'format',
              kind: 'select',
              label: 'Arithmetic Format',
              defaultValue: 'x87-ext80',
              options: [
                { id: 'x87-ext80', label: 'x87 80-bit Extended (non-interchange)' },
                { id: 'binary32', label: 'binary32 (interchange)' },
                { id: 'binary64', label: 'binary64 (interchange)' },
                { id: 'decimal64', label: 'decimal64 (interchange)' },
              ],
            },
            {
              id: 'allowValueChangingOpt',
              kind: 'boolean',
              label: 'Allow Value-Changing Optimizations (reassociation / FMA synthesis)',
              trueLabel: 'Allowed (fast-math)',
              falseLabel: 'Disabled (literal meaning)',
              defaultValue: true,
            },
            {
              id: 'forbidSNaNAndFmaEdge',
              kind: 'boolean',
              label: 'Exclude sNaN & fma(0, ∞, qNaN) Inputs',
              trueLabel: 'Excluded (safe)',
              falseLabel: 'Unrestricted',
              defaultValue: false,
            },
            {
              id: 'reliedFlagsCount',
              kind: 'number',
              label: 'Number of Relied-Upon Reproducible Status Flags',
              unit: 'flags',
              min: 0,
              max: 5,
              step: 1,
              defaultValue: 5,
              helper: 'Only {INV, DZ, OFL} (at most 3 flags) are guaranteed reproducible across platforms.',
            },
          ],
          evaluate: (values) => {
            const format = String(values.format ?? 'x87-ext80');
            const isInterchange = format === 'binary32' || format === 'binary64' || format === 'decimal64';
            const optAllowed = Boolean(values.allowValueChangingOpt);
            const edgesExcluded = Boolean(values.forbidSNaNAndFmaEdge);
            const flags = Number(values.reliedFlagsCount ?? 5);

            return {
              metrics: [
                { label: 'Format Class', value: isInterchange ? `${format} (valid)` : 'Non-interchange', tone: isInterchange ? 'accent' : 'warn' },
                { label: 'Optimization Policy', value: optAllowed ? 'Value-changing' : 'Literal meaning', tone: optAllowed ? 'warn' : 'accent' },
                { label: 'Flags Relied Upon', value: `${flags} / 3 max`, tone: flags <= 3 ? 'accent' : 'warn' },
              ],
              checks: [
                {
                  id: 'format-interchange',
                  label: 'Format is in Arithmetic ∩ Interchange (Clause 11 reproducible format)',
                  passed: isInterchange,
                  detail: format,
                  hint: 'Select binary32, binary64, or decimal64 — non-interchange extended formats break reproducibility.',
                },
                {
                  id: 'literal-meaning',
                  label: 'Value-changing optimizations disabled (preserves literal meaning)',
                  passed: !optAllowed,
                  detail: optAllowed ? 'fast-math ON' : 'Disabled',
                  hint: 'Disable reassociation, implicit FMA contraction, and 0 + x → x rewrites.',
                },
                {
                  id: 'edge-inputs',
                  label: 'Program excludes sNaN and fma(0, ∞, qNaN) inputs',
                  passed: edgesExcluded,
                  detail: edgesExcluded ? 'Excluded' : 'Unrestricted',
                  hint: 'sNaN quietness/payloads and fma(0, ∞, qNaN) INV flags are implementation-defined.',
                },
                {
                  id: 'reproducible-flags',
                  label: 'Relies only on reproducible flags {INV, DZ, OFL} (≤ 3 flags)',
                  passed: flags >= 0 && flags <= 3,
                  detail: `${flags} flags`,
                  hint: 'Lower flag count to ≤ 3 because underflow and inexact are not reproducible in Clause 11.',
                },
              ],
              summary: `${format}, valueChangingOpt=${optAllowed ? 'ON' : 'OFF'}, excludeEdges=${edgesExcluded ? 'yes' : 'no'}, flags=${flags}`,
            };
          },
          canonicalSolution: {
            format: 'binary64',
            allowValueChangingOpt: false,
            forbidSNaNAndFmaEdge: true,
            reliedFlagsCount: 3,
          },
          canonicalFlawedAttempt: {
            format: 'x87-ext80',
            allowValueChangingOpt: true,
            forbidSNaNAndFmaEdge: false,
            reliedFlagsCount: 5,
          },
          canonicalDisplay: 'binary32/binary64/decimal64 + valueChangingOpt=OFF + exclude sNaN/fma(0,∞,qNaN) + flags ≤ 3',
        },
        derivationSteps: [
          'Choose an interchange arithmetic format (binary32, binary64, or decimal64).',
          'Turn off value-changing optimizations so evaluation preserves literal IEEE 754 meaning.',
          'Exclude sNaN and fma(0, ∞, qNaN) so no implementation-defined flag behavior occurs.',
          'Rely only on the 3 reproducible status flags {INV, DZ, OFL}.',
        ],
        takeaway: 'Any conformant implementation running a Clause 11 reproducible profile guarantees bit-identical results across CPUs.',
      },
    ],
    traps: [
      {
        id: 'ieee-m10-t1',
        moduleId: 'ieee-m10',
        title: 'Double Rounding Can Flip a Halfway Tie',
        statement:
          'When evaluating a `binary32` expression using `preferredWidthFormat` with a wider intermediate format and then rounding back to `binary32`, what subtle hazard appears?',
        choices: [
          { id: 'a', label: 'Double rounding: an exact value just below a binary32 midpoint can round UP to the midpoint first, then round UP again across it' },
          { id: 'b', label: 'Sign bits are silently inverted during narrowing' },
          { id: 'c', label: 'Subnormals disappear completely' },
        ],
        correctChoiceId: 'a',
        explanation:
          'Rounding first to an intermediate precision and then narrowing to target precision can push a value just below a target halfway point onto the tie, flipping the final roundTiesToEven outcome.',
        examRule: 'Wider intermediates are not always more accurate — watch out for double rounding at target midpoints.',
      },
      {
        id: 'ieee-m10-t2',
        moduleId: 'ieee-m10',
        title: 'Underflow Is NOT a Clause 11 Reproducible Flag',
        statement:
          'Why can two IEEE 754-2019 conformant processors legitimately disagree on whether the `underflow` flag is raised for the same tiny inexact result?',
        choices: [
          { id: 'a', label: 'Because subnormals are optional in IEEE 754-2019' },
          { id: 'b', label: 'Because Clause 7.5 allows implementations to detect tininess either BEFORE rounding or AFTER rounding' },
          { id: 'c', label: 'Because overflow and underflow share the same status bit' },
        ],
        correctChoiceId: 'b',
        explanation:
          'On values right below the normal threshold that round up to the smallest normal, before-rounding tininess raises underflow while after-rounding tininess does not. Hence Clause 11 excludes underflow from reproducible flags.',
        examRule: 'Before-rounding vs. after-rounding tininess makes UFL non-reproducible in Clause 11.',
      },
    ],
  },
];
