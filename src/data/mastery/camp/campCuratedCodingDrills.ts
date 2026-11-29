import type { DrillSkillFocus, TutorResponse } from '../../../types/workbench.ts';

export interface CampCuratedCodingDrill {
  id: string;
  mode: 'fix-bug' | 'scratch-challenge';
  nuanceId: string;
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  lessons: number[];
  drill: TutorResponse;
}

export const CURATED_BUG_SURGERY: readonly CampCuratedCodingDrill[] = [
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
    id: 'camp-bug-singleton-tuple',
    mode: 'fix-bug',
    nuanceId: 'tuple-singleton-unit',
    skillFocus: 'tuple-shape-unit',
    lessons: [4, 2],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Missing Trailing Comma on 1-Element Tuple',
      explanation:
        'In Rust, `(42)` is just a parenthesized integer expression, not a 1-element tuple `(u8,)` (§10.1.6). Fix the literal so tuple indexing `.0` compiles cleanly.',
      requirements: [
        'Keep `single` typed as a 1-element tuple `(u8,)`.',
        'Preserve tuple field access `single.0 * 2`.',
        'Compile cleanly and print `84`.',
      ],
      specCitations: ['§10.1.6'],
      hints: [
        'A 1-element tuple literal requires a trailing comma: `(42,)`.',
      ],
      starterCode: `fn main() {\n    let single: (u8,) = (42);\n    let doubled: u8 = single.0 * 2;\n    println!("{}", doubled);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '84',
        rustAssertions: [
          'assert_eq!(single, (42u8,));',
          'assert_eq!(doubled, 84u8);',
        ],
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
    id: 'camp-bug-ieee754-exp-unpack',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    lessons: [6, 10, 12],
    drill: {
      mode: 'fix-bug',
      title: 'Fix `binary64` Biased Exponent Type Mismatch (`E0308`)',
      explanation:
        'In IEEE Std 754-2019 Table 3.5, `binary64` (`f64`) has storage width `k = 64` bits (`1/11/52`, `bias = 1023`), so `val.to_bits()` returns `u64`. Subtracting `1023_i32` from a `u64` fails with `E0308` unless you explicitly cast `biased_e as i32` first.',
      requirements: [
        'Keep `val: f64 = 8.0_f64` and `biased_e: u64 = (bits >> 52) & 0x7ff`.',
        'Cast `biased_e as i32` before subtracting `1023` to compute `unbiased_e: i32`.',
        'Compile cleanly and print `(1026, 3)`.',
      ],
      specCitations: ['IEEE 754 §3.4(c)', 'IEEE 754 §3.6 Table 3.5', '§8.2.15'],
      hints: [
        'Change `biased_e - 1023` to `(biased_e as i32) - 1023`.',
      ],
      starterCode: `fn main() {\n    let val: f64 = 8.0_f64;\n    let bits: u64 = val.to_bits();\n    let biased_e: u64 = (bits >> 52) & 0x7ff;\n    let unbiased_e: i32 = biased_e - 1023;\n    println!("{:?}", (biased_e, unbiased_e));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(1026, 3)',
        rustAssertions: [
          'assert_eq!(val.to_bits(), 8.0_f64.to_bits());',
          'assert_eq!(biased_e, 1026u64);',
          'assert_eq!(unbiased_e, 3i32);',
        ],
        requireExplicitCast: true,
      },
    },
  },
];

