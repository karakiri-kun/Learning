import type { DrillSkillFocus } from '../types/workbench.ts';
import {
  CODING_DRILL_INDEX,
  isCodingDrillRecordSolved,
  PREDICT_BANK_INDEX,
} from './mastery/problemBankIndex.ts';

/**
 * Atomic Micro-Skill ID (`kc-l{1..14}-{1..3}`).
 *
 * Unlike coarse track-level buckets, each lesson k in 1..14 is decomposed into
 * 3 orthogonal, sub-lesson Knowledge Components (KC k.1, KC k.2, KC k.3) — 42
 * atomic micro-skills in total. Every guided mini-task, Predict-rustc item,
 * and curated coding drill targets a specific atomic micro-skill.
 */
export type MicroSkillId = `kc-l${number}-${1 | 2 | 3}`;

export interface MicroSkillNode {
  /** Canonical ID: e.g. 'kc-l1-1' */
  id: MicroSkillId;
  /** Formal curriculum code: e.g. 'KC 1.1' */
  code: string;
  /** Owning lesson ID (1..14) */
  lessonId: number;
  /** Ordinal index within the lesson (1, 2, or 3) */
  ordinal: 1 | 2 | 3;
  /** Paired guided mini-task ID (`l{k}-t{m}`) */
  guidedTaskId: string;
  /** Coarse parent skill focus for backward compatibility */
  parentSkill: Exclude<DrillSkillFocus, 'auto'>;
  /** Full academic micro-skill title */
  title: string;
  /** Compact UI label */
  shortLabel: string;
  /** Authoritative Rust Reference or IEEE Std 754-2019 clause */
  specRef: string;
  /** Formal compiler / bit-level invariant being verified */
  invariant: string;
  /** Canonical rustc error code or runtime/bit trap signature */
  failureSignature: string;
  /** Prerequisite atomic micro-skill IDs forming a strict DAG */
  prerequisites: readonly MicroSkillId[];
  /** Keywords used to classify problem-bank items into this atomic KC */
  classifierPattern: RegExp;
}

