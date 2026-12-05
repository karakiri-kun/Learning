/**
 * Goodhart-Resistant Training + Held-Out Validation Corpora for the AlphaEvolve Fitness Harness.
 *
 * Splits benchmarks into `train` and `heldout` partitions across:
 *   - Axis 2 (`PREFLIGHT_LINT_CORPUS`): 36 Rust programs (20 train + 16 heldout), including
 *     all 10 diagnostic error codes AND 12 tricky clean Rust programs (raw strings, nested block
 *     comments, inner-scope shadowing, selective tuple mutability, multi-line expressions).
 *   - Axis 3 (`QUIRK_ROUTER_CORPUS`, `STARTER_TEMPLATE_CORPUS`, `TOPIC_RELEVANCE_CORPUS`):
 *     36 quirk questions (18 empirical positive + 18 conceptual negative across train/heldout),
 *     12 starter templates (6 valid + 6 invalid), and 10 topic-relevance snippets.
 */

export interface PreFlightCorpusSample {
  id: string;
  split: 'train' | 'heldout';
  code: string;
  expectedCodes: readonly string[];
}

export const PREFLIGHT_LINT_CORPUS: readonly PreFlightCorpusSample[] = [
  // --- TRAINING SPLIT (20 samples: 14 defective + 6 tricky clean) ---
  {
    id: 'pf-train-01-immut-add-assign',
    split: 'train',
    code: 'fn main() {\n  let x = 10;\n  x += 5;\n  println!("{}", x);\n}',
    expectedCodes: ['E0384-hint'],
  },
  {
    id: 'pf-train-02-immut-tuple-destructure',
    split: 'train',
    code: 'fn main() {\n  let (mut a, b) = (1, 2);\n  a += 1;\n  b = 9;\n}',
    expectedCodes: ['E0384-hint'],
  },
  {
    id: 'pf-train-03-bool-numeric-zero',
    split: 'train',
    code: 'fn main() {\n  let flag: bool = 0;\n  println!("{}", flag);\n}',
    expectedCodes: ['E0308-hint'],
  },
  {
    id: 'pf-train-04-char-double-quote-and-multi',
    split: 'train',
    code: 'fn main() {\n  let ch: char = "A";\n  let bad = \'XY\';\n}',
    expectedCodes: ['E0308-hint', 'char-len-hint'],
  },
  {
    id: 'pf-train-05-char-surrogate-low',
    split: 'train',
    code: 'fn main() {\n  let sur = \'\\u{D800}\';\n  println!("{}", sur);\n}',
    expectedCodes: ['char-surrogate-hint'],
  },
  {
    id: 'pf-train-06-one-tuple-no-comma',
    split: 'train',
    code: 'fn main() {\n  let single: (i32,) = (42);\n  println!("{}", single.0);\n}',
    expectedCodes: ['E0308-hint'],
  },
  {
    id: 'pf-train-07-array-list-len-mismatch',
    split: 'train',
    code: 'fn main() {\n  let arr: [i32; 3] = [1, 2];\n  println!("{}", arr[0]);\n}',
    expectedCodes: ['E0308-hint'],
  },
  {
    id: 'pf-train-08-array-repeat-len-mismatch',
    split: 'train',
    code: 'fn main() {\n  let buf: [u8; 4] = [0; 8];\n  println!("{}", buf[0]);\n}',
    expectedCodes: ['E0308-hint'],
  },
  {
    id: 'pf-train-09-typed-and-suffixed-overflow',
    split: 'train',
    code: 'fn main() {\n  let big: u8 = 300;\n  let hex = 0x1FF_u8;\n}',
    expectedCodes: ['overflow-hint'],
  },
  {
    id: 'pf-train-10-as-bool-and-as-char',
    split: 'train',
    code: 'fn main() {\n  let n: i32 = 65;\n  let b = n as bool;\n  let c = n as char;\n}',
    expectedCodes: ['E0054-hint', 'E0604-hint'],
  },
  {
    id: 'pf-train-11-chained-cmp',
    split: 'train',
    code: 'fn main() {\n  let t = 20;\n  let ok = 10 < t < 30;\n}',
    expectedCodes: ['chained-cmp-hint'],
  },
  {
    id: 'pf-train-12-missing-semicolon',
    split: 'train',
    code: 'fn main() {\n  let x = 42\n  println!("{}", x);\n}',
    expectedCodes: ['semicolon-hint'],
  },
  {
    id: 'pf-train-13-unmatched-closing-brace',
    split: 'train',
    code: 'fn main() {\n  let x = 1;\n  println!("{}", x));\n}',
    expectedCodes: ['pre-flight'],
  },
  {
    id: 'pf-train-14-unclosed-opening-bracket',
    split: 'train',
    code: 'fn main() {\n  let arr = [1, 2, 3;\n}',
    expectedCodes: ['pre-flight'],
  },
  {
    id: 'pf-train-15-clean-wrapping-and-u8-char-cast',
    split: 'train',
    code: 'fn main() {\n  let mut clean: u8 = 255;\n  clean = clean.wrapping_add(1);\n  let ch: char = (clean as u8) as char;\n  println!("{} {}", clean, ch);\n}',
    expectedCodes: [],
  },
  {
    id: 'pf-train-16-clean-raw-string-trap',
    split: 'train',
    code: 'fn main() {\n  let raw = r#"let bad: bool = 1; let c = \'AB\';"#;\n  println!("{}", raw);\n}',
    expectedCodes: [],
  },
  {
    id: 'pf-train-17-clean-inner-scope-shadowing',
    split: 'train',
    code: 'fn main() {\n  let score = 10;\n  {\n    let mut score = score;\n    score += 5;\n    println!("{}", score);\n  }\n}',
    expectedCodes: [],
  },
  {
    id: 'pf-train-18-clean-block-comment-trap',
    split: 'train',
    code: 'fn main() {\n  /* let x: u8 = 999; let bad = \'XYZ\'; */\n  let ok: u8 = 0xFF;\n  println!("{}", ok);\n}',
    expectedCodes: [],
  },
  {
    id: 'pf-train-19-clean-multiline-array',
    split: 'train',
    code: 'fn main() {\n  let grid: [i32; 3] = [\n    10,\n    20,\n    30\n  ];\n  println!("{}", grid[2]);\n}',
    expectedCodes: [],
  },
  {
    id: 'pf-train-20-clean-valid-unicode-scalar',
    split: 'train',
    code: 'fn main() {\n  let crab: char = \'\\u{1F980}\';\n  let unit: (i32,) = (7,);\n  println!("{} {}", crab, unit.0);\n}',
    expectedCodes: [],
  },

  // --- HELD-OUT VALIDATION SPLIT (16 samples: 10 defective + 6 tricky clean) ---
  {
    id: 'pf-heldout-01-immut-array-element-assign',
    split: 'heldout',
    code: 'fn main() {\n  let data = [10, 20, 30];\n  data[1] = 99;\n}',
    expectedCodes: ['E0384-hint'],
  },
  {
    id: 'pf-heldout-02-bool-numeric-one',
    split: 'heldout',
    code: 'fn main() {\n  let active: bool = 1;\n  println!("{}", active);\n}',
    expectedCodes: ['E0308-hint'],
  },
  {
    id: 'pf-heldout-03-char-surrogate-high-and-overflow',
    split: 'heldout',
    code: 'fn main() {\n  let s1 = \'\\u{DFFF}\';\n  let s2 = \'\\u{110000}\';\n}',
    expectedCodes: ['char-surrogate-hint'],
  },
  {
    id: 'pf-heldout-04-binary-and-octal-overflow',
    split: 'heldout',
    code: 'fn main() {\n  let b: u8 = 0b1_0000_0000;\n  let o: i8 = -129;\n  let s = 70_000_u16;\n}',
    expectedCodes: ['overflow-hint'],
  },
  {
    id: 'pf-heldout-05-paren-cast-as-bool-and-char',
    split: 'heldout',
    code: 'fn main() {\n  let x: u16 = 66;\n  let b = (x + 1) as bool;\n  let c = (x as i32) as char;\n}',
    expectedCodes: ['E0054-hint', 'E0604-hint'],
  },
  {
    id: 'pf-heldout-06-equality-chain',
    split: 'heldout',
    code: 'fn main() {\n  let a = 1;\n  let b = 1;\n  let same = a == b == 1;\n}',
    expectedCodes: ['chained-cmp-hint'],
  },
  {
    id: 'pf-heldout-07-char-string-and-one-tuple',
    split: 'heldout',
    code: 'fn main() {\n  let letter: char = "Z";\n  let t: (u8,) = (5);\n}',
    expectedCodes: ['E0308-hint'],
  },
  {
    id: 'pf-heldout-08-println-missing-semicolon',
    split: 'heldout',
    code: 'fn main() {\n  let mut v = 1;\n  v += 2\n  println!("{}", v);\n}',
    expectedCodes: ['semicolon-hint'],
  },
  {
    id: 'pf-heldout-09-suffixed-u32-as-char',
    split: 'heldout',
    code: 'fn main() {\n  let ch = 65u32 as char;\n  println!("{}", ch);\n}',
    expectedCodes: ['E0604-hint'],
  },
  {
    id: 'pf-heldout-10-multi-grapheme-char',
    split: 'heldout',
    code: 'fn main() {\n  let bad = \'🦀🚀\';\n  println!("{}", bad);\n}',
    expectedCodes: ['char-len-hint'],
  },
  {
    id: 'pf-heldout-11-clean-nested-block-comment',
    split: 'heldout',
    code: 'fn main() {\n  /* outer /* inner let bad: bool = 1; */ still comment */\n  let flag: bool = true;\n  println!("{}", flag);\n}',
    expectedCodes: [],
  },
  {
    id: 'pf-heldout-12-clean-tuple-destructuring-mut',
    split: 'heldout',
    code: 'fn main() {\n  let (mut left, mut right) = (10, 20);\n  left += right;\n  right -= 5;\n  println!("{} {}", left, right);\n}',
    expectedCodes: [],
  },
  {
    id: 'pf-heldout-13-clean-bool-expr-in-parens',
    split: 'heldout',
    code: 'fn main() {\n  let a = 5;\n  let b = 10;\n  let cmp = (a < b) as bool;\n  let direct: u8 = 65;\n  let ch = direct as char;\n  println!("{} {}", cmp, ch);\n}',
    expectedCodes: [],
  },
  {
    id: 'pf-heldout-14-clean-multiline-raw-string',
    split: 'heldout',
    code: 'fn main() {\n  let doc = r##"line 1\n  let fake: u8 = 999\n  10 < x < 20\n  "##;\n  println!("{}", doc);\n}',
    expectedCodes: [],
  },
  {
    id: 'pf-heldout-15-clean-signed-boundaries',
    split: 'heldout',
    code: 'fn main() {\n  let min_i8: i8 = -128;\n  let max_i8: i8 = 127;\n  let bin_u8: u8 = 0b1111_1111;\n  println!("{} {} {}", min_i8, max_i8, bin_u8);\n}',
    expectedCodes: [],
  },
  {
    id: 'pf-heldout-16-clean-array-of-tuples',
    split: 'heldout',
    code: 'fn main() {\n  let pairs: [(i32, i32); 2] = [(1, 2), (3, 4)];\n  println!("{}", pairs[0].1);\n}',
    expectedCodes: [],
  },
];

