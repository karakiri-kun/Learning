import type { DrillDifficulty } from '../../types/workbench.ts';
import type { MicroSkillId } from '../microSkillGraph.ts';

/**
 * Lightweight structural index of curated Predict-rustc questions, coding drills,
 * and Training Camp nuance IDs.
 *
 * Used by eager curriculum gates, micro-skill diagnostics, telemetry, and storage
 * sanitizers so the Home route never has to eagerly download the full ~300 KB
 * `mastery-problem-bank` chunk (code snippets, prompts, choices, verification harnesses).
 *
 * 1-to-1 parity with `MASTERY_PREDICT_BANK`, `PROBLEM_BANK_RECORDS`, and `CAMP_NUANCES`
 * is enforced by `src/data/problemBankValidation.test.ts`.
 */

export interface PredictIndexEntry {
  readonly id: string;
  readonly lessons: readonly number[];
  readonly maxLessonRequired: number;
  readonly microSkillId: MicroSkillId;
  readonly difficulty: DrillDifficulty;
}

export interface CodingDrillIndexEntry {
  readonly id: string;
  readonly lessons: readonly number[];
  readonly maxLessonRequired: number;
  readonly microSkillId: MicroSkillId;
  readonly title: string;
  readonly solvedDrillKey: string;
  readonly legacySolvedDrillKey: string;
}

type RawPredictTuple = readonly [
  id: string,
  lessons: readonly number[],
  microSkillId: MicroSkillId,
  difficulty: DrillDifficulty,
];

type RawDrillTuple = readonly [
  id: string,
  lessons: readonly number[],
  microSkillId: MicroSkillId,
  mode: string,
  title: string,
  hash: string,
];

