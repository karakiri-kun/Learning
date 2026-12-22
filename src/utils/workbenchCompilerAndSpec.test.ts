import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LESSONS } from '../data/curriculum';
import { compactRustcStderr, isValidBugDrillStderr, parseRustcStderr } from './rustcParser';
import { tokenizeRust } from './rustLexer';
import { formatRustCode } from './rustFormatter';
import { runRustPreFlightLint } from './rustPreFlight';
import { getQuickErrorCard } from '../data/rustcQuickCards';
import {
  buildDeterministicExplainFallback,
  buildDeterministicQuirkFallback,
} from '../../shared/offlineFallbacks';

test('parseRustcStderr parses compiler error codes, messages, and line numbers', () => {
  const stderr = `   Compiling playground v0.0.1 (/playground)
error[E0308]: mismatched types
 --> src/main.rs:3:27
  |
3 |     let is_active: bool = 1;
  |                    ----   ^ expected \`bool\`, found integer
  |
error: aborting due to 1 previous error
`;
  const diagnostics = parseRustcStderr(stderr);
  assert.equal(diagnostics.length, 1);
  assert.equal(diagnostics[0].severity, 'error');
  assert.equal(diagnostics[0].code, 'E0308');
  assert.equal(diagnostics[0].line, 3);
  assert.equal(diagnostics[0].message, 'mismatched types');
});

test('parseRustcStderr captures runtime panics', () => {
  const panicStderr = `thread 'main' panicked at src/main.rs:5:19:
index out of bounds: the len is 3 but the index is 5`;
  const diagnostics = parseRustcStderr(panicStderr);
  assert.equal(diagnostics.length, 1);
  assert.equal(diagnostics[0].code, 'PANIC');
  assert.equal(diagnostics[0].line, 5);
});

test('tokenizeRust preserves exact source text when reassembled', () => {
  const sample = `fn main() {\n    let x: u8 = 0xff_u8;\n    let c: char = '\\u{1F980}';\n    println!("{:?}", x);\n}`;
  const tokens = tokenizeRust(sample);
  assert.equal(tokens.map((t) => t.value).join(''), sample);
  assert.ok(tokens.some((t) => t.type === 'keyword' && t.value === 'let'));
  assert.ok(tokens.some((t) => t.type === 'type' && t.value === 'u8'));
  assert.ok(tokens.some((t) => t.type === 'number' && t.value === '0xff_u8'));
  assert.ok(tokens.some((t) => t.type === 'char' && t.value === "'\\u{1F980}'"));
  assert.ok(tokens.some((t) => t.type === 'macro' && t.value === 'println!'));
});

test('formatRustCode expands single-line minified AI drill code into 4-space indented multi-line Rust', () => {
  const minified =
    'fn main() { let is_ready: bool = 1; let has_ticket = false; has_ticket = true; let can_enter = is_ready && has_ticket; println!("{:?}", can_enter); }';
  const expected = [
    'fn main() {',
    '    let is_ready: bool = 1;',
    '    let has_ticket = false;',
    '    has_ticket = true;',
    '    let can_enter = is_ready && has_ticket;',
    '    println!("{:?}", can_enter);',
    '}',
  ].join('\n');
  assert.equal(formatRustCode(minified), expected);
});

test('formatRustCode preserves array repeat syntax, char literals, strings, and inline comments', () => {
  const tricky =
    'fn main() { let grid: [u8; 4] = [0; 4]; let semi: char = \';\'; let crab: char = \'\\u{1F980}\'; println!("grid: {:?} {} {}", grid, semi, crab); }';
  const expected = [
    'fn main() {',
    '    let grid: [u8; 4] = [0; 4];',
    "    let semi: char = ';';",
    "    let crab: char = '\\u{1F980}';",
    '    println!("grid: {:?} {} {}", grid, semi, crab);',
    '}',
  ].join('\n');
  assert.equal(formatRustCode(tricky), expected);

  const alreadyFormatted = [
    'fn main() {',
    '    // Keep comments and blank lines',
    '    let ok: bool = true; // inline note',
    '',
    '    println!("{:?}", ok);',
    '}',
  ].join('\n');
  assert.equal(formatRustCode(alreadyFormatted), alreadyFormatted);
});

test('formatRustCode handles double-escaped newlines, markdown fences, and single-line TODO stubs', () => {
  const doubleEscaped =
    '```rust\nfn main() {\\n    let x: u8 = 5;\\n    println!("x = {}\\n", x);\\n}\n```';
  assert.equal(
    formatRustCode(doubleEscaped),
    'fn main() {\n    let x: u8 = 5;\n    println!("x = {}\\n", x);\n}'
  );

  const singleLineTodo = 'fn main() { // TODO: declare a bool variable here }';
  assert.equal(
    formatRustCode(singleLineTodo),
    'fn main() {\n    // TODO: declare a bool variable here\n}'
  );
});

