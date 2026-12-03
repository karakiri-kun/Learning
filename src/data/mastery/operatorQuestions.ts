import type { PredictQuestion } from '../../types/workbench.ts';

export const OPERATOR_PREDICT_QUESTIONS: PredictQuestion[] = [
  {
    id: 'pred-cast-int-as-bool-forbidden',
    microSkillId: 'kc-l6-3',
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
    microSkillId: 'kc-l7-3',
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
    microSkillId: 'kc-l8-1',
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
    microSkillId: 'kc-l7-2',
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
    microSkillId: 'kc-l8-3',
    title: 'Boolean Exclusive OR (`^`) vs Inequality (`!=`)',
    lessons: [1, 7, 8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'standard',
    specRefs: ['§8.2.4', '§8.2.8'],
    code: `fn main() {
    let primary_on: bool = true;
    let backup_on: bool = true;
    let exactly_one: bool = primary_on ^ backup_on;
    let different: bool = primary_on != backup_on;
    println!("{:?}, {:?}", exactly_one, different);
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
    microSkillId: 'kc-l1-1',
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
    microSkillId: 'kc-l1-3',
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
    microSkillId: 'kc-l3-1',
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
    microSkillId: 'kc-l4-1',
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
    microSkillId: 'kc-l6-1',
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
    microSkillId: 'kc-l7-1',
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
    microSkillId: 'kc-l8-2',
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
  {
    id: 'pred-comp-bool-ordering',
    microSkillId: 'kc-l7-2',
    title: 'Relational Ordering `<` and `>` on `bool` Values',
    lessons: [1, 7],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'edge-case',
    specRefs: ['§10.1.1', '§8.2.8'],
    code: `fn main() {
    let ordered: bool = false < true;
    let chained: bool = (5i32 > 2i32) > false;
    println!("{:?}, {:?}", ordered, chained);
}`,
    prompt: 'Can relational comparison operators `<` and `>` compare two `bool` values in Rust?',
    choices: [
      {
        id: 'a',
        label: 'Compiles and prints: true, true (`bool` implements ordering where `false` (0x00) < `true` (0x01))',
        category: 'compiles',
      },
      {
        id: 'b',
        label: 'Compile error (E0369): `<` and `>` only apply to numbers and `char`, not `bool`',
        category: 'compile-error',
      },
      {
        id: 'c',
        label: 'Compiles and prints: false, false',
        category: 'compiles',
      },
      {
        id: 'd',
        label: 'Compile error: cannot compare `(5i32 > 2i32)` with `false` without an `as u8` cast',
        category: 'compile-error',
      },
    ],
    correctChoiceId: 'a',
    expectedOutcome: 'compiles',
    explanation:
      'In Rust (§10.1.1 & §8.2.8), `bool` has bit patterns `false = 0x00` and `true = 0x01` and implements total ordering (`Ord`) where `false < true`. Since `5i32 > 2i32` evaluates to `true`, `true > false` also evaluates to `true`.',
    propertyTakeaway: 'Rust `bool` supports `<`, `<=`, `>`, and `>=` with `false < true` (`0x00 < 0x01`), as long as both operands are `bool`.',
    source: 'curated',
  },
];

