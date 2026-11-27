import type {
  DrillDifficulty,
  DrillSkillFocus,
  PredictQuestion,
} from '../types/workbench';

export const SKILL_FOCUS_META: Record<
  DrillSkillFocus,
  { label: string; shortLabel: string; description: string; lessons: readonly number[] }
> = {
  auto: {
    label: 'Auto (Weak Spots)',
    shortLabel: 'Auto',
    description: 'Adapts automatically to your recent rustc errors and missed properties.',
    lessons: [1, 2, 3, 4, 5, 6, 7, 8],
  },
  'mutability-shadowing': {
    label: 'Mutability & Shadowing',
    shortLabel: 'Mut & Shadow',
    description: 'let vs let mut, shadowing across types, and copy-on-destructure locks.',
    lessons: [1, 2, 4],
  },
  'numeric-overflow-casts': {
    label: 'Numeric Overflow & Casts',
    shortLabel: 'Overflow & Casts',
    description: 'Literal bounds, debug arithmetic panics, mixed widths, and explicit as casts.',
    lessons: [1, 2, 6],
  },
  'unicode-scalars': {
    label: 'Unicode Scalar Rules',
    shortLabel: 'Unicode char',
    description: '4-byte UTF-32 scalars, surrogate rejection (0xD800..=0xDFFF), and char casts.',
    lessons: [3, 6],
  },
  'tuple-shape-unit': {
    label: 'Tuple Shape & Unit ()',
    shortLabel: 'Tuples & ()',
    description: '1-tuple trailing commas, unit (), nested dot indexing, and arity mismatches.',
    lessons: [4, 7],
  },
  'array-types-bounds': {
    label: 'Array Types & Bounds',
    shortLabel: 'Arrays & Bounds',
    description: '[T; N] compile-time length identity, repeat vs literal syntax, and runtime panics.',
    lessons: [5],
  },
  'operators-precedence-logic': {
    label: 'Comparisons & Logical Precedence',
    shortLabel: 'Comparisons & Logic',
    description:
      'Comparison operators (==, !=, <, >, <=, >=, §8.2.8), chained-comparison prohibition, logical precedence (! > && > ||, §8.2.9), and boolean XOR (^).',
    lessons: [1, 7, 8],
  },
  'compound-nesting': {
    label: 'Compound Nesting (Multi-Lesson)',
    shortLabel: 'Compound Mix',
    description: 'Combining bool, numbers, char, tuples, and arrays inside nested structures.',
    lessons: [1, 2, 3, 4, 5, 6, 7, 8],
  },
};

export const DIFFICULTY_META: Record<
  DrillDifficulty,
  { label: string; shortLabel: string; description: string }
> = {
  standard: {
    label: 'Standard',
    shortLabel: 'Standard',
    description: 'Core Rust Reference rules with clean, unambiguous cases.',
  },
  'edge-case': {
    label: 'Tricky Edge Case',
    shortLabel: 'Edge Case',
    description: 'Non-trivial corner cases where intuition from other languages misleads.',
  },
  'spec-deep-dive': {
    label: 'Spec Deep-Dive',
    shortLabel: 'Deep-Dive',
    description: 'Multi-lesson interactions and subtle compile-time vs runtime guarantees.',
  },
};

/**
 * 22 spec-locked, non-trivial Predict-rustc mastery questions derived directly from
 * Rust Reference Ch. 8 & 10 (§10.1.1, §10.1.2, §10.1.3, §10.1.6, §10.1.7, §8.2.1, §8.2.4, §8.2.8, §8.2.9, §8.2.15).
 * Every snippet stays 100% inside beginner-approved syntax (zero Vec, &str, loops, or generics).
 */
