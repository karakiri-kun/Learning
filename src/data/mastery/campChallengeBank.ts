import type {
  DrillDifficulty,
  DrillSkillFocus,
  PredictOutcomeCategory,
  TutorResponse,
} from '../../types/workbench.ts';

export type CampInteractiveFormat =
  | 'verdict-blitz'
  | 'exact-recall'
  | 'spot-fault'
  | 'explain-why';

export interface CampNuanceSpec {
  id: string;
  label: string;
  shortLabel: string;
  lessons: number[];
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  specRefs: string[];
  invariant: string;
}

export interface CampChallengeBase {
  id: string;
  format: CampInteractiveFormat;
  nuanceId: string;
  title: string;
  lessons: number[];
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  difficulty: DrillDifficulty;
  specRefs: string[];
  code: string;
  prompt: string;
  explanation: string;
  propertyTakeaway: string;
  source?: 'curated' | 'ai';
  compilerVerified?: boolean;
}

export interface CampVerdictChallenge extends CampChallengeBase {
  format: 'verdict-blitz';
  expectedOutcome: PredictOutcomeCategory;
  observedOutput?: string;
}

export interface CampExactRecallChallenge extends CampChallengeBase {
  format: 'exact-recall';
  expectedStdout: string;
  acceptableAnswers?: string[];
  formatHint: string;
}

export interface CampSpotFaultChallenge extends CampChallengeBase {
  format: 'spot-fault';
  /** 1-based line number in `code` where rustc reports the primary error. */
  faultLine: number;
  errorCode?: string;
  faultSummary: string;
}

export interface CampExplainWhyChallenge extends CampChallengeBase {
  format: 'explain-why';
  expectedOutcome: PredictOutcomeCategory;
  observedOutput?: string;
  canonicalRule: string;
  requiredConcepts: string[];
}

export type CampInteractiveChallenge =
  | CampVerdictChallenge
  | CampExactRecallChallenge
  | CampSpotFaultChallenge
  | CampExplainWhyChallenge;

/**
 * 12 razor-specific Rust Reference (Ch. 8 & 10) nuances across the 8 lessons and
 * their cross-concept intersections. The Training Camp Examiner tracks each nuance
 * individually and only marks it proven after active non-multiple-choice verification.
 */
export const CAMP_NUANCES: readonly CampNuanceSpec[] = [
  {
    id: 'shadowing-vs-mut',
    label: 'Type-changing shadowing vs `mut` in-place reassignment',
    shortLabel: 'Shadowing vs mut',
    lessons: [1],
    skillFocus: 'mutability-shadowing',
    specRefs: ['§8.1', '§10.1.1'],
    invariant: '`let` creates a fresh binding that may change type; `mut` mutates the same typed slot.',
  },
  {
    id: 'int-wrap-truncation',
    label: 'Two’s-complement truncation & sign-extension in chained `as` casts',
    shortLabel: 'Two’s-complement casts',
    lessons: [2, 6],
    skillFocus: 'numeric-overflow-casts',
    specRefs: ['§8.2.7', '§10.1.2'],
    invariant: 'Integer `as` casts truncate high bits when narrowing and sign-extend only from signed sources.',
  },
  {
    id: 'float-sat-cast',
    label: 'Saturating float-to-integer `as` casts (`NaN`, `INFINITY`, negative bounds)',
    shortLabel: 'Saturating float casts',
    lessons: [2, 6],
    skillFocus: 'numeric-overflow-casts',
    specRefs: ['§8.2.7', '§10.1.2'],
    invariant: 'Float-to-int `as` saturates to MIN/MAX, truncates toward zero, and maps `NaN` to `0`.',
  },
  {
    id: 'char-u8-vs-u32',
    label: '`u8 as char` legal vs `u32 as char` (`E0604`) & 4-byte Unicode scalar range',
    shortLabel: 'char scalar & E0604',
    lessons: [3, 6],
    skillFocus: 'unicode-scalars',
    specRefs: ['§8.2.7', '§10.1.3'],
    invariant: 'Only `u8` casts to `char` via `as` because every `0..=255` byte is a valid Unicode scalar; `u32` includes surrogates and values above `U+10FFFF`.',
  },
  {
    id: 'tuple-singleton-unit',
    label: '1-element tuple `(T,)` vs parenthesized `(T)` and unit `()` suppression',
    shortLabel: '1-tuple & unit ()',
    lessons: [4],
    skillFocus: 'tuple-shape-unit',
    specRefs: ['§8.2.15', '§10.1.4'],
    invariant: 'A trailing comma creates a 1-tuple `(T,)`; without it `(T)` is just grouping, and a trailing semicolon discards a block value into `()`.',
  },
  {
    id: 'array-type-len-usize',
    label: 'Compile-time `[T; N]` length invariance & `usize`-only indexing',
    shortLabel: '[T; N] & usize index',
    lessons: [5],
    skillFocus: 'array-types-bounds',
    specRefs: ['§8.2.13', '§10.1.5'],
    invariant: 'Array length `N` is part of the static type `[T; N]`, indexing requires `usize`, and out-of-bounds panics.',
  },
  {
    id: 'nan-partial-order',
    label: 'IEEE-754 `NaN` partial ordering (`NaN != NaN` and ordered comparisons `false`)',
    shortLabel: 'IEEE-754 NaN ordering',
    lessons: [2, 7],
    skillFocus: 'operators-precedence-logic',
    specRefs: ['§8.2.5', '§10.1.2'],
    invariant: 'Every ordered comparison and `==` involving `NaN` evaluates to `false`, while `!=` evaluates to `true`.',
  },
  {
    id: 'no-chained-cmp',
    label: 'Non-chainable comparisons (`a < b < c` syntax error vs explicit `&&`)',
    shortLabel: 'Non-chained comparisons',
    lessons: [7, 8],
    skillFocus: 'operators-precedence-logic',
    specRefs: ['§8.2.5'],
    invariant: 'Comparison operators are non-associative in Rust and require explicit `&&` conjunction.',
  },
  {
    id: 'short-circuit-vs-bitwise',
    label: 'Short-circuit `&&`/`||` guards vs eager bitwise `&`/`|`/`^` evaluation',
    shortLabel: 'Short-circuit vs eager &/|',
    lessons: [1, 5, 8],
    skillFocus: 'operators-precedence-logic',
    specRefs: ['§8.2.4', '§8.2.6'],
    invariant: '`&&` and `||` skip evaluating the right-hand side once decided; `&`, `|`, and `^` always evaluate both operands.',
  },
  {
    id: 'op-precedence-bool-xor',
    label: 'Comparison vs bitwise operator precedence & boolean `^` semantics',
    shortLabel: 'Precedence & bool XOR',
    lessons: [1, 7, 8],
    skillFocus: 'operators-precedence-logic',
    specRefs: ['§8.2', '§8.2.4', '§8.2.5'],
    invariant: 'Bitwise `&`/`|`/`^` bind tighter than comparisons (`==`, `<`), so unparenthesized mixes collide types.',
  },
  {
    id: 'nested-destructure-mut',
    label: 'Nested compound destructuring `((a, mut b), [c, d])` & selective `mut`',
    shortLabel: 'Nested destructuring',
    lessons: [1, 4, 5],
    skillFocus: 'compound-nesting',
    specRefs: ['§10.1.4', '§10.1.5'],
    invariant: 'Patterns peel nested tuples and fixed arrays simultaneously while applying `mut` per individual binding.',
  },
  {
    id: 'literal-inference-collision',
    label: 'Numeric literal inference (`i32`/`f64` defaults) colliding across compound slots',
    shortLabel: 'Inference collisions',
    lessons: [2, 4, 5, 6],
    skillFocus: 'compound-nesting',
    specRefs: ['§8.2.7', '§10.1.2', '§10.1.5'],
    invariant: 'Rust refuses implicit numeric widening; once a literal binds to `u8`/`i32`/`usize`, mismatched slots fail with E0308.',
  },
];