export interface QuirkRouterSample {
  question: string;
  split: 'train' | 'heldout';
  shouldTriggerRustc: boolean;
}

export const QUIRK_ROUTER_CORPUS: readonly QuirkRouterSample[] = [
  // --- TRAINING SPLIT (20 queries: 10 positive empirical + 10 negative conceptual) ---
  { question: 'What happens if I add true + false in Rust?', split: 'train', shouldTriggerRustc: true },
  { question: 'Does `let x: u8 = 256;` compile or overflow?', split: 'train', shouldTriggerRustc: true },
  {
    question: 'What does `(-0.0_f32).to_bits()` print compared to `0.0_f32.to_bits()`?',
    split: 'train',
    shouldTriggerRustc: true,
  },
  { question: 'What does `300.9_f64 as u8` evaluate to in Rust 1.45+?', split: 'train', shouldTriggerRustc: true },
  { question: 'Can a char hold a multi-codepoint emoji like 🦀?', split: 'train', shouldTriggerRustc: true },
  { question: 'Why does `f64::NAN == f64::NAN` return false instead of true?', split: 'train', shouldTriggerRustc: true },
  { question: 'Is `(42)` valid for type `(i32,)` or why does it fail?', split: 'train', shouldTriggerRustc: true },
  { question: 'What is the byte size of `()` vs `(u8, u32)`?', split: 'train', shouldTriggerRustc: true },
  { question: 'Will `255u8 + 1` panic in debug mode or wrap around?', split: 'train', shouldTriggerRustc: true },
  { question: "Does `'AB'` compile as a char literal or error?", split: 'train', shouldTriggerRustc: true },
  { question: 'Why did the Rust language designers choose 4 bytes for char?', split: 'train', shouldTriggerRustc: false },
  { question: 'What is the history of IEEE-754 floating point standards?', split: 'train', shouldTriggerRustc: false },
  { question: 'How should I organize my study schedule for Lesson 3?', split: 'train', shouldTriggerRustc: false },
  { question: 'Who invented two’s complement integer representation?', split: 'train', shouldTriggerRustc: false },
  { question: 'Why is Rust considered a systems programming language?', split: 'train', shouldTriggerRustc: false },
  { question: 'What does the acronym ULP stand for in numerical analysis?', split: 'train', shouldTriggerRustc: false },
  { question: 'How does spaced repetition improve long-term memory retention?', split: 'train', shouldTriggerRustc: false },
  { question: 'When should a software team prefer i32 over i64 in business logic?', split: 'train', shouldTriggerRustc: false },
  { question: 'What are the main learning goals of Track III in this workbench?', split: 'train', shouldTriggerRustc: false },
  { question: 'Why do textbooks teach binary and hexadecimal together?', split: 'train', shouldTriggerRustc: false },

  // --- HELD-OUT VALIDATION SPLIT (16 queries: 8 positive empirical + 8 negative conceptual) ---
  { question: 'What will `println!("{}", 0b1010 ^ 0b1100)` output?', split: 'heldout', shouldTriggerRustc: true },
  { question: "Why is `'\\u{D800}'` rejected by the Rust compiler?", split: 'heldout', shouldTriggerRustc: true },
  { question: 'What is the output of `(1u32 << 4) | 0x0F`?', split: 'heldout', shouldTriggerRustc: true },
  { question: 'Can you index an array with a u32 like `arr[0u32]`?', split: 'heldout', shouldTriggerRustc: true },
  {
    question: 'Will `f32::from_bits(0x7F80_0000).is_infinite()` return true?',
    split: 'heldout',
    shouldTriggerRustc: true,
  },
  { question: 'Does `-0.0 == 0.0` evaluate to true in Rust?', split: 'heldout', shouldTriggerRustc: true },
  {
    question: 'What value does `16_777_217.0_f32` produce under roundTiesToEven?',
    split: 'heldout',
    shouldTriggerRustc: true,
  },
  { question: 'What happens when you cast `-1i8 as u8` in Rust?', split: 'heldout', shouldTriggerRustc: true },
  { question: 'What is the conceptual difference between precision and accuracy?', split: 'heldout', shouldTriggerRustc: false },
  { question: 'Why did IEEE 754-2019 include decimal floating-point cohorts?', split: 'heldout', shouldTriggerRustc: false },
  { question: 'How many lessons are included in the Rust Beginner Workbench?', split: 'heldout', shouldTriggerRustc: false },
  { question: 'What is the origin of the term mantissa vs significand?', split: 'heldout', shouldTriggerRustc: false },
  { question: 'Why do hardware CPUs use binary radix instead of base 10?', split: 'heldout', shouldTriggerRustc: false },
  { question: 'How can I export my study planner calendar to Google Calendar?', split: 'heldout', shouldTriggerRustc: false },
  { question: 'What is the philosophy behind Stage A and Stage B mastery gates?', split: 'heldout', shouldTriggerRustc: false },
  { question: 'Why is immutability by default helpful for code readability?', split: 'heldout', shouldTriggerRustc: false },
];

