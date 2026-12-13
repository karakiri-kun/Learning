import type { LessonSpec } from '../../types/workbench.ts';

export const IEEE754_LESSONS: LessonSpec[] = [
  {
    id: 11,
    slug: 'ieee-levels',
    contentRevision: 2,
    shortLabel: 'IEEE 754 Levels & Precision',
    title: 'IEEE 754-2019 Levels, Radix & Precision (p, emax, emin)',
    track: 'ieee-754',
    primarySkill: 'ieee754-formats-bits',
    secondarySkills: ['numeric-overflow-casts'],
    sections: ['IEEE 754 §3.1', 'IEEE 754 §3.2', 'IEEE 754 §3.3'],
    summary:
      'Building directly on Lessons 9–10, see how IEEE Std 754-2019 Clause 3 formalizes binary scientific notation into 4 specification levels, radix b, significand precision p, and exponent bounds (emax, emin = 1 - emax)—and why 2^24 + 1 hits the f32 precision cliff.',
    everydayAnalogy:
      'Think of a floating-point format like a scientific odometer with a fixed number of digit wheels (p) and a power-of-two multiplier dial (e): once the digit wheels fill up at 2^p, adding +1 in the least-significant place cannot click a new wheel unless you upgrade from a 24-wheel f32 odometer to a 53-wheel f64 odometer.',
    syntaxBreakdownTitle: 'Decode IEEE 754 §3.2–§3.3 Format Parameters in Rust',
    syntaxBreakdown: [
      {
        code: '(-1)^s * b^e * m   ==   (-1)^s * b^q * c',
        label: 'Scientific (m) vs. Integer Significand (c) (§3.3)',
        meaning:
          'Every finite floating-point number has two equivalent mathematical views: scientific significand 1 <= m < b with exponent emin <= e <= emax, or integer significand 0 <= c < b^p with quantum exponent q = e - (p - 1) so m = c * b^(1 - p).',
      },
      {
        code: 'f32 (binary32): b = 2, p = 24, emax = +127, emin = -126',
        label: 'binary32 Basic Format Parameters (Table 3.2)',
        meaning:
          'Rust f32 is IEEE 754 binary32: 24 bits of significand precision (c < 2^24 = 16_777_216) and unbiased exponent range -126..=+127 (emin = 1 - emax).',
      },
      {
        code: 'f64 (binary64): b = 2, p = 53, emax = +1023, emin = -1022',
        label: 'binary64 Basic Format Parameters (Table 3.2)',
        meaning:
          'Rust f64 is IEEE 754 binary64: 53 bits of significand precision (c < 2^53 = 9_007_199_254_740_992) and unbiased exponent range -1022..=+1023.',
      },
      {
        code: '0.1_f64 + 0.2_f64 == 0.3_f64  // false',
        label: 'Level 1 -> Level 2 Radix-2 Rounding (§3.2)',
        meaning:
          'In radix b = 2, only dyadic rationals (denominator 2^k, like 0.5 + 0.25 = 0.75) have terminating significands. 1/10 is an infinite repeating binary fraction, so Level 1 -> Level 2 rounding introduces a 1-quantum residual.',
      },
      {
        code: '16_777_216.0_f32 == 16_777_217.0_f32  // true!',
        label: 'The 2^p + 1 Significand Precision Cliff (§3.3)',
        meaning:
          'At 2^24 = 16_777_216, a binary32 normal number has e = 24 and ULP (Unit in the Last Place — gap to the next float) = 2^(24 - 23) = 2. Because 2^24 + 1 sits halfway between two floats, roundTiesToEven (halfway ties round to the neighbor whose last bit is 0/even) rounds 16_777_217.0_f32 back to 16_777_216.0_f32.',
      },
    ],
    howToCode: [
      'Use explicit _f32 or _f64 suffixes (or : f32 / : f64 annotations) when testing precision boundaries between binary32 (p = 24) and binary64 (p = 53).',
      'Compute format invariants in integer variables: let emin: i32 = 1 - emax; and let q_min_normal: i32 = emin - (p - 1);.',
      'Compare dyadic fractions (denominators 2, 4, 8, 16...) against non-dyadic decimal fractions (0.1, 0.2, 0.3) to observe Level 1 -> Level 2 rounding directly.',
    ],
    compilerMentalModel:
      'IEEE 754-2019 §3.2 separates abstract mathematical numbers (Level 1) from finite-precision floating-point data (Level 2), (sign, exponent, significand) triples (Level 3), and bit strings (Level 4). When rustc parses a decimal float literal like 0.1_f64 or 16_777_217.0_f32, it rounds from Level 1 into the nearest Level 2 radix-2 datum with p bits of precision.',
    glossaryTerms: [
      {
        term: 'Specification Levels 1–4 (§3.2, Fig. 3.1)',
        plainEnglish:
          'Level 1 is extended real numbers [-inf..+inf]; Level 2 is algebraic floating-point data (finite numbers + signed zeros + infinities + NaN); Level 3 is representations (sign, exponent, significand) + qNaN/sNaN; Level 4 is concrete bit strings.',
      },
      {
        term: 'Radix (b) & Precision (p) (§3.3)',
        plainEnglish:
          'Radix b is the base (2 for binary formats, 10 for decimal formats). Precision p is the number of radix-b digits in the significand (24 bits for f32, 53 bits for f64).',
      },
      {
        term: 'emax, emin & Quantum Exponent q (§3.3)',
        plainEnglish:
          'emax is the maximum unbiased exponent (+127 in f32, +1023 in f64) and emin = 1 - emax (-126 in f32, -1022 in f64). The integer significand exponent is q = e - (p - 1), so b^q is the unit in the last place (quantum).',
      },
      {
        term: 'Dyadic Rational',
        plainEnglish:
          'A fraction whose denominator is a power of 2 (like 1/2 = 0.5, 1/4 = 0.25, 3/8 = 0.375). Every dyadic rational within exponent range is represented with zero rounding error in binary32/binary64.',
      },
    ],
    referenceNotes: [
      'IEEE 754 §3.2 (Table 3.1): Floating-point formats are specified at four levels of decreasing abstraction: Level 1 (extended reals), Level 2 (floating-point data via rounding), Level 3 (representations via representation specification), and Level 4 (bit strings via encoding).',
      'IEEE 754 §3.3 (Table 3.2): Five basic formats are defined: binary32 (b=2, p=24, emax=+127), binary64 (b=2, p=53, emax=+1023), binary128 (b=2, p=113, emax=+16383), decimal64 (b=10, p=16, emax=+384), and decimal128 (b=10, p=34, emax=+6144).',
      'IEEE 754 §3.3: For all formats, emin = 1 - emax. A finite number is (-1)^s * b^e * m (with 1 <= m < b for normal numbers) or equivalently (-1)^s * b^q * c where e = q + p - 1 and c is an integer in 0 <= c < b^p.',
      'IEEE 754 §3.3: When e = p (i.e. value = 2^p), the quantum exponent is q = e - (p - 1) = 1, so adjacent representable floats are spaced by 2^1 = 2; therefore 2^p + 1 cannot be represented exactly in precision p.',
    ],
    specTableHeading: 'IEEE Std 754-2019 Table 3.2 — Basic Format Parameters (b, p, emax, emin)',
    specTable: [
      { item: 'binary32 (Rust f32)', specDetail: 'b = 2, p = 24', rangeOrRule: 'emax = +127, emin = -126, max exact int streak = 2^24 (16,777,216)' },
      { item: 'binary64 (Rust f64)', specDetail: 'b = 2, p = 53', rangeOrRule: 'emax = +1023, emin = -1022, max exact int streak = 2^53 (9,007,199,254,740,992)' },
      { item: 'binary128', specDetail: 'b = 2, p = 113', rangeOrRule: 'emax = +16383, emin = -16382 (quadruple-precision interchange format)' },
      { item: 'decimal64 / decimal128', specDetail: 'b = 10, p = 16 / 34', rangeOrRule: 'emax = +384 / +6144, emin = -383 / -6143 (exact base-10 decimal fractions)' },
    ],
    starterCode: `fn main() {
    // IEEE 754 §3.2: Radix-2 (b = 2) rounds 0.1 and 0.2, but dyadic powers of 2 are exact
    let non_dyadic_eq: bool = (0.1_f64 + 0.2_f64) == 0.3_f64;
    let exact_dyadic: bool = (0.5_f64 + 0.25_f64) == 0.75_f64;

    // IEEE 754 §3.3 Table 3.2: binary32 has p = 24 (2^24 = 16_777_216), binary64 has p = 53
    let f32_cliff_collides: bool = 16_777_216.0_f32 == 16_777_217.0_f32;
    let f64_keeps_distinct: bool = 16_777_216.0_f64 != 16_777_217.0_f64;

    // Invariant: emin = 1 - emax, and smallest normal quantum exponent q = emin - (p - 1)
    let p_f32: i32 = 24;
    let emax_f32: i32 = 127;
    let emin_f32: i32 = 1 - emax_f32;
    let q_min_f32: i32 = emin_f32 - (p_f32 - 1);

    println!("non_dyadic_eq = {:?}, exact_dyadic = {:?}", non_dyadic_eq, exact_dyadic);
    println!("f32_cliff_collides = {:?}, f64_keeps_distinct = {:?}", f32_cliff_collides, f64_keeps_distinct);
    println!("emin_f32 = {:?}, q_min_f32 = {:?}", emin_f32, q_min_f32);
}`,
    miniTasks: [
      {
        id: 'l11-t1',
        slug: 'ieee-levels-quantum-ulp',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Measure Quantum Spacing (ULP = 2^-23) at 1.0_f32 (§3.3)',
        goal: 'At `1.0_f32` (`e = 0, p = 24`), IEEE 754 §3.3 sets quantum exponent `q = e - (p - 1) = -23`, so the gap to the next float is `2^-23 = 1 / 8_388_608`. Run this code to see `full_ulp_steps = true`, then set `half_ulp_rounds_back` to `(1.0_f32 + half_ulp) == 1.0_f32` to watch half a quantum (`2^-24`) round back to `1.0_f32` under roundTiesToEven!',
        hint: 'Change "let half_ulp_rounds_back: bool = false;" to "let half_ulp_rounds_back: bool = (1.0_f32 + half_ulp) == 1.0_f32;".',
        expectedCue: 'Prints full_ulp_steps = true, half_ulp_rounds_back = true',
        starterCode: `fn main() {
    // At 1.0_f32 (e = 0, p = 24): quantum b^q = 2^-23 = 1 / 8_388_608
    let ulp_at_one: f32 = 1.0_f32 / 8_388_608.0_f32;
    let half_ulp: f32 = 1.0_f32 / 16_777_216.0_f32; // 2^-24 (half a quantum!)

    let full_ulp_steps: bool = (1.0_f32 + ulp_at_one) > 1.0_f32;
    // TODO: Prove (1.0_f32 + half_ulp) == 1.0_f32 under IEEE 754 roundTiesToEven
    let half_ulp_rounds_back: bool = false;

    println!("full_ulp_steps = {:?}, half_ulp_rounds_back = {:?}", full_ulp_steps, half_ulp_rounds_back);
}`,
      },
      {
        id: 'l11-t2',
        slug: 'ieee-levels-precision-cliff',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Prove the binary32 (p = 24) vs binary64 (p = 53) Precision Cliff (§3.3)',
        goal: 'In IEEE 754 Table 3.2, `binary32` (`f32`) has `p = 24` bits (`2^24 = 16_777_216`), so at `e = 24` the quantum step is `2^(24 - 23) = 2` and `16_777_217.0_f32` rounds back to `16_777_216.0_f32`. Set `f32_collides` to `16_777_216.0_f32 == 16_777_217.0_f32` and `f64_distinct` to `16_777_216.0_f64 != 16_777_217.0_f64`.',
        hint: 'Write "let f32_collides: bool = 16_777_216.0_f32 == 16_777_217.0_f32;" and "let f64_distinct: bool = 16_777_216.0_f64 != 16_777_217.0_f64;".',
        expectedCue: 'Prints f32_collides = true, f64_distinct = true',
        starterCode: `fn main() {
    // TODO: Test whether 16_777_216.0_f32 == 16_777_217.0_f32 in binary32 (p = 24)
    let f32_collides: bool = false;

    // TODO: Test whether 16_777_216.0_f64 != 16_777_217.0_f64 in binary64 (p = 53)
    let f64_distinct: bool = false;

    println!("f32_collides = {:?}, f64_distinct = {:?}", f32_collides, f64_distinct);
}`,
      },
      {
        id: 'l11-t3',
        slug: 'ieee-levels-emin-formula',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Fix the binary32 emin & Quantum Exponent Formula (§3.3)',
        goal: 'Run this code to see `rustc` reject `1.0_f32 - emax` (E0308: mixing `f32` and `i32`). Fix `emin` to use integer `1 - emax` (`-126` per IEEE 754 §3.3, NOT `-emax`) so `emin = -126, q_min_normal = -149` prints.',
        hint: 'Change "let emin: i32 = 1.0_f32 - emax;" to "let emin: i32 = 1 - emax;".',
        expectedCue: 'First fails with E0308 (f32 vs i32); after fix prints emin = -126, q_min_normal = -149',
        starterCode: `fn main() {
    let p: i32 = 24;
    let emax: i32 = 127;

    // IEEE 754 §3.3: emin = 1 - emax, and e = q + p - 1 => q_min_normal = emin - (p - 1)
    let emin: i32 = 1.0_f32 - emax;
    let q_min_normal: i32 = emin - (p - 1);

    println!("emin = {:?}, q_min_normal = {:?}", emin, q_min_normal);
}`,
      },
    ],
    coachNote:
      'Explain IEEE Std 754-2019 Clause 3 (§3.1–§3.3, Tables 3.1 & 3.2): the 4 specification levels, radix b, significand precision p (24 for f32, 53 for f64), exponent bounds emax and emin = 1 - emax, scientific significand m vs integer significand c (e = q + p - 1), why 0.1 + 0.2 != 0.3 in radix 2, and why 2^24 + 1 rounds to 2^24 in f32.',
    crossLessonKeywords:
      /\b(ieee|754|radix|significand|emax|emin|binary32|binary64|dyadic|16_777_216|16777216|precision)\b/,
    topicCheck: {
      match: (stripped) =>
        /\b(?:f32|f64)\b/.test(stripped) ||
        /\d+\.\d+/.test(stripped) ||
        /\b(?:emax|emin|q_min|p_f32|binary32|binary64)\b/.test(stripped),
      mismatchReason:
        'Lesson 11 drills must exercise IEEE 754 §3.1–§3.3 floating-point precision (`f32`/`f64`), radix-2 rounding, or format parameters (`p`, `emax`, `emin = 1 - emax`).',
    },
  },
  {
    id: 12,
    slug: 'ieee-bit-layout',
    contentRevision: 1,
    shortLabel: 'Binary32/64 Bit Layout',
    title: 'Binary Interchange Bit Layout (S, E, T & Implicit Leading Bit)',
    track: 'ieee-754',
    primarySkill: 'ieee754-formats-bits',
    secondarySkills: ['operators-precedence-logic'],
    sections: ['IEEE 754 §3.4', 'IEEE 754 §3.6'],
    summary:
      'Inspect and construct Level 4 binary interchange bit strings [ S (1 bit) | E (w bits) | T (t = p - 1 bits) ] using .to_bits(), from_bits(), bit shifts (>>, <<), and masks (&, |)—mastering exponent bias (127 / 1023) and the implicit leading 1 bit (d0 = 1) of normal numbers.',
    everydayAnalogy:
      'Think of a 32-bit binary32 float like a 32-slot shipping label split into three boxes: 1 box for the +/- sign (S), 8 boxes for the shifted exponent (E = e + 127), and 23 boxes for the fractional bits after "1." (T)—because every normal binary number starts with "1.", IEEE 754 gets the 24th bit for free without storing it!',
    syntaxBreakdownTitle: 'Decode IEEE 754 §3.4 Binary Interchange Encoding in Rust',
    syntaxBreakdown: [
      {
        code: '[ S (1 bit) | E (w = 8 bits) | T (t = p - 1 = 23 bits) ]',
        label: 'binary32 (f32) 32-Bit Layout (Fig. 3.1, Table 3.5)',
        meaning:
          'In a k = 32-bit f32, bit 31 is sign S, bits 30..=23 are the 8-bit biased exponent E (bias = 2^(w-1) - 1 = 127), and bits 22..=0 are the 23-bit trailing significand T = d1 d2 ... d23.',
      },
      {
        code: '[ S (1 bit) | E (w = 11 bits) | T (t = p - 1 = 52 bits) ]',
        label: 'binary64 (f64) 64-Bit Layout (Fig. 3.1, Table 3.5)',
        meaning:
          'In a k = 64-bit f64, bit 63 is sign S, bits 62..=52 are the 11-bit biased exponent E (bias = 1023), and bits 51..=0 are the 52-bit trailing significand T.',
      },
      {
        code: 'let bits: u32 = val_f32.to_bits();',
        label: 'Level 3 -> Level 4 Bit-String Inspection',
        meaning:
          'Reinterprets an f32 as its raw 32-bit unsigned integer bit pattern (u32) without changing a single bit ( unlike `val_f32 as u32`, which converts the mathematical value!).',
      },
      {
        code: 'let s = bits >> 31; let e = (bits >> 23) & 0xff; let t = bits & 0x7f_ffff;',
        label: 'Unpacking (S, E, T) via Shifts & Masks',
        meaning:
          'Shifts and masks isolate the 1-bit sign S, the 8-bit biased exponent E (0..=255), and the 23-bit trailing significand field T.',
      },
      {
        code: 'f32::from_bits((s << 31) | (e << 23) | t)',
        label: 'Reconstructing a Normal Float (1 <= E <= 254, d0 = 1)',
        meaning:
          'Packs (S, E, T) back into a 32-bit float where `(-1)^S * 2^(E - 127) * (1 + 2^-23 * T)`. In Rust, calling a dot helper on a value (`val.to_bits()`) is called a **method**, while calling a double-colon function on a type (`f32::from_bits(...)`) is called an **associated function**.',
      },
    ],
    howToCode: [
      'Always use .to_bits() (returns u32 for f32, u64 for f64) when inspecting raw IEEE 754 bit fields—never use `as u32`, which truncates the numerical value.',
      'Wrap bit shifts in parentheses before masking or comparing: `let biased_e: u32 = (bits >> 23) & 0xff;` and `let unbiased_e: i32 = (biased_e as i32) - 127;`.',
      'Remember the implicit leading 1 bit (`d0 = 1`) for normal numbers (`1 <= E <= 2^w - 2`): to encode `+1.5_f32` (`1.1_2 * 2^0`), set `S = 0`, `E = 127`, and `T = 1 << 22` (`0x40_0000`, only the `.5` bit after the binary point!).',
    ],
    compilerMentalModel:
      'In Rust, `val as u32` performs a Level 2 numerical conversion (so `1.5_f32 as u32` becomes `1`), whereas `val.to_bits()` and `f32::from_bits(bits)` map directly between Level 2/3 floating-point representations and Level 4 IEEE 754 bit strings (`0x3FC0_0000` for `1.5_f32`).',
    glossaryTerms: [
      {
        term: 'Biased Exponent E = e + bias (§3.4)',
        plainEnglish:
          'To store negative and positive exponents as an unsigned w-bit integer E, IEEE 754 adds bias = emax = 2^(w-1) - 1 (127 for f32, 1023 for f64). Normal numbers use 1 <= E <= 2^w - 2.',
      },
      {
        term: 'Trailing Significand Field T & Implicit Leading Bit d0 (§3.4)',
        plainEnglish:
          'Because every normalized radix-2 significand starts with 1.d1 d2 ... d_(p-1), IEEE 754 omits the leading d0 = 1 bit and stores only the t = p - 1 fractional bits in T.',
      },
      {
        term: 'Interchange Format Formula w = round(4 * log2(k)) - 13 (§3.6, Table 3.5)',
        plainEnglish:
          'For binary interchange widths k >= 128 that are multiples of 32 bits, IEEE 754 §3.6 defines exponent width w = round(4 * log2(k)) - 13 and precision p = k - w.',
      },
    ],
    referenceNotes: [
      'IEEE 754 §3.4 (Fig. 3.1): Each k-bit binary interchange encoding comprises three fields: 1-bit sign S, w-bit biased exponent E = e + bias, and (t = p - 1)-bit trailing significand field T = d1 d2 ... d_(p-1).',
      'IEEE 754 §3.4(c): If E is between 1 and 2^w - 2 inclusive, the floating-point datum is a normal number with unbiased exponent e = E - bias, implicit leading bit d0 = 1, and value v = (-1)^S * 2^(E - bias) * (1 + 2^(1-p) * T).',
      'IEEE 754 §3.6 (Table 3.5): Binary interchange format parameters: binary16 (k=16, p=11, w=5, t=10, bias=15), binary32 (k=32, p=24, w=8, t=23, bias=127), binary64 (k=64, p=53, w=11, t=52, bias=1023), binary128 (k=128, p=113, w=15, t=112, bias=16383).',
      'IEEE 754 §3.4: All binary interchange encodings are uniquely canonical—every Level 3 representation maps to exactly one k-bit pattern (apart from NaN payload bits).',
    ],
    specTableHeading: 'IEEE Std 754-2019 Fig. 3.1 & Table 3.5 — Binary Interchange Bit Layouts',
    specTable: [
      { item: 'binary16 (k = 16)', specDetail: 'S: 1 · E: 5 · T: 10 (p = 11)', rangeOrRule: 'bias = 15, normal E in 1..=30 (emin = -14, emax = +15)' },
      { item: 'binary32 (f32, k = 32)', specDetail: 'S: 1 · E: 8 · T: 23 (p = 24)', rangeOrRule: 'bias = 127, normal E in 1..=254, v = (-1)^S * 2^(E-127) * (1 + T*2^-23)' },
      { item: 'binary64 (f64, k = 64)', specDetail: 'S: 1 · E: 11 · T: 52 (p = 53)', rangeOrRule: 'bias = 1023, normal E in 1..=2046, v = (-1)^S * 2^(E-1023) * (1 + T*2^-52)' },
      { item: 'binary128 (k = 128)', specDetail: 'S: 1 · E: 15 · T: 112 (p = 113)', rangeOrRule: 'bias = 16383, w = round(4*log2(k)) - 13 for k >= 128' },
    ],
    starterCode: `fn main() {
    // Unpack -6.5_f32 = -1.625 * 2^2 = (-1)^1 * 2^(129 - 127) * (1 + 0.5 + 0.125)
    let sample: f32 = -6.5_f32;
    let bits: u32 = sample.to_bits();

    let sign_s: u32 = bits >> 31;
    let biased_e: u32 = (bits >> 23) & 0xff;
    let unbiased_e: i32 = (biased_e as i32) - 127;
    let trailing_t: u32 = bits & 0x7f_ffff;

    // Reconstruct +1.5_f32 from (S = 0, E = 127, T = 1 << 22 = 0x40_0000)
    let built: f32 = f32::from_bits((0u32 << 31) | (127u32 << 23) | (1u32 << 22));

    println!("sign_s = {:?}, biased_e = {:?}, unbiased_e = {:?}, trailing_t = {:?}", sign_s, biased_e, unbiased_e, trailing_t);
    println!("built = {:?}", built);
}`,
    miniTasks: [
      {
        id: 'l12-t1',
        slug: 'ieee-bits-unpack-f32',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Unpack (S, E, T) from a binary32 Float (§3.4)',
        goal: 'Run this snippet to inspect `(sign_s, biased_e, trailing_t)` for `-6.5_f32` (`S = 1, E = 129, T = 5242880`). Then change `sample` from `-6.5_f32` to `6.5_f32` so `sign_s = 0, biased_e = 129, trailing_t = 5242880` prints.',
        hint: 'Change "let sample: f32 = -6.5_f32;" to "let sample: f32 = 6.5_f32;".',
        expectedCue: 'Prints sign_s = 0, biased_e = 129, trailing_t = 5242880',
        starterCode: `fn main() {
    let sample: f32 = -6.5_f32;
    let bits: u32 = sample.to_bits();

    let sign_s: u32 = bits >> 31;
    let biased_e: u32 = (bits >> 23) & 0xff;
    let trailing_t: u32 = bits & 0x7f_ffff;

    println!("sign_s = {:?}, biased_e = {:?}, trailing_t = {:?}", sign_s, biased_e, trailing_t);
}`,
      },
      {
        id: 'l12-t2',
        slug: 'ieee-bits-build-one-half',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Synthesize +1.5_f32 from Raw (S, E, T) Bit Fields (§3.4(c))',
        goal: 'In IEEE 754 §3.4(c), normal `binary32` numbers have an implicit leading bit `d0 = 1`: `v = (-1)^S * 2^(E - 127) * (1 + T * 2^-23)`. Set `biased_e` to `127` (`e = 0`) and `trailing_t` to `1u32 << 22` (`0x40_0000`, representing the `.5` bit `d1 = 1` after the implicit `1.`) so `reconstructed = 1.5` prints.',
        hint: 'Set "let biased_e: u32 = 127;" and "let trailing_t: u32 = 1u32 << 22;" (or "0x40_0000").',
        expectedCue: 'Prints reconstructed = 1.5',
        starterCode: `fn main() {
    let sign_s: u32 = 0;

    // TODO: Set biased_e = 127 (so e = E - 127 = 0) and trailing_t = 1u32 << 22 (d1 = 1 for +0.5)
    let biased_e: u32 = 126;
    let trailing_t: u32 = 0;

    let packed_bits: u32 = (sign_s << 31) | (biased_e << 23) | trailing_t;
    let reconstructed: f32 = f32::from_bits(packed_bits);

    println!("reconstructed = {:?}", reconstructed);
}`,
      },
      {
        id: 'l12-t3',
        slug: 'ieee-bits-unpack-f64',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Fix a binary64 (1/11/52, bias 1023) Exponent Unpack Bug (§3.6)',
        goal: 'Run this code to see `rustc` reject subtracting `1023_i32` from a `u64` bit field (`E0308`). Cast `biased_e as i32` before subtracting `1023` so `biased_e = 1026, unbiased_e = 3` prints for `8.0_f64` (`2^3`).',
        hint: 'Change "let unbiased_e: i32 = biased_e - 1023;" to "let unbiased_e: i32 = (biased_e as i32) - 1023;".',
        expectedCue: 'First fails with E0308 (u64 vs i32); after fix prints biased_e = 1026, unbiased_e = 3',
        starterCode: `fn main() {
    // In binary64 (f64): k = 64, w = 11, t = 52, bias = 1023
    let val: f64 = 8.0_f64;
    let bits: u64 = val.to_bits();

    let biased_e: u64 = (bits >> 52) & 0x7ff;
    let unbiased_e: i32 = biased_e - 1023;

    println!("biased_e = {:?}, unbiased_e = {:?}", biased_e, unbiased_e);
}`,
      },
    ],
    coachNote:
      'Explain IEEE Std 754-2019 §3.4 & §3.6 (Fig. 3.1, Table 3.5): the 3-field k-bit encoding (S, E, T) for binary32 (1/8/23, bias 127) and binary64 (1/11/52, bias 1023), why normal numbers (1 <= E <= 2^w - 2) omit the implicit leading 1 bit (d0 = 1), and how to unpack/pack raw bits in Rust using .to_bits(), from_bits(), >>, <<, &, and |.',
    crossLessonKeywords:
      /\b(to_bits|from_bits|biased|unbiased|trailing_t|implicit|leading\s+bit|1023|127|binary16|binary128)\b/,
    topicCheck: {
      match: (stripped) =>
        /\b(?:to_bits|from_bits)\b/.test(stripped) ||
        (/(?:>>|<<)/.test(stripped) && /\b(?:f32|f64|u32|u64)\b/.test(stripped)),
      mismatchReason:
        'Lesson 12 drills must exercise IEEE 754 §3.4/§3.6 binary interchange bit layouts (`(S, E, T)`, `.to_bits()`, `from_bits()`, biased exponents, or implicit leading bit unpacking).',
    },
  },
  {
    id: 13,
    slug: 'ieee-subnormals',
    contentRevision: 1,
    shortLabel: 'Subnormals & Signed Zero',
    title: 'Subnormal Numbers & Signed Zeros (Reserved Exponent E = 0)',
    track: 'ieee-754',
    primarySkill: 'ieee754-formats-bits',
    secondarySkills: ['operators-precedence-logic'],
    sections: ['IEEE 754 §3.3', 'IEEE 754 §3.4(d)', 'IEEE 754 §3.4(e)'],
    summary:
      'Master what happens when the biased exponent hits E = 0: gradual underflow via subnormal numbers (T != 0, fixed exponent emin = 1 - emax, implicit leading bit d0 = 0, and quantum 2^-149) and the signed zero pair +0.0 vs -0.0 (T = 0, equal under == yet distinct in bit patterns and reciprocals).',
    everydayAnalogy:
      'Think of E = 0 like switching a microscope from logarithmic zoom steps to a fixed ultra-fine ruler at the bottom of the scale (emin = -126): turning off the implicit leading 1 bit lets the trailing bits T count smoothly all the way down to zero without a sudden cliff between the smallest normal number and 0.',
    syntaxBreakdownTitle: 'Decode Reserved Biased Exponent E = 0 (§3.4(d)–(e))',
    syntaxBreakdown: [
      {
        code: 'E = 0, T != 0  =>  v = (-1)^S * 2^emin * (0 + 2^(1 - p) * T)',
        label: 'Subnormal Numbers (Implicit Leading Bit d0 = 0 · §3.4(d))',
        meaning:
          'When E = 0 and T != 0, the unbiased exponent stays clamped at emin = 1 - emax (-126 in f32, NOT -127!) while the implicit leading bit switches from d0 = 1 to d0 = 0.',
      },
      {
        code: 'f32::from_bits(1)          // 0x0000_0001 = 2^-126 * 2^-23 = 2^-149',
        label: 'Smallest Positive binary32 Subnormal Quantum (§3.3)',
        meaning:
          'In binary32, E = 0, T = 1 produces the smallest positive subnormal 2^-149 (~1.4e-45). Every finite float in binary32 is an integer multiple of this smallest subnormal quantum!',
      },
      {
        code: 'f32::from_bits(0x007f_ffff)  ->  f32::from_bits(0x0080_0000)',
        label: 'Seamless Bridge from Largest Subnormal to Smallest Normal',
        meaning:
          '0x007F_FFFF (E = 0, all 23 T bits = 1) is (1 - 2^-23) * 2^-126; adding 1 bit-quantum steps smoothly to 0x0080_0000 (E = 1, T = 0, d0 = 1), which is 1.0 * 2^-126 (f32::MIN_POSITIVE).',
      },
      {
        code: 'E = 0, T = 0  =>  +0.0 (0x0000_0000)  or  -0.0 (0x8000_0000)',
        label: 'Signed Zeros +0.0 and -0.0 (§3.3 & §3.4(e))',
        meaning:
          'When E = 0 and T = 0, sign bit S = 0 encodes +0.0 and S = 1 encodes -0.0. They have distinct Level 3 representations and Level 4 bit strings.',
      },
      {
        code: '-0.0_f32 == 0.0_f32  // true!   1.0 / 0.0 == +inf, 1.0 / -0.0 == -inf',
        label: 'Value Equality vs. Sign-Bit Preservation',
        meaning:
          'IEEE 754 == treats -0.0 and +0.0 as equal, but .to_bits() (0x8000_0000 vs 0) and division 1.0 / ±0.0 expose the preserved sign bit S.',
      },
    ],
    howToCode: [
      'Construct specific subnormal numbers directly from their Level 4 bit strings: `f32::from_bits(1)` (`T = 1`), `f32::from_bits(2)` (`T = 2`), up to `f32::from_bits(0x007f_ffff)`.',
      'Check if a finite non-zero `f32` is subnormal by testing whether its biased exponent field `((bits >> 23) & 0xff) == 0` while `(bits & 0x7f_ffff) != 0`.',
      'When distinguishing `-0.0` from `+0.0`, inspect `(val.to_bits() >> 31) == 1` or compare `1.0 / val`—never rely on `val == 0.0`, which returns `true` for both signs.',
    ],
    compilerMentalModel:
      'Why does `E = 0` use exponent `emin = -126` instead of `0 - 127 = -127`? Because at `E = 1` (the smallest normal number), the value is `1.0 * 2^-126`. By keeping the exponent at `-126` when `E` drops from `1` to `0` and dropping the implicit leading bit from `1` to `0`, the spacing between `0x0080_0000` (smallest normal) and `0x007F_FFFF` (largest subnormal) is the exact same `2^-149` quantum as between `0x0000_0001` and `0x0000_0000`!',
    glossaryTerms: [
      {
        term: 'Subnormal Number (§3.3, §3.4(d))',
        plainEnglish:
          'A non-zero floating-point number with magnitude smaller than the smallest normal number b^emin. Encoded with E = 0, T != 0, fixed exponent emin = 1 - emax, and implicit leading bit d0 = 0.',
      },
      {
        term: 'Smallest Subnormal Quantum (b^(emin + 1 - p))',
        plainEnglish:
          'The smallest positive non-zero value in a binary format: 2^-149 in binary32 (f32::from_bits(1)) and 2^-1074 in binary64 (f64::from_bits(1)).',
      },
      {
        term: 'Signed Zero (+0.0 and -0.0) (§3.3, §3.4(e))',
        plainEnglish:
          'Encoded with E = 0 and T = 0. Preserves the sign of underflowed values or negative zero expressions; compares equal via == but differs in .to_bits() and 1.0 / ±0.0.',
      },
    ],
    referenceNotes: [
      'IEEE 754 §3.3: Every finite floating-point number is an integral multiple of the smallest subnormal magnitude b^emin * b^(1 - p) (which is 2^-149 for binary32 and 2^-1074 for binary64).',
      'IEEE 754 §3.4(d): If E = 0 and T != 0, the datum is a subnormal number with unbiased exponent e = emin = 1 - emax, implicit leading bit d0 = 0, and value v = (-1)^S * 2^emin * (0 + 2^(1 - p) * T).',
      'IEEE 754 §3.4(e): If E = 0 and T = 0, the datum is signed zero: +0 when S = 0 (0x0000_0000 in binary32) and -0 when S = 1 (0x8000_0000 in binary32).',
      'IEEE 754 Clause 5: Comparison predicates treat +0.0 == -0.0 as true, whereas reciprocal 1.0 / +0.0 yields +Infinity and 1.0 / -0.0 yields -Infinity.',
    ],
    specTableHeading: 'IEEE Std 754-2019 §3.4(c)–(e) — binary32 Transition Across E = 1 and E = 0',
    specTable: [
      { item: 'Smallest Normal (E = 1, T = 0)', specDetail: 'bits = 0x0080_0000 (d0 = 1)', rangeOrRule: 'v = 1.0 * 2^-126 = f32::MIN_POSITIVE (~1.17549435e-38)' },
      { item: 'Largest Subnormal (E = 0, T = 2^23 - 1)', specDetail: 'bits = 0x007F_FFFF (d0 = 0)', rangeOrRule: 'v = (1 - 2^-23) * 2^-126 (1 quantum below MIN_POSITIVE)' },
      { item: 'Smallest Subnormal (E = 0, T = 1)', specDetail: 'bits = 0x0000_0001 (d0 = 0)', rangeOrRule: 'v = 2^-23 * 2^-126 = 2^-149 (~1.4012985e-45)' },
      { item: 'Signed Zeros (E = 0, T = 0)', specDetail: '+0.0: 0x0000_0000 · -0.0: 0x8000_0000', rangeOrRule: '-0.0 == +0.0 is true, but .to_bits() and 1.0 / ±0.0 differ' },
    ],
    starterCode: `fn main() {
    // 1. Subnormal numbers: E = 0, T != 0 (fixed exponent emin = -126, implicit d0 = 0)
    let min_subnormal: f32 = f32::from_bits(0x0000_0001); // 2^-149
    let two_quanta: f32 = f32::from_bits(0x0000_0002);    // 2 * 2^-149
    let linear_step: bool = (min_subnormal + min_subnormal) == two_quanta;

    // 2. Signed zeros: E = 0, T = 0 with S = 0 (+0.0) vs S = 1 (-0.0)
    let pos_zero: f32 = 0.0_f32;
    let neg_zero: f32 = -0.0_f32;
    let values_equal: bool = pos_zero == neg_zero;
    let bits_differ: bool = pos_zero.to_bits() != neg_zero.to_bits();
    let recip_signs_differ: bool = (1.0_f32 / pos_zero) != (1.0_f32 / neg_zero);

    println!("linear_step = {:?}, neg_zero_bits = {:?}", linear_step, neg_zero.to_bits());
    println!("values_equal = {:?}, bits_differ = {:?}, recip_signs_differ = {:?}", values_equal, bits_differ, recip_signs_differ);
}`,
    miniTasks: [
      {
        id: 'l13-t1',
        slug: 'ieee-subnormal-quanta',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Step Across Subnormal Quanta at E = 0 (§3.4(d))',
        goal: 'Run this snippet to see `min_sub` (`f32::from_bits(1)`, which is `2^-149`) and `two_sub`. Then change `two_sub` from `f32::from_bits(3)` to `f32::from_bits(2)` (`E = 0, T = 2`) so `is_double = true, exp_field = 0` prints.',
        hint: 'Change "let two_sub: f32 = f32::from_bits(3);" to "let two_sub: f32 = f32::from_bits(2);".',
        expectedCue: 'Prints is_double = true, exp_field = 0',
        starterCode: `fn main() {
    let min_sub: f32 = f32::from_bits(1); // E = 0, T = 1 => 2^-149
    let two_sub: f32 = f32::from_bits(3); // Change 3 -> 2 so two_sub == min_sub + min_sub

    let is_double: bool = (min_sub + min_sub) == two_sub;
    let exp_field: u32 = (two_sub.to_bits() >> 23) & 0xff;

    println!("is_double = {:?}, exp_field = {:?}", is_double, exp_field);
}`,
      },
      {
        id: 'l13-t2',
        slug: 'ieee-signed-zero-paradox',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Prove the Signed Zero Paradox (+0.0 vs -0.0) (§3.4(e))',
        goal: 'In IEEE 754 §3.4(e), `+0.0_f32` (`0x0000_0000`) and `-0.0_f32` (`0x8000_0000`) have `E = 0, T = 0` with opposite sign bits `S`. Set `values_eq` to `pos_z == neg_z`, `bits_neq` to `pos_z.to_bits() != neg_z.to_bits()`, and `recips_opposite` to `(1.0_f32 / pos_z) != (1.0_f32 / neg_z)`.',
        hint: 'Write "let values_eq: bool = pos_z == neg_z;", "let bits_neq: bool = pos_z.to_bits() != neg_z.to_bits();", and "let recips_opposite: bool = (1.0_f32 / pos_z) != (1.0_f32 / neg_z);".',
        expectedCue: 'Prints values_eq = true, bits_neq = true, recips_opposite = true',
        starterCode: `fn main() {
    let pos_z: f32 = 0.0_f32;
    let neg_z: f32 = -0.0_f32;

    // TODO: Compare pos_z == neg_z, their .to_bits() inequality, and their 1.0 / z reciprocals
    let values_eq: bool = false;
    let bits_neq: bool = false;
    let recips_opposite: bool = false;

    println!("values_eq = {:?}, bits_neq = {:?}, recips_opposite = {:?}", values_eq, bits_neq, recips_opposite);
}`,
      },
      {
        id: 'l13-t3',
        slug: 'ieee-largest-subnormal',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Fix a Type Mismatch Comparing Subnormal Bits with f32 (§3.4(d))',
        goal: 'Run this code to see `rustc` reject comparing `largest_sub.to_bits()` (`u32`) against `0.0_f32` (`f32`) with `E0308`. Fix `is_positive_float` to compare `largest_sub > 0.0_f32` (comparing `f32` to `f32`) so `exp_zero = true, is_positive_float = true` prints.',
        hint: 'Change "let is_positive_float: bool = largest_sub.to_bits() > 0.0_f32;" to "let is_positive_float: bool = largest_sub > 0.0_f32;".',
        expectedCue: 'First fails with E0308 (u32 vs f32); after fix prints exp_zero = true, is_positive_float = true',
        starterCode: `fn main() {
    // 0x007f_ffff has E = 0 and all 23 T bits = 1 (largest binary32 subnormal)
    let largest_sub: f32 = f32::from_bits(0x007f_ffff);

    let exp_zero: bool = ((largest_sub.to_bits() >> 23) & 0xff) == 0;
    let is_positive_float: bool = largest_sub.to_bits() > 0.0_f32;

    println!("exp_zero = {:?}, is_positive_float = {:?}", exp_zero, is_positive_float);
}`,
      },
    ],
    coachNote:
      'Explain IEEE Std 754-2019 §3.3 & §3.4(d)–(e): reserved exponent E = 0 for subnormal numbers (T != 0, fixed exponent emin = 1 - emax = -126 in binary32, implicit leading bit d0 = 0, smallest quantum 2^-149) and signed zeros (T = 0, +0.0 = 0x0000_0000 vs -0.0 = 0x8000_0000, why -0.0 == 0.0 is true while .to_bits() and 1.0 / ±0.0 differ).',
    crossLessonKeywords:
      /\b(subnormal|underflow|signed\s+zero|-0\.0|0x8000_0000|0x007f_ffff|min_positive|quantum)\b/,
    topicCheck: {
      match: (stripped) =>
        /\b(?:from_bits|to_bits|MIN_POSITIVE)\b/.test(stripped) ||
        /-0\.0/.test(stripped) ||
        /0x007f_ffff|0x8000_0000/i.test(stripped),
      mismatchReason:
        'Lesson 13 drills must exercise IEEE 754 §3.4(d)–(e) reserved exponent `E = 0` mechanics: subnormal bit patterns (`E = 0, T != 0`) or signed zeros (`+0.0` vs `-0.0`).',
    },
  },
  {
    id: 14,
    slug: 'ieee-special-values',
    contentRevision: 1,
    shortLabel: 'Infinities, NaNs & Cohorts',
    title: 'Infinities, Quiet/Signaling NaNs & Decimal Cohorts (E = 2^w - 1 & §3.5)',
    track: 'ieee-754',
    primarySkill: 'ieee754-formats-bits',
    secondarySkills: ['numeric-overflow-casts', 'operators-precedence-logic'],
    sections: ['IEEE 754 §3.4(a)–(b)', 'IEEE 754 §3.5', 'IEEE 754 §3.7'],
    summary:
      'Decode the all-ones exponent E = 2^w - 1 (255 in f32, 2047 in f64) for ±Infinity (T = 0) and NaNs (T != 0), distinguish quiet qNaN (d1 = 1) from signaling sNaN (d1 = 0) and extract NaN payloads, combine with Rust saturating `as` casts, and contrast canonical binary encodings with IEEE 754 §3.5 decimal cohorts and 10-bit declets.',
    everydayAnalogy:
      'Think of E = 255 (all eight exponent bits set to 1) as the emergency flare channel on a radio: if the message payload T is completely silent (T = 0), it signals +Infinity or -Infinity; if T carries any non-zero bits (T != 0), it signals NaN ("Not a Number"), where the very first bit d1 tells hardware whether to stay quiet (qNaN) or raise an immediate invalid-operation alarm (sNaN).',
    syntaxBreakdownTitle: 'Decode E = 2^w - 1 (Inf / NaN) & Decimal Cohorts (§3.4–§3.7)',
    syntaxBreakdown: [
      {
        code: 'E = 2^w - 1 (255), T = 0  =>  +inf (0x7F80_0000) · -inf (0xFF80_0000)',
        label: 'Signed Infinities +inf and -inf (§3.4(a))',
        meaning:
          'When all w exponent bits are 1 and every trailing significand bit is 0 (T = 0), the datum is +Infinity (S = 0) or -Infinity (S = 1).',
      },
      {
        code: 'E = 2^w - 1 (255), T != 0  =>  qNaN (d1 = 1) · sNaN (d1 = 0, T != 0)',
        label: 'Quiet vs. Signaling NaN & Diagnostic Payload (§3.4(b) & §6.2.1)',
        meaning:
          'When E = 2^w - 1 and T != 0, the datum is NaN regardless of sign S. Per §3.4(b), the top trailing bit d1 (bit 22 in f32) exclusively distinguishes qNaN from sNaN; under the §6.2.1 preferred convention (used by x86_64, ARM64, RISC-V, and modern Rust targets; legacy MIPS/PA-RISC inverted it), d1 = 1 is qNaN (e.g. 0x7FC0_002A) and d1 = 0 with non-zero lower 22-bit payload is sNaN (e.g. 0x7F80_002A).',
      },
      {
        code: 'let nan = f32::NAN;   nan == nan // false!   nan != nan // true!',
        label: 'Unordered NaN Comparisons (§8.2.8 & IEEE 754 Clause 5)',
        meaning:
          'NaN is unordered with respect to every value including itself: ==, <, >, <=, >= with NaN always return false, and nan != nan is the classic boolean check that returns true.',
      },
      {
        code: 'f32::INFINITY as u8 == 255   ·   f32::NAN as i32 == 0',
        label: 'Rust §8.2.15 Float-to-Integer Casts on Inf and NaN',
        meaning:
          'Combining IEEE 754 special values with Lesson 6 `as` casts: +inf saturates to target MAX (255 for u8), -inf saturates to target MIN (-128 for i8), and any NaN casts to 0.',
      },
      {
        code: 'Decimal §3.5: bias = emax + p - 2 · cohort members = p - n + 1 · 10-bit declet = 3 digits',
        label: 'Decimal Interchange Cohorts & Declets (§3.5, Tables 3.3–3.7)',
        meaning:
          'Unlike binary formats (where every value has one canonical representation), decimal formats use unnormalized integer significands 0 <= c < 10^p, so 1.00, 1.0, and 1 form a cohort of p - n + 1 representations. Each 10-bit declet holds 2^10 = 1024 bit patterns: 1000 encode 3 decimal digits (000–999), leaving 24 redundant extras (1024 − 1000 = 24).',
      },
    ],
    howToCode: [
      'Extract the quiet/signaling NaN discriminator bit `d1` from a `binary32` bit pattern with `let d1: u32 = (bits >> 22) & 1;` and the 22-bit payload with `let payload: u32 = bits & 0x3f_ffff;`.',
      'Test whether a float `x` is `NaN` using only comparison operators via `let is_nan: bool = x != x;`.',
      'Use IEEE 754 §3.5 formulas for decimal interchange specs: `let dec_bias: i32 = emax + p - 2;` (`398` for `decimal64` where `p = 16, emax = 384`) and `let cohort_count: i32 = p - n + 1;`.',
    ],
    compilerMentalModel:
      'At Level 2, IEEE 754 has only one abstract `NaN`, at Level 3 it splits into `qNaN` and `sNaN`, and at Level 4 (`binary32`) there are `2^24 - 2 = 16,777,214` distinct bit patterns with `E = 255` and `T != 0`! Because `==` operates at Level 2 comparison semantics (where `NaN` is unordered), even two identical `qNaN` bit patterns (`0x7FC0_002A`) evaluate `qnan == qnan` as `false` while `qnan.to_bits() == qnan.to_bits()` is `true`.',
    glossaryTerms: [
      {
        term: 'Quiet NaN (qNaN) vs. Signaling NaN (sNaN) (§3.4(b) & §6.2.1)',
        plainEnglish:
          'In binary interchange formats, §3.4(b) designates the most-significant bit of T (d1, bit 22 in f32, bit 51 in f64) as the qNaN/sNaN discriminator. Under the §6.2.1 preferred convention (x86_64, ARM64, RISC-V), d1 = 1 encodes qNaN (propagates quietly) and d1 = 0 with non-zero payload encodes sNaN (signals invalid operation).',
      },
      {
        term: 'NaN Diagnostic Payload (§3.4(b))',
        plainEnglish:
          'The remaining p - 2 trailing significand bits in T when E = 2^w - 1 (bits 21..=0 in f32), used to carry diagnostic information about where a NaN originated.',
      },
      {
        term: 'Decimal Cohort (§3.5)',
        plainEnglish:
          'In decimal floating-point formats, a set of Level 3 representations (s, q, c) and (s, q+1, c/10) that map to the exact same Level 2 numeric value but track different numbers of significant decimal digits (up to p - n + 1 members for an n-digit integer significand).',
      },
      {
        term: 'Declet & Combination Field G (§3.5.2, Tables 3.6–3.7)',
        plainEnglish:
          'In decimal interchange formats, the 5-bit + w-bit combination field G encodes the top 2 exponent bits and leading decimal digit (0..9), while the trailing significand T uses 10-bit declets that pack 3 decimal digits (1000 canonical + 24 non-canonical patterns).',
      },
    ],
    referenceNotes: [
      'IEEE 754 §3.4(a): If E = 2^w - 1 and T = 0, the datum is +Infinity (S = 0, 0x7F80_0000 in binary32) or -Infinity (S = 1, 0xFF80_0000 in binary32).',
      'IEEE 754 §3.4(b) & §6.2.1: If E = 2^w - 1 and T != 0, the representation is NaN regardless of S. Bit d1 of T exclusively distinguishes qNaN from sNaN; §6.2.1 recommends d1 = 1 for qNaN and d1 = 0 (with at least one remaining bit of T non-zero to stay distinct from Infinity) for sNaN.',
      'IEEE 754 §3.5: Decimal representations (-1)^s * 10^q * c (0 <= c < 10^p) are not normalized; an n-digit nonzero value has p - n + 1 cohort members. The biased exponent E = q + bias uses bias = emax + p - 2 (398 for decimal64, 6176 for decimal128).',
      'IEEE 754 §3.5.2 & §3.7: Decimal trailing significands use 10-bit densely packed decimal declets (3 decimal digits per 10 bits: 1000 canonical patterns and 24 non-canonical patterns that decode to the same values).',
    ],
    specTableHeading: 'IEEE Std 754-2019 §3.4(a)–(b) & §3.5 — Special Values & Decimal Cohorts',
    specTable: [
      { item: '+Infinity / -Infinity', specDetail: 'E = 2^w - 1 (255), T = 0', rangeOrRule: 'f32: 0x7F80_0000 (+inf), 0xFF80_0000 (-inf); `as u8` saturates to 255 / 0' },
      { item: 'Quiet NaN (qNaN)', specDetail: 'E = 2^w - 1, d1 = 1 (§6.2.1)', rangeOrRule: 'f32: 0x7FC0_0000 | payload; `nan != nan` is true; `nan as i32` is 0' },
      { item: 'Signaling NaN (sNaN)', specDetail: 'E = 2^w - 1, d1 = 0, payload != 0', rangeOrRule: 'f32: 0x7F80_0001..=0x7FBF_FFFF (payload must be non-zero so T != 0)' },
      { item: 'decimal64 / decimal128 (§3.5)', specDetail: 'bias = emax + p - 2 (398 / 6176)', rangeOrRule: 'Cohort size = p - n + 1; 10-bit declet = 1000 canonical + 24 non-canonical' },
    ],
    starterCode: `fn main() {
    // 1. E = 255, T = 0 (+Infinity) vs E = 255, d1 = 1, payload = 42 (qNaN)
    let pos_inf: f32 = f32::from_bits(0x7f80_0000);
    let custom_qnan: f32 = f32::from_bits(0x7fc0_002a);
    let qnan_bits: u32 = custom_qnan.to_bits();

    let is_quiet_d1: u32 = (qnan_bits >> 22) & 1;
    let payload: u32 = qnan_bits & 0x3f_ffff;
    let nan_self_neq: bool = custom_qnan != custom_qnan;

    // 2. Lesson 6 §8.2.15 casts on IEEE 754 special values
    let inf_as_u8: u8 = pos_inf as u8;
    let nan_as_i32: i32 = custom_qnan as i32;

    // 3. IEEE 754 §3.5 decimal64 (p = 16, emax = 384): bias = emax + p - 2, cohort size = p - n + 1
    let dec64_bias: i32 = 384 + 16 - 2;
    let cohort_members_3digit: i32 = 16 - 3 + 1;

    println!("is_quiet_d1 = {:?}, payload = {:?}, nan_self_neq = {:?}", is_quiet_d1, payload, nan_self_neq);
    println!("inf_as_u8 = {:?}, nan_as_i32 = {:?}", inf_as_u8, nan_as_i32);
    println!("dec64_bias = {:?}, cohort_members_3digit = {:?}", dec64_bias, cohort_members_3digit);
}`,
    miniTasks: [
      {
        id: 'l14-t1',
        slug: 'ieee-inf-vs-nan',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Contrast +Infinity (T = 0) with Unordered NaN (T != 0) (§3.4(a)–(b))',
        goal: 'Run this code to inspect `+Infinity` (`0x7F80_0000`) and `qNaN` (`0x7FC0_0001`). Then change `nan_check` from `qnan == qnan` (`false`) to `qnan != qnan` (`true`) so `inf_eq = true, nan_check = true` prints.',
        hint: 'Change "let nan_check: bool = qnan == qnan;" to "let nan_check: bool = qnan != qnan;".',
        expectedCue: 'Prints inf_eq = true, nan_check = true',
        starterCode: `fn main() {
    let pos_inf: f32 = f32::from_bits(0x7f80_0000); // E = 255, T = 0
    let qnan: f32 = f32::from_bits(0x7fc0_0001);    // E = 255, d1 = 1, payload = 1

    let inf_eq: bool = pos_inf == f32::INFINITY;
    let nan_check: bool = qnan == qnan; // Change == to != to detect NaN!

    println!("inf_eq = {:?}, nan_check = {:?}", inf_eq, nan_check);
}`,
      },
      {
        id: 'l14-t2',
        slug: 'ieee-qnan-payload-casts',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Extract qNaN Bit d1, Diagnostic Payload & Saturating Casts (§3.4(b) & §8.2.15)',
        goal: 'Given `qnan_bits = 0x7fc0_002a` (`E = 255, d1 = 1, payload = 42`), extract `d1_bit` using `(qnan_bits >> 22) & 1`, extract `payload` using `qnan_bits & 0x3f_ffff`, and cast `f32::INFINITY as u8` (`255`) and `qnan as i32` (`0`).',
        hint: 'Set "let d1_bit: u32 = (qnan_bits >> 22) & 1;", "let payload: u32 = qnan_bits & 0x3f_ffff;", "let inf_u8: u8 = f32::INFINITY as u8;", and "let nan_i32: i32 = qnan as i32;".',
        expectedCue: 'Prints d1_bit = 1, payload = 42, inf_u8 = 255, nan_i32 = 0',
        starterCode: `fn main() {
    let qnan: f32 = f32::from_bits(0x7fc0_002a);
    let qnan_bits: u32 = qnan.to_bits();

    // TODO: Extract bit 22 (d1_bit) and lower 22 bits (payload = qnan_bits & 0x3f_ffff)
    let d1_bit: u32 = 0;
    let payload: u32 = 0;

    // TODO: Cast f32::INFINITY as u8 and qnan as i32
    let inf_u8: u8 = 0;
    let nan_i32: i32 = -1;

    println!("d1_bit = {:?}, payload = {:?}, inf_u8 = {:?}, nan_i32 = {:?}", d1_bit, payload, inf_u8, nan_i32);
}`,
      },
      {
        id: 'l14-t3',
        slug: 'ieee-snan-decimal-cohorts',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Decode Signaling sNaN (`d1 = 0, payload != 0`) & Decimal64 Cohorts (§3.4(b) & §3.5)',
        goal: 'Run this code to see `rustc` reject mixing `u32` and `i32` (`E0308`) when verifying signaling `sNaN` (`0x7f80_0001`: `E = 255, d1 = 0, payload = 1`) alongside `decimal64` (`p = 16, emax = 384`) bias and cohort parameters. Align `n_digits` to `i32` (or cast `n_digits as i32`) so `is_snan = true, dec64_bias = 398, cohort_size = 14, non_canonical_declets = 24` prints.',
        hint: 'Change "let n_digits: u32 = 3;" to "let n_digits: i32 = 3;" (or cast "(n_digits as i32)").',
        expectedCue: 'First fails with E0308 (i32 vs u32); after fix prints is_snan = true, dec64_bias = 398, cohort_size = 14, non_canonical_declets = 24',
        starterCode: `fn main() {
    // 1. IEEE 754 §3.4(b) & §6.2.1: sNaN has E = 255, d1 = 0, and non-zero 22-bit payload
    let snan: f32 = f32::from_bits(0x7f80_0001);
    let snan_bits: u32 = snan.to_bits();
    let is_snan: bool = ((snan_bits >> 23) & 0xff == 255)
        && (((snan_bits >> 22) & 1) == 0)
        && ((snan_bits & 0x3f_ffff) != 0);

    // 2. IEEE 754 §3.5 Table 3.6: decimal64 has p = 16, emax = 384
    let p: i32 = 16;
    let emax: i32 = 384;
    let n_digits: u32 = 3;

    let dec64_bias: i32 = emax + p - 2;
    let cohort_size: i32 = p - n_digits + 1;
    let non_canonical_declets: i32 = 1024 - 1000;

    println!(
        "is_snan = {:?}, dec64_bias = {:?}, cohort_size = {:?}, non_canonical_declets = {:?}",
        is_snan, dec64_bias, cohort_size, non_canonical_declets
    );
}`,
      },
    ],
    coachNote:
      'Explain IEEE Std 754-2019 §3.4(a)–(b), §6.2.1, §3.5, & §3.7: reserved exponent E = 2^w - 1 for ±Infinity (T = 0) and NaNs (T != 0), §6.2.1 preferred convention for quiet qNaN (d1 = 1) vs signaling sNaN (d1 = 0, payload != 0), why NaN != NaN is true, how Rust §8.2.15 `as` casts saturate ±Infinity and map NaN to 0, and how decimal formats (§3.5) use bias = emax + p - 2, cohorts of p - n + 1 representations, and 10-bit declets (1000 canonical + 24 non-canonical patterns).',
    crossLessonKeywords:
      /\b(infinity|neg_infinity|nan|qnan|snan|payload|cohort|declet|decimal64|decimal128|0x7f80_0000|0x7fc0)\b/,
    topicCheck: {
      match: (stripped) =>
        /\b(?:INFINITY|NEG_INFINITY|NAN|from_bits|to_bits|dec64_bias|cohort|declet)\b/.test(
          stripped
        ) || /0x7f[8c]0/i.test(stripped),
      mismatchReason:
        'Lesson 14 drills must exercise IEEE 754 §3.4(a)–(b)/§3.5 special exponent `E = 2^w - 1` (`INFINITY`, `NAN`, `qNaN`/`sNaN` payloads) or decimal format cohorts/declets.',
    },
  },
];
