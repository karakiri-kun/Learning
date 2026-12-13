/**
 * Curated Rust beginner "unexplained quirks" starter questions per lesson.
 * Grounded directly in The Rust Reference sections covered by Lessons 1–6.
 */
export const LESSON_QUIRK_PROMPTS: Record<number, string[]> = {
  1: [
    'Why does println! have an exclamation mark (!) at the end?',
    'Why does Rust refuse to treat 1 as true and 0 as false?',
    'Why are let variables locked (immutable) by default in Rust?',
  ],
  2: [
    'Why does Rust refuse to add a u8 and a u16 together?',
    'Why does let x = 10; default to i32 instead of u32?',
    'Why does Rust let you put underscores inside numbers like 1_000?',
  ],
  3: [
    'Why is a Rust char always 4 bytes instead of 1 byte?',
    'Why are single quotes \'R\' and double quotes "R" different types?',
    'Why does Rust reject Unicode surrogates like \\u{D800}?',
  ],
  4: [
    'Why does a 1-element tuple require a trailing comma like (99,)?',
    'What is the point of the 0-byte unit type ()?',
    'Why can\'t I index a tuple with a variable like tuple.i?',
  ],
  5: [
    'Why is the length N baked into an array\'s type [T; N]?',
    'Why must array index variables have type usize instead of i32?',
    'Why does arr[4] fail at compile time while arr[idx] panics at runtime?',
  ],
  6: [
    'Why can only u8 (and not u16 or u32) be cast directly as char?',
    'What happens when you cast 300u16 as u8 or -1i8 as u8?',
    'Why does Rust forbid casting a number as bool like 1u8 as bool?',
  ],
  7: [
    'Why does Rust refuse to compare a u8 and a u16 without an as cast?',
    'How does Rust compare two tuples like (2, \'Z\') < (2, \'a\')?',
    'Why does f64::NAN == f64::NAN evaluate to false in Rust?',
  ],
  8: [
    'Why does Rust reject chained comparisons like 10 < temp < 30 without &&?',
    'What is the difference between short-circuit && and single & on booleans?',
    'Why does && run before || when you combine them without parentheses?',
  ],
  9: [
    'Why does 0.1 + 0.2 not equal 0.3 in binary floats while 0.5 + 0.25 equals 0.75?',
    'Why do programmers use hex (0x0F) instead of writing out binary (0b0000_1111)?',
    'What does "floating point" actually mean in plain English?',
  ],
  10: [
    'What is the difference between 1.5_f32 as u32 and 1.5_f32.to_bits()?',
    'How does a bitmask like & 0x0f isolate only the bottom 4 bits of a number?',
    'Why does Rust refuse to run >> directly on an f32 without .to_bits() first?',
  ],
  11: [
    'Why does 16_777_216.0_f32 == 16_777_217.0_f32 evaluate to true in f32?',
    'Why is emin equal to 1 - emax (-126) instead of -emax (-127)?',
    'What is the difference between IEEE 754 Levels 1, 2, 3, and 4?',
  ],
  12: [
    'Why does IEEE 754 add a bias of 127 (or 1023) to the exponent field E?',
    'Why does a normal binary32 float get 24 bits of precision from a 23-bit field T?',
    'Why does f64::to_bits() return u64 instead of u32?',
  ],
  13: [
    'Why do subnormal numbers at E = 0 keep exponent -126 instead of -127?',
    'Why is -0.0 == +0.0 true even though their .to_bits() and 1.0 / ±0.0 differ?',
    'How does adding 1 to 0x007F_FFFF step smoothly to f32::MIN_POSITIVE?',
  ],
  14: [
    'Why does NaN == NaN evaluate to false while NaN.to_bits() == NaN.to_bits() is true?',
    'How does bit d1 separate a quiet NaN (qNaN) from a signaling NaN (sNaN)?',
    'What is a decimal cohort in IEEE 754 §3.5 and why do binary floats not have them?',
  ],
};

const ERROR_CODE_QUIRK_PROMPTS: Record<string, string> = {
  E0384: 'Why did rustc throw E0384 on my variable instead of letting me reassign it without `mut`?',
  E0308: 'Why did rustc reject my types with E0308 instead of converting them automatically?',
  E0425: 'Why did rustc report E0425 (cannot find value) in my scope?',
  E0609: 'Why did rustc report E0609 (no field) on my tuple or 1-tuple?',
  E0369: 'Why did rustc block my operator with E0369 across different numeric types?',
  E0604: 'Why does E0604 allow only `u8` to be cast directly `as char`?',
  E0054: 'Why does E0054 forbid casting an integer directly `as bool`?',
  OVERFLOW: 'Why did rustc reject my integer literal as overflowing its bit width?',
  BOUNDS: 'Why does Rust stop out-of-bounds array indexing instead of reading garbage memory?',
};

/**
 * Surfaces up to 2 telemetry-driven starter prompts derived from the learner's
 * most frequent recent compiler error codes in this lesson, ahead of the curated lesson quirks.
 */
export function getRankedLessonQuirks(
  lessonId: number,
  errorCounts?: Record<string, number>
): readonly string[] {
  const base = LESSON_QUIRK_PROMPTS[lessonId] ?? LESSON_QUIRK_PROMPTS[1];
  if (!errorCounts) return base;
  const topErrorPrompts = Object.entries(errorCounts)
    .filter(([code, count]) => count > 0 && Boolean(ERROR_CODE_QUIRK_PROMPTS[code]))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([code]) => ERROR_CODE_QUIRK_PROMPTS[code]);

  if (topErrorPrompts.length === 0) return base;
  return [...topErrorPrompts, ...base.filter((p) => !topErrorPrompts.includes(p))];
}