export const CAMP_NUANCE_BY_ID: Readonly<Record<string, CampNuanceSpec>> = Object.fromEntries(
  CAMP_NUANCES.map((n) => [n.id, n])
);

export const CURATED_VERDICT_BLITZ: readonly CampVerdictChallenge[] = [
  {
    id: 'camp-vb-u32-char',
    format: 'verdict-blitz',
    nuanceId: 'char-u8-vs-u32',
    title: 'Casting `u8` vs `u32` to `char`',
    lessons: [3, 6],
    skillFocus: 'unicode-scalars',
    difficulty: 'edge-case',
    specRefs: ['§8.2.7', '§10.1.3'],
    code: `fn main() {\n    let a: char = 65u8 as char;\n    let b: char = 65u32 as char;\n    println!("{} {}", a, b);\n}`,
    prompt: 'Call the compiler verdict immediately.',
    expectedOutcome: 'compile-error',
    observedOutput: 'error[E0604]: only `u8` can be cast as `char`, not `u32`',
    explanation: 'Even though `65` is ASCII `A`, `rustc` forbids `u32 as char` (E0604) because `u32` can hold invalid surrogates (`0xD800..=0xDFFF`) or values above `0x10FFFF`.',
    propertyTakeaway: 'Only `u8 as char` is permitted by `as`; `u32 as char` always fails with E0604.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-vb-short-circuit-array',
    format: 'verdict-blitz',
    nuanceId: 'short-circuit-vs-bitwise',
    title: 'Guarded Index Under `&&` vs `&`',
    lessons: [1, 5, 8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'spec-deep-dive',
    specRefs: ['§8.2.4', '§8.2.6', '§10.1.5'],
    code: `fn main() {\n    let slots: [u8; 2] = [10, 20];\n    let idx: usize = 4;\n    let ok: bool = (idx < 2) & (slots[idx] == 10);\n    println!("{}", ok);\n}`,
    prompt: 'Compiles cleanly, compile error, or runtime panic?',
    expectedOutcome: 'runtime-panic',
    observedOutput: 'thread main panicked: index out of bounds: the len is 2 but the index is 4',
    explanation: 'Bitwise `&` on `bool` is eager—unlike `&&`, it evaluates `slots[4]` even though `idx < 2` is already `false`, triggering an out-of-bounds panic at runtime.',
    propertyTakeaway: 'Use `&&` for safety guards; bitwise `&` on booleans evaluates both sides eagerly.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-vb-singleton-parens',
    format: 'verdict-blitz',
    nuanceId: 'tuple-singleton-unit',
    title: 'Parenthesized Scalar `.0` Access',
    lessons: [4],
    skillFocus: 'tuple-shape-unit',
    difficulty: 'edge-case',
    specRefs: ['§8.2.15', '§10.1.4'],
    code: `fn main() {\n    let packet = (42u16);\n    println!("{}", packet.0);\n}`,
    prompt: 'Does `(42u16)` support `.0` tuple indexing?',
    expectedOutcome: 'compile-error',
    observedOutput: 'error[E0609]: no field `0` on type `u16`',
    explanation: 'Without a trailing comma, `(42u16)` is just parenthesized grouping of type `u16`, not a 1-element tuple `(u16,)`.',
    propertyTakeaway: 'A 1-element tuple requires a trailing comma: `(42u16,)`.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-vb-float-nan-cast',
    format: 'verdict-blitz',
    nuanceId: 'float-sat-cast',
    title: 'Casting `f64::NAN` and Negative Float to `u8`',
    lessons: [2, 6],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'spec-deep-dive',
    specRefs: ['§8.2.7', '§10.1.2'],
    code: `fn main() {\n    let a: u8 = f64::NAN as u8;\n    let b: u8 = (-19.8f64) as u8;\n    let c: u8 = f64::INFINITY as u8;\n    println!("{} {} {}", a, b, c);\n}`,
    prompt: 'Does Rust panic, reject, or saturate these float-to-`u8` casts?',
    expectedOutcome: 'compiles',
    observedOutput: '0 0 255',
    explanation: 'Since Rust 1.45, float-to-integer `as` casts are saturating and never UB or panic: `NaN` becomes `0`, negative floats clamp to `u8::MIN` (`0`), and `+inf` clamps to `u8::MAX` (`255`).',
    propertyTakeaway: 'Float-to-int `as` saturates safely: `NaN -> 0`, `< MIN -> MIN`, `> MAX -> MAX`.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-vb-shadow-type-flip',
    format: 'verdict-blitz',
    nuanceId: 'shadowing-vs-mut',
    title: 'Shadowing Across `bool`, `u8`, and Tuple Without `mut`',
    lessons: [1, 4, 6],
    skillFocus: 'mutability-shadowing',
    difficulty: 'standard',
    specRefs: ['§8.1', '§10.1.1'],
    code: `fn main() {\n    let state: bool = true;\n    let state: u8 = state as u8;\n    let state: (u8, bool) = (state, false);\n    println!("{:?}", state);\n}`,
    prompt: 'Call the `rustc` verdict on triple type-changing shadowing.',
    expectedOutcome: 'compiles',
    observedOutput: '(1, false)',
    explanation: 'Each `let state` creates a brand-new immutable binding that shadows the previous one, so changing type without `mut` is completely legal.',
    propertyTakeaway: 'Shadowing with `let` creates a fresh binding and may change type; `mut` cannot.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-vb-array-index-i32',
    format: 'verdict-blitz',
    nuanceId: 'array-type-len-usize',
    title: 'Indexing `[i32; 3]` With an Explicit `i32`',
    lessons: [2, 5],
    skillFocus: 'array-types-bounds',
    difficulty: 'edge-case',
    specRefs: ['§8.2.13', '§10.1.5'],
    code: `fn main() {\n    let grid: [i32; 3] = [4, 8, 12];\n    let pos: i32 = 1;\n    println!("{}", grid[pos]);\n}`,
    prompt: 'What does `rustc` do when indexing an array with `i32`?',
    expectedOutcome: 'compile-error',
    observedOutput: 'error[E0277]: the type `[i32]` cannot be indexed by `i32`',
    explanation: 'Rust array indexing accepts only `usize`—never signed integers or narrower unsigned types like `u8`—without an explicit cast.',
    propertyTakeaway: 'Array indices must have type `usize`; `i32` or `u8` triggers E0277.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-vb-chained-comparison',
    format: 'verdict-blitz',
    nuanceId: 'no-chained-cmp',
    title: 'Chained Range Check `0 < x < 10`',
    lessons: [2, 7],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'standard',
    specRefs: ['§8.2.5'],
    code: `fn main() {\n    let x: i32 = 5;\n    let in_band: bool = 0 < x < 10;\n    println!("{}", in_band);\n}`,
    prompt: 'How does `rustc` handle chained comparison operators?',
    expectedOutcome: 'compile-error',
    observedOutput: 'error: comparison operators cannot be chained',
    explanation: 'Unlike Python, Rust forbids chaining comparison operators; you must write `(0 < x) && (x < 10)`.',
    propertyTakeaway: 'Comparison operators cannot be chained in Rust; combine them with `&&`.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-vb-bool-cast-int',
    format: 'verdict-blitz',
    nuanceId: 'op-precedence-bool-xor',
    title: 'Precedence of Bitwise `&` Against `==`',
    lessons: [2, 7, 8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'spec-deep-dive',
    specRefs: ['§8.2', '§8.2.4', '§8.2.5'],
    code: `fn main() {\n    let flags: u8 = 0b1010;\n    let active: bool = flags & 0b0010 == 0b0010;\n    println!("{}", active);\n}`,
    prompt: 'Does `flags & 0b0010 == 0b0010` compile in Rust (unlike C)?',
    expectedOutcome: 'compiles',
    observedOutput: 'true',
    explanation: 'In Rust, bitwise `&` has HIGHER precedence than `==` (unlike C!), so `flags & 0b0010 == 0b0010` parses as `(flags & 0b0010) == 0b0010` and prints `true`.',
    propertyTakeaway: 'In Rust, bitwise `&`, `^`, `|` bind tighter than `==`/`!=`/`<`, opposite of C.',
    source: 'curated',
    compilerVerified: true,
  },
];

export const CURATED_EXACT_RECALL: readonly CampExactRecallChallenge[] = [
  {
    id: 'camp-er-twos-comp-chain',
    format: 'exact-recall',
    nuanceId: 'int-wrap-truncation',
    title: 'Chained Signed-Unsigned `as` Truncation',
    lessons: [2, 6],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'spec-deep-dive',
    specRefs: ['§8.2.7', '§10.1.2'],
    code: `fn main() {\n    let raw: i16 = -2;\n    let byte: u8 = raw as u8;\n    let signed: i8 = byte as i8;\n    println!("{} {}", byte, signed);\n}`,
    prompt: 'Type the exact stdout produced by `rustc` (zero choices).',
    expectedStdout: '254 -2',
    formatHint: 'Two space-separated integers (e.g. 254 -2)',
    explanation: '`-2i16` in two’s complement ends in `0xFE` (`254u8`). Casting `254u8 as i8` reinterprets the same 8 bits `0b1111_1110` as signed `-2i8`.',
    propertyTakeaway: 'Narrowing `i16 -> u8` keeps the low 8 two’s-complement bits (`-2` -> `254`), and `u8 -> i8` preserves those exact bit patterns (`-2`).',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-er-char-tuple-cast',
    format: 'exact-recall',
    nuanceId: 'char-u8-vs-u32',
    title: 'Byte-to-`char` Step + Tuple Destructuring',
    lessons: [3, 4, 6],
    skillFocus: 'unicode-scalars',
    difficulty: 'edge-case',
    specRefs: ['§8.2.7', '§10.1.3', '§10.1.4'],
    code: `fn main() {\n    let code: u8 = ('A' as u8) + 3;\n    let pair: (char, u32) = (code as char, code as u32);\n    println!("{} {}", pair.0, pair.1);\n}`,
    prompt: 'Trace the exact stdout line printed by this program.',
    expectedStdout: 'D 68',
    formatHint: 'Character and integer separated by a space (e.g. D 68)',
    explanation: `'A' as u8` + ' is `65`; `65 + 3 = 68`, which casts via `u8 as char` to `D` (`U+0044`) and via `u8 as u32` to `68`.',
    propertyTakeaway: '`char` can cast to any integer width via `as`, while only `u8` can cast back to `char`.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-er-nan-tuple-cmp',
    format: 'exact-recall',
    nuanceId: 'nan-partial-order',
    title: 'IEEE-754 `NaN` Comparisons & Boolean XOR',
    lessons: [1, 2, 7, 8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'spec-deep-dive',
    specRefs: ['§8.2.4', '§8.2.5', '§10.1.2'],
    code: `fn main() {\n    let x: f64 = 0.0 / 0.0;\n    let eq: bool = x == x;\n    let ne: bool = x != x;\n    let xor: bool = eq ^ ne;\n    println!("{} {} {}", eq, ne, xor);\n}`,
    prompt: 'Type the exact three booleans printed to stdout.',
    expectedStdout: 'false true true',
    formatHint: 'Three space-separated booleans (e.g. false true true)',
    explanation: '`0.0 / 0.0` produces `f64::NAN`. `NaN == NaN` is `false`, `NaN != NaN` is `true`, and `false ^ true` evaluates to `true`.',
    propertyTakeaway: '`NaN == NaN` is always `false` and `NaN != NaN` is always `true`.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-er-nested-destructure',
    format: 'exact-recall',
    nuanceId: 'nested-destructure-mut',
    title: 'Nested Tuple-Array Destructuring & Selective `mut`',
    lessons: [1, 4, 5],
    skillFocus: 'compound-nesting',
    difficulty: 'edge-case',
    specRefs: ['§10.1.4', '§10.1.5'],
    code: `fn main() {\n    let frame: ((u8, u8), [u8; 2]) = ((3, 5), [7, 9]);\n    let ((a, mut b), [_, d]) = frame;\n    b += d;\n    println!("{:?}", (a, b));\n}`,
    prompt: 'Type the exact Debug output printed by `println!("{:?}", (a, b))`.',
    expectedStdout: '(3, 14)',
    formatHint: 'Tuple Debug format (e.g. (3, 14))',
    explanation: 'Destructuring binds `a = 3`, `mut b = 5`, skips `7` with `_`, and binds `d = 9`. `b += d` updates `b` to `14`, printing `(3, 14)`.',
    propertyTakeaway: 'Destructuring copies `Copy` scalars out of nested compounds and applies `mut` only to annotated bindings.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-er-float-saturating-sum',
    format: 'exact-recall',
    nuanceId: 'float-sat-cast',
    title: 'Float-to-Int Truncation + Saturation Mix',
    lessons: [2, 6],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'spec-deep-dive',
    specRefs: ['§8.2.7', '§10.1.2'],
    code: `fn main() {\n    let a: i8 = (-3.9f64) as i8;\n    let b: u8 = 300.5f64 as u8;\n    let c: i8 = f64::NAN as i8;\n    println!("{} {} {}", a, b, c);\n}`,
    prompt: 'Type the exact three integers printed to stdout.',
    expectedStdout: '-3 255 0',
    formatHint: 'Three space-separated integers (e.g. -3 255 0)',
    explanation: '`-3.9 as i8` truncates toward zero (not floor!) to `-3`; `300.5 as u8` saturates to `255`; `NaN as i8` yields `0`.',
    propertyTakeaway: 'Float `as` int truncates toward zero (`-3.9 -> -3`), saturates out-of-range values, and maps `NaN -> 0`.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-er-tuple-lexicographic',
    format: 'exact-recall',
    nuanceId: 'tuple-singleton-unit',
    title: 'Lexicographic Tuple Ordering + 1-Tuple Debug Format',
    lessons: [4, 7],
    skillFocus: 'tuple-shape-unit',
    difficulty: 'edge-case',
    specRefs: ['§8.2.5', '§10.1.4'],
    code: `fn main() {\n    let left = (2u8, 99u8);\n    let right = (3u8, 1u8);\n    let tag = (left < right,);\n    println!("{:?}", tag);\n}`,
    prompt: 'Type the exact Debug stdout (watch the 1-tuple comma!).',
    expectedStdout: '(true,)',
    formatHint: 'Debug format of a 1-tuple (e.g. (true,))',
    explanation: 'Tuples compare lexicographically from index `0`: `2 < 3` decides `left < right` as `true` immediately. Debug formatting of a 1-tuple always prints the trailing comma: `(true,)`.',
    propertyTakeaway: 'Tuples compare left-to-right lexicographically, and 1-tuples format with a trailing comma `(val,)`.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-er-short-circuit-guard',
    format: 'exact-recall',
    nuanceId: 'short-circuit-vs-bitwise',
    title: 'Short-Circuit `||` Combined With Bitwise XOR',
    lessons: [1, 5, 8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'spec-deep-dive',
    specRefs: ['§8.2.4', '§8.2.6', '§10.1.5'],
    code: `fn main() {\n    let arr: [u8; 2] = [6, 10];\n    let i: usize = 9;\n    let safe: bool = (i >= 2) || (arr[i] == 6);\n    let mask: u8 = arr[0] ^ arr[1];\n    println!("{} {}", safe, mask);\n}`,
    prompt: 'Type the exact stdout (`bool` then `u8`).',
    expectedStdout: 'true 12',
    formatHint: 'Boolean and integer separated by space (e.g. true 12)',
    explanation: '`i >= 2` is `true`, so `||` short-circuits and never indexes `arr[9]`. Then `6 ^ 10` (`0110 ^ 1010 = 1100`) equals `12`.',
    propertyTakeaway: '`||` skips evaluating its RHS once LHS is `true`; `^` on integers performs bitwise XOR.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-er-shadow-array-repeat',
    format: 'exact-recall',
    nuanceId: 'shadowing-vs-mut',
    title: 'Array Repeat Literal + Shadowed `bool as usize` Index',
    lessons: [1, 5, 6],
    skillFocus: 'compound-nesting',
    difficulty: 'edge-case',
    specRefs: ['§8.2.7', '§10.1.1', '§10.1.5'],
    code: `fn main() {\n    let mut buf: [u8; 3] = [4; 3];\n    let flag: bool = true;\n    let flag: usize = flag as usize;\n    buf[flag] = 9;\n    println!("{:?}", buf);\n}`,
    prompt: 'Type the exact Debug output of `buf`.',
    expectedStdout: '[4, 9, 4]',
    formatHint: 'Array Debug format (e.g. [4, 9, 4])',
    explanation: '`[4; 3]` creates `[4, 4, 4]`. Shadowing `flag` casts `true as usize` to `1`, so `buf[1] = 9` mutates the middle slot, printing `[4, 9, 4]`.',
    propertyTakeaway: '`true as usize` is `1` (`false` is `0`), valid for zero-based `[T; N]` indexing.',
    source: 'curated',
    compilerVerified: true,
  },
];

export const CURATED_SPOT_FAULT: readonly CampSpotFaultChallenge[] = [
  {
    id: 'camp-sf-u32-to-char',
    format: 'spot-fault',
    nuanceId: 'char-u8-vs-u32',
    title: 'Locate the Illegal Scalar Cast',
    lessons: [2, 3, 6],
    skillFocus: 'unicode-scalars',
    difficulty: 'edge-case',
    specRefs: ['§8.2.7', '§10.1.3'],
    code: `fn main() {\n    let sym: char = 'Z';\n    let code: u32 = sym as u32;\n    let byte: u8 = 90;\n    let ok: char = byte as char;\n    let back: char = code as char;\n    println!("{} {}", ok, back);\n}`,
    prompt: 'Click the exact line where `rustc` rejects this program.',
    faultLine: 6,
    errorCode: 'E0604',
    faultSummary: '`code` has type `u32`, and `u32 as char` fails with E0604 (only `u8` may cast to `char`).',
    explanation: 'Line 3 (`char as u32`) and line 5 (`u8 as char`) are both valid, but line 6 attempts `u32 as char`, triggering E0604.',
    propertyTakeaway: '`char as u32` always compiles, but the reverse `u32 as char` is rejected by E0604.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-sf-array-len-mismatch',
    format: 'spot-fault',
    nuanceId: 'array-type-len-usize',
    title: 'Locate the Static Array Type Collision',
    lessons: [4, 5],
    skillFocus: 'array-types-bounds',
    difficulty: 'edge-case',
    specRefs: ['§10.1.5'],
    code: `fn main() {\n    let mut row: [u8; 3] = [1, 2, 3];\n    let pair: ([u8; 3], bool) = (row, true);\n    row[2] = 9;\n    row = [4, 5, 6, 7];\n    println!("{:?} {:?}", row, pair.1);\n}`,
    prompt: 'Click the exact line rejected by `rustc` type-checking.',
    faultLine: 5,
    errorCode: 'E0308',
    faultSummary: 'Assigning `[u8; 4]` to a variable of static type `[u8; 3]` triggers E0308.',
    explanation: 'In Rust, the array length `N` is part of the type `[T; N]`. Line 5 attempts to assign a 4-element array `[u8; 4]` into `row: [u8; 3]`.',
    propertyTakeaway: '`[u8; 3]` and `[u8; 4]` are distinct incompatible types even though both hold `u8`.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-sf-mut-type-change',
    format: 'spot-fault',
    nuanceId: 'shadowing-vs-mut',
    title: 'Locate the Illegal Mutation Across Types',
    lessons: [1, 2],
    skillFocus: 'mutability-shadowing',
    difficulty: 'standard',
    specRefs: ['§8.1', '§10.1.1'],
    code: `fn main() {\n    let count: u8 = 4;\n    let mut count: bool = count == 4;\n    count = false;\n    count = 0u8;\n    println!("{}", count);\n}`,
    prompt: 'Click the exact line where `rustc` emits E0308.',
    faultLine: 5,
    errorCode: 'E0308',
    faultSummary: 'Line 3 validly shadowed `count` to `mut bool`, so line 5 cannot reassign `0u8` into a `bool` slot.',
    explanation: 'Shadowing (`let mut count: bool = ...`) changed the type to `bool` on line 3. Reassignment on line 4 (`false`) is valid, but line 5 tries to store `u8` in a `bool` variable.',
    propertyTakeaway: '`let` can change a binding’s type; `=` reassignment on a `mut` binding never can.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-sf-bool-from-int',
    format: 'spot-fault',
    nuanceId: 'literal-inference-collision',
    title: 'Locate the Forbidden Numeric-to-`bool` Cast',
    lessons: [1, 2, 6],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'edge-case',
    specRefs: ['§8.2.7', '§10.1.1'],
    code: `fn main() {\n    let on: bool = true;\n    let bit: u8 = on as u8;\n    let wide: i32 = on as i32;\n    let again: bool = bit as bool;\n    println!("{} {}", wide, again);\n}`,
    prompt: 'Click the exact line that triggers E0054.',
    faultLine: 5,
    errorCode: 'E0054',
    faultSummary: 'Rust allows `bool as u8`/`i32` (`false -> 0`, `true -> 1`), but forbids `u8 as bool` (E0054).',
    explanation: 'Lines 3 and 4 legally cast `bool` to integers. Line 5 tries the reverse (`bit as bool`), which `rustc` rejects with E0054; compare `bit != 0` instead.',
    propertyTakeaway: '`bool as int` compiles, but `int as bool` is always E0054 — use `!= 0`.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-sf-unit-semicolon',
    format: 'spot-fault',
    nuanceId: 'tuple-singleton-unit',
    title: 'Locate the Silent Unit `()` Block Trap',
    lessons: [1, 4],
    skillFocus: 'tuple-shape-unit',
    difficulty: 'spec-deep-dive',
    specRefs: ['§8.2.15', '§10.1.4'],
    code: `fn main() {\n    let base: u8 = 10;\n    let doubled: u8 = {\n        let tmp: u8 = base * 2;\n        tmp;\n    };\n    println!("{}", doubled);\n}`,
    prompt: 'Click the exact line whose trailing token turns the block into `()`.',
    faultLine: 5,
    errorCode: 'E0308',
    faultSummary: 'The semicolon on `tmp;` turns the final expression into a statement, making the block evaluate to `()` instead of `u8`.',
    explanation: 'A block evaluates to its final expression only when there is no trailing semicolon. `tmp;` on line 5 discards the `u8` and returns `()`.',
    propertyTakeaway: 'Adding a semicolon to a block’s final expression changes its type from `T` to unit `()`.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-sf-chained-cmp',
    format: 'spot-fault',
    nuanceId: 'no-chained-cmp',
    title: 'Locate the Invalid Multi-Concept Comparison',
    lessons: [4, 7, 8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'edge-case',
    specRefs: ['§8.2.5'],
    code: `fn main() {\n    let bounds: (i32, i32) = (1, 10);\n    let val: i32 = 5;\n    let ok_a: bool = bounds.0 < val && val < bounds.1;\n    let ok_b: bool = bounds.0 < val < bounds.1;\n    println!("{} {}", ok_a, ok_b);\n}`,
    prompt: 'Click the exact line rejected by the Rust parser.',
    faultLine: 5,
    errorCode: 'parse',
    faultSummary: 'Line 5 chains `<` (`bounds.0 < val < bounds.1`), which Rust explicitly forbids.',
    explanation: 'Line 4 uses valid `&&` conjunction, while line 5 chains two `<` comparisons directly.',
    propertyTakeaway: 'Never chain `<`, `<=`, `>`, `>=`, `==`, or `!=` in Rust.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-sf-usize-array-idx',
    format: 'spot-fault',
    nuanceId: 'array-type-len-usize',
    title: 'Locate the Mixed-Width Index Bug',
    lessons: [2, 5, 6],
    skillFocus: 'array-types-bounds',
    difficulty: 'edge-case',
    specRefs: ['§8.2.13', '§10.1.5'],
    code: `fn main() {\n    let table: [char; 3] = ['a', 'b', 'c'];\n    let raw_idx: u8 = 2;\n    let first: char = table[0usize];\n    let picked: char = table[raw_idx];\n    println!("{} {}", first, picked);\n}`,
    prompt: 'Click the exact line that fails `rustc` indexing rules.',
    faultLine: 5,
    errorCode: 'E0277',
    faultSummary: '`raw_idx` is `u8`, not `usize`; array indexing requires `table[raw_idx as usize]`.',
    explanation: 'Rust never widens `u8` to `usize` implicitly, even though `u8` always fits in `usize`. Line 5 triggers E0277.',
    propertyTakeaway: 'Explicitly cast narrower unsigned integers (`idx as usize`) before indexing `[T; N]`.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-sf-nested-immut',
    format: 'spot-fault',
    nuanceId: 'nested-destructure-mut',
    title: 'Locate the Immutable Binding Inside Nested Destructuring',
    lessons: [1, 4, 5],
    skillFocus: 'compound-nesting',
    difficulty: 'spec-deep-dive',
    specRefs: ['§10.1.4', '§10.1.5'],
    code: `fn main() {\n    let mut bundle: ((u8, u8), [u8; 2]) = ((1, 2), [3, 4]);\n    let ((mut a, b), [c, mut d]) = bundle;\n    a += 1;\n    d += c;\n    b += a;\n    println!("{} {} {}", a, b, d);\n}`,
    prompt: 'Click the exact line rejected with E0384.',
    faultLine: 6,
    errorCode: 'E0384',
    faultSummary: 'Even though `bundle` was `mut`, destructured binding `b` on line 3 lacked `mut`, so `b += a` on line 6 fails with E0384.',
    explanation: 'Mutability does not automatically propagate from `bundle` to newly bound variables in a destructuring pattern; each mutated binding (`a`, `d`) must declare `mut`.',
    propertyTakeaway: '`let mut` on a tuple/array does not make destructured bindings mutable—annotate each binding with `mut`.',
    source: 'curated',
    compilerVerified: true,
  },
];

export const CURATED_EXPLAIN_WHY: readonly CampExplainWhyChallenge[] = [
  {
    id: 'camp-ew-u8-vs-u32-char',
    format: 'explain-why',
    nuanceId: 'char-u8-vs-u32',
    title: 'Why `u8 as char` Compiles While `u32 as char` Fails (E0604)',
    lessons: [3, 6],
    skillFocus: 'unicode-scalars',
    difficulty: 'spec-deep-dive',
    specRefs: ['§8.2.7', '§10.1.3'],
    code: `fn main() {\n    let ok: char = 65u8 as char;\n    let err: char = 65u32 as char; // E0604\n    println!("{} {}", ok, err);\n}`,
    prompt: 'In 1–2 sentences, explain the exact Rust Reference reason `u8 as char` is allowed while `u32 as char` is forbidden—even though `char` is 4 bytes wide.',
    expectedOutcome: 'compile-error',
    observedOutput: 'error[E0604]: only `u8` can be cast as `char`, not `u32`',
    canonicalRule: '`char` only permits valid Unicode scalar values (`0x0000..=0xD7FF` and `0xE000..=0x10FFFF`). Every `u8` (`0..=255`) is guaranteed valid, whereas `u32` can hold UTF-16 surrogates (`0xD800..=0xDFFF`) or values above `0x10FFFF`, so an infallible `as` cast would violate `char`’s invariant.',
    requiredConcepts: ['unicode scalar', 'surrogate', '0..=255 / every u8 valid', 'infallible cast'],
    explanation: 'Because `as` casts are infallible and cannot return an error, Rust only permits `u8 as char` (all 256 values `0x00..=0xFF` are valid Unicode scalar values). A `u32` could represent surrogate code points (`0xD800..=0xDFFF`) or values above `0x10FFFF`.',
    propertyTakeaway: '`char` is 4 bytes, but not every 32-bit pattern is a valid Unicode scalar value—only `u8` (`0..=255`) is guaranteed valid.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-ew-short-circuit-vs-eager',
    format: 'explain-why',
    nuanceId: 'short-circuit-vs-bitwise',
    title: 'Why `&&` Survives Where `&` Panics on the Same Booleans',
    lessons: [1, 5, 8],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'spec-deep-dive',
    specRefs: ['§8.2.4', '§8.2.6', '§10.1.5'],
    code: `fn main() {\n    let xs: [u8; 2] = [1, 2];\n    let i: usize = 5;\n    let a: bool = (i < 2) && (xs[i] == 1); // prints false\n    let b: bool = (i < 2) & (xs[i] == 1);  // panics!\n    println!("{} {}", a, b);\n}`,
    prompt: 'Explain why line 4 safely yields `false` while line 5 panics at runtime, even though both operate on `bool` operands.',
    expectedOutcome: 'runtime-panic',
    observedOutput: 'index out of bounds: the len is 2 but the index is 5',
    canonicalRule: '`&&` is a lazy short-circuit logical operator that skips evaluating the right operand when the left operand is `false`. Bitwise `&` is eager and always evaluates both operands before combining them, executing `xs[5]` and panicking.',
    requiredConcepts: ['short-circuit / lazy', 'eager evaluation', 'right-hand side / xs[i] evaluated'],
    explanation: 'Logical `&&` short-circuits when `(i < 2)` is `false`, so `xs[5]` never runs. Bitwise `&` eagerly evaluates both sides first, triggering the bounds-check panic.',
    propertyTakeaway: 'Never replace `&&`/`||` with `&`/`|` when the right-hand side depends on the left-hand guard.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-ew-shadowing-vs-mut',
    format: 'explain-why',
    nuanceId: 'shadowing-vs-mut',
    title: 'Why Shadowing Changes Types Without `mut` While `mut` Cannot',
    lessons: [1, 4],
    skillFocus: 'mutability-shadowing',
    difficulty: 'edge-case',
    specRefs: ['§8.1', '§10.1.1'],
    code: `fn main() {\n    let x: u8 = 7;\n    let x: (u8, bool) = (x, true); // compiles\n    let mut y: u8 = 7;\n    // y = (y, true);              // E0308!\n    println!("{:?} {}", x, y);\n}`,
    prompt: 'Explain the semantic difference between `let x = ...` (shadowing) and `mut y` reassignment that makes line 3 legal and line 5 a compile error.',
    expectedOutcome: 'compiles',
    observedOutput: '(7, true) 7',
    canonicalRule: 'Shadowing with `let` creates a brand-new binding (new memory slot & static type) that hides the prior name, whereas `mut` allows writing a new value into the same statically typed binding—so its type cannot change.',
    requiredConcepts: ['new binding / variable', 'same slot / static type cannot change'],
    explanation: '`let x` allocates a new binding that happens to reuse the identifier `x`, so it can have any new type. `mut y` only lets you overwrite the value inside `y`’s fixed `u8` type.',
    propertyTakeaway: 'Shadowing creates a new typed binding; `mut` mutates values inside one fixed type.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-ew-nan-not-equal',
    format: 'explain-why',
    nuanceId: 'nan-partial-order',
    title: 'Why `x == x` Can Be `false` for `f64`',
    lessons: [2, 7],
    skillFocus: 'operators-precedence-logic',
    difficulty: 'edge-case',
    specRefs: ['§8.2.5', '§10.1.2'],
    code: `fn main() {\n    let x: f64 = 0.0 / 0.0;\n    println!("eq={} ne={} lt={}", x == x, x != x, x < 1.0);\n}`,
    prompt: 'Explain why `x == x` evaluates to `false` here and what that tells you about ordering on IEEE-754 floats in Rust.',
    expectedOutcome: 'compiles',
    observedOutput: 'eq=false ne=true lt=false',
    canonicalRule: '`0.0 / 0.0` evaluates to IEEE-754 `NaN` (Not a Number). Per IEEE-754, `NaN` is unordered and never equal to anything—including itself—so `==`, `<`, `<=`, `>`, `>=` are all `false` and `!=` is `true` (partial order, not total order).',
    requiredConcepts: ['NaN', 'unordered / never equal to itself', 'IEEE-754 / partial order'],
    explanation: 'IEEE-754 defines `NaN` as unordered: every `==` and ordered comparison with `NaN` returns `false`, and `!=` returns `true`, which is why floats have only a partial order.',
    propertyTakeaway: 'IEEE-754 `NaN` breaks reflexivity (`NaN != NaN`), so floats only have a partial order.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-ew-int-cast-truncation',
    format: 'explain-why',
    nuanceId: 'int-wrap-truncation',
    title: 'Why `256u16 as u8` Becomes `0` Without Panicking',
    lessons: [2, 6],
    skillFocus: 'numeric-overflow-casts',
    difficulty: 'spec-deep-dive',
    specRefs: ['§8.2.7', '§10.1.2'],
    code: `fn main() {\n    let big: u16 = 256;\n    let small: u8 = big as u8;\n    println!("{}", small);\n}`,
    prompt: 'Contrast how Rust handles `255u8 + 1` in debug mode versus `256u16 as u8`. Why does `as` silently produce `0`?',
    expectedOutcome: 'compiles',
    observedOutput: '0',
    canonicalRule: 'Debug arithmetic (`255u8 + 1`) checks for overflow and panics, whereas narrowing integer `as` casts are explicitly defined by the Rust Reference to truncate the high bits (modulo 2^8), leaving `0x0100 -> 0x00 = 0` without panicking.',
    requiredConcepts: ['truncation / drops high bits', 'arithmetic overflow panics vs as does not panic'],
    explanation: 'Integer `as` casts never panic on overflow: narrowing from `u16` to `u8` discards the upper 8 bits (`0x0100` -> `0x00`), whereas checked debug arithmetic (`255u8 + 1`) panics.',
    propertyTakeaway: 'Narrowing integer `as` casts silently truncate high bits instead of panicking or saturating.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-ew-array-length-in-type',
    format: 'explain-why',
    nuanceId: 'array-type-len-usize',
    title: 'Why `[u8; 3]` Cannot Be Assigned to `[u8; 4]`',
    lessons: [5],
    skillFocus: 'array-types-bounds',
    difficulty: 'edge-case',
    specRefs: ['§10.1.5'],
    code: `fn main() {\n    let mut a: [u8; 3] = [1, 2, 3];\n    // a = [1, 2, 3, 4]; // E0308\n    println!("{:?}", a);\n}`,
    prompt: 'Explain why `rustc` rejects assigning `[1, 2, 3, 4]` into `mut a: [u8; 3]` at compile time, and why stack layout makes this necessary.',
    expectedOutcome: 'compiles',
    observedOutput: '[1, 2, 3]',
    canonicalRule: 'In Rust, an array’s length `N` is part of its static compile-time type `[T; N]`, which fixes its exact contiguous stack size (`N * size_of::<T>()`). Therefore `[u8; 3]` (3 bytes) and `[u8; 4]` (4 bytes) are completely different types.',
    requiredConcepts: ['length is part of type', 'fixed compile-time / stack size'],
    explanation: 'Because fixed arrays store `N` elements contiguously inline on the stack with a compile-time-known size, `N` is encoded directly into the type `[T; N]`, making `[u8; 3]` and `[u8; 4]` distinct types.',
    propertyTakeaway: 'Array length `N` is part of the static type `[T; N]`, fixing its inline size at compile time.',
    source: 'curated',
    compilerVerified: true,
  },
];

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
    },
  },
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
