import type { LessonSpec } from '../../types/workbench.ts';

export const OPERATOR_LESSONS: LessonSpec[] = [
  {
    id: 6,
    slug: 'rust-casts',
    contentRevision: 1,
    track: 'expressions-bits',
    shortLabel: 'Type Casts',
    title: 'Type Casting & Type Alignment (as)',
    primarySkill: 'numeric-overflow-casts',
    secondarySkills: ['unicode-scalars', 'ieee754-formats-bits'],
    sections: ['§8.2.15'],
    summary:
      'Convert values explicitly between primitive types using the as keyword—aligning mismatched integer widths, truncating floats to integers, and converting between u8, char, u32, and bool.',
    everydayAnalogy:
      'Converting a value manually with `as` (instead of silent auto-conversion) is called **explicit type casting**. Think of it like an official currency exchange booth: Rust refuses to mix coin denominations automatically, so you step up to the `as` booth to convert a `u8` into a `u16` (or pour an `f64` into an `i32`).',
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
        slug: 'cast-widen-truncate',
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
        slug: 'cast-u8-char-u32',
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
        slug: 'cast-fix-u16-char',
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
    slug: 'rust-comparisons',
    contentRevision: 1,
    track: 'expressions-bits',
    shortLabel: 'Comparisons',
    title: 'Comparison Operators',
    primarySkill: 'operators-precedence-logic',
    secondarySkills: ['tuple-shape-unit', 'ieee754-formats-bits'],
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
        slug: 'cmp-altitude-target',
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
        slug: 'cmp-tuple-version',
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
        slug: 'cmp-align-widths',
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
    slug: 'rust-logical-ops',
    contentRevision: 1,
    track: 'expressions-bits',
    shortLabel: 'Logical Ops',
    title: 'Logical & Boolean Operators',
    primarySkill: 'operators-precedence-logic',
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
          'Evaluates to `true` only when BOTH `lhs` and `rhs` are `true`. Skipping `rhs` completely as soon as `lhs` is `false` is called **short-circuit evaluation**.',
      },
      {
        code: 'lhs || rhs',
        label: 'Short-Circuit Logical OR (§8.2.9)',
        meaning:
          'Evaluates to `true` when AT LEAST ONE of `lhs` or `rhs` is `true`. Uses **short-circuit evaluation**: if `lhs` is `true`, Rust skips evaluating `rhs` completely.',
      },
      {
        code: 'a || b && !c',
        label: 'Logical Operator Precedence (§8.2.9)',
        meaning:
          'The priority order deciding which operator groups first (`!` → comparisons → `&&` → `||`) is called **operator precedence**. So `a || b && !c` groups as `a || (b && (!c))`—use parentheses `(...)` for clarity!',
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
        slug: 'logic-launch-and',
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
        slug: 'logic-gate-precedence',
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
        slug: 'logic-no-chaining',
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
