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
};
