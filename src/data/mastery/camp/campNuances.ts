import type {
  DrillDifficulty,
  DrillSkillFocus,
  PredictOutcomeCategory,
} from '../../../types/workbench.ts';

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
  microSkillId?: string;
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
  /** Server-issued HMAC-SHA256 signature binding AI-generated rubric fields for /api/camp/grade-explanation. */
  rubricSignature?: string;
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
  {
    id: 'bit-nibble-hex-xor',
    label: '4-bit nibble-to-hex grouping (`0b1010_1111 == 0xAF`), dyadic fractions, and `^` XOR vs power trap',
    shortLabel: 'Nibbles, dyadics & ^ XOR',
    lessons: [2, 9],
    skillFocus: 'numeric-overflow-casts',
    specRefs: ['§8.2.4', '§10.1.2', 'IEEE 754 §3.2'],
    invariant: 'Each hex digit maps to 4 binary bits, only dyadic fractions (`k / 2^n`) terminate in base 2, and `^` in Rust is bitwise XOR—never exponentiation.',
  },
  {
    id: 'bit-shift-mask-to-bits',
    label: 'Shift/mask (`<<`, `>>`, `&`, `|`) field packing & `.to_bits()` raw bit X-rays vs `as u32` truncation',
    shortLabel: 'Shifts, masks & .to_bits()',
    lessons: [6, 8, 10],
    skillFocus: 'ieee754-formats-bits',
    specRefs: ['§8.2.4', '§8.2.7', 'IEEE 754 §3.4'],
    invariant: '`.to_bits()` reinterprets the exact IEEE 754 bit pattern without converting the numeric value, whereas `as u32` truncates mathematically; bit shifts require parentheses around masks.',
  },
  {
    id: 'ieee754-radix2-precision-cliff',
    label: 'IEEE 754 §3.2–§3.3 radix-2 dyadic exactness vs `binary32` (`p = 24`) `2^24 + 1` cliff',
    shortLabel: 'Radix-2 & 2^p cliff',
    lessons: [2, 7, 9, 11],
    skillFocus: 'ieee754-formats-bits',
    specRefs: ['IEEE 754 §3.2', 'IEEE 754 §3.3', 'Table 3.2'],
    invariant: 'In radix 2, only dyadic fractions (`k / 2^n`) terminate, and at `2^p` (`16,777,216` in `f32`) the quantum step `2^q` reaches `2`, rounding `2^p + 1` back to `2^p`.',
  },
  {
    id: 'ieee754-biased-exp-hidden-bit',
    label: 'IEEE 754 §3.4 & §3.6 `(S, E, T)` bit unpacking, exponent bias (`127`/`1023`), and implicit leading `1` bit',
    shortLabel: '(S, E, T) & hidden 1-bit',
    lessons: [6, 10, 12],
    skillFocus: 'ieee754-formats-bits',
    specRefs: ['IEEE 754 §3.4(c)', 'IEEE 754 §3.6', 'Table 3.5'],
    invariant: 'Normal floats (`1 <= E <= 2^w - 2`) omit the implicit leading `d0 = 1` bit and decode as `(-1)^S * 2^(E - bias) * (1 + 2^(1-p) * T)`.',
  },
  {
    id: 'ieee754-subnormal-signed-zero',
    label: 'IEEE 754 §3.4(d)–(e) reserved `E = 0`: subnormal fixed `emin` (`d0 = 0`) & signed zeros (`-0.0 == +0.0` vs `.to_bits()`)',
    shortLabel: 'Subnormals & ±0.0',
    lessons: [7, 12, 13],
    skillFocus: 'ieee754-formats-bits',
    specRefs: ['IEEE 754 §3.3', 'IEEE 754 §3.4(d)–(e)'],
    invariant: 'At `E = 0`, `T != 0` clamps the exponent to `emin = 1 - emax` with implicit `d0 = 0` (`2^-149` quantum), while `T = 0` encodes `+0.0`/`-0.0` (`==` is `true`, `.to_bits()` and `1.0 / ±0.0` differ).',
  },
  {
    id: 'ieee754-nan-inf-payload-cohorts',
    label: 'IEEE 754 §3.4(a)–(b) & §3.5 `E = 2^w - 1` (`±Inf` vs `qNaN`/`sNaN` `d1` bit & payloads) and decimal cohorts',
    shortLabel: 'Inf, qNaN/sNaN & cohorts',
    lessons: [6, 8, 14],
    skillFocus: 'ieee754-formats-bits',
    specRefs: ['IEEE 754 §3.4(a)–(b)', 'IEEE 754 §3.5', '§8.2.15'],
    invariant: 'At `E = 2^w - 1`, `T = 0` is `±Infinity` and `T != 0` is `NaN` with top bit `d1 = 1` (`qNaN`) vs `d1 = 0` (`sNaN`); decimal formats use `bias = emax + p - 2` and cohorts of size `p - n + 1`.',
  },
];

export const CAMP_NUANCE_BY_ID: Readonly<Record<string, CampNuanceSpec>> = Object.fromEntries(
  CAMP_NUANCES.map((n) => [n.id, n])
);
