import type { GlossaryTerm } from '../../types/workbench.ts';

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
  'Comparison operators (==, !=, <, >, <=, >=) and logical/bitwise operators (!, &&, ||, ^, &, |, <<, >>)',
  'IEEE 754 float bit inspection & constants: f32/f64::to_bits(), f32/f64::from_bits(...), INFINITY, NEG_INFINITY, NAN, MIN_POSITIVE (IEEE Std 754-2019 Clause 3)',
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
