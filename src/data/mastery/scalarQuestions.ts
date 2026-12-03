import type { PredictQuestion } from '../../types/workbench.ts';

export const SCALAR_PREDICT_QUESTIONS: PredictQuestion[] = [
  {
    id: 'pred-shadow-type-change',
    microSkillId: 'kc-l1-2',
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
    microSkillId: 'kc-l6-3',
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
    microSkillId: 'kc-l2-2',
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
    microSkillId: 'kc-l2-1',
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
    microSkillId: 'kc-l2-2',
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
    microSkillId: 'kc-l6-2',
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
    microSkillId: 'kc-l3-3',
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
    microSkillId: 'kc-l3-3',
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
    microSkillId: 'kc-l6-3',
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
    id: 'pred-bool-shadowing-no-mut',
    microSkillId: 'kc-l1-2',
    title: 'Shadowing an Immutable `bool` with a Second `let`',
    lessons: [1],
    skillFocus: 'mutability-shadowing',
    difficulty: 'standard',
    specRefs: ['§10.1.1'],
    code: `fn main() {
    let armed: bool = false;
    let armed: bool = !armed;
    println!("{:?}", armed);
}`,
    prompt: '`armed` is declared without `mut`, then a second `let armed` uses `!armed`. What happens?',
    choices: [
      {
        id: 'a',
        label: 'Compiles and prints: true (`let armed` creates a fresh binding that shadows the previous one)',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compile error (E0384): cannot assign twice to immutable variable `armed`',
        category: 'compile-error',
      },
      {
        id: 'c',
        label: 'Compile error: variable `armed` cannot reference itself in its own `let` initializer',
        category: 'compile-error',
      },
      {
        id: 'd',
        label: 'Compiles and prints: false',
        category: 'compiles',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'Unlike bare reassignment (`armed = !armed;`), writing `let armed: bool = !armed;` introduces a brand-new binding that reads the old `armed` (`false`), negates it to `true`, and shadows the old name in scope without requiring `mut`.',
    propertyTakeaway: 'Shadowing with a new `let` creates a fresh binding and works even when the prior binding was immutable.',
    source: 'curated',
  },
  {
    id: 'pred-char-null-vs-ascii-zero',
    microSkillId: 'kc-l3-2',
    title: 'Null Escape `\'\\0\'` vs Digit Character `\'0\'`',
    lessons: [2, 3],
    skillFocus: 'unicode-scalars',
    difficulty: 'standard',
    specRefs: ['§10.1.3', '§8.2.1'],
    code: `fn main() {
    let null_ch: char = '\\0';
    let zero_ch: char = '0';
    println!("{:?}", null_ch == zero_ch);
}`,
    prompt: 'Do the character literals `\'\\0\'` and `\'0\'` represent the same Unicode scalar value?',
    choices: [
      {
        id: 'a',
        label: 'Compiles and prints: false (`\'\\0\'` is U+0000 while ASCII digit `\'0\'` is U+0030 = 48)',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compiles and prints: true (both represent the numeric zero character)',
        category: 'compiles',
      },
      {
        id: 'c',
        label: 'Compile error: `\'\\0\'` is a C null terminator and is not permitted in Rust `char`',
        category: 'compile-error',
      },
      {
        id: 'd',
        label: 'Compile error (E0308): cannot compare escaped and unescaped `char` literals',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'In Rust Reference §8.2.1, `\'\\0\'` is a valid `char` escape for Unicode scalar `U+0000` (code point `0`), whereas the printable digit `\'0\'` has Unicode scalar value `U+0030` (code point `48`). Because `0 != 48`, `null_ch == zero_ch` prints `false`.',
    propertyTakeaway: 'Rust strings are not null-terminated, but `\'\\0\'` (`U+0000`) is a valid 4-byte `char` distinct from the digit `\'0\'` (`U+0030`).',
    source: 'curated',
  },
  {
    id: 'pred-float-f32-f64-mismatch',
    microSkillId: 'kc-l2-3',
    title: 'Adding `f32` and `f64` Without an Explicit `as` Cast',
    lessons: [2],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'standard',
    specRefs: ['§10.1.2'],
    code: `fn main() {
    let low_prec: f32 = 1.5;
    let high_prec: f64 = 2.25;
    let sum: f64 = low_prec + high_prec;
    println!("{:?}", sum);
}`,
    prompt: 'Does Rust automatically promote `f32` to `f64` when adding two floating-point values?',
    choices: [
      {
        id: 'a',
        label: 'Compile error (E0308): mismatched types (expected `f32`, found `f64`; `f32` and `f64` never implicitly coerce)',
        category: 'compile-error',
      },
      {
        id: 'b',
        label: 'Compiles and prints: 3.75 (`f32` widens losslessly into `f64`)',
        category: 'compiles',
      },
      {
        id: 'c',
        label: 'Compiles and prints: 3.75_f32 (truncates `high_prec` down to `f32`)',
        category: 'compiles',
      },
      {
        id: 'd',
        label: 'Runtime panic: floating-point precision mismatch',
        category: 'runtime-panic',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compile-error',
    explanation:
      'Just like fixed-width integer types, Rust treats 32-bit `f32` and 64-bit `f64` as strictly separate types with zero implicit widening. Unannotated float literals default to `f64`, and combining `f32` with `f64` requires an explicit cast (`low_prec as f64 + high_prec`).',
    propertyTakeaway: '`f32` and `f64` are distinct floating-point types (defaulting to `f64`) that never implicitly coerce in arithmetic.',
    source: 'curated',
  },
];

