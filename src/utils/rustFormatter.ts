/**
 * Deterministic Rust code formatter for beginner workbench starter code and editor formatting.
 * Safely formats minified/single-line AI drill snippets (including code with intentional
 * compile-time type/mutability errors) into clean, 4-space indented multi-line Rust.
 */

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:rust|rs)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i);
  return fenceMatch ? fenceMatch[1] : trimmed;
}

/**
 * Checks whether a single quote at `idx` starts a Rust char literal (e.g. 'a', '\'', '\u{1F980}', '🦀').
 * Returns the index of the closing single quote, or -1 if it does not look like a char literal.
 */
function findCharLiteralEnd(src: string, idx: number): number {
  const maxLookahead = Math.min(src.length - 1, idx + 16);
  if (idx + 1 > maxLookahead) return -1;

  if (src[idx + 1] === '\\') {
    // Escaped char literal: '\n', '\'', '\\', '\x7f', '\u{1F980}'
    let j = idx + 2;
    while (j <= maxLookahead) {
      const ch = src[j];
      if (ch === '\n' || ch === '\r') return -1;
      if (ch === "'") return j;
      j++;
    }
    return -1;
  }

  // Regular char literal (1 Unicode code point, which may be 1 or 2 UTF-16 code units)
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
 * If an LLM double-escaped newlines in JSON (e.g. "fn main() {\\n    let x = true;\\n}"),
 * unescape literal \n and \t sequences that occur OUTSIDE string and char literals.
 */
function unescapeOuterNewlines(src: string): string {
  if (src.includes('\n') || !src.includes('\\n')) {
    return src;
  }

  let out = '';
  let inString = false;
  let i = 0;

  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];

    if (inString) {
      out += ch;
      if (ch === '\\' && next !== undefined) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '"') {
        inString = false;
      }
      i++;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }

    if (ch === "'") {
      const end = findCharLiteralEnd(src, i);
      if (end !== -1) {
        out += src.slice(i, end + 1);
        i = end + 1;
        continue;
      }
    }

    if (ch === '\\' && next === 'n') {
      out += '\n';
      i += 2;
      continue;
    }
    if (ch === '\\' && next === 't') {
      out += '    ';
      i += 2;
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

/**
 * Handles the edge case where an LLM collapses a TODO stub onto a single line like:
 * `fn main() { // TODO: write your code here }`
 * where the closing `}` accidentally fell inside the `//` line comment.
 */
function rescueTrailingBraceInSingleLineComment(src: string): string {
  if (src.includes('\n') || !src.includes('//')) return src;
  const trimmed = src.trimEnd();
  if (!trimmed.endsWith('}')) return src;

  let openBraces = 0;
  let closeBraces = 0;
  let inString = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    const next = trimmed[i + 1];

    if (inString) {
      if (ch === '\\' && next !== undefined) {
        i++;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === "'") {
      const end = findCharLiteralEnd(trimmed, i);
      if (end !== -1) {
        i = end;
        continue;
      }
    }

    if (ch === '/' && next === '/') {
      // Rest of line is comment
      if (openBraces === closeBraces + 1) {
        return `${trimmed.slice(0, -1).trimEnd()}\n}`;
      }
      break;
    }

    if (ch === '{') openBraces++;
    else if (ch === '}') closeBraces++;
  }

  return src;
}

function skipHorizontalSpaces(src: string, start: number): number {
  let i = start;
  while (i < src.length && (src[i] === ' ' || src[i] === '\t')) {
    i++;
  }
  return i;
}

function hasNonWhitespaceOnCurrentLine(out: string): boolean {
  const lastNewline = out.lastIndexOf('\n');
  const currentLine = lastNewline === -1 ? out : out.slice(lastNewline + 1);
  return currentLine.trim().length > 0;
}

function trimTrailingSpacesOnCurrentLine(out: string): string {
  let end = out.length;
  while (end > 0 && (out[end - 1] === ' ' || out[end - 1] === '\t')) {
    end--;
  }
  return out.slice(0, end);
}

/**
 * Splits collapsed/single-line Rust statements around `{`, `}`, `;`, and standalone `/* ... *\/`
 * comments while preserving strings, char literals, array repeat expressions `[val; N]`,
 * and inline `//` comments.
 */
function splitStatementsToLines(src: string): string {
  let out = '';
  let inString = false;
  let inLineComment = false;
  let bracketDepth = 0;
  let parenDepth = 0;
  let i = 0;

  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];

    if (inLineComment) {
      out += ch;
      if (ch === '\n') {
        inLineComment = false;
      }
      i++;
      continue;
    }

    if (inString) {
      out += ch;
      if (ch === '\\' && next !== undefined) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '"') {
        inString = false;
      }
      i++;
      continue;
    }

    // Line comment
    if (ch === '/' && next === '/') {
      inLineComment = true;
      out += '//';
      i += 2;
      continue;
    }

    // Block comment
    if (ch === '/' && next === '*') {
      const commentAtLineStart = !hasNonWhitespaceOnCurrentLine(out);
      const closeIdx = src.indexOf('*/', i + 2);
      const end = closeIdx === -1 ? src.length : closeIdx + 2;
      out += src.slice(i, end);
      i = end;

      if (commentAtLineStart) {
        const afterSpaces = skipHorizontalSpaces(src, i);
        const upcoming = src[afterSpaces];
        if (
          upcoming !== undefined &&
          upcoming !== '\n' &&
          upcoming !== ';' &&
          upcoming !== ',' &&
          upcoming !== ')' &&
          upcoming !== ']' &&
          upcoming !== '}'
        ) {
          out += '\n';
          i = afterSpaces;
        }
      }
      continue;
    }

    // String literal
    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }

    // Char literal
    if (ch === "'") {
      const end = findCharLiteralEnd(src, i);
      if (end !== -1) {
        out += src.slice(i, end + 1);
        i = end + 1;
        continue;
      }
    }

    if (ch === '[') {
      bracketDepth++;
      out += ch;
      i++;
      continue;
    }
    if (ch === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1);
      out += ch;
      i++;
      continue;
    }
    if (ch === '(') {
      parenDepth++;
      out += ch;
      i++;
      continue;
    }
    if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      out += ch;
      i++;
      continue;
    }

    if (ch === '{') {
      out += '{';
      const afterSpaces = skipHorizontalSpaces(src, i + 1);
      const upcoming = src[afterSpaces];

      if (upcoming === undefined || upcoming === '\n') {
        i++;
      } else {
        out += '\n';
        i = afterSpaces;
      }
      continue;
    }

    if (ch === '}') {
      if (hasNonWhitespaceOnCurrentLine(out)) {
        out = trimTrailingSpacesOnCurrentLine(out) + '\n';
      }
      out += '}';
      const afterSpaces = skipHorizontalSpaces(src, i + 1);
      const upcoming = src[afterSpaces];
      const upcomingTwo = src.slice(afterSpaces, afterSpaces + 2);

      if (
        upcoming === undefined ||
        upcoming === '\n' ||
        upcoming === ';' ||
        upcoming === ',' ||
        upcoming === ')' ||
        upcoming === ']' ||
        upcoming === '.'
      ) {
        i++;
      } else if (upcomingTwo === '//') {
        out += ' ';
        i = afterSpaces;
      } else {
        out += '\n';
        i = afterSpaces;
      }
      continue;
    }

    if (ch === ';' && bracketDepth === 0 && parenDepth === 0) {
      out += ';';
      const afterSpaces = skipHorizontalSpaces(src, i + 1);
      const upcoming = src[afterSpaces];
      const upcomingTwo = src.slice(afterSpaces, afterSpaces + 2);

      if (upcoming === undefined || upcoming === '\n') {
        i++;
      } else if (upcomingTwo === '//') {
        out += ' ';
        i = afterSpaces;
      } else {
        out += '\n';
        i = afterSpaces;
      }
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

/**
 * Counts delimiter changes on a single trimmed Rust line outside comments, strings, and char literals.
 */
function analyzeLineDelimiters(trimmed: string): {
  leadingCloses: number;
  netAfterLeading: number;
} {
  let leadingCloses = 0;
  let idx = 0;
  while (idx < trimmed.length && (trimmed[idx] === '}' || trimmed[idx] === ']' || trimmed[idx] === ')')) {
    leadingCloses++;
    idx++;
  }

  let opens = 0;
  let closes = 0;
  let inString = false;
  let inBlockComment = false;

  for (let i = idx; i < trimmed.length; i++) {
    const ch = trimmed[i];
    const next = trimmed[i + 1];

    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }

    if (inString) {
      if (ch === '\\' && next !== undefined) {
        i++;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '/' && next === '/') {
      break;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "'") {
      const end = findCharLiteralEnd(trimmed, i);
      if (end !== -1) {
        i = end;
        continue;
      }
    }

    if (ch === '{' || ch === '[' || ch === '(') {
      opens++;
    } else if (ch === '}' || ch === ']' || ch === ')') {
      closes++;
    }
  }

  return {
    leadingCloses,
    netAfterLeading: opens - closes,
  };
}

/**
 * Applies clean 4-space indentation to multi-line Rust code while preserving single blank lines.
 */
function indentRustLines(src: string): string {
  const rawLines = src.split('\n');
  const formatted: string[] = [];
  let depth = 0;
  let previousWasBlank = true;
  let inContinuation = false;

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (!previousWasBlank) {
        formatted.push('');
        previousWasBlank = true;
      }
      inContinuation = false;
      continue;
    }

    previousWasBlank = false;
    const { leadingCloses, netAfterLeading } = analyzeLineDelimiters(trimmed);
    depth = Math.max(0, depth - leadingCloses);

    const isContinuationLine =
      inContinuation &&
      leadingCloses === 0 &&
      !trimmed.startsWith('//') &&
      !trimmed.startsWith('let ') &&
      !trimmed.startsWith('fn ') &&
      !trimmed.startsWith('println!');

    const effectiveDepth = isContinuationLine ? depth + 1 : depth;
    formatted.push(`${'    '.repeat(effectiveDepth)}${trimmed}`);
    depth = Math.max(0, depth + netAfterLeading);

    inContinuation =
      depth > 0 &&
      netAfterLeading === 0 &&
      !trimmed.startsWith('//') &&
      !trimmed.endsWith(';') &&
      !trimmed.endsWith('{') &&
      !trimmed.endsWith('}') &&
      !trimmed.endsWith(',') &&
      !trimmed.endsWith('*/');
  }

  while (formatted.length > 0 && formatted[formatted.length - 1] === '') {
    formatted.pop();
  }

  return formatted.join('\n');
}

/**
 * Formats Rust source code into clean, readable, 4-space indented multi-line Rust.
 */
export function formatRustCode(raw: string): string {
  if (!raw || !raw.trim()) return '';

  let code = stripMarkdownFences(raw);
  code = code.replace(/\r\n?/g, '\n');
  code = unescapeOuterNewlines(code);
  code = rescueTrailingBraceInSingleLineComment(code);
  code = splitStatementsToLines(code);
  code = indentRustLines(code);

  return code;
}
