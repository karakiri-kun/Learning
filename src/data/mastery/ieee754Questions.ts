import type { PredictQuestion } from '../../types/workbench.ts';

export const IEEE754_PREDICT_QUESTIONS: PredictQuestion[] = [
  {
    id: 'pred-ieee754-prelim-binary-fractions',
    title: 'Exact Powers-of-Two Fractions (`0.5 + 0.25 + 0.125`) vs `0.1 + 0.2`',
    lessons: [9],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'standard',
    specRefs: ['Prelim 1 · Binary & Scientific Notation'],
    code: `fn main() {
    let bin_ok: bool = (0.5_f64 + 0.25_f64 + 0.125_f64) == 0.875_f64;
    let dec_ok: bool = (0.1_f64 + 0.2_f64) == 0.3_f64;
    println!("{:?} {:?}", bin_ok, dec_ok);
}`,
    prompt:
      'Both lines add decimals in `f64`, but the first uses powers of two (`1/2 + 1/4 + 1/8`) and the second uses tenths (`1/10 + 2/10`). What prints?',
    choices: [
      {
        id: 'a',
        label:
          'Compiles and prints: true false (1/2, 1/4, and 1/8 terminate cleanly in base 2, while 1/10 repeats and rounds)',
        category: 'compiles',
      },
      {
        id: 'b',
        label:
          'Compiles and prints: true true (64-bit f64 keeps enough digits so both decimal sums compare equal)',
        category: 'compiles',
      },
      {
        id: 'c',
        label:
          'Compiles and prints: false false (every fractional floating-point addition loses precision under ==)',
        category: 'compiles',
      },
      {
        id: 'd',
        label:
          'Compile error: Rust forbids comparing f64 values directly with the == operator',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'In base 2, `0.5 = 2^-1`, `0.25 = 2^-2`, and `0.125 = 2^-3` are exact binary fractions (`0.111_2 = 0.875`), so `bin_ok` is `true`. By contrast, `1/10` repeats forever in binary (just like `1/3` repeats in base 10), so rounding makes `0.1_f64 + 0.2_f64 != 0.3_f64`.',
    propertyTakeaway:
      'Fractions built from powers of 2 (`1/2, 1/4, 1/8...`) are exact in binary floats, while `0.1` repeats infinitely and must round.',
    source: 'curated',
  },
  {
    id: 'pred-ieee754-prelim-pack-unpack-bits',
    title: 'Packing Two 4-Bit Fields (`<<`, `|`) & Peeking at Float Sign Bit (`.to_bits()`)',
    lessons: [10],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'standard',
    specRefs: ['Prelim 2 · Bitwise Tools & .to_bits()'],
    code: `fn main() {
    let packed: u8 = (0b1010_u8 << 4) | 0b0110_u8;
    let low: u8 = packed & 0x0f;
    let sign: u32 = (-2.5_f32).to_bits() >> 31;
    println!("{:?} {:?}", low, sign);
}`,
    prompt:
      '`packed` glues `0b1010` (high 4 bits) and `0b0110` (low 4 bits), `& 0x0f` masks the bottom 4 bits, and `(-2.5_f32).to_bits() >> 31` reads bit 31. What prints?',
    choices: [
      {
        id: 'a',
        label:
          'Compiles and prints: 10 0 (packed & 0x0f extracts the upper nibble and >> 31 clears the sign bit)',
        category: 'compiles',
      },
      {
        id: 'b',
        label:
          'Compile error (E0369): bitwise right shift >> cannot be applied to the result of .to_bits()',
        category: 'compile-error',
      },
      {
        id: 'c',
        label:
          'Compiles and prints: 6 1 (0x0f keeps the lower 4 bits 0b0110 = 6, and bit 31 of -2.5_f32 is 1)',
        category: 'compiles',
      },
      {
        id: 'd',
        label:
          'Compiles and prints: 6 2 (>> 31 shifts the integer part -2 without inspecting raw float bits)',
        category: 'compiles',
      },
    ],
    correctChoiceId: 'c',
    expectedOutcome: 'compiles',
    explanation:
      'Bitwise `& 0x0f` (`0b0000_1111`) masks out the upper 4 bits and keeps the lower 4 bits `0b0110` (`6`). Calling `.to_bits()` on `-2.5_f32` returns its raw `u32` IEEE 754 bit pattern, and `>> 31` slides the top sign bit (`1` for negative) down to position 0.',
    propertyTakeaway:
      'Use `<<` and `|` to pack fields, `>>` and `& mask` to slice them back out, and `.to_bits()` to X-ray a float into an integer before shifting.',
    source: 'curated',
  },
  {
    id: 'pred-ieee754-f32-precision-cliff',
    title: 'The `binary32` (`p = 24`) Integer Significand Cliff at `2^24 + 1`',
    lessons: [11],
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
          'Compiles and prints: false (both integers remain distinct below 2^31 in 32-bit binary32)',
        category: 'compiles',
      },
      {
        id: 'b',
        label:
          'Compiles and prints: true (at e = 24 the quantum step is 2^1 = 2, so 16_777_217.0 rounds to 16_777_216.0)',
        category: 'compiles',
      },
      {
        id: 'c',
        label:
          'Compile error: float literal 16_777_217.0_f32 exceeds the exact 24-bit f32 significand range',
        category: 'compile-error',
      },
      {
        id: 'd',
        label:
          'Compiles, then panics at runtime when an f32 literal loses integer least-significant-bit precision',
        category: 'runtime-panic',
      },
    ],
    correctChoiceId: 'b',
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
    lessons: [10, 12],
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
        label: 'Compiles and prints: -1.0 (using raw fraction 0.5 without an implicit leading 1 bit: -1 * 2^1 * 0.5)',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compiles and prints: -1.5 (including the implicit leading 1 bit at unscaled exponent 2^0)',
        category: 'compiles',
      },
      {
        id: 'c',
        label: 'Compiles and prints: -3.0 (applying (-1)^1 * 2^(128 - 127) * (1 + 0.5) = -3.0)',
        category: 'compiles',
      },
      {
        id: 'd',
        label: 'Compile error (E0308): f32::from_bits expects a signed i32 bit pattern rather than u32',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'c',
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
    lessons: [13],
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
          'Compiles and prints: true false (equal under == comparison, but 0x0000_0000 != 0x8000_0000 in u32 bits)',
        category: 'compiles',
      },
      {
        id: 'b',
        label:
          'Compiles and prints: true true (rustc canonicalizes -0.0_f32 to 0x0000_0000 at compile time)',
        category: 'compiles',
      },
      {
        id: 'c',
        label:
          'Compiles and prints: false false (sign bit S = 1 makes -0.0_f32 compare distinct from +0.0_f32)',
        category: 'compiles',
      },
      {
        id: 'd',
        label:
          'Compile error: unary negation operator `-` cannot be applied to a zero floating-point literal',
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
    lessons: [14],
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
          'Compiles and prints: true true (two NaNs constructed from the exact same payload 42 compare equal)',
        category: 'compiles',
      },
      {
        id: 'b',
        label:
          'Compiles and prints: false false (both float equality and .to_bits() return false on any NaN payload)',
        category: 'compiles',
      },
      {
        id: 'c',
        label:
          'Compiles, then panics at runtime when evaluating `==` on an unordered IEEE 754 NaN datum',
        category: 'runtime-panic',
      },
      {
        id: 'd',
        label:
          'Compiles and prints: false true (NaN is unordered under float ==, while its u32 bit string equals itself)',
        category: 'compiles',
      },
    ],
    correctChoiceId: 'd',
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
    lessons: [12, 13],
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
          'Compiles and prints: false (0x0080_0000 decodes to 0.0_f32 because trailing significand T is all zeros)',
        category: 'compiles',
      },
      {
        id: 'b',
        label:
          'Compiles, then panics at runtime when significand carry overflows into the 8-bit biased exponent field',
        category: 'runtime-panic',
      },
      {
        id: 'c',
        label:
          'Compiles and prints: true (0x0080_0000 is E = 1, T = 0, d0 = 1 => 2^-126 == f32::MIN_POSITIVE)',
        category: 'compiles',
      },
      {
        id: 'd',
        label:
          'Compile error (E0308): f32::MIN_POSITIVE is a raw u32 bit mask rather than an f32 value',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'c',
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
    lessons: [6, 14],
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
          'Compiles, then panics at runtime when casting non-finite IEEE 754 Infinity or NaN to integers',
        category: 'runtime-panic',
      },
      {
        id: 'b',
        label:
          'Compiles and prints: (255, -128, 0) (+inf saturates to MAX, -inf saturates to MIN, NaN maps to 0)',
        category: 'compiles',
      },
      {
        id: 'c',
        label:
          'Compiles and prints: (0, 0, 1) (extracting the low integer payload bits from each IEEE 754 encoding)',
        category: 'compiles',
      },
      {
        id: 'd',
        label:
          'Compile error: `as` casts from f32 to integer types require finite floating-point operands',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'b',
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
    lessons: [2, 10, 12],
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
        label:
          'Compiles and prints: 1065353216 (implicitly re-encodes 1.0_f64 into binary32 0x3f80_0000)',
        category: 'compiles',
      },
      {
        id: 'c',
        label:
          'Compiles and prints: 0 (truncates the upper 32 bits and returns the lower 32 significand bits)',
        category: 'compiles',
      },
      {
        id: 'd',
        label:
          'Compiles, then panics at runtime because a 64-bit IEEE 754 bit string overflows `u32::MAX`',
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
    lessons: [8, 12, 14],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'spec-deep-dive',
    specRefs: ['IEEE 754 §3.4(b)', 'IEEE 754 §6.2.1'],
    code: `fn main() {
    let bits: u32 = 0x7f80_0001;
    let exp_all_ones: bool = ((bits >> 23) & 0xff) == 255;
    let trailing_t: u32 = bits & 0x7f_ffff;
    let d1_bit: u32 = (bits >> 22) & 1;
    let is_snan: bool = exp_all_ones && (trailing_t != 0) && (d1_bit == 0);
    println!("{:?} {:?}", is_snan, d1_bit);
}`,
    prompt:
      'According to IEEE Std 754-2019 §3.4(b) and the §6.2.1 preferred convention, what does `bits = 0x7f80_0001` encode, and what does this program print?',
    choices: [
      {
        id: 'a',
        label:
          'Compiles and prints: false 1 (0x7f80_0001 sets top trailing bit d1 = 1 for a quiet qNaN)',
        category: 'compiles',
      },
      {
        id: 'b',
        label:
          'Compiles and prints: false 0 (0x7f80_0001 decodes as +Infinity because bit 22 is zero)',
        category: 'compiles',
      },
      {
        id: 'c',
        label:
          'Compiles, then panics at runtime when masking the raw u32 bit pattern of a signaling sNaN',
        category: 'runtime-panic',
      },
      {
        id: 'd',
        label:
          'Compiles and prints: true 0 (E = 255, T = 1 != 0, and top trailing bit d1 = 0 encodes sNaN)',
        category: 'compiles',
      },
    ],
    correctChoiceId: 'd',
    expectedOutcome: 'compiles',
    explanation:
      'In IEEE Std 754-2019 §3.4(b) & §6.2.1, when `E = 2^w - 1 = 255` (`0x7f80_0000`), any non-zero trailing significand `T != 0` is a `NaN`. Under the §6.2.1 preferred convention (x86_64, ARM64, RISC-V), bit 22 (`d1`, the most-significant bit of `T`) is `0` in `0x7f80_0001` while the lowest bit is `1`, making it a signaling NaN (`sNaN`) with payload `1`.',
    propertyTakeaway:
      'When `E = 2^w - 1` and `T != 0`, the top bit `d1` of `T` (`(bits >> 22) & 1` in `binary32`) is `1` for quiet `qNaN` and `0` for signaling `sNaN` under IEEE 754-2019 §6.2.1 (with at least one remaining payload bit non-zero).',
    source: 'curated',
  },
];
