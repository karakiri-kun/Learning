import type { CampCuratedCodingDrill } from './scalarCompoundCuratedDrills.ts';

/**
 * Track II — Expressions & Operators (Lessons 6–8: as casts, comparisons, logical/bitwise ops) curated coding drills.
 */
export const OPERATOR_CURATED_DRILLS: readonly CampCuratedCodingDrill[] = [
  {
    id: 'camp-bug-shadowing-vs-mut',
    mode: 'fix-bug',
    nuanceId: 'shadowing-vs-mut',
    skillFocus: 'mutability-shadowing',
    lessons: [1, 4, 6],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Type-Changing Reassignment Into Tuple',
      explanation:
        'This program tries to overwrite a `mut bool` binding with a `u8` cast (`E0308`). In Rust, `mut` only mutates values of the same static type, whereas shadowing with `let` creates a fresh binding that can change type (§8.1, §10.1.1).',
      requirements: [
        'Keep `flag` starting as `bool = true`, then convert it to `u8` via `as u8` without triggering `E0308`.',
        'Use shadowing with `let` instead of mutating `flag` to a different type.',
        'Build `status: (u8, bool)` and print `(1, false)`.',
      ],
      specCitations: ['§8.1', '§10.1.1', '§8.2.7'],
      hints: [
        'Changing a binding’s type requires a new `let flag: u8 = ...;` declaration rather than reassigning `mut flag`.',
        'Once shadowed, `mut` is not even needed on the first `let flag: bool = true;`.',
      ],
      starterCode: `fn main() {\n    let mut flag: bool = true;\n    flag = flag as u8;\n    let status: (u8, bool) = (flag, false);\n    println!("{:?}", status);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(1, false)',
        rustAssertions: [
          'assert_eq!(flag, 1u8);',
          'assert_eq!(status, (1u8, false));',
        ],
        requireExplicitCast: true,
      },
    },
  },
  {
    id: 'camp-bug-char-u8-only',
    mode: 'fix-bug',
    nuanceId: 'char-u8-vs-u32',
    skillFocus: 'unicode-scalars',
    lessons: [3, 4, 6],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Invalid `u32 as char` Cast (`E0604`)',
      explanation:
        'Rust rejects `u32 as char` at compile time (`E0604`) because `u32` can hold UTF-16 surrogates and values above `0x10FFFF`. Only `u8` is guaranteed to be a valid Unicode scalar value for `as char` (§8.2.7, §10.1.3).',
      requirements: [
        'Change the source integer type so `as char` compiles cleanly without `E0604`.',
        'Keep `letter` as `char` representing `\'A\'` and `pair` as `(char, u32)`.',
        'Print `(\'A\', 65)` to stdout.',
      ],
      specCitations: ['§8.2.7', '§10.1.3'],
      hints: [
        'Change `code` from `u32` to `u8` so `code as char` is statically valid.',
        'Casting back `letter as u32` is always legal for any `char`.',
      ],
      starterCode: `fn main() {\n    let code: u32 = 65;\n    let letter: char = code as char;\n    let pair: (char, u32) = (letter, letter as u32);\n    println!("{:?}", pair);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: "('A', 65)",
        rustAssertions: [
          'assert_eq!(code, 65u8);',
          "assert_eq!(letter, 'A');",
          "assert_eq!(pair, ('A', 65u32));",
        ],
        requireExplicitCast: true,
      },
    },
  },
  {
    id: 'camp-bug-array-usize-index',
    mode: 'fix-bug',
    nuanceId: 'array-type-len-usize',
    skillFocus: 'array-types-bounds',
    lessons: [5, 6],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Non-`usize` Array Index (`E0277`)',
      explanation:
        'Fixed arrays `[T; N]` can only be indexed by `usize` (§8.2.6, §10.1.5). Indexing `scores` with a `u8` triggers `E0277` because Rust never implicitly widens integers.',
      requirements: [
        'Keep `scores` as `[u16; 3] = [10, 20, 30]`.',
        'Index the third element (`30`) using a valid `usize` index.',
        'Compile cleanly and print `30`.',
      ],
      specCitations: ['§8.2.6', '§10.1.5', '§8.2.7'],
      hints: [
        'Either cast `idx as usize` inside `scores[idx as usize]` or annotate `idx: usize = 2`.',
      ],
      starterCode: `fn main() {\n    let scores: [u16; 3] = [10, 20, 30];\n    let idx: u8 = 2;\n    let picked: u16 = scores[idx];\n    println!("{}", picked);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '30',
        rustAssertions: [
          'assert_eq!(scores, [10u16, 20, 30]);',
          'assert_eq!(picked, 30u16);',
        ],
      },
    },
  },
  {
    id: 'camp-bug-explicit-int-cast',
    mode: 'fix-bug',
    nuanceId: 'int-wrap-truncation',
    skillFocus: 'numeric-overflow-casts',
    lessons: [2, 6],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Missing Explicit `as` Cast on Narrowing Signed Integer',
      explanation:
        'Rust never implicitly converts between distinct integer types (`E0308`). Use an explicit two’s-complement `as u8` cast so `-2i16` truncates cleanly to its low 8 bits (`254`) (§8.2.7).',
      requirements: [
        'Keep `raw: i16 = -2` and `byte: u8`.',
        'Convert `raw` into `byte` with an explicit `as u8` cast.',
        'Print `(-2, 254)` via `pair`.',
      ],
      specCitations: ['§8.2.7', '§10.1.2'],
      hints: [
        'Change `let byte: u8 = raw;` to `let byte: u8 = raw as u8;`.',
      ],
      starterCode: `fn main() {\n    let raw: i16 = -2;\n    let byte: u8 = raw;\n    let pair: (i16, u8) = (raw, byte);\n    println!("{:?}", pair);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(-2, 254)',
        rustAssertions: [
          'assert_eq!(raw, -2i16);',
          'assert_eq!(byte, 254u8);',
          'assert_eq!(pair, (-2i16, 254u8));',
        ],
        requireExplicitCast: true,
      },
    },
  },
  {
    id: 'camp-bug-chained-comparison',
    mode: 'fix-bug',
    nuanceId: 'no-chained-cmp',
    skillFocus: 'operators-precedence-logic',
    lessons: [7, 8],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Chained Comparison Operator Error',
      explanation:
        'Comparison operators (`<`, `<=`, `>`, `>=`, `==`, `!=`) are non-associative in Rust (§8.2.5) and cannot be chained like `10 < temp < 30`. Split the bounds using `&&`.',
      requirements: [
        'Keep `temp: i32 = 22` and `in_range: bool`.',
        'Rewrite the range check as two comparisons joined with `&&`.',
        'Compile cleanly and print `true`.',
      ],
      specCitations: ['§8.2.5', '§8.2.6'],
      hints: [
        'Replace `10 < temp < 30` with `10 < temp && temp < 30`.',
      ],
      starterCode: `fn main() {\n    let temp: i32 = 22;\n    let in_range: bool = 10 < temp < 30;\n    println!("{}", in_range);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: 'true',
        rustAssertions: [
          'assert_eq!(temp, 22i32);',
          'assert_eq!(in_range, true);',
        ],
      },
    },
  },
  {
    id: 'curated-l6-bug-explicit-cast',
    mode: 'fix-bug',
    nuanceId: 'int-wrap-truncation',
    skillFocus: 'numeric-overflow-casts',
    lessons: [6],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Missing `as i32` Float-to-Integer Truncating Cast',
      explanation:
        'In Lesson 6 (§8.2.15), assigning an `f64` to an `i32` requires an explicit `as i32` cast, which truncates toward zero (`-4.9 -> -4`).',
      requirements: [
        'Keep `reading: f64 = -4.9;`.',
        'Convert `reading` into `truncated: i32` using `as i32`.',
        'Print `-4` to stdout.',
      ],
      specCitations: ['§8.2.15'],
      hints: [
        'Write `let truncated: i32 = reading as i32;`.',
      ],
      starterCode: `fn main() {\n    let reading: f64 = -4.9;\n    let truncated: i32 = reading;\n    println!("{:?}", truncated);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '-4',
        rustAssertions: ['assert_eq!(truncated, -4i32);'],
        requireExplicitCast: true,
      },
    },
  },
  {
    id: 'curated-l7-bug-comparison-types',
    mode: 'fix-bug',
    nuanceId: 'no-chained-cmp',
    skillFocus: 'operators-precedence-logic',
    lessons: [7],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Mixed-Type Relational Comparison (`u8` vs `u16`)',
      explanation:
        'In Lesson 7 (§8.2.8), relational operators (`<`, `>`, `==`, `!=`) require identical types on both sides. Cast `low as u16` before comparing with `high: u16`.',
      requirements: [
        'Keep `low: u8 = 40` and `high: u16 = 300`.',
        'Cast `low as u16` in the `<` comparison to compute `ordered: bool`.',
        'Print `true` to stdout.',
      ],
      specCitations: ['§8.2.8', '§8.2.15'],
      hints: [
        'Change `low < high` to `(low as u16) < high`.',
      ],
      starterCode: `fn main() {\n    let low: u8 = 40;\n    let high: u16 = 300;\n    let ordered: bool = low < high;\n    println!("{:?}", ordered);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: 'true',
        rustAssertions: [
          'assert_eq!(low, 40u8);',
          'assert_eq!(high, 300u16);',
          'assert_eq!(ordered, true);',
        ],
        requireExplicitCast: true,
      },
    },
  },
  {
    id: 'curated-l8-bug-bitwise-precedence',
    mode: 'fix-bug',
    nuanceId: 'op-precedence-bool-xor',
    skillFocus: 'operators-precedence-logic',
    lessons: [8],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Bitwise `&` vs `==` Operator Precedence Bug',
      explanation:
        'In Lesson 8 (§8.2.4, §8.2.8), `==` binds tighter than `&` unless parenthesized (`flags & 0b0100 == 0b0100` tries to compute `flags & true` -> `E0308`). Wrap the mask in parentheses.',
      requirements: [
        'Keep `flags: u8 = 0b0101;`.',
        'Parenthesize `(flags & 0b0100) == 0b0100` to assign `bit2_set: bool`.',
        'Print `true` to stdout.',
      ],
      specCitations: ['§8.2.4', '§8.2.8'],
      hints: [
        'Write `let bit2_set: bool = (flags & 0b0100) == 0b0100;`.',
      ],
      starterCode: `fn main() {\n    let flags: u8 = 0b0101;\n    let bit2_set: bool = flags & 0b0100 == 0b0100;\n    println!("{:?}", bit2_set);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: 'true',
        rustAssertions: [
          'assert_eq!(flags, 5u8);',
          'assert_eq!(bit2_set, true);',
        ],
      },
    },
  },
  {
    id: 'camp-scratch-shadowing-chain',
    mode: 'scratch-challenge',
    nuanceId: 'shadowing-vs-mut',
    skillFocus: 'mutability-shadowing',
    lessons: [1, 4, 6],
    drill: {
      mode: 'scratch-challenge',
      title: 'Triple Type-Changing Shadow Chain Without `mut`',
      explanation:
        'Prove you can transform a binding across three distinct types (`bool` -> `u8` -> `(u8, bool)`) purely through shadowing (`let`) with zero `mut` bindings (§8.1, §10.1.1, §8.2.7).',
      requirements: [
        'Bind immutable `let state: bool = true;` (do NOT use `mut`).',
        'Shadow `state` as `u8` using `state as u8`.',
        'Shadow `state` a third time as `(u8, bool)` set to `(state, false)`.',
        'Print `state` with `{:?}` so stdout is `(1, false)`.',
      ],
      specCitations: ['§8.1', '§10.1.1', '§8.2.7'],
      hints: [
        'Each `let state: ... = ...;` reads the previous `state` before hiding it.',
        'Finish with `println!("{:?}", state);`.',
      ],
      starterCode: `fn main() {\n    // TODO: Shadow state across bool -> u8 -> (u8, bool) with zero mut bindings\n}`,
      verdict: 'info',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(1, false)',
        rustAssertions: ['assert_eq!(state, (1u8, false));'],
        forbidMut: true,
        requireExplicitCast: true,
      },
    },
  },
  {
    id: 'camp-scratch-twos-complement-cast',
    mode: 'scratch-challenge',
    nuanceId: 'int-wrap-truncation',
    skillFocus: 'numeric-overflow-casts',
    lessons: [2, 6],
    drill: {
      mode: 'scratch-challenge',
      title: 'Signed Narrowing Truncation + Unsigned Zero-Extension',
      explanation:
        'Construct a live demonstration showing that `i16 -> u8` truncates in two’s complement (`-1 -> 255`) and then `u8 -> u16` zero-extends (`255 -> 255`) rather than sign-extending (§8.2.7).',
      requirements: [
        'Bind `let raw: i16 = -1;`.',
        'Cast `raw as u8` into `let byte: u8`.',
        'Cast `byte as u16` into `let wide: u16`.',
        'Print `(byte, wide)` with `{:?}` so stdout is `(255, 255)`.',
      ],
      specCitations: ['§8.2.7', '§10.1.2'],
      hints: [
        'Use explicit type annotations on `raw`, `byte`, and `wide`.',
        'Print with `println!("{:?}", (byte, wide));`.',
      ],
      starterCode: `fn main() {\n    // TODO: Cast -1i16 -> u8 -> u16 and print (byte, wide)\n}`,
      verdict: 'info',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(255, 255)',
        rustAssertions: [
          'assert_eq!(raw, -1i16);',
          'assert_eq!(byte, 255u8);',
          'assert_eq!(wide, 255u16);',
        ],
        requireExplicitCast: true,
      },
    },
  },
  {
    id: 'camp-scratch-char-scalar-roundtrip',
    mode: 'scratch-challenge',
    nuanceId: 'char-u8-vs-u32',
    skillFocus: 'unicode-scalars',
    lessons: [3, 4, 6],
    drill: {
      mode: 'scratch-challenge',
      title: 'Legal `u8 as char` Scalar Roundtrip Into Tuple',
      explanation:
        'Prove the exact asymmetric cast rule between integers and `char`: `u8 as char` is valid, and `char as u32` extracts the 4-byte Unicode scalar code point (§8.2.7, §10.1.3).',
      requirements: [
        'Bind `let code: u8 = 66;`.',
        'Cast `code as char` into `let letter: char`.',
        'Cast `letter as u32` into `let scalar: u32`.',
        'Print `(letter, scalar)` with `{:?}` so stdout is `(\'B\', 66)`.',
      ],
      specCitations: ['§8.2.7', '§10.1.3'],
      hints: [
        'ASCII 66 corresponds to `\'B\'`.',
        'Use `println!("{:?}", (letter, scalar));`.',
      ],
      starterCode: `fn main() {\n    // TODO: Convert 66u8 -> char -> u32 and print the (char, u32) tuple\n}`,
      verdict: 'info',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: "('B', 66)",
        rustAssertions: [
          'assert_eq!(code, 66u8);',
          "assert_eq!(letter, 'B');",
          'assert_eq!(scalar, 66u32);',
        ],
        requireExplicitCast: true,
      },
    },
  },
  {
    id: 'camp-scratch-array-bool-index',
    mode: 'scratch-challenge',
    nuanceId: 'array-type-len-usize',
    skillFocus: 'array-types-bounds',
    lessons: [1, 5, 6, 7],
    drill: {
      mode: 'scratch-challenge',
      title: 'Mutable Repeat Array Indexed by `bool as usize`',
      explanation:
        'Combine a mutable `[u8; 4]` repeat array, a `bool as usize` index cast, and a comparison expression without any control flow (§10.1.5, §8.2.7, §8.2.5).',
      requirements: [
        'Create `let mut buf: [u8; 4] = [5; 4];`.',
        'Use `true as usize` as the index to update `buf[true as usize] = 9;`.',
        'Compute `let higher: bool = buf[1] > buf[0];`.',
        'Print `(buf, higher)` with `{:?}` so stdout is `([5, 9, 5, 5], true)`.',
      ],
      specCitations: ['§10.1.5', '§8.2.7', '§8.2.5'],
      hints: [
        '`true as usize` evaluates to `1`, which updates the second slot of `buf`.',
      ],
      starterCode: `fn main() {\n    // TODO: Mutate a [u8; 4] repeat array at index (true as usize) and print (buf, buf[1] > buf[0])\n}`,
      verdict: 'info',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '([5, 9, 5, 5], true)',
        rustAssertions: [
          'assert_eq!(buf, [5u8, 9, 5, 5]);',
          'assert_eq!(higher, true);',
        ],
        requireExplicitCast: true,
      },
    },
  },
  {
    id: 'camp-scratch-bitwise-logic-precedence',
    mode: 'scratch-challenge',
    nuanceId: 'op-precedence-bool-xor',
    skillFocus: 'operators-precedence-logic',
    lessons: [7, 8],
    drill: {
      mode: 'scratch-challenge',
      title: 'Bitwise Masking (`&`, `^`) Paired With Logical Guards',
      explanation:
        'Combine binary literals, bitwise AND/XOR on `u8`, and parenthesized comparison + logical `&&` and `!` checks (§8.2.4, §8.2.5, §8.2.6).',
      requirements: [
        'Compute `let mask: u8 = 0b1010 & 0b1100;` (equals `8`).',
        'Compute `let toggled: u8 = mask ^ 0b0011;` (equals `11`).',
        'Compute `let ok: bool = (toggled == 11) && !(mask == 0);`.',
        'Print `(mask, toggled, ok)` with `{:?}` so stdout is `(8, 11, true)`.',
      ],
      specCitations: ['§8.2.4', '§8.2.5', '§8.2.6'],
      hints: [
        'Binary `0b1010 & 0b1100` is `0b1000` (8); XORing with `0b0011` sets the low two bits (`0b1011` = 11).',
      ],
      starterCode: `fn main() {\n    // TODO: Combine bitwise & and ^ on u8 with logical && and ! and print (8, 11, true)\n}`,
      verdict: 'info',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(8, 11, true)',
        rustAssertions: [
          'assert_eq!(mask, 8u8);',
          'assert_eq!(toggled, 11u8);',
          'assert_eq!(ok, true);',
        ],
      },
    },
  },
];

