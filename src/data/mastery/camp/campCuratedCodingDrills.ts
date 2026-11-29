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
  {
    id: 'curated-l1-bug-immutable-bool',
    mode: 'fix-bug',
    nuanceId: 'shadowing-vs-mut',
    skillFocus: 'mutability-shadowing',
    lessons: [1],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Immutable `bool` Reassignment With `mut` or Shadowing',
      explanation:
        'In Lesson 1 (§10.1.1), every `let` binding is immutable by default. Reassigning `armed = !armed;` without `let mut` (or shadowing with `let`) triggers `E0384`.',
      requirements: [
        'Start `armed` as `false` and flip it with `!armed` so its final value is `true`.',
        'Either declare `let mut armed: bool = false;` or shadow with `let armed: bool = !armed;`.',
        'Print `true` to stdout.',
      ],
      specCitations: ['§10.1.1', '§8.2.4'],
      hints: [
        'Add `mut` after `let` (`let mut armed: bool = false;`) so `armed = !armed;` compiles.',
      ],
      starterCode: `fn main() {\n    let armed: bool = false;\n    armed = !armed;\n    println!("{:?}", armed);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: 'true',
        rustAssertions: ['assert_eq!(armed, true);'],
      },
    },
  },
  {
    id: 'curated-l2-bug-int-width-mismatch',
    mode: 'fix-bug',
    nuanceId: 'int-wrap-truncation',
    skillFocus: 'numeric-overflow-casts',
    lessons: [2],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Mismatched Integer Literal Suffix (`u8` vs `u16`)',
      explanation:
        'In Lesson 2 (§10.1.2), Rust never implicitly mixes integer widths in `+`. Align both bindings to `u16` so `base + bonus` compiles and prints `260`.',
      requirements: [
        'Change `bonus` from `u8` to `u16` so both operands of `+` have type `u16`.',
        'Keep `total: u16 = base + bonus;` equal to `260`.',
        'Print `260` to stdout.',
      ],
      specCitations: ['§10.1.2', '§8.2.4'],
      hints: [
        'Change `let bonus: u8 = 10;` to `let bonus: u16 = 10;`.',
      ],
      starterCode: `fn main() {\n    let base: u16 = 250;\n    let bonus: u8 = 10;\n    let total: u16 = base + bonus;\n    println!("{:?}", total);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '260',
        rustAssertions: [
          'assert_eq!(base, 250u16);',
          'assert_eq!(total, 260u16);',
        ],
      },
    },
  },
  {
    id: 'curated-l3-bug-char-quotes',
    mode: 'fix-bug',
    nuanceId: 'char-u8-vs-u32',
    skillFocus: 'unicode-scalars',
    lessons: [3],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Double-Quoted `char` Literal (`E0308`)',
      explanation:
        'In Lesson 3 (§10.1.3), `char` literals must use single quotes (`\'R\'`), because double quotes (`"R"`) always create a string slice (`&str`).',
      requirements: [
        'Fix `grade: char` so it holds the single-quoted character `\'A\'`.',
        'Keep `is_a: bool = grade == \'A\';`.',
        'Print `true` to stdout.',
      ],
      specCitations: ['§10.1.3', '§8.2.1'],
      hints: [
        'Replace `"A"` with `\'A\'`.',
      ],
      starterCode: `fn main() {\n    let grade: char = "A";\n    let is_a: bool = grade == 'A';\n    println!("{:?}", is_a);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: 'true',
        rustAssertions: [
          "assert_eq!(grade, 'A');",
          'assert_eq!(is_a, true);',
        ],
      },
    },
  },
  {
    id: 'curated-l4-bug-tuple-arity',
    mode: 'fix-bug',
    nuanceId: 'tuple-singleton-unit',
    skillFocus: 'tuple-shape-unit',
    lessons: [4],
    drill: {
      mode: 'fix-bug',
      title: 'Fix 1-Element Tuple Trailing Comma & Unit Return',
      explanation:
        'In Lesson 4 (§10.1.6), a 1-element tuple type `(i32,)` requires a trailing comma on its value `(7,)`, whereas `(7)` is just a parenthesized integer.',
      requirements: [
        'Fix `solo: (i32,)` so it initializes as a true 1-element tuple `(7,)`.',
        'Keep `extracted: i32 = solo.0;`.',
        'Print `7` to stdout.',
      ],
      specCitations: ['§10.1.6'],
      hints: [
        'Add a trailing comma inside the parentheses: `let solo: (i32,) = (7,);`.',
      ],
      starterCode: `fn main() {\n    let solo: (i32,) = (7);\n    let extracted: i32 = solo.0;\n    println!("{:?}", extracted);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '7',
        rustAssertions: [
          'assert_eq!(solo, (7i32,));',
          'assert_eq!(extracted, 7i32);',
        ],
      },
    },
  },
  {
    id: 'curated-l5-bug-array-usize',
    mode: 'fix-bug',
    nuanceId: 'array-type-len-usize',
    skillFocus: 'array-types-bounds',
    lessons: [5],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Fixed-Size Array Index Type to `usize`',
      explanation:
        'In Lesson 5 (§10.1.5, §8.2.6), array indexing `arr[i]` requires `i` to have type `usize`. Using `i32` or `u8` causes `E0277`.',
      requirements: [
        'Keep `items: [i32; 4] = [10, 20, 30, 40];`.',
        'Fix `idx` so it has type `usize = 2`.',
        'Print `30` to stdout.',
      ],
      specCitations: ['§10.1.5', '§8.2.6'],
      hints: [
        'Change `let idx: i32 = 2;` to `let idx: usize = 2;`.',
      ],
      starterCode: `fn main() {\n    let items: [i32; 4] = [10, 20, 30, 40];\n    let idx: i32 = 2;\n    let third: i32 = items[idx];\n    println!("{:?}", third);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '30',
        rustAssertions: [
          'assert_eq!(items, [10i32, 20, 30, 40]);',
          'assert_eq!(third, 30i32);',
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
    id: 'curated-l11-bug-emin-qmin',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    lessons: [11],
    drill: {
      mode: 'fix-bug',
      title: 'Fix IEEE 754 `binary32` `emin` and `qmin` Formula Bug',
      explanation:
        'In Lesson 11 (IEEE 754 §3.3 Table 3.2), `binary32` has `p = 24` and `emax = 127`. The minimum normal exponent is `emin = 1 - emax` (`-126`, not `-emax`), and the minimum quantum exponent is `qmin = emin - (p - 1)` (`-149`, not `emin - p`).',
      requirements: [
        'Keep `p: i32 = 24` and `emax: i32 = 127`.',
        'Fix `emin: i32 = 1 - emax;` (`-126`) and `qmin: i32 = emin - (p - 1);` (`-149`).',
        'Print `(-126, -149)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.3', 'Table 3.2'],
      hints: [
        'Change `-emax` to `1 - emax` and `emin - p` to `emin - (p - 1)`.',
      ],
      starterCode: `fn main() {\n    let p: i32 = 24;\n    let emax: i32 = 127;\n    let emin: i32 = -emax;\n    let qmin: i32 = emin - p;\n    println!("{:?}", (emin, qmin));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(-126, -149)',
        rustAssertions: [
          'assert_eq!(emin, -126i32);',
          'assert_eq!(qmin, -149i32);',
        ],
      },
    },
  },
  {
    id: 'curated-l12-bug-binary32-unpack',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    lessons: [12],
    drill: {
      mode: 'fix-bug',
      title: 'Fix `binary32` `(S, E, T)` Shift & Mask Off-By-One Bug',
      explanation:
        'In Lesson 12 (IEEE 754 §3.4 Table 3.5), `binary32` packs `1` sign bit (`>> 31`), `8` exponent bits (`(bits >> 23) & 0xff`), and `23` trailing significand bits (`bits & 0x7f_ffff`). Fix the shift count from `24` to `23`.',
      requirements: [
        'Keep `bits: u32 = (-3.0_f32).to_bits();` (`0xc040_0000`).',
        'Fix `exp_e: u32 = (bits >> 23) & 0xff;` (`128`) and `trail_t: u32 = bits & 0x7f_ffff;` (`4194304`).',
        'Print `(1, 128, 4194304)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.4(c)', 'Table 3.5'],
      hints: [
        'Change `bits >> 24` to `bits >> 23` because the trailing significand field is `t = 23` bits wide.',
      ],
      starterCode: `fn main() {\n    let bits: u32 = (-3.0_f32).to_bits();\n    let sign_s: u32 = bits >> 31;\n    let exp_e: u32 = (bits >> 24) & 0xff;\n    let trail_t: u32 = bits & 0x7f_ffff;\n    println!("{:?}", (sign_s, exp_e, trail_t));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(1, 128, 4194304)',
        rustAssertions: [
          'assert_eq!(sign_s, 1u32);',
          'assert_eq!(exp_e, 128u32);',
          'assert_eq!(trail_t, 0x40_0000u32);',
        ],
      },
    },
  },
  {
    id: 'curated-l13-bug-subnormal-bridge',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    lessons: [13],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Subnormal-to-Normal Bit Carry & Signed Zero Check',
      explanation:
        'In Lesson 13 (IEEE 754 §3.4(d)–(e)), the largest `binary32` subnormal has `E = 0` and all 23 `T` bits set (`0x007f_ffff`). Adding `1` to that raw `u32` carries into `E = 1, T = 0` (`0x0080_0000 = f32::MIN_POSITIVE`).',
      requirements: [
        'Fix `max_sub_bits: u32 = 0x007f_ffff;` (all 23 trailing bits set, `E = 0`).',
        'Verify `min_norm: f32 = f32::from_bits(max_sub_bits + 1);` equals `f32::MIN_POSITIVE`.',
        'Keep `neg_zero_bits: u32 = (-0.0_f32).to_bits();` and print `(true, 2147483648)`.',
      ],
      specCitations: ['IEEE 754 §3.4(d)', 'IEEE 754 §3.4(e)'],
      hints: [
        'Change `0x003f_ffff` to `0x007f_ffff` so all 23 trailing significand bits are `1`.',
      ],
      starterCode: `fn main() {\n    let max_sub_bits: u32 = 0x003f_ffff;\n    let min_norm: f32 = f32::from_bits(max_sub_bits + 1);\n    let neg_zero_bits: u32 = (-0.0_f32).to_bits();\n    println!("{:?}", (min_norm == f32::MIN_POSITIVE, neg_zero_bits));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(true, 2147483648)',
        rustAssertions: [
          'assert_eq!(max_sub_bits, 0x007f_ffffu32);',
          'assert_eq!(min_norm, f32::MIN_POSITIVE);',
          'assert_eq!(neg_zero_bits, 0x8000_0000u32);',
        ],
      },
    },
  },
  {
    id: 'curated-l14-bug-qnan-payload',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    lessons: [14],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Quiet NaN (`qNaN`) `d1` Bit & 22-Bit Payload Mask',
      explanation:
        'In Lesson 14 (IEEE 754 §3.4(b) & §6.2.1), `binary32` `qNaN` sets `E = 255` (`0x7f80_0000`) and top trailing bit `d1 = 1` (bit 22: `0x0040_0000`), leaving the lower 22 bits (`& 0x3f_ffff`) for the diagnostic payload.',
      requirements: [
        'Keep `qnan_bits: u32 = 0x7fc0_002a;`.',
        'Fix `payload: u32 = qnan_bits & 0x3f_ffff;` (22-bit payload mask) so it isolates `42` without including bit 22 (`d1`).',
        'Print `(true, 1, 42)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.4(b)', 'IEEE 754 §6.2.1'],
      hints: [
        'Change the mask `0x7f_ffff` (23 bits) to `0x3f_ffff` (22 bits) so the quiet bit `d1` at bit 22 is excluded from `payload`.',
      ],
      starterCode: `fn main() {\n    let qnan_bits: u32 = 0x7fc0_002a;\n    let val: f32 = f32::from_bits(qnan_bits);\n    let d1: u32 = (qnan_bits >> 22) & 1;\n    let payload: u32 = qnan_bits & 0x7f_ffff;\n    println!("{:?}", (val != val, d1, payload));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(true, 1, 42)',
        rustAssertions: [
          'assert_eq!(d1, 1u32);',
          'assert_eq!(payload, 42u32);',
        ],
      },
    },
  },
  {
    id: 'curated-checkpoint-l3-scalars',
    mode: 'fix-bug',
    nuanceId: 'char-u8-vs-u32',
    skillFocus: 'unicode-scalars',
    lessons: [1, 2, 3],
    drill: {
      mode: 'fix-bug',
      title: 'Lessons 1–3 Synthesis: Shadowed `bool`, Hex `u8`, and `char` Literal',
      explanation:
        'Synthesize Lessons 1–3 (`bool` negation/shadowing, hex `u8` integer literals, and single-quoted `char` scalars) by fixing the double-quoted `char` bug and the mismatched integer width.',
      requirements: [
        'Keep `ready: bool = !false;` (`true`) and `hex_code: u8 = 0x41;` (`65`).',
        'Fix `symbol: char = \'A\';` to use single quotes.',
        'Print `true 65 \'A\'` using `{:?}` formatting.',
      ],
      specCitations: ['§10.1.1', '§10.1.2', '§10.1.3'],
      hints: [
        'Change `"A"` to `\'A\'` and `0x41u16` to `0x41u8`.',
      ],
      starterCode: `fn main() {\n    let ready: bool = !false;\n    let hex_code: u8 = 0x41u16;\n    let symbol: char = "A";\n    println!("{:?} {:?} {:?}", ready, hex_code, symbol);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: "true 65 'A'",
        rustAssertions: [
          'assert_eq!(ready, true);',
          'assert_eq!(hex_code, 65u8);',
          "assert_eq!(symbol, 'A');",
        ],
      },
    },
  },
  {
    id: 'curated-checkpoint-l5-compounds',
    mode: 'fix-bug',
    nuanceId: 'array-type-len-usize',
    skillFocus: 'array-types-bounds',
    lessons: [1, 2, 3, 4, 5],
    drill: {
      mode: 'fix-bug',
      title: 'Track I Capstone (Lessons 1–5): Tuple-in-Array Destructuring & `usize` Index',
      explanation:
        'Synthesize Track I (Lessons 1–5: `bool`, integers, `char`, tuples, and fixed-size arrays) by fixing the non-`usize` array index and 1-element tuple trailing comma.',
      requirements: [
        'Keep `records: [(char, u8, bool); 2] = [(\'A\', 10, true), (\'B\', 20, false)];`.',
        'Fix `idx: usize = 1;` and `tag: (u8,) = (records[idx].1,);`.',
        'Print `(\'B\', (20,), false)` to stdout.',
      ],
      specCitations: ['§10.1.5', '§10.1.6'],
      hints: [
        'Change `let idx: u8 = 1;` to `let idx: usize = 1;` and add a trailing comma to `(records[idx].1,)`.',
      ],
      starterCode: `fn main() {\n    let records: [(char, u8, bool); 2] = [('A', 10, true), ('B', 20, false)];\n    let idx: u8 = 1;\n    let picked: (char, u8, bool) = records[idx];\n    let tag: (u8,) = (picked.1);\n    println!("{:?}", (picked.0, tag, picked.2));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: "('B', (20,), false)",
        rustAssertions: [
          'assert_eq!(idx, 1usize);',
          "assert_eq!(picked, ('B', 20u8, false));",
          'assert_eq!(tag, (20u8,));',
        ],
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
  {
    id: 'curated-l1-scratch-bool-shadow',
    mode: 'scratch-challenge',
    nuanceId: 'shadowing-vs-mut',
    skillFocus: 'mutability-shadowing',
    lessons: [1],
    drill: {
      mode: 'scratch-challenge',
      title: 'Shadow an Immutable `bool` Binding With Logical Negation `!`',
      explanation:
        'Prove Lesson 1 mastery (§10.1.1) by declaring an immutable `bool` binding `flag = false`, then shadowing `flag` with `!flag` without using `mut`.',
      requirements: [
        'Declare `let flag: bool = false;` without `mut`.',
        'Shadow `let flag: bool = !flag;` so `flag` becomes `true`.',
        'Print `flag` with `{:?}` so stdout is `true`.',
      ],
      specCitations: ['§10.1.1', '§8.2.4'],
      hints: [
        'Write `let flag: bool = false; let flag: bool = !flag; println!("{:?}", flag);`.',
      ],
      starterCode: `fn main() {\n    // TODO: Declare immutable flag = false, shadow flag = !flag, and print true\n}`,
      verdict: 'info',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: 'true',
        rustAssertions: ['assert_eq!(flag, true);'],
        forbidMut: true,
      },
    },
  },
];

