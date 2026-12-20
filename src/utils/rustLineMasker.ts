import { matchRawStringStart, type RustLineLexerState } from './rustLineLexical.ts';

/**
 * Strips line comments and stateful nested block comments on a single line while
 * preserving 1-indexed column offsets and respecting raw strings (`r"..."`, `r#"..."#`).
 */
export function stripCommentsPreservingColumns(
  line: string,
  state: RustLineLexerState
): { cleaned: string; state: RustLineLexerState } {
  let depth = state.blockCommentDepth;
  let rawHashes = state.inRawStringHashes;
  let inString = false;
  let inChar = false;
  let out = '';

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const next = line[i + 1];

    if (rawHashes !== null) {
      out += ch;
      if (ch === '"') {
        let matched = 0;
        while (matched < rawHashes && line[i + 1 + matched] === '#') {
          matched++;
        }
        if (matched === rawHashes) {
          out += '#'.repeat(matched);
          i += matched;
          rawHashes = null;
        }
      }
      continue;
    }

    if (depth > 0) {
      if (ch === '/' && next === '*') {
        depth++;
        out += '  ';
        i++;
      } else if (ch === '*' && next === '/') {
        depth--;
        out += '  ';
        i++;
      } else {
        out += ' ';
      }
      continue;
    }

    if (inString) {
      out += ch;
      if (ch === '\\' && next !== undefined) {
        out += next;
        i++;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (inChar) {
      out += ch;
      if (ch === '\\' && next !== undefined) {
        out += next;
        i++;
      } else if (ch === "'") {
        inChar = false;
      }
      continue;
    }

    if (ch === '/' && next === '/') {
      return {
        cleaned: out,
        state: { blockCommentDepth: depth, inRawStringHashes: rawHashes },
      };
    }
    if (ch === '/' && next === '*') {
      depth++;
      out += '  ';
      i++;
      continue;
    }
    const rawStart = matchRawStringStart(line, i);
    if (rawStart) {
      out += line.slice(i, rawStart.quoteIdx + 1);
      i = rawStart.quoteIdx;
      rawHashes = rawStart.hashes;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === "'") {
      const rest = line.slice(i + 1);
      if (rest.includes("'")) {
        inChar = true;
      }
      out += ch;
      continue;
    }
    out += ch;
  }

  return {
    cleaned: out,
    state: { blockCommentDepth: depth, inRawStringHashes: rawHashes },
  };
}

/**
 * Masks normal strings, raw strings (`r#"..."#`), and char literal interiors with spaces so
 * delimiter counting and regex checks never get tricked by content inside string/char literals.
 */
export function maskStringAndCharInteriors(
  codePart: string,
  initialRawHashes: number | null = null
): { masked: string; endRawHashes: number | null } {
  let out = '';
  let inString = false;
  let inChar = false;
  let rawHashes = initialRawHashes;

  for (let i = 0; i < codePart.length; i++) {
    const ch = codePart[i];
    const next = codePart[i + 1];

    if (rawHashes !== null) {
      if (ch === '"') {
        let matched = 0;
        while (matched < rawHashes && codePart[i + 1 + matched] === '#') {
          matched++;
        }
        if (matched === rawHashes) {
          out += '"' + '#'.repeat(matched);
          i += matched;
          rawHashes = null;
          continue;
        }
      }
      out += ' ';
      continue;
    }

    if (inString) {
      if (ch === '\\' && next !== undefined) {
        out += '  ';
        i++;
      } else if (ch === '"') {
        inString = false;
        out += '"';
      } else {
        out += ' ';
      }
      continue;
    }
    if (inChar) {
      if (ch === '\\' && next !== undefined) {
        out += '  ';
        i++;
      } else if (ch === "'") {
        inChar = false;
        out += "'";
      } else {
        out += ' ';
      }
      continue;
    }

    const rawStart = matchRawStringStart(codePart, i);
    if (rawStart) {
      out += codePart.slice(i, rawStart.quoteIdx + 1);
      i = rawStart.quoteIdx;
      rawHashes = rawStart.hashes;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += '"';
    } else if (ch === "'" && codePart.slice(i + 1).includes("'")) {
      inChar = true;
      out += "'";
    } else {
      out += ch;
    }
  }

  return { masked: out, endRawHashes: rawHashes };
}
