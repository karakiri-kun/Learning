import type { PredictQuestion } from '../../types/workbench.ts';

/**
 * Expanded self-contained Predict-rustc questions covering every atomic micro-skill
 * in Track 2: Operators (Lessons 6–8, KC 6.1..8.3) and Track 3: Bits & IEEE 754 (Lessons 9–14, KC 9.1..14.3).
 */
export const OPERATOR_EXPANSION_PREDICT: readonly PredictQuestion[] = [
  {
    id: 'pred-exp-l6-1-u16-to-u8-wrap',
    microSkillId: 'kc-l6-1',
    title: 'Bit-Truncating `u16 as u8` Cast',
    lessons: [6],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'standard',
    specRefs: ['§8.2.7'],
    code: `fn main() {
    let raw: u16 = 0x0105;
    let low: u8 = raw as u8;
    println!("{low}");
}`,
    prompt: 'What does `0x0105u16 as u8` produce?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 5', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 255 (saturates)', category: 'compiles' },
      { id: 'c', label: 'Runtime panic: arithmetic overflow on cast', category: 'runtime-panic' },
      { id: 'd', label: 'Compile error: narrowing cast forbidden', category: 'compile-error' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Integer-to-integer narrowing `as` casts truncate the upper bits and keep the lowest 8 bits (`0x0105 & 0xFF == 0x05 == 5`). They never panic or saturate.',
    propertyTakeaway: 'Integer narrowing `as` truncates high bits (mod 2^n); it does NOT saturate.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l6-2-float-to-i8-sat',
    microSkillId: 'kc-l6-2',
    title: 'Saturating Float-to-Signed-Integer Cast',
    lessons: [6],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'edge-case',
    specRefs: ['§8.2.7'],
    code: `fn main() {
    let a: i8 = 300.9f64 as i8;
    let b: i8 = (-200.4f64) as i8;
    println!("{a} {b}");
}`,
    prompt: 'How do out-of-range float-to-`i8` casts behave?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 127 -128', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 44 56 (wraps modulo 256)', category: 'compiles' },
      { id: 'c', label: 'Runtime panic on float overflow', category: 'runtime-panic' },
      { id: 'd', label: 'Compile error: float cannot cast to `i8`', category: 'compile-error' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Float-to-integer `as` casts truncate toward zero and saturate to `[MIN, MAX]`: `300.9 -> 127` and `-200.4 -> -128`.',
    propertyTakeaway: 'Unlike integer casts, float-to-int `as` clamps safely to the target type\'s `MIN` and `MAX`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l6-3-int-to-bool-reject',
    microSkillId: 'kc-l6-3',
    title: 'Asymmetric `u8 as bool` vs `bool as u8` Cast',
    lessons: [6],
    skillFocus: 'unicode-scalars',
    difficulty: 'standard',
    specRefs: ['§8.2.7'],
    code: `fn main() {
    let n: u8 = 1;
    let flag: bool = n as bool;
    println!("{flag}");
}`,
    prompt: 'Does Rust allow casting `u8` to `bool` with `as`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'b', label: 'Compile error (E0054): cannot cast `u8` as `bool`', category: 'compile-error' },
      { id: 'c', label: 'Runtime panic if `n > 1`', category: 'runtime-panic' },
      { id: 'd', label: 'Compiles and prints: 1', category: 'compiles' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'compile-error',
    explanation: '`bool as u8` is legal (`false -> 0`, `true -> 1`), but the reverse `u8 as bool` is forbidden (E0054); write `n != 0` instead.',
    propertyTakeaway: 'Cast `bool -> int` works, but `int -> bool` is forbidden (E0054); use `n != 0`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l7-1-chained-cmp-reject',
    microSkillId: 'kc-l7-1',
    title: 'Chained Comparison Syntax `0 < x < 10`',
    lessons: [7],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'standard',
    specRefs: ['§8.2.5'],
    code: `fn main() {
    let x: i32 = 5;
    let in_range: bool = 0 < x < 10;
    println!("{in_range}");
}`,
    prompt: 'Is Python-style chained comparison `0 < x < 10` valid in Rust?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'b', label: 'Compile error: comparison operators cannot be chained', category: 'compile-error' },
      { id: 'c', label: 'Compiles and prints: false', category: 'compiles' },
      { id: 'd', label: 'Compiles because `bool` promotes to `1`', category: 'compiles' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'compile-error',
    explanation: 'Comparison operators in Rust are non-associative. Chaining `0 < x < 10` is a compile-time syntax error; write `0 < x && x < 10`.',
    propertyTakeaway: 'Comparisons never chain in Rust; combine two comparisons explicitly with `&&`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l7-2-lexicographic-tuple-cmp',
    microSkillId: 'kc-l7-2',
    title: 'Lexicographic Tuple Ordering',
    lessons: [7],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'standard',
    specRefs: ['§8.2.5'],
    code: `fn main() {
    let v1 = (2, 1);
    let v2 = (1, 999);
    println!("{}", v1 > v2);
}`,
    prompt: 'How does Rust compare `(2, 1) > (1, 999)`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: false', category: 'compiles' },
      { id: 'c', label: 'Compile error: tuples do not support `>`', category: 'compile-error' },
      { id: 'd', label: 'Compares element sums: 3 > 1000 -> false', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Tuples compare lexicographically from `.0` onward. Since `2 > 1` at index 0, `(2, 1) > (1, 999)` is immediately `true` regardless of `.1`.',
    propertyTakeaway: 'Tuples compare left-to-right element by element (lexicographic order).',
    source: 'curated',
  },
  {
    id: 'pred-exp-l7-3-nan-ne-self',
    microSkillId: 'kc-l7-3',
    title: 'IEEE 754 `NaN != NaN` Inequality',
    lessons: [7],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'edge-case',
    specRefs: ['§8.2.5'],
    code: `fn main() {
    let x: f64 = f64::NAN;
    println!("{} {} {}", x == x, x != x, x < x);
}`,
    prompt: 'What three booleans are printed for `f64::NAN`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: false true false', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: true false false', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: false false false', category: 'compiles' },
      { id: 'd', label: 'Runtime panic when comparing NaN', category: 'runtime-panic' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Under IEEE 754 partial ordering, `NaN` is unordered with everything including itself: `==`, `<`, `<=`, `>`, `>=` are all `false`, while `!=` is `true`.',
    propertyTakeaway: 'For `NaN`, only `!=` returns `true`; every other comparison (`==`, `<`, `<=`, `>`, `>=`) returns `false`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l8-1-precedence-and-or',
    microSkillId: 'kc-l8-1',
    title: 'Precedence Between `||` and `&&`',
    lessons: [8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'standard',
    specRefs: ['§8.2.6'],
    code: `fn main() {
    let res: bool = true || false && false;
    println!("{res}");
}`,
    prompt: 'Does `&&` bind tighter than `||`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: false', category: 'compiles' },
      { id: 'c', label: 'Compile error: parentheses required when mixing `||` and `&&`', category: 'compile-error' },
      { id: 'd', label: 'Compiles and prints: 1', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: '`&&` has higher precedence than `||`, so this parses as `true || (false && false)` -> `true || false` -> `true`.',
    propertyTakeaway: '`&&` binds tighter than `||` (just like `*` binds tighter than `+`).',
    source: 'curated',
  },
  {
    id: 'pred-exp-l8-2-short-circuit-div-zero',
    microSkillId: 'kc-l8-2',
    title: 'Short-Circuit `&&` vs Eager `&` Guarding Division by Zero',
    lessons: [8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'edge-case',
    specRefs: ['§8.2.6'],
    code: `fn main() {
    let denom: i32 = 0;
    let safe = denom != 0 && (10 / denom > 1);
    println!("{safe}");
}`,
    prompt: 'Does `10 / denom` panic at runtime here?',
    choices: [
      { id: 'a', label: 'Compiles and prints: false (right side skipped)', category: 'compiles' },
      { id: 'b', label: 'Runtime panic: attempt to divide by zero', category: 'runtime-panic' },
      { id: 'c', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'd', label: 'Compile error: division by zero detected statically', category: 'compile-error' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Because `denom != 0` is `false`, lazy `&&` short-circuits and never evaluates `(10 / denom > 1)`. Replacing `&&` with eager `&` WOULD panic.',
    propertyTakeaway: '`&&` and `||` short-circuit; single `&` and `|` eagerly evaluate both sides.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l8-3-bitwise-not-u8',
    microSkillId: 'kc-l8-3',
    title: 'Unary `!` as Bitwise Complement on `u8`',
    lessons: [8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'standard',
    specRefs: ['§8.2.4'],
    code: `fn main() {
    let mask: u8 = 0b0000_1111;
    let inverted: u8 = !mask;
    println!("{inverted:#04X}");
}`,
    prompt: 'What does `!mask` compute on an integer `u8`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 0xF0', category: 'compiles' },
      { id: 'b', label: 'Compile error: Rust uses `~` for bitwise NOT, not `!`', category: 'compile-error' },
      { id: 'c', label: 'Compiles and prints: 0x00', category: 'compiles' },
      { id: 'd', label: 'Compiles and prints: false', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Rust uses `!` for both logical NOT on `bool` and bitwise complement on integers (`!0b0000_1111u8 == 0b1111_0000u8 == 0xF0`).',
    propertyTakeaway: 'Rust has no `~` operator; `!` flips all bits on integers and negates `bool`.',
    source: 'curated',
  },
];

export const IEEE754_EXPANSION_PREDICT: readonly PredictQuestion[] = [
  {
    id: 'pred-exp-l9-1-dyadic-exact-equality',
    microSkillId: 'kc-l9-1',
    title: 'Exact Dyadic Fractions `0.5 + 0.25 == 0.75`',
    lessons: [9],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'standard',
    specRefs: ['IEEE 754-2019 §3.2'],
    code: `fn main() {
    let sum: f64 = 0.5 + 0.25 + 0.125;
    println!("{}", sum == 0.875);
}`,
    prompt: 'Are powers-of-two fractions exact in binary floating point?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: false (floats are always approximate)', category: 'compiles' },
      { id: 'c', label: 'Compile error: cannot compare `f64` with `==`', category: 'compile-error' },
      { id: 'd', label: 'Compiles and prints: 0.8750000000000001', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: '`0.5 = 1/2`, `0.25 = 1/4`, `0.125 = 1/8`, and `0.875 = 7/8` are all dyadic rationals (`m / 2^n`), so they terminate cleanly in base 2 with zero rounding error.',
    propertyTakeaway: 'Any dyadic fraction `m / 2^n` within precision bounds is represented with 100% exactness in binary IEEE 754.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l9-2-tenth-bits-rounding',
    microSkillId: 'kc-l9-2',
    title: 'Repeating Binary Expansion of `0.2f32`',
    lessons: [9],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754-2019 §3.2'],
    code: `fn main() {
    let x: f64 = 0.1 * 3.0;
    println!("{}", x == 0.3);
}`,
    prompt: 'Does `0.1 * 3.0 == 0.3` evaluate to `true` or `false` in `f64`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: false', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'c', label: 'Compile error: precision loss warning', category: 'compile-error' },
      { id: 'd', label: 'Runtime panic on inexact equality', category: 'runtime-panic' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: '`1/10` has an infinite repeating binary expansion (`0.000110011..._2`). Rounding `0.1` to 53 bits and multiplying by `3.0` lands 1 ULP above the rounded `0.3` bit pattern.',
    propertyTakeaway: 'Decimal tenths (`0.1`, `0.2`, `0.3`) repeat forever in base 2 and carry rounding residuals.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l9-3-to-bits-ulp-delta',
    microSkillId: 'kc-l9-3',
    title: 'Inspecting the 1-ULP Gap with `.to_bits()`',
    lessons: [9],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754-2019 §3.2'],
    code: `fn main() {
    let lhs: f64 = 0.1 + 0.2;
    let rhs: f64 = 0.3;
    println!("{}", lhs.to_bits() - rhs.to_bits());
}`,
    prompt: 'How many ULPs (raw bit steps) separate `0.1 + 0.2` from `0.3` in `f64`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 1', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 0', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: 16', category: 'compiles' },
      { id: 'd', label: 'Runtime panic: subtraction underflow', category: 'runtime-panic' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: '`(0.1f64 + 0.2).to_bits()` is `0x3FD3333333333334` while `(0.3f64).to_bits()` is `0x3FD3333333333333` — an exact difference of `1` ULP.',
    propertyTakeaway: '`.to_bits()` exposes the exact raw IEEE 754 integer encoding, showing `0.1 + 0.2` is 1 ULP above `0.3`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l10-1-logical-vs-arith-shift',
    microSkillId: 'kc-l10-1',
    title: 'Arithmetic Sign-Extending `>>` on `i8` vs Logical `>>` on `u8`',
    lessons: [10],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['§8.2.4'],
    code: `fn main() {
    let signed: i8 = -8;
    let unsigned: u8 = 0xF8;
    println!("{} {}", signed >> 1, unsigned >> 1);
}`,
    prompt: 'What do signed `i8` and unsigned `u8` right-shift produce for the same bit pattern `0xF8`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: -4 124', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 124 124', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: -4 -4', category: 'compiles' },
      { id: 'd', label: 'Runtime panic on shifting negative integer', category: 'runtime-panic' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Right-shifting signed `i8` performs an arithmetic shift (filling high bits with the sign bit `1`, yielding `-4`), while `u8` performs a logical shift (filling with `0`, yielding `0x7C == 124`).',
    propertyTakeaway: 'Signed `>>` sign-extends (arithmetic shift); unsigned `>>` zero-fills (logical shift).',
    source: 'curated',
  },
  {
    id: 'pred-exp-l10-2-to-bits-vs-as-u32',
    microSkillId: 'kc-l10-2',
    title: '`.to_bits()` Raw Reinterpretation vs `as u32` Value Conversion',
    lessons: [10],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'standard',
    specRefs: ['IEEE 754-2019 §3.4'],
    code: `fn main() {
    let one: f32 = 1.0;
    println!("{} {:#010X}", one as u32, one.to_bits());
}`,
    prompt: 'What is the difference between `1.0f32 as u32` and `(1.0f32).to_bits()`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 1 0x3F800000', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 1 0x00000001', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: 1065353216 0x3F800000', category: 'compiles' },
      { id: 'd', label: 'Compile error: `to_bits` returns `i32`', category: 'compile-error' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: '`1.0f32 as u32` converts the mathematical value `1.0` to integer `1`, whereas `.to_bits()` preserves the raw 32-bit IEEE 754 encoding `0x3F800000` (sign=0, E=127, T=0).',
    propertyTakeaway: '`as u32` converts numeric value; `.to_bits()` reinterprets the exact IEEE 754 bit pattern.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l10-3-from-bits-pack',
    microSkillId: 'kc-l10-3',
    title: 'Packing Sign, Biased Exponent, and Trailing Bits with `f32::from_bits`',
    lessons: [10],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754-2019 §3.4'],
    code: `fn main() {
    let bits: u32 = (1u32 << 31) | (128u32 << 23);
    println!("{}", f32::from_bits(bits));
}`,
    prompt: 'Which `f32` value is encoded by `S=1`, `E=128`, `T=0`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: -2', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: -1', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: 2', category: 'compiles' },
      { id: 'd', label: 'Compiles and prints: -4', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Sign `S=1` gives negative, biased exponent `E=128` decodes to `e = 128 - 127 = 1`, and `T=0` gives significand `1.0`, so `-1.0 * 2^1 = -2.0`.',
    propertyTakeaway: 'Shift-and-OR packs `(S << 31) | (E << 23) | T`, and `f32::from_bits` reconstructs the float.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l11-1-spec-levels',
    microSkillId: 'kc-l11-1',
    title: 'IEEE 754 Level 4 Bit-String Identity vs Level 2 Value',
    lessons: [11],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'standard',
    specRefs: ['IEEE 754-2019 §3.1'],
    code: `fn main() {
    let pos: f32 = 0.0;
    let neg: f32 = -0.0;
    println!("{} {}", pos == neg, pos.to_bits() == neg.to_bits());
}`,
    prompt: 'How do numeric value equality (Level 2) and bit-string equality (Level 4) compare for `+0.0` and `-0.0`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true false', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: true true', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: false false', category: 'compiles' },
      { id: 'd', label: 'Compiles and prints: false true', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'At Level 2 (value), `+0.0 == -0.0` is `true`; at Level 4 (bit string), `+0.0` is `0x00000000` while `-0.0` is `0x80000000`, so their bits differ.',
    propertyTakeaway: 'IEEE 754 separates mathematical equality (`+0.0 == -0.0`) from Level 4 bit-string representation.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l11-2-format-params-f64',
    microSkillId: 'kc-l11-2',
    title: 'Verifying `binary64` Parameters `(p = 53, emax = 1023)`',
    lessons: [11],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'standard',
    specRefs: ['IEEE 754-2019 §3.3'],
    code: `fn main() {
    println!("{} {} {}", f64::RADIX, f64::MANTISSA_DIGITS, f64::MAX_EXP - 1);
}`,
    prompt: 'What are the radix `b`, precision `p`, and `emax` of `f64` (`binary64`)?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 2 53 1023', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 2 52 1023', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: 2 53 1024', category: 'compiles' },
      { id: 'd', label: 'Compiles and prints: 10 53 1023', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: '`binary64` has radix `b = 2`, total significand precision `p = 53` (1 hidden bit + 52 stored trailing bits), and `emax = 1023`.',
    propertyTakeaway: '`f64` (`binary64`) has `b = 2`, `p = 53` (52 stored + 1 implicit), and `emax = 1023`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l11-3-derived-emin-qmin',
    microSkillId: 'kc-l11-3',
    title: 'Derived `emin` and Subnormal Quantum `qmin` for `binary32`',
    lessons: [11],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754-2019 §3.3'],
    code: `fn main() {
    let emax: i32 = 127;
    let p: i32 = 24;
    let emin: i32 = 1 - emax;
    let qmin: i32 = emin - (p - 1);
    println!("{emin} {qmin}");
}`,
    prompt: 'What values do `emin` and `qmin` take for IEEE 754 `binary32`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: -126 -149', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: -127 -150', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: -126 -150', category: 'compiles' },
      { id: 'd', label: 'Compiles and prints: -127 -149', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'In IEEE 754, `emin = 1 - emax = -126`, and the smallest positive subnormal quantum is `2^(emin - (p - 1)) = 2^(-149)`, so `qmin = -149`.',
    propertyTakeaway: 'For `binary32`: `emin = 1 - 127 = -126` and `qmin = -126 - 23 = -149`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l12-1-bit-partition-f32',
    microSkillId: 'kc-l12-1',
    title: 'Extracting the 8-Bit Biased Exponent Field of `f32`',
    lessons: [12],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'standard',
    specRefs: ['IEEE 754-2019 §3.4'],
    code: `fn main() {
    let bits: u32 = (4.0f32).to_bits();
    let e_field: u32 = (bits >> 23) & 0xFF;
    println!("{e_field}");
}`,
    prompt: 'What is the raw 8-bit biased exponent field `E` for `4.0f32`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 129', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 127', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: 2', category: 'compiles' },
      { id: 'd', label: 'Compiles and prints: 131', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: '`4.0 = 1.0 * 2^2`, so unbiased `e = 2`, and with bias `127` the stored 8-bit field is `E = 2 + 127 = 129`.',
    propertyTakeaway: 'For `f32`, shift right by 23 and mask `0xFF` to isolate `E = e + 127`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l12-2-biased-exp-sub-one',
    microSkillId: 'kc-l12-2',
    title: 'Decoding Biased Exponent `E < bias` for `0.25f32`',
    lessons: [12],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'standard',
    specRefs: ['IEEE 754-2019 §3.4'],
    code: `fn main() {
    let e_field: i32 = (((0.25f32).to_bits() >> 23) & 0xFF) as i32;
    let unbiased: i32 = e_field - 127;
    println!("{e_field} {unbiased}");
}`,
    prompt: 'What are the biased `E` and unbiased `e` for `0.25f32`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 125 -2', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 129 2', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: 126 -1', category: 'compiles' },
      { id: 'd', label: 'Compiles and prints: 0 -127', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: '`0.25 = 2^-2`, so unbiased `e = -2` and stored biased exponent `E = -2 + 127 = 125`.',
    propertyTakeaway: 'Normal values below `1.0` have `1 <= E < bias`, giving negative unbiased exponents `e = E - bias`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l12-3-hidden-bit-1-5',
    microSkillId: 'kc-l12-3',
    title: 'Implicit Leading Bit `d0 = 1` in `1.5f32`',
    lessons: [12],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754-2019 §3.4'],
    code: `fn main() {
    let t: u32 = (1.5f32).to_bits() & 0x007F_FFFF;
    println!("{t:#08X}");
}`,
    prompt: 'What is the 23-bit stored trailing significand `T` for `1.5f32`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 0x400000', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 0x000000', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: 0x600000', category: 'compiles' },
      { id: 'd', label: 'Compiles and prints: 0x800000', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: '`1.5 = (1 + 2^-1) * 2^0`. The leading `1` is implicit (`d0 = 1`), so only the `2^-1` bit (bit 22 = `1 << 22 = 0x400000`) is stored in `T`.',
    propertyTakeaway: 'Normal floats omit `d0 = 1`; bit 22 (`0x400000`) represents `+0.5` in the significand.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l13-1-neg-zero-recip',
    microSkillId: 'kc-l13-1',
    title: 'Observing Signed Zero via `1.0 / -0.0`',
    lessons: [13],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754-2019 §3.4'],
    code: `fn main() {
    let r_pos: f32 = 1.0 / 0.0;
    let r_neg: f32 = 1.0 / -0.0;
    println!("{} {}", r_pos.is_sign_positive(), r_neg.is_sign_negative());
}`,
    prompt: 'Does dividing `1.0` by `-0.0` preserve the sign bit?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true true', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: true false', category: 'compiles' },
      { id: 'c', label: 'Runtime panic: float division by zero', category: 'runtime-panic' },
      { id: 'd', label: 'Compiles and prints: false true', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Floating-point division by zero never panics in IEEE 754: `1.0 / +0.0 == +inf` and `1.0 / -0.0 == -inf`, making signed zero observable.',
    propertyTakeaway: 'Signed zeros distinguish branch cuts: `1.0 / +0.0 = +inf` while `1.0 / -0.0 = -inf`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l13-2-subnormal-d0-zero',
    microSkillId: 'kc-l13-2',
    title: 'Smallest Positive `f32` Subnormal (`E=0, T=1`)',
    lessons: [13],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754-2019 §3.4'],
    code: `fn main() {
    let tiny: f32 = f32::from_bits(0x0000_0001);
    println!("{} {}", tiny.is_subnormal(), tiny > 0.0);
}`,
    prompt: 'How does `f32::from_bits(1)` classify?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true true', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: false false (flushes to zero)', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: false true (normal float)', category: 'compiles' },
      { id: 'd', label: 'Compiles and prints: true false', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'When `E = 0` and `T != 0`, the value is a non-zero subnormal (`d0 = 0`, exponent fixed at `emin = -126`). `0x0000_0001` is `2^-149 > 0.0`.',
    propertyTakeaway: '`E = 0, T != 0` encodes subnormals with hidden bit `d0 = 0` and fixed exponent `emin`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l13-3-subnormal-to-normal-ulp',
    microSkillId: 'kc-l13-3',
    title: 'Continuous 1-ULP Bridge Across Subnormal-to-Normal Boundary',
    lessons: [13],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754-2019 §3.4'],
    code: `fn main() {
    let max_sub: f32 = f32::from_bits(0x007F_FFFF);
    let min_norm: f32 = f32::from_bits(0x0080_0000);
    let step: f32 = f32::from_bits(0x0000_0001);
    println!("{}", max_sub + step == min_norm);
}`,
    prompt: 'Does adding one subnormal ULP (`0x1`) to `max_sub` (`0x007FFFFF`) land exactly on `min_norm` (`0x00800000`)?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: false (exponent jump leaves a gap)', category: 'compiles' },
      { id: 'c', label: 'Runtime panic: subnormal overflow', category: 'runtime-panic' },
      { id: 'd', label: 'Compiles and prints: 0', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Because subnormals share `emin = -126` with the lowest normal binade (`E = 1`), the spacing is seamless: `(1 - 2^-23)*2^-126 + 2^-149 == 1.0 * 2^-126 == min_norm`.',
    propertyTakeaway: 'Subnormals keep `e = emin` (not `emin - 1`) so the transition from `0x007FFFFF` to `0x00800000` is exactly 1 ULP.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l14-1-all-ones-inf-vs-nan',
    microSkillId: 'kc-l14-1',
    title: 'Separating `±Infinity` (`T=0`) from `NaN` (`T!=0`) When `E = 0xFF`',
    lessons: [14],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'standard',
    specRefs: ['IEEE 754-2019 §3.4'],
    code: `fn main() {
    let a: f32 = f32::from_bits(0xFF80_0000);
    let b: f32 = f32::from_bits(0xFF80_0001);
    println!("{} {}", a.is_infinite(), b.is_nan());
}`,
    prompt: 'Both bit patterns have `S=1` and `E=0xFF`. How do `a` and `b` classify?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true true', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: true false', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: false true', category: 'compiles' },
      { id: 'd', label: 'Compiles and prints: false false', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'When `E = 0xFF` (all ones), `T == 0` encodes `±Infinity` (`0xFF80_0000` is `-inf`), while ANY non-zero `T` (`0xFF80_0001`) encodes `NaN`.',
    propertyTakeaway: 'At `E = all 1s`, `T == 0` is Infinity and `T != 0` is NaN.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l14-2-qnan-vs-snan-bit',
    microSkillId: 'kc-l14-2',
    title: 'Quiet NaN (`d1 = 1`) vs Signaling NaN (`d1 = 0`) Bit Layout',
    lessons: [14],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754-2019 §6.2.1'],
    code: `fn main() {
    let qnan_bits: u32 = 0x7FC0_0000;
    let snan_bits: u32 = 0x7F80_0001;
    let q_bit_mask: u32 = 1u32 << 22;
    println!("{} {}", (qnan_bits & q_bit_mask) != 0, (snan_bits & q_bit_mask) != 0);
}`,
    prompt: 'Which pattern has the IEEE 754 quiet bit (`d1`, bit 22 in `f32`) set?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true false', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: false true', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: true true', category: 'compiles' },
      { id: 'd', label: 'Compiles and prints: false false', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'In binary32, bit 22 (`0x0040_0000`) is the quiet bit `d1`: `0x7FC0_0000` sets bit 22 (quiet NaN), whereas `0x7F80_0001` leaves bit 22 clear with non-zero payload (signaling NaN).',
    propertyTakeaway: 'Bit 22 (`1 << 22`) distinguishes quiet NaN (`1`) from signaling NaN (`0` with non-zero payload).',
    source: 'curated',
  },
  {
    id: 'pred-exp-l14-3-binary-cohort-uniqueness',
    microSkillId: 'kc-l14-3',
    title: 'Unique Canonical Bit Encodings for Non-Zero Binary Floats',
    lessons: [14],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754-2019 §3.5.1'],
    code: `fn main() {
    let a: f64 = 1.0;
    let b: f64 = 1.000;
    let c: f64 = 2.0 * 0.5;
    println!("{}", a.to_bits() == b.to_bits() && b.to_bits() == c.to_bits());
}`,
    prompt: 'Do `1.0`, `1.000`, and `2.0 * 0.5` share the exact same canonical `binary64` bit pattern?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: false (trailing decimal zeros change the cohort)', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: false (`2.0 * 0.5` keeps exponent 1)', category: 'compiles' },
      { id: 'd', label: 'Compile error: `1.000` is invalid Rust syntax', category: 'compile-error' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Unlike IEEE 754 decimal formats (which have multi-member cohorts like `1.0` vs `1.000`), normalized binary formats have a single canonical bit encoding per non-zero finite value.',
    propertyTakeaway: 'Every non-zero finite binary float has a unique canonical cohort of size 1 (only zero has `+0.0`/`-0.0`).',
    source: 'curated',
  },
];