export const MICRO_SKILL_GRAPH: readonly MicroSkillNode[] = [
  // ============================================================================
  // LESSON 1 — First Steps in Rust, Bindings & Booleans (§10.1.1)
  // ============================================================================
  {
    id: 'kc-l1-1',
    code: 'KC 1.1',
    lessonId: 1,
    ordinal: 1,
    guidedTaskId: 'l1-t1',
    parentSkill: 'mutability-shadowing',
    title: 'Immutable Binding Lock & E0384 Reassignment Rejection',
    shortLabel: 'Immutable let Lock (E0384)',
    specRef: 'Rust Reference §10.1.1 · Variable Declarations',
    invariant:
      'Every `let x: T = v;` binding is immutable by default; any subsequent assignment `x = v2;` without `mut` is rejected at compile time with E0384.',
    failureSignature: 'E0384: cannot assign twice to immutable variable',
    prerequisites: [],
    classifierPattern: /E0384|immutable|entry|fn main|let\s+[a-z_]+\s*:\s*bool\s*=/i,
  },
  {
    id: 'kc-l1-2',
    code: 'KC 1.2',
    lessonId: 1,
    ordinal: 2,
    guidedTaskId: 'l1-t2',
    parentSkill: 'mutability-shadowing',
    title: 'In-Place `let mut` Reassignment Under Fixed Static Type',
    shortLabel: 'In-Place let mut Reassignment',
    specRef: 'Rust Reference §10.1.1 · Mutable Bindings',
    invariant:
      'A `let mut x: T` binding permits in-place value mutation `x = v2;`, but the static type `T` of the storage slot remains permanently locked.',
    failureSignature: 'E0308: mismatched types on mut reassignment / missing mut',
    prerequisites: ['kc-l1-1'],
    classifierPattern: /let\s+mut|armed\s*=\s*!armed|in-place|mutate|flip/i,
  },
  {
    id: 'kc-l1-3',
    code: 'KC 1.3',
    lessonId: 1,
    ordinal: 3,
    guidedTaskId: 'l1-t3',
    parentSkill: 'mutability-shadowing',
    title: 'Lexical `let` Shadowing & 1-Byte `bool` Bit Invariant (`0x00`/`0x01`)',
    shortLabel: 'Lexical let Shadowing & !bool',
    specRef: 'Rust Reference §10.1.1 · Shadowing & Boolean Type',
    invariant:
      'Re-declaring `let x = ...;` creates a new lexical binding that may transform value or type without `mut`, while `bool` occupies 1 byte (`false=0x00`, `true=0x01`) and negates via `!`.',
    failureSignature: 'Shadowing vs. mut confusion / non-boolean condition E0308',
    prerequisites: ['kc-l1-1', 'kc-l1-2'],
    classifierPattern: /shadow|!flag|!false|0x00|0x01|re-bind/i,
  },

  // ============================================================================
  // LESSON 2 — Numeric Types, Literals & Arithmetic Precision (§10.1.2)
  // ============================================================================
  {
    id: 'kc-l2-1',
    code: 'KC 2.1',
    lessonId: 2,
    ordinal: 1,
    guidedTaskId: 'l2-t1',
    parentSkill: 'numeric-overflow-casts',
    title: 'Integer Width Isolation & Zero Implicit Widening (`E0308`)',
    shortLabel: 'Width Isolation & No Auto-Widening',
    specRef: 'Rust Reference §10.1.2 · Machine-Dependent Integer Types',
    invariant:
      'Binary arithmetic (`+`, `-`, `*`, `/`, `%`) requires both operands to share the exact same static integer width and signedness (`u8`, `u16`, `i32`, etc.); Rust never implicitly widens integers.',
    failureSignature: 'E0308: mismatched integer widths in binary operator',
    prerequisites: ['kc-l1-1'],
    classifierPattern: /width|u8.*u16|mismatched|base \+ bonus|implicit widen/i,
  },
  {
    id: 'kc-l2-2',
    code: 'KC 2.2',
    lessonId: 2,
    ordinal: 2,
    guidedTaskId: 'l2-t2',
    parentSkill: 'numeric-overflow-casts',
    title: "Two's-Complement Asymmetry (`-2^(n-1)..=2^(n-1)-1`) & Literal Suffixes",
    shortLabel: "Two's-Complement Bounds & Suffixes",
    specRef: 'Rust Reference §10.1.2 · Integer Ranges & Literal Suffixes',
    invariant:
      "An n-bit signed integer spans `-2^(n-1)..=2^(n-1)-1` (`i8`: `-128..=127`) while unsigned spans `0..=2^n-1` (`u8`: `0..=255`), and radix prefixes (`0x`, `0b`, `0o`) compose with type suffixes (`255u8`, `1_000i32`).",
    failureSignature: 'literal out of range for `i8` / `u8`',
    prerequisites: ['kc-l2-1'],
    classifierPattern: /two's-complement|127|-128|255|suffix|0x|0b|radix/i,
  },
  {
    id: 'kc-l2-3',
    code: 'KC 2.3',
    lessonId: 2,
    ordinal: 3,
    guidedTaskId: 'l2-t3',
    parentSkill: 'numeric-overflow-casts',
    title: 'Runtime Debug Arithmetic Overflow Panic & Truncating Integer Division',
    shortLabel: 'Arithmetic Overflow Panic & Int Div',
    specRef: 'Rust Reference §8.2.4 · Arithmetic Overflow & Integer Division',
    invariant:
      'In debug builds, integer arithmetic that crosses `MAX` or `MIN` panics at runtime (`attempt to add with overflow`), and integer division `/` truncates fractional remainders toward zero.',
    failureSignature: 'thread panicked: attempt to add/subtract with overflow',
    prerequisites: ['kc-l2-2'],
    classifierPattern: /overflow|panic|division|truncat|remainder|%/i,
  },

  // ============================================================================
  // LESSON 3 — Characters & Unicode Scalar Values (§10.1.3)
  // ============================================================================
  {
    id: 'kc-l3-1',
    code: 'KC 3.1',
    lessonId: 3,
    ordinal: 1,
    guidedTaskId: 'l3-t1',
    parentSkill: 'unicode-scalars',
    title: 'Single-Quoted `char` Scalar vs. Double-Quoted `&str` Slice (`E0308`)',
    shortLabel: "Single-Quoted 'c' vs \"c\" (&str)",
    specRef: 'Rust Reference §10.1.3 & §2.6.2 · Character vs. String Literals',
    invariant:
      "A `char` literal is delimited by single quotes (`'A'`) and holds exactly one Unicode scalar value, whereas double quotes (`\"A\"`) always construct a UTF-8 string slice (`&str`).",
    failureSignature: 'E0308: expected `char`, found `&str` (or multiple codepoints in char)',
    prerequisites: ['kc-l1-1'],
    classifierPattern: /double-quoted|single-quoted|&str|grade.*char|E0308.*char/i,
  },
  {
    id: 'kc-l3-2',
    code: 'KC 3.2',
    lessonId: 3,
    ordinal: 2,
    guidedTaskId: 'l3-t2',
    parentSkill: 'unicode-scalars',
    title: '4-Byte UTF-32 Scalar Width & Escape Forms (`\\x7F`, `\\u{...}`)',
    shortLabel: '4-Byte UTF-32 & \\u{...} Escapes',
    specRef: 'Rust Reference §10.1.3 · 32-Bit Unicode Scalar Representation',
    invariant:
      'Every Rust `char` occupies 4 bytes (`32` bits) in memory regardless of UTF-8 byte length; `\\xNN` escapes are restricted to 7-bit ASCII (`0x00..=0x7F`), while `\\u{...}` encodes up to 6 hex digits.',
    failureSignature: 'out of range hex escape `\\x80` (must be ASCII <= 0x7F)',
    prerequisites: ['kc-l3-1'],
    classifierPattern: /4-byte|32-bit|\\u\{|\\x7[fF]|escape|UTF-32/i,
  },
  {
    id: 'kc-l3-3',
    code: 'KC 3.3',
    lessonId: 3,
    ordinal: 3,
    guidedTaskId: 'l3-t3',
    parentSkill: 'unicode-scalars',
    title: 'UTF-16 Surrogate Hole Exclusion (`0xD800..=0xDFFF`) & `0x10FFFF` Ceiling',
    shortLabel: 'Surrogate Hole Exclusion (0xD800..0xDFFF)',
    specRef: 'Rust Reference §10.1.3 · Valid Unicode Scalar Value Ranges',
    invariant:
      'A valid `char` must lie in `0x0000..=0xD7FF` or `0xE000..=0x10FFFF`; the UTF-16 surrogate range `0xD800..=0xDFFF` and any code point above `0x10FFFF` are rejected at compile time.',
    failureSignature: 'invalid unicode character escape (surrogate 0xD800..0xDFFF or > 0x10FFFF)',
    prerequisites: ['kc-l3-2'],
    classifierPattern: /surrogate|0xD800|0xDFFF|0x10FFFF|hole|scalar range/i,
  },

  // ============================================================================
  // LESSON 4 — Compound Types: Tuples & Unit `()` (§10.1.6)
  // ============================================================================
  {
    id: 'kc-l4-1',
    code: 'KC 4.1',
    lessonId: 4,
    ordinal: 1,
    guidedTaskId: 'l4-t1',
    parentSkill: 'tuple-shape-unit',
    title: 'Heterogeneous Tuple Arity, Order Identity & Constant Dot Indexing (`.0`, `.1`)',
    shortLabel: 'Tuple Arity/Order & .0 Indexing',
    specRef: 'Rust Reference §10.1.6 & §8.2.6 · Tuple Types & Tuple Indexing',
    invariant:
      'A tuple type `(T0, T1, ...)` is uniquely defined by its exact arity and element type order (`(u8, bool)` != `(bool, u8)`), and fields are accessed only via compile-time integer literals (`.0`, `.1`).',
    failureSignature: 'E0308: tuple order/arity mismatch or non-literal tuple field index',
    prerequisites: ['kc-l1-1', 'kc-l2-1'],
    classifierPattern: /\.0|\.1|heterogeneous|tuple order|field access/i,
  },
  {
    id: 'kc-l4-2',
    code: 'KC 4.2',
    lessonId: 4,
    ordinal: 2,
    guidedTaskId: 'l4-t2',
    parentSkill: 'tuple-shape-unit',
    title: '1-Element Tuple Trailing Comma `(T,)` vs. Parenthesized Expression `(T)`',
    shortLabel: '1-Tuple Trailing Comma (x,)',
    specRef: 'Rust Reference §10.1.6 · Singleton Tuple Disambiguation',
    invariant:
      'A 1-element tuple requires an explicit trailing comma in both its type `(T,)` and value `(v,)`; without the comma, `(v)` evaluates as a parenthesized scalar expression of type `T`.',
    failureSignature: 'E0308: expected tuple `(T,)`, found scalar `T` (missing trailing comma)',
    prerequisites: ['kc-l4-1'],
    classifierPattern: /trailing comma|1-element|singleton|\([a-z0-9_]+,\)/i,
  },
  {
    id: 'kc-l4-3',
    code: 'KC 4.3',
    lessonId: 4,
    ordinal: 3,
    guidedTaskId: 'l4-t3',
    parentSkill: 'tuple-shape-unit',
    title: 'Tuple Pattern Destructuring, Per-Binding `mut`, and Zero-Sized Unit `()`',
    shortLabel: 'Pattern Destructuring & Unit ()',
    specRef: 'Rust Reference §10.1.6 · Destructuring & Unit Type ()',
    invariant:
      'Destructuring `let (a, mut b) = pair;` requires matching arity, applies `mut` per individual binding, and the 0-arity tuple `()` (Unit) has exactly one value `()` and occupies 0 bytes.',
    failureSignature: 'E0308: destructuring arity mismatch or semicolon yielding `()` instead of `T`',
    prerequisites: ['kc-l4-2'],
    classifierPattern: /destructur|unit|\(\)|per-binding/i,
  },

  // ============================================================================
  // LESSON 5 — Compound Types: Fixed-Size Arrays `[T; N]` (§10.1.5)
  // ============================================================================
  {
    id: 'kc-l5-1',
    code: 'KC 5.1',
    lessonId: 5,
    ordinal: 1,
    guidedTaskId: 'l5-t1',
    parentSkill: 'array-types-bounds',
    title: 'Compile-Time Array Type Signature `[T; N]` (Homogeneous `T` + Length `N`)',
    shortLabel: 'Array Type Identity [T; N]',
    specRef: 'Rust Reference §10.1.5 · Array Types',
    invariant:
      'In `[T; N]`, every element must have identical type `T` and the compile-time constant length `N` is part of the static type signature (`[i32; 3]` and `[i32; 4]` are incompatible types).',
    failureSignature: 'E0308: expected an array with a fixed size of N elements, found one with M',
    prerequisites: ['kc-l2-1'],
    classifierPattern: /\[[a-z0-9]+;\s*\d+\]|homogeneous|array length|semicolon/i,
  },
  {
    id: 'kc-l5-2',
    code: 'KC 5.2',
    lessonId: 5,
    ordinal: 2,
    guidedTaskId: 'l5-t2',
    parentSkill: 'array-types-bounds',
    title: 'Repeat Initializer `[val; N]` vs. Explicit Element List `[a, b, c]`',
    shortLabel: 'Repeat Initializer [val; N]',
    specRef: 'Rust Reference §8.2.6 · Array Expressions',
    invariant:
      'The repeat expression `[val; N]` copies `val` across `N` contiguous slots (yielding length `N`), whereas `[val, N]` with a comma constructs a 2-element array containing `val` and `N`.',
    failureSignature: 'E0308: `[val, N]` (length 2) confused with `[val; N]` (length N)',
    prerequisites: ['kc-l5-1'],
    classifierPattern: /repeat|\[[^;\]]+;\s*\d+\]|clone|fill/i,
  },
  {
    id: 'kc-l5-3',
    code: 'KC 5.3',
    lessonId: 5,
    ordinal: 3,
    guidedTaskId: 'l5-t3',
    parentSkill: 'array-types-bounds',
    title: 'Strict `usize` Indexing (`E0277`) & Out-of-Bounds Panic Invariant (`idx < N`)',
    shortLabel: 'Strict usize Index (E0277) & Bounds',
    specRef: 'Rust Reference §8.2.6 · Array Indexing Expressions',
    invariant:
      'Array indexing `arr[i]` requires `i: usize` (never `i32`, `u8`, or `u32`, which fail with `E0277`), and any index `i >= N` is rejected at compile time or panics at runtime.',
    failureSignature: 'E0277: slice indices are of type `usize` / index out of bounds panic',
    prerequisites: ['kc-l5-1', 'kc-l5-2'],
    classifierPattern: /usize|E0277|bounds|items\[idx\]|scores\[idx\]/i,
  },

  // ============================================================================
  // LESSON 6 — Explicit Type Conversion (`as` Casts) (§8.2.7 / §8.2.15)
  // ============================================================================
  {
    id: 'kc-l6-1',
    code: 'KC 6.1',
    lessonId: 6,
    ordinal: 1,
    guidedTaskId: 'l6-t1',
    parentSkill: 'numeric-overflow-casts',
    title: 'Integer-to-Integer `as` Casts: Modular Bit Truncation & Sign/Zero Extension',
    shortLabel: 'Int-to-Int as Truncation & Sign Ext',
    specRef: 'Rust Reference §8.2.7 · Type Cast Expressions (Integer Semantics)',
    invariant:
      'Narrowing an integer of width M to N (`M > N`) via `as` keeps the low N bits (`x mod 2^N`), while widening zero-extends unsigned sources and sign-extends signed sources in two’s complement.',
    failureSignature: 'Silent modular wrap (`258u16 as u8 == 2`, `-1i8 as u16 == 65535`)',
    prerequisites: ['kc-l2-2'],
    classifierPattern: /truncat.*low|sign-extend|zero-extend|raw as u8|-1i16|-2i16/i,
  },
  {
    id: 'kc-l6-2',
    code: 'KC 6.2',
    lessonId: 6,
    ordinal: 2,
    guidedTaskId: 'l6-t2',
    parentSkill: 'numeric-overflow-casts',
    title: 'Float-to-Int Truncation Toward Zero & Saturating Clamp (`NaN -> 0`)',
    shortLabel: 'Float-to-Int Clamp & Truncation',
    specRef: 'Rust Reference §8.2.7 · Float-to-Integer Casts',
    invariant:
      'Casting `f32`/`f64` to an integer via `as` truncates the fractional part toward zero (`-4.9 as i32 == -4`), maps `NaN` to `0`, and saturates out-of-range magnitudes to `T::MIN` or `T::MAX`.',
    failureSignature: 'Saturating clamp (`300.0 as u8 == 255`, `-2.5 as u32 == 0`, `NaN as i32 == 0`)',
    prerequisites: ['kc-l6-1'],
    classifierPattern: /reading as i32|-4\.9|saturat|toward zero|float-to-int/i,
  },
  {
    id: 'kc-l6-3',
    code: 'KC 6.3',
    lessonId: 6,
    ordinal: 3,
    guidedTaskId: 'l6-t3',
    parentSkill: 'unicode-scalars',
    title: 'Asymmetric `char` & `bool` Cast Matrix (`u8 as char` vs. `E0604`, `bool as Int`)',
    shortLabel: 'Asymmetric char/bool Cast Matrix (E0604)',
    specRef: 'Rust Reference §8.2.7 · Valid Primitive Cast Matrix',
    invariant:
      'Among integers, ONLY `u8` can cast to `char` via `as` (`u32 as char` is rejected with `E0604`); `bool` can cast one-way to integers (`false -> 0, true -> 1`), never from integers (`int as bool` is `E0054`).',
    failureSignature: 'E0604: only `u8` can be cast as `char` / E0054: cannot cast integer as `bool`',
    prerequisites: ['kc-l3-3', 'kc-l6-1'],
    classifierPattern: /E0604|u8 as char|u32 as char|bool as u|E0054/i,
  },

  // ============================================================================
  // LESSON 7 — Comparison Operators (`==`, `!=`, `<`, `>`, `<=`, `>=`) (§8.2.8)
  // ============================================================================
  {
    id: 'kc-l7-1',
    code: 'KC 7.1',
    lessonId: 7,
    ordinal: 1,
    guidedTaskId: 'l7-t1',
    parentSkill: 'operators-precedence-logic',
    title: 'Non-Associative Comparison Grammar (No Chained `a < b < c`)',
    shortLabel: 'Non-Associative Comparisons (No Chaining)',
    specRef: 'Rust Reference §8.2.8 · Comparison Expressions',
    invariant:
      'Comparison operators (`==`, `!=`, `<`, `>`, `<=`, `>=`) are non-associative and always yield `bool`; chaining `a < b < c` is a syntax error that must be decomposed with logical `&&` (`a < b && b < c`).',
    failureSignature: 'comparison operators cannot be chained (use `&&` to split bounds)',
    prerequisites: ['kc-l1-3'],
    classifierPattern: /chained|10 < temp < 30|non-associative|split.*bounds/i,
  },
  {
    id: 'kc-l7-2',
    code: 'KC 7.2',
    lessonId: 7,
    ordinal: 2,
    guidedTaskId: 'l7-t2',
    parentSkill: 'operators-precedence-logic',
    title: 'Strict Same-Type Operands (`E0308`) & Lexicographical Tuple/Scalar Ordering',
    shortLabel: 'Same-Type Operands & Tuple Ordering',
    specRef: 'Rust Reference §8.2.8 · PartialEq & PartialOrd Requirements',
    invariant:
      'Both operands of a comparison must have identical static types (`u8 < u16` fails with `E0308`); `char` orders by Unicode code point, `bool` orders `false < true`, and tuples compare lexicographically left-to-right.',
    failureSignature: 'E0308: mismatched operand types in comparison (`u8` vs `u16`)',
    prerequisites: ['kc-l6-1', 'kc-l7-1'],
    classifierPattern: /low < high|lexicographical|same-type|mixed-type relational/i,
  },
  {
    id: 'kc-l7-3',
    code: 'KC 7.3',
    lessonId: 7,
    ordinal: 3,
    guidedTaskId: 'l7-t3',
    parentSkill: 'operators-precedence-logic',
    title: 'IEEE 754 `NaN` Unordered Comparison (`NaN != NaN` & Non-Reflexive `==`)',
    shortLabel: 'IEEE 754 NaN Unordered Comparison',
    specRef: 'Rust Reference §8.2.8 & IEEE Std 754-2019 §5.11 · Quiet Comparisons',
    invariant:
      'An IEEE 754 `NaN` is unordered with respect to every floating-point value including itself: `nan == nan`, `nan < x`, and `nan > x` all evaluate to `false`, while `nan != nan` evaluates to `true`.',
    failureSignature: 'Assuming `x == x` is always true for `f32`/`f64` when `x` is `NaN`',
    prerequisites: ['kc-l7-1'],
    classifierPattern: /NaN != NaN|unordered|reflexiv|f32::NAN|f64::NAN/i,
  },

  // ============================================================================
  // LESSON 8 — Logical & Bitwise Operators (`&&`, `||`, `!`, `&`, `|`, `^`) (§8.2.9)
  // ============================================================================
  {
    id: 'kc-l8-1',
    code: 'KC 8.1',
    lessonId: 8,
    ordinal: 1,
    guidedTaskId: 'l8-t1',
    parentSkill: 'operators-precedence-logic',
    title: 'Operator Precedence Hierarchy (`!` > `&` > `^` > `|` > `==` > `&&` > `||`)',
    shortLabel: 'Precedence Hierarchy (&/^/| vs == vs &&/||)',
    specRef: 'Rust Reference §8.2 · Operator Precedence Table',
    invariant:
      'Bitwise operators bind strictly tighter than comparisons in Rust (`!` > `&` > `^` > `|` > `==`/`<` > `&&` > `||`), and logical `&&` binds tighter than `||`.',
    failureSignature: 'Misparenthesized mask/comparison or assuming C-style `==` > `&` precedence',
    prerequisites: ['kc-l7-1'],
    classifierPattern: /precedence|bit2_set|flags & 0b|tighter/i,
  },
  {
    id: 'kc-l8-2',
    code: 'KC 8.2',
    lessonId: 8,
    ordinal: 2,
    guidedTaskId: 'l8-t2',
    parentSkill: 'operators-precedence-logic',
    title: 'Lazy Short-Circuit Boolean `&&`/`||` vs. Eager Bitwise `&`/`|`/`^`',
    shortLabel: 'Short-Circuit &&/|| vs Eager &/|/^',
    specRef: 'Rust Reference §8.2.9 · Lazy Boolean Operators',
    invariant:
      '`&&` and `||` require `bool` operands and short-circuit their right-hand expression when the left operand determines the outcome, whereas `&`, `|`, and `^` eagerly evaluate both operands and operate on `bool` or integers.',
    failureSignature: 'Eager evaluation side-effect or panic on unguarded right-hand operand of `&`/`|`',
    prerequisites: ['kc-l8-1'],
    classifierPattern: /short-circuit|lazy|eager|\|\||&&/i,
  },
  {
    id: 'kc-l8-3',
    code: 'KC 8.3',
    lessonId: 8,
    ordinal: 3,
    guidedTaskId: 'l8-t3',
    parentSkill: 'operators-precedence-logic',
    title: 'Context-Sensitive `!` (Logical NOT on `bool` vs. Bitwise One’s-Complement on Integers)',
    shortLabel: 'Logical !bool vs Bitwise !int (~x)',
    specRef: 'Rust Reference §8.2.4 · Negation Operator `!`',
    invariant:
      'Rust uses `!` for both logical negation on `bool` (`!true == false`) and bitwise one’s-complement inversion on integers (`!0u8 == 255`, `!0i8 == -1`); there is no `~` operator in Rust.',
    failureSignature: 'Using `~x` in Rust or expecting `!5u8` to produce `0` (`bool`) instead of `250u8`',
    prerequisites: ['kc-l2-2', 'kc-l8-1'],
    classifierPattern: /!0u8|one's-complement|bitwise NOT|logical NOT|context-sensitive/i,
  },

  // ============================================================================
  // LESSON 9 — Prelim 1: Binary, Hex, Dyadic Fractions & `.to_bits()` (IEEE 754 §3.1)
  // ============================================================================
  {
    id: 'kc-l9-1',
    code: 'KC 9.1',
    lessonId: 9,
    ordinal: 1,
    guidedTaskId: 'l9-t1',
    parentSkill: 'ieee754-formats-bits',
    title: 'Positional Base-2 Fractions (`b * 2^-k`), 4-Bit Hex Nibbles & Exact Dyadic Rationals',
    shortLabel: 'Dyadic Fractions (m / 2^n) & Hex Nibbles',
    specRef: 'IEEE Std 754-2019 §3.1 · Radix-2 Positional Representation',
    invariant:
      'A rational number has a finite binary expansion if and only if its reduced denominator is a power of two (`m / 2^n`, such as `0.5 = 2^-1`, `0.25 = 2^-2`, `0.375 = 3/8`), and each hex digit maps to a 4-bit nibble.',
    failureSignature: 'Confusing `^` (XOR) with exponentiation (`E0369` on `f64`) or non-dyadic fractions',
    prerequisites: ['kc-l2-2', 'kc-l8-1'],
    classifierPattern: /dyadic|nibble|scientific|1\.5e2|2\^-|0\.5.*0\.25/i,
  },
  {
    id: 'kc-l9-2',
    code: 'KC 9.2',
    lessonId: 9,
    ordinal: 2,
    guidedTaskId: 'l9-t2',
    parentSkill: 'ieee754-formats-bits',
    title: 'Infinite Repeating Binary Expansion of Decimal `1/10` (`0.000110011..._2`)',
    shortLabel: 'Infinite Binary Expansion of 0.1',
    specRef: 'IEEE Std 754-2019 §3.1 & §4.3 · Non-Dyadic Rounding',
    invariant:
      'Because `10 = 2 * 5` has prime factor `5 != 2`, decimal `0.1` (`1/10`) has an infinite periodic binary expansion `0.0001100110011..._2` that must be rounded to `p` significand bits.',
    failureSignature: 'Assuming decimal `0.1_f64` or `0.2_f64` is stored with zero rounding error',
    prerequisites: ['kc-l9-1'],
    classifierPattern: /0\.1|1\/10|repeating|periodic|prime factor 5/i,
  },
  {
    id: 'kc-l9-3',
    code: 'KC 9.3',
    lessonId: 9,
    ordinal: 3,
    guidedTaskId: 'l9-t3',
    parentSkill: 'ieee754-formats-bits',
    title: 'Round-to-Nearest-Even Accumulation (`0.1 + 0.2 != 0.3`) & `.to_bits()` Inspection',
    shortLabel: '0.1 + 0.2 != 0.3 & .to_bits() Proof',
    specRef: 'IEEE Std 754-2019 §4.3.1 · RoundTiesToEven & Bitwise Inspection',
    invariant:
      'Adding the rounded binary64 approximations of `0.1_f64` and `0.2_f64` rounds up by 1 ULP relative to `0.3_f64` (`(0.1_f64 + 0.2_f64).to_bits() != 0.3_f64.to_bits()`).',
    failureSignature: 'Direct `==` equality test on accumulated non-dyadic decimal floats (`0.1 + 0.2 == 0.3`)',
    prerequisites: ['kc-l9-2'],
    classifierPattern: /0\.1.*0\.2.*0\.3|RoundTiesToEven|ULP|to_bits\(\)/i,
  },

  // ============================================================================
  // LESSON 10 — Prelim 2: Bit Shifts (`<<`, `>>`), Masks & `from_bits` (§8.2.5)
  // ============================================================================
  {
    id: 'kc-l10-1',
    code: 'KC 10.1',
    lessonId: 10,
    ordinal: 1,
    guidedTaskId: 'l10-t1',
    parentSkill: 'ieee754-formats-bits',
    title: 'Left Shift (`<<`) vs. Logical (`u32 >> k`) & Arithmetic Sign-Extending (`i32 >> k`) Right Shift',
    shortLabel: 'Logical vs Arithmetic Right Shift (>>)',
    specRef: 'Rust Reference §8.2.5 · Bit Shift Expressions',
    invariant:
      'Right-shifting an unsigned integer (`u32 >> k`) zero-fills the high bits (logical shift), whereas right-shifting a signed integer (`i32 >> k`) copies the sign bit (arithmetic shift), and shifting by `>= bit_width` panics in debug mode.',
    failureSignature: 'Sign-extension bug when shifting signed integers or shift-width overflow panic',
    prerequisites: ['kc-l6-1', 'kc-l8-1'],
    classifierPattern: /arithmetic.*shift|logical.*shift|>> 31|shift-width/i,
  },
  {
    id: 'kc-l10-2',
    code: 'KC 10.2',
    lessonId: 10,
    ordinal: 2,
    guidedTaskId: 'l10-t2',
    parentSkill: 'ieee754-formats-bits',
    title: 'Bitfield Extraction via Shift-and-Mask & `.to_bits()` vs. Numeric `as u32`',
    shortLabel: 'Shift-and-Mask & .to_bits() vs as u32',
    specRef: 'Rust Reference §8.2.5 & std::primitive::f32::to_bits',
    invariant:
      'Extracting a w-bit field at bit offset `s` uses `(bits >> s) & ((1 << w) - 1)` on raw `.to_bits()` integers; numeric `x as u32` converts the mathematical value (`-2.5_f32 as u32 == 0`), destroying the IEEE 754 bit pattern.',
    failureSignature: 'Using `val as u32` instead of `val.to_bits()` to inspect IEEE 754 sign/exponent bits',
    prerequisites: ['kc-l6-2', 'kc-l10-1'],
    classifierPattern: /to_bits.*as u32|sample as u32|extract.*field|\(packed >>/i,
  },
  {
    id: 'kc-l10-3',
    code: 'KC 10.3',
    lessonId: 10,
    ordinal: 3,
    guidedTaskId: 'l10-t3',
    parentSkill: 'ieee754-formats-bits',
    title: 'Bitfield Packing (`(f << s) | ...`), Clearing (`& !mask`), and `f32::from_bits` Reconstitution',
    shortLabel: 'Bit Packing (<< |) & from_bits()',
    specRef: 'Rust Reference §8.2.4–§8.2.5 & std::primitive::f32::from_bits',
    invariant:
      'Disjoint bitfields pack via bitwise OR `(field << offset) | ...`, clear via `bits & !mask`, toggle via `bits ^ mask`, and `f32::from_bits(u32)` losslessly reconstructs the floating-point datum.',
    failureSignature: 'Overlapping unmasked bitfields during `|` packing or using `& ~mask` instead of `& !mask`',
    prerequisites: ['kc-l10-2'],
    classifierPattern: /pack|from_bits|& !mask|disjoint/i,
  },

  // ============================================================================
  // LESSON 11 — IEEE 754-2019 Clause 3: 4 Levels & Format Parameters (IEEE 754 §3.2–§3.3)
  // ============================================================================
  {
    id: 'kc-l11-1',
    code: 'KC 11.1',
    lessonId: 11,
    ordinal: 1,
    guidedTaskId: 'l11-t1',
    parentSkill: 'ieee754-formats-bits',
    title: 'IEEE 754 Clause 3 Four-Level Abstraction Hierarchy (Level 1 Reals -> Level 4 Bit Strings)',
    shortLabel: 'IEEE 754 4-Level Specification Hierarchy',
    specRef: 'IEEE Std 754-2019 §3.2 · Levels of Specification (Figure 3.1)',
    invariant:
      'Clause 3 separates floating-point representation into Level 1 (extended real numbers), Level 2 (signed zeros, infinities, NaN), Level 3 (cohorts of `(s, e, m)` triples & `qNaN`/`sNaN` payloads), and Level 4 (interchange bit strings `(S, E, T)`).',
    failureSignature: 'Conflating Level 2 algebraic value equality (`+0.0 == -0.0`) with Level 4 bit patterns',
    prerequisites: ['kc-l9-3'],
    classifierPattern: /Level 1|Level 2|Level 3|Level 4|four-level|Figure 3\.1/i,
  },
  {
    id: 'kc-l11-2',
    code: 'KC 11.2',
    lessonId: 11,
    ordinal: 2,
    guidedTaskId: 'l11-t2',
    parentSkill: 'ieee754-formats-bits',
    title: 'Defining Format Parameters `(b, p, emax)` for `binary32` (`p=24, emax=127`) & `binary64` (`p=53, emax=1023`)',
    shortLabel: 'Format Parameters (b, p, emax)',
    specRef: 'IEEE Std 754-2019 §3.3 Table 3.2 · Binary Format Parameters',
    invariant:
      'Every IEEE 754 format is parameterized by radix `b`, significand precision `p` (which includes the implicit leading bit `d0`, so `p = t + 1`), and maximum exponent `emax` (`binary32`: `b=2, p=24, emax=127`; `binary64`: `b=2, p=53, emax=1023`).',
    failureSignature: 'Using trailing width `t=23` (`52`) instead of total precision `p=24` (`53`) in IEEE 754 formulas',
    prerequisites: ['kc-l11-1'],
    classifierPattern: /Table 3\.2|p = 24|p = 53|emax = 127|emax = 1023/i,
  },
  {
    id: 'kc-l11-3',
    code: 'KC 11.3',
    lessonId: 11,
    ordinal: 3,
    guidedTaskId: 'l11-t3',
    parentSkill: 'ieee754-formats-bits',
    title: 'Derived Minimum Normal Exponent `emin = 1 - emax` & Subnormal Quantum `qmin = emin - (p - 1)`',
    shortLabel: 'Derived Exponents emin & qmin',
    specRef: 'IEEE Std 754-2019 §3.3 · Derived Format Constants (`emin`, `qmin`)',
    invariant:
      'For any IEEE 754 format, `emin = 1 - emax` (`-126` for `binary32`, `-1022` for `binary64`) and the smallest subnormal quantum exponent is `qmin = emin - (p - 1)` (`-149` for `binary32`, `-1074` for `binary64`).',
    failureSignature: 'Off-by-one error: computing `emin = -emax` (`-127`) or `qmin = emin - p` (`-150`)',
    prerequisites: ['kc-l11-2'],
    classifierPattern: /emin|qmin|1 - emax|-126|-149|-1022|-1074/i,
  },

  // ============================================================================
  // LESSON 12 — IEEE 754 Interchange Encodings (`binary32` / `binary64`) (IEEE 754 §3.4)
  // ============================================================================
  {
    id: 'kc-l12-1',
    code: 'KC 12.1',
    lessonId: 12,
    ordinal: 1,
    guidedTaskId: 'l12-t1',
    parentSkill: 'ieee754-formats-bits',
    title: 'Interchange Bit Partition `(S, E, T)`: `1/8/23` (`binary32`) and `1/11/52` (`binary64`)',
    shortLabel: 'Bit Partition (S, E, T): 1/8/23 & 1/11/52',
    specRef: 'IEEE Std 754-2019 §3.4 & §3.6 Table 3.5 · Binary Interchange Formats',
    invariant:
      '`binary32` (`k=32`) partitions bits into `1` sign bit `S` (`>> 31`), `w=8` biased exponent bits `E` (`(bits >> 23) & 0xff`), and `t=23` trailing significand bits `T` (`bits & 0x7f_ffff`); `binary64` (`k=64`) uses `1 / 11 / 52`.',
    failureSignature: 'Shifting exponent by `p=24` (`53`) instead of trailing field width `t=23` (`52`)',
    prerequisites: ['kc-l10-2', 'kc-l11-2'],
    classifierPattern: /1\/8\/23|1\/11\/52|bits >> 23|bits >> 52|0x7f_ffff/i,
  },
  {
    id: 'kc-l12-2',
    code: 'KC 12.2',
    lessonId: 12,
    ordinal: 2,
    guidedTaskId: 'l12-t2',
    parentSkill: 'ieee754-formats-bits',
    title: 'Biased Exponent Decoding (`e = E - bias`, `bias = 2^(w-1) - 1 = emax`)',
    shortLabel: 'Biased Exponent Decoding (e = E - bias)',
    specRef: 'IEEE Std 754-2019 §3.4(c) · Biased Exponent Encoding for Normals',
    invariant:
      'For normal numbers (`1 <= E <= 2^w - 2`), the unbiased exponent is `e = E - bias` where `bias = 2^(w-1) - 1` (`127` for `binary32`, `1023` for `binary64`).',
    failureSignature: 'Forgetting exponent bias subtraction or mixing unsigned `u64`/`u32` `E` with signed `i32` bias (`E0308`)',
    prerequisites: ['kc-l11-3', 'kc-l12-1'],
    classifierPattern: /biased_e|unbiased_e|E - 127|E - 1023|bias/i,
  },
  {
    id: 'kc-l12-3',
    code: 'KC 12.3',
    lessonId: 12,
    ordinal: 3,
    guidedTaskId: 'l12-t3',
    parentSkill: 'ieee754-formats-bits',
    title: 'Implicit Leading Significand Bit (`1.T * 2^(E - bias)`) & Exact `from_bits` Synthesis',
    shortLabel: 'Implicit Hidden Bit (d0 = 1) & Synthesis',
    specRef: 'IEEE Std 754-2019 §3.4(c) · Normal Significand Reconstruction',
    invariant:
      'Normal numbers (`1 <= E <= 2^w - 2`) carry an implicit leading bit `d0 = 1`, encoding `(-1)^S * 2^(E - bias) * (1 + T * 2^-t)`.',
    failureSignature: 'Omitting the implicit leading `1.0` or misplacing fractional bit weights `T * 2^-23`',
    prerequisites: ['kc-l10-3', 'kc-l12-2'],
    classifierPattern: /implicit.*leading|hidden bit|d0 = 1|1 \+ T|0x3f80_0000|0x40c0_0000/i,
  },

  // ============================================================================
  // LESSON 13 — Subnormal Numbers & Signed Zero (`E = 0`) (IEEE 754 §3.4(d)–(e))
  // ============================================================================
  {
    id: 'kc-l13-1',
    code: 'KC 13.1',
    lessonId: 13,
    ordinal: 1,
    guidedTaskId: 'l13-t1',
    parentSkill: 'ieee754-formats-bits',
    title: 'Signed Zeros `+0.0` (`0x0000_0000`) vs. `-0.0` (`0x8000_0000`): `==` Equality vs. Reciprocal/Bit Distinction',
    shortLabel: 'Signed Zero (+0.0 vs -0.0) & Reciprocals',
    specRef: 'IEEE Std 754-2019 §3.4(e) & §5.11 · Zeros (`E = 0, T = 0`)',
    invariant:
      'When `E = 0` and `T = 0`, `S = 0` encodes `+0.0` (`0x0000_0000`) and `S = 1` encodes `-0.0` (`0x8000_0000`); `+0.0 == -0.0` is `true`, but their bit patterns and reciprocals (`1.0 / +0.0 == +inf`, `1.0 / -0.0 == -inf`) differ.',
    failureSignature: 'Assuming `+0.0 == -0.0` implies `.to_bits()` or `1.0 / x` are identical',
    prerequisites: ['kc-l12-1'],
    classifierPattern: /-0\.0|0x8000_0000|neg_zero|signed zero|reciprocal/i,
  },
  {
    id: 'kc-l13-2',
    code: 'KC 13.2',
    lessonId: 13,
    ordinal: 2,
    guidedTaskId: 'l13-t2',
    parentSkill: 'ieee754-formats-bits',
    title: 'Subnormal Encoding (`E = 0, T != 0`): Fixed Exponent `emin` & Leading `0.T` Significand',
    shortLabel: 'Subnormal Law (E=0, d0=0, exp=emin)',
    specRef: 'IEEE Std 754-2019 §3.4(d) · Subnormal Numbers (`E = 0, T > 0`)',
    invariant:
      'When `E = 0` and `T != 0`, the implicit leading bit drops to `d0 = 0` AND the exponent stays fixed at `emin = 1 - bias` (`-126`, NOT `0 - 127 = -127`), yielding `(-1)^S * 2^emin * (0 + T * 2^-t) = (-1)^S * T * 2^qmin`.',
    failureSignature: 'Subnormal exponent trap: using `e = 0 - 127 = -127` instead of `emin = -126` when `E = 0`',
    prerequisites: ['kc-l11-3', 'kc-l12-3', 'kc-l13-1'],
    classifierPattern: /subnormal.*exponent|d0 = 0|E = 0.*T != 0|0x0000_0001|-126.*not -127/i,
  },
  {
    id: 'kc-l13-3',
    code: 'KC 13.3',
    lessonId: 13,
    ordinal: 3,
    guidedTaskId: 'l13-t3',
    parentSkill: 'ieee754-formats-bits',
    title: 'Gradual Underflow & Smooth Subnormal-to-Normal ULP Carry (`0x007f_ffff + 1 == 0x0080_0000`)',
    shortLabel: 'Subnormal-to-Normal ULP Bridge',
    specRef: 'IEEE Std 754-2019 §3.4(d) · Gradual Underflow Continuity',
    invariant:
      'Incrementing the largest `binary32` subnormal (`0x007f_ffff = (1 - 2^-23) * 2^-126`) by 1 integer ULP carries cleanly into the smallest positive normal (`0x0080_0000 = 1.0 * 2^-126 = f32::MIN_POSITIVE`) with constant step `2^-149`.',
    failureSignature: 'Flush-to-zero gap or miscomputing largest subnormal mask (`0x007f_ffff`)',
    prerequisites: ['kc-l13-2'],
    classifierPattern: /0x007f_ffff|0x0080_0000|MIN_POSITIVE|max_sub_bits|gradual underflow/i,
  },

  // ============================================================================
  // LESSON 14 — Infinities, NaNs (`qNaN` vs. `sNaN`) & Cohorts (`E = all 1s`) (IEEE 754 §3.4(a)–(b), §3.5)
  // ============================================================================
  {
    id: 'kc-l14-1',
    code: 'KC 14.1',
    lessonId: 14,
    ordinal: 1,
    guidedTaskId: 'l14-t1',
    parentSkill: 'ieee754-formats-bits',
    title: 'Reserved Exponent `E = 2^w - 1` (`all 1s`): Exact Infinities (`T = 0`) vs. `NaN` (`T != 0`)',
    shortLabel: 'E = all 1s: ±Infinity (T=0) vs NaN (T!=0)',
    specRef: 'IEEE Std 754-2019 §3.4(a)–(b) · Infinities and NaNs',
    invariant:
      'When `E = 2^w - 1` (`255` in `binary32`, `2047` in `binary64`), `T == 0` encodes exact signed infinity (`+inf = 0x7f80_0000`, `-inf = 0xff80_0000`), whereas any `T != 0` encodes `NaN`.',
    failureSignature: 'Confusing `T = 0` (`±inf`) with `T != 0` (`NaN`) under `E = 255`',
    prerequisites: ['kc-l7-3', 'kc-l12-1'],
    classifierPattern: /0x7f80_0000|0xff80_0000|INFINITY|E = 255.*T = 0/i,
  },
  {
    id: 'kc-l14-2',
    code: 'KC 14.2',
    lessonId: 14,
    ordinal: 2,
    guidedTaskId: 'l14-t2',
    parentSkill: 'ieee754-formats-bits',
    title: 'Quiet `NaN` (`d1 = 1` at Bit `t-1`) vs. Signaling `NaN` (`d1 = 0, payload != 0`) & Payload Masking',
    shortLabel: 'qNaN (d1=1) vs sNaN (d1=0) & Payload Mask',
    specRef: 'IEEE Std 754-2019 §3.4(b) & §6.2.1 · Quiet vs. Signaling NaN Encodings',
    invariant:
      'In `binary32` (`E = 255, T != 0`), the top trailing significand bit `d1` (bit 22, `0x0040_0000`) distinguishes Quiet `NaN` (`d1 = 1`) from Signaling `NaN` (`d1 = 0`, requiring lower 22-bit payload `T & 0x3f_ffff != 0`).',
    failureSignature: 'Including `d1` (bit 22) inside the 22-bit diagnostic payload mask (`0x7f_ffff` vs `0x3f_ffff`) or setting `d1=0, payload=0` (which is Infinity!)',
    prerequisites: ['kc-l14-1'],
    classifierPattern: /qNaN|sNaN|d1|0x7fc0|0x3f_ffff|payload|bit 22/i,
  },
  {
    id: 'kc-l14-3',
    code: 'KC 14.3',
    lessonId: 14,
    ordinal: 3,
    guidedTaskId: 'l14-t3',
    parentSkill: 'ieee754-formats-bits',
    title: 'Floating-Point Cohorts & Unique Canonical Bit Encodings in Binary Formats',
    shortLabel: 'Floating-Point Cohorts & Canonical Encodings',
    specRef: 'IEEE Std 754-2019 §3.5 · Sets of Floating-Point Data & Cohorts',
    invariant:
      'A cohort is the set of Level 3 representations mapping to the same algebraic value; because binary formats normalize leading `1.T` (`E >= 1`) or fix `emin` (`E = 0`), every finite nonzero `binary32`/`binary64` value has a unique canonical bit pattern (1-member cohort), unlike decimal formats (`1.00 != 1.0`).',
    failureSignature: 'Assuming binary formats have redundant unnormalized encodings like decimal cohorts',
    prerequisites: ['kc-l11-1', 'kc-l13-2', 'kc-l14-2'],
    classifierPattern: /cohort|canonical|Clause 3\.5|redundant|decimal format/i,
  },
];

const MICRO_SKILL_BY_ID = new Map<string, MicroSkillNode>(
  MICRO_SKILL_GRAPH.map((node) => [node.id, node])
);

const MICRO_SKILL_BY_TASK_ID = new Map<string, MicroSkillNode>(
  MICRO_SKILL_GRAPH.map((node) => [node.guidedTaskId, node])
);

/**
 * Returns all 3 atomic micro-skills (`KC k.1`, `KC k.2`, `KC k.3`) for a given lesson `1..14`.
 */
export function getMicroSkillsForLesson(lessonId: number): readonly MicroSkillNode[] {
  return MICRO_SKILL_GRAPH.filter((node) => node.lessonId === lessonId);
}

/**
 * Looks up an atomic micro-skill node by its canonical ID (`'kc-l1-1'`..`'kc-l14-3'`).
 */
export function getMicroSkillById(id: string | undefined | null): MicroSkillNode | undefined {
  if (!id) return undefined;
  return MICRO_SKILL_BY_ID.get(id);
}

/**
 * Looks up the atomic micro-skill mapped 1-to-1 with a guided mini-task ID (`'l1-t1'`..`'l14-t3'`).
 */
export function getMicroSkillForTask(taskId: string): MicroSkillNode | undefined {
  return MICRO_SKILL_BY_TASK_ID.get(taskId);
}

/**
 * Deterministically assigns any curriculum item (Predict question, Curated Coding Drill, or
 * Training Camp challenge) to its primary atomic micro-skill (`KC k.1`, `KC k.2`, or `KC k.3`)
 * within its primary lesson.
 */
export function inferMicroSkillForItem(params: {
  lessonId: number;
  explicitMicroSkillId?: MicroSkillId;
  text: string;
  fallbackOrdinal?: 1 | 2 | 3;
}): MicroSkillNode {
  if (params.explicitMicroSkillId) {
    const explicit = MICRO_SKILL_BY_ID.get(params.explicitMicroSkillId);
    if (explicit) return explicit;
  }

  const lessonNodes = getMicroSkillsForLesson(params.lessonId);
  if (lessonNodes.length === 0) {
    return MICRO_SKILL_GRAPH[0];
  }

  // Test from most specific (ordinal 3 -> 2 -> 1) against classifierPattern
  for (let i = lessonNodes.length - 1; i >= 0; i--) {
    const node = lessonNodes[i];
    if (node.classifierPattern.test(params.text)) {
      return node;
    }
  }

  const fallbackIdx = (params.fallbackOrdinal ?? 1) - 1;
  return lessonNodes[Math.min(Math.max(0, fallbackIdx), lessonNodes.length - 1)];
}

export interface MicroSkillVerificationItem {
  node: MicroSkillNode;
  taskVerified: boolean;
  predictVerified: boolean;
  drillVerified: boolean;
  evidenceCount: number;
  status: 'verified' | 'in-progress' | 'unverified';
  problemCount: number;
  recommendedDrillId?: string;
  recommendedPredictId?: string;
}

export interface LessonMicroSkillDiagnostic {
  lessonId: number;
  items: readonly MicroSkillVerificationItem[];
  verifiedCount: number;
  totalCount: number;
  nextTargetMicroSkill: MicroSkillNode;
  nextTargetItem: MicroSkillVerificationItem;
}

function toReadonlySet(input?: ReadonlySet<string> | readonly string[]): ReadonlySet<string> {
  if (!input) return new Set();
  return input instanceof Set ? input : new Set(input);
}

/**
 * Evaluates sub-lesson atomic micro-skill verification (`KC k.1`, `KC k.2`, `KC k.3`) for Lesson `k`
 * and pinpoints the exact next target micro-skill and recommended problem-bank drill.
 */
export function evaluateLessonMicroSkills(params: {
  lessonId: number;
  verifiedTaskIds?: ReadonlySet<string> | readonly string[];
  passedPredictIds?: ReadonlySet<string> | readonly string[];
  solvedDrillIds?: ReadonlySet<string> | readonly string[];
  drillPassHistory?: readonly { id: string; microSkillId?: string; compilerVerified?: boolean }[];
}): LessonMicroSkillDiagnostic {
  const verifiedTasks = toReadonlySet(params.verifiedTaskIds);
  const passedPredicts = toReadonlySet(params.passedPredictIds);
  const solvedDrills = toReadonlySet(params.solvedDrillIds);
  const drillHistory = params.drillPassHistory ?? [];

  const nodes = getMicroSkillsForLesson(params.lessonId);
  const items: MicroSkillVerificationItem[] = nodes.map((node) => {
    const nodePredicts = PREDICT_BANK_INDEX.filter(
      (r) => r.microSkillId === node.id && r.maxLessonRequired <= params.lessonId
    );
    const nodeDrills = CODING_DRILL_INDEX.filter(
      (r) => r.microSkillId === node.id && r.maxLessonRequired <= params.lessonId
    );

    const taskVerified = verifiedTasks.has(node.guidedTaskId);
    const predictVerified = nodePredicts.some((r) => passedPredicts.has(r.id));
    const drillVerified =
      nodeDrills.some((r) => isCodingDrillRecordSolved(r, solvedDrills)) ||
      drillHistory.some((d) => d.compilerVerified !== false && d.microSkillId === node.id);

    const evidenceCount =
      (taskVerified ? 1 : 0) + (predictVerified ? 1 : 0) + (drillVerified ? 1 : 0);

    const status: 'verified' | 'in-progress' | 'unverified' =
      evidenceCount >= 2 || (taskVerified && (predictVerified || drillVerified))
        ? 'verified'
        : evidenceCount === 1
          ? 'in-progress'
          : 'unverified';

    const unsolvedDrill = nodeDrills.find((r) => !isCodingDrillRecordSolved(r, solvedDrills));
    const unsolvedPredict = nodePredicts.find((r) => !passedPredicts.has(r.id));

    return {
      node,
      taskVerified,
      predictVerified,
      drillVerified,
      evidenceCount,
      status,
      problemCount:
        1 +
        PREDICT_BANK_INDEX.filter((r) => r.microSkillId === node.id).length +
        CODING_DRILL_INDEX.filter((r) => r.microSkillId === node.id).length,
      recommendedDrillId: unsolvedDrill?.id,
      recommendedPredictId: unsolvedPredict?.id,
    };
  });

  const verifiedCount = items.filter((i) => i.status === 'verified').length;

  // Pick the first unverified or least-evidenced atomic micro-skill in lesson order
  const nextTargetItem =
    items.find((i) => i.status === 'unverified') ??
    items.find((i) => i.status === 'in-progress') ??
    items[0];

  return {
    lessonId: params.lessonId,
    items,
    verifiedCount,
    totalCount: items.length,
    nextTargetMicroSkill: nextTargetItem.node,
    nextTargetItem,
  };
}