export const MASTERY_PREDICT_BANK: PredictQuestion[] = [
  {
    id: 'pred-shadow-type-change',
    title: 'Shadowing Across Different Types',
    lessons: [1, 2],
    skillFocus: 'mutability-shadowing',
    difficulty: 'edge-case',
    specRefs: ['§10.1.1', '§10.1.2'],
    code: `fn main() {
    let status: u8 = 1;
    let status: bool = status == 1;
    println!("{:?}", status);
}`,
    prompt: 'What happens when rustc compiles and runs this program?',
    choices: [
      { id: 'a', label: 'Compiles and prints: true', category: 'compiles' },
      {
        id: 'b',
        label: 'Compile error (E0308): cannot change variable type from u8 to bool',
        category: 'compile-error',
      },
      {
        id: 'c',
        label: 'Compile error (E0384): cannot reassign immutable variable status',
        category: 'compile-error',
      },
      { id: 'd', label: 'Compiles and prints: 1', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'A second `let` creates a brand-new binding that shadows the previous `status`. Because it is a fresh binding rather than mutating the old slot, changing its type from `u8` to `bool` is completely valid—and `status == 1` evaluates using the earlier `u8` before shadowing takes effect.',
    propertyTakeaway: '`let` shadowing creates a new binding and can change type; `let mut` only mutates values of the same type.',
    source: 'curated',
  },
  {
    id: 'pred-bool-cast-chain',
    title: 'Casting bool to u8 vs Integer to bool',
    lessons: [1, 2, 6],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'edge-case',
    specRefs: ['§10.1.1', '§10.1.2', '§8.2.15'],
    code: `fn main() {
    let a: u8 = true as u8;
    let b: u8 = false as u8;
    println!("{:?}", a + a + b);
}`,
    prompt: 'Does explicit `as u8` work on `bool`, and what does it print?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 2', category: 'compiles' },
      {
        id: 'b',
        label: 'Compile error: bool can never be cast to an integer with `as`',
        category: 'compile-error',
      },
      { id: 'c', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'd', label: 'Runtime panic: invalid boolean conversion', category: 'runtime-panic' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Rust Reference §10.1.1 guarantees `false` has numeric representation `0` and `true` has `1`, so `bool as u8` is a legal explicit cast (`1 + 1 + 0 = 2`). Note the asymmetry: the reverse cast (`1 as bool`) is rejected at compile time.',
    propertyTakeaway: '`bool as integer` is allowed (`false -> 0`, `true -> 1`), but `integer as bool` is forbidden.',
    source: 'curated',
  },
  {
    id: 'pred-u8-debug-runtime-panic',
    title: 'Runtime Variable Overflow vs Literal Overflow',
    lessons: [2],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'spec-deep-dive',
    specRefs: ['§10.1.2'],
    code: `fn main() {
    let mut counter: u8 = 250;
    counter += 10;
    println!("{:?}", counter);
}`,
    prompt: 'In standard debug mode (like this workbench), what happens?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 4 (silent wraparound)', category: 'compiles' },
      {
        id: 'b',
        label: 'Compiles, then panics at runtime: attempt to add with overflow',
        category: 'runtime-panic',
      },
      {
        id: 'c',
        label: 'Compile error: integer literal out of range for u8',
        category: 'compile-error',
      },
      { id: 'd', label: 'Compiles and prints: 255 (saturating clamp)', category: 'compiles' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'runtime-panic',
    explanation:
      'Both `250` and `10` individually fit inside `u8` (`0..=255`), so the literals pass type-checking and compilation succeeds. At runtime in debug mode, `250u8 + 10u8` exceeds `255` and triggers an explicit overflow panic instead of silently wrapping.',
    propertyTakeaway: 'Out-of-range literals fail at compile time, while mutable arithmetic overflow panics at runtime in debug builds.',
    source: 'curated',
  },
  {
    id: 'pred-mixed-width-int',
    title: 'Adding u8 and u16 Without a Cast',
    lessons: [2],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'standard',
    specRefs: ['§10.1.2'],
    code: `fn main() {
    let small: u8 = 5;
    let wide: u16 = 20;
    let total: u16 = small + wide;
    println!("{:?}", total);
}`,
    prompt: 'Will Rust automatically widen `u8` to `u16` here?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 25', category: 'compiles' },
      {
        id: 'b',
        label: 'Compile error (E0308): mismatched types (expected u8, found u16)',
        category: 'compile-error',
      },
      { id: 'c', label: 'Runtime panic: incompatible integer widths', category: 'runtime-panic' },
      { id: 'd', label: 'Compiles and prints: 25u16', category: 'compiles' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'compile-error',
    explanation:
      'Rust performs zero implicit numeric widening—even from `u8` to `u16` where no data could ever be lost. Both sides of `+` must share the exact same numeric type (`small as u16 + wide`).',
    propertyTakeaway: 'Rust never implicitly widens or coerces integers across bit widths (`u8` + `u16` is always E0308).',
    source: 'curated',
  },
  {
    id: 'pred-i8-min-negation',
    title: 'Negating i8::MIN (-128) Boundary Trap',
    lessons: [2],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'spec-deep-dive',
    specRefs: ['§10.1.2'],
    code: `fn main() {
    let mut lowest: i8 = -128;
    lowest = -lowest;
    println!("{:?}", lowest);
}`,
    prompt: 'Two’s-complement `i8` spans `-128..=127`. What happens on `-lowest`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: 128', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: 127', category: 'compiles' },
      {
        id: 'c',
        label: 'Compiles, then panics at runtime: attempt to negate with overflow',
        category: 'runtime-panic',
      },
      {
        id: 'd',
        label: 'Compile error: -128 does not fit in i8',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'c',
    expectedOutcome: 'runtime-panic',
    explanation:
      '`-128` is a valid `i8`, but its mathematical negation `+128` exceeds `i8`’s maximum (`127`). Because `lowest` is mutable, rustc compiles the negation and debug-mode overflow checking catches it with a runtime panic.',
    propertyTakeaway: 'Signed two’s-complement ranges are asymmetric (`-128..=127`), so negating the minimum value overflows.',
    source: 'curated',
  },
  {
    id: 'pred-float-trunc-cast',
    title: 'Negative Float Cast to Integer via `as`',
    lessons: [2, 6],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'edge-case',
    specRefs: ['§10.1.2', '§8.2.15'],
    code: `fn main() {
    let temp: f64 = -3.9;
    let rounded: i32 = temp as i32;
    println!("{:?}", rounded);
}`,
    prompt: 'Does `as i32` round `-3.9` to `-4`, or truncate toward zero?',
    choices: [
      { id: 'a', label: 'Compiles and prints: -3 (truncates toward zero)', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: -4 (rounds to nearest)', category: 'compiles' },
      {
        id: 'c',
        label: 'Compile error: cannot cast f64 to i32',
        category: 'compile-error',
      },
      { id: 'd', label: 'Runtime panic: fractional precision loss', category: 'runtime-panic' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Casting a float to an integer with `as` always truncates the fractional part toward zero—never rounding to nearest or floor. So `-3.9 as i32` becomes `-3`.',
    propertyTakeaway: 'Float-to-integer `as` casts truncate toward zero (`-3.9 -> -3`, `3.9 -> 3`), never round.',
    source: 'curated',
  },
  {
    id: 'pred-char-surrogate-escape',
    title: 'UTF-16 Surrogate Code Point in char Literal',
    lessons: [3],
    skillFocus: 'unicode-scalars',
    difficulty: 'edge-case',
    specRefs: ['§10.1.3', '§8.2.1'],
    code: `fn main() {
    let sym: char = '\\u{D800}';
    println!("{:?}", sym);
}`,
    prompt: '`0xD800` is below `0x10FFFF`. Does rustc accept `\\u{D800}` as a `char`?',
    choices: [
      {
        id: 'a',
        label: 'Compile error: invalid unicode character escape (surrogate range)',
        category: 'compile-error',
      },
      { id: 'b', label: 'Compiles and prints the replacement glyph', category: 'compiles' },
      { id: 'c', label: 'Compiles, then panics at runtime when printed', category: 'runtime-panic' },
      { id: 'd', label: 'Compiles and prints: \'\\u{d800}\'', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compile-error',
    explanation:
      'A Rust `char` is a Unicode Scalar Value: `0x0000..=0xD7FF` or `0xE000..=0x10FFFF`. The gap `0xD800..=0xDFFF` is reserved for UTF-16 surrogates, so rustc rejects `\\u{D800}` at compile time.',
    propertyTakeaway: 'Rust `char` forbids UTF-16 surrogate code points (`0xD800..=0xDFFF`) at compile time.',
    source: 'curated',
  },
  {
    id: 'pred-char-to-u32-and-u8',
    title: 'Casting an Emoji `char` to `u32` vs `u8`',
    lessons: [2, 3, 6],
    skillFocus: 'unicode-scalars',
    difficulty: 'spec-deep-dive',
    specRefs: ['§10.1.3', '§10.1.2', '§8.2.15'],
    code: `fn main() {
    let crab: char = '🦀';
    let code_u32: u32 = crab as u32;
    let low_byte: u8 = crab as u8;
    println!(
        "{:?}, {:?}",
        code_u32 == 0x1F980,
        low_byte
    );
}`,
    prompt: 'What happens when casting a 4-byte emoji `char` to `u32` and `u8`?',
    choices: [
      {
        id: 'a',
        label: 'Compiles and prints: true, 128 (0x80 low byte)',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compile error: cannot cast multi-byte char to u8',
        category: 'compile-error',
      },
      {
        id: 'c',
        label: 'Runtime panic: Unicode scalar overflows u8',
        category: 'runtime-panic',
      },
      { id: 'd', label: 'Compiles and prints: false, 255', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Every `char` is stored as a 32-bit Unicode Scalar Value (`0x1F980` for `🦀`). Casting `char as u8` is allowed by `as` and truncates to the lowest 8 bits (`0x80` = `128`). Wait—beware: `as` casts silently truncate without panicking!',
    propertyTakeaway: '`char as u32` preserves the full scalar value, while `char as u8` silently truncates to the low 8 bits.',
    source: 'curated',
  },
  {
    id: 'pred-char-u8-as-char',
    title: 'Converting an Integer Back into `char` with `as`',
    lessons: [2, 3, 6],
    skillFocus: 'unicode-scalars',
    difficulty: 'edge-case',
    specRefs: ['§10.1.3', '§10.1.2', '§8.2.15'],
    code: `fn main() {
    let letter: char = 65u8 as char;
    let wide: char = 65u32 as char;
    println!("{:?} {:?}", letter, wide);
}`,
    prompt: 'Why does rustc treat `u8 as char` differently from `u32 as char`?',
    choices: [
      { id: 'a', label: 'Compiles and prints: \'A\' \'A\'', category: 'compiles' },
      {
        id: 'b',
        label: 'Compile error (E0604): only u8 can be cast as char, not u32',
        category: 'compile-error',
      },
      {
        id: 'c',
        label: 'Compile error: neither u8 nor u32 can be cast to char',
        category: 'compile-error',
      },
      { id: 'd', label: 'Runtime panic on u32 as char', category: 'runtime-panic' },
    ],
    correctChoiceId: 'b',
    expectedOutcome: 'compile-error',
    explanation:
      'Every `u8` (`0..=255`) is guaranteed to be a valid Unicode scalar value, so `u8 as char` is always safe and allowed. A `u32` could hold an illegal surrogate (`0xD800`) or value `> 0x10FFFF`, so `u32 as char` is rejected at compile time (E0604).',
    propertyTakeaway: 'Only `u8 as char` is valid with `as`, because all 256 `u8` values are valid Unicode scalars while arbitrary `u32` values are not.',
    source: 'curated',
  },
  {
    id: 'pred-1-tuple-comma',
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
    title: 'Compile-Time Constant Bounds vs Runtime Variable Bounds',
    lessons: [2, 5],
    skillFocus: 'array-types-bounds',
    difficulty: 'spec-deep-dive',
    specRefs: ['§10.1.7'],
    code: `fn main() {
    let temps: [i16; 3] = [18, 21, 19];
    let mut slot: usize = 1;
    slot += 2;
    println!("{:?}", temps[slot]);
}`,
    prompt: 'Notice `slot` becomes `3` for a 3-item array. Compile error or runtime panic?',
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
      'A literal like `temps[3]` is caught at compile time, but because `slot` is a mutable runtime variable (`1 + 2 = 3`), rustc compiles the program and inserts a bounds check that safely panics at runtime instead of reading invalid memory.',
    propertyTakeaway: 'Constant out-of-bounds indices fail to compile; dynamic out-of-bounds `usize` indices panic safely at runtime.',
    source: 'curated',
  },
  {
    id: 'pred-compound-array-of-tuples',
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
  {
    id: 'pred-cast-int-as-bool-forbidden',
    title: 'Forbidden `1u8 as bool` Cast vs `bool as u8`',
    lessons: [1, 2, 6],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'standard',
    specRefs: ['§8.2.15', '§10.1.1'],
    code: `fn main() {
    let bit: u8 = true as u8;
    let flag: bool = bit as bool;
    println!("{:?}", flag);
}`,
    prompt: 'What happens when rustc compiles `true as u8` followed by `bit as bool`?',
    choices: [
      {
        id: 'a',
        label: 'Compile error (E0054): cannot cast `u8` as `bool` (must use `bit != 0` instead)',
        category: 'compile-error',
      },
      {
        id: 'b',
        label: 'Compiles and prints: true',
        category: 'compiles',
      },
      {
        id: 'c',
        label: 'Compile error: cannot cast `bool` as `u8` on line 2',
        category: 'compile-error',
      },
      {
        id: 'd',
        label: 'Runtime panic when converting integer 1 into a bool',
        category: 'runtime-panic',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compile-error',
    explanation:
      'In Rust Reference §8.2.15, casting a `bool` to an integer (`true as u8` -> `1`) is allowed, but casting ANY type to `bool` (`bit as bool`) is forbidden (`E0054`) and `rustc` suggests writing `bit != 0` instead.',
    propertyTakeaway: '`bool as u8` is valid (`0` or `1`), but `int as bool` is forbidden in Rust (`E0054`); compare with `!= 0` instead.',
    source: 'curated',
  },
  {
    id: 'pred-op-chained-comparison',
    title: 'Chained Comparisons `10 < temp < 30` in Rust',
    lessons: [1, 2, 7, 8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'standard',
    specRefs: ['§8.2.8', '§10.1.1'],
    code: `fn main() {
    let temp: i32 = 20;
    let in_range: bool = 10 < temp < 30;
    println!("{:?}", in_range);
}`,
    prompt: 'What happens when rustc compiles `10 < temp < 30`?',
    choices: [
      {
        id: 'a',
        label: 'Compile error: comparison operators cannot be chained (use 10 < temp && temp < 30)',
        category: 'compile-error',
      },
      { id: 'b', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: false', category: 'compiles' },
      {
        id: 'd',
        label: 'Runtime panic when comparing a bool against 30',
        category: 'runtime-panic',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compile-error',
    explanation:
      'In Rust Reference §8.2.8, comparison operators (`<`, `>`, `<=`, `>=`, `==`, `!=`) do not chain. Because `10 < temp` immediately produces a `bool`, chaining `< 30` is rejected by the parser with a helpful hint to write `10 < temp && temp < 30`.',
    propertyTakeaway: 'Comparison operators cannot be chained in Rust; always join two comparisons with `&&`.',
    source: 'curated',
  },
  {
    id: 'pred-op-precedence-and-or',
    title: 'Logical Operator Precedence: `||` vs `&&` and `!`',
    lessons: [1, 8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'edge-case',
    specRefs: ['§8.2.4', '§8.2.9'],
    code: `fn main() {
    let a: bool = true;
    let b: bool = false;
    let c: bool = true;
    let result: bool = a || b && !c;
    println!("{:?}", result);
}`,
    prompt: 'Without parentheses around `||` and `&&`, how does rustc group `a || b && !c`?',
    choices: [
      {
        id: 'a',
        label: 'Compiles and prints: true (parsed as a || (b && (!c)))',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compiles and prints: false (parsed left-to-right as (a || b) && (!c))',
        category: 'compiles',
      },
      {
        id: 'c',
        label: 'Compile error: mixing || and && without parentheses is forbidden',
        category: 'compile-error',
      },
      { id: 'd', label: 'Runtime panic during short-circuit evaluation', category: 'runtime-panic' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'In Rust Reference §8.2.9, prefix `!` has the highest logical precedence, followed by `&&`, and finally `||`. Therefore `a || b && !c` parses as `a || (b && (!c))`. Since `a` is `true`, `||` short-circuits immediately and evaluates to `true`.',
    propertyTakeaway: 'Logical precedence is `!` first, then `&&`, then `||` (`a || b && c` means `a || (b && c)`).',
    source: 'curated',
  },
  {
    id: 'pred-op-tuple-char-ordering',
    title: 'Lexicographical Tuple Comparison & `char` Ordering',
    lessons: [2, 3, 4, 7],
    skillFocus: 'compound-nesting',
    difficulty: 'spec-deep-dive',
    specRefs: ['§8.2.8', '§10.1.3', '§10.1.6'],
    code: `fn main() {
    let left: (u8, char) = (2, 'Z');
    let right: (u8, char) = (2, 'a');
    println!(
        "{:?}, {:?}",
        left < right,
        'Z' < 'a'
    );
}`,
    prompt: 'How does `<` compare two `(u8, char)` tuples when their first slots are equal?',
    choices: [
      {
        id: 'a',
        label: 'Compiles and prints: true, true (compares slot .0 first, then slot .1 where uppercase Z < lowercase a)',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compiles and prints: false, false',
        category: 'compiles',
      },
      {
        id: 'c',
        label: 'Compile error: < cannot be used on tuples or char values',
        category: 'compile-error',
      },
      {
        id: 'd',
        label: 'Compile error (E0308): cannot compare u8 and char inside the same tuple',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Same-type tuples compare lexicographically (slot `.0` first, then slot `.1` if `.0` ties). Since both `.0` slots are `2`, Rust compares `\'Z\' < \'a\'` by Unicode scalar value (`0x5A < 0x61`), which is `true`.',
    propertyTakeaway: 'Tuples and arrays of the same type compare element-by-element from left to right, and `char` compares by Unicode code point (`\'A\'..\'Z\' < \'a\'..\'z\'`).',
    source: 'curated',
  },
  {
    id: 'pred-op-boolean-xor-vs-not-equal',
    title: 'Boolean Exclusive OR (`^`) vs Inequality (`!=`)',
    lessons: [1, 7, 8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'standard',
    specRefs: ['§8.2.4', '§8.2.8'],
    code: `fn main() {
    let primary_on: bool = true;
    let backup_on: bool = true;
    let exactly_one: bool =
        primary_on ^ backup_on;
    let different: bool =
        primary_on != backup_on;
    println!(
        "{:?}, {:?}",
        exactly_one,
        different
    );
}`,
    prompt: 'What do `primary_on ^ backup_on` and `primary_on != backup_on` evaluate to when both booleans are `true`?',
    choices: [
      {
        id: 'a',
        label: 'Compiles and prints: false, false',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compiles and prints: true, false',
        category: 'compiles',
      },
      {
        id: 'c',
        label: 'Compile error (E0369): ^ (XOR) only works on integers, not bool',
        category: 'compile-error',
      },
      {
        id: 'd',
        label: 'Compiles and prints: 0, false',
        category: 'compiles',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'In Rust Reference §8.2.4, the `^` (XOR) operator is defined on `bool` as well as integers. On booleans, `a ^ b` evaluates to `true` only when `a` and `b` differ—giving the exact same truth table as `a != b` (§8.2.8). Since both are `true`, both expressions evaluate to `false`.',
    propertyTakeaway: 'On `bool` operands, `a ^ b` (boolean XOR) is valid Rust and returns `true` only when the two booleans differ (`a != b`).',
    source: 'curated',
  },
  {
    id: 'pred-bool-immutable-reassign',
    title: 'Reassigning an Immutable `bool` Binding Without `mut`',
    lessons: [1],
    skillFocus: 'mutability-shadowing',
    difficulty: 'standard',
    specRefs: ['§10.1.1'],
    code: `fn main() {
    let active: bool = true;
    active = false;
    println!("{:?}", active);
}`,
    prompt: 'What does rustc do when `active` is reassigned without `let mut`?',
    choices: [
      {
        id: 'a',
        label: 'Compile error (E0384): cannot assign twice to immutable variable `active`',
        category: 'compile-error',
      },
      { id: 'b', label: 'Compiles and prints: false', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: true', category: 'compiles' },
      {
        id: 'd',
        label: 'Runtime panic: attempted to mutate a read-only bool',
        category: 'runtime-panic',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compile-error',
    explanation:
      'All `let` bindings in Rust are immutable by default. Reassigning `active = false;` without declaring `let mut active` fails at compile time with `E0384`.',
    propertyTakeaway: 'Every `let` binding is immutable by default—add `mut` to reassign in place, or use a second `let` to shadow.',
    source: 'curated',
  },
  {
    id: 'pred-bool-double-negation',
    title: 'Double Logical Negation `!!flag` on `bool`',
    lessons: [1],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'standard',
    specRefs: ['§10.1.1', '§8.2.4'],
    code: `fn main() {
    let flag: bool = true;
    let inverted: bool = !flag;
    let restored: bool = !!flag;
    println!(
        "{:?}, {:?}",
        inverted,
        restored
    );
}`,
    prompt: 'Is prefix `!!flag` valid Rust syntax, and what does it print?',
    choices: [
      { id: 'a', label: 'Compiles and prints: false, true', category: 'compiles' },
      { id: 'b', label: 'Compiles and prints: true, false', category: 'compiles' },
      {
        id: 'c',
        label: 'Compile error: `!!` is not a valid operator in Rust',
        category: 'compile-error',
      },
      { id: 'd', label: 'Compiles and prints: 0, 1', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Prefix `!` is a unary operator that flips a `bool` (`!true` -> `false`). Applying `!` twice evaluates `!(!flag)` right-to-left, restoring `true`.',
    propertyTakeaway: 'Unary `!` flips `bool` values and can be nested (`!!flag` parses as `!(!flag)`).',
    source: 'curated',
  },
  {
    id: 'pred-char-double-quotes-error',
    title: 'Single Quotes `\'R\'` vs Double Quotes `"R"` for `char`',
    lessons: [3],
    skillFocus: 'unicode-scalars',
    difficulty: 'standard',
    specRefs: ['§10.1.3'],
    code: `fn main() {
    let initial: char = "R";
    println!("{:?}", initial);
}`,
    prompt: 'Does rustc accept `"R"` as a `char` literal because it has only one character?',
    choices: [
      {
        id: 'a',
        label: 'Compile error (E0308): expected `char`, found `&str` (double quotes make a string, not a char)',
        category: 'compile-error',
      },
      { id: 'b', label: "Compiles and prints: 'R'", category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: "R"', category: 'compiles' },
      {
        id: 'd',
        label: 'Runtime panic: string cannot be narrowed to a single scalar',
        category: 'runtime-panic',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compile-error',
    explanation:
      'In Rust, single quotes (`\'R\'`) always denote a 4-byte Unicode scalar `char`, whereas double quotes (`"R"`) always produce a string literal (`&str`), even when only one character is inside.',
    propertyTakeaway: '`char` literals strictly use single quotes (`\'R\'`); double quotes (`"R"`) are always string slices (`&str`).',
    source: 'curated',
  },
  {
    id: 'pred-tuple-arity-mismatch',
    title: 'Destructuring a 2-Tuple into 3 Bindings',
    lessons: [4],
    skillFocus: 'tuple-shape-unit',
    difficulty: 'standard',
    specRefs: ['§10.1.6'],
    code: `fn main() {
    let pair = (true, 'A');
    let (flag, letter, extra) = pair;
    println!(
        "{:?} {:?} {:?}",
        flag,
        letter,
        extra
    );
}`,
    prompt: 'What happens when a destructuring pattern has more bindings than tuple elements?',
    choices: [
      {
        id: 'a',
        label: 'Compile error (E0308): expected a tuple with 2 elements, found one with 3 elements',
        category: 'compile-error',
      },
      { id: 'b', label: "Compiles and sets `extra` to ()", category: 'compiles' },
      { id: 'c', label: "Compiles and prints: true 'A' false", category: 'compiles' },
      { id: 'd', label: 'Runtime panic: tuple index 2 out of bounds', category: 'runtime-panic' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compile-error',
    explanation:
      'Tuple arity (element count) is part of the static type. Destructuring a 2-tuple `(bool, char)` requires a pattern with exactly 2 slots—mismatched counts are rejected at compile time.',
    propertyTakeaway: 'Tuple destructuring patterns must match the exact arity (length) of the tuple type at compile time.',
    source: 'curated',
  },
  {
    id: 'pred-cast-narrowing-truncation',
    title: 'Narrowing Cast `300u16 as u8`: Wrap/Truncate or Panic?',
    lessons: [6],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'edge-case',
    specRefs: ['§8.2.15'],
    code: `fn main() {
    let big: u16 = 300;
    let small: u8 = big as u8;
    println!("{:?}", small);
}`,
    prompt: '`300` exceeds `u8::MAX` (`255`). What does `big as u8` do in debug mode?',
    choices: [
      {
        id: 'a',
        label: 'Compiles and prints: 44 (silently keeps the low 8 bits: 300 - 256)',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compiles, then panics at runtime: cast overflow in debug mode',
        category: 'runtime-panic',
      },
      {
        id: 'c',
        label: 'Compiles and prints: 255 (clamps to u8::MAX)',
        category: 'compiles',
      },
      {
        id: 'd',
        label: 'Compile error: cannot narrow u16 to u8 with `as`',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Unlike `+` arithmetic in debug mode, Rust Reference §8.2.15 specifies that integer-to-integer narrowing `as` casts ALWAYS truncate the upper bits without panicking (`300 & 0xFF = 44`).',
    propertyTakeaway: 'Narrowing integer `as` casts (`u16 as u8`) silently truncate high bits (`mod 256`) and never panic, even in debug builds.',
    source: 'curated',
  },
  {
    id: 'pred-comp-mixed-int-types',
    title: 'Comparing `i32` and `u32` with `==`',
    lessons: [7],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'standard',
    specRefs: ['§8.2.8'],
    code: `fn main() {
    let a: i32 = 10;
    let b: u32 = 10;
    println!("{:?}", a == b);
}`,
    prompt: 'Both `a` and `b` hold `10`. Does `a == b` compile in Rust?',
    choices: [
      {
        id: 'a',
        label: 'Compile error (E0308): expected `i32`, found `u32` (comparison operands must have identical types)',
        category: 'compile-error',
      },
      { id: 'b', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'c', label: 'Compiles and prints: false', category: 'compiles' },
      { id: 'd', label: 'Runtime panic: signed/unsigned comparison mismatch', category: 'runtime-panic' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compile-error',
    explanation:
      'Rust Reference §8.2.8 requires both sides of `==`, `!=`, `<`, `>`, `<=`, and `>=` to have the exact same type. Comparing `i32` with `u32` requires an explicit cast first.',
    propertyTakeaway: 'Comparison operators (`==`, `<`, etc.) never implicitly coerce between different numeric types like `i32` and `u32`.',
    source: 'curated',
  },
  {
    id: 'pred-logic-short-circuit-safe',
    title: 'Short-Circuiting `&&` Guarding Division by Zero',
    lessons: [8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'edge-case',
    specRefs: ['§8.2.9'],
    code: `fn main() {
    let divisor: i32 = 0;
    let ok: bool = divisor != 0
        && (10 / divisor) > 1;
    println!("{:?}", ok);
}`,
    prompt: '`divisor` is `0`, which would panic in `10 / divisor`. What happens here?',
    choices: [
      {
        id: 'a',
        label: 'Compiles and prints: false (`&&` short-circuits before evaluating `10 / divisor`)',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compiles, then panics at runtime: attempt to divide by zero',
        category: 'runtime-panic',
      },
      {
        id: 'c',
        label: 'Compile error: unconditional division by zero',
        category: 'compile-error',
      },
      { id: 'd', label: 'Compiles and prints: true', category: 'compiles' },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'In Rust Reference §8.2.9, `&&` is a lazy (short-circuiting) operator: because the left operand `divisor != 0` evaluates to `false`, Rust skips the right operand `(10 / divisor) > 1` entirely, avoiding the division-by-zero panic.',
    propertyTakeaway: '`&&` skips its right-hand side when the left is `false`, and `||` skips its right-hand side when the left is `true`.',
    source: 'curated',
  },
];


