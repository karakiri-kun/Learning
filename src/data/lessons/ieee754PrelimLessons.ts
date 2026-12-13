import type { LessonSpec } from '../../types/workbench.ts';

/**
 * Track II Bit-Level Bridge Lessons (Lessons 9–10).
 *
 * Bridges learners from Lesson 6–8 operators into Track III (IEEE Std 754-2019 Clause 3)
 * by building directly on Lesson 2's `0b`/`0x` literals with:
 *   - Lesson 9: 4-Bit Nibble-to-Hex Grouping, Binary Fractions, and Binary Scientific Notation
 *   - Lesson 10: Bit Shifts (<<, >>), Bitmasks (&, |), Field Packing, and .to_bits() vs `as`
 */
export const IEEE754_PRELIM_LESSONS: LessonSpec[] = [
  {
    id: 9,
    slug: 'bit-binary-fractions',
    contentRevision: 2,
    shortLabel: 'Binary & Fractions',
    title: 'Nibble-to-Hex Grouping, Binary Fractions & Scientific Notation',
    track: 'expressions-bits',
    primarySkill: 'ieee754-formats-bits',
    secondarySkills: ['numeric-overflow-casts'],
    sections: ['Track II · Binary & Scientific Notation'],
    summary:
      'Build on Lesson 2\'s 0b and 0x literals: group 8-bit bytes into 4-bit hex nibbles, compute binary fractions (1/2, 1/4, 1/8), see why 0.1 repeats forever in base 2 just like 1/3 repeats in base 10, and understand floating point as base-2 scientific notation.',
    everydayAnalogy:
      'In everyday base-10 math, 1/3 = 0.3333... never ends no matter how many decimal places you write. Computers count in base 2 (powers of 2: 1/2, 1/4, 1/8...), so 0.5 and 0.25 fit cleanly—but 1/10 (0.1) is base-2\'s version of 1/3 and repeats forever!',
    syntaxBreakdownTitle: 'Decode Base-2, Hex & Binary Scientific Notation in Rust',
    syntaxBreakdown: [
      {
        code: '0b1010_u8 == 10_u8   // 8 + 0 + 2 + 0 = 10',
        label: 'Binary Literals (0b) — Powers of 2',
        meaning:
          'Each digit in base 2 (a bit) represents a power of two from right to left: 1, 2, 4, 8, 16, 32, 64, 128. So 0b1010 means (1×8) + (0×4) + (1×2) + (0×1) = 10.',
      },
      {
        code: '0x0F_u8 == 0b0000_1111_u8   // 15',
        label: 'Hexadecimal (0x) — Compact 4-Bit Shorthand',
        meaning:
          'Reading 32 raw 0s and 1s is exhausting, so programmers group every 4 bits into one hex digit (0–9, then A=10, B=11, C=12, D=13, E=14, F=15). One byte (8 bits) is always just 2 hex digits like 0xFF (255).',
      },
      {
        code: '0.5_f64 + 0.25_f64 + 0.125_f64 == 0.875_f64   // true',
        label: 'Binary Fractions (1/2, 1/4, 1/8...)',
        meaning:
          'To the right of the binary point, place values divide by 2 each step: 0.1_2 = 1/2 (0.5), 0.01_2 = 1/4 (0.25), 0.001_2 = 1/8 (0.125). Any fraction built from powers of 2 is 100% exact.',
      },
      {
        code: '0.1_f64 + 0.2_f64 == 0.3_f64   // false!',
        label: 'Why 0.1 Rounds in Base 2 (Just Like 1/3 in Base 10)',
        meaning:
          'Because 10 has a prime factor of 5 (not just 2s), 1/10 = 0.0001100110011..._2 repeats forever in binary. A float only has fixed storage bits, so it must round off the endless tail.',
      },
      {
        code: '6.0 = 1.5 * 4.0 = +1.1_2 * 2^2   // Sign + Digits + Power of 2',
        label: 'What "Floating Point" Actually Means',
        meaning:
          'Just like scientific notation writes 6,500 as 6.5 × 10^3, floating-point stores any number as three pieces: a Sign (+ or -), Precision Digits starting with 1.something, and a Power of 2 (Exponent) that slides ("floats") the point left or right.',
      },
    ],
    howToCode: [
      'Write binary integers with the `0b` prefix (like `0b1111_u8` for `15`) and hex integers with `0x` (like `0x0F_u8` for `15`). Underscores (`0b1010_0101`) are purely for human readability.',
      'Remember that `0b1010_u8`, `0x0A_u8`, and `10_u8` produce the exact same `u8` value in memory—only the way you typed the literal changed.',
      'When multiplying or adding floats in Rust, keep both sides floating-point (`1.5_f64 * 4.0_f64`), because Rust never silently converts an integer like `4_i32` into `f64`.',
    ],
    compilerMentalModel:
      'Every number inside your computer is stored as 0s and 1s. Whole integers (`u8`, `i32`) use fixed place values (1, 2, 4, 8...), so they cannot store tiny fractions or huge astronomical numbers at the same time. Floating-point types (`f32`, `f64`) solve that by storing scientific notation in base 2: a Sign, a Power of 2 (where the binary point floats), and a fixed budget of precision bits!',
    glossaryTerms: [
      {
        term: 'Base 2 (Binary, 0b)',
        plainEnglish:
          'A counting system using only two digits (0 and 1), where each column doubles as you move left (1, 2, 4, 8, 16...) and halves as you move right (1/2, 1/4, 1/8...).',
      },
      {
        term: 'Hexadecimal (Base 16, 0x)',
        plainEnglish:
          'A compact way to write binary: every single hex digit (0–9, A–F) stands for exactly 4 bits (a "nibble"). For example, 0xF is 0b1111 (15) and 0xFF is 0b1111_1111 (255).',
      },
      {
        term: 'Binary Scientific Notation',
        plainEnglish:
          'Writing any non-zero number as (±1.something) × 2^exponent. For example, 6.0 becomes +1.5 × 2^2 (in binary: 1.1_2 × 2^2), and 0.25 becomes +1.0 × 2^-2.',
      },
      {
        term: 'Fixed Precision Budget',
        plainEnglish:
          'Because a float fits inside 32 bits (f32) or 64 bits (f64), it can only keep a fixed number of significant binary digits—anything beyond that budget gets rounded to the nearest representable value.',
      },
    ],
    referenceNotes: [
      'Prelim 1 (Base-2 & Hex): Binary (`0b`), hexadecimal (`0x`), and decimal literals all compile to identical integer values in Rust; each hex digit maps cleanly to exactly 4 bits (`0x0`..=`0xF` = `0b0000`..=`0b1111`).',
      'Prelim 1 (Binary Fractions): Fractional bit columns represent negative powers of 2 (`2^-1 = 0.5`, `2^-2 = 0.25`, `2^-3 = 0.125`). Fractions whose reduced denominator is a power of 2 terminate cleanly in binary; fractions like `1/10 = 0.1` repeat infinitely.',
      'Prelim 1 (Floating Point = Scientific Notation): A floating-point number separates a value into three parts—Sign (`+`/`-`), Significand (precision digits `1.xxx`), and Exponent (power of `2` that slides the binary point)—allowing one 32-bit or 64-bit box to cover both tiny fractions and huge magnitudes.',
    ],
    specTableHeading: 'Quick Cheat Sheet — 4-Bit Binary, Hex Digits & Powers of 2',
    specTable: [
      { item: 'Binary 0b0000 .. 0b1001', specDetail: 'Hex 0x0 .. 0x9', rangeOrRule: 'Decimal 0 .. 9 (exact 4-bit mapping)' },
      { item: 'Binary 0b1010 .. 0b1111', specDetail: 'Hex 0xA .. 0xF', rangeOrRule: 'Decimal 10 (A), 11 (B), 12 (C), 13 (D), 14 (E), 15 (F)' },
      { item: 'Binary Fractions', specDetail: '0.1₂ = 0.5 · 0.01₂ = 0.25 · 0.001₂ = 0.125', rangeOrRule: 'Sum of 1/2^k terminates cleanly; 1/10 (0.1) repeats forever' },
      { item: 'Scientific Form (±1.xxx × 2^e)', specDetail: '6.0 = 1.5 × 2² · 0.75 = 1.5 × 2⁻¹', rangeOrRule: 'The exponent slides ("floats") the binary point left or right' },
    ],
    starterCode: `fn main() {
    // 1. Binary (0b), Hex (0x), and Decimal are the exact same number in memory
    let as_bin: u8 = 0b0000_1010; // 8 + 2 = 10
    let as_hex: u8 = 0x0A;        // A in hex = 10
    let same_ten: bool = (as_bin == 10) && (as_hex == 10);

    // 2. Powers-of-2 fractions fit cleanly in binary, while 0.1 repeats forever
    let exact_bin_sum: bool = (0.5_f64 + 0.25_f64 + 0.125_f64) == 0.875_f64;
    let tenth_rounds: bool = (0.1_f64 + 0.2_f64) != 0.3_f64;

    // 3. Binary scientific notation: 6.0 = (+1.5) * 2^2 = (+1.5) * 4.0
    let significand: f64 = 1.5_f64;
    let scale_power_of_two: f64 = 4.0_f64; // 2^2
    let scientific_six: f64 = significand * scale_power_of_two;

    println!("same_ten = {:?}, exact_bin_sum = {:?}, tenth_rounds = {:?}", same_ten, exact_bin_sum, tenth_rounds);
    println!("scientific_six = {:?}", scientific_six);
}`,
    miniTasks: [
      {
        id: 'l9-t1',
        slug: 'bit-nibble-hex-grouping',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Group an 8-Bit Byte into Two 4-Bit Hex Nibbles',
        goal: 'Building on Lesson 2\'s `0b`/`0x` literals, every 4 bits form one hex digit: `1010` = `A` (10) and `1111` = `F` (15), so `0b1010_1111` = `0xAF` = `175`. Update `bin_byte` from `0b1010_1110` to `0b1010_1111` and `hex_byte` from `0xAE` to `0xAF` so `byte_dec = 175, nibbles_match = true` prints.',
        hint: 'Change "let bin_byte: u8 = 0b1010_1110;" to "let bin_byte: u8 = 0b1010_1111;" and "let hex_byte: u8 = 0xAE;" to "let hex_byte: u8 = 0xAF;".',
        expectedCue: 'Prints byte_dec = 175, nibbles_match = true',
        starterCode: `fn main() {
    // High 4-bit nibble 1010 = 0xA (10), low 4-bit nibble 1111 = 0xF (15) => 10*16 + 15 = 175
    // TODO: Update the low nibble from 1110 (E) -> 1111 (F) in both binary and hex
    let bin_byte: u8 = 0b1010_1110;
    let hex_byte: u8 = 0xAE;

    let byte_dec: u8 = bin_byte;
    let nibbles_match: bool = (bin_byte == hex_byte) && (byte_dec == 175);

    println!("byte_dec = {:?}, nibbles_match = {:?}", byte_dec, nibbles_match);
}`,
      },
      {
        id: 'l9-t2',
        slug: 'bit-dyadic-vs-tenth',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Build 0.875 from Binary Fractions (1/2 + 1/4 + 1/8)',
        goal: 'In binary, `0.111_2 = 1/2 + 1/4 + 1/8 = 0.875`. Set `binary_fraction_exact` to `(0.5_f64 + 0.25_f64 + 0.125_f64) == 0.875_f64`, and set `decimal_tenth_rounds` to `(0.1_f64 + 0.2_f64) != 0.3_f64` so both print `true`.',
        hint: 'Write "let binary_fraction_exact: bool = (0.5_f64 + 0.25_f64 + 0.125_f64) == 0.875_f64;" and "let decimal_tenth_rounds: bool = (0.1_f64 + 0.2_f64) != 0.3_f64;".',
        expectedCue: 'Prints binary_fraction_exact = true, decimal_tenth_rounds = true',
        starterCode: `fn main() {
    // TODO: Sum 0.5_f64 + 0.25_f64 + 0.125_f64 and compare == 0.875_f64
    let binary_fraction_exact: bool = false;

    // TODO: Confirm (0.1_f64 + 0.2_f64) != 0.3_f64 because 1/10 repeats forever in base 2
    let decimal_tenth_rounds: bool = false;

    println!(
        "binary_fraction_exact = {:?}, decimal_tenth_rounds = {:?}",
        binary_fraction_exact, decimal_tenth_rounds
    );
}`,
      },
      {
        id: 'l9-t3',
        slug: 'bit-scientific-exponent',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Fix `^` Used as Exponent in Binary Scientific Notation (1.5 × 2²)',
        goal: 'Run this code to catch a classic Rust gotcha: `^` is bitwise XOR (never exponentiation!), so `rustc` rejects `2.0_f64 ^ 2.0_f64` (`E0369`). Replace `2.0_f64 ^ 2.0_f64` with `4.0_f64` (or `2.0_f64 * 2.0_f64`) so `sci_value = 6.0, matches_six = true` prints.',
        hint: 'Change "let power_of_two: f64 = 2.0_f64 ^ 2.0_f64;" to "let power_of_two: f64 = 4.0_f64;" (or "2.0_f64 * 2.0_f64").',
        expectedCue: 'First fails with E0369 (^ is XOR, not power); after fix prints sci_value = 6.0, matches_six = true',
        starterCode: `fn main() {
    // Binary scientific notation for 6.0 is (+1.1_2) * 2^2 = 1.5 * 4.0
    // Beginner bug: in Rust, ^ is XOR (not exponentiation!), so floats reject ^
    let significand: f64 = 1.5_f64;
    let power_of_two: f64 = 2.0_f64 ^ 2.0_f64;

    let sci_value: f64 = significand * power_of_two;
    let matches_six: bool = sci_value == 6.0_f64;

    println!("sci_value = {:?}, matches_six = {:?}", sci_value, matches_six);
}`,
      },
    ],
    coachNote:
      'Preliminary Track II Lesson 1 (no IEEE 754 clause jargon yet): build gentle, plain-English intuition for binary literals (0b), hex 4-bit shorthand (0x), binary fractional place values (1/2, 1/4, 1/8), why 0.1 repeats in base 2 just like 1/3 repeats in base 10, and how floating-point is binary scientific notation (±1.something * 2^exponent).',
    crossLessonKeywords:
      /\b(binary|hex|hexadecimal|0b|0x|nibble|scientific\s+notation|base\s*2|fraction|0\.875|0\.125|floating\s+point)\b/,
    topicCheck: {
      match: (stripped) =>
        /0b[01_]+/i.test(stripped) ||
        /0x[0-9a-f_]+/i.test(stripped) ||
        /\b(?:0\.5|0\.25|0\.125|0\.875|1\.5)\b/.test(stripped) ||
        /\b(?:f32|f64)\b/.test(stripped),
      mismatchReason:
        'Lesson 9 drills must practice binary/hex literals (`0b`/`0x`), binary fractions (`0.5`, `0.25`, `0.125`), or binary scientific notation (`f32`/`f64`).',
    },
  },
  {
    id: 10,
    slug: 'bit-shifts-masks',
    contentRevision: 1,
    shortLabel: 'Shifts, Masks & Bits',
    title: 'Bit Shifts, Masks & Peeking Inside Floats (<<, >>, &, |, .to_bits())',
    track: 'expressions-bits',
    primarySkill: 'ieee754-formats-bits',
    secondarySkills: ['operators-precedence-logic'],
    sections: ['Track II · Bitwise Tools & .to_bits()'],
    summary:
      'Practice the exact four bit-level tools you will use throughout IEEE 754—left shift (<<), right shift (>>), stencil mask (&), and field glue (|)—on simple 8-bit integers first, then discover why val.to_bits() shows raw float switches instead of truncating like `as u32`.',
    everydayAnalogy:
      'These bit-level tools (`<<`, `>>`, `&`, `|`) are called **bitwise operators**. Think of an integer\'s bits like a row of numbered light switches: `<<` and `>>` slide patterns left or right, `&` places a stencil pattern (called a **bitmask**) over the panel so only chosen switches show through, and `|` glues separate switch groups onto the same panel.',
    syntaxBreakdownTitle: 'Decode the 5 Bit-Inspection Tools Needed for IEEE 754',
    syntaxBreakdown: [
      {
        code: '1u8 << 3 == 8   // 0b0000_0001 slides left 3 spots -> 0b0000_1000',
        label: 'Left Shift (<<) — Move Bits Left / Multiply by 2^n',
        meaning:
          'Shifting left by n moves every bit n columns toward the higher end and fills the empty right slots with 0s. `1 << n` is also the cleanest way to build 2^n (1<<0=1, 1<<1=2, 1<<3=8).',
      },
      {
        code: '0b1010_0110_u8 >> 4 == 0b0000_1010   // 10',
        label: 'Right Shift (>>) — Slide Upper Bits Down to Slot 0',
        meaning:
          'Shifting an unsigned integer right by n drops the lowest n bits and slides the upper bits down to the bottom so you can read them as a normal number.',
      },
      {
        code: '0b1010_0110_u8 & 0b0000_1111 == 0b0000_0110   // 6 (0x0F mask)',
        label: 'Bitwise AND (&) — Stencil Mask to Keep Selected Bits',
        meaning:
          'AND compares each bit pair: 1 & 1 = 1, everything else = 0. Wherever your mask has a 1 (like 0x0F = 0b0000_1111), the original bit passes through; wherever the mask has a 0, the bit is erased to 0.',
      },
      {
        code: '(0b1010_u8 << 4) | 0b0101_u8 == 0b1010_0101   // 165',
        label: 'Bitwise OR (|) — Glue Non-Overlapping Fields Together',
        meaning:
          'OR sets a bit to 1 if EITHER side has a 1. After shifting an upper field left with `<<`, OR (`|`) combines it cleanly with a lower field into one packed integer.',
      },
      {
        code: '1.5_f32 as u32 == 1   vs   1.5_f32.to_bits() == 0x3fc0_0000',
        label: 'Math Cast (`as u32`) vs. Raw Bit X-Ray (`.to_bits()`)',
        meaning:
          '`1.5_f32 as u32` throws away `.5` and gives `1`. Calling `.to_bits()` with a dot on a value is called a **method** call: `1.5_f32.to_bits()` does NO math conversion—it takes an X-ray of the exact 32 raw 0/1 switches stored in memory so you can inspect them with `>>` and `&`!',
      },
    ],
    howToCode: [
      'Always wrap shifts in parentheses before masking or comparing, e.g. `(packed >> 4) & 0x0f`, so the order of operations is crystal clear to both humans and `rustc`.',
      'Use `0x0f` (`0b0000_1111`) to keep the bottom 4 bits, `0xff` (`0b1111_1111`) to keep the bottom 8 bits, and `& 1` to keep just a single bit after shifting it down to slot 0.',
      'Never apply `>>` or `&` directly to an `f32` or `f64`—call `.to_bits()` first to turn `f32` into `u32` (or `f64` into `u64`), then shift and mask the integer bits.',
    ],
    compilerMentalModel:
      'In Rust, bitwise shifts (`<<`, `>>`) and masks (`&`, `|`) are only defined on integers (`u8`, `u32`, `u64`, etc.), never directly on floats (`f32`, `f64`). Calling `.to_bits()` crosses that bridge cleanly: it hands you the float\'s exact 32-bit `u32` (or 64-bit `u64`) switchboard so you can read its top sign bit (`bits >> 31`)—and in Lessons 11–14, its exponent and precision fields!',
    glossaryTerms: [
      {
        term: 'Bit Shift (<< and >>)',
        plainEnglish:
          'Slides every bit in an integer left (`<<`) or right (`>>`) by a chosen count. Great for moving a field into place before packing (`<<`) or moving a field down to bit 0 to read it (`>>`).',
      },
      {
        term: 'Bitmask (&)',
        plainEnglish:
          'An integer pattern of 1s and 0s combined with `&` to isolate only the bits you care about (like `& 0x0f` for the lowest 4 bits, or `& 1` for just the lowest 1 bit).',
      },
      {
        term: 'Bit Packing (|)',
        plainEnglish:
          'Combining multiple smaller numbers into one wider integer by shifting each field to its own non-overlapping bit range and joining them with `|`. This is exactly how IEEE 754 packs Sign, Exponent, and Significand into 32 or 64 bits.',
      },
      {
        term: '.to_bits() vs. `as u32`',
        plainEnglish:
          '`as u32` converts a float\'s mathematical value into a whole integer (dropping fractions). `.to_bits()` leaves all 32 raw memory bits untouched and reinterprets them as a `u32` so you can inspect the IEEE 754 layout.',
      },
    ],
    referenceNotes: [
      'Prelim 2 (Shifts & Masks): On unsigned integers (`u8`, `u32`, `u64`), `x << k` shifts bits left by `k`, `x >> k` shifts bits right by `k` (zero-filling from the top), `x & mask` keeps only bit positions where `mask` has a `1`, and `a | b` merges non-overlapping bit fields.',
      'Prelim 2 (Packing & Unpacking Fields): Two 4-bit nibbles `high` and `low` pack into one `u8` via `let packed = (high << 4) | low;` and unpack via `let high = (packed >> 4) & 0x0f;` and `let low = packed & 0x0f;`—the exact same pattern IEEE 754 uses for `(S, E, T)`.',
      'Prelim 2 (`.to_bits()` X-Ray): Rust forbids bitwise shifts directly on `f32`/`f64` (E0369). Calling `val.to_bits()` yields the raw 32-bit `u32` (for `f32`) or 64-bit `u64` (for `f64`) memory representation without numeric truncation; the top bit (`bits >> 31` for `f32`) is always the sign bit (`0` = `+`, `1` = `-`).',
    ],
    specTableHeading: 'Bit-Slicing Toolkit — From Tiny 8-Bit Bytes to 32-Bit Floats',
    specTable: [
      { item: 'Left Shift `1u8 << n`', specDetail: 'Moves 1 bit left n places', rangeOrRule: '1<<0 = 1, 1<<2 = 4, 1<<3 = 8 (builds 2^n)' },
      { item: 'Right Shift `x >> n`', specDetail: 'Moves upper bits down n places', rangeOrRule: 'For f32 bits: `bits >> 31` moves top sign bit down to slot 0' },
      { item: 'Mask `x & mask`', specDetail: 'Keeps only 1-bit positions', rangeOrRule: '`& 1` keeps 1 bit · `& 0x0f` keeps 4 bits · `& 0xff` keeps 8 bits' },
      { item: 'Pack `(hi << 4) | lo`', specDetail: 'Glues fields into one integer', rangeOrRule: 'Preview of IEEE 754: `(s << 31) | (e << 23) | t`' },
    ],
    starterCode: `fn main() {
    // 1. Shift left (<<) to build powers of 2, and mask (&) to slice out bits
    let eight: u8 = 1u8 << 3;                      // 0b0000_1000 = 8
    let byte: u8 = 0b1010_0110;                    // high 4 bits = 10, low 4 bits = 6
    let low_nibble: u8 = byte & 0x0f;              // 0b0000_1111 stencil keeps 6
    let high_nibble: u8 = (byte >> 4) & 0x0f;      // slide top 4 bits down -> 10

    // 2. Pack two 4-bit fields back into one byte with << and |
    let repacked: u8 = (high_nibble << 4) | low_nibble;

    // 3. X-ray a float's raw 32 bits with .to_bits() (vs math cast 'as i32')
    let neg_val: f32 = -1.5_f32;
    let truncated_int: i32 = neg_val as i32;       // -1 (drops .5)
    let top_sign_bit: u32 = neg_val.to_bits() >> 31; // 1 means negative!

    println!("eight = {:?}, high = {:?}, low = {:?}, repacked == byte = {:?}", eight, high_nibble, low_nibble, repacked == byte);
    println!("truncated_int = {:?}, top_sign_bit = {:?}", truncated_int, top_sign_bit);
}`,
    miniTasks: [
      {
        id: 'l10-t1',
        slug: 'bit-shift-mask-nibble',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Shift a Bit Left (<<) and Mask the Bottom 4 Bits (&)',
        goal: 'Run this snippet to see `1u8 << 3` produce `8` while `0b1010_0110 & 0x03` only keeps the bottom 2 bits (`2`). Update the mask from `0x03` to `0x0f` (or `0b0000_1111`) so all 4 bottom bits survive and `shifted = 8, low_nibble = 6` prints.',
        hint: 'Change "let low_nibble: u8 = byte & 0x03;" to "let low_nibble: u8 = byte & 0x0f;" (or "0b0000_1111").',
        expectedCue: 'Prints shifted = 8, low_nibble = 6',
        starterCode: `fn main() {
    let shifted: u8 = 1u8 << 3;
    let byte: u8 = 0b1010_0110; // Top 4 bits = 1010 (10), bottom 4 bits = 0110 (6)

    // TODO: Change mask 0x03 (2 bits) to 0x0f (4 bits: 0b0000_1111) to keep all 4 bottom bits
    let low_nibble: u8 = byte & 0x03;

    println!("shifted = {:?}, low_nibble = {:?}", shifted, low_nibble);
}`,
      },
      {
        id: 'l10-t2',
        slug: 'bit-pack-unpack-byte',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Pack and Unpack Two 4-Bit Fields in One Byte (<<, |, >>, &)',
        goal: 'Practice the exact pack/unpack pattern used by IEEE 754 on a tiny 1-byte example: set `packed` to `(high << 4) | low` (`165`), then unpack `high_back` with `(packed >> 4) & 0x0f` (`10`) and `low_back` with `packed & 0x0f` (`5`).',
        hint: 'Write "let packed: u8 = (high << 4) | low;", "let high_back: u8 = (packed >> 4) & 0x0f;", and "let low_back: u8 = packed & 0x0f;".',
        expectedCue: 'Prints packed = 165, high_back = 10, low_back = 5',
        starterCode: `fn main() {
    let high: u8 = 0b1010; // 10
    let low: u8 = 0b0101;  // 5

    // TODO: Pack high into the top 4 bits and low into the bottom 4 bits using << and |
    let packed: u8 = 0;

    // TODO: Unpack high_back and low_back from packed using >> and &
    let high_back: u8 = 0;
    let low_back: u8 = 0;

    println!("packed = {:?}, high_back = {:?}, low_back = {:?}", packed, high_back, low_back);
}`,
      },
      {
        id: 'l10-t3',
        slug: 'bit-to-bits-sign',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Use .to_bits() Before Shifting a Float\'s Sign Bit (Fix E0369)',
        goal: 'Run this code to see `rustc` reject `num >> 31` (`E0369`: bitwise shift is not allowed directly on `f32`). Call `num.to_bits() >> 31` to X-ray the raw 32-bit pattern first so `as_int = -1, sign_bit = 1` prints.',
        hint: 'Change "let sign_bit: u32 = num >> 31;" to "let sign_bit: u32 = num.to_bits() >> 31;".',
        expectedCue: 'First fails with E0369 (cannot shift f32); after fix prints as_int = -1, sign_bit = 1',
        starterCode: `fn main() {
    let num: f32 = -1.5_f32;

    // Math cast drops the fractional .5 part
    let as_int: i32 = num as i32;

    // Bitwise >> only works on integers—call .to_bits() on num first!
    let sign_bit: u32 = num >> 31;

    println!("as_int = {:?}, sign_bit = {:?}", as_int, sign_bit);
}`,
      },
    ],
    coachNote:
      'Preliminary Track II Lesson 2 (bitwise prerequisites for IEEE 754): teach left shift (<<), right shift (>>), stencil mask (&), field packing (|), and the clear difference between math cast (`as u32`/`as i32`) and raw bit-pattern inspection (`.to_bits()`) before moving into IEEE 754 Clause 3.',
    crossLessonKeywords:
      /\b(shift|bitshift|bitmask|mask|nibble|pack|unpack|bitwise|<<|>>|to_bits|sign\s+bit)\b/,
    topicCheck: {
      match: (stripped) =>
        /(?:<<|>>)/.test(stripped) ||
        /\bto_bits\b/.test(stripped) ||
        (/&\s*(?:0x[0-9a-f_]+|0b[01_]+|\d+)/i.test(stripped) && /\b(?:u8|u16|u32|u64)\b/.test(stripped)),
      mismatchReason:
        'Lesson 10 drills must practice bitwise shifts (`<<`, `>>`), bitmasks (`&`, `|`), field packing, or `.to_bits()` float bit inspection.',
    },
  },
];
