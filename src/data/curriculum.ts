/**
 * Curriculum Single Source of Truth (`DEFAULT_LESSONS`).
 *
 * Adding, removing, or reordering a lesson safely:
 * 1. Edit `DEFAULT_LESSONS` here (TypeScript enforces co-located `coachNote`,
 *    `crossLessonKeywords`, and `topicCheck`; `DEFAULT_CURRICULUM_RULES.lessonNotes`,
 *    API validation ranges, cross-lesson retrieval, and prev/next navigation update automatically).
 * 2. Register deterministic verifiers for any new `miniTasks` in `src/utils/taskVerifier.ts`
 *    (either via `registerMiniTaskVerifier(taskId, fn)` or in the built-in verifier table).
 * 3. Add at least one curated question referencing the new lesson ID in `src/data/masteryBank.ts`.
 * 4. Run `npm test` — `auditCurriculumIntegrity()` automatically catches any missing or orphaned links.
 */
import type { CurriculumRules, GlossaryTerm, LessonSpec } from '../types/workbench.ts';

export const CORE_RUST_GLOSSARY: GlossaryTerm[] = [
  {
    term: 'rustc (The Rust Compiler)',
    plainEnglish:
      'The program that checks your Rust code for mistakes before it runs, then turns it into a runnable program. If something could go wrong with types, rustc stops and tells you which line needs fixing.',
  },
  {
    term: 'Compile-time vs. Runtime',
    plainEnglish:
      'Compile-time is when rustc reads and checks your code before running it. Runtime is when your finished program is actually executing and printing output.',
  },
  {
    term: 'stdout & stderr',
    plainEnglish:
      'stdout ("standard output") is where your println! messages appear when your program runs. stderr ("standard error") is where rustc prints compiler errors or warnings.',
  },
  {
    term: 'Binding (let)',
    plainEnglish:
      'Giving a name to a value so you can use it later—like putting a sticky note label on a box.',
    example: 'let is_open: bool = true;',
  },
  {
    term: 'Immutable vs. Mutable (let mut)',
    plainEnglish:
      'Immutable means locked after creation (you cannot change its value later). In Rust, every let binding is immutable by default. Add mut (let mut) when you want permission to change the value.',
    example: 'let mut score: u8 = 0; score = 10;',
  },
  {
    term: 'Type Annotation (: type)',
    plainEnglish:
      'A colon followed by a type name right after a variable name. It tells rustc the exact kind of data this variable is allowed to hold.',
    example: 'let count: u8 = 5;',
  },
  {
    term: 'Bit & Byte',
    plainEnglish:
      'A bit is a single 0 or 1 inside computer memory. 8 bits grouped together make 1 byte. More bytes let a type hold bigger or more detailed values.',
  },
  {
    term: 'Literal',
    plainEnglish:
      'A raw value typed directly into your code—like true, 42, 3.14, or \'A\'—instead of being calculated or stored in another variable.',
  },
];

export const DEFAULT_ALLOWED_SYNTAX: string[] = [
  'fn main() { ... } as the only function',
  'let bindings (immutable by default) and let mut bindings (mutable)',
  'Explicit type annotations (e.g., let count: u8 = 5;)',
  'Boolean literals (true, false) and logical operators (!, &&, ||, ==, !=, <, >)',
  'Numeric literals, type suffixes (42u8, 3.14f32), underscores (1_000), hex (0xff), binary (0b1010), octal (0o77)',
  'Character literals in single quotes (\'a\', \'🦀\', \'\\u{1F980}\')',
  'Tuple construction (a, b), unit type (), single-element tuples (x,), dot indexing (t.0), and destructuring let (a, b) = t;',
  'Fixed-size arrays [T; N], repeat syntax [val; N], and indexing arr[0]',
  'Explicit primitive type casts with as (e.g., val as u16, 3.9f64 as i32, 65u8 as char, \'A\' as u32, true as u8)',
  'Comparison operators (==, !=, <, >, <=, >=) and logical/boolean operators (!, &&, ||, ^, &, |)',
  'println!("{:?}", value) and println!("{}", value) solely for inspecting values',
];

export const DEFAULT_FORBIDDEN_CONCEPTS: string[] = [
  '§10.1.4 str / &str string slice variables or types (only format templates inside println!)',
  '§10.1.8 [T] dynamically sized slices and slice indexing (&arr[0..2])',
  'Anything from §10.1.9 onward (structs, enums, unions, closures, trait objects, function items)',
  'String and Vec heap-allocated collections',
  'References and borrowing (&x, &mut x) and dereferencing (*x)',
  'Lifetimes (\'a, \'static)',
  'Generics (<T>) and Traits (impl, trait, derive)',
  'Loops and iterators (for, while, loop, .iter(), .map())',
  'Custom functions beyond fn main()',
  'Option, Result, .unwrap(), and .expect()',
];