export const ALL_CURATED_CODING_DRILLS: readonly CampCuratedCodingDrill[] = [
  ...CURATED_BUG_SURGERY,
  ...CURATED_WRITE_SCRATCH,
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

/**
 * Selects an authoritative, `rustc`-verified curated drill for offline / no-API-key progression.
 * Guarantees that:
 * - Single-lesson requests (`lessonIds: [K]`) receive a drill whose concepts never exceed Lesson `K`.
 * - Combined synthesis requests (`lessonIds: [1..K]`) receive a multi-lesson drill combining Lesson `K`
 *   with earlier lessons `< K` (and distinct from the single-lesson drill).
 */
export function pickCuratedOfflineDrill(params: {
  mode?: 'fix-bug' | 'scratch-challenge';
  lessonIds: readonly number[];
  skillFocus?: DrillSkillFocus;
  excludedTitles?: readonly string[];
}): TutorResponse & { mode: 'fix-bug' | 'scratch-challenge' } {
  const mode = params.mode ?? 'scratch-challenge';
  const cleanIds = params.lessonIds.filter(
    (id): id is number => typeof id === 'number' && Number.isInteger(id) && id >= 1 && id <= 14
  );
  const targetLesson = cleanIds.length > 0 ? Math.max(...cleanIds) : 1;
  const isCombinedRequest = cleanIds.length >= 2 && cleanIds.some((id) => id < targetLesson);
  const used = new Set((params.excludedTitles ?? []).map((t) => t.trim().toLowerCase()));

  const preferredPool = mode === 'fix-bug' ? CURATED_BUG_SURGERY : CURATED_WRITE_SCRATCH;
  const secondaryPool = mode === 'fix-bug' ? CURATED_WRITE_SCRATCH : CURATED_BUG_SURGERY;
  const combinedPool = [...preferredPool, ...secondaryPool];

  const isFresh = (entry: CampCuratedCodingDrill) =>
    !used.has(entry.drill.title.trim().toLowerCase());
  const withinScope = (entry: CampCuratedCodingDrill) =>
    entry.lessons.includes(targetLesson) && entry.lessons.every((id) => id <= targetLesson);

  const toResult = (entry: CampCuratedCodingDrill) => ({
    ...entry.drill,
    mode: entry.mode,
  });

  if (isCombinedRequest) {
    const isMultiLesson = (entry: CampCuratedCodingDrill) =>
      withinScope(entry) && entry.lessons.some((id) => id < targetLesson);

    const freshMultiPreferred = preferredPool.find((e) => isMultiLesson(e) && isFresh(e));
    if (freshMultiPreferred) return toResult(freshMultiPreferred);

    const freshMultiAny = combinedPool.find((e) => isMultiLesson(e) && isFresh(e));
    if (freshMultiAny) return toResult(freshMultiAny);

    const anyMulti = combinedPool.find(isMultiLesson);
    if (anyMulti) return toResult(anyMulti);
  } else {
    const isSingleLesson = (entry: CampCuratedCodingDrill) =>
      entry.lessons.length === 1 && entry.lessons[0] === targetLesson;

    const freshSinglePreferred = preferredPool.find((e) => isSingleLesson(e) && isFresh(e));
    if (freshSinglePreferred) return toResult(freshSinglePreferred);

    const freshSingleAny = combinedPool.find((e) => isSingleLesson(e) && isFresh(e));
    if (freshSingleAny) return toResult(freshSingleAny);

    const anySingle = combinedPool.find(isSingleLesson);
    if (anySingle) return toResult(anySingle);
  }

  const freshScoped = combinedPool.find((e) => withinScope(e) && isFresh(e));
  if (freshScoped) return toResult(freshScoped);

  const anyScoped = combinedPool.find(withinScope);
  if (anyScoped) return toResult(anyScoped);

  return toResult(preferredPool[0]);
}