export const CURATED_WRITE_SCRATCH: readonly CampCuratedCodingDrill[] = [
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
    id: 'camp-scratch-singleton-tuple-array',
    mode: 'scratch-challenge',
    nuanceId: 'tuple-singleton-unit',
    skillFocus: 'compound-nesting',
    lessons: [4, 5],
    drill: {
      mode: 'scratch-challenge',
      title: 'Nested 1-Element Tuple Array + Pattern Destructuring',
      explanation:
        'Combine 1-element tuple syntax `(T,)`, array repeat expressions `[val; N]`, and nested pattern destructuring in a single `fn main()` (§10.1.5, §10.1.6).',
      requirements: [
        'Bind a 1-element tuple `let single: (u8,) = (9,);`.',
        'Create a 2-element repeat array `let pair: [(u8,); 2] = [single; 2];`.',
        'Destructure `pair` in one `let` statement into `(a,)` and `(b,)`.',
        'Print `(a, b)` with `{:?}` so stdout is `(9, 9)`.',
      ],
      specCitations: ['§10.1.5', '§10.1.6'],
      hints: [
        'Nested destructuring syntax: `let [(a,), (b,)] = pair;`.',
      ],
      starterCode: `fn main() {\n    // TODO: Build [(u8,); 2] from a 1-element tuple, destructure it, and print (9, 9)\n}`,
      verdict: 'info',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(9, 9)',
        rustAssertions: [
          'assert_eq!(single, (9u8,));',
          'assert_eq!(pair, [(9u8,); 2]);',
          'assert_eq!((a, b), (9u8, 9u8));',
        ],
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
  {
    id: 'camp-scratch-ieee754-pack-and-unpack',
    mode: 'scratch-challenge',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    lessons: [10, 11, 12, 13, 14],
    drill: {
      mode: 'scratch-challenge',
      title: 'Synthesize a `binary32` Normal Float & Decode a `qNaN` Payload',
      explanation:
        'Combine IEEE Std 754-2019 §3.4(c) normal `(S, E, T)` bit packing (bias `127`, implicit leading `d0 = 1`) with §3.4(b) quiet NaN (`E = 255, d1 = 1`) payload extraction.',
      requirements: [
        'Pack `S = 0, E = 129, T = 1u32 << 22` into `let built: f32 = f32::from_bits((0u32 << 31) | (129u32 << 23) | (1u32 << 22));` (`+6.0_f32`).',
        'Inspect `let qnan_bits: u32 = 0x7fc0_002a;` and extract `let d1: u32 = (qnan_bits >> 22) & 1;` and `let payload: u32 = qnan_bits & 0x3f_ffff;`.',
        'Print `(built, d1, payload)` with `{:?}` so stdout is `(6.0, 1, 42)`.',
      ],
      specCitations: ['IEEE 754 §3.4(b)', 'IEEE 754 §3.4(c)', 'Table 3.5'],
      hints: [
        'With `E = 129`, `e = 129 - 127 = 2`, and `T = 1 << 22` adds `0.5` to the implicit leading `1.0`, giving `1.5 * 2^2 = 6.0`.',
      ],
      starterCode: `fn main() {\n    // TODO: Pack +6.0_f32 via f32::from_bits, unpack d1 & payload from 0x7fc0_002a, and print (6.0, 1, 42)\n}`,
      verdict: 'info',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(6.0, 1, 42)',
        rustAssertions: [
          'assert_eq!(built.to_bits(), 0x40c0_0000u32);',
          'assert_eq!(d1, 1u32);',
          'assert_eq!(payload, 42u32);',
        ],
      },
    },
  },
];

export function pickFallbackCodingDrill(params: {
  mode: 'fix-bug' | 'scratch-challenge';
  nuanceId: string;
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  usedTitles: readonly string[];
}): TutorResponse {
  const pool = params.mode === 'fix-bug' ? CURATED_BUG_SURGERY : CURATED_WRITE_SCRATCH;
  const used = new Set(params.usedTitles.map((t) => t.trim().toLowerCase()));

  const exactNuance = pool.find(
    (item) => item.nuanceId === params.nuanceId && !used.has(item.drill.title.trim().toLowerCase())
  );
  if (exactNuance) return exactNuance.drill;

  const bySkill = pool.find(
    (item) =>
      item.skillFocus === params.skillFocus && !used.has(item.drill.title.trim().toLowerCase())
  );
  if (bySkill) return bySkill.drill;

  const anyFresh = pool.find((item) => !used.has(item.drill.title.trim().toLowerCase()));
  if (anyFresh) return anyFresh.drill;

  const exactEvenIfUsed = pool.find((item) => item.nuanceId === params.nuanceId);
  return (exactEvenIfUsed ?? pool[0]).drill;
}
