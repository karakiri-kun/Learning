import type { PredictQuestion } from '../../types/workbench.ts';

/**
 * Expanded self-contained Predict-rustc questions covering every atomic micro-skill
 * in Track 1: Scalars (Lessons 1–3, KC 1.1..3.3) and Compounds (Lessons 4–5, KC 4.1..5.3).
 */
export const SCALAR_EXPANSION_PREDICT: readonly PredictQuestion[] = [
  {
    id: 'pred-exp-l1-1-rebind-no-mut',
    microSkillId: 'kc-l1-1',
    title: 'Reassigning Immutable `bool` Without `let`',
    lessons: [1],
    skillFocus: 'mutability-shadowing',
    difficulty: 'standard',
    specRefs: ['§10.1.1'],
    code: `fn main() {
    let locked: bool = true;
    locked = false;
    println!("{locked}");
}`,
    prompt: 'What does `rustc` do when compiling this program?',
    choices: [
      { id: 'a', label: 'Compiles and prints: false', category: 'compiles' },
      { id: 'b', label: 'Compile error (E0384): cannot assign twice to immutable variable `locked`', category: 'compile-error' },
      { id: 'c', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'd', label: 'Runtime panic when overwriting `locked`', category: 'runtime-panic' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'compile-error',
    explanation: 'Bindings declared with `let` are immutable by default. Reassigning `locked = false;` without `mut` triggers compile-time error E0384.',
    propertyTakeaway: 'Plain `let` locks the binding; you need `let mut` to reassign in place or a second `let` to shadow.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l1-2-mut-double-flip',
    microSkillId: 'kc-l1-2',
    title: 'In-Place `let mut` Toggle Sequence',
    lessons: [1],
    skillFocus: 'mutability-shadowing',
    difficulty: 'standard',
    specRefs: ['§10.1.1'],
    code: `fn main() {
    let mut ready: bool = false;
    ready = !ready;
    ready = !ready;
    println!("{ready}");
}`,
    prompt: 'What does this program output?',
    choices: [
      { id: 'a', label: 'Compiles and prints: false', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'c', label: 'Compile error (E0384): cannot mutate `ready` twice', category: 'compile-error' },
      { id: 'd', label: 'Compile error (E0308): `!` cannot negate a mutable binding', category: 'compile-error' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: '`let mut ready` allows repeated in-place updates of the same `bool` type: `false -> true -> false`.',
    propertyTakeaway: '`let mut` permits any number of same-type reassignments in place.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l1-3-shadow-inner-immutable',
    microSkillId: 'kc-l1-3',
    title: 'Shadowing an Earlier `let mut` Locks Mutability',
    lessons: [1],
    skillFocus: 'mutability-shadowing',
    difficulty: 'edge-case',
    specRefs: ['§10.1.1'],
    code: `fn main() {
    let mut active: bool = true;
    let active: bool = !active;
    active = true;
    println!("{active}");
}`,
    prompt: 'Does `active` remain mutable after `let active = !active;`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'b', label: 'Compile error (E0384): the shadowing `let active` is immutable', category: 'compile-error' },
      { id: 'c', label: 'Compiles and prints: false', category: 'compiles' },
      { id: 'd', label: 'Compile error (E0308): cannot shadow a `mut` binding', category: 'compile-error' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'compile-error',
    explanation: 'Shadowing creates a brand-new binding with its own mutability. Because the second `let active` omits `mut`, `active = true;` fails with E0384.',
    propertyTakeaway: 'Shadowing a `let mut` variable with `let` makes the new binding immutable again.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l2-1-i16-u16-add',
    microSkillId: 'kc-l2-1',
    title: 'Adding Same-Width Signed and Unsigned Integers',
    lessons: [2],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'standard',
    specRefs: ['§10.1.2'],
    code: `fn main() {
    let delta: i16 = 10;
    let offset: u16 = 5;
    let total = delta + offset;
    println!("{total}");
}`,
    prompt: 'Both `i16` and `u16` are 16 bits wide. What does `rustc` do?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 15', category: 'compiles' },
      { id: 'b', label: 'Compile error (E0308): expected `i16`, found `u16`', category: 'compile-error' },
      { id: 'c', label: 'Compiles and promotes both operands to `i32`', category: 'compiles' },
      { id: 'd', label: 'Runtime panic due to signedness mismatch', category: 'runtime-panic' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'compile-error',
    explanation: 'Rust never implicitly converts between signed (`i16`) and unsigned (`u16`), even when both are 16 bits wide.',
    propertyTakeaway: 'Arithmetic requires identical width AND identical signedness; Rust never auto-promotes.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l2-2-i8-min-asymmetry',
    microSkillId: 'kc-l2-2',
    title: "Two's-Complement Asymmetry at `i8` Boundaries",
    lessons: [2],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'edge-case',
    specRefs: ['§10.1.2'],
    code: `fn main() {
    let low: i8 = -128;
    let high: i8 = 128;
    println!("{low} {high}");
}`,
    prompt: 'Which line causes `rustc` to reject this program?',
    choices: [
      { id: 'a', label: 'Compiles and prints: -128 128', category: 'compiles' },
      { id: 'b', label: 'Compile error: `128` is out of range for `i8` (`-128..=127`)', category: 'compile-error' },
      { id: 'c', label: 'Compile error: `-128` is out of range for `i8` (`-127..=127`)', category: 'compile-error' },
      { id: 'd', label: 'Compiles and wraps `high` to `-128`', category: 'compiles' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'compile-error',
    explanation: 'Because zero uses one non-negative bit pattern in two\'s complement, `i8` covers `-128..=127`. `-128` is valid, while `128` overflows `i8`.',
    propertyTakeaway: 'Signed n-bit integers reach `-2^(n-1)` on the negative side but stop at `2^(n-1) - 1` on the positive side.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l2-3-neg-int-div-trunc',
    microSkillId: 'kc-l2-3',
    title: 'Truncating Negative Integer Division Toward Zero',
    lessons: [2],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'edge-case',
    specRefs: ['§8.2.4'],
    code: `fn main() {
    let q: i32 = -7 / 2;
    let r: i32 = -7 % 2;
    println!("{q} {r}");
}`,
    prompt: 'What does `-7 / 2` and `-7 % 2` print in Rust?',
    choices: [
      { id: 'a', label: 'Compiles and prints: -3 -1', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: -4 1', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: -3 1', category: 'compiles' },
      { id: 'd', label: 'Runtime panic on negative remainder', category: 'runtime-panic' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Rust integer division truncates toward zero (`-3.5 -> -3`), and `%` computes the matching remainder with the sign of the dividend: `(-3)*2 + (-1) == -7`.',
    propertyTakeaway: 'Rust `/` truncates toward zero and `%` preserves the dividend sign.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l3-1-double-quote-char',
    microSkillId: 'kc-l3-1',
    title: 'Assigning a Single-Character String Literal to `char`',
    lessons: [3],
    skillFocus: 'unicode-scalars',
    difficulty: 'standard',
    specRefs: ['§10.1.3'],
    code: `fn main() {
    let grade: char = "A";
    println!("{grade}");
}`,
    prompt: 'What happens when `"A"` is assigned to a `char` binding?',
    choices: [
      { id: 'a', label: 'Compiles and prints: A', category: 'compiles' },
      { id: 'b', label: 'Compile error (E0308): expected `char`, found `&str`', category: 'compile-error' },
      { id: 'c', label: 'Compiles and prints: 65', category: 'compiles' },
      { id: 'd', label: 'Runtime panic converting UTF-8 slice to scalar', category: 'runtime-panic' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'compile-error',
    explanation: 'Double quotes always produce a string slice (`&str`), even for a single letter. A `char` literal requires single quotes: `\'A\'`.',
    propertyTakeaway: 'Use single quotes `\'A\'` for `char` (4-byte scalar) and double quotes `"A"` for `&str`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l3-2-unicode-escape-size',
    microSkillId: 'kc-l3-2',
    title: 'UTF-8 Encoded Length of ASCII vs Emoji `char` Scalars',
    lessons: [3],
    skillFocus: 'unicode-scalars',
    difficulty: 'standard',
    specRefs: ['§10.1.3'],
    code: `fn main() {
    let ascii: char = 'x';
    let crab: char = '\\u{1F980}';
    println!("{} {}", ascii.len_utf8(), crab.len_utf8());
}`,
    prompt: 'What UTF-8 byte lengths do `ascii.len_utf8()` and `crab.len_utf8()` print?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 1 4', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 4 4', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: 1 2', category: 'compiles' },
      { id: 'd', label: 'Compile error: `\\u{1F980}` exceeds 16-bit char width', category: 'compile-error' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Every `char` is stored in memory as 4 bytes, but its UTF-8 encoding takes 1 byte for ASCII `\'x\'` and 4 bytes for the emoji `\\u{1F980}`.',
    propertyTakeaway: 'A `char` is always 4 bytes in RAM, while `.len_utf8()` returns 1..=4 bytes depending on its Unicode code point.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l3-3-surrogate-escape-reject',
    microSkillId: 'kc-l3-3',
    title: 'UTF-16 Surrogate Code Point Escape in `char`',
    lessons: [3],
    skillFocus: 'unicode-scalars',
    difficulty: 'edge-case',
    specRefs: ['§10.1.3'],
    code: `fn main() {
    let bad: char = '\\u{D800}';
    println!("{bad}");
}`,
    prompt: 'Is `\\u{D800}` accepted as a valid Rust `char` literal?',
    choices: [
      { id: 'a', label: 'Compiles and prints the replacement glyph', category: 'compiles' },
      { id: 'b', label: 'Compile error: `0xD800..=0xDFFF` are surrogates, not Unicode Scalar Values', category: 'compile-error' },
      { id: 'c', label: 'Compiles and prints an empty space', category: 'compiles' },
      { id: 'd', label: 'Runtime panic when formatting `bad`', category: 'runtime-panic' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'compile-error',
    explanation: 'Rust `char` only permits Unicode Scalar Values: `U+0000..=U+D7FF` and `U+E000..=U+10FFFF`. Surrogates (`0xD800..=0xDFFF`) are rejected at compile time.',
    propertyTakeaway: '`char` excludes the UTF-16 surrogate hole `0xD800..=0xDFFF` at compile time.',
    source: 'curated',
  },
];

export const COMPOUND_EXPANSION_PREDICT: readonly PredictQuestion[] = [
  {
    id: 'pred-exp-l4-1-tuple-order-type',
    microSkillId: 'kc-l4-1',
    title: 'Tuple Field Order Defines Its Static Type',
    lessons: [4],
    skillFocus: 'tuple-shape-unit',
    difficulty: 'standard',
    specRefs: ['§10.1.4'],
    code: `fn main() {
    let mut pair: (u8, bool) = (7, true);
    pair = (false, 9);
    println!("{:?}", pair);
}`,
    prompt: 'Both tuples contain a `u8` and a `bool`. What happens?',
    choices: [
      { id: 'a', label: 'Compiles and prints: (false, 9)', category: 'compiles' },
      { id: 'b', label: 'Compile error (E0308): `(bool, u8)` is a different type from `(u8, bool)`', category: 'compile-error' },
      { id: 'c', label: 'Compiles and swaps fields back to `(9, false)`', category: 'compiles' },
      { id: 'd', label: 'Compile error (E0384): tuples cannot be mutable', category: 'compile-error' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'compile-error',
    explanation: 'Tuple identity depends on both arity and exact positional element types. `(u8, bool)` and `(bool, u8)` are incompatible types.',
    propertyTakeaway: 'Tuple types are strictly ordered: `(A, B) != (B, A)`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l4-2-singleton-parens',
    microSkillId: 'kc-l4-2',
    title: 'Parenthesized Expression vs 1-Element Tuple',
    lessons: [4],
    skillFocus: 'tuple-shape-unit',
    difficulty: 'edge-case',
    specRefs: ['§10.1.4'],
    code: `fn main() {
    let grouped = (42i32);
    let single = (42i32,);
    println!("{}", single.0 + grouped);
}`,
    prompt: 'How does `rustc` type `grouped` vs `single`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 84', category: 'compiles' },
      { id: 'b', label: 'Compile error: cannot add `i32` and `(i32,)`', category: 'compile-error' },
      { id: 'c', label: 'Compile error: trailing comma is illegal inside parentheses', category: 'compile-error' },
      { id: 'd', label: 'Compile error: `single.0` is out of bounds', category: 'compile-error' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: '`(42i32)` without a comma is just grouping parentheses with type `i32`, while `(42i32,)` is a 1-tuple whose `.0` field is `42i32`, so `42 + 42 == 84`.',
    propertyTakeaway: 'A 1-element tuple requires a trailing comma: `(x,)` has type `(T,)`, while `(x)` is just `T`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l4-3-unit-value',
    microSkillId: 'kc-l4-3',
    title: 'Destructuring Tuple Copies & Unit `()` Type',
    lessons: [4],
    skillFocus: 'tuple-shape-unit',
    difficulty: 'standard',
    specRefs: ['§10.1.4'],
    code: `fn main() {
    let record: (i32, bool, ()) = (10, true, ());
    let (mut score, _, unit_val) = record;
    score += 5;
    println!("{} {} {:?}", record.0, score, unit_val);
}`,
    prompt: 'Does mutating `score` change `record.0`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 10 15 ()', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 15 15 ()', category: 'compiles' },
      { id: 'c', label: 'Compile error: `record` is not declared `mut`', category: 'compile-error' },
      { id: 'd', label: 'Compile error: `()` cannot be stored inside a tuple', category: 'compile-error' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: 'Destructuring copies scalar `i32` into the new `mut score` binding, leaving `record.0` untouched at `10`, while `()` formats as `()`.',
    propertyTakeaway: 'Destructuring creates independent bindings; `mut` on a pattern binding does not require the source tuple to be `mut`.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l5-1-array-len-type',
    microSkillId: 'kc-l5-1',
    title: 'Array Length Is Part of Its Static Type',
    lessons: [5],
    skillFocus: 'array-types-bounds',
    difficulty: 'standard',
    specRefs: ['§10.1.5'],
    code: `fn main() {
    let mut readings: [i32; 3] = [10, 20, 30];
    readings = [10, 20];
    println!("{:?}", readings);
}`,
    prompt: 'What happens when assigning a 2-element array into a `[i32; 3]` variable?',
    choices: [
      { id: 'a', label: 'Compiles and pads the missing third slot with 0', category: 'compiles' },
      { id: 'b', label: 'Compile error (E0308): expected `[i32; 3]`, found `[i32; 2]`', category: 'compile-error' },
      { id: 'c', label: 'Compiles and shrinks `readings` to length 2', category: 'compiles' },
      { id: 'd', label: 'Runtime panic on array length mismatch', category: 'runtime-panic' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'compile-error',
    explanation: 'Fixed-size arrays encode their exact element count in the type `[T; N]`. `[i32; 2]` and `[i32; 3]` are distinct incompatible types.',
    propertyTakeaway: 'The length `N` is part of an array\'s static type `[T; N]` and cannot change.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l5-2-repeat-initializer',
    microSkillId: 'kc-l5-2',
    title: 'Array Repeat Syntax `[val; N]` vs 2-Element Literal',
    lessons: [5],
    skillFocus: 'array-types-bounds',
    difficulty: 'standard',
    specRefs: ['§10.1.5'],
    code: `fn main() {
    let a = [4u8; 3];
    let b = [4u8, 3];
    println!("{} {}", a.len(), b.len());
}`,
    prompt: 'What lengths do `a` and `b` have?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 3 2', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 4 2', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: 3 3', category: 'compiles' },
      { id: 'd', label: 'Compile error: semicolon is invalid inside brackets', category: 'compile-error' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation: '`[4u8; 3]` repeats the value `4u8` 3 times (`len == 3`), whereas `[4u8, 3]` is a 2-element list literal (`len == 2`).',
    propertyTakeaway: 'Semicolon `[v; N]` repeats `v` `N` times; comma `[a, b]` lists distinct elements.',
    source: 'curated',
  },
  {
    id: 'pred-exp-l5-3-i32-index-error',
    microSkillId: 'kc-l5-3',
    title: 'Indexing an Array with `i32` Instead of `usize`',
    lessons: [5],
    skillFocus: 'array-types-bounds',
    difficulty: 'edge-case',
    specRefs: ['§10.1.5'],
    code: `fn main() {
    let scores: [i32; 3] = [100, 200, 300];
    let idx: i32 = 1;
    println!("{}", scores[idx]);
}`,
    prompt: 'What does `rustc` say about `scores[idx]` when `idx` has type `i32`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 200', category: 'compiles' },
      { id: 'b', label: 'Compile error (E0277): slice indices must be `usize`, not `i32`', category: 'compile-error' },
      { id: 'c', label: 'Runtime panic because `i32` could be negative', category: 'runtime-panic' },
      { id: 'd', label: 'Compiles and prints: 100', category: 'compiles' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'compile-error',
    explanation: 'Rust strictly requires `usize` for array indexing. An explicit `i32` variable is rejected at compile time with E0277.',
    propertyTakeaway: 'Array indices must always be `usize`, never signed or fixed-width integers like `i32`.',
    source: 'curated',
  },
];