/**
 * Track II Bridge — Bitwise Preliminaries (Lessons 9–10: binary/hex fractions, shifts, masks, .to_bits()) curated coding drills.
 */
export const BITWISE_PRELIM_CURATED_DRILLS: readonly CampCuratedCodingDrill[] = [
  {
    id: 'camp-bug-nibble-xor-vs-pow',
    mode: 'fix-bug',
    nuanceId: 'bit-nibble-hex-xor',
    skillFocus: 'operators-precedence-logic',
    lessons: [9, 6],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Mixed-Width Nibble XOR & Hex Mask (`E0308`)',
      explanation:
        'Bitwise `^` (XOR) and `&` require matching integer types on both sides (`E0308`), and in Rust `^` is bitwise XOR—never exponentiation (§8.2.4). Align widths explicitly so the high and low nibbles combine cleanly.',
      requirements: [
        'Keep `byte: u8 = 0b1010_0101` (`0xA5`) and `low_mask: u16 = 0x000F`.',
        'Cast `low_mask as u8` when masking `low_nibble: u8` and compute `toggled: u8 = byte ^ low_nibble`.',
        'Compile cleanly and print `(5, 160)` (`0x05` and `0xA0`).',
      ],
      specCitations: ['§8.2.4', '§8.2.7', '§10.1.2'],
      hints: [
        'Masking a `u8` with a `u16` fails with `E0308` unless you write `byte & (low_mask as u8)`.',
        '`0xA5 ^ 0x05` clears the low nibble, leaving `0xA0` (`160`).',
      ],
      starterCode: `fn main() {\n    let byte: u8 = 0b1010_0101;\n    let low_mask: u16 = 0x000F;\n    let low_nibble: u8 = byte & low_mask;\n    let toggled: u8 = byte ^ low_nibble;\n    println!("{:?}", (low_nibble, toggled));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(5, 160)',
        rustAssertions: [
          'assert_eq!(byte, 0xA5u8);',
          'assert_eq!(low_nibble, 5u8);',
          'assert_eq!(toggled, 160u8);',
        ],
        requireExplicitCast: true,
      },
    },
  },
  {
    id: 'curated-l9-bug-scientific-notation',
    mode: 'fix-bug',
    nuanceId: 'bit-nibble-hex-xor',
    skillFocus: 'ieee754-formats-bits',
    lessons: [9],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Float `^` XOR Misuse With Scientific Notation `1.5e2_f64`',
      explanation:
        'In Lesson 9, `^` is integer bitwise XOR—not exponentiation (`E0369` on `f64`). Replace `1.5_f64 * (10.0_f64 ^ 2.0_f64)` with `1.5e2_f64` and keep the dyadic sum `0.5_f64 + 0.25_f64`.',
      requirements: [
        'Set `scaled: f64 = 1.5e2_f64;` (`150.0`).',
        'Keep `dyadic: f64 = 0.5_f64 + 0.25_f64;` (`0.75`).',
        'Print `(150.0, 0.75)` to stdout.',
      ],
      specCitations: ['Prelim 1 · Binary & Scientific Notation', '§8.2.4'],
      hints: [
        'Replace `1.5_f64 * (10.0_f64 ^ 2.0_f64)` with `1.5e2_f64`.',
      ],
      starterCode: `fn main() {\n    let scaled: f64 = 1.5_f64 * (10.0_f64 ^ 2.0_f64);\n    let dyadic: f64 = 0.5_f64 + 0.25_f64;\n    println!("{:?}", (scaled, dyadic));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(150.0, 0.75)',
        rustAssertions: [
          'assert_eq!(scaled, 150.0_f64);',
          'assert_eq!(dyadic, 0.75_f64);',
        ],
      },
    },
  },
  {
    id: 'curated-l10-bug-to-bits-vs-as',
    mode: 'fix-bug',
    nuanceId: 'bit-shift-mask-to-bits',
    skillFocus: 'ieee754-formats-bits',
    lessons: [10],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Float Sign-Bit Extraction Using `.to_bits()` Instead of `as u32`',
      explanation:
        'In Lesson 10, `(-2.5_f32 as u32)` saturates negative floats to `0` (§8.2.15), losing the IEEE 754 sign bit! Use `(-2.5_f32).to_bits()` so `bits >> 31` extracts `1`.',
      requirements: [
        'Keep `sample: f32 = -2.5_f32;`.',
        'Extract raw IEEE 754 bits via `sample.to_bits()` into `bits: u32`.',
        'Compute `sign_bit: u32 = bits >> 31;` and print `(3223322624, 1)`.',
      ],
      specCitations: ['Prelim 2 · Bitwise Tools & .to_bits()', '§8.2.15'],
      hints: [
        'Change `sample as u32` to `sample.to_bits()`.',
      ],
      starterCode: `fn main() {\n    let sample: f32 = -2.5_f32;\n    let bits: u32 = sample as u32;\n    let sign_bit: u32 = bits >> 31;\n    println!("{:?}", (bits, sign_bit));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(3223322624, 1)',
        rustAssertions: [
          'assert_eq!(bits, 0xc020_0000u32);',
          'assert_eq!(sign_bit, 1u32);',
        ],
      },
    },
  },
  {
    id: 'camp-scratch-bit-pack-unpack',
    mode: 'scratch-challenge',
    nuanceId: 'bit-shift-mask-to-bits',
    skillFocus: 'ieee754-formats-bits',
    lessons: [10, 9],
    drill: {
      mode: 'scratch-challenge',
      title: 'Pack & Unpack Bitfields With `<<`, `|`, `>>`, `&`, and `.to_bits()`',
      explanation:
        'Contrast raw bitfield packing (`(flag << 7) | (tag << 4) | val`) and `f32::to_bits()` against numeric `as u32` conversion (§8.2.4, §8.2.7).',
      requirements: [
        'Pack `let packed: u8 = (1u8 << 7) | (0b101u8 << 4) | 0b0011u8;` (`0xD3` = `211`).',
        'Unpack the middle 3-bit field: `let tag: u8 = (packed >> 4) & 0b111;`.',
        'Capture raw IEEE bits of `1.0_f32`: `let raw_one: u32 = 1.0_f32.to_bits();` (`0x3f80_0000`).',
        'Print `(packed, tag, raw_one)` with `{:?}` so stdout is `(211, 5, 1065353216)`.',
      ],
      specCitations: ['§8.2.4', '§8.2.7'],
      hints: [
        '`1u8 << 7` is `128`, `5u8 << 4` is `80`, and `128 | 80 | 3 = 211`.',
        'Use `1.0_f32.to_bits()` (not `1.0_f32 as u32`, which produces `1`).',
      ],
      starterCode: `fn main() {\n    // TODO: Pack (1, 5, 3) into packed: u8, unpack tag: u8, read 1.0_f32.to_bits(), and print (211, 5, 1065353216)\n}`,
      verdict: 'info',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(211, 5, 1065353216)',
        rustAssertions: [
          'assert_eq!(packed, 211u8);',
          'assert_eq!(tag, 5u8);',
          'assert_eq!(raw_one, 0x3f80_0000u32);',
        ],
      },
    },
  },
];
