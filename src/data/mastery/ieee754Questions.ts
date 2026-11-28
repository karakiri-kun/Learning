import type { PredictQuestion } from '../../types/workbench.ts';

export const IEEE754_PREDICT_QUESTIONS: PredictQuestion[] = [
  {
    id: 'pred-ieee754-f32-precision-cliff',
    title: 'The `binary32` (`p = 24`) Integer Significand Cliff at `2^24 + 1`',
    lessons: [9],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754 §3.3', 'Table 3.2'],
    code: `fn main() {
    let base: f32 = 16_777_216.0_f32;
    let plus_one: f32 = 16_777_217.0_f32;
    println!("{:?}", base == plus_one);
}`,
    prompt:
      'In IEEE 754 Table 3.2, `binary32` (`f32`) has `p = 24` bits of significand precision (`2^24 = 16,777,216`). What does `base == plus_one` print?',
    choices: [
      {
        id: 'a',
        label:
          'Compiles and prints: true (at e = 24 the quantum step is 2^1 = 2, so 16_777_217.0_f32 rounds to 16_777_216.0_f32)',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compiles and prints: false (both integers are distinct in f32)',
        category: 'compiles',
      },
      {
        id: 'c',
        label: 'Compile error: float literal exceeds exact f32 integer range',
        category: 'compile-error',
      },
      {
        id: 'd',
        label: 'Compiles, then panics at runtime on floating-point precision loss',
        category: 'runtime-panic',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Per IEEE Std 754-2019 §3.3 (Table 3.2), `binary32` (`f32`) has precision `p = 24`, meaning the integer significand `c` satisfies `0 <= c < 2^24 = 16,777,216`. At `16,777,216.0_f32` (`e = 24`), the quantum exponent is `q = e - (p - 1) = 1`, so adjacent representable floats are spaced by `2^1 = 2` and `16,777,217.0_f32` rounds to even (`16,777,216.0_f32`).',
    propertyTakeaway:
      '`binary32` (`f32`, `p = 24`) represents all integers up to `2^24 = 16,777,216` exactly, but `2^24 + 1` rounds to `2^24` because the quantum step `2^q` doubles to `2`.',
    source: 'curated',
  },
  {
    id: 'pred-ieee754-binary32-pack-bits',
    title: 'Implicit Leading Bit `d0 = 1` When Packing `binary32` `(S, E, T)`',
    lessons: [10],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'standard',
    specRefs: ['IEEE 754 §3.4(c)', 'Table 3.5'],
    code: `fn main() {
    let s: u32 = 1;
    let e: u32 = 128;
    let t: u32 = 1u32 << 22;
    let val: f32 = f32::from_bits((s << 31) | (e << 23) | t);
    println!("{:?}", val);
}`,
    prompt:
      'Given `S = 1`, `E = 128` (`bias = 127`), and `T = 1 << 22` (`d1 = 1`), what value does `f32::from_bits` reconstruct?',
    choices: [
      {
        id: 'a',
        label: 'Compiles and prints: -3.0 ((-1)^1 * 2^(128 - 127) * (1 + 0.5) = -3.0)',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compiles and prints: -1.0 (without an implicit leading 1 bit: -1 * 2^1 * 0.5)',
        category: 'compiles',
      },
      {
        id: 'c',
        label: 'Compiles and prints: -1.5 (forgetting exponent e = 128 - 127 = 1)',
        category: 'compiles',
      },
      {
        id: 'd',
        label: 'Compile error: f32::from_bits requires an i32 argument',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Per IEEE Std 754-2019 §3.4(c), normal `binary32` numbers (`1 <= E <= 254`) have unbiased exponent `e = E - 127 = 1`, implicit leading bit `d0 = 1`, and fractional significand `T * 2^-23 = 0.5`. Therefore `v = (-1)^1 * 2^1 * (1 + 0.5) = -3.0`.',
    propertyTakeaway:
      'Normal IEEE 754 binary floats (`1 <= E <= 2^w - 2`) always include the implicit leading `d0 = 1` bit: `v = (-1)^S * 2^(E - bias) * (1 + 2^(1-p) * T)`.',
    source: 'curated',
  },
  {
    id: 'pred-ieee754-signed-zero-bits-recip',
    title: 'Signed Zeros `+0.0` vs `-0.0`: Value `==` vs `.to_bits()`',
    lessons: [11],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754 §3.3', 'IEEE 754 §3.4(e)'],
    code: `fn main() {
    let pos_z: f32 = 0.0_f32;
    let neg_z: f32 = -0.0_f32;
    println!("{:?} {:?}", pos_z == neg_z, pos_z.to_bits() == neg_z.to_bits());
}`,
    prompt: 'How do `pos_z == neg_z` and `pos_z.to_bits() == neg_z.to_bits()` evaluate?',
    choices: [
      {
        id: 'a',
        label:
          'Compiles and prints: true false (equal as Level 2 numbers, but 0x0000_0000 != 0x8000_0000 at Level 4)',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compiles and prints: true true (-0.0 and +0.0 share the exact same 32-bit pattern)',
        category: 'compiles',
      },
      {
        id: 'c',
        label: 'Compiles and prints: false false (-0.0 is strictly less than +0.0)',
        category: 'compiles',
      },
      {
        id: 'd',
        label: 'Compile error: unary `-` cannot be applied to 0.0_f32',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'In IEEE Std 754-2019 §3.3 & §3.4(e), `+0.0` (`S = 0, E = 0, T = 0` -> `0x0000_0000`) and `-0.0` (`S = 1, E = 0, T = 0` -> `0x8000_0000`) have distinct Level 3 representations and Level 4 bit strings, even though the `==` comparison operator evaluates `-0.0 == +0.0` to `true`.',
    propertyTakeaway:
      '`-0.0 == +0.0` is `true`, but their bit encodings (`0x8000_0000` vs `0x0000_0000`) and reciprocals (`1.0 / -0.0 == -inf` vs `+inf`) differ.',
    source: 'curated',
  },
  {
    id: 'pred-ieee754-nan-self-equality-bits',
    title: 'Quiet NaN (`E = 255, d1 = 1`): `nan == nan` vs `nan.to_bits() == nan.to_bits()`',
    lessons: [12],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754 §3.4(b)', '§8.2.8'],
    code: `fn main() {
    let qnan: f32 = f32::from_bits(0x7fc0_002a);
    println!("{:?} {:?}", qnan == qnan, qnan.to_bits() == qnan.to_bits());
}`,
    prompt:
      '`0x7fc0_002a` has `E = 255`, `d1 = 1` (quiet NaN), and payload `42`. What does this snippet print?',
    choices: [
      {
        id: 'a',
        label:
          'Compiles and prints: false true (NaN is never equal to itself via ==, but its u32 bit string equals itself)',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compiles and prints: true true (identical NaN bit patterns compare equal with ==)',
        category: 'compiles',
      },
      {
        id: 'c',
        label: 'Compiles, then panics at runtime when comparing a NaN value',
        category: 'runtime-panic',
      },
      {
        id: 'd',
        label: 'Compiles and prints: false false',
        category: 'compiles',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Per IEEE Std 754-2019 §3.4(b) and Clause 5, any datum with `E = 2^w - 1` (`255`) and `T != 0` is `NaN`. At the floating-point comparison level, `NaN == NaN` is always `false` (and `NaN != NaN` is `true`), even when the underlying Level 4 `u32` bit pattern `0x7fc0_002a` is identical.',
    propertyTakeaway:
      'Every IEEE 754 `NaN` (`E = 2^w - 1, T != 0`) evaluates `nan == nan` to `false` and `nan != nan` to `true`, even if their bit payloads match.',
    source: 'curated',
  },
  {
    id: 'pred-ieee754-subnormal-bridge-min-positive',
    title: 'Stepping 1 Bit Above Largest Subnormal `0x007F_FFFF`',
    lessons: [10, 11],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'spec-deep-dive',
    specRefs: ['IEEE 754 §3.4(c)', 'IEEE 754 §3.4(d)'],
    code: `fn main() {
    let largest_sub_bits: u32 = 0x007f_ffff;
    let next_float: f32 = f32::from_bits(largest_sub_bits + 1);
    println!("{:?}", next_float == f32::MIN_POSITIVE);
}`,
    prompt:
      '`0x007f_ffff` has `E = 0` and all 23 trailing significand bits set to `1`. Adding `1` to its `u32` bit representation produces `0x0080_0000` (`E = 1, T = 0`). What does this print?',
    choices: [
      {
        id: 'a',
        label:
          'Compiles and prints: true (0x0080_0000 is E = 1, T = 0, d0 = 1 => 2^-126 == f32::MIN_POSITIVE)',
        category: 'compiles',
      },
      {
        id: 'b',
        label:
          'Compiles and prints: false (there is a gap between the largest subnormal and f32::MIN_POSITIVE)',
        category: 'compiles',
      },
      {
        id: 'c',
        label: 'Compiles, then panics at runtime on mantissa carry overflow into the exponent field',
        category: 'runtime-panic',
      },
      {
        id: 'd',
        label: 'Compile error: f32::MIN_POSITIVE is an integer u32 constant',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'This is the crown jewel of IEEE 754 §3.4(c)–(d): because subnormals (`E = 0`) use fixed exponent `emin = -126` with implicit leading bit `d0 = 0`, `0x007F_FFFF` equals `(1 - 2^-23) * 2^-126`. Adding `1` to the raw `u32` integer carries straight into the biased exponent (`0x0080_0000`: `E = 1, T = 0`), which turns on the implicit leading bit `d0 = 1` for `1.0 * 2^-126 == f32::MIN_POSITIVE`!',
    propertyTakeaway:
      'Because `E = 0` clamps the exponent to `emin = 1 - emax` (`-126`) and sets `d0 = 0`, integer increment on raw `u32` bits steps seamlessly from the largest subnormal (`0x007F_FFFF`) to the smallest normal (`0x0080_0000 = f32::MIN_POSITIVE`).',
    source: 'curated',
  },
  {
    id: 'pred-ieee754-saturating-inf-nan-casts',
    title: 'Rust `as` Casts on IEEE 754 `+Infinity`, `-Infinity`, and `qNaN`',
    lessons: [6, 12],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'spec-deep-dive',
    specRefs: ['§8.2.15', 'IEEE 754 §3.4(a)–(b)'],
    code: `fn main() {
    let pos_inf: f32 = f32::from_bits(0x7f80_0000);
    let neg_inf: f32 = f32::from_bits(0xff80_0000);
    let qnan: f32 = f32::from_bits(0x7fc0_0001);
    let summary: (u8, i8, i32) = (pos_inf as u8, neg_inf as i8, qnan as i32);
    println!("{:?}", summary);
}`,
    prompt:
      'How does Rust Reference §8.2.15 convert IEEE 754 `+Infinity` (`0x7f80_0000`), `-Infinity` (`0xff80_0000`), and `qNaN` (`0x7fc0_0001`) via `as` casts?',
    choices: [
      {
        id: 'a',
        label:
          'Compiles and prints: (255, -128, 0) (+inf saturates to MAX, -inf saturates to MIN, NaN maps to 0)',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compiles, then panics at runtime when casting Infinity or NaN to an integer',
        category: 'runtime-panic',
      },
      {
        id: 'c',
        label: 'Compiles and prints: (0, 0, 1) (truncating low bits of the IEEE 754 encoding)',
        category: 'compiles',
      },
      {
        id: 'd',
        label: 'Compile error: cannot cast non-finite floats to integer types',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Rust Reference §8.2.15 defines float-to-integer `as` casts deterministically for all IEEE 754 §3.4 special encodings: `+Infinity` saturates to the target integer type\'s `MAX` (`255` for `u8`), `-Infinity` saturates to the target integer type\'s `MIN` (`-128` for `i8`), and any `NaN` maps to `0`.',
    propertyTakeaway:
      'In Rust (§8.2.15), float-to-integer `as` casts saturate `+inf` to `MAX`, saturate `-inf` to `MIN`, and convert any `NaN` to `0`.',
    source: 'curated',
  },
  {
    id: 'pred-ieee754-to-bits-type-strictness',
    title: '`f64::to_bits()` Return Width vs `u32` Annotation',
    lessons: [2, 10],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'standard',
    specRefs: ['IEEE 754 §3.6 Table 3.5', '§10.1.2'],
    code: `fn main() {
    let x: f64 = 1.0_f64;
    let raw: u32 = x.to_bits();
    println!("{:?}", raw);
}`,
    prompt:
      '`x` has type `f64` (`binary64`, storage width `k = 64` bits). What happens when assigning `x.to_bits()` to `let raw: u32`?',
    choices: [
      {
        id: 'a',
        label:
          'Compile error (E0308): expected `u32`, found `u64` (`f64::to_bits()` returns a 64-bit `u64`)',
        category: 'compile-error',
      },
      {
        id: 'b',
        label: 'Compiles and prints: 1065353216 (automatically downcasts to binary32 bits)',
        category: 'compiles',
      },
      {
        id: 'c',
        label: 'Compiles and prints: 0 (truncates the lower 32 bits of the 64-bit float)',
        category: 'compiles',
      },
      {
        id: 'd',
        label: 'Runtime panic: 64-bit float bit pattern does not fit in u32',
        category: 'runtime-panic',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compile-error',
    explanation:
      'In IEEE Std 754-2019 Table 3.5, `binary64` (`f64`) has storage width `k = 64` bits (`1 + 11 + 52`), so `f64::to_bits()` returns `u64` (whereas `f32::to_bits()` returns `u32`). Rust rejects assigning `u64` to `let raw: u32` with `E0308`.',
    propertyTakeaway:
      '`f32::to_bits()` returns `u32` (`k = 32`) and `f64::to_bits()` returns `u64` (`k = 64`); their bit-string widths never implicitly convert.',
    source: 'curated',
  },
  {
    id: 'pred-ieee754-snan-vs-qnan-d1-bit',
    title: 'Distinguishing `sNaN` (`d1 = 0, T != 0`) from `qNaN` (`d1 = 1`) in `binary32`',
    lessons: [8, 10, 12],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'spec-deep-dive',
    specRefs: ['IEEE 754 §3.4(b)', '§8.2.9'],
    code: `fn main() {
    let bits: u32 = 0x7f80_0001;
    let exp_all_ones: bool = ((bits >> 23) & 0xff) == 255;
    let trailing_t: u32 = bits & 0x7f_ffff;
    let d1_bit: u32 = (bits >> 22) & 1;
    let is_snan: bool = exp_all_ones && (trailing_t != 0) && (d1_bit == 0);
    println!("{:?} {:?}", is_snan, d1_bit);
}`,
    prompt:
      'According to IEEE Std 754-2019 §3.4(b), what does `bits = 0x7f80_0001` encode, and what does this program print?',
    choices: [
      {
        id: 'a',
        label:
          'Compiles and prints: true 0 (E = 255, T = 1 != 0, and top trailing bit d1 = 0 encodes a signaling sNaN)',
        category: 'compiles',
      },
      {
        id: 'b',
        label:
          'Compiles and prints: false 1 (0x7f80_0001 is a quiet qNaN with d1 = 1)',
        category: 'compiles',
      },
      {
        id: 'c',
        label:
          'Compiles and prints: false 0 (0x7f80_0001 is +Infinity because bit 22 is 0)',
        category: 'compiles',
      },
      {
        id: 'd',
        label: 'Compiles, then panics at runtime when inspecting sNaN integer bits',
        category: 'runtime-panic',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'In IEEE Std 754-2019 §3.4(b), when `E = 2^w - 1 = 255` (`0x7f80_0000`), any non-zero trailing significand `T != 0` is a `NaN`. Bit 22 (`d1`, the most-significant bit of `T`) is `0` in `0x7f80_0001` while the lowest bit is `1`, making it a signaling NaN (`sNaN`) with payload `1`.',
    propertyTakeaway:
      'When `E = 2^w - 1` and `T != 0`, the top bit `d1` of `T` (`(bits >> 22) & 1` in `binary32`) is `1` for quiet `qNaN` and `0` for signaling `sNaN` (with at least one remaining payload bit non-zero).',
    source: 'curated',
  },
];