const RAW_PREDICT_INDEX: readonly RawPredictTuple[] = [
  ["pred-shadow-type-change",[1,2],"kc-l1-2","edge-case"],
  ["pred-bool-cast-chain",[1,2,6],"kc-l6-3","edge-case"],
  ["pred-u8-debug-runtime-panic",[2],"kc-l2-2","spec-deep-dive"],
  ["pred-mixed-width-int",[2],"kc-l2-1","standard"],
  ["pred-i8-min-negation",[2],"kc-l2-2","spec-deep-dive"],
  ["pred-float-trunc-cast",[2,6],"kc-l6-2","edge-case"],
  ["pred-char-surrogate-escape",[3],"kc-l3-3","edge-case"],
  ["pred-char-to-u32-and-u8",[2,3,6],"kc-l3-3","spec-deep-dive"],
  ["pred-char-u8-as-char",[2,3,6],"kc-l6-3","edge-case"],
  ["pred-bool-shadowing-no-mut",[1],"kc-l1-2","standard"],
  ["pred-char-null-vs-ascii-zero",[2,3],"kc-l3-2","standard"],
  ["pred-float-f32-f64-mismatch",[2],"kc-l2-3","standard"],
  ["pred-exp-l1-1-rebind-no-mut",[1],"kc-l1-1","standard"],
  ["pred-exp-l1-2-mut-double-flip",[1],"kc-l1-2","standard"],
  ["pred-exp-l1-3-shadow-inner-immutable",[1],"kc-l1-3","edge-case"],
  ["pred-exp-l2-1-i16-u16-add",[2],"kc-l2-1","standard"],
  ["pred-exp-l2-2-i8-min-asymmetry",[2],"kc-l2-2","edge-case"],
  ["pred-exp-l2-3-neg-int-div-trunc",[2],"kc-l2-3","edge-case"],
  ["pred-exp-l3-1-double-quote-char",[3],"kc-l3-1","standard"],
  ["pred-exp-l3-2-unicode-escape-size",[3],"kc-l3-2","standard"],
  ["pred-exp-l3-3-surrogate-escape-reject",[3],"kc-l3-3","edge-case"],
  ["pred-1-tuple-comma",[2,4],"kc-l4-3","standard"],
  ["pred-unit-type-let",[1,4],"kc-l4-3","edge-case"],
  ["pred-tuple-destructure-copy",[2,4],"kc-l4-1","spec-deep-dive"],
  ["pred-nested-tuple-dot-index",[2,3,4],"kc-l4-2","spec-deep-dive"],
  ["pred-array-repeat-vs-literal",[2,5],"kc-l5-2","standard"],
  ["pred-array-len-in-type",[5],"kc-l5-1","edge-case"],
  ["pred-array-index-usize-vs-i32",[2,5],"kc-l5-3","edge-case"],
  ["pred-array-runtime-bounds-panic",[2,5],"kc-l5-3","spec-deep-dive"],
  ["pred-compound-array-of-tuples",[1,2,3,4,5],"kc-l5-1","spec-deep-dive"],
  ["pred-exp-l4-1-tuple-order-type",[4],"kc-l4-1","standard"],
  ["pred-exp-l4-2-singleton-parens",[4],"kc-l4-2","edge-case"],
  ["pred-exp-l4-3-unit-value",[4],"kc-l4-3","standard"],
  ["pred-exp-l5-1-array-len-type",[5],"kc-l5-1","standard"],
  ["pred-exp-l5-2-repeat-initializer",[5],"kc-l5-2","standard"],
  ["pred-exp-l5-3-i32-index-error",[5],"kc-l5-3","edge-case"],
  ["pred-cast-int-as-bool-forbidden",[1,2,6],"kc-l6-3","standard"],
  ["pred-op-chained-comparison",[1,2,7,8],"kc-l7-3","standard"],
  ["pred-op-precedence-and-or",[1,8],"kc-l8-1","edge-case"],
  ["pred-op-tuple-char-ordering",[2,3,4,7],"kc-l7-2","spec-deep-dive"],
  ["pred-op-boolean-xor-vs-not-equal",[1,7,8],"kc-l8-3","standard"],
  ["pred-bool-immutable-reassign",[1],"kc-l1-1","standard"],
  ["pred-bool-double-negation",[1],"kc-l1-3","standard"],
  ["pred-char-double-quotes-error",[3],"kc-l3-1","standard"],
  ["pred-tuple-arity-mismatch",[4],"kc-l4-1","standard"],
  ["pred-cast-narrowing-truncation",[6],"kc-l6-1","edge-case"],
  ["pred-comp-mixed-int-types",[7],"kc-l7-1","standard"],
  ["pred-logic-short-circuit-safe",[8],"kc-l8-2","edge-case"],
  ["pred-comp-bool-ordering",[1,7],"kc-l7-2","edge-case"],
  ["pred-exp-l6-1-u16-to-u8-wrap",[6],"kc-l6-1","standard"],
  ["pred-exp-l6-2-float-to-i8-sat",[6],"kc-l6-2","edge-case"],
  ["pred-exp-l6-3-int-to-bool-reject",[6],"kc-l6-3","standard"],
  ["pred-exp-l7-1-chained-cmp-reject",[7],"kc-l7-1","standard"],
  ["pred-exp-l7-2-lexicographic-tuple-cmp",[7],"kc-l7-2","standard"],
  ["pred-exp-l7-3-nan-ne-self",[7],"kc-l7-3","edge-case"],
  ["pred-exp-l8-1-precedence-and-or",[8],"kc-l8-1","standard"],
  ["pred-exp-l8-2-short-circuit-div-zero",[8],"kc-l8-2","edge-case"],
  ["pred-exp-l8-3-bitwise-not-u8",[8],"kc-l8-3","standard"],
  ["pred-ieee754-prelim-binary-fractions",[9],"kc-l9-2","standard"],
  ["pred-ieee754-prelim-pack-unpack-bits",[10],"kc-l10-1","standard"],
  ["pred-ieee754-f32-precision-cliff",[11],"kc-l11-3","edge-case"],
  ["pred-ieee754-binary32-pack-bits",[10,12],"kc-l12-3","standard"],
  ["pred-ieee754-signed-zero-bits-recip",[13],"kc-l13-3","edge-case"],
  ["pred-ieee754-nan-self-equality-bits",[14],"kc-l14-2","edge-case"],
  ["pred-ieee754-subnormal-bridge-min-positive",[12,13],"kc-l13-2","spec-deep-dive"],
  ["pred-ieee754-saturating-inf-nan-casts",[6,14],"kc-l14-3","spec-deep-dive"],
  ["pred-ieee754-to-bits-type-strictness",[2,10,12],"kc-l12-1","standard"],
  ["pred-ieee754-snan-vs-qnan-d1-bit",[8,12,14],"kc-l14-1","spec-deep-dive"],
  ["pred-ieee754-prelim-nibble-hex-grouping",[2,9],"kc-l9-1","standard"],
  ["pred-ieee754-prelim-float-caret-error",[8,9],"kc-l9-3","edge-case"],
  ["pred-ieee754-prelim-to-bits-vs-as-cast",[6,10],"kc-l10-3","standard"],
  ["pred-ieee754-prelim-shift-mask-field",[8,10],"kc-l10-2","edge-case"],
  ["pred-ieee754-emin-qmin-formula",[2,11],"kc-l11-1","standard"],
  ["pred-ieee754-level2-significand-views",[9,11],"kc-l11-2","standard"],
  ["pred-ieee754-binary64-exp-bias-1023",[10,12],"kc-l12-2","standard"],
  ["pred-ieee754-subnormal-linear-step",[11,13],"kc-l13-1","standard"],
  ["pred-exp-l9-1-dyadic-exact-equality",[9],"kc-l9-1","standard"],
  ["pred-exp-l9-2-tenth-bits-rounding",[9],"kc-l9-2","edge-case"],
  ["pred-exp-l9-3-to-bits-ulp-delta",[9],"kc-l9-3","edge-case"],
  ["pred-exp-l10-1-logical-vs-arith-shift",[10],"kc-l10-1","edge-case"],
  ["pred-exp-l10-2-to-bits-vs-as-u32",[10],"kc-l10-2","standard"],
  ["pred-exp-l10-3-from-bits-pack",[10],"kc-l10-3","edge-case"],
  ["pred-exp-l11-1-spec-levels",[11],"kc-l11-1","standard"],
  ["pred-exp-l11-2-format-params-f64",[11],"kc-l11-2","standard"],
  ["pred-exp-l11-3-derived-emin-qmin",[11],"kc-l11-3","edge-case"],
  ["pred-exp-l12-1-bit-partition-f32",[12],"kc-l12-1","standard"],
  ["pred-exp-l12-2-biased-exp-sub-one",[12],"kc-l12-2","standard"],
  ["pred-exp-l12-3-hidden-bit-1-5",[12],"kc-l12-3","edge-case"],
  ["pred-exp-l13-1-neg-zero-recip",[13],"kc-l13-1","edge-case"],
  ["pred-exp-l13-2-subnormal-d0-zero",[13],"kc-l13-2","edge-case"],
  ["pred-exp-l13-3-subnormal-to-normal-ulp",[13],"kc-l13-3","edge-case"],
  ["pred-exp-l14-1-all-ones-inf-vs-nan",[14],"kc-l14-1","standard"],
  ["pred-exp-l14-2-qnan-vs-snan-bit",[14],"kc-l14-2","edge-case"],
  ["pred-exp-l14-3-binary-cohort-uniqueness",[14],"kc-l14-3","edge-case"],
];

