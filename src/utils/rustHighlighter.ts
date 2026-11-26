export type RustTokenType =
  | 'comment'
  | 'string'
  | 'char'
  | 'keyword'
  | 'type'
  | 'boolean'
  | 'number'
  | 'macro'
  | 'punctuation'
  | 'plain';

export interface RustToken {
  type: RustTokenType;
  value: string;
}

const KEYWORDS = new Set([
  'fn',
  'let',
  'mut',
  'const',
  'as',
  'if',
  'else',
  'return',
  'true',
  'false',
]);

const PRIMITIVE_TYPES = new Set([
  'bool',
  'char',
  'i8',
  'i16',
  'i32',
  'i64',
  'i128',
  'isize',
  'u8',
  'u16',
  'u32',
  'u64',
  'u128',
  'usize',
  'f32',
  'f64',
]);

const TOKEN_PATTERN =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\u\{[0-9a-fA-F_]+\}|\\x[0-9a-fA-F]{2}|\\.|[^'\\])'|\b(?:0x[0-9a-fA-F_]+|0b[01_]+|0o[0-7_]+|\d[\d_]*(?:\.[\d_]+)?)(?:[iu](?:8|16|32|64|128|size)|f(?:32|64))?\b|\b[a-zA-Z_][a-zA-Z0-9_]*!|\b[a-zA-Z_][a-zA-Z0-9_]*\b|[(){}\[\];:,=+\-*/!&|<>]+)/g;

/**
 * Tokenizes Rust source code into safe typed tokens for React rendering.
 */
export function tokenizeRust(code: string): RustToken[] {
  const tokens: RustToken[] = [];
  let lastIndex = 0;

  for (const match of code.matchAll(TOKEN_PATTERN)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      tokens.push({ type: 'plain', value: code.slice(lastIndex, idx) });
    }

    const value = match[0];
    let type: RustTokenType = 'plain';

    if (value.startsWith('//') || value.startsWith('/*')) {
      type = 'comment';
    } else if (value.startsWith('"')) {
      type = 'string';
    } else if (value.startsWith("'")) {
      type = 'char';
    } else if (value.endsWith('!')) {
      type = 'macro';
    } else if (/^\d/.test(value)) {
      type = 'number';
    } else if (value === 'true' || value === 'false') {
      type = 'boolean';
    } else if (KEYWORDS.has(value)) {
      type = 'keyword';
    } else if (PRIMITIVE_TYPES.has(value)) {
      type = 'type';
    } else if (/^[(){}\[\];:,=+\-*/!&|<>]+$/.test(value)) {
      type = 'punctuation';
    }

    tokens.push({ type, value });
    lastIndex = idx + value.length;
  }

  if (lastIndex < code.length) {
    tokens.push({ type: 'plain', value: code.slice(lastIndex) });
  }

  return tokens;
}
