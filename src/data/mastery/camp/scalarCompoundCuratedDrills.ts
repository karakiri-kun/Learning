import type { DrillSkillFocus, TutorResponse } from '../../../types/workbench.ts';

export interface CampCuratedCodingDrill {
  id: string;
  mode: 'fix-bug' | 'scratch-challenge';
  nuanceId: string;
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  lessons: number[];
  drill: TutorResponse;
}

/**
 * Track I — Rust Core Scalars (Lessons 1–3: bool, numbers, char) curated coding drills.
 */
export const SCALAR_CURATED_DRILLS: readonly CampCuratedCodingDrill[] = [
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
];

/**
 * Track I — Rust Core Compounds (Lessons 4–5: tuples, arrays) curated coding drills.
 */
export const COMPOUND_CURATED_DRILLS: readonly CampCuratedCodingDrill[] = [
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
];