const RAW_CODING_DRILL_INDEX: readonly RawDrillTuple[] = [
  ["curated-l1-kc1-immutable-lock",[1],"kc-l1-1","fix-bug","KC 1.1 · Preserve Immutable Binding Lock Without Illicit Reassignment (`E0384`)","4f-ce6251c"],
  ["curated-l1-bug-immutable-bool",[1],"kc-l1-2","fix-bug","KC 1.2 · Enable In-Place `bool` Reassignment Under Fixed Static Type (`E0384`)","2l-8d580f7"],
  ["curated-l1-scratch-bool-shadow",[1],"kc-l1-3","scratch-challenge","KC 1.3 · Lexical `let` Shadowing With Logical Negation (`!`) and Zero `mut`","g-1c49bec7"],
  ["curated-l2-bug-int-width-mismatch",[2],"kc-l2-1","fix-bug","KC 2.1 · Resolve Mixed Integer Widths in Binary Addition (`E0308`)","3k-33f3477"],
  ["curated-l2-kc2-twos-complement-bounds",[2],"kc-l2-2","fix-bug","KC 2.2 · Fix Signed 8-Bit Two's-Complement Range Overflow (`i8` vs `u8`)","3f-0d64136"],
  ["curated-l2-kc3-overflow-and-trunc-div",[2],"kc-l2-3","fix-bug","KC 2.3 · Prevent `u8` Debug Arithmetic Overflow Panic & Verify Truncating Division","46-f9632dc"],
  ["curated-l3-bug-char-quotes",[3],"kc-l3-1","fix-bug","KC 3.1 · Distinguish Single-Quoted `char` Scalar From Double-Quoted `&str` (`E0308`)","2x-abd1503"],
  ["curated-l3-kc2-ascii-vs-unicode-escape",[3],"kc-l3-2","fix-bug","KC 3.2 · Fix Out-of-Range `\\xNN` Escape Using braced `\\u{...}` Unicode Scalar Syntax","3j-879bd1e"],
  ["curated-l3-kc3-surrogate-hole-boundary",[3],"kc-l3-3","fix-bug","KC 3.3 · Repair Forbidden UTF-16 Surrogate Escape (`0xD800..=0xDFFF`) to Legal Boundary `0xE000`","5u-3c8a3b7"],
  ["curated-checkpoint-l3-scalars",[1,2,3],"kc-l3-1","fix-bug","Lessons 1–3 Synthesis: Shadowed `bool`, Hex `u8`, and Single-Quoted `char` Scalar","4m-a121328"],
  ["curated-l4-kc1-tuple-order-index",[4],"kc-l4-1","fix-bug","KC 4.1 · Fix Heterogeneous Tuple Type Order & Dot-Index Field Alignment (`E0308`)","5o-30bc52a"],
  ["curated-l4-bug-tuple-arity",[4],"kc-l4-2","fix-bug","KC 4.2 · Disambiguate 1-Element Tuple `(i32,)` From Parenthesized Expression `(7)`","31-12d976a"],
  ["curated-l4-kc3-destructure-and-unit",[4],"kc-l4-3","fix-bug","KC 4.3 · Fix Per-Binding `mut` in Tuple Destructuring & Zero-Sized Unit `()`","5l-696b472"],
  ["camp-bug-singleton-tuple",[4,2],"kc-l4-2","fix-bug","Fix Missing Trailing Comma on 1-Element Tuple `(u8,)`","34-50db3d2"],
  ["curated-l5-kc1-array-type-signature",[5],"kc-l5-1","fix-bug","KC 5.1 · Align Fixed-Size Array Type Signature `[T; N]` With Homogeneous Elements","2e-27762a5"],
  ["curated-l5-kc2-repeat-initializer",[5],"kc-l5-2","fix-bug","KC 5.2 · Fix Array Repeat Initializer `[val; N]` vs. 2-Element Comma List `[val, N]`","2c-bec900d"],
  ["curated-l5-bug-array-usize",[5],"kc-l5-3","fix-bug","KC 5.3 · Enforce Strict `usize` Array Indexing Invariant (`E0277`)","3z-a5f8c57"],
  ["curated-checkpoint-l5-compounds",[1,2,3,4,5],"kc-l5-3","fix-bug","Track I Capstone (Lessons 1–5): Tuple-in-Array Indexing & 1-Tuple Disambiguation","71-7b765ad"],
  ["camp-scratch-singleton-tuple-array",[4,5],"kc-l5-2","scratch-challenge","Nested 1-Element Tuple Repeat Array + Pattern Destructuring","i-e55fb55d"],
  ["curated-l6-kc1-int-trunc-sign-ext",[6],"kc-l6-1","fix-bug","KC 6.1 · Explicit Integer-to-Integer `as` Narrowing Truncation & Sign Extension","4w-df6a2f3"],
  ["curated-l6-bug-explicit-cast",[6],"kc-l6-2","fix-bug","KC 6.2 · Float-to-Integer Truncation Toward Zero via Explicit `as` Cast","33-524eff0"],
  ["curated-l6-kc3-char-bool-cast-matrix",[6],"kc-l6-3","fix-bug","KC 6.3 · Fix Asymmetric `char` & `bool` Primitive Cast Matrix (`E0604`)","4w-23779ab"],
  ["curated-l7-kc1-non-associative-cmp",[7],"kc-l7-1","fix-bug","KC 7.1 · Decompose Non-Associative Chained Comparisons","79-886c8b8"],
  ["curated-l7-bug-comparison-types",[7],"kc-l7-2","fix-bug","KC 7.2 · Unify Mixed-Width Operands in Relational Comparison (`u8` vs `u16`)","3l-d7940f7"],
  ["curated-l7-kc3-nan-unordered",[7],"kc-l7-3","fix-bug","KC 7.3 · Detect IEEE 754 `NaN` Using Non-Reflexive Inequality (`x != x`)","5n-c4d242f"],
  ["curated-l8-bug-bitwise-precedence",[8],"kc-l8-1","fix-bug","KC 8.1 · Fix Misplaced C-Style Parens in Bitwise `&` vs. `==` Precedence (`E0277`)","3k-9575190"],
  ["curated-l8-kc2-short-circuit-guard",[8],"kc-l8-2","fix-bug","KC 8.2 · Prevent Out-of-Bounds Panic Using Lazy Short-Circuit `&&` Instead of Eager `&`","4q-4b0baee"],
  ["curated-l8-kc3-context-sensitive-not",[8],"kc-l8-3","fix-bug","KC 8.3 · Apply Context-Sensitive `!` for Integer Bitwise One’s-Complement (`~x` Error)","5j-13ea225"],
  ["camp-bug-shadowing-vs-mut",[1,4,6],"kc-l1-3","fix-bug","Fix Type-Changing Reassignment Into Tuple via Lexical Shadowing","43-6a96b7a"],
  ["camp-bug-char-u8-only",[3,4,6],"kc-l6-3","fix-bug","Fix Invalid `u32 as char` Cast (`E0604`)","4h-47344ef"],
  ["camp-bug-array-usize-index",[5,6],"kc-l5-3","fix-bug","Fix Non-`usize` Array Index (`E0277`)","3y-d721bcb"],
  ["camp-bug-explicit-int-cast",[2,6],"kc-l6-1","fix-bug","Fix Missing Explicit `as` Cast on Narrowing Signed Integer","3n-2a5eba9"],
  ["camp-bug-chained-comparison",[7,8],"kc-l7-1","fix-bug","Fix Chained Comparison Operator Error With Logical Conjunction","34-d94b6fc"],
  ["camp-scratch-shadowing-chain",[1,4,6],"kc-l1-3","scratch-challenge","Triple Type-Changing Shadow Chain Without `mut`","k-0cd0fb73"],
  ["camp-scratch-twos-complement-cast",[2,6],"kc-l6-1","scratch-challenge","Signed Narrowing Truncation + Unsigned Zero-Extension","i-d5ba1b4a"],
  ["camp-scratch-char-scalar-roundtrip",[3,4,6],"kc-l6-3","scratch-challenge","Legal `u8 as char` Scalar Roundtrip Into Tuple","k-221fbe94"],
  ["camp-scratch-array-bool-index",[1,5,6,7],"kc-l5-3","scratch-challenge","Mutable Repeat Array Indexed by `bool as usize`","m-f93fa3d9"],
  ["camp-scratch-bitwise-logic-precedence",[7,8],"kc-l8-1","scratch-challenge","Bitwise Masking (`&`, `^`) Paired With Logical Guards","i-a1f0861c"],
  ["curated-l9-bug-scientific-notation",[9],"kc-l9-1","fix-bug","KC 9.1 · Fix Float `^` XOR Misuse With Scientific Notation & Exact Dyadic Sum","47-bcac9dc"],
  ["curated-l9-kc2-dyadic-vs-non-dyadic",[9],"kc-l9-2","fix-bug","KC 9.2 · Contrast Exact Dyadic `3/8` (`0.375`) vs. Infinite Repeating Binary `1/10` (`0.1`)","5s-038cd3c"],
  ["curated-l9-kc3-ulp-discrepancy-to-bits",[9],"kc-l9-3","fix-bug","KC 9.3 · Prove 1-ULP RoundTiesToEven Discrepancy Between `0.1 + 0.2` and `0.3` via `.to_bits()`","6e-368b1e9"],
  ["curated-l10-kc1-logical-vs-arithmetic-shift",[10],"kc-l10-1","fix-bug","KC 10.1 · Fix Arithmetic Sign-Extension Trap by Shifting Unsigned `u8` (`>> 7`)","3t-1add354"],
  ["curated-l10-bug-to-bits-vs-as",[10],"kc-l10-2","fix-bug","KC 10.2 · Extract IEEE 754 Sign Bit Using `.to_bits()` Instead of Numeric `as u32`","4f-0e397a7"],
  ["curated-l10-kc3-clear-and-from-bits",[10],"kc-l10-3","fix-bug","KC 10.3 · Clear Sign Bit With `& !mask` and Reconstruct `f32::from_bits`","6l-8779886"],
  ["camp-bug-nibble-xor-vs-pow",[9,6],"kc-l9-1","fix-bug","Fix Mixed-Width Nibble XOR & Hex Mask (`E0308`)","5t-25e9414"],
  ["camp-scratch-bit-pack-unpack",[10,9],"kc-l10-3","scratch-challenge","Pack & Unpack Bitfields With `<<`, `|`, `>>`, `&`, and `.to_bits()`","j-6580936b"],
  ["curated-l11-kc1-four-levels",[11],"kc-l11-1","fix-bug","KC 11.1 · Contrast Level 2 Algebraic Value Equality (`+0.0 == -0.0`) Against Level 4 Bit Strings","6z-2bd62f2"],
  ["curated-l11-kc2-format-parameters",[11],"kc-l11-2","fix-bug","KC 11.2 · Fix IEEE 754 Table 3.2 Significand Precision `p` (`p = t + 1`) for `binary32` & `binary64`","40-3745cc5"],
  ["curated-l11-bug-emin-qmin",[11],"kc-l11-3","fix-bug","KC 11.3 · Derive IEEE 754 `binary32` `emin` and Subnormal Quantum `qmin` From `(p, emax)`","4b-e43937e"],
  ["curated-l12-bug-binary32-unpack",[12],"kc-l12-1","fix-bug","KC 12.1 · Repair `binary32` `(S, E, T)` Interchange Bit-Field Shift Off-By-One Bug","67-6b767cb"],
  ["curated-l12-kc2-biased-exponent-decode",[12],"kc-l12-2","fix-bug","KC 12.2 · Decode Unbiased Exponent `e = E - bias` From `binary32` Biased Field `E`","5m-63057b7"],
  ["curated-l12-kc3-hidden-bit-synthesis",[12],"kc-l12-3","fix-bug","KC 12.3 · Synthesize `+1.5_f32` via `f32::from_bits` Accounting for Implicit Leading `d0 = 1`","74-e0b275c"],
  ["camp-bug-ieee754-exp-unpack",[6,10,11,12],"kc-l12-2","fix-bug","Fix `binary64` Biased Exponent Type Mismatch (`E0308`)","66-e68226f"],
  ["curated-l13-kc1-signed-zero-reciprocals",[13],"kc-l13-1","fix-bug","KC 13.1 · Construct `-0.0_f32` From Raw Bit `0x8000_0000` & Verify Signed Zero Equality","8e-f8a56d7"],
  ["curated-l13-kc2-subnormal-exponent-law",[13],"kc-l13-2","fix-bug","KC 13.2 · Fix the Subnormal Exponent Trap (`e = emin = -126`, NOT `0 - 127 = -127`)","6w-0d15337"],
  ["curated-l13-bug-subnormal-bridge",[13],"kc-l13-3","fix-bug","KC 13.3 · Verify Smooth Subnormal-to-Normal 1-ULP Carry Into `f32::MIN_POSITIVE`","6k-858f332"],
  ["curated-l14-kc1-infinity-vs-nan-boundary",[14],"kc-l14-1","fix-bug","KC 14.1 · Distinguish Exact Infinity (`E = 255, T = 0`) From `NaN` (`E = 255, T != 0`)","87-0b0a91b"],
  ["curated-l14-bug-qnan-payload",[14],"kc-l14-2","fix-bug","KC 14.2 · Isolate 22-Bit `qNaN` Diagnostic Payload Excluding Quiet Bit `d1` (Bit 22)","6k-4544d4b"],
  ["curated-l14-kc3-binary-cohort-uniqueness",[14],"kc-l14-3","fix-bug","KC 14.3 · Prove Binary Format Cohort Uniqueness (`1.0_f32` Has Exactly One Canonical Encoding)","8f-00eddd1"],
  ["camp-scratch-ieee754-pack-and-unpack",[10,11,12,13,14],"kc-l14-2","scratch-challenge","Synthesize a `binary32` Normal Float & Decode a `qNaN` Payload","t-33d88823"],
];

