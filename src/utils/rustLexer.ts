import { LruCache } from './lruCache.ts';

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

export interface RustLineLexerState {
  blockCommentDepth: number;
  inRawStringHashes: number | null;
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

const PUNCTUATION_CHARS = new Set([
  '(',
  ')',
  '{',
  '}',
  '[',
  ']',
  ';',
  ':',
  ',',
  '=',
  '+',
  '-',
  '*',
  '/',
  '!',
  '&',
  '|',
  '<',
  '>',
]);

const IDENT_START_RE = /[a-zA-Z_]/;
const IDENT_CONT_RE = /[a-zA-Z0-9_]/;
const NUMBER_RE =
  /^(?:0x[0-9a-fA-F_]+|0b[01_]+|0o[0-7_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?[\d_]+)?)(?:_?(?:[iu](?:8|16|32|64|128|size)|f(?:32|64)))?/;

/**
 * Checks if `text` starts a Rust raw string literal (`r"..."`, `r#"..."#`, `br#"..."#`) at `idx`.
 * Returns the number of `#` delimiters and the index of the opening `"`, or null if not a raw string.
 */
export function matchRawStringStart(
  text: string,
  idx: number
): { hashes: number; quoteIdx: number; prefixLen: number } | null {
  const prev = idx > 0 ? text[idx - 1] : '';
  if (IDENT_CONT_RE.test(prev)) return null;

  let pos = idx;
  if (text[pos] === 'b' && text[pos + 1] === 'r') {
    pos += 2;
  } else if (text[pos] === 'r') {
    pos += 1;
  } else {
    return null;
  }

  let hashes = 0;
  while (text[pos] === '#') {
    hashes++;
    pos++;
  }
  if (text[pos] !== '"') return null;

  return { hashes, quoteIdx: pos, prefixLen: pos - idx + 1 };
}

/**
 * Checks whether a single quote at `idx` starts a Rust char literal (e.g. `'a'`, `'\''`, `'\u{1F980}'`, `'🦀'`).
 * Returns the index of the closing single quote, or -1 if it does not look like a char literal (e.g. lifetime `'a`).
 */
export function findCharLiteralEnd(src: string, idx: number): number {
  const maxLookahead = Math.min(src.length - 1, idx + 16);
  if (idx + 1 > maxLookahead) return -1;

  if (src[idx + 1] === '\\') {
    let j = idx + 2;
    while (j <= maxLookahead) {
      const ch = src[j];
      if (ch === '\n' || ch === '\r') return -1;
      if (ch === "'") return j;
      j++;
    }
    return -1;
  }

  const cp = src.codePointAt(idx + 1);
  if (cp === undefined || cp === 0x0a || cp === 0x0d) return -1;
  const step = cp > 0xffff ? 2 : 1;
  const closeIdx = idx + 1 + step;
  if (closeIdx < src.length && src[closeIdx] === "'") {
    return closeIdx;
  }
  return -1;
}

/**
 * Canonical Rust tokenizer shared across syntax highlighting, spec-guarding, delimiter checks,
 * and comment stripping. Properly handles nested block comments (nested slash-star delimiters), raw strings
 * (`r#"..."#`), byte/char/normal strings, escaped quotes, and Unicode scalar literals (`'🦀'`).
 */
export function tokenizeRust(code: string): RustToken[] {
  const tokens: RustToken[] = [];
  const len = code.length;
  let i = 0;

  const pushToken = (type: RustTokenType, value: string) => {
    if (!value) return;
    if (type === 'plain' && tokens.length > 0 && tokens[tokens.length - 1].type === 'plain') {
      tokens[tokens.length - 1].value += value;
      return;
    }
    tokens.push({ type, value });
  };

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];

    // 1. Line comment: // ...
    if (ch === '/' && next === '/') {
      const end = code.indexOf('\n', i + 2);
      const sliceEnd = end === -1 ? len : end;
      pushToken('comment', code.slice(i, sliceEnd));
      i = sliceEnd;
      continue;
    }

    // 2. Nested block comment: /* ... /* ... */ ... */
    if (ch === '/' && next === '*') {
      let depth = 1;
      let j = i + 2;
      while (j < len && depth > 0) {
        if (code[j] === '/' && code[j + 1] === '*') {
          depth++;
          j += 2;
        } else if (code[j] === '*' && code[j + 1] === '/') {
          depth--;
          j += 2;
        } else {
          j++;
        }
      }
      pushToken('comment', code.slice(i, j));
      i = j;
      continue;
    }

    // 3. Raw string literal: r"...", r#"..."#, br#"..."#
    const rawStart = matchRawStringStart(code, i);
    if (rawStart) {
      let j = rawStart.quoteIdx + 1;
      while (j < len) {
        if (code[j] === '"') {
          let matched = 0;
          while (matched < rawStart.hashes && code[j + 1 + matched] === '#') {
            matched++;
          }
          if (matched === rawStart.hashes) {
            j += 1 + matched;
            break;
          }
        }
        j++;
      }
      pushToken('string', code.slice(i, j));
      i = j;
      continue;
    }

