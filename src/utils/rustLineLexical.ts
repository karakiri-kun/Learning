export interface RustLineLexerState {
  blockCommentDepth: number;
  inRawStringHashes: number | null;
}

/**
 * Checks whether `text` starts a Rust raw string literal at `idx`.
 * Returns the number of hash delimiters and opening quote position.
 */
export function matchRawStringStart(
  text: string,
  idx: number
): { hashes: number; quoteIdx: number; prefixLen: number } | null {
  const previous = idx > 0 ? text[idx - 1] : '';
  if (/[a-zA-Z0-9_]/.test(previous)) return null;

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