export const CAMP_NUANCE_IDS: readonly string[] = [
  "shadowing-vs-mut",
  "int-wrap-truncation",
  "float-sat-cast",
  "char-u8-vs-u32",
  "tuple-singleton-unit",
  "array-type-len-usize",
  "nan-partial-order",
  "no-chained-cmp",
  "short-circuit-vs-bitwise",
  "op-precedence-bool-xor",
  "nested-destructure-mut",
  "literal-inference-collision",
  "bit-nibble-hex-xor",
  "bit-shift-mask-to-bits",
  "ieee754-radix2-precision-cliff",
  "ieee754-biased-exp-hidden-bit",
  "ieee754-subnormal-signed-zero",
  "ieee754-nan-inf-payload-cohorts"
];

export const VALID_CAMP_NUANCE_ID_SET: ReadonlySet<string> = new Set(CAMP_NUANCE_IDS);

export const PREDICT_BANK_INDEX: readonly PredictIndexEntry[] = RAW_PREDICT_INDEX.map(
  ([id, lessons, microSkillId, difficulty]) => ({
    id,
    lessons,
    maxLessonRequired: Math.max(...lessons),
    microSkillId,
    difficulty,
  })
);

export const PREDICT_INDEX_BY_ID: ReadonlyMap<string, PredictIndexEntry> = new Map(
  PREDICT_BANK_INDEX.map((entry) => [entry.id, entry])
);

