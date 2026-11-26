/**
 * Normalizes Rust source code for deterministic execution cache keys while
 * strictly preserving line numbers (so rustc line diagnostics remain identical).
 */
export function normalizeRustCacheKey(code: string): string {
  return code
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/\n+$/, '');
}

/**
 * Lightweight, synchronous FNV-1a 32-bit hex hash for compact client/server cache keys.
 */
export function simpleHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Shared explain-error cache key builder (used identically on client & server to prevent drift).
 */
export function buildExplainCacheKey(params: {
  lessonId: number;
  code: string;
  compilerStderr: string;
  rulesHash: string;
}): string {
  const { lessonId, code, compilerStderr, rulesHash } = params;
  return simpleHash(
    `explain|${lessonId}|${normalizeRustCacheKey(code)}|${compilerStderr.trim()}|${rulesHash}`
  );
}

/**
 * Shared ask-quirk cache key builder.
 * Always returns null when prior conversation history exists (follow-up turns must never hit single-shot cache)
 * or when a context-dependent question has active compiler stderr.
 */
export function buildQuirkCacheKey(params: {
  lessonId: number;
  question: string;
  code: string;
  compilerStderr: string;
  rulesHash: string;
  contextDependent: boolean;
  historyLength: number;
}): string | null {
  const {
    lessonId,
    question,
    code,
    compilerStderr,
    rulesHash,
    contextDependent,
    historyLength,
  } = params;

  if (historyLength > 0) return null;
  if (contextDependent && compilerStderr.trim().length > 0) return null;

  const normalizedQ = question.trim().toLowerCase().replace(/\s+/g, ' ');
  return simpleHash(
    `quirk|${lessonId}|${normalizedQ}|${rulesHash}|${
      contextDependent ? normalizeRustCacheKey(code) : 'concept'
    }`
  );
}

/**
 * Shared check-code cache key builder so re-running identical code against the same
 * active drill/task spec + compiler outcome hits in 0 ms / 0 tokens.
 */
export function buildCheckCodeCacheKey(params: {
  lessonId: number;
  code: string;
  compilerStdout: string;
  compilerStderr: string;
  rulesHash: string;
  targetSpecId: string;
}): string {
  const { lessonId, code, compilerStdout, compilerStderr, rulesHash, targetSpecId } = params;
  return simpleHash(
    `check|${lessonId}|${targetSpecId}|${normalizeRustCacheKey(code)}|${compilerStdout.trim()}|${compilerStderr.trim()}|${rulesHash}`
  );
}
