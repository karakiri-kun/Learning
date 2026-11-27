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

function fmix32(h: number): number {
  let x = h | 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return x >>> 0;
}

/**
 * Synchronous, isomorphic length-tagged 128-bit 4-lane avalanche digest for compact
 * client/server cache and single-flight keys (eliminates 32-bit birthday collisions).
 */
export function simpleHash(input: string): string {
  let h1 = 0x811c9dc5 | 0;
  let h2 = 0x9e3779b1 | 0;
  let h3 = 0x85ebca77 | 0;
  let h4 = 0xc2b2ae3d | 0;

  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ ((c + i) | 0), 0x85ebca6b);
    h3 = Math.imul(((h3 << 5) | (h3 >>> 27)) ^ c, 0xc2b2ae35);
    h4 = Math.imul(((h4 << 7) | (h4 >>> 25)) ^ (c ^ (i * 31)), 0x27d4eb2d);
  }

  // Cross-lane avalanche mixing so every bit of input influences all 128 output bits
  const m1 = fmix32(h1 ^ h2 ^ input.length);
  const m2 = fmix32(h2 ^ h3 ^ (m1 >>> 1));
  const m3 = fmix32(h3 ^ h4 ^ (m2 >>> 1));
  const m4 = fmix32(h4 ^ h1 ^ (m3 >>> 1));

  return (
    `${input.length.toString(36)}-` +
    m1.toString(16).padStart(8, '0') +
    m2.toString(16).padStart(8, '0') +
    m3.toString(16).padStart(8, '0') +
    m4.toString(16).padStart(8, '0')
  );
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

export const MAX_PASSING_SNIPPET_KEY_LENGTH = 144;
export const MAX_STORED_PASSING_SNIPPETS = 60;

/**
 * Canonical storage & backup key for a passed AI drill snippet.
 * Shared across WorkbenchContext, useWorkbenchProgress, and progressBackup so
 * save, lookup, and export/import round-trips never drift or truncate asymmetrically.
 */
export function buildDrillPassingKey(drill: { mode: string; title: string }): string {
  const cleanMode = drill.mode.trim();
  const cleanTitle = drill.title.trim().replace(/\s+/g, ' ');
  return `drill:${cleanMode}:${cleanTitle}`.slice(0, MAX_PASSING_SNIPPET_KEY_LENGTH);
}

/**
 * Normalizes a task or `drill:` passing-snippet key to the shared length cap.
 */
export function normalizePassingSnippetKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (trimmed.startsWith('drill:')) {
    return trimmed.replace(/\s+/g, ' ').slice(0, MAX_PASSING_SNIPPET_KEY_LENGTH);
  }
  return trimmed.slice(0, MAX_PASSING_SNIPPET_KEY_LENGTH);
}

/**
 * Bounds `lastPassingCodeByTaskId` so long drill sessions never bloat localStorage.
 * Built-in curriculum task keys are always retained; oldest `drill:` entries are evicted first.
 */
export function prunePassingSnippetMap(
  map: Record<string, string>,
  validTaskIds: ReadonlySet<string>,
  maxEntries = MAX_STORED_PASSING_SNIPPETS
): Record<string, string> {
  const entries = Object.entries(map);
  if (entries.length <= maxEntries) return map;

  const taskEntries: Array<[string, string]> = [];
  const drillEntries: Array<[string, string]> = [];

  for (const entry of entries) {
    if (validTaskIds.has(entry[0])) {
      taskEntries.push(entry);
    } else {
      drillEntries.push(entry);
    }
  }

  const drillBudget = Math.max(0, maxEntries - taskEntries.length);
  const keptDrills = drillBudget > 0 ? drillEntries.slice(-drillBudget) : [];

  const pruned: Record<string, string> = {};
  for (const [k, v] of taskEntries) pruned[k] = v;
  for (const [k, v] of keptDrills) pruned[k] = v;
  return pruned;
}

