import type { CampCuratedCodingDrill } from './scalarCompoundCuratedDrills.ts';

/**
 * Track II — Expressions & Operators (Lessons 6–8: as casts, comparisons, logical/bitwise ops) curated coding drills.
 * Every atomic Knowledge Component (KC 6.1..8.3) has a dedicated self-contained drill
 * with non-spoiler behavioral contracts.
 */
export const OPERATOR_CURATED_DRILLS: readonly CampCuratedCodingDrill[] = [
  // --- Lesson 6: KC 6.1, KC 6.2, KC 6.3 ---
  {
    id: 'curated-l6-kc1-int-trunc-sign-ext',
    mode: 'fix-bug',
    nuanceId: 'int-wrap-truncation',
    skillFocus: 'numeric-overflow-casts',
    microSkillId: 'kc-l6-1',
    lessons: [6],
    drill: {
      mode: 'fix-bug',
      title: 'KC 6.1 · Explicit Integer-to-Integer `as` Narrowing Truncation & Sign Extension',
      explanation:
        'In Lesson 6 (§8.2.7), narrowing an integer (`u16 -> u8`) keeps the low 8 bits (`258 -> 2`), and widening a signed integer (`i8 -> i16`) sign-extends the two’s-complement value (`-5i8 -> -5i16`). Both require explicit `as` casts (`E0308`).',
      requirements: [
        'Keep `wide_u16: u16 = 258` and `neg_i8: i8 = -5`.',
        'Apply explicit `as` casts so `low_byte: u8` captures the low 8 bits of `wide_u16` (`2`) and `ext_i16: i16` sign-extends `neg_i8` (`-5`).',
        'Emit `(2, -5)` to stdout.',
      ],
      specCitations: ['§8.2.7', '§10.1.2'],
      hints: [
        'Write `let low_byte: u8 = wide_u16 as u8;` and `let ext_i16: i16 = neg_i8 as i16;`.',
      ],
      starterCode: `fn main() {\n    let wide_u16: u16 = 258;\n    let neg_i8: i8 = -5;\n    let low_byte: u8 = wide_u16;\n    let ext_i16: i16 = neg_i8;\n    println!("{:?}", (low_byte, ext_i16));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(2, -5)',
        rustAssertions: [
          'assert_eq!(low_byte, 2u8);',
          'assert_eq!(ext_i16, -5i16);',
        ],
        requireExplicitCast: true,
      },
    },
  },
  {
    id: 'curated-l6-bug-explicit-cast',
    mode: 'fix-bug',
    nuanceId: 'int-wrap-truncation',
    skillFocus: 'numeric-overflow-casts',
    microSkillId: 'kc-l6-2',
    lessons: [6],
    drill: {
      mode: 'fix-bug',
      title: 'KC 6.2 · Float-to-Integer Truncation Toward Zero via Explicit `as` Cast',
      explanation:
        'In Lesson 6 (§8.2.7), assigning an `f64` to an `i32` requires an explicit `as` cast, which truncates the fractional part toward zero (`-4.9 -> -4`).',
      requirements: [
        'Preserve `reading: f64 = -4.9`.',
        'Convert `reading` into `truncated: i32` via an explicit primitive cast so it truncates toward zero.',
        'Emit `-4` to stdout.',
      ],
      specCitations: ['§8.2.7'],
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
    id: 'curated-l6-kc3-char-bool-cast-matrix',
    mode: 'fix-bug',
    nuanceId: 'char-u8-vs-u32',
    skillFocus: 'unicode-scalars',
    microSkillId: 'kc-l6-3',
    lessons: [6],
    drill: {
      mode: 'fix-bug',
      title: 'KC 6.3 · Fix Asymmetric `char` & `bool` Primitive Cast Matrix (`E0604`)',
      explanation:
        'In Lesson 6 (§8.2.7), ONLY `u8` may be cast to `char` via `as` (`u32 as char` fails with `E0604`), and `bool` casts one-way to integers (`true as u8 == 1`).',
      requirements: [
        'Fix the integer type of `ascii_code` (`90`) so `ascii_code as char` compiles without `E0604` and yields `\'Z\'`.',
        'Convert `flag: bool = true` into `bit: u8` via an explicit `as` cast (`1`).',
        'Emit `(\'Z\', 1)` to stdout.',
      ],
      specCitations: ['§8.2.7', '§10.1.3'],
      hints: [
        'Change `let ascii_code: u32 = 90;` to `let ascii_code: u8 = 90;` and cast `flag as u8`.',
      ],
      starterCode: `fn main() {\n    let ascii_code: u32 = 90;\n    let letter: char = ascii_code as char;\n    let flag: bool = true;\n    let bit: u8 = flag;\n    println!("{:?}", (letter, bit));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: "('Z', 1)",
        rustAssertions: [
          'assert_eq!(ascii_code, 90u8);',
          "assert_eq!(letter, 'Z');",
          'assert_eq!(bit, 1u8);',
        ],
        requireExplicitCast: true,
      },
    },
  },

  // --- Lesson 7: KC 7.1, KC 7.2, KC 7.3 ---
  {
    id: 'curated-l7-kc1-non-associative-cmp',
    mode: 'fix-bug',
    nuanceId: 'no-chained-cmp',
    skillFocus: 'operators-precedence-logic',
    microSkillId: 'kc-l7-1',
    lessons: [7],
    drill: {
      mode: 'fix-bug',
      title: 'KC 7.1 · Decompose Non-Associative Chained Comparisons',
      explanation:
        'In Lesson 7 (§8.2.8), relational comparison operators (`<`, `<=`, `>`, `>=`, `==`, `!=`) are non-associative and cannot be chained like `low < mid < high`. Each relational check must be evaluated as its own `bool` binding.',
      requirements: [
        'Keep `low: i32 = 10`, `mid: i32 = 20`, and `high: i32 = 30`.',
        'Replace the invalid chained comparison `low < mid < high` by checking `left_ok: bool` (`low < mid`) and `right_ok: bool` (`mid < high`) separately and comparing them for equality in `both_ordered: bool`.',
        'Emit `(true, true, true)` to stdout.',
      ],
      specCitations: ['§8.2.8'],
      hints: [
        'Set `let left_ok: bool = low < mid; let right_ok: bool = mid < high; let both_ordered: bool = left_ok == right_ok;`.',
      ],
      starterCode: `fn main() {\n    let low: i32 = 10;\n    let mid: i32 = 20;\n    let high: i32 = 30;\n    let left_ok: bool = low < mid;\n    let right_ok: bool = mid < high;\n    let both_ordered: bool = low < mid < high;\n    println!("{:?}", (left_ok, right_ok, both_ordered));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(true, true, true)',
        rustAssertions: [
          'assert_eq!(left_ok, true);',
          'assert_eq!(right_ok, true);',
          'assert_eq!(both_ordered, true);',
        ],
      },
    },
  },
  {
    id: 'curated-l7-bug-comparison-types',
    mode: 'fix-bug',
    nuanceId: 'no-chained-cmp',
    skillFocus: 'operators-precedence-logic',
    microSkillId: 'kc-l7-2',
    lessons: [7],
    drill: {
      mode: 'fix-bug',
      title: 'KC 7.2 · Unify Mixed-Width Operands in Relational Comparison (`u8` vs `u16`)',
      explanation:
        'In Lesson 7 (§8.2.8), relational operators (`<`, `>`, `==`, `!=`) require identical static types on both sides (`E0308`). Widening `low: u8` to `u16` via an explicit `as` cast enables the comparison with `high: u16`.',
      requirements: [
        'Preserve `low: u8 = 40` and `high: u16 = 300`.',
        'Widen `low` explicitly in the `<` comparison so `ordered: bool` compiles cleanly and evaluates to `true`.',
        'Emit `true` to stdout.',
      ],
      specCitations: ['§8.2.8', '§8.2.7'],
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
    id: 'curated-l7-kc3-nan-unordered',
    mode: 'fix-bug',
    nuanceId: 'no-chained-cmp',
    skillFocus: 'operators-precedence-logic',
    microSkillId: 'kc-l7-3',
    lessons: [7],
    drill: {
      mode: 'fix-bug',
      title: 'KC 7.3 · Detect IEEE 754 `NaN` Using Non-Reflexive Inequality (`x != x`)',
      explanation:
        'In Lesson 7 (§8.2.8, IEEE 754 §5.11), `NaN` is unordered with every value including itself: `nan == nan` is always `false`, whereas `nan != nan` is the unique primitive comparison that evaluates to `true`.',
      requirements: [
        'Keep `nan_val: f64 = 0.0_f64 / 0.0_f64` (`NaN`) and `self_eq: bool = nan_val == nan_val` (`false`).',
        'Fix the relational operator on `is_nan_detected: bool` so it detects `NaN` by testing non-reflexive self-inequality (`true`).',
        'Emit `(false, true)` to stdout.',
      ],
      specCitations: ['§8.2.8', 'IEEE 754 §5.11'],
      hints: [
        'Change `let is_nan_detected: bool = nan_val == nan_val;` to `let is_nan_detected: bool = nan_val != nan_val;`.',
      ],
      starterCode: `fn main() {\n    let nan_val: f64 = 0.0_f64 / 0.0_f64;\n    let self_eq: bool = nan_val == nan_val;\n    let is_nan_detected: bool = nan_val == nan_val;\n    println!("{:?}", (self_eq, is_nan_detected));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(false, true)',
        rustAssertions: [
          'assert_eq!(self_eq, false);',
          'assert_eq!(is_nan_detected, true);',
        ],
      },
    },
  },

  // --- Lesson 8: KC 8.1, KC 8.2, KC 8.3 ---
  {
    id: 'curated-l8-bug-bitwise-precedence',
    mode: 'fix-bug',
    nuanceId: 'op-precedence-bool-xor',
    skillFocus: 'operators-precedence-logic',
    microSkillId: 'kc-l8-1',
    lessons: [8],
    drill: {
      mode: 'fix-bug',
      title: 'KC 8.1 · Fix Misplaced C-Style Parens in Bitwise `&` vs. `==` Precedence (`E0277`)',
      explanation:
        'In Lesson 8 (§8.2.4, §8.2.8), Rust gives bitwise `&` HIGHER precedence than `==` (unlike C!). Misplaced C-style parentheses in `flags & (0b0100 == 0b0100)` force `u8 & bool` and fail with `E0277`. Group `(flags & 0b0100) == 0b0100` (or rely on `&` binding tighter than `==`).',
      requirements: [
        'Keep `flags: u8 = 0b0101`.',
        'Fix the misplaced parentheses so bitwise `&` runs before `==`, testing whether bit 2 (`0b0100`) is set in `flags`.',
        'Emit `true` to stdout.',
      ],
      specCitations: ['§8.2.4', '§8.2.8'],
      hints: [
        'Write `let bit2_set: bool = (flags & 0b0100) == 0b0100;` (or `flags & 0b0100 == 0b0100`, since `&` binds tighter than `==` in Rust).',
      ],
      starterCode: `fn main() {\n    let flags: u8 = 0b0101;\n    let bit2_set: bool = flags & (0b0100 == 0b0100);\n    println!("{:?}", bit2_set);\n}`,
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
    id: 'curated-l8-kc2-short-circuit-guard',
    mode: 'fix-bug',
    nuanceId: 'op-precedence-bool-xor',
    skillFocus: 'operators-precedence-logic',
    microSkillId: 'kc-l8-2',
    lessons: [8],
    drill: {
      mode: 'fix-bug',
      title: 'KC 8.2 · Prevent Out-of-Bounds Panic Using Lazy Short-Circuit `&&` Instead of Eager `&`',
      explanation:
        'In Lesson 8 (§8.2.9), bitwise `&` on `bool` eagerly evaluates BOTH operands (causing `data[idx]` to panic when `idx == 4`), whereas logical `&&` short-circuits and skips the right-hand expression when `idx < 3` is `false`.',
      requirements: [
        'Keep `data: [i32; 3] = [10, 20, 30]` and `idx: usize = 4`.',
        'Replace the eager boolean operator with the lazy short-circuit conjunction operator so `safe_check: bool` evaluates to `false` without indexing `data[4]`.',
        'Emit `false` to stdout.',
      ],
      specCitations: ['§8.2.9', '§8.2.6'],
      hints: [
        'Replace `&` with `&&` in `(idx < 3) && (data[idx] == 10)`.',
      ],
      starterCode: `fn main() {\n    let data: [i32; 3] = [10, 20, 30];\n    let idx: usize = 4;\n    let safe_check: bool = (idx < 3) & (data[idx] == 10);\n    println!("{:?}", safe_check);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: 'false',
        rustAssertions: [
          'assert_eq!(idx, 4usize);',
          'assert_eq!(safe_check, false);',
        ],
      },
    },
  },
  {
    id: 'curated-l8-kc3-context-sensitive-not',
    mode: 'fix-bug',
    nuanceId: 'op-precedence-bool-xor',
    skillFocus: 'operators-precedence-logic',
    microSkillId: 'kc-l8-3',
    lessons: [8],
    drill: {
      mode: 'fix-bug',
      title: 'KC 8.3 · Apply Context-Sensitive `!` for Integer Bitwise One’s-Complement (`~x` Error)',
      explanation:
        'In Lesson 8 (§8.2.4), Rust does NOT have a C-style `~` operator; the unary `!` operator performs logical negation on `bool` (`!false == true`) AND bitwise one’s-complement inversion on integers (`!0b0000_1111u8 == 0b1111_0000u8 = 240`).',
      requirements: [
        'Keep `low_nibble: u8 = 0b0000_1111` (`15`) and `flag: bool = false`.',
        'Replace the invalid C-style `~` operator with Rust’s unary bitwise NOT operator on `high_nibble: u8` (`240`) and negate `flag` in `inv_flag: bool` (`true`).',
        'Emit `(240, true)` to stdout.',
      ],
      specCitations: ['§8.2.4'],
      hints: [
        'Change `~low_nibble` to `!low_nibble`.',
      ],
      starterCode: `fn main() {\n    let low_nibble: u8 = 0b0000_1111;\n    let high_nibble: u8 = ~low_nibble;\n    let flag: bool = false;\n    let inv_flag: bool = !flag;\n    println!("{:?}", (high_nibble, inv_flag));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(240, true)',
        rustAssertions: [
          'assert_eq!(high_nibble, 240u8);',
          'assert_eq!(inv_flag, true);',
        ],
      },
    },
  },

  // --- Multi-lesson synthesis & Training Camp drills (Lessons 1–8) ---
  {
    id: 'camp-bug-shadowing-vs-mut',
    mode: 'fix-bug',
    nuanceId: 'shadowing-vs-mut',
    skillFocus: 'mutability-shadowing',
    microSkillId: 'kc-l1-3',
    lessons: [1, 4, 6],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Type-Changing Reassignment Into Tuple via Lexical Shadowing',
      explanation:
        'This program tries to overwrite a `mut bool` binding with a `u8` cast (`E0308`). In Rust, `mut` only mutates values of the same static type, whereas shadowing with `let` creates a fresh binding that can change type (§8.1, §10.1.1).',
      requirements: [
        'Keep `flag` starting as `bool = true`, then convert it to `u8` via an explicit `as` cast without triggering `E0308`.',
        'Use lexical shadowing rather than mutating `flag` across incompatible types.',
        'Pack `status: (u8, bool)` and emit `(1, false)`.',
      ],
      specCitations: ['§8.1', '§10.1.1', '§8.2.7'],
      hints: [
        'Changing a binding’s type requires a new `let flag: u8 = ...;` declaration rather than reassigning `mut flag`.',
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
    microSkillId: 'kc-l6-3',
    lessons: [3, 4, 6],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Invalid `u32 as char` Cast (`E0604`)',
      explanation:
        'Rust rejects `u32 as char` at compile time (`E0604`) because `u32` can hold UTF-16 surrogates and values above `0x10FFFF`. Only `u8` is guaranteed to be a valid Unicode scalar value for `as char` (§8.2.7, §10.1.3).',
      requirements: [
        'Adjust the integer width of `code` (`65`) so `code as char` is statically legal without `E0604`.',
        'Preserve `letter: char` (`\'A\'`) and `pair: (char, u32)` using `letter as u32`.',
        'Emit `(\'A\', 65)` to stdout.',
      ],
      specCitations: ['§8.2.7', '§10.1.3'],
      hints: [
        'Change `code` from `u32` to `u8` so `code as char` is statically valid.',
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
    microSkillId: 'kc-l5-3',
    lessons: [5, 6],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Non-`usize` Array Index (`E0277`)',
      explanation:
        'Fixed arrays `[T; N]` can only be indexed by `usize` (§8.2.6, §10.1.5). Indexing `scores` with a `u8` triggers `E0277` because Rust never implicitly widens integers.',
      requirements: [
        'Keep `scores` as `[u16; 3] = [10, 20, 30]`.',
        'Ensure the index expression into `scores` has type `usize` so the third element (`30`) is selected.',
        'Compile cleanly and emit `30`.',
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
    microSkillId: 'kc-l6-1',
    lessons: [2, 6],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Missing Explicit `as` Cast on Narrowing Signed Integer',
      explanation:
        'Rust never implicitly converts between distinct integer types (`E0308`). Use an explicit two’s-complement `as u8` cast so `-2i16` truncates cleanly to its low 8 bits (`254`) (§8.2.7).',
      requirements: [
        'Keep `raw: i16 = -2` and `byte: u8`.',
        'Perform an explicit narrowing conversion from `raw` into `byte` so it retains the low 8 two’s-complement bits (`254`).',
        'Emit `(-2, 254)` via `pair`.',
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
    microSkillId: 'kc-l7-1',
    lessons: [7, 8],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Chained Comparison Operator Error With Logical Conjunction',
      explanation:
        'Comparison operators (`<`, `<=`, `>`, `>=`, `==`, `!=`) are non-associative in Rust (§8.2.8) and cannot be chained like `10 < temp < 30`. Split the bounds using `&&`.',
      requirements: [
        'Keep `temp: i32 = 22` and `in_range: bool`.',
        'Decompose the interval check `(10, 30)` into two binary relational comparisons joined by logical conjunction.',
        'Compile cleanly and emit `true`.',
      ],
      specCitations: ['§8.2.8', '§8.2.9'],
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
    id: 'camp-scratch-shadowing-chain',
    mode: 'scratch-challenge',
    nuanceId: 'shadowing-vs-mut',
    skillFocus: 'mutability-shadowing',
    microSkillId: 'kc-l1-3',
    lessons: [1, 4, 6],
    drill: {
      mode: 'scratch-challenge',
      title: 'Triple Type-Changing Shadow Chain Without `mut`',
      explanation:
        'Prove you can transform a binding across three distinct types (`bool` -> `u8` -> `(u8, bool)`) purely through shadowing (`let`) with zero `mut` bindings (§8.1, §10.1.1, §8.2.7).',
      requirements: [
        'Bind `state` initially as an immutable `bool` set to `true` (`mut` is forbidden).',
        'Shadow `state` as a `u8` via an explicit `as` cast, then shadow `state` a third time as `(u8, bool)` pairing the cast value with `false`.',
        'Emit `(1, false)` to stdout using `{:?}` formatting.',
      ],
      specCitations: ['§8.1', '§10.1.1', '§8.2.7'],
      hints: [
        'Each `let state: ... = ...;` reads the previous `state` before hiding it.',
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
    microSkillId: 'kc-l6-1',
    lessons: [2, 6],
    drill: {
      mode: 'scratch-challenge',
      title: 'Signed Narrowing Truncation + Unsigned Zero-Extension',
      explanation:
        'Construct a live demonstration showing that `i16 -> u8` truncates in two’s complement (`-1 -> 255`) and then `u8 -> u16` zero-extends (`255 -> 255`) rather than sign-extending (§8.2.7).',
      requirements: [
        'Bind `raw: i16 = -1`.',
        'Narrow `raw` to `byte: u8` via an explicit `as` cast, then widen `byte` to `wide: u16` via a second explicit `as` cast.',
        'Emit `(255, 255)` for `(byte, wide)` using `{:?}` formatting.',
      ],
      specCitations: ['§8.2.7', '§10.1.2'],
      hints: [
        'Use `let raw: i16 = -1; let byte: u8 = raw as u8; let wide: u16 = byte as u16;`.',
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
    microSkillId: 'kc-l6-3',
    lessons: [3, 4, 6],
    drill: {
      mode: 'scratch-challenge',
      title: 'Legal `u8 as char` Scalar Roundtrip Into Tuple',
      explanation:
        'Prove the exact asymmetric cast rule between integers and `char`: `u8 as char` is valid, and `char as u32` extracts the 4-byte Unicode scalar code point (§8.2.7, §10.1.3).',
      requirements: [
        'Bind `code: u8 = 66`.',
        'Convert `code` to `letter: char` via `as`, then widen `letter` to `scalar: u32` via `as`.',
        'Emit `(\'B\', 66)` for `(letter, scalar)` using `{:?}` formatting.',
      ],
      specCitations: ['§8.2.7', '§10.1.3'],
      hints: [
        'ASCII 66 corresponds to `\'B\'`; print `(letter, scalar)` with `{:?}`.',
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
    microSkillId: 'kc-l5-3',
    lessons: [1, 5, 6, 7],
    drill: {
      mode: 'scratch-challenge',
      title: 'Mutable Repeat Array Indexed by `bool as usize`',
      explanation:
        'Combine a mutable `[u8; 4]` repeat array, a `bool as usize` index cast, and a relational comparison expression (§10.1.5, §8.2.7, §8.2.8).',
      requirements: [
        'Initialize a mutable 4-element `u8` repeat array `buf` filled with `5`.',
        'Cast `true` to `usize` to overwrite the corresponding slot in `buf` with `9`, and bind `higher: bool` to whether `buf[1]` exceeds `buf[0]`.',
        'Emit `([5, 9, 5, 5], true)` for `(buf, higher)`.',
      ],
      specCitations: ['§10.1.5', '§8.2.7', '§8.2.8'],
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
    microSkillId: 'kc-l8-1',
    lessons: [7, 8],
    drill: {
      mode: 'scratch-challenge',
      title: 'Bitwise Masking (`&`, `^`) Paired With Logical Guards',
      explanation:
        'Combine binary literals, bitwise AND/XOR on `u8`, and parenthesized comparison + logical `&&` and `!` checks (§8.2.4, §8.2.8, §8.2.9).',
      requirements: [
        'Bind `mask: u8` to the bitwise AND of `0b1010` and `0b1100` (`8`), and bind `toggled: u8` to `mask` XORed with `0b0011` (`11`).',
        'Bind `ok: bool` verifying that `toggled` equals `11` AND `mask` is not equal to `0` (using logical negation `!`).',
        'Emit `(8, 11, true)` for `(mask, toggled, ok)`.',
      ],
      specCitations: ['§8.2.4', '§8.2.8', '§8.2.9'],
      hints: [
        'Binary `0b1010 & 0b1100` is `0b1000` (8); XORing with `0b0011` yields `0b1011` (11).',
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
 * Every atomic Knowledge Component (KC 9.1..10.3) has a dedicated self-contained drill.
 */
export const BITWISE_PRELIM_CURATED_DRILLS: readonly CampCuratedCodingDrill[] = [
  // --- Lesson 9: KC 9.1, KC 9.2, KC 9.3 ---
  {
    id: 'curated-l9-bug-scientific-notation',
    mode: 'fix-bug',
    nuanceId: 'bit-nibble-hex-xor',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l9-1',
    lessons: [9],
    drill: {
      mode: 'fix-bug',
      title: 'KC 9.1 · Fix Float `^` XOR Misuse With Scientific Notation & Exact Dyadic Sum',
      explanation:
        'In Lesson 9, `^` is integer bitwise XOR—not exponentiation (`E0369` on `f64`). Express `1.5 * 10^2` using Rust float scientific notation and preserve the exact dyadic sum `2^-1 + 2^-2 = 0.75`.',
      requirements: [
        'Replace the invalid `^` exponentiation expression on `scaled: f64` with scientific-notation literal syntax evaluating to `150.0`.',
        'Keep the exact dyadic fraction sum `dyadic: f64 = 0.5_f64 + 0.25_f64` (`0.75`).',
        'Emit `(150.0, 0.75)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.1', '§8.2.4'],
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
    id: 'curated-l9-kc2-dyadic-vs-non-dyadic',
    mode: 'fix-bug',
    nuanceId: 'bit-nibble-hex-xor',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l9-2',
    lessons: [9],
    drill: {
      mode: 'fix-bug',
      title: 'KC 9.2 · Contrast Exact Dyadic `3/8` (`0.375`) vs. Infinite Repeating Binary `1/10` (`0.1`)',
      explanation:
        'In Lesson 9 (IEEE 754 §3.1), `0.375 = 3 / 2^3` is a dyadic rational (`0.011_2`) stored with zero rounding error (`0.125 + 0.25 == 0.375`), whereas `0.1 = 1 / (2 * 5)` repeats infinitely in base 2.',
      requirements: [
        'Fix `dyadic_sum: f64` so it sums the exact base-2 fractions `2^-3` (`0.125_f64`) and `2^-2` (`0.25_f64`) to equal `0.375_f64`.',
        'Keep `exact_match: bool = dyadic_sum == 0.375_f64` (`true`) and `tenth_bits: u64 = 0.1_f64.to_bits()`.',
        'Emit `(true, 4591870180066957722)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.1', 'IEEE 754 §4.3'],
      hints: [
        'Change `0.1_f64 + 0.25_f64` to `0.125_f64 + 0.25_f64`.',
      ],
      starterCode: `fn main() {\n    let dyadic_sum: f64 = 0.1_f64 + 0.25_f64;\n    let exact_match: bool = dyadic_sum == 0.375_f64;\n    let tenth_bits: u64 = 0.1_f64.to_bits();\n    println!("{:?}", (exact_match, tenth_bits));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(true, 4591870180066957722)',
        rustAssertions: [
          'assert_eq!(dyadic_sum, 0.375_f64);',
          'assert_eq!(exact_match, true);',
          'assert_eq!(tenth_bits, 0x3fb9_9999_9999_999au64);',
        ],
      },
    },
  },
  {
    id: 'curated-l9-kc3-ulp-discrepancy-to-bits',
    mode: 'fix-bug',
    nuanceId: 'bit-nibble-hex-xor',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l9-3',
    lessons: [9],
    drill: {
      mode: 'fix-bug',
      title: 'KC 9.3 · Prove 1-ULP RoundTiesToEven Discrepancy Between `0.1 + 0.2` and `0.3` via `.to_bits()`',
      explanation:
        'In Lesson 9 (IEEE 754 §4.3.1), `(0.1_f64 + 0.2_f64).to_bits()` is `0x3fd3_3333_3333_3334`, which is exactly `1` ULP greater than `0.3_f64.to_bits()` (`0x3fd3_3333_3333_3333`). Subtracting in the wrong order underflows `u64` in debug mode!',
      requirements: [
        'Keep `sum_bits: u64 = (0.1_f64 + 0.2_f64).to_bits()` and `target_bits: u64 = 0.3_f64.to_bits()`.',
        'Fix the subtraction order on `ulp_diff: u64` so it computes `sum_bits - target_bits` (`1`) without unsigned underflow.',
        'Emit `(false, 1)` for `((0.1_f64 + 0.2_f64) == 0.3_f64, ulp_diff)`.',
      ],
      specCitations: ['IEEE 754 §4.3.1'],
      hints: [
        'Since `sum_bits > target_bits`, change `target_bits - sum_bits` to `sum_bits - target_bits`.',
      ],
      starterCode: `fn main() {\n    let sum_bits: u64 = (0.1_f64 + 0.2_f64).to_bits();\n    let target_bits: u64 = 0.3_f64.to_bits();\n    let ulp_diff: u64 = target_bits - sum_bits;\n    println!("{:?}", ((0.1_f64 + 0.2_f64) == 0.3_f64, ulp_diff));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(false, 1)',
        rustAssertions: [
          'assert_eq!(ulp_diff, 1u64);',
        ],
      },
    },
  },

  // --- Lesson 10: KC 10.1, KC 10.2, KC 10.3 ---
  {
    id: 'curated-l10-kc1-logical-vs-arithmetic-shift',
    mode: 'fix-bug',
    nuanceId: 'bit-shift-mask-to-bits',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l10-1',
    lessons: [10],
    drill: {
      mode: 'fix-bug',
      title: 'KC 10.1 · Fix Arithmetic Sign-Extension Trap by Shifting Unsigned `u8` (`>> 7`)',
      explanation:
        'In Lesson 10 (§8.2.5), right-shifting a signed integer (`i8 >> 7`) performs an arithmetic shift that copies the sign bit (`-128i8 >> 7 == -1i8`), whereas right-shifting an unsigned integer (`u8 >> 7`) zero-fills the upper bits (`0x80u8 >> 7 == 1u8`).',
      requirements: [
        'Change `raw` (`0x80` = `128`) and `msb` from signed `i8` to unsigned `u8` so `raw >> 7` performs a logical zero-extending shift.',
        'Keep `arith: i8 = -128i8 >> 7` (`-1`) as the contrast demonstrating signed arithmetic right shift.',
        'Emit `(1, -1)` to stdout.',
      ],
      specCitations: ['§8.2.5'],
      hints: [
        'Change `let raw: i8 = -128; let msb: i8 = raw >> 7;` to `let raw: u8 = 0x80; let msb: u8 = raw >> 7;`.',
      ],
      starterCode: `fn main() {\n    let raw: i8 = -128;\n    let msb: i8 = raw >> 7;\n    let arith: i8 = -128i8 >> 7;\n    println!("{:?}", (msb, arith));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(1, -1)',
        rustAssertions: [
          'assert_eq!(raw, 128u8);',
          'assert_eq!(msb, 1u8);',
          'assert_eq!(arith, -1i8);',
        ],
      },
    },
  },
  {
    id: 'curated-l10-bug-to-bits-vs-as',
    mode: 'fix-bug',
    nuanceId: 'bit-shift-mask-to-bits',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l10-2',
    lessons: [10],
    drill: {
      mode: 'fix-bug',
      title: 'KC 10.2 · Extract IEEE 754 Sign Bit Using `.to_bits()` Instead of Numeric `as u32`',
      explanation:
        'In Lesson 10, `(-2.5_f32 as u32)` performs a saturating numeric conversion that clamps negative floats to `0` (§8.2.7), erasing the IEEE 754 sign bit! Reinterpret the raw 32-bit pattern via `.to_bits()` so `bits >> 31` extracts `1`.',
      requirements: [
        'Preserve `sample: f32 = -2.5_f32` and `sign_bit: u32 = bits >> 31`.',
        'Replace the value-converting cast on `bits: u32` with raw IEEE 754 bit reinterpretation.',
        'Emit `(3223322624, 1)` to stdout.',
      ],
      specCitations: ['§8.2.5', '§8.2.7'],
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
    id: 'curated-l10-kc3-clear-and-from-bits',
    mode: 'fix-bug',
    nuanceId: 'bit-shift-mask-to-bits',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l10-3',
    lessons: [10],
    drill: {
      mode: 'fix-bug',
      title: 'KC 10.3 · Clear Sign Bit With `& !mask` and Reconstruct `f32::from_bits`',
      explanation:
        'In Lesson 10 (§8.2.4), clearing bit 31 of an IEEE 754 `f32` (`0xc020_0000` = `-2.5_f32`) uses bitwise AND with the inverted mask `& !(1u32 << 31)` (`& 0x7fff_ffff`), and `f32::from_bits` reconstitutes `+2.5_f32`. Using `|` sets bit 31 instead of clearing it!',
      requirements: [
        'Keep `neg_bits: u32 = (-2.5_f32).to_bits()` (`0xc020_0000`) and `sign_mask: u32 = 1u32 << 31`.',
        'Fix the bitwise operation on `pos_bits: u32` so it clears bit 31 using `sign_mask`, allowing `f32::from_bits(pos_bits)` to yield `+2.5_f32`.',
        'Emit `(1075838976, 2.5)` to stdout.',
      ],
      specCitations: ['§8.2.4', '§8.2.5'],
      hints: [
        'Change `neg_bits | sign_mask` to `neg_bits & !sign_mask`.',
      ],
      starterCode: `fn main() {\n    let neg_bits: u32 = (-2.5_f32).to_bits();\n    let sign_mask: u32 = 1u32 << 31;\n    let pos_bits: u32 = neg_bits | sign_mask;\n    let rebuilt: f32 = f32::from_bits(pos_bits);\n    println!("{:?}", (pos_bits, rebuilt));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(1075838976, 2.5)',
        rustAssertions: [
          'assert_eq!(pos_bits, 0x4020_0000u32);',
          'assert_eq!(rebuilt, 2.5_f32);',
        ],
      },
    },
  },
  {
    id: 'camp-bug-nibble-xor-vs-pow',
    mode: 'fix-bug',
    nuanceId: 'bit-nibble-hex-xor',
    skillFocus: 'operators-precedence-logic',
    microSkillId: 'kc-l9-1',
    lessons: [9, 6],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Mixed-Width Nibble XOR & Hex Mask (`E0308`)',
      explanation:
        'Bitwise `^` (XOR) and `&` require matching integer types on both sides (`E0308`), and in Rust `^` is bitwise XOR—never exponentiation (§8.2.4). Align widths explicitly so the high and low nibbles combine cleanly.',
      requirements: [
        'Keep `byte: u8 = 0b1010_0101` (`0xA5`) and `low_mask: u16 = 0x000F`.',
        'Narrow `low_mask` via an explicit `as` cast when masking `low_nibble: u8`, and XOR `byte` with `low_nibble` in `toggled: u8`.',
        'Compile cleanly and emit `(5, 160)` (`0x05` and `0xA0`).',
      ],
      specCitations: ['§8.2.4', '§8.2.7', '§10.1.2'],
      hints: [
        'Masking a `u8` with a `u16` fails with `E0308` unless you write `byte & (low_mask as u8)`.',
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
    id: 'camp-scratch-bit-pack-unpack',
    mode: 'scratch-challenge',
    nuanceId: 'bit-shift-mask-to-bits',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l10-3',
    lessons: [10, 9],
    drill: {
      mode: 'scratch-challenge',
      title: 'Pack & Unpack Bitfields With `<<`, `|`, `>>`, `&`, and `.to_bits()`',
      explanation:
        'Contrast raw bitfield packing (`(flag << 7) | (tag << 4) | val`) and `f32::to_bits()` against numeric `as u32` conversion (§8.2.4, §8.2.5).',
      requirements: [
        'Pack a 1-bit flag `1u8` at bit 7, a 3-bit tag `5u8` (`0b101`) at bits 4..=6, and a 4-bit value `3u8` (`0b0011`) at bits 0..=3 into `packed: u8` (`211`).',
        'Extract the middle 3-bit field from `packed` into `tag: u8` (`5`) via right-shift and bitwise AND.',
        'Bind `raw_one: u32` to the IEEE 754 bit pattern of `1.0_f32` (`1065353216`) and emit `(211, 5, 1065353216)`.',
      ],
      specCitations: ['§8.2.4', '§8.2.5'],
      hints: [
        'Pack with `(1u8 << 7) | (0b101u8 << 4) | 0b0011u8`, unpack with `(packed >> 4) & 0b111`, and read `1.0_f32.to_bits()`.',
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
