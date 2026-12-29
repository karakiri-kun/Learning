/**
 * Streaming & Reasoning-Channel Integrity Audit (`scripts/doctor/aiStreamAudit.ts`).
 *
 * Enforces `docs/PLATFORM_RUNTIME_STANDARD.md` §9 under Doctor Check [19]:
 *  1. `worker/aiHandler.ts` declares thinking-safe ceilings (`GUEST_MAX_TOKENS >= 1536`, `AUTH_MAX_TOKENS >= 2048`).
 *  2. `shared/openAiStream.ts` exports `readOpenAiSseStream`, calls `releaseLock()`, and inspects `finish_reason`.
 *  3. No non-test file under `src/` implements an ad-hoc `data:` SSE frame parser.
 */
import type { RepoSnapshot } from './repoSnapshot.ts';

const WORKER_AI_HANDLER_PATH = 'worker/aiHandler.ts';
const SHARED_SSE_PARSER_PATH = 'shared/openAiStream.ts';

const MIN_GUEST_MAX_TOKENS = 1536;
const MIN_AUTH_MAX_TOKENS = 2048;

const GUEST_TOKENS_RE = /\bGUEST_MAX_TOKENS\s*=\s*([0-9_]+)\b/;
const AUTH_TOKENS_RE = /\bAUTH_MAX_TOKENS\s*=\s*([0-9_]+)\b/;
const ADHOC_SSE_PARSER_RE = /\.startsWith\(\s*['"]data:['"]\s*\)|===\s*['"]\[DONE\]['"]/;

function parseNumericLiteral(raw: string): number {
  return Number(raw.replace(/_/g, ''));
}

export function auditAiStreamLaw(snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];

  const handlerFile = snapshot.getFile(WORKER_AI_HANDLER_PATH);
  if (!handlerFile) {
    issues.push(`Missing required Edge AI handler "${WORKER_AI_HANDLER_PATH}".`);
  } else {
    const guestMatch = handlerFile.content.match(GUEST_TOKENS_RE);
    const guestTokens = guestMatch ? parseNumericLiteral(guestMatch[1]) : NaN;
    if (!Number.isFinite(guestTokens) || guestTokens < MIN_GUEST_MAX_TOKENS) {
      issues.push(
        `AI stream token budget violation in ${WORKER_AI_HANDLER_PATH}: GUEST_MAX_TOKENS must be >= ${MIN_GUEST_MAX_TOKENS} for thinking-enabled models (found ${guestMatch ? guestMatch[1] : 'missing'}).`
      );
    }

    const authMatch = handlerFile.content.match(AUTH_TOKENS_RE);
    const authTokens = authMatch ? parseNumericLiteral(authMatch[1]) : NaN;
    if (!Number.isFinite(authTokens) || authTokens < MIN_AUTH_MAX_TOKENS) {
      issues.push(
        `AI stream token budget violation in ${WORKER_AI_HANDLER_PATH}: AUTH_MAX_TOKENS must be >= ${MIN_AUTH_MAX_TOKENS} for thinking-enabled models (found ${authMatch ? authMatch[1] : 'missing'}).`
      );
    }
  }

  const sseFile = snapshot.getFile(SHARED_SSE_PARSER_PATH);
  if (!sseFile) {
    issues.push(`Missing required canonical SSE parser "${SHARED_SSE_PARSER_PATH}".`);
  } else {
    const content = sseFile.content;
    if (!/export\s+(?:async\s+)?function\s+readOpenAiSseStream\b/.test(content)) {
      issues.push(`${SHARED_SSE_PARSER_PATH} must export readOpenAiSseStream().`);
    }
    if (!/\breleaseLock\s*\(\s*\)/.test(content)) {
      issues.push(`${SHARED_SSE_PARSER_PATH} must call reader.releaseLock() in a finally block.`);
    }
    if (!content.includes('finish_reason')) {
      issues.push(`${SHARED_SSE_PARSER_PATH} must inspect choice.finish_reason to detect reasoning truncation.`);
    }
  }

  const srcFiles = snapshot.getFiles({ dir: 'src', exts: ['.ts', '.tsx'], includeTests: false });
  for (const file of srcFiles) {
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    if (ADHOC_SSE_PARSER_RE.test(stripped)) {
      issues.push(
        `Ad-hoc SSE parser violation in ${file.relPath}: parse OpenAI/Workers-AI SSE streams via readOpenAiSseStream() in ${SHARED_SSE_PARSER_PATH}.`
      );
    }
  }

  return issues;
}
