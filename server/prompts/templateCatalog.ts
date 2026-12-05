import type { DrillDifficulty, DrillSkillFocus } from '../../shared/types.ts';

export const SCRATCH_THEMES = [
  'smart thermostat control',
  'arcade cabinet scoreboard',
  'rocket launch pre-flight checks',
  'automated greenhouse sensor',
  'vending machine slot state',
  'subway turnstile gate',
  'retro pixel tile map',
  'coffee roaster timer',
  'battery pack monitor',
  'library book kiosk',
  'warehouse conveyor sorter',
  'weather buoy telemetry',
];

export const BUG_ANGLES_BY_LESSON: Record<number, string[]> = {
  1: [
    'mutability lock (forgetting let mut) combined with boolean logic (!, &&, ||)',
    'assigning an integer (1 or 0) to a bool variable and flipping a flag',
    'wrong type annotation or trying to invert a number instead of a bool',
    'combining multiple bool flags where one variable needs mutability and another has a type mismatch',
  ],
  2: [
    'overflowing a u8/i8 literal (e.g. 300u8 or -1u8) or mismatched signed vs unsigned addition',
    'mixing integer and floating-point types (i32 + f64) without matching types',
    'using a negative literal on an unsigned type or overflowing i8 (-128..=127)',
    'mismatched literal suffixes (u16 vs u32) and underscore/hex/binary literal typos',
  ],
  3: [
    'using double quotes instead of single quotes for a char literal',
    'putting two characters inside a single-quoted char literal or assigning a u8 byte to a char',
    'confusing char (4-byte Unicode scalar) with u32 or an invalid Unicode escape',
  ],
  4: [
    'wrong tuple field index (out of range like .3 on a 3-tuple) or type mismatch in a tuple element',
    'destructuring a tuple with the wrong number of variables or forgetting mut before updating a tuple element',
    'mixing up the unit type () with a 1-tuple (x,) or swapping element types in a tuple annotation',
  ],
  5: [
    'mixing different element types inside a homogeneous [T; N] array',
    'array length annotation mismatch (e.g. [i32; 3] given 4 elements) or out-of-bounds index',
    'forgetting let mut before updating an array element or wrong repeat syntax [val; N]',
  ],
  6: [
    'casting a u16 or u32 directly as char (E0604: only u8 can be cast as char) or casting an integer as bool (E0054: cannot cast as bool)',
    'adding or assigning two different numeric types (e.g. u8 + u16 or i32 + f64) where an explicit as cast is missing or casts to the wrong target type',
    'casting a result to the wrong width/sign than the annotated variable type expects (e.g. let total: u16 = (a as u32) + (b as u32))',
  ],
  7: [
    'comparing mismatched integer or float types (e.g. u8 < u16 or i32 == f64) without an explicit as cast or matching types',
    'using assignment = instead of equality == or comparing incompatible tuple/array element types',
    'writing a chained comparison (e.g. 10 < x < 20) where a < b already produces a bool',
  ],
  8: [
    'joining a chained comparison (e.g. 10 < x < 20) without && or passing an integer to && / || / ! instead of a bool',
    'relying on wrong operator precedence between && and || without parentheses or applying ! to an integer when a boolean negation !(a < b) was intended',
    'assigning or combining booleans with mismatched types in a compound && / || / ^ expression',
  ],
  9: [
    'mixing integer power-of-two scale (i32) with f64 scientific significand without matching float types (E0277)',
    'mistyping a binary (0b) or hex (0x) literal width/value when matching decimal powers of two',
    'assuming non-dyadic decimal fractions like 0.1 + 0.2 equal 0.3 instead of powers-of-two fractions like 0.5 + 0.25 + 0.125',
  ],
  10: [
    'applying bitwise shifts (>> or <<) or masks (&) directly to an f32/f64 instead of calling .to_bits() first (E0369)',
    'forgetting parentheses around bit shifts or mixing u8 and u32 widths when packing/unpacking fields with <<, >>, &, and |',
    'confusing math truncation cast (val as u32) with raw bit inspection (val.to_bits())',
  ],
  11: [
    'mixing f32 (p=24, emax=127) and f64 (p=53, emax=1023) without an explicit as cast or assuming 2^24 + 1 is distinct in f32',
    'computing emin as -emax instead of 1 - emax or mixing integer exponent math (i32) with f32/f64 variables',
    'assuming non-dyadic decimal fractions like 0.1 + 0.2 equal 0.3 exactly in radix-2 floating-point format',
  ],
  12: [
    'unpacking binary32 (1/8/23, bias 127) or binary64 (1/11/52, bias 1023) fields with the wrong shift/mask widths or missing parentheses around bit shifts',
    'forgetting the implicit leading 1 bit (d0 = 1) when encoding or decoding a normal IEEE 754 significand T',
    'passing a signed i32 or f32 directly to f32::from_bits(u32) / f64::from_bits(u64) without matching unsigned bit-string width',
  ],
  13: [
    'treating subnormal numbers (E = 0, T != 0) as having an implicit leading 1 bit or exponent -127 instead of fixed emin = -126 and implicit leading 0',
    'comparing +0.0.to_bits() and (-0.0).to_bits() expecting equality (0x0000_0000 vs 0x8000_0000) or mixing u32 bit patterns with f32 values',
    'forgetting that 1.0 / 0.0 (+inf) and 1.0 / -0.0 (-inf) have opposite signs even though -0.0 == 0.0 is true',
  ],
  14: [
    'expecting NaN == NaN to be true (IEEE 754 NaN is unordered and unequal to itself) or confusing E = 255, T = 0 (Infinity) with E = 255, T != 0 (NaN)',
    'extracting the quiet vs signaling NaN bit d1 from the wrong bit position (bit 22 in binary32, bit 51 in binary64) or wrong payload mask',
    'miscomputing decimal format exponent bias (emax + p - 2) or cohort member count (p - n + 1) with mismatched integer types',
  ],
};

