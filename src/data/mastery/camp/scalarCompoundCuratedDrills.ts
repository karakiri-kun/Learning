import type { DrillSkillFocus, TutorResponse } from '../../../types/workbench.ts';
import type { MicroSkillId } from '../../microSkillGraph.ts';

export interface CampCuratedCodingDrill {
  id: string;
  mode: 'fix-bug' | 'scratch-challenge';
  nuanceId: string;
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  microSkillId?: MicroSkillId;
  lessons: number[];
  drill: TutorResponse;
}

/**
 * Track I — Rust Core Scalars (Lessons 1–3: bool, numbers, char) curated coding drills.
 * Every atomic Knowledge Component (KC 1.1..3.3) has a dedicated self-contained drill
 * with non-spoiler behavioral requirements.
 */
export const SCALAR_CURATED_DRILLS: readonly CampCuratedCodingDrill[] = [
  // --- Lesson 1: KC 1.1, KC 1.2, KC 1.3 ---
  {
    id: 'curated-l1-kc1-immutable-lock',
    mode: 'fix-bug',
    nuanceId: 'shadowing-vs-mut',
    skillFocus: 'mutability-shadowing',
    microSkillId: 'kc-l1-1',
    lessons: [1],
    drill: {
      mode: 'fix-bug',
      title: 'KC 1.1 · Preserve Immutable Binding Lock Without Illicit Reassignment (`E0384`)',
      explanation:
        'In Lesson 1 (§10.1.1), an unadorned `let` binding is permanently locked against reassignment (`E0384`). Instead of overwriting the locked `locked_gate` binding, derive `unlocked` as a distinct immutable `bool` binding initialized from the logical negation of `locked_gate`.',
      requirements: [
        'Keep `locked_gate: bool` immutable and initialized to `false` (do not add `mut`).',
        'Remove the illegal `E0384` reassignment on `locked_gate` and bind `unlocked: bool` to the logical inverse of `locked_gate`.',
        'Emit `(false, true)` to stdout using `{:?}` formatting.',
      ],
      specCitations: ['§10.1.1', '§8.2.4'],
      hints: [
        'Delete `locked_gate = true;` and initialize `let unlocked: bool = !locked_gate;`.',
      ],
      starterCode: `fn main() {\n    let locked_gate: bool = false;\n    locked_gate = true;\n    let unlocked: bool = locked_gate;\n    println!("{:?}", (locked_gate, unlocked));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(false, true)',
        rustAssertions: [
          'assert_eq!(locked_gate, false);',
          'assert_eq!(unlocked, true);',
        ],
        forbidMut: true,
      },
    },
  },
  {
    id: 'curated-l1-bug-immutable-bool',
    mode: 'fix-bug',
    nuanceId: 'shadowing-vs-mut',
    skillFocus: 'mutability-shadowing',
    microSkillId: 'kc-l1-2',
    lessons: [1],
    drill: {
      mode: 'fix-bug',
      title: 'KC 1.2 · Enable In-Place `bool` Reassignment Under Fixed Static Type (`E0384`)',
      explanation:
        'In Lesson 1 (§10.1.1), every `let` binding is immutable by default. Reassigning `armed = !armed;` in place without opting into mutability (or lexical shadowing) triggers `E0384`.',
      requirements: [
        'Ensure `armed` begins in the `false` state and transitions to `true` via logical negation (`!`).',
        'Eliminate the `E0384` compile error while keeping `armed` of static type `bool`.',
        'Emit `true` to stdout.',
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
    id: 'curated-l1-scratch-bool-shadow',
    mode: 'scratch-challenge',
    nuanceId: 'shadowing-vs-mut',
    skillFocus: 'mutability-shadowing',
    microSkillId: 'kc-l1-3',
    lessons: [1],
    drill: {
      mode: 'scratch-challenge',
      title: 'KC 1.3 · Lexical `let` Shadowing With Logical Negation (`!`) and Zero `mut`',
      explanation:
        'Prove Lesson 1 lexical shadowing (§10.1.1): introduce an immutable `bool` binding `flag` starting at `false`, then re-bind the same identifier `flag` to its logical negation without ever using `mut`.',
      requirements: [
        'Bind `flag` as an immutable `bool` initially equal to `false` (`mut` is forbidden by the verification harness).',
        'Lexically shadow `flag` with a second immutable `let` binding holding the logical negation of the prior `flag`.',
        'Format `flag` with `{:?}` so stdout is `true`.',
      ],
      specCitations: ['§10.1.1', '§8.2.4'],
      hints: [
        'Write `let flag: bool = false; let flag: bool = !flag; println!("{:?}", flag);`.',
      ],
      starterCode: `fn main() {\n    // TODO: Bind immutable flag = false, shadow flag with its logical inverse, and print true\n}`,
      verdict: 'info',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: 'true',
        rustAssertions: ['assert_eq!(flag, true);'],
        forbidMut: true,
      },
    },
  },

  // --- Lesson 2: KC 2.1, KC 2.2, KC 2.3 ---
  {
    id: 'curated-l2-bug-int-width-mismatch',
    mode: 'fix-bug',
    nuanceId: 'int-wrap-truncation',
    skillFocus: 'numeric-overflow-casts',
    microSkillId: 'kc-l2-1',
    lessons: [2],
    drill: {
      mode: 'fix-bug',
      title: 'KC 2.1 · Resolve Mixed Integer Widths in Binary Addition (`E0308`)',
      explanation:
        'In Lesson 2 (§10.1.2), Rust never implicitly widens integer operands in binary `+`. Align the static width of `bonus` with `base: u16` so `base + bonus` compiles and evaluates to `260`.',
      requirements: [
        'Keep `base: u16 = 250` and `total: u16 = base + bonus` intact.',
        'Unify the declared integer width of `bonus` (`10`) so both `+` operands share type `u16`.',
        'Emit `260` to stdout.',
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
    id: 'curated-l2-kc2-twos-complement-bounds',
    mode: 'fix-bug',
    nuanceId: 'int-wrap-truncation',
    skillFocus: 'numeric-overflow-casts',
    microSkillId: 'kc-l2-2',
    lessons: [2],
    drill: {
      mode: 'fix-bug',
      title: "KC 2.2 · Fix Signed 8-Bit Two's-Complement Range Overflow (`i8` vs `u8`)",
      explanation:
        "In Lesson 2 (§10.1.2), an 8-bit signed integer `i8` spans `-128..=127` in two's complement, so `200` is out of range for `i8`, whereas `u8` spans `0..=255`. Fix the type/literal suffix mismatch so both bounds compile.",
      requirements: [
        'Keep `min_signed: i8 = -128` at the exact two’s-complement floor of `i8`.',
        'Correct the type annotation on `high_byte` (`0xC8` = `200`) to the 8-bit unsigned integer type capable of representing `0..=255`.',
        'Emit `(-128, 200)` to stdout.',
      ],
      specCitations: ['§10.1.2'],
      hints: [
        'Change `let high_byte: i8 = 0xC8;` to `let high_byte: u8 = 0xC8;`.',
      ],
      starterCode: `fn main() {\n    let min_signed: i8 = -128;\n    let high_byte: i8 = 0xC8;\n    println!("{:?}", (min_signed, high_byte));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(-128, 200)',
        rustAssertions: [
          'assert_eq!(min_signed, -128i8);',
          'assert_eq!(high_byte, 200u8);',
        ],
      },
    },
  },
  {
    id: 'curated-l2-kc3-overflow-and-trunc-div',
    mode: 'fix-bug',
    nuanceId: 'int-wrap-truncation',
    skillFocus: 'numeric-overflow-casts',
    microSkillId: 'kc-l2-3',
    lessons: [2],
    drill: {
      mode: 'fix-bug',
      title: 'KC 2.3 · Prevent `u8` Debug Arithmetic Overflow Panic & Verify Truncating Division',
      explanation:
        'In Lesson 2 (§8.2.4), adding `250u8 + 10u8` exceeds `u8::MAX` (`255`) and panics in debug builds, and integer `/` truncates toward zero (`-7i32 / 2i32 == -3`). Widen the accumulator bindings to `u16` to prevent the overflow panic.',
      requirements: [
        'Widen `a`, `b`, and `sum` from `u8` to `u16` so `250 + 10` evaluates to `260` without triggering an arithmetic overflow panic.',
        'Keep `quot: i32 = -7i32 / 2i32` demonstrating integer truncation toward zero (`-3`).',
        'Emit `(260, -3)` to stdout.',
      ],
      specCitations: ['§10.1.2', '§8.2.4'],
      hints: [
        'Change the types of `a`, `b`, and `sum` from `u8` to `u16`.',
      ],
      starterCode: `fn main() {\n    let a: u8 = 250;\n    let b: u8 = 10;\n    let sum: u8 = a + b;\n    let quot: i32 = -7i32 / 2i32;\n    println!("{:?}", (sum, quot));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(260, -3)',
        rustAssertions: [
          'assert_eq!(sum, 260u16);',
          'assert_eq!(quot, -3i32);',
        ],
      },
    },
  },

  // --- Lesson 3: KC 3.1, KC 3.2, KC 3.3 ---
  {
    id: 'curated-l3-bug-char-quotes',
    mode: 'fix-bug',
    nuanceId: 'char-u8-vs-u32',
    skillFocus: 'unicode-scalars',
    microSkillId: 'kc-l3-1',
    lessons: [3],
    drill: {
      mode: 'fix-bug',
      title: 'KC 3.1 · Distinguish Single-Quoted `char` Scalar From Double-Quoted `&str` (`E0308`)',
      explanation:
        'In Lesson 3 (§10.1.3), `char` literals must be enclosed in single quotes (`\'A\'`), whereas double quotes (`"A"`) construct a UTF-8 string slice (`&str`) and trigger `E0308`.',
      requirements: [
        'Correct the literal delimiter on `grade: char` so it represents the Unicode scalar value for capital A rather than a `&str` slice.',
        'Preserve the equality check `is_a: bool = grade == \'A\'`.',
        'Emit `true` to stdout.',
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
    id: 'curated-l3-kc2-ascii-vs-unicode-escape',
    mode: 'fix-bug',
    nuanceId: 'char-u8-vs-u32',
    skillFocus: 'unicode-scalars',
    microSkillId: 'kc-l3-2',
    lessons: [3],
    drill: {
      mode: 'fix-bug',
      title: 'KC 3.2 · Fix Out-of-Range `\\xNN` Escape Using braced `\\u{...}` Unicode Scalar Syntax',
      explanation:
        'In Lesson 3 (§2.6.2, §10.1.3), `\\xNN` character escapes are restricted to 7-bit ASCII (`0x00..=0x7F`). Code points above `0x7F` (such as `0xE9` = `\'é\'`) must use the braced Unicode escape `\\u{...}`.',
      requirements: [
        'Keep `ascii_del: char = \'\\x7F\'` at the highest legal 7-bit ASCII hex escape.',
        'Rewrite the invalid `\'\\xE9\'` escape on `accented: char` using braced Unicode scalar escape syntax for code point `0xE9` (`\'é\'`).',
        'Emit `(\'\\u{7f}\', \'é\')` to stdout.',
      ],
      specCitations: ['§10.1.3', '§2.6.2'],
      hints: [
        'Replace `\'\\xE9\'` with `\'\\u{E9}\'`.',
      ],
      starterCode: `fn main() {\n    let ascii_del: char = '\\x7F';\n    let accented: char = '\\xE9';\n    println!("{:?}", (ascii_del, accented));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: "('\\u{7f}', 'é')",
        rustAssertions: [
          "assert_eq!(ascii_del, '\\x7F');",
          "assert_eq!(accented, '\\u{E9}');",
        ],
      },
    },
  },
  {
    id: 'curated-l3-kc3-surrogate-hole-boundary',
    mode: 'fix-bug',
    nuanceId: 'char-u8-vs-u32',
    skillFocus: 'unicode-scalars',
    microSkillId: 'kc-l3-3',
    lessons: [3],
    drill: {
      mode: 'fix-bug',
      title: 'KC 3.3 · Repair Forbidden UTF-16 Surrogate Escape (`0xD800..=0xDFFF`) to Legal Boundary `0xE000`',
      explanation:
        'In Lesson 3 (§10.1.3), Unicode scalar values exclude the UTF-16 surrogate hole `0xD800..=0xDFFF`. The starter code attempts to construct `\'\\u{D800}\'`, which `rustc` rejects at compile time. Advance `after_hole` to the first valid scalar value immediately following `0xDFFF`.',
      requirements: [
        'Keep `before_hole: char = \'\\u{D7FF}\'` (the highest valid scalar below the surrogate hole) and `max_scalar: char = \'\\u{10FFFF}\'`.',
        'Replace the illegal surrogate literal on `after_hole: char` with the lowest valid Unicode scalar value above `0xDFFF`.',
        'Emit `(true, true)` verifying `before_hole < after_hole` and `after_hole < max_scalar`.',
      ],
      specCitations: ['§10.1.3'],
      hints: [
        'The surrogate hole ends at `0xDFFF`, so the first legal scalar after the hole is `\'\\u{E000}\'`.',
      ],
      starterCode: `fn main() {\n    let before_hole: char = '\\u{D7FF}';\n    let after_hole: char = '\\u{D800}';\n    let max_scalar: char = '\\u{10FFFF}';\n    println!("{:?}", (before_hole < after_hole, after_hole < max_scalar));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(true, true)',
        rustAssertions: [
          "assert_eq!(before_hole, '\\u{D7FF}');",
          "assert_eq!(after_hole, '\\u{E000}');",
          "assert_eq!(max_scalar, '\\u{10FFFF}');",
        ],
      },
    },
  },
  {
    id: 'curated-checkpoint-l3-scalars',
    mode: 'fix-bug',
    nuanceId: 'char-u8-vs-u32',
    skillFocus: 'unicode-scalars',
    microSkillId: 'kc-l3-1',
    lessons: [1, 2, 3],
    drill: {
      mode: 'fix-bug',
      title: 'Lessons 1–3 Synthesis: Shadowed `bool`, Hex `u8`, and Single-Quoted `char` Scalar',
      explanation:
        'Synthesize Lessons 1–3 (`bool` negation, hex integer width isolation, and single-quoted `char` scalars) by resolving both `E0308` type mismatches in `hex_code` and `symbol`.',
      requirements: [
        'Preserve `ready: bool = !false` (`true`).',
        'Align the integer suffix on `hex_code: u8` (`0x41` = `65`) and fix `symbol: char` so it holds a single-quoted `char` rather than `&str`.',
        'Emit `true 65 \'A\'` via `{:?}` formatting.',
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
];

/**
 * Track I — Rust Core Compounds (Lessons 4–5: tuples, arrays) curated coding drills.
 * Every atomic Knowledge Component (KC 4.1..5.3) has a dedicated self-contained drill.
 */
export const COMPOUND_CURATED_DRILLS: readonly CampCuratedCodingDrill[] = [
  // --- Lesson 4: KC 4.1, KC 4.2, KC 4.3 ---
  {
    id: 'curated-l4-kc1-tuple-order-index',
    mode: 'fix-bug',
    nuanceId: 'tuple-singleton-unit',
    skillFocus: 'tuple-shape-unit',
    microSkillId: 'kc-l4-1',
    lessons: [4],
    drill: {
      mode: 'fix-bug',
      title: 'KC 4.1 · Fix Heterogeneous Tuple Type Order & Dot-Index Field Alignment (`E0308`)',
      explanation:
        'In Lesson 4 (§10.1.6), `(u8, char, bool)` and `(char, u8, bool)` are distinct static types determined by element order, and `.0`, `.1`, `.2` extract each position at compile time.',
      requirements: [
        'Align the initializer of `packet: (char, i32, bool)` so its element order matches `(char, i32, bool)` with values `\'R\'`, `42`, and `true`.',
        'Keep `code: i32 = packet.1` and `active: bool = packet.2`.',
        'Emit `(\'R\', 42, true)` to stdout.',
      ],
      specCitations: ['§10.1.6', '§8.2.6'],
      hints: [
        'Reorder the tuple literal to `(\'R\', 42, true)` so slot `.0` is `char` and slot `.1` is `i32`.',
      ],
      starterCode: `fn main() {\n    let packet: (char, i32, bool) = (42, 'R', true);\n    let tag: char = packet.0;\n    let code: i32 = packet.1;\n    let active: bool = packet.2;\n    println!("{:?}", (tag, code, active));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: "('R', 42, true)",
        rustAssertions: [
          "assert_eq!(packet, ('R', 42i32, true));",
          'assert_eq!(code, 42i32);',
          'assert_eq!(active, true);',
        ],
      },
    },
  },
  {
    id: 'curated-l4-bug-tuple-arity',
    mode: 'fix-bug',
    nuanceId: 'tuple-singleton-unit',
    skillFocus: 'tuple-shape-unit',
    microSkillId: 'kc-l4-2',
    lessons: [4],
    drill: {
      mode: 'fix-bug',
      title: 'KC 4.2 · Disambiguate 1-Element Tuple `(i32,)` From Parenthesized Expression `(7)`',
      explanation:
        'In Lesson 4 (§10.1.6), a 1-element tuple type `(i32,)` requires a trailing comma on its value literal, whereas `(7)` without a comma evaluates as a scalar `i32`.',
      requirements: [
        'Preserve the static type `solo: (i32,)` and field extraction `extracted: i32 = solo.0`.',
        'Correct the initializer of `solo` so `rustc` parses it as a 1-element tuple holding `7` rather than a parenthesized scalar.',
        'Emit `7` to stdout.',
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
    id: 'curated-l4-kc3-destructure-and-unit',
    mode: 'fix-bug',
    nuanceId: 'tuple-singleton-unit',
    skillFocus: 'tuple-shape-unit',
    microSkillId: 'kc-l4-3',
    lessons: [4],
    drill: {
      mode: 'fix-bug',
      title: 'KC 4.3 · Fix Per-Binding `mut` in Tuple Destructuring & Zero-Sized Unit `()`',
      explanation:
        'In Lesson 4 (§10.1.6), tuple destructuring `let (a, b) = pair;` requires matching arity, and mutability is specified per individual binding (`let (label, mut count) = ...`). Meanwhile, the empty tuple `()` is the zero-sized Unit value.',
      requirements: [
        'Keep `pair: (char, i32) = (\'X\', 9)` and `empty_unit: () = ()`.',
        'Fix the destructuring pattern so `label` remains immutable while `count` is mutable and can be incremented by `1`.',
        'Emit `(\'X\', 10, ())` to stdout.',
      ],
      specCitations: ['§10.1.6'],
      hints: [
        'Write `let (label, mut count): (char, i32) = pair;` and initialize `let empty_unit: () = ();`.',
      ],
      starterCode: `fn main() {\n    let pair: (char, i32) = ('X', 9);\n    let (label, count): (char, i32) = pair;\n    count = count + 1;\n    let empty_unit: () = (0,);\n    println!("{:?}", (label, count, empty_unit));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: "('X', 10, ())",
        rustAssertions: [
          "assert_eq!(label, 'X');",
          'assert_eq!(count, 10i32);',
          'assert_eq!(empty_unit, ());',
        ],
      },
    },
  },
  {
    id: 'camp-bug-singleton-tuple',
    mode: 'fix-bug',
    nuanceId: 'tuple-singleton-unit',
    skillFocus: 'tuple-shape-unit',
    microSkillId: 'kc-l4-2',
    lessons: [4, 2],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Missing Trailing Comma on 1-Element Tuple `(u8,)`',
      explanation:
        'In Rust, `(42)` is just a parenthesized integer expression, not a 1-element tuple `(u8,)` (§10.1.6). Fix the literal so tuple indexing `.0` compiles cleanly.',
      requirements: [
        'Keep `single` typed as a 1-element tuple `(u8,)` and preserve field access `single.0 * 2`.',
        'Repair the tuple value literal so it satisfies `(u8,)` without changing its numerical payload `42`.',
        'Compile cleanly and emit `84`.',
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

  // --- Lesson 5: KC 5.1, KC 5.2, KC 5.3 ---
  {
    id: 'curated-l5-kc1-array-type-signature',
    mode: 'fix-bug',
    nuanceId: 'array-type-len-usize',
    skillFocus: 'array-types-bounds',
    microSkillId: 'kc-l5-1',
    lessons: [5],
    drill: {
      mode: 'fix-bug',
      title: 'KC 5.1 · Align Fixed-Size Array Type Signature `[T; N]` With Homogeneous Elements',
      explanation:
        'In Lesson 5 (§10.1.5), an array type `[T; N]` encodes both the homogeneous element type `T` and the exact compile-time constant length `N` separated by a semicolon.',
      requirements: [
        'Ensure `primes` has static type `[i32; 4]` holding the first four prime numbers `[2, 3, 5, 7]`.',
        'Resolve the length mismatch between the declared array signature and the 4-element initializer.',
        'Emit `[2, 3, 5, 7]` to stdout.',
      ],
      specCitations: ['§10.1.5'],
      hints: [
        'Change the declared length in `[i32; 3]` to `[i32; 4]`.',
      ],
      starterCode: `fn main() {\n    let primes: [i32; 3] = [2, 3, 5, 7];\n    println!("{:?}", primes);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '[2, 3, 5, 7]',
        rustAssertions: ['assert_eq!(primes, [2i32, 3, 5, 7]);'],
      },
    },
  },
  {
    id: 'curated-l5-kc2-repeat-initializer',
    mode: 'fix-bug',
    nuanceId: 'array-type-len-usize',
    skillFocus: 'array-types-bounds',
    microSkillId: 'kc-l5-2',
    lessons: [5],
    drill: {
      mode: 'fix-bug',
      title: 'KC 5.2 · Fix Array Repeat Initializer `[val; N]` vs. 2-Element Comma List `[val, N]`',
      explanation:
        'In Lesson 5 (§8.2.6), `[7, 4]` with a comma creates a 2-element array `[7, 4]`, whereas `[7; 4]` with a semicolon repeats the value `7` across `4` contiguous slots (`[7, 7, 7, 7]`).',
      requirements: [
        'Keep `repeated` typed as `[i32; 4]`.',
        'Replace the 2-element comma list with a repeat initializer that replicates `7` across all `4` elements.',
        'Emit `[7, 7, 7, 7]` to stdout.',
      ],
      specCitations: ['§10.1.5', '§8.2.6'],
      hints: [
        'Change `[7, 4]` to `[7; 4]`.',
      ],
      starterCode: `fn main() {\n    let repeated: [i32; 4] = [7, 4];\n    println!("{:?}", repeated);\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '[7, 7, 7, 7]',
        rustAssertions: ['assert_eq!(repeated, [7i32; 4]);'],
      },
    },
  },
  {
    id: 'curated-l5-bug-array-usize',
    mode: 'fix-bug',
    nuanceId: 'array-type-len-usize',
    skillFocus: 'array-types-bounds',
    microSkillId: 'kc-l5-3',
    lessons: [5],
    drill: {
      mode: 'fix-bug',
      title: 'KC 5.3 · Enforce Strict `usize` Array Indexing Invariant (`E0277`)',
      explanation:
        'In Lesson 5 (§10.1.5, §8.2.6), array indexing `arr[i]` requires `i` to have pointer-sized unsigned type `usize`. Indexing with `i32` or `u8` is rejected at compile time with `E0277`.',
      requirements: [
        'Preserve `items: [i32; 4] = [10, 20, 30, 40]` and the indexed lookup `third: i32 = items[idx]`.',
        'Correct the static type of `idx` (`2`) so `items[idx]` satisfies Rust’s `SliceIndex` trait (`E0277`).',
        'Emit `30` to stdout.',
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
    id: 'curated-checkpoint-l5-compounds',
    mode: 'fix-bug',
    nuanceId: 'array-type-len-usize',
    skillFocus: 'array-types-bounds',
    microSkillId: 'kc-l5-3',
    lessons: [1, 2, 3, 4, 5],
    drill: {
      mode: 'fix-bug',
      title: 'Track I Capstone (Lessons 1–5): Tuple-in-Array Indexing & 1-Tuple Disambiguation',
      explanation:
        'Synthesize Track I (Lessons 1–5: `bool`, integers, `char`, tuples, and fixed-size arrays) by resolving both the non-`usize` array index (`E0277`) and the missing 1-element tuple trailing comma (`E0308`).',
      requirements: [
        'Keep `records: [(char, u8, bool); 2] = [(\'A\', 10, true), (\'B\', 20, false)]`.',
        'Fix the index type on `idx` (`1`) so `records[idx]` compiles, and ensure `tag: (u8,)` is constructed as a valid 1-element tuple holding `picked.1`.',
        'Emit `(\'B\', (20,), false)` to stdout.',
      ],
      specCitations: ['§10.1.5', '§10.1.6'],
      hints: [
        'Change `let idx: u8 = 1;` to `let idx: usize = 1;` and add a trailing comma to `(picked.1,)`.',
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
  {
    id: 'camp-scratch-singleton-tuple-array',
    mode: 'scratch-challenge',
    nuanceId: 'tuple-singleton-unit',
    skillFocus: 'compound-nesting',
    microSkillId: 'kc-l5-2',
    lessons: [4, 5],
    drill: {
      mode: 'scratch-challenge',
      title: 'Nested 1-Element Tuple Repeat Array + Pattern Destructuring',
      explanation:
        'Combine 1-element tuple syntax `(u8,)`, array repeat expressions `[val; N]`, and nested pattern destructuring in a single `fn main()` (§10.1.5, §10.1.6).',
      requirements: [
        'Bind `single` as a 1-element tuple of type `(u8,)` holding `9`.',
        'Construct `pair` of type `[(u8,); 2]` by repeating `single` across 2 slots via repeat-initializer syntax.',
        'Destructure `pair` into two `u8` bindings `a` and `b` and emit `(9, 9)` to stdout.',
      ],
      specCitations: ['§10.1.5', '§10.1.6'],
      hints: [
        'Use `let single: (u8,) = (9,); let pair: [(u8,); 2] = [single; 2]; let [(a,), (b,)] = pair;`.',
      ],
      starterCode: `fn main() {\n    // TODO: Build [(u8,); 2] from a 1-element tuple, destructure it into a and b, and print (9, 9)\n}`,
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
];