    // 4. Byte string b"..." or standard string "..."
    if (ch === '"' || (ch === 'b' && next === '"' && (i === 0 || !IDENT_CONT_RE.test(code[i - 1])))) {
      let j = ch === 'b' ? i + 2 : i + 1;
      while (j < len) {
        if (code[j] === '\\' && j + 1 < len) {
          j += 2;
          continue;
        }
        if (code[j] === '"') {
          j++;
          break;
        }
        j++;
      }
      pushToken('string', code.slice(i, j));
      i = j;
      continue;
    }

    // 5. Byte char b'...' or standard char literal '...'
    if (ch === "'" || (ch === 'b' && next === "'" && (i === 0 || !IDENT_CONT_RE.test(code[i - 1])))) {
      const quotePos = ch === 'b' ? i + 1 : i;
      const closeIdx = findCharLiteralEnd(code, quotePos);
      if (closeIdx !== -1) {
        pushToken('char', code.slice(i, closeIdx + 1));
        i = closeIdx + 1;
        continue;
      }
    }

    // 6. Numeric literal (with optional type suffix)
    if (ch >= '0' && ch <= '9' && (i === 0 || !IDENT_CONT_RE.test(code[i - 1]))) {
      const m = NUMBER_RE.exec(code.slice(i));
      if (m) {
        pushToken('number', m[0]);
        i += m[0].length;
        continue;
      }
    }

    // 7. Raw identifier (`r#ident`) or regular identifier / keyword / type / boolean / macro!
    if (
      ch === 'r' &&
      code[i + 1] === '#' &&
      i + 2 < len &&
      IDENT_START_RE.test(code[i + 2])
    ) {
      let j = i + 3;
      while (j < len && IDENT_CONT_RE.test(code[j])) j++;
      if (code[j] === '!') {
        pushToken('macro', code.slice(i, j + 1));
        i = j + 1;
        continue;
      }
      pushToken('plain', code.slice(i, j));
      i = j;
      continue;
    }

    if (IDENT_START_RE.test(ch)) {
      let j = i + 1;
      while (j < len && IDENT_CONT_RE.test(code[j])) j++;
      if (code[j] === '!') {
        pushToken('macro', code.slice(i, j + 1));
        i = j + 1;
        continue;
      }
      const word = code.slice(i, j);
      if (word === 'true' || word === 'false') {
        pushToken('boolean', word);
      } else if (KEYWORDS.has(word)) {
        pushToken('keyword', word);
      } else if (PRIMITIVE_TYPES.has(word)) {
        pushToken('type', word);
      } else {
        pushToken('plain', word);
      }
      i = j;
      continue;
    }

    // 8. Punctuation / operators (stop before // or /* so comment tokens aren't swallowed)
    if (PUNCTUATION_CHARS.has(ch)) {
      let j = i + 1;
      while (j < len && PUNCTUATION_CHARS.has(code[j])) {
        if (code[j] === '/' && (code[j + 1] === '/' || code[j + 1] === '*')) {
          break;
        }
        j++;
      }
      pushToken('punctuation', code.slice(i, j));
      i = j;
      continue;
    }

    pushToken('plain', ch);
    i++;
  }

  return tokens;
}

const MAX_TOKEN_CACHE = 12;
let rustTokenLru: LruCache<string, RustToken[]> | null = null;

function getRustTokenLru(): LruCache<string, RustToken[]> {
  if (!rustTokenLru) {
    rustTokenLru = new LruCache<string, RustToken[]>({ maxSize: MAX_TOKEN_CACHE });
  }
  return rustTokenLru;
}

export function getCachedRustTokens(code: string): RustToken[] {
  const cache = getRustTokenLru();
  const hit = cache.get(code);
  if (hit) return hit;
  const tokens = tokenizeRust(code);
  cache.set(code, tokens);
  return tokens;
}

/**
 * Strips Rust line comments and nested block comments while keeping all real code tokens intact.
 */
export function stripRustComments(code: string): string {
  const tokens = getCachedRustTokens(code);
  return tokens.map((tok) => (tok.type === 'comment' ? ' ' : tok.value)).join('');
}

/**
 * Verifies balanced `{}` / `()` / `[]` delimiters using the shared Rust lexer
 * so braces inside comments, raw strings, string literals, or char literals never cause false positives.
 */
export function hasBalancedRustDelimiters(code: string): boolean {
  const tokens = getCachedRustTokens(code);
  const stack: string[] = [];
  for (const tok of tokens) {
    if (tok.type === 'comment' || tok.type === 'string' || tok.type === 'char') {
      continue;
    }
    for (let i = 0; i < tok.value.length; i++) {
      const ch = tok.value[i];
      if (ch === '{' || ch === '(' || ch === '[') {
        stack.push(ch);
      } else if (ch === '}' || ch === ')' || ch === ']') {
        const open = stack.pop();
        if (
          (ch === '}' && open !== '{') ||
          (ch === ')' && open !== '(') ||
          (ch === ']' && open !== '[')
        ) {
          return false;
        }
      }
    }
  }
  return stack.length === 0;
}

export {
  maskStringAndCharInteriors,
  stripCommentsPreservingColumns,
} from './rustLineMasker.ts';