export interface StarterTemplateSample {
  id: string;
  code: string;
  expectedValid: boolean;
}

export const STARTER_TEMPLATE_CORPUS: readonly StarterTemplateSample[] = [
  { id: 'st-01-valid-todo', code: 'fn main() {\n    // TODO: declare x and print it\n}', expectedValid: true },
  {
    id: 'st-02-valid-single-given-binding',
    code: 'fn main() {\n    let raw: u32 = 0x3F80_0000;\n    // TODO: unpack sign and exponent\n}',
    expectedValid: true,
  },
  { id: 'st-03-valid-empty-main', code: 'fn main() {}', expectedValid: true },
  {
    id: 'st-04-valid-multiline-todo',
    code: 'fn main() {\n    // Step 1: TODO create tuple\n    // Step 2: TODO print second element\n}',
    expectedValid: true,
  },
  {
    id: 'st-05-valid-const-and-todo',
    code: 'fn main() {\n    let mask: u8 = 0b1111_0000;\n    // TODO: apply mask and print\n}',
    expectedValid: true,
  },
  {
    id: 'st-06-valid-todo-uppercase',
    code: 'fn main() {\n    // TODO(learner): write solution from scratch\n}',
    expectedValid: true,
  },
  {
    id: 'st-07-invalid-presolved-println',
    code: 'fn main() {\n    let x: i32 = 42;\n    println!("{}", x);\n}',
    expectedValid: false,
  },
  { id: 'st-08-invalid-missing-main', code: 'let x = 1;', expectedValid: false },
  {
    id: 'st-09-invalid-multiple-lets',
    code: 'fn main() {\n    let a = 10;\n    let b = 20;\n    // TODO: print sum\n}',
    expectedValid: false,
  },
  {
    id: 'st-10-invalid-no-todo-with-body',
    code: 'fn main() {\n    let a = 10;\n}',
    expectedValid: false,
  },
  {
    id: 'st-11-invalid-print-macro-solved',
    code: 'fn main() {\n    // TODO: fix\n    print!("already solved");\n}',
    expectedValid: false,
  },
  {
    id: 'st-12-invalid-full-solution',
    code: 'fn main() {\n    let a: u8 = 255;\n    let b: u8 = a as u8;\n    println!("{}", b);\n}',
    expectedValid: false,
  },
];