export const SKILL_FOCUS_INSTRUCTIONS: Record<Exclude<DrillSkillFocus, 'auto'>, string> = {
  'mutability-shadowing':
    'Focus specifically on let vs let mut, shadowing across types, or copy-on-destructure immutability rules.',
  'numeric-overflow-casts':
    'Focus specifically on integer/float bit-width limits, mixed-width strictness, negative unsigned literals, or explicit `as` casts (§8.2.15).',
  'unicode-scalars':
    'Focus specifically on 4-byte Unicode scalar char rules, single vs double quotes, surrogate rejection, or `u8 as char` / `char as u32`.',
  'tuple-shape-unit':
    'Focus specifically on tuple arity, 1-tuple trailing comma `(x,)`, unit `()`, nested tuple indexing `(t.0).1`, or tuple destructuring.',
  'array-types-bounds':
    'Focus specifically on fixed-size `[T; N]` type identity, repeat `[val; N]` vs literal syntax, homogeneous elements, or `usize` indexing & bounds.',
  'operators-precedence-logic':
    'Focus specifically on comparison operators (`==`, `!=`, `<`, `>`, `<=`, `>=`, §8.2.8), chained-comparison prohibition (`a < b && b < c`), logical precedence (`!` > `&&` > `||`, §8.2.9), or boolean XOR (`^`).',
  'ieee754-formats-bits':
    'Focus specifically on IEEE Std 754-2019 Clause 3 floating-point formats in Rust: radix-2 precision cliffs (`p=24` vs `p=53`), `.to_bits()` / `from_bits()` `(S, E, T)` unpacking, biased exponents & implicit leading bits, subnormals (`E=0, T!=0`), signed zeros (`-0.0 == 0.0` vs `.to_bits()`), `±Infinity`, `qNaN`/`sNaN` payloads, or decimal cohorts.',
  'compound-nesting':
    'Combine multiple lessons into a nested compound structure (e.g. an array of tuples `[(u16, char, bool); N]` or nested tuples with booleans, numbers, and chars).',
};

export const DIFFICULTY_INSTRUCTIONS: Record<DrillDifficulty, string> = {
  standard: 'Difficulty: Standard — clean, clear Rust Reference mechanics with concrete verifiable outcomes.',
  'edge-case':
    'Difficulty: Tricky Edge Case — design a non-trivial corner case where intuition from Python/JS/C fails (e.g., 1-tuple comma, shadowing type changes, usize indexing, integer width mismatch, char scalar bounds, chained comparisons, logical precedence).',
  'spec-deep-dive':
    'Difficulty: Spec Deep-Dive — demand precise mastery of multiple Rust Reference guarantees working together (e.g. compound nesting, destructuring copies vs mutation, compile-time vs runtime guarantees, lexicographical ordering) while staying 100% inside allowed beginner syntax.',
};
