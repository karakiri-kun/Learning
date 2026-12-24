import type { PredictQuestion } from '../../types/workbench.ts';

export const COMPOUND_PREDICT_QUESTIONS: PredictQuestion[] = [
  {
    id: 'pred-1-tuple-comma',
    microSkillId: 'kc-l4-3',
    title: 'Parenthesized Value `(42)` vs 1-Tuple `(42,)`',
    lessons: [2, 4],
    skillFocus: 'tuple-shape-unit',
    difficulty: 'standard',
    specRefs: ['§10.1.6'],
    code: `fn main() {
    let grouped = (42);
    let single = (42,);
    println!(
        "{:?} {:?}",
        grouped + 1,
        single.0 + 1
    );
}`,
    prompt: 'What does rustc do with `(42)` vs `(42,)`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 43 43', category: 'compiles' },
      {
        id: 'b',
        label: 'Compile error: cannot add integer to 1-tuple `grouped`',
        category: 'compile-error',
      },
      {
        id: 'c',
        label: 'Compile error: trailing comma inside `(42,)` is invalid syntax',
        category: 'compile-error',
      },
      { id: 'd', label: 'Compiles and prints: (43,) 43', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Without a comma, `(42)` is just grouping parentheses around the integer `42`, so `grouped + 1` equals `43`. Adding the trailing comma makes `(42,)` a 1-element tuple `(i32,)`, accessed with `single.0`.',
    propertyTakeaway: 'A 1-tuple requires a trailing comma `(x,)`—plain `(x)` is just a parenthesized expression.',
    source: 'curated',
  },
  {
    id: 'pred-unit-type-let',
    microSkillId: 'kc-l4-3',
    title: 'Evaluating the Unit Type `()` from a Block or `println!`',
    lessons: [1, 4],
    skillFocus: 'tuple-shape-unit',
    difficulty: 'edge-case',
    specRefs: ['§10.1.6'],
    code: `fn main() {
    let result: () = println!("ping");
    let empty: () = ();
    println!("{:?}", result == empty);
}`,
    prompt: 'What is the return value of `println!` and does it equal `()`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: ping then true', category: 'compiles' },
      {
        id: 'b',
        label: 'Compile error: println! does not return a value you can bind with let',
        category: 'compile-error',
      },
      {
        id: 'c',
        label: 'Compile error: unit type () cannot be compared with ==',
        category: 'compile-error',
      },
      { id: 'd', label: 'Compiles and prints: ping then false', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'In Rust, statements and functions without a meaningful return value—including `println!`—evaluate to the 0-tuple unit value `()`. Since `()` has exactly one possible value, `result == empty` is always `true`.',
    propertyTakeaway: 'The unit type `()` is a real 0-element tuple with one value (`()`); `println!` evaluates to `()`.',
    source: 'curated',
  },
  {
    id: 'pred-tuple-destructure-copy',
    microSkillId: 'kc-l4-1',
    title: 'Mutating a Destructured Copy vs the Original Tuple',
    lessons: [2, 4],
    skillFocus: 'mutability-shadowing',
    difficulty: 'spec-deep-dive',
    specRefs: ['§10.1.6', '§10.1.2'],
    code: `fn main() {
    let pair: (i32, i32) = (10, 20);
    let (mut x, y) = pair;
    x += 5;
    println!("{:?}, {:?}", x + y, pair.0);
}`,
    prompt: 'Does changing `mut x` after destructuring modify `pair.0`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 35, 10', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 35, 15', category: 'compiles' },
      {
        id: 'c',
        label: 'Compile error (E0384): pair is immutable so x cannot be mut',
        category: 'compile-error',
      },
      {
        id: 'd',
        label: 'Compile error: cannot use mut inside a tuple destructuring pattern',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'All primitive scalar types (`i32`) are copied by value when destructuring a tuple. Putting `mut` on `x` makes the *new local copy* mutable even though `pair` itself is immutable, leaving `pair.0` untouched at `10`.',
    propertyTakeaway: 'Destructuring a tuple of primitives copies values into fresh bindings; mutating `mut x` never alters the original tuple.',
    source: 'curated',
  },
  {
    id: 'pred-nested-tuple-dot-index',
    microSkillId: 'kc-l4-2',
    title: 'Nested Tuple Access: `nested.0.1` vs Float Literal Trap',
    lessons: [2, 3, 4],
    skillFocus: 'tuple-shape-unit',
    difficulty: 'spec-deep-dive',
    specRefs: ['§10.1.6', '§8.2.1'],
    code: `fn main() {
    let packet: ((u8, char), bool) =
        ((7, 'K'), true);
    let tag: char = (packet.0).1;
    println!("{:?} {:?}", tag, packet.1);
}`,
    prompt: 'Does `(packet.0).1` compile cleanly, and what does it print?',
    choices: [
      { id: 'a', label: 'Compiles and prints: \'K\' true', category: 'compiles' },
      {
        id: 'b',
        label: 'Compile error: Rust does not allow tuples inside tuples',
        category: 'compile-error',
      },
      {
        id: 'c',
        label: 'Compile error: expected tuple index, found float literal 0.1',
        category: 'compile-error',
      },
      { id: 'd', label: 'Compiles and prints: 7 true', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Tuples can nest arbitrarily. Wrapping `(packet.0).1` in parentheses avoids Rust’s lexer parsing `0.1` as a floating-point token (note: writing `packet.0.1` without parentheses or spaces would fail to parse!).',
    propertyTakeaway: 'Nested tuples are indexed with `(t.0).1` (or `t.0 .1`) because the lexer reads `0.1` as a float token.',
    source: 'curated',
  },
  {
    id: 'pred-array-repeat-vs-literal',
    microSkillId: 'kc-l5-2',
    title: 'Array Repeat `[5; 3]` vs Array Literal `[5, 3]`',
    lessons: [2, 5],
    skillFocus: 'array-types-bounds',
    difficulty: 'standard',
    specRefs: ['§10.1.7'],
    code: `fn main() {
    let a = [5; 3];
    let b = [5, 3];
    println!(
        "{:?}, {:?}",
        a.len(),
        b.len()
    );
}`,
    prompt: 'What are the lengths of `[5; 3]` and `[5, 3]`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 3, 2', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 5, 2', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: 3, 3', category: 'compiles' },
      {
        id: 'd',
        label: 'Compile error: semicolon is not allowed inside array brackets',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Semicolon syntax `[value; count]` repeats `5` three times (`[5, 5, 5]`, length `3`). Comma syntax `[5, 3]` lists two explicit elements (length `2`).',
    propertyTakeaway: '`[val; N]` repeats `val` `N` times (`len = N`), whereas `[a, b]` lists individual elements.',
    source: 'curated',
  },
  {
    id: 'pred-array-len-in-type',
    microSkillId: 'kc-l5-1',
    title: 'Array Length Is Part of the Type `[T; N]`',
    lessons: [5],
    skillFocus: 'array-types-bounds',
    difficulty: 'edge-case',
    specRefs: ['§10.1.7'],
    code: `fn main() {
    let mut row: [u8; 3] = [1, 2, 3];
    row = [4, 5];
    println!("{:?}", row);
}`,
    prompt: 'Even though `row` is `mut` and `[4, 5]` is shorter, does this compile?',
    choices: [
      {
        id: 'a',
        label: 'Compile error (E0308): expected [u8; 3], found [u8; 2]',
        category: 'compile-error',
      },
      { id: 'b', label: 'Compiles and prints: [4, 5, 0]', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: [4, 5]', category: 'compiles' },
      { id: 'd', label: 'Runtime panic: array length shrunk', category: 'runtime-panic' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compile-error',
    explanation:
      'In Rust Reference §10.1.7, `[u8; 3]` and `[u8; 2]` are completely distinct types. `let mut` lets you replace elements or assign another `[u8; 3]`, never resize the array.',
    propertyTakeaway: 'Array length `N` is baked into the static type `[T; N]`; arrays can never grow or shrink.',
    source: 'curated',
  },
  {
    id: 'pred-array-index-usize-vs-i32',
    microSkillId: 'kc-l5-3',
    title: 'Indexing an Array with `i32` Instead of `usize`',
    lessons: [2, 5],
    skillFocus: 'array-types-bounds',
    difficulty: 'edge-case',
    specRefs: ['§10.1.7', '§10.1.2'],
    code: `fn main() {
    let grid: [i16; 3] = [10, 20, 30];
    let idx: i32 = 1;
    println!("{:?}", grid[idx]);
}`,
    prompt: '`idx` is `1` (clearly in bounds `0..3`). Does `grid[idx]` compile?',
    choices: [
      {
        id: 'a',
        label: 'Compile error (E0277): array indices must be usize, not i32',
        category: 'compile-error',
      },
      { id: 'b', label: 'Compiles and prints: 20', category: 'compiles' },
      { id: 'c', label: 'Runtime panic: signed index rejected', category: 'runtime-panic' },
      { id: 'd', label: 'Compiles and prints: 10', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compile-error',
    explanation:
      'Rust array indexing strictly requires `usize` (pointer-sized unsigned integer). When you write `grid[1]`, rustc infers the untyped literal `1` as `usize`, but an explicitly typed `idx: i32` is rejected at compile time.',
    propertyTakeaway: 'Array indexing requires `usize`—never `i32` or `u8` (use `idx as usize` if converting).',
    source: 'curated',
  },
  {
    id: 'pred-array-runtime-bounds-panic',
    microSkillId: 'kc-l5-3',
    title: 'Compile-Time Constant Bounds vs Runtime Variable Bounds',
    lessons: [2, 5],
    skillFocus: 'array-types-bounds',
    difficulty: 'spec-deep-dive',
    specRefs: ['§10.1.7'],
    code: `fn main() {
    let temps: [i16; 3] = [18, 21, 19];
    let slot: usize = std::hint::black_box(3);
    println!("{:?}", temps[slot]);
}`,
    prompt: '`std::hint::black_box(3)` hides the value from compile-time folding (like runtime input). Compile error or runtime panic?',
    choices: [
      {
        id: 'a',
        label: 'Compiles, then panics at runtime: index out of bounds (len is 3, index is 3)',
        category: 'runtime-panic',
      },
      {
        id: 'b',
        label: 'Compile error: unconditional out-of-bounds index',
        category: 'compile-error',
      },
      { id: 'c', label: 'Compiles and prints: 19', category: 'compiles' },
      { id: 'd', label: 'Compiles and prints: 0', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'runtime-panic',
    explanation:
      'A literal like `temps[3]` (or a constant-folded variable) is rejected at compile time with `unconditional_panic`, but `std::hint::black_box(3)` hides the value from compile-time constant folding—just like runtime input—so `rustc` compiles the program and inserts a runtime bounds check that safely panics instead of reading invalid memory.',
    propertyTakeaway: 'Constant out-of-bounds indices fail to compile; dynamic out-of-bounds `usize` indices panic safely at runtime.',
    source: 'curated',
  },
  {
    id: 'pred-compound-array-of-tuples',
    microSkillId: 'kc-l5-1',
    title: 'Mutating an Array of Mixed Tuples `[(u16, char, bool); 2]`',
    lessons: [1, 2, 3, 4, 5],
    skillFocus: 'compound-nesting',
    difficulty: 'spec-deep-dive',
    specRefs: ['§10.1.1', '§10.1.2', '§10.1.3', '§10.1.6', '§10.1.7'],
    code: `fn main() {
    let mut slots: [(u16, char, bool); 2] = [
        (100, 'A', false),
        (250, 'B', true),
    ];
    slots[0].2 = !slots[1].2;
    let (pts, grade, active) = slots[0];
    println!(
        "{:?}-{:?}-{:?}",
        pts + 50,
        grade,
        active
    );
}`,
    prompt: 'Trace all 5 types working together. What does this print?',
    choices: [
      { id: 'a', label: "Compiles and prints: 150-'A'-false", category: 'compiles' },
      { id: 'b', label: "Compiles and prints: 150-'A'-true", category: 'compiles' },
      {
        id: 'c',
        label: 'Compile error: cannot mix different types inside an array of tuples',
        category: 'compile-error',
      },
      {
        id: 'd',
        label: 'Compile error: cannot mutate a field inside an array element via slots[0].2',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Arrays require every element to share ONE type—and `(u16, char, bool)` IS a single homogeneous type! `slots[1].2` is `true`, so `!true` is `false`, assigned into `slots[0].2`. Destructuring `slots[0]` yields `(100, \'A\', false)` and prints `150-\'A\'-false`.',
    propertyTakeaway: 'Combining tuples inside arrays `[(u16, char, bool); N]` gives you homogeneous fixed-size tables with heterogeneous columns.',
    source: 'curated',
  },
];