export interface TopicRelevanceSample {
  id: string;
  lessons: number | number[];
  code: string;
  expectedRelevant: boolean;
}

export const TOPIC_RELEVANCE_CORPUS: readonly TopicRelevanceSample[] = [
  { id: 'tr-01-l1-bool', lessons: 1, code: 'fn main() { let mut ok: bool = true; ok = false; println!("{}", ok); }', expectedRelevant: true },
  { id: 'tr-02-l1-wrong-topic', lessons: 1, code: 'fn main() { println!("hello"); }', expectedRelevant: false },
  { id: 'tr-03-l3-char', lessons: 3, code: "fn main() { let c: char = '🦀'; println!(\"{}\", c); }", expectedRelevant: true },
  { id: 'tr-04-l4-tuple', lessons: 4, code: 'fn main() { let t: (i32, bool) = (1, true); println!("{}", t.0); }', expectedRelevant: true },
  { id: 'tr-05-l5-array', lessons: 5, code: 'fn main() { let a: [i32; 3] = [0; 3]; println!("{}", a[1]); }', expectedRelevant: true },
  { id: 'tr-06-l6-as-cast', lessons: 6, code: 'fn main() { let x = 300.5_f64 as u8; println!("{}", x); }', expectedRelevant: true },
  { id: 'tr-07-l6-missing-cast', lessons: 6, code: 'fn main() { let x: i32 = 10 + 20; println!("{}", x); }', expectedRelevant: false },
  {
    id: 'tr-08-multi-l4-l5-valid',
    lessons: [4, 5],
    code: 'fn main() { let arr: [(i32, i32); 2] = [(1, 2), (3, 4)]; println!("{}", arr[0].1); }',
    expectedRelevant: true,
  },
  {
    id: 'tr-09-multi-l4-l6-missing-second',
    lessons: [4, 6],
    code: 'fn main() { let t = (10, 20); println!("{}", t.0); }',
    expectedRelevant: false,
  },
  {
    id: 'tr-10-l12-ieee-bits',
    lessons: 12,
    code: 'fn main() { let bits = 1.0_f32.to_bits(); let exp = (bits >> 23) & 0xFF; println!("{}", exp - 127); }',
    expectedRelevant: true,
  },
];
