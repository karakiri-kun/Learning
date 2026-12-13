import type { LessonSpec } from '../../types/workbench.ts';

export const SCALAR_LESSONS: LessonSpec[] = [
  {
    id: 1,
    slug: 'rust-bool',
    contentRevision: 2,
    track: 'rust-core',
    shortLabel: 'bool',
    title: 'First Steps in Rust, Bindings & Booleans',
    primarySkill: 'mutability-shadowing',
    secondarySkills: ['numeric-overflow-casts', 'operators-precedence-logic'],
    sections: ['§10.1.1'],
    summary:
      'Start from zero: learn how a minimal Rust program runs inside fn main(), how let, let mut, and let shadowing bind values, and how the bool type represents true or false.',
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
          'Locking a variable by default with `let` creates an **immutable binding**, and writing `: bool` to state its exact type is called a **type annotation**. `= true` stores the value, and `;` ends the statement.',
      },
      {
        code: 'let mut light_on: bool = false;',
        label: 'Changeable Variable (Mutable)',
        meaning:
          'Adding `mut` opts into **mutability** (a **mutable binding**), unlocking the variable so you can reassign a new `bool` value of the same type on a later line.',
      },
      {
        code: 'let status: u8 = 1;  let status: bool = true;',
        label: 'Shadowing (Re-declaring with let)',
        meaning:
          'Re-declaring the same name with a fresh `let` is called **variable shadowing**—it creates a brand-new binding that hides the old one (even changing type; here `u8` is a 0..=255 whole number, covered in Lesson 2).',
      },
      {
        code: '!light_on  ·  println!("{:?}", is_ready);',
        label: 'Unary NOT (!) & Printing Macro (println!)',
        meaning:
          '! before a bool flips it (!true is false). The ! at the end of println! means it is a macro (code generator) rather than a normal function; {} prints cleanly while {:?} prints a debug view.',
      },
    ],
    howToCode: [
      'Put every statement inside fn main() { ... } and end each statement with a semicolon ;.',
      'Use let name: bool = true; by default, add mut (let mut name = false;) to reassign the same type, or write a new let name = ...; to shadow it cleanly (even across types!).',
      'Use !flag to invert a bool and println!("{:?}", name); whenever you want to inspect what a variable holds.',
    ],
    compilerMentalModel:
      'Rust is strict on purpose: bool is NEVER a number. Unlike JavaScript or C, rustc refuses 1 or 0 where a bool is expected—it only accepts true or false. Meanwhile, let mut mutates one typed slot in place, whereas let shadowing creates a fresh binding that can even change type.',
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
        term: 'Shadowing (Re-declaring with let)',
        plainEnglish:
          'Declaring a new variable with the same name using let. Unlike let mut reassignment, shadowing creates a fresh binding and can even change the variable\'s type.',
        example: 'let flag: u8 = 1; let flag: bool = true;',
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
      'Bindings & Shadowing: let creates an immutable binding; let mut permits same-type reassignment; a subsequent let with the same name shadows the prior binding and may change its type.',
    ],
    specTableHeading: '§10.1.1 Boolean & Binding Specification',
    specTable: [
      { item: 'bool', specDetail: '1 byte (8 bits)', rangeOrRule: 'Strictly true (0x01) or false (0x00)' },
      { item: 'let x = true;', specDetail: 'Immutable binding', rangeOrRule: 'Cannot be reassigned after creation' },
      { item: 'let mut x = false;', specDetail: 'Mutable binding', rangeOrRule: 'May be reassigned to another value of the same type' },
      { item: 'let x = 1u8; let x = true;', specDetail: 'let shadowing', rangeOrRule: 'Creates a fresh binding; may change type (unlike let mut)' },
      { item: '!flag', specDetail: 'Unary logical NOT', rangeOrRule: 'Flips true <-> false (binary && / || come in Lesson 8)' },
    ],
    starterCode: `fn main() {
    // 1. Create a locked (immutable) boolean value
    let is_ready: bool = true;

    // 2. Create a changeable (mutable) boolean value
    let mut light_on: bool = false;
    light_on = !light_on; // Flip false -> true with !

    // 3. Shadowing: re-declare "status" with a new type (u8 -> bool)
    let status: u8 = 1;
    let status: bool = is_ready;

    println!("is_ready = {:?}, light_on = {:?}, status = {:?}", is_ready, light_on, status);
}`,
    miniTasks: [
      {
        id: 'l1-t1',
        slug: 'bool-first-program',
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
        slug: 'bool-let-mut-flip',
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
        slug: 'bool-shadow-not-number',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Fix a Number-as-Bool Error & Shadow Cleanly',
        goal: 'Run this code as-is to see rustc refuse to treat 1 as a bool (E0308). Fix is_active to a real bool (true, or shadow a u8 raw_flag into a bool via `let is_active: bool = true;`) so `is_active = true, allowed = true` prints.',
        hint: 'Replace `let is_active: bool = 1;` with `let is_active: bool = true;` (or `!false`). Notice how `let allowed` shadows `u8` into `bool`!',
        expectedCue: 'First triggers E0308; after fix prints is_active = true, allowed = true',
        starterCode: `fn main() {
    // Deliberate beginner bug: 1 is a number, NOT a bool!
    let is_active: bool = 1;
    let is_locked: bool = false;

    // Shadowing lets you re-declare "allowed" with a fresh bool type:
    let allowed: u8 = 0;
    let allowed: bool = !is_locked;
    println!("is_active = {:?}, allowed = {:?}", is_active, allowed);
}`,
      },
    ],
    coachNote:
      'Assume zero Rust knowledge. Gently explain fn main(), let vs let mut vs let shadowing (including across types), semicolons, println!("{:?}", ...), bool literals (true/false), unary !, and why Rust has no 0/1 truthiness. Save binary && / || short-circuiting for Lesson 8.',
    crossLessonKeywords: /\b(bool|boolean|true|false|mut|mutable|immutable|shadow|shadowing|println)\b/,
    topicCheck: {
      match: (stripped) =>
        /\b(?:bool|true|false)\b|(?<![a-zA-Z0-9_])!\s*[a-zA-Z_(]|&&|\|\|/.test(stripped),
      mismatchReason:
        'Lesson 1 bug drills must focus on bool values, unary !, let mut, or let shadowing with bool flags.',
    },
  },
  {
    id: 2,
    slug: 'rust-numbers',
    contentRevision: 2,
    track: 'rust-core',
    shortLabel: 'Numbers',
    title: 'Numeric Types & Literals',
    primarySkill: 'numeric-overflow-casts',
    secondarySkills: ['mutability-shadowing', 'ieee754-formats-bits'],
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
          'Types for numbers with a decimal point like `3.14` or `-0.5`. When you omit a **type annotation**, Rust automatically deduces the type (defaulting decimals to `f64` and integers to `i32`)—this is called **type inference**.',
      },
      {
        code: 'usize / isize',
        label: 'Pointer-Sized Integers (CPU Address Width)',
        meaning:
          'Matches your CPU memory-address width (64 bits on modern 64-bit computers). Rust specifically requires usize when picking an item index in an array.',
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
      'rustc never guesses or silently converts between number sizes. When a number spills past its type\'s min/max range (called **integer overflow**), or if you mix mismatched types like `u8 + u16`, `rustc` flags it immediately so hidden math bugs cannot slip through.',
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
          'Whole numbers that can be negative, zero, or positive—stored using two\'s complement (the standard binary odometer trick where -1 is all 1 bits, like 1111_1111 for i8).',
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
      '§10.1.2: Floating-point types f32 (single) and f64 (double) follow IEEE Std 754-2019 binary32 and binary64.',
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
        slug: 'num-literals-f64',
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
        slug: 'num-wider-u16',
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
        slug: 'num-align-types',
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
    slug: 'rust-char',
    contentRevision: 1,
    track: 'rust-core',
    shortLabel: 'char',
    title: 'Character Type & Literals',
    primarySkill: 'unicode-scalars',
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
          'Lets you write any valid Unicode character by its hex ID number—each valid single-symbol ID that fits in a `char` is called a **Unicode scalar value** (`\\u{1F980}` is the Rust crab emoji 🦀).',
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
        slug: 'char-unicode-heart',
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
        slug: 'char-single-quotes',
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
        slug: 'char-no-surrogate',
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
];
