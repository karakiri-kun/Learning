import type { DrillDifficulty, DrillSkillFocus } from '../../types/workbench.ts';

export const SKILL_FOCUS_META: Record<
  DrillSkillFocus,
  { label: string; shortLabel: string; description: string; lessons: readonly number[] }
> = {
  auto: {
    label: 'Auto (Weak Spots)',
    shortLabel: 'Auto',
    description: 'Adapts automatically to your recent rustc errors and missed properties.',
    lessons: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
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
    lessons: [1, 2, 6, 9, 11, 14],
  },
  'unicode-scalars': {
    label: 'Unicode Scalar Rules',
    shortLabel: 'Unicode char',
    description: '4-byte Unicode scalar rules, surrogate rejection (0xD800..=0xDFFF), and char casts.',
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
      'Comparison operators (==, !=, <, >, <=, >=, §8.2.8), chained-comparison prohibition, logical precedence (! > && > ||, §8.2.9), and bitwise shifts/masks.',
    lessons: [1, 7, 8, 10, 12, 13, 14],
  },
  'ieee754-formats-bits': {
    label: 'IEEE 754-2019 Formats & Bit Encodings',
    shortLabel: 'IEEE 754 Float Bits',
    description:
      'Binary fractions, bitwise shifts/masks, Clause 3 specification levels, (S, E, T) bit layout, bias & implicit leading bit, subnormals, signed zero, Inf/NaN payloads, and decimal cohorts.',
    lessons: [2, 6, 7, 9, 10, 11, 12, 13, 14],
  },
  'compound-nesting': {
    label: 'Compound Nesting (Multi-Lesson)',
    shortLabel: 'Compound Mix',
    description: 'Combining bool, numbers, char, tuples, arrays, and IEEE 754 float bits inside nested structures.',
    lessons: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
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
 * 30 spec-locked, non-trivial Predict-rustc mastery questions derived directly from
 * Rust Reference Ch. 8 & 10 (§10.1.1, §10.1.2, §10.1.3, §10.1.6, §10.1.7, §8.2.1, §8.2.4, §8.2.8, §8.2.9, §8.2.15)
 * and IEEE Std 754-2019 Clause 3 (§3.1–§3.7, Tables 3.1–3.7).
 * Every snippet stays 100% inside beginner-approved syntax (zero Vec, &str, loops, or generics).
 */