export const CODING_DRILL_INDEX: readonly CodingDrillIndexEntry[] = RAW_CODING_DRILL_INDEX.map(
  ([id, lessons, microSkillId, mode, title, hash]) => {
    const legacySolvedDrillKey = `${mode}:${title.trim().toLowerCase()}`;
    const solvedDrillKey = hash ? `${legacySolvedDrillKey}#${hash}` : legacySolvedDrillKey;
    return {
      id,
      lessons,
      maxLessonRequired: Math.max(...lessons),
      microSkillId,
      title,
      solvedDrillKey,
      legacySolvedDrillKey,
    };
  }
);

/**
 * Checks whether a coding-drill record matches any identifier in `solvedDrills`
 * across its curated record ID (`r.id`), fingerprinted solved-drill key (`mode:title#hash`),
 * or legacy title key (`mode:title`).
 */
export function isCodingDrillRecordSolved(
  record: { id: string; solvedDrillKey?: string; legacySolvedDrillKey?: string },
  solvedDrills: ReadonlySet<string>
): boolean {
  if (solvedDrills.has(record.id)) return true;
  if (record.solvedDrillKey && solvedDrills.has(record.solvedDrillKey)) return true;
  if (record.legacySolvedDrillKey) {
    if (solvedDrills.has(record.legacySolvedDrillKey)) return true;
    const prefix = `${record.legacySolvedDrillKey}#`;
    for (const key of solvedDrills) {
      if (key.startsWith(prefix)) return true;
    }
  }
  return false;
}