export const DEFAULT_LESSONS: LessonSpec[] = [
  {
    id: 1,
    shortLabel: 'bool',
    title: 'First Steps in Rust & Booleans',
    sections: ['§10.1.1'],
    summary:
      'Start from zero: learn how a minimal Rust program runs inside fn main(), how to store values with let, and how the bool type represents true or false.',
    everydayAnalogy:
      'Think of a bool like a physical light switch: it can only be ON (true) or OFF (false). There is no "halfway" and no number shortcut—only true or false.',
    syntaxBreakdownTitle: 'Decode Your First Rust Program',
    syntaxBreakdown: [
      {
        code: 'fn main() { ... }',
        label: 'Program Starting Point',
        meaning:
          'Every runnable Rust program starts executing inside fn main(). All your code in this workbench goes between the curly braces { and }.',
      },
      {
        code: 'let is_ready: bool = true;',
        label: 'Locked Variable (Immutable)',
        meaning:
          'let creates a named value. : bool tells Rust the exact type. = true stores the value. The semicolon ; finishes the statement.',
      },
      {
        code: 'let mut light_on: bool = false;',
        label: 'Changeable Variable (Mutable)',
        meaning:
          'Adding mut unlocks the variable so you are allowed to assign a new bool value to it on a later line.',
      },
      {
        code: 'println!("{:?}", is_ready);',
        label: 'Print to Screen',
        meaning:
          'Displays a value in the Compiler Output panel. The {:?} slot gets replaced by whatever value you pass after the comma.',
      },
      {
        code: '!  &&  ||',
        label: 'Boolean Operators',
        meaning:
          '! flips true/false (NOT), && means both sides must be true (AND), and || means at least one side must be true (OR).',
      },
    ],
    howToCode: [
      'Put every statement inside fn main() { ... } and end each statement with a semicolon ;.',
      'Start with let name: bool = true;. Only add mut (let mut name = false;) when you plan to change the value later.',
      'Use println!("{:?}", name); whenever you want to check what value a variable currently holds.',
    ],
    compilerMentalModel:
      'Rust is strict on purpose: bool is NEVER a number. Unlike JavaScript or C, rustc will refuse 1 or 0 where a bool is expected—it only accepts true or false.',
    glossaryTerms: [
      {
        term: 'Boolean (bool)',
        plainEnglish:
          'A data type that has only two possible values: true or false. Used for yes/no flags and conditions.',
        example: 'let is_sunny: bool = true;',
      },
      {
        term: 'Statement & Semicolon (;)',
        plainEnglish:
          'An instruction that performs an action (like creating a variable or printing). In Rust, statements end with a semicolon ;.',
        example: 'let done: bool = false;',
      },
      {
        term: 'Short-Circuiting (&& and ||)',
        plainEnglish:
          'If the left side of && is already false, Rust skips checking the right side because the result is guaranteed to be false. Same for true || ...',
      },
      {
        term: 'Bit Validity (0x00 / 0x01)',
        plainEnglish:
          'In memory, false is stored as 0 and true as 1 inside 1 byte. No other byte number is allowed to represent a bool.',
      },
    ],
    referenceNotes: [
      '§10.1.1: The boolean type bool represents a value that is either true or false.',
      '§10.1.1: A bool value has the exact size and alignment of 1 byte (same memory size as u8).',
      '§10.1.1: Bit validity — false is represented by bit pattern 0x00 and true by 0x01; any other byte pattern is invalid.',
      '§10.1.1: Logical operators && and || short-circuit (the right operand is not evaluated if the left determines the answer).',
    ],
    specTableHeading: '§10.1.1 Boolean Specification',
    specTable: [
      { item: 'bool', specDetail: '1 byte (8 bits)', rangeOrRule: 'Strictly true (0x01) or false (0x00)' },
      { item: 'let x = true;', specDetail: 'Immutable binding', rangeOrRule: 'Cannot be reassigned after creation' },
      { item: 'let mut x = false;', specDetail: 'Mutable binding', rangeOrRule: 'May be reassigned to another bool' },
      { item: '!, &&, ||', specDetail: 'Boolean operators', rangeOrRule: 'Operands must be bool (no 0/1 truthiness)' },
    ],
    starterCode: `fn main() {
    // 1. Create a locked (immutable) boolean value
    let is_ready: bool = true;

    // 2. Create a changeable (mutable) boolean value
    let mut light_on: bool = false;

    // 3. Print both values to stdout
    println!("is_ready = {:?}", is_ready);
    println!("light_on = {:?}", light_on);

    // 4. Flip light_on using ! (NOT) and print again
    light_on = !light_on;
    println!("light_on after flip = {:?}", light_on);
}`,
    miniTasks: [
      {
        id: 'l1-t1',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Run Your Very First Rust Program',
        goal: 'Load this tiny program and click "Run with rustc" without changing anything yet. Watch real stdout appear on the right, then try changing true to false and running again.',
        hint: 'Click "Load into Editor", then click the orange "Run with rustc" button (or press Ctrl+Enter).',
        expectedCue: 'Prints door_locked = true (and false after your edit)',
        starterCode: `fn main() {
    let door_locked: bool = true;
    println!("door_locked = {:?}", door_locked);
}`,
      },
      {
        id: 'l1-t2',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Unlock a Variable with let mut',
        goal: 'Variables in Rust are locked by default. Add the word mut after let so power_on can be flipped from false to true, then uncomment the last two lines.',
        hint: 'Change "let power_on: bool = false;" to "let mut power_on: bool = false;" and remove the // on lines 6 and 7.',
        expectedCue: 'Prints before: false, then after: true',
        starterCode: `fn main() {
    // Add "mut" right after "let" so power_on can be changed
    let power_on: bool = false;
    println!("before: {:?}", power_on);

    // Remove the leading // on both lines below once you add mut:
    // power_on = !power_on;
    // println!("after: {:?}", power_on);
}`,
      },
      {
        id: 'l1-t3',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'See rustc Reject a Number as a Bool',
        goal: 'Run this code as-is to see a real Rust compiler error (rustc refuses to treat 1 as true). Click "Explain This Error for a Beginner", then fix is_active so it compiles.',
        hint: 'Replace 1 with true (or a comparison like 5 > 3, which produces a bool).',
        expectedCue: 'First triggers E0308; after fix prints allowed = true',
        starterCode: `fn main() {
    // Deliberate beginner bug: 1 is a number, NOT a bool!
    let is_active: bool = 1;
    let is_verified: bool = true;

    let allowed: bool = is_active && is_verified;
    println!("allowed = {:?}", allowed);
}`,
      },
    ],
    coachNote:
      'Assume zero Rust knowledge. Gently explain fn main(), let vs let mut, semicolons, println!("{:?}", ...), bool literals (true/false), and why Rust has no 0/1 truthiness.',
    crossLessonKeywords: /\b(bool|boolean|true|false|mut|mutable|immutable|println)\b/,
    topicCheck: {
      match: (stripped) => /\b(?:bool|true|false)\b|!\s*[a-zA-Z_(]|&&|\|\|/.test(stripped),
      mismatchReason:
        'Lesson 1 bug drills must focus on bool values, boolean operators, or mutability with bool flags.',
    },
  },
  {
    id: 2,
    shortLabel: 'Numbers',
    title: 'Numeric Types & Literals',
    sections: ['§10.1.2', '§8.2.1'],
    summary:
      'Learn how Rust chooses exact container sizes for whole numbers (signed i8–i128, unsigned u8–u128, isize/usize) and decimals (f32, f64), and how to write clear number literals.',
    everydayAnalogy:
      'Think of Rust number types like labeled measuring cups of fixed size: a u8 cup holds 0 to 255 drops. If you try to pour 300 drops into a u8 cup, rustc stops you before it spills.',
    syntaxBreakdownTitle: 'Decode Rust Number Notation',
    syntaxBreakdown: [
      {
        code: 'u8  vs  i8',
        label: 'Unsigned (u) vs. Signed (i)',
        meaning:
          'u means unsigned (0 and positive only: u8 holds 0..=255). i means signed integer (can be negative or positive: i8 holds -128..=127). The number is how many bits it uses.',
      },
      {
        code: 'f32  vs  f64',
        label: 'Floating-Point (Decimals)',
        meaning:
          'Types for numbers with a decimal point like 3.14 or -0.5. Rust defaults decimals to f64 (higher precision) unless you specify f32.',
      },
      {
        code: 'usize / isize',
        label: 'Pointer-Sized Integers',
        meaning:
          'Matches your computer architecture (64 bits on modern 64-bit machines). Rust specifically requires usize when picking an item index in an array.',
      },
      {
        code: '42u8  ·  1_000_000',
        label: 'Suffixes & Underscores',
        meaning:
          'You can glue the type directly onto the end of a number (42u8) and insert underscores (1_000) like commas to make large numbers easy to read.',
      },
      {
        code: '0xff  ·  0b1010',
        label: 'Hex & Binary Literals',
        meaning:
          '0x starts a base-16 (hexadecimal) number, 0b starts a base-2 (binary) number, and 0o starts a base-8 (octal) number.',
      },
    ],
    howToCode: [
      'Pick u types (u8, u16, u32) for counts that can never be negative, i types (i8, i32) when negative numbers are allowed, and f64 for decimals.',
      'Specify a number\'s type either on the variable (let port: u16 = 8080;) or as a suffix on the value (let port = 8080u16;).',
      'Both sides of +, -, *, or / must have the EXACT same numeric type—Rust never silently mixes u8 with u16 or i32 with f64.',
    ],
    compilerMentalModel:
      'rustc never guesses or silently converts between number sizes. If a number is too big for its type, or if you add two mismatched types like u8 + u16, rustc flags it immediately so hidden math bugs cannot slip through.',
    glossaryTerms: [
      {
        term: 'Unsigned Integer (u8–u128, usize)',
        plainEnglish:
          'Whole numbers that are 0 or positive only—never negative. "Unsigned" means no minus sign is stored.',
        example: 'let age: u8 = 24;',
      },
      {
        term: 'Signed Integer (i8–i128, isize)',
        plainEnglish:
          'Whole numbers that can be negative, zero, or positive (stored using standard two\'s complement binary encoding).',
        example: 'let celsius: i16 = -15;',
      },
      {
        term: 'Floating-Point (f32, f64)',
        plainEnglish:
          'Numbers with fractional/decimal parts (like 98.6), following the IEEE 754 standard used by modern CPUs.',
        example: 'let price: f64 = 19.99;',
      },
      {
        term: 'Integer Overflow',
        plainEnglish:
          'Trying to store or compute a number larger than the maximum (or smaller than the minimum) that a type can hold—like putting 256 into a u8.',
      },
      {
        term: 'Default Inference (i32 / f64)',
        plainEnglish:
          'If you write let x = 10; without naming a type, Rust defaults whole numbers to i32 and decimal numbers to f64.',
      },
    ],
    referenceNotes: [
      '§10.1.2: Signed integers i8, i16, i32, i64, i128 use two\'s complement; unsigned u8–u128 store non-negative values.',
      '§10.1.2: isize and usize are pointer-sized (32 bits on 32-bit targets, 64 bits on 64-bit targets). Array indices require usize.',
      '§10.1.2: Floating-point types f32 (single) and f64 (double) follow IEEE 754-2008 binary32 and binary64.',
      '§8.2.1: Unconstrained integer literals default to i32; unconstrained float literals default to f64. Underscores are ignored anywhere after the prefix.',
      '§10.1.2: Every bit pattern is valid for all primitive integer and float types (unlike bool and char).',
      '§10.1.2 & §8.2.4: Arithmetic overflow panics at runtime in debug builds (like this workbench) to catch bugs early, whereas in release builds it wraps using two\'s complement.',
    ],
    specTableHeading: '§10.1.2 & §8.2.1 Numeric Reference',
    specTable: [
      { item: 'u8 / i8', specDetail: '8-bit (1 byte)', rangeOrRule: 'u8: 0..=255 · i8: -128..=127' },
      { item: 'u16 / i16', specDetail: '16-bit (2 bytes)', rangeOrRule: 'u16: 0..=65_535 · i16: -32_768..=32_767' },
      { item: 'u32 / i32', specDetail: '32-bit (default int: i32)', rangeOrRule: 'i32: -2_147_483_648..=2_147_483_647' },
      { item: 'u64–u128 / i64–i128', specDetail: '64-bit & 128-bit', rangeOrRule: 'Exact fixed width on all platforms' },
      { item: 'usize / isize', specDetail: 'Pointer-sized', rangeOrRule: '64-bit on 64-bit targets · used for indexing' },
      { item: 'f32 / f64', specDetail: 'IEEE 754 (default: f64)', rangeOrRule: '32-bit single · 64-bit double precision' },
    ],
    starterCode: `fn main() {
    let small_count: u8 = 255;       // Largest u8 (0..=255)
    let temperature: i16 = -12;      // Signed integer allows negatives
    let big_number: u32 = 1_400_000; // Underscores work like commas
    let hex_value = 0x0f_u8;         // Hex literal with u8 suffix (15)
    let ratio: f64 = 3.14159;        // 64-bit floating-point decimal

    println!("u8 = {:?}, i16 = {:?}", small_count, temperature);
    println!("u32 = {:?}, hex = {:?}", big_number, hex_value);
    println!("f64 = {:?}", ratio);
}`,
    miniTasks: [
      {
        id: 'l2-t1',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Read Underscores, Suffixes & Binary',
        goal: 'Run this snippet to see how Rust prints readable underscores (1_000), a binary number (0b1010 = 10), and a suffixed literal (42u8). Try adding your own f64 variable and printing it.',
        hint: 'Add a line like let speed: f64 = 12.5; and print it with println!("speed = {:?}", speed);.',
        expectedCue: 'Prints 1000, 10, and 42',
        starterCode: `fn main() {
    let coins: u32 = 1_000;
    let binary_ten: u8 = 0b1010;
    let answer = 42u8;

    println!("coins = {:?}, binary_ten = {:?}, answer = {:?}", coins, binary_ten, answer);
}`,
      },
      {
        id: 'l2-t2',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Choose a Wider Integer Type',
        goal: 'Run this snippet first to see rustc catch that 300 does not fit inside u8 (max 255). Then change u8 to u16 so 300 fits safely.',
        hint: 'Change "let sensors: u8 = 300;" to "let sensors: u16 = 300;".',
        expectedCue: 'First fails with literal out of range for u8; after fix prints sensors = 300',
        starterCode: `fn main() {
    // 300 is bigger than u8's maximum of 255!
    let sensors: u8 = 300;
    println!("sensors = {:?}", sensors);
}`,
      },
      {
        id: 'l2-t3',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Fix Mismatched Numeric Types',
        goal: 'rustc refuses to add a u8 and a u16 together directly. Run it to see the exact compiler error, then align both variables to the same type (u16) and print the sum.',
        hint: 'Change "let base: u8 = 200;" to "let base: u16 = 200;" so both sides of + are u16.',
        expectedCue: 'Prints total = 260',
        starterCode: `fn main() {
    let base: u8 = 200;
    let bonus: u16 = 60;

    // rustc will not mix u8 and u16 in addition:
    let total = base + bonus;
    println!("total = {:?}", total);
}`,
      },
    ],
    coachNote:
      'Explain signed (i) vs unsigned (u) and bit widths in plain English before citing §10.1.2. Emphasize literal suffixes, underscores, and why mismatched numeric types fail to compile.',
    crossLessonKeywords:
      /\b(u8|u16|u32|u64|u128|usize|i8|i16|i32|i64|i128|isize|f32|f64|float|integer|overflow|hex|binary|literal)\b/,
    topicCheck: {
      match: (stripped) =>
        /\b(?:i8|i16|i32|i64|i128|isize|u8|u16|u32|u64|u128|usize|f32|f64)\b|\b0[xbo][0-9a-fA-F_]+|\b\d+(?:\.\d+|_\d+)/.test(
          stripped
        ),
      mismatchReason:
        'Lesson 2 bug drills must use numeric types (i8..u128, isize/usize, f32/f64) or numeric literals.',
    },
  },
  {
    id: 3,
    shortLabel: 'char',
    title: 'Character Type & Literals',
    sections: ['§10.1.3', '§8.2.1'],
    summary:
      'Learn what a single character (char) is in Rust: a 4-byte Unicode scalar value written inside single quotes—capable of holding English letters, accents, CJK symbols, or emoji.',
    everydayAnalogy:
      'Think of a char like a single Scrabble tile slot that is always 4 bytes wide—big enough to hold "A", "λ", or "🦀", but strictly ONE symbol per tile (never two letters).',
    syntaxBreakdownTitle: 'Decode Rust Character Syntax',
    syntaxBreakdown: [
      {
        code: "'R'  ·  '🦀'",
        label: 'Single Quotes = char',
        meaning:
          'Single quotes always wrap exactly ONE character (type char). Double quotes ("R") are NOT a char—they create text strings, which are a different type.',
      },
      {
        code: "'\\u{1F980}'",
        label: 'Unicode Code Point Escape',
        meaning:
          'Lets you write any valid Unicode character by its hex ID number. \\u{1F980} is the Rust crab emoji 🦀.',
      },
      {
        code: '4 bytes (same as u32)',
        label: 'Fixed Memory Size',
        meaning:
          'Unlike languages where a character is only 1 byte (ASCII only), every Rust char takes 4 bytes so it can represent global scripts and emoji directly.',
      },
      {
        code: '0xD800..=0xDFFF',
        label: 'Forbidden Surrogate Gap',
        meaning:
          'Unicode reserves this narrow range for internal UTF-16 encoding tricks—they are not real characters, so rustc rejects them as char values.',
      },
    ],
    howToCode: [
      'Always use single quotes for char values: let grade: char = \'A\';.',
      'Never put more than one character inside single quotes (\'ab\' will fail to compile).',
      'Compare two chars with == or != to get a bool (for example: grade == \'A\').',
    ],
    compilerMentalModel:
      'Every char occupies 4 bytes just like u32, but rustc guards a stricter rule: only valid Unicode scalar values are allowed (surrogates 0xD800..=0xDFFF are rejected at compile time).',
    glossaryTerms: [
      {
        term: 'Unicode Scalar Value',
        plainEnglish:
          'An official Unicode ID number for a single character (such as U+0041 for "A" or U+1F980 for "🦀"), excluding the invalid surrogate gap.',
      },
      {
        term: 'ASCII vs. Unicode',
        plainEnglish:
          'ASCII only covers 128 basic English letters/symbols (1 byte). Unicode covers almost every human writing system and emoji worldwide.',
      },
      {
        term: 'Surrogate Code Points (0xD800–0xDFFF)',
        plainEnglish:
          'Reserved helper numbers used only in UTF-16 text encoding. They do not represent standalone characters, so Rust forbids them inside char.',
      },
      {
        term: 'Escape Sequence (\\n, \\t, \\u{...})',
        plainEnglish:
          'A backslash code inside quotes used to type special characters like a newline (\'\\n\') or a Unicode hex number (\'\\u{2764}\').',
      },
    ],
    referenceNotes: [
      '§10.1.3: A value of type char represents a single Unicode scalar value.',
      '§10.1.3: Valid range: 0x0000 to 0xD7FF and 0xE000 to 0x10FFFF inclusive.',
      '§10.1.3: Surrogate code points (0xD800 to 0xDFFF) are invalid as char values.',
      '§10.1.3: Layout: char has the exact same size (4 bytes) and alignment as u32.',
      '§8.2.1: Character literals use single quotes (\'x\') and support escapes like \'\\n\', \'\\t\', \'\\x7F\', and \'\\u{...}\'.',
    ],
    specTableHeading: '§10.1.3 & §8.2.1 Character Specification',
    specTable: [
      { item: 'char size', specDetail: '4 bytes (32 bits)', rangeOrRule: 'Identical layout & alignment to u32' },
      { item: 'Valid scalar range', specDetail: 'Unicode scalar values', rangeOrRule: 'U+0000..=U+D7FF and U+E000..=U+10FFFF' },
      { item: 'Forbidden surrogates', specDetail: 'Invalid bit patterns', rangeOrRule: 'U+D800..=U+DFFF rejected by compiler' },
      { item: 'Single vs double quotes', specDetail: '\'a\' is char', rangeOrRule: 'Must be exactly one Unicode scalar value' },
    ],
    starterCode: `fn main() {
    let letter: char = 'R';            // Basic ASCII letter (still 4 bytes!)
    let greek: char = 'λ';             // Non-ASCII Greek letter
    let crab: char = '\\u{1F980}';      // Unicode escape for 🦀
    let matches_r: bool = letter == 'R';

    println!("chars: {:?}, {:?}, {:?}", letter, greek, crab);
    println!("matches R? {:?}", matches_r);
}`,
    miniTasks: [
      {
        id: 'l3-t1',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Print ASCII, Symbol & Emoji Chars',
        goal: 'Run this snippet to see three different single-quoted char values print cleanly. Then change the Unicode escape \\u{2605} (★) to \\u{2764} (❤) and run again.',
        hint: 'Replace \\u{2605} inside the single quotes with \\u{2764}.',
        expectedCue: 'Prints \'A\', \'Ω\', and \'★\' (then \'❤\')',
        starterCode: `fn main() {
    let grade: char = 'A';
    let ohm: char = 'Ω';
    let star: char = '\\u{2605}';

    println!("grade = {:?}, ohm = {:?}, star = {:?}", grade, ohm, star);
}`,
      },
      {
        id: 'l3-t2',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Fix Single-Quote vs. Double-Quote',
        goal: 'Run this code to see what rustc says when double quotes "R" are accidentally assigned to a char. Change double quotes to single quotes so it compiles.',
        hint: 'Replace "R" with \'R\' (single quotes).',
        expectedCue: 'First fails with type mismatch; after fix prints initial = \'R\', badge = \'🦀\'',
        starterCode: `fn main() {
    // Double quotes are NOT a char literal!
    let initial: char = "R";
    let badge: char = '🦀';

    println!("initial = {:?}, badge = {:?}", initial, badge);
}`,
      },
      {
        id: 'l3-t3',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Catch a Forbidden Surrogate Code Point',
        goal: 'Run this code to watch rustc enforce §10.1.3 by rejecting surrogate escape \\u{D800} at compile time. Replace it with a valid Unicode scalar like \\u{1F680} (🚀).',
        hint: '0xD800..=0xDFFF are forbidden surrogates. Try \'\\u{1F680}\' instead.',
        expectedCue: 'First fails with invalid unicode character escape; after fix prints \'🚀\'',
        starterCode: `fn main() {
    // U+D800 is inside the forbidden surrogate range (0xD800..=0xDFFF)
    let symbol: char = '\\u{D800}';
    println!("symbol = {:?}", symbol);
}`,
      },
    ],
    coachNote:
      'Explain ASCII vs Unicode simply, then highlight that char is a 4-byte Unicode scalar value (layout of u32), uses single quotes, and rejects surrogates 0xD800..=0xDFFF.',
    crossLessonKeywords: /\b(char|unicode|scalar|surrogate|utf|emoji|single quote|4 bytes)\b/,
    topicCheck: {
      match: (stripped) => /\bchar\b|'[^'\n]*'/.test(stripped),
      mismatchReason:
        'Lesson 3 bug drills must focus on the char type or single-quoted character literals.',
    },
  },
  {
    id: 4,
    shortLabel: 'Tuples',
    title: 'Tuple Types & Unit Type',
    sections: ['§10.1.6'],
    summary:
      'Group a fixed number of values of DIFFERENT types into one bundle—like pairing a score (u16), a letter grade (char), and a pass flag (bool) together.',
    everydayAnalogy:
      'Think of a tuple like a bento lunchbox with fixed compartments: slot 0 holds a number, slot 1 holds a character, slot 2 holds a boolean. Once made, you cannot add or remove compartments.',
    syntaxBreakdownTitle: 'Decode Tuple Syntax',
    syntaxBreakdown: [
      {
        code: '(u16, char, bool)',
        label: 'Tuple Type',
        meaning:
          'Parentheses listing each slot\'s type in order. Slots can have completely different types (heterogeneous).',
      },
      {
        code: 'record.0  ·  record.1',
        label: 'Dot Indexing (Starts at 0)',
        meaning:
          'Reads a single slot by its position number. Rust counts from 0: .0 is the first item, .1 is the second.',
      },
      {
        code: 'let (id, grade, ok) = record;',
        label: 'Destructuring (Unpacking)',
        meaning:
          'Unpacks every slot of the tuple into separate named variables in one clean line.',
      },
      {
        code: '()',
        label: 'Unit Type (Empty Tuple)',
        meaning:
          'A tuple with 0 elements. It holds no data (0 bytes) and is Rust\'s way of saying "nothing to return".',
      },
      {
        code: '(42,)',
        label: '1-Element Tuple Comma',
        meaning:
          'A single-item tuple MUST have a trailing comma so Rust knows you mean a 1-slot tuple and not just parentheses around 42.',
      },
    ],
    howToCode: [
      'Bundle mixed values in parentheses: let student: (u16, char, bool) = (101, \'A\', true);.',
      'Read individual slots with student.0, student.1, student.2—or unpack all of them with let (id, grade, passed) = student;.',
      'Mark the tuple let mut if you want to update a field like student.1 = \'B\';.',
    ],
    compilerMentalModel:
      'A tuple\'s length and every slot\'s type are locked at compile time. Trying to access .3 on a 3-item tuple fails to compile immediately, and you cannot pick a tuple slot using a variable.',
    glossaryTerms: [
      {
        term: 'Heterogeneous',
        plainEnglish:
          'Allowed to hold different types mixed together—for example, a tuple (u8, bool, char) mixes a number, a boolean, and a character.',
      },
      {
        term: 'Arity (Fixed Length)',
        plainEnglish:
          'The exact number of slots in a tuple. A 2-tuple (pair) always has 2 slots; a 3-tuple always has 3.',
      },
      {
        term: 'Destructuring',
        plainEnglish:
          'Breaking a grouped value apart into individual variables in a single let statement.',
        example: 'let (x, y) = (10, 20);',
      },
      {
        term: 'Unit Type ()',
        plainEnglish:
          'The empty 0-element tuple. It has only one value—also written ()—and takes 0 bytes of memory.',
        example: 'let empty: () = ();',
      },
    ],
    referenceNotes: [
      '§10.1.6: Tuple types are a family of structural types for heterogeneous lists of other types.',
      '§10.1.6: A tuple type has a fixed arity (number of fields) known at compile time.',
      '§10.1.6: The 0-tuple () is called the unit type; it has exactly one value, also written (), and occupies 0 bytes.',
      '§10.1.6: A 1-tuple requires a trailing comma in both type and value syntax: let single: (i32,) = (7,);.',
      '§10.1.6: Tuple fields are accessed by constant integer indices (.0, .1, ...)—not by runtime variables.',
    ],
    specTableHeading: '§10.1.6 Tuple Specification',
    specTable: [
      { item: '()', specDetail: 'Unit type (0-tuple)', rangeOrRule: 'Size 0 bytes · single value ()' },
      { item: '(T,)', specDetail: '1-element tuple', rangeOrRule: 'Trailing comma mandatory to distinguish from (T)' },
      { item: '(T1, T2, ...)', specDetail: 'Heterogeneous tuple', rangeOrRule: 'Mixed types allowed · fixed length at compile time' },
      { item: 't.0 / let (a, b) = t;', specDetail: 'Field access & destructuring', rangeOrRule: 'Zero-based compile-time field index' },
    ],
    starterCode: `fn main() {
    // Bundle 3 different types into one tuple
    let reading: (u16, f32, bool) = (1024, 21.5, true);

    // Read by dot-index (starts at 0)
    println!("first slot (.0) = {:?}", reading.0);

    // Unpack (destructure) all 3 slots into named variables
    let (sensor_id, temp_c, is_valid) = reading;
    println!("id = {:?}, temp = {:?}, valid = {:?}", sensor_id, temp_c, is_valid);

    // Special tuples: 0-tuple (unit) and 1-tuple (trailing comma!)
    let unit_val: () = ();
    let single: (char,) = ('Z',);
    println!("unit = {:?}, single = {:?}", unit_val, single.0);
}`,
    miniTasks: [
      {
        id: 'l4-t1',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Inspect & Destructure a Tuple',
        goal: 'Run this snippet to see dot-indexing (.0, .1) and destructuring in action. Then print the third slot (status.2) as well.',
        hint: 'Add status.2 to the println! or destructure all three fields: let (code, tag, ok) = status;.',
        expectedCue: 'Prints slot 0 = 200 and unpacked values',
        starterCode: `fn main() {
    let status: (u16, char, bool) = (200, 'K', true);
    println!("slot 0 = {:?}", status.0);

    let (code, tag, ok) = status;
    println!("code = {:?}, tag = {:?}, ok = {:?}", code, tag, ok);
}`,
      },
      {
        id: 'l4-t2',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Mutate a Tuple Field',
        goal: 'Make coordinate mutable with let mut, uncomment the line that updates coordinate.1 to -12, and verify the new x and y values print.',
        hint: 'Change "let coordinate:" to "let mut coordinate:" and remove // before "coordinate.1 = -12;".',
        expectedCue: 'Prints x = 10, y = -12',
        starterCode: `fn main() {
    let coordinate: (i32, i32) = (10, 25);

    // Uncomment after adding "mut" above:
    // coordinate.1 = -12;
    let (x, y) = coordinate;
    println!("x = {:?}, y = {:?}", x, y);
}`,
      },
      {
        id: 'l4-t3',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Fix the Missing 1-Tuple Trailing Comma',
        goal: 'Run this code to see rustc reject (99) as an i32 instead of a 1-tuple (i32,). Add the required trailing comma so wrapped is a real 1-element tuple.',
        hint: 'Change "(99)" to "(99,)".',
        expectedCue: 'First fails with E0308 mismatched types; after fix prints wrapped.0 = 99',
        starterCode: `fn main() {
    // Missing trailing comma makes (99) a plain number instead of a 1-tuple
    let wrapped: (i32,) = (99);
    println!("wrapped.0 = {:?}", wrapped.0);
}`,
      },
    ],
    coachNote:
      'Explain tuples with everyday grouping analogies, then cover 0-tuple unit (), mandatory trailing comma on 1-tuples (x,), zero-based dot indexing (.0), and destructuring.',
    crossLessonKeywords: /\b(tuple|unit|\(\)|trailing comma|destructure|\.\d)\b/,
    topicCheck: {
      match: (stripped) =>
        /(?<![a-zA-Z0-9_!])\(\s*[^()\s][^()]*,\s*[^()]*\)|\.\d+\b|:\s*\(\s*\)/.test(stripped),
      mismatchReason:
        'Lesson 4 bug drills must include a tuple literal, tuple type/destructuring, .0/.1 indexing, or unit ().',
    },
  },
  {
    id: 5,
    shortLabel: 'Arrays',
    title: 'Fixed-Size Array Types',
    sections: ['§10.1.7'],
    summary:
      'Store a fixed number of values that ALL share the exact same type in a row. Both the element type T and the exact count N are baked into the array\'s type [T; N].',
    everydayAnalogy:
      'Think of an array like a row of identical numbered lockers: every locker holds the same kind of item (e.g., all i16 temperatures), numbered starting at 0, and you cannot bolt on extra lockers later.',
    syntaxBreakdownTitle: 'Decode Array Syntax',
    syntaxBreakdown: [
      {
        code: '[i16; 4]',
        label: 'Array Type [Type; Length]',
        meaning:
          'Square brackets with the element type, a semicolon, and the fixed count. [i16; 4] means "exactly four i16 integers".',
      },
      {
        code: '[18, 21, 19, 23]',
        label: 'Array Literal',
        meaning:
          'Lists every element inside square brackets, separated by commas. Every element must have the exact same type.',
      },
      {
        code: '[0; 4]',
        label: 'Repeat Shorthand',
        meaning:
          'Fills all 4 slots with the same starting value 0—identical to writing [0, 0, 0, 0].',
      },
      {
        code: 'readings[0]',
        label: 'Bracket Indexing (usize)',
        meaning:
          'Picks one slot by position (0 is first, 3 is fourth in a 4-item array). Any variable used inside [...] must have type usize.',
      },
    ],
    howToCode: [
      'Write the array type as [ElementType; Count], like let scores: [u8; 3] = [90, 85, 100];.',
      'Use repeat syntax [value; Count] when you want every slot to start with the same value, like [false; 3].',
      'Read or update items with arr[0], arr[1], etc. (add let mut if you want to modify elements).',
    ],
    compilerMentalModel:
      'In Rust, the length is part of the type: [i32; 3] and [i32; 4] are incompatible types! Rust also checks bounds: a constant out-of-bounds index like arr[4] on a 3-item array fails at compile time, while a dynamic out-of-bounds variable panics safely at runtime.',
    glossaryTerms: [
      {
        term: 'Homogeneous',
        plainEnglish:
          'Every item in the collection must be the EXACT same type—unlike tuples, an array cannot mix u8 and bool.',
      },
      {
        term: 'Contiguous Memory',
        plainEnglish:
          'All elements sit right next to each other in memory with no gaps, making array indexing very fast.',
      },
      {
        term: 'Zero-Based Indexing',
        plainEnglish:
          'Counting positions starting from 0 instead of 1. In a 3-item array, valid indices are 0, 1, and 2 (index 3 is out of bounds!).',
      },
      {
        term: 'Bounds Check & Panic',
        plainEnglish:
          'Rust verifies every array index is inside 0..length. If an index is invalid at runtime, the program immediately stops with a safe "panic" error instead of reading corrupt memory.',
      },
    ],
    referenceNotes: [
      '§10.1.7: An array type [T; N] is a fixed-size sequence of N elements of type T.',
      '§10.1.7: The length N must be a compile-time constant expression of type usize.',
      '§10.1.7: All elements are stored contiguously in memory; total size is N * size_of::<T>().',
      '§10.1.7: Every element in an array must share the exact same type T (homogeneous, unlike tuples).',
      '§10.1.7: Bounds checking — constant out-of-bounds indexing is denied by rustc at compile time; dynamic out-of-bounds indexing panics at runtime.',
    ],
    specTableHeading: '§10.1.7 Array Specification',
    specTable: [
      { item: '[T; N]', specDetail: 'Homogeneous fixed array', rangeOrRule: 'N is part of the type (compile-time usize)' },
      { item: '[val; N]', specDetail: 'Repeat expression', rangeOrRule: 'Initializes all N slots with val' },
      { item: 'arr[idx]', specDetail: 'Zero-based indexing', rangeOrRule: 'idx must be usize (0..N)' },
      { item: 'Out-of-bounds', specDetail: 'Memory-safe check', rangeOrRule: 'Const idx: compile error · runtime idx: panic' },
    ],
    starterCode: `fn main() {
    // 4 identical i16 numbers stored side by side
    let readings: [i16; 4] = [18, 21, 19, 23];

    // Repeat syntax: 3 booleans all starting as false
    let mut flags: [bool; 3] = [false; 3];
    flags[1] = true; // Update the middle slot (index 1)

    let last_idx: usize = 3; // Index variables must be usize
    println!("first = {:?}, last = {:?}", readings[0], readings[last_idx]);
    println!("flags = {:?}", flags);
}`,
    miniTasks: [
      {
        id: 'l5-t1',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Create & Index Your First Array',
        goal: 'Run this snippet to print the entire array and its first item (index 0). Then change index 0 to index 2 to print the last score (100).',
        hint: 'Remember zero-based indexing: 90 is at [0], 85 is at [1], and 100 is at [2].',
        expectedCue: 'Prints [90, 85, 100] and picked = 90 (then 100)',
        starterCode: `fn main() {
    let scores: [u8; 3] = [90, 85, 100];
    let picked: u8 = scores[0];

    println!("all scores = {:?}", scores);
    println!("picked = {:?}", picked);
}`,
      },
      {
        id: 'l5-t2',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Fix an Array Length Mismatch',
        goal: 'In Rust, [i32; 3] and [i32; 4] are different types! Run this code to see rustc catch the mismatch, then fix the type annotation to [i32; 4].',
        hint: 'Change "[i32; 3]" to "[i32; 4]" so it matches the 4-element repeat expression [7; 4].',
        expectedCue: 'Prints grid = [7, 7, 42, 7]',
        starterCode: `fn main() {
    // Type says 3 items, but [7; 4] creates 4 items!
    let mut grid: [i32; 3] = [7; 4];
    grid[2] = 42;
    println!("grid = {:?}", grid);
}`,
      },
      {
        id: 'l5-t3',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Trigger & Fix a Compile-Time Bounds Error',
        goal: 'Run this code to see rustc catch channels[4] at compile time on a 3-item array (§10.1.7). Fix the index to a valid position (0, 1, or 2) so it compiles.',
        hint: 'For [u8; 3], only indices 0, 1, and 2 exist. Try channels[2].',
        expectedCue: 'First fails with index out of bounds at compile time; after fix prints picked = 30',
        starterCode: `fn main() {
    let channels: [u8; 3] = [10, 20, 30];

    // Index 4 does not exist in a 3-item array -> compile-time error!
    let picked: u8 = channels[4];
    println!("picked = {:?}", picked);
}`,
      },
    ],
    coachNote:
      'Explain homogeneous [T; N] arrays, zero-based usize indexing, repeat syntax [val; N], and compile-time vs runtime out-of-bounds checks.',
    crossLessonKeywords: /\b(array|fixed-size|bounds|index|homogeneous|\[.*;.*\])\b/,
    topicCheck: {
      match: (stripped) =>
        /\[[^[\]]+;\s*\d+\]|\[[^[\]]*,[^[\]]*\]|\b[a-zA-Z_][a-zA-Z0-9_]*\s*\[\s*[^[\]]+\]/.test(
          stripped
        ),
      mismatchReason:
        'Lesson 5 bug drills must include a fixed-size array [T; N], array literal, repeat syntax, or array indexing.',
    },
  },
  {
    id: 6,
    shortLabel: 'Type Casts',
    title: 'Type Casting & Type Alignment (as)',
    sections: ['§8.2.15'],
    summary:
      'Convert values explicitly between primitive types using the as keyword—aligning mismatched integer widths, truncating floats to integers, and converting between u8, char, u32, and bool.',
    everydayAnalogy:
      'Think of an as cast like an official currency exchange booth: Rust refuses to mix different coin denominations automatically, so you step up to the as booth to convert a u8 coin into a u16 coin (or pour a decimal f64 cup into a whole-number i32 container).',
    syntaxBreakdownTitle: 'Decode Type Cast (as) Syntax',
    syntaxBreakdown: [
      {
        code: 'small_u8 as u16',
        label: 'Widening Integer Cast (Lossless · §8.2.15)',
        meaning:
          'Converts a smaller integer type into a wider one (like u8 -> u16 or i16 -> i32). Preserves the exact mathematical value with zero data loss.',
      },
      {
        code: '300u16 as u8',
        label: 'Narrowing Integer Cast (Bit Truncation · §8.2.15)',
        meaning:
          'Chops off the high bits to fit a wider integer into a smaller box. 300 in binary is 0b1_0010_1100; keeping the lowest 8 bits leaves 44 (300 - 256).',
      },
      {
        code: '36.8f64 as i32',
        label: 'Float-to-Integer Cast (Truncate & Saturate · §8.2.15)',
        meaning:
          'Drops the fractional decimal part toward zero (36.8 -> 36, -3.9 -> -3). Huge floats clamp (saturate) to the integer\'s min/max, and NaN becomes 0.',
      },
      {
        code: "65u8 as char  ·  'A' as u32  ·  true as u8",
        label: 'char & bool Primitive Casts (§8.2.15)',
        meaning:
          'Only u8 (0..=255) can be cast directly to char with as char. Any char can be cast to an integer (like as u32) to read its Unicode code point, and bool casts to 1 or 0.',
      },
      {
        code: '(a as u16) + b',
        label: 'Aligning Types in Expressions',
        meaning:
          'Because Rust never auto-converts numbers, wrap or cast the mismatched operand with as so both sides of +, -, or a comparison have the exact same type.',
      },
    ],
    howToCode: [
      'Align two different integer widths before adding or comparing them: let total: u16 = (a_u8 as u16) + b_u16;.',
      'Convert between whole numbers and decimals explicitly: let whole: i32 = price_f64 as i32; and let exact: f64 = count_i32 as f64;.',
      'Remember §8.2.15 restrictions: only u8 can cast as char (not u16/u32), and nothing can cast as bool (use != 0 instead!).',
    ],
    compilerMentalModel:
      'Rust enforces zero implicit numeric conversions so hidden truncation or sign bugs cannot sneak past compile time. When you write expr as Type (§8.2.15), you tell rustc you explicitly authorize that exact primitive conversion.',
    glossaryTerms: [
      {
        term: 'Explicit Type Cast (as)',
        plainEnglish:
          'Writing value as TargetType to explicitly convert a value from one primitive type to another.',
        example: 'let wide: u16 = 42u8 as u16;',
      },
      {
        term: 'Widening vs. Narrowing Cast',
        plainEnglish:
          'Widening moves a value into a bigger bit-width (like u8 to u16, always safe). Narrowing moves a value into a smaller bit-width (like u16 to u8, which chops off high bits).',
      },
      {
        term: 'Truncation (Toward Zero)',
        plainEnglish:
          'Dropping the decimal fraction of a float without rounding—for example, 9.9 as i32 becomes 9, and -9.9 as i32 becomes -9.',
      },
      {
        term: 'Saturating Cast',
        plainEnglish:
          'When casting a float that is too large for an integer type (like 999.0f64 as u8), Rust clamps it to the closest boundary (255 for u8) instead of wrapping around.',
      },
    ],
    referenceNotes: [
      '§8.2.15: A type cast expression is written expr as Type and performs an explicit conversion between allowed primitive types.',
      '§8.2.15: Integer-to-integer casts zero-extend (if unsigned) or sign-extend (if signed) when widening, and truncate the most-significant bits when narrowing.',
      '§8.2.15: Float-to-integer casts round toward zero (truncate fractional part), saturate to the target integer\'s minimum/maximum if out of range, and map NaN to 0.',
      '§8.2.15: Only u8 may be cast to char (because every 0..=255 byte is a valid Unicode scalar value), while char may be cast to any integer type.',
      '§8.2.15: bool may be cast to any integer type (false -> 0, true -> 1), but NO type can be cast to bool (e.g. 1u8 as bool is a compile error E0054).',
    ],
    specTableHeading: '§8.2.15 Type Cast (as) Specification',
    specTable: [
      { item: 'int as int', specDetail: 'Integer width/sign cast', rangeOrRule: 'Widening extends · narrowing truncates high bits' },
      { item: 'float as int · int as float', specDetail: 'Numeric category cast', rangeOrRule: 'float -> int truncates toward 0, saturates bounds, NaN -> 0' },
      { item: 'u8 as char · char as int', specDetail: 'Unicode scalar cast', rangeOrRule: 'ONLY u8 -> char is allowed (u32 as char is forbidden)' },
      { item: 'bool as int', specDetail: 'Boolean to integer', rangeOrRule: 'true -> 1, false -> 0 (int as bool is forbidden: E0054)' },
    ],
    starterCode: `fn main() {
    let sensor_u8: u8 = 200;
    let offset_u16: u16 = 1_000;

    // 1. Widen u8 -> u16 with 'as' so both sides have type u16
    let combined: u16 = (sensor_u8 as u16) + offset_u16;

    // 2. Float -> integer truncates the decimal part toward zero
    let temp_f64: f64 = 36.8;
    let temp_i32: i32 = temp_f64 as i32;

    // 3. u8 -> char, char -> u32, and bool -> u8
    let letter: char = 82u8 as char;
    let crab_code: u32 = '🦀' as u32;
    let flag_bit: u8 = true as u8;

    println!("combined = {:?}, temp_i32 = {:?}", combined, temp_i32);
    println!("letter = {:?}, crab_code = {:?}, flag_bit = {:?}", letter, crab_code, flag_bit);
}`,
    miniTasks: [
      {
        id: 'l6-t1',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Widen an Integer & Truncate a Float with as',
        goal: 'Run this snippet to see u8 as u16 and f64 as i32 in action. Then change float_temp from 27.9 to 36.8 so wide = 200, whole_temp = 36 prints.',
        hint: 'Change "let float_temp: f64 = 27.9;" to "let float_temp: f64 = 36.8;".',
        expectedCue: 'Prints wide = 200, whole_temp = 36',
        starterCode: `fn main() {
    let small: u8 = 200;
    let wide: u16 = small as u16;

    let float_temp: f64 = 27.9;
    let whole_temp: i32 = float_temp as i32;

    println!("wide = {:?}, whole_temp = {:?}", wide, whole_temp);
}`,
      },
      {
        id: 'l6-t2',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Cast Between u8, char, and u32 Code Points',
        goal: 'In §8.2.15, `u8 as char` turns an ASCII byte into a character, and `char as u32` reads any character\'s Unicode scalar number. Replace the placeholder values for `letter` and `crab_code` using `ascii_byte as char` and `\'🦀\' as u32`.',
        hint: 'Write "let letter: char = ascii_byte as char;" and "let crab_code: u32 = \'🦀\' as u32;" (or "crab as u32").',
        expectedCue: 'Prints letter = \'R\', crab_code = 129408',
        starterCode: `fn main() {
    let ascii_byte: u8 = 82; // ASCII code for 'R'

    // TODO: Cast ascii_byte into a char using \`as char\`
    let letter: char = '?';

    // TODO: Cast '🦀' into its u32 Unicode scalar value using \`as u32\`
    let crab_code: u32 = 0;

    println!("letter = {:?}, crab_code = {:?}", letter, crab_code);
}`,
      },
      {
        id: 'l6-t3',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Fix a Forbidden u16 as char Cast',
        goal: 'Run this code to see rustc reject code_u16 as char (E0604: only u8 can be cast as char). Fix it by changing code_u16\'s type to u8 (or casting (code_u16 as u8) as char) so badge = \'Z\' prints.',
        hint: 'Change "let code_u16: u16 = 90;" to "let code_u16: u8 = 90;" or write "(code_u16 as u8) as char".',
        expectedCue: 'First fails with E0604 (only u8 can be cast as char); after fix prints badge = \'Z\'',
        starterCode: `fn main() {
    let code_u16: u16 = 90;

    // §8.2.15: Only u8 (not u16 or u32) can be cast directly as char!
    let badge: char = code_u16 as char;
    println!("badge = {:?}", badge);
}`,
      },
    ],
    coachNote:
      'Explain explicit primitive type casts with as in §8.2.15: widening vs narrowing integer bit truncation, float-to-integer truncation toward zero & saturation, u8 as char (and why u16/u32 as char is forbidden E0604), char as u32, and bool as integer (and why integer as bool is forbidden E0054).',
    crossLessonKeywords:
      /\b(cast|casting|as\s+(?:u8|u16|u32|i32|f64|char|bool)|truncat|widen|narrow|saturat|e0604|e0054)\b/,
    topicCheck: {
      match: (stripped) => {
        const hasExplicitCast =
          /\bas\s+(?:u8|u16|u32|u64|u128|usize|i8|i16|i32|i64|i128|isize|f32|f64|char|bool)\b/.test(
            stripped
          );
        const distinctTypes = new Set([
          ...(stripped.match(
            /\b(?:u8|u16|u32|u64|u128|usize|i8|i16|i32|i64|i128|isize|f32|f64|char|bool)\b/g
          ) ?? []),
        ]);
        return hasExplicitCast || distinctTypes.size >= 2;
      },
      mismatchReason:
        'Lesson 6 bug drills must focus on explicit type casting with `as` or aligning at least two distinct primitive types (§8.2.15).',
    },
  },
  {
    id: 7,
    shortLabel: 'Comparisons',
    title: 'Comparison Operators',
    sections: ['§8.2.8'],
    summary:
      'Turn any two values of the exact same type into a bool using equality (==, !=) and ordering (<, >, <=, >=)—across numbers, chars, booleans, tuples, and arrays.',
    everydayAnalogy:
      'Think of a comparison operator like a precision balance scale with two identical trays: both trays must hold the exact same kind of item (e.g., two u16 numbers or two (u8, char) tuples), and the scale tips to either true or false.',
    syntaxBreakdownTitle: 'Decode Comparison Operators',
    syntaxBreakdown: [
      {
        code: '==  ·  !=',
        label: 'Equality & Inequality (§8.2.8)',
        meaning:
          'Checks whether two values of the exact same type are equal (==) or not equal (!=). Always produces a bool (true or false). Never confuse == (compare) with = (assign)!',
      },
      {
        code: '<  ·  >  ·  <=  ·  >=',
        label: 'Ordering Comparisons (§8.2.8)',
        meaning:
          'Checks whether the left operand is less than (<), greater than (>), at most (<=), or at least (>=) the right operand. Always evaluates to a bool.',
      },
      {
        code: '(a as u16) < b',
        label: 'Strict Same-Type Rule',
        meaning:
          'Rust refuses to compare different numeric widths directly (like u8 < u16 or i32 == f64). Use the as cast you learned in Lesson 6 so both sides share the exact same type!',
      },
      {
        code: "(2, 'Z') < (2, 'a')",
        label: 'Lexicographical Ordering (Char, Tuple, Array)',
        meaning:
          'Chars compare by Unicode scalar code point (\'A\'..\'Z\' come before \'a\'..\'z\'). Same-type tuples and arrays compare slot-by-slot from left to right until the first difference.',
      },
      {
        code: '10 < x < 30   // Compile Error!',
        label: 'Comparisons Do Not Chain (§8.2.8)',
        meaning:
          'Because 10 < x immediately becomes a bool, writing 10 < x < 30 tries to compare a bool against 30. Rust forbids chained comparisons at compile time.',
      },
    ],
    howToCode: [
      'Make sure both sides of ==, !=, <, >, <=, >= have the exact same type: let at_target: bool = altitude == 500;.',
      'If two integers have different widths (like u8 and u16), cast the smaller one with as first: (sensor_u8 as u16) < limit_u16.',
      'Compare same-type tuples or arrays directly to sort or rank multi-field records: (2, \'D\') >= (2, \'C\').',
    ],
    compilerMentalModel:
      'In Rust Reference §8.2.8, all six comparison operators require identical operand types and always return bool. Because the output is already a bool, comparisons are non-associative and cannot be chained without logical operators.',
    glossaryTerms: [
      {
        term: 'Equality Operator (==, !=)',
        plainEnglish:
          'An operator that tests whether two values of the same type are identical (==) or different (!=) and returns true or false.',
        example: 'let matched: bool = code_a == code_b;',
      },
      {
        term: 'Ordering Operator (<, >, <=, >=)',
        plainEnglish:
          'An operator that compares the relative order of two same-type values and returns true or false.',
        example: 'let cleared: bool = altitude_m >= 500;',
      },
      {
        term: 'Lexicographical Comparison',
        plainEnglish:
          'Comparing compound values (like tuples or arrays) element-by-element from left to right—just like alphabetical order in a dictionary.',
        example: '(1, 99) < (2, 0) // true because slot .0 (1 < 2) decides first',
      },
      {
        term: 'Non-Associative (No Chaining)',
        plainEnglish:
          'A grammar rule meaning two comparison operators cannot sit back-to-back like a < b < c without parentheses or a logical operator in between.',
      },
    ],
    referenceNotes: [
      '§8.2.8: The comparison operators are == (equal), != (not equal), > (greater than), < (less than), >= (greater than or equal to), and <= (less than or equal to).',
      '§8.2.8: Both operands of a comparison operator must have the exact same type, and the expression always has type bool.',
      '§8.2.8: Comparison operators are non-associative and cannot be chained (e.g., a < b < c is rejected by the parser).',
      '§8.2.8 & §10.1: Ordering is defined on integers, floats (where f64::NAN != f64::NAN), char (by Unicode scalar value), bool (false < true), same-type arrays, and same-type tuples up to arity 12 in core (lexicographically).',
    ],
    specTableHeading: '§8.2.8 Comparison Operators Specification',
    specTable: [
      { item: 'lhs == rhs · lhs != rhs', specDetail: 'Equality & inequality', rangeOrRule: 'Same type required -> returns bool (NaN != NaN is true)' },
      { item: 'lhs < rhs · lhs > rhs', specDetail: 'Strict ordering', rangeOrRule: 'Numbers, char (Unicode), bool (false < true), tuples, arrays' },
      { item: 'lhs <= rhs · lhs >= rhs', specDetail: 'Inclusive ordering', rangeOrRule: 'Same type required -> returns bool' },
      { item: 'a < b < c', specDetail: 'Chained comparison', rangeOrRule: 'Compile-time syntax error (must join two comparisons with &&)' },
    ],
    starterCode: `fn main() {
    let altitude_m: u16 = 500;
    let min_safe_m: u16 = 300;

    // 1. Equality and ordering comparisons always produce a bool
    let at_cruise: bool = altitude_m == 500;
    let above_min: bool = altitude_m >= min_safe_m;

    // 2. Tuples & chars compare left-to-right (lexicographically)
    let ver_a: (u8, char) = (2, 'A');
    let ver_b: (u8, char) = (2, 'C');
    let newer_needed: bool = ver_a < ver_b;

    println!("at_cruise = {:?}, above_min = {:?}", at_cruise, above_min);
    println!("ver_a < ver_b = {:?}", newer_needed);
}`,
    miniTasks: [
      {
        id: 'l7-t1',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Compare Altitude Against Minimum & Target',
        goal: 'Run this snippet to see >= and == compare u16 altitudes. Then change altitude_m from 450 to 500 so cleared_min and at_target both print true.',
        hint: 'Change "let altitude_m: u16 = 450;" to "let altitude_m: u16 = 500;".',
        expectedCue: 'Prints cleared_min = true, at_target = true',
        starterCode: `fn main() {
    let altitude_m: u16 = 450;
    let min_altitude_m: u16 = 300;
    let target_altitude_m: u16 = 500;

    let cleared_min: bool = altitude_m >= min_altitude_m;
    let at_target: bool = altitude_m == target_altitude_m;

    println!("cleared_min = {:?}, at_target = {:?}", cleared_min, at_target);
}`,
      },
      {
        id: 'l7-t2',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Compare Tuple Versions Lexicographically',
        goal: 'Same-type tuples compare slot .0 first, then slot .1. Replace `false` in `up_to_date` with a tuple comparison (`current_ver >= required_ver`) so it evaluates and prints `up_to_date = true`.',
        hint: 'Replace "let up_to_date: bool = false;" with "let up_to_date: bool = current_ver >= required_ver;".',
        expectedCue: 'Prints up_to_date = true',
        starterCode: `fn main() {
    let current_ver: (u8, char) = (2, 'D');
    let required_ver: (u8, char) = (2, 'C');

    // TODO: Compare current_ver and required_ver using >=
    let up_to_date: bool = false;
    println!("up_to_date = {:?}", up_to_date);
}`,
      },
      {
        id: 'l7-t3',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Align Mismatched Types in a Comparison (u8 vs u16)',
        goal: 'Run this code to see rustc reject comparing a u8 against a u16 (E0308). Use an as cast from Lesson 6: (sensor_a as u16) < limit_b (or change sensor_a\'s type to u16) so within_limit = true prints.',
        hint: 'Write "(sensor_a as u16) < limit_b" or change "let sensor_a: u8 = 120;" to "let sensor_a: u16 = 120;".',
        expectedCue: 'First fails with E0308 type mismatch; after fix prints within_limit = true',
        starterCode: `fn main() {
    let sensor_a: u8 = 120;
    let limit_b: u16 = 200;

    // rustc refuses to compare u8 and u16 without aligning types!
    let within_limit: bool = sensor_a < limit_b;
    println!("within_limit = {:?}", within_limit);
}`,
      },
    ],
    coachNote:
      'Explain comparison operators (==, !=, <, >, <=, >=) in §8.2.8: requiring identical types on both sides, using as casts when comparing different integer widths, lexicographical ordering on char/tuples/arrays, and why comparisons cannot chain (a < b < c).',
    crossLessonKeywords:
      /\b(comparison|equal|inequality|ordering|lexicographical|nan|==|!=|<=|>=)\b/,
    topicCheck: {
      match: (stripped) => /==|!=|<=|>=|(?<![a-zA-Z0-9_-])[<>](?![=<>])/.test(stripped),
      mismatchReason:
        'Lesson 7 bug drills must focus on comparison operators (==, !=, <, >, <=, >=).',
    },
  },
  {
    id: 8,
    shortLabel: 'Logical Ops',
    title: 'Logical & Boolean Operators',
    sections: ['§8.2.4', '§8.2.8', '§8.2.9'],
    summary:
      'Combine and invert boolean conditions using logical NOT (!), short-circuit AND (&&), short-circuit OR (||), and eager boolean XOR (^), mastering operator precedence.',
    everydayAnalogy:
      'Think of logical operators like wiring safety switches on a machine: && (AND) wires switches in series so EVERY switch must be on, || (OR) wires switches in parallel so ANY switch turns it on, and ! (NOT) flips a switch upside down.',
    syntaxBreakdownTitle: 'Decode Logical & Boolean Operators',
    syntaxBreakdown: [
      {
        code: '!flag',
        label: 'Logical Negation / NOT (§8.2.4)',
        meaning:
          'Flips a bool value: !true becomes false, and !false becomes true. Has the highest precedence among logical operators.',
      },
      {
        code: 'lhs && rhs',
        label: 'Short-Circuit Logical AND (§8.2.9)',
        meaning:
          'Evaluates to true only when BOTH lhs and rhs are true. Lazy (short-circuiting): if lhs is false, Rust skips evaluating rhs completely.',
      },
      {
        code: 'lhs || rhs',
        label: 'Short-Circuit Logical OR (§8.2.9)',
        meaning:
          'Evaluates to true when AT LEAST ONE of lhs or rhs is true. Lazy (short-circuiting): if lhs is true, Rust skips evaluating rhs completely.',
      },
      {
        code: 'a || b && !c',
        label: 'Logical Operator Precedence (§8.2.9)',
        meaning:
          'Prefix ! runs first, then comparisons (<, ==), then &&, and finally ||. So a || b && !c is grouped as a || (b && (!c)). Use parentheses (...) to make intent crystal clear!',
      },
      {
        code: 'a ^ b  ·  a & b  ·  a | b',
        label: 'Eager Boolean XOR / AND / OR (§8.2.4)',
        meaning:
          'On bool operands, ^ (XOR) is true when exactly one side is true (same as a != b), while single & and | always evaluate both sides eagerly without short-circuiting.',
      },
    ],
    howToCode: [
      'Join two comparisons with && to test if a number sits inside a range: let in_zone: bool = 10 < temp && temp < 30;.',
      'Combine !, &&, and || to express multi-condition rules: let gate_open: bool = is_admin || (has_ticket && !is_banned);.',
      'Use ^ (boolean XOR) when you need "one or the other, but NOT both": let valid_mode: bool = mode_a ^ mode_b;.',
    ],
    compilerMentalModel:
      'In Rust Reference §8.2.9, && and || only accept bool operands (never numbers!) and short-circuit from left to right. Because && binds tighter than ||, always add parentheses when you want (a || b) && c.',
    glossaryTerms: [
      {
        term: 'Short-Circuit Evaluation (Lazy Boolean)',
        plainEnglish:
          'Stopping as soon as the final boolean answer is certain: false && rhs skips rhs (answer must be false), and true || rhs skips rhs (answer must be true).',
      },
      {
        term: 'Operator Precedence',
        plainEnglish:
          'The priority order that decides which operator groups first when there are no parentheses: ! first, then comparisons, then &&, and finally ||.',
        example: 'a || b && c  // parsed as a || (b && c)',
      },
      {
        term: 'Exclusive OR (XOR · ^)',
        plainEnglish:
          'A boolean operator that returns true when its two boolean inputs are DIFFERENT, and false when they are both true or both false.',
        example: 'true ^ false // true, whereas true ^ true is false',
      },
      {
        term: 'Eager Boolean Operator (&, |, ^)',
        plainEnglish:
          'Single &, |, and ^ on booleans always evaluate both the left and right operands—unlike && and ||, which can skip the right side.',
      },
    ],
    referenceNotes: [
      '§8.2.4: Prefix ! on a bool operand performs logical negation (!true == false, !false == true).',
      '§8.2.9: The lazy boolean operators && (AND) and || (OR) take bool operands and return a bool; the right operand is evaluated only when the left operand does not decide the outcome.',
      '§8.2.9: Operator precedence — prefix ! binds tighter than comparisons (==, <, >), which bind tighter than &&, which binds tighter than ||.',
      '§8.2.4: Binary &, |, and ^ applied to bool operands compute eager boolean AND, OR, and XOR (always evaluating both operands).',
      '§8.2.8 & §8.2.9: Range checks written as chained comparisons (a < b < c) must be expressed by joining two comparisons with && (a < b && b < c).',
    ],
    specTableHeading: '§8.2.4 & §8.2.9 Logical & Boolean Operators',
    specTable: [
      { item: '!expr', specDetail: 'Logical negation (NOT)', rangeOrRule: 'bool -> bool · highest logical precedence' },
      { item: 'lhs && rhs', specDetail: 'Lazy (short-circuit) AND', rangeOrRule: 'Skips rhs if lhs is false · binds tighter than ||' },
      { item: 'lhs || rhs', specDetail: 'Lazy (short-circuit) OR', rangeOrRule: 'Skips rhs if lhs is true · lowest logical precedence' },
      { item: 'lhs ^ rhs · lhs & rhs · lhs | rhs', specDetail: 'Eager boolean XOR / AND / OR', rangeOrRule: 'Always evaluates both bool operands' },
    ],
    starterCode: `fn main() {
    let temp_c: i16 = 22;
    let humidity_pct: u8 = 45;
    let sensor_fault: bool = false;

    // 1. Join two comparisons with && for a range check
    let temp_ok: bool = 18 <= temp_c && temp_c <= 26;
    let dry_enough: bool = humidity_pct < 60;

    // 2. Combine booleans with && (AND), || (OR), ! (NOT), and ^ (XOR)
    let system_ready: bool = temp_ok && dry_enough && !sensor_fault;
    let backup_xor: bool = true ^ false;

    println!("temp_ok = {:?}, dry_enough = {:?}", temp_ok, dry_enough);
    println!("system_ready = {:?}, backup_xor = {:?}", system_ready, backup_xor);
}`,
    miniTasks: [
      {
        id: 'l8-t1',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Combine Launch Checks with >= and &&',
        goal: 'Run this snippet to see >= and && evaluate fuel and weather checks. Then change fuel_pct from 40 to 85 so enough_fuel and can_launch both print true.',
        hint: 'Change "let fuel_pct: u8 = 40;" to "let fuel_pct: u8 = 85;" (or any u8 >= 80) and run again.',
        expectedCue: 'Prints enough_fuel = true, can_launch = true',
        starterCode: `fn main() {
    let fuel_pct: u8 = 40;
    let weather_clear: bool = true;

    let enough_fuel: bool = fuel_pct >= 80;
    let can_launch: bool = enough_fuel && weather_clear;

    println!("enough_fuel = {:?}, can_launch = {:?}", enough_fuel, can_launch);
}`,
      },
      {
        id: 'l8-t2',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Combine !, &&, and || with Precedence',
        goal: 'Write the boolean expression for `gate_open`: open the gate when `is_admin` is true OR (`has_ticket` is true AND NOT `is_banned`). Because `is_admin = true` and `is_banned = true`, only the right precedence (`is_admin || (has_ticket && !is_banned)`) opens the gate — grouping `(is_admin || has_ticket) && !is_banned` evaluates to `false`!',
        hint: 'Replace "let gate_open: bool = false;" with "let gate_open: bool = is_admin || (has_ticket && !is_banned);".',
        expectedCue: 'Prints gate_open = true (wrong grouping prints false)',
        starterCode: `fn main() {
    let is_admin: bool = true;
    let has_ticket: bool = false;
    let is_banned: bool = true;

    // TODO: Open the gate if is_admin OR (has_ticket AND NOT is_banned)
    let gate_open: bool = false;
    println!("gate_open = {:?}", gate_open);
}`,
      },
      {
        id: 'l8-t3',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Rewrite a Chained Comparison Using &&',
        goal: 'Run this code to see rustc reject the chained comparison 10 < temp < 30 (§8.2.8). Rewrite it as two separate comparisons joined by && (10 < temp && temp < 30) so it compiles.',
        hint: 'Replace "10 < temp < 30" with "10 < temp && temp < 30".',
        expectedCue: 'First fails on chained comparison; after fix with && prints in_comfort_zone = true',
        starterCode: `fn main() {
    let temp: i32 = 22;

    // Chained comparisons like 10 < temp < 30 are rejected by rustc!
    let in_comfort_zone: bool = 10 < temp < 30;
    println!("in_comfort_zone = {:?}", in_comfort_zone);
}`,
      },
    ],
    coachNote:
      'Explain logical & boolean operators (!, &&, ||, ^, &, |) in §8.2.4 and §8.2.9 (and joining §8.2.8 comparisons): lazy short-circuit evaluation of && and ||, operator precedence (! before comparisons before && before ||), eager boolean XOR/AND/OR (§8.2.4), and joining range comparisons with &&.',
    crossLessonKeywords:
      /\b(logical|short-circuit|precedence|chained|bitwise|xor|negation|&&|\|\|)\b/,
    topicCheck: {
      match: (stripped) => /&&|\|\||!\s*[a-zA-Z_(]|\^/.test(stripped),
      mismatchReason:
        'Lesson 8 bug drills must focus on logical or boolean operators (!, &&, ||, ^).',
    },
  },
];

export const DEFAULT_CURRICULUM_RULES: CurriculumRules = {
  version: 1,
  allowedSyntax: DEFAULT_ALLOWED_SYNTAX,
  forbiddenConcepts: DEFAULT_FORBIDDEN_CONCEPTS,
  lessonNotes: Object.fromEntries(
    DEFAULT_LESSONS.map((lesson) => [lesson.id, lesson.coachNote])
  ) as Record<number, string>,
};