test('parseRustcStderr extracts exact column spans and caret detail for inline squiggles', () => {
  const stderr = `error[E0308]: mismatched types
 --> src/main.rs:3:27
  |
3 |     let is_active: bool = 1;
  |                    ----   ^ expected \`bool\`, found integer
`;
  const diags = parseRustcStderr(stderr);
  assert.equal(diags.length, 1);
  assert.equal(diags[0].line, 3);
  assert.equal(diags[0].column, 27);
  assert.equal(diags[0].endColumn, 28);
  assert.equal(diags[0].detail, 'expected `bool`, found integer');
});

test('runRustPreFlightLint catches top beginner mistakes locally in 0ms and stays quiet on clean code', () => {
  const buggy = `fn main() {
    let x: bool = 1;
    let count: u8 = 300;
    let locked: bool = false;
    locked = true;
    let letter: char = "R";
}`;
  const issues = runRustPreFlightLint(buggy);
  assert.ok(issues.some((i) => i.line === 2 && i.code === 'E0308-hint'));
  assert.ok(issues.some((i) => i.line === 3 && i.code === 'overflow-hint'));
  assert.ok(issues.some((i) => i.line === 5 && i.code === 'E0384-hint'));
  assert.ok(issues.some((i) => i.line === 6 && i.code === 'E0308-hint'));

  const clean = `fn main() {
    let mut power_on: bool = false;
    power_on = !power_on;
    let count: u16 = 300;
    let letter: char = 'R';
    println!("{:?} {:?} {:?}", power_on, count, letter);
}`;
  assert.deepEqual(runRustPreFlightLint(clean), []);
});

test('getQuickErrorCard returns instant offline beginner guidance for E0308, E0384, and PANIC', () => {
  const e0308 = getQuickErrorCard(
    [{ severity: 'error', code: 'E0308', message: 'mismatched types', line: 3 }],
    ''
  );
  assert.equal(e0308?.code, 'E0308');

  const e0384 = getQuickErrorCard(
    [{ severity: 'error', code: 'E0384', message: 'cannot assign twice to immutable variable', line: 4 }],
    ''
  );
  assert.equal(e0384?.code, 'E0384');

  const panicCard = getQuickErrorCard(
    [{ severity: 'error', code: 'PANIC', message: 'index out of bounds', line: 5 }],
    ''
  );
  assert.equal(panicCard?.code, 'PANIC');
});

test('runRustPreFlightLint catches tuple destructuring immutability, 1-tuple comma, and array length mismatches', () => {
  const buggy = `fn main() {
    let (mut a, b) = (1, 2);
    a = 10;
    b = 20;
    let single: (i32,) = (99);
    let rep: [i32; 3] = [7; 4];
    let elems: [u8; 2] = [1, 2, 3];
}`;
  const issues = runRustPreFlightLint(buggy);
  assert.ok(!issues.some((i) => i.line === 3), 'mutable destructured binding `a` should not be flagged');
  assert.ok(issues.some((i) => i.line === 4 && i.code === 'E0384-hint'));
  assert.ok(issues.some((i) => i.line === 5 && i.code === 'E0308-hint' && i.message.includes('trailing comma')));
  assert.ok(issues.some((i) => i.line === 6 && i.code === 'E0308-hint' && i.message.includes('Array length mismatch')));
  assert.ok(issues.some((i) => i.line === 7 && i.code === 'E0308-hint' && i.message.includes('Array length mismatch')));

  const clean = `fn main() {
    let single: (i32,) = (99,);
    let rep: [i32; 3] = [7; 3];
    let elems: [u8; 2] = [1, 2];
    println!("{:?} {:?} {:?}", single, rep, elems);
}`;
  assert.deepEqual(runRustPreFlightLint(clean), []);
});

test('isValidBugDrillStderr accepts real semantic rustc errors and rejects accidental syntax typos', () => {
  const validSemantic = `error[E0308]: mismatched types
 --> src/main.rs:2:22
  |
2 |     let ready: bool = 1;
  |                ----   ^ expected \`bool\`, found integer
`;
  assert.equal(isValidBugDrillStderr(validSemantic), true);

  const syntaxTypo1 = `error: this file contains an unclosed delimiter
 --> src/main.rs:5:1
  |
1 | fn main() {
  |           - unclosed delimiter
`;
  assert.equal(isValidBugDrillStderr(syntaxTypo1), false);

  const syntaxTypo2 = `error: expected \`;\`, found \`let\`
 --> src/main.rs:3:5
`;
  assert.equal(isValidBugDrillStderr(syntaxTypo2), false);

  const warningsOnly = `warning: unused variable: \`x\`
 --> src/main.rs:2:9
`;
  assert.equal(isValidBugDrillStderr(warningsOnly), false);
});

test('runRustPreFlightLint handles block comments, compound assignments, integer bounds, multi-char, string-safe semicolons, and quick fixes', () => {
  const commentedOut = `fn main() {
    /*
    let x: bool = 1;
    let bad: char = "R";
    */
    let ok: bool = true;
    println!("hi :) {:?}", ok);
}`;
  assert.deepEqual(runRustPreFlightLint(commentedOut), []);

  const edgeCases = `fn main() {
    let score: u16 = 10;
    score += 5;
    let big: u16 = 70000;
    let suf = 300u8;
    let two: char = 'AB';
    println!("hi :)")
}`;
  const issues = runRustPreFlightLint(edgeCases);
  const compAssign = issues.find((i) => i.line === 3 && i.code === 'E0384-hint');
  assert.ok(compAssign, 'should catch compound assignment on immutable variable');
  assert.equal(compAssign?.quickFix?.line, 2);
  assert.equal(compAssign?.quickFix?.insert, 'mut ');

  assert.ok(issues.some((i) => i.line === 4 && i.code === 'overflow-hint'));
  assert.ok(issues.some((i) => i.line === 5 && i.code === 'overflow-hint'));
  assert.ok(issues.some((i) => i.line === 6 && i.code === 'char-len-hint'));

  const semi = issues.find((i) => i.line === 7 && i.code === 'semicolon-hint');
  assert.ok(semi, 'should catch missing semicolon even with smiley paren inside string');
  assert.equal(semi?.quickFix?.insert, ';');
});

test('compactRustcStderr strips build boilerplate and parseRustcStderr extracts rustc help hints', () => {
  const raw = `   Compiling playground v0.0.1 (/playground)
error[E0384]: cannot assign twice to immutable variable \`power_on\`
 --> src/main.rs:4:5
  |
2 |     let power_on: bool = false;
  |         -------- first assignment to \`power_on\`
4 |     power_on = true;
  |     ^^^^^^^^^^^^^^^ cannot assign twice to immutable variable
  |
help: consider making this binding mutable
  |
2 |     let mut power_on: bool = false;
  |         +++

For more information about this error, try \`rustc --explain E0384\`.
error: could not compile \`playground\` (bin "playground") due to 1 previous error`;

  const diags = parseRustcStderr(raw);
  assert.equal(diags[0].code, 'E0384');
  assert.equal(diags[0].help, 'consider making this binding mutable');

  const compact = compactRustcStderr(raw);
  assert.ok(compact.includes('error[E0384]'));
  assert.ok(!compact.includes('Compiling playground'));
  assert.ok(!compact.includes('rustc --explain'));
  assert.ok(!compact.includes('could not compile'));
  assert.ok(compact.length < raw.length);
});

test('buildDeterministicExplainFallback synthesizes a 0-token beginner explanation when AI is busy', () => {
  const stderr = `error[E0308]: mismatched types
 --> src/main.rs:3:27
  |
3 |     let is_active: bool = 1;
  |                    ----   ^ expected \`bool\`, found integer`;
  const fb = buildDeterministicExplainFallback(DEFAULT_LESSONS[0], stderr);
  assert.ok(fb);
  assert.equal(fb?.fallback, true);
  assert.ok(fb?.title.includes('E0308'));
  assert.ok(fb?.explanation.includes('On line 3'));
  assert.ok((fb?.hints.length ?? 0) >= 1);
});

test('ask-quirk mode synthesizes deterministic offline fallback', () => {
  const offline = buildDeterministicQuirkFallback(
    DEFAULT_LESSONS[3],
    'Why does a 1-tuple need a trailing comma (99,)?'
  );
  assert.equal(offline.mode, 'ask-quirk');
  assert.equal(offline.fallback, true);
  assert.ok(offline.explanation.toLowerCase().includes('comma'));
});

test('runRustPreFlightLint handles raw strings and multi-line statements cleanly without false positives', () => {
  const multiLineAndRaw = `fn main() {
    let coords = (
        10,
        20
    );
    let label = r#"// not a comment (unclosed paren"#;
    println!(
        "coords = {:?}, label = {:?}",
        coords,
        label
    );
}`;
  assert.deepEqual(runRustPreFlightLint(multiLineAndRaw), []);
});
