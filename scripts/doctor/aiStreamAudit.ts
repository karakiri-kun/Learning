/**
 * Streaming, Reasoning-Channel & AI Token Efficiency Audit (`scripts/doctor/aiStreamAudit.ts`).
 *
 * Enforces `docs/PLATFORM_RUNTIME_STANDARD.md` §9 under Doctor Check [19]:
 *  1. `worker/aiHandler.ts` explicitly sets `enable_thinking: false` inside `chat_template_kwargs`.
 *  2. `worker/aiHandler.ts` enforces efficiency-calibrated dual-rail output token bands (`450 <= GUEST_MAX_TOKENS <= 800`, `600 <= AUTH_MAX_TOKENS <= 1024`).
 *  3. `worker/aiHandler.ts` declares an input prompt budget (`0 < MAX_TOTAL_CHARS <= 8000`).
 *  4. `shared/openAiStream.ts` exports `readOpenAiSseStream`, calls `releaseLock()`, and inspects `finish_reason`.
 *  5. No non-test file under `src/` implements an ad-hoc `data:` SSE frame parser.
 *  6. No non-test file under `src/` outside `src/utils/ai/` hardcodes `max_tokens`.
 */
import type { RepoSnapshot } from './repoSnapshot.ts';

const WORKER_AI_HANDLER_PATH = 'worker/aiHandler.ts';
const SHARED_SSE_PARSER_PATH = 'shared/openAiStream.ts';
const AI_CAPABILITY_METRICS_PATH = 'src/utils/ai/aiCapabilityMetrics.ts';
const STORAGE_REGISTRY_PATH = 'src/utils/storageRegistry.ts';
const AI_CAPABILITY_METRICS_KEY = 'rbw_ai_capability_metrics_v1';

const MIN_GUEST_MAX_TOKENS = 450;
const MAX_GUEST_MAX_TOKENS = 800;
const MIN_AUTH_MAX_TOKENS = 600;
const MAX_AUTH_MAX_TOKENS = 1024;
const MAX_INPUT_TOTAL_CHARS = 8000;

const GUEST_TOKENS_RE = /\bGUEST_MAX_TOKENS\s*=\s*([0-9_]+)\b/;
const AUTH_TOKENS_RE = /\bAUTH_MAX_TOKENS\s*=\s*([0-9_]+)\b/;
const MAX_TOTAL_CHARS_RE = /\bMAX_TOTAL_CHARS\s*=\s*([0-9_]+)\b/;
const ENABLE_THINKING_FALSE_RE = /chat_template_kwargs\s*:\s*\{[^}]*\benable_thinking\s*:\s*false\b/;
const MAX_TOKENS_FIELD_RE = /\bmax_tokens\b/;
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
    const strippedHandler = snapshot.getStrippedContent(WORKER_AI_HANDLER_PATH) ?? handlerFile.content;
    if (!ENABLE_THINKING_FALSE_RE.test(strippedHandler)) {
      issues.push(
        `Edge AI Token Efficiency Law violation in ${WORKER_AI_HANDLER_PATH}: must explicitly set enable_thinking: false inside chat_template_kwargs.`
      );
    }

    const guestMatch = handlerFile.content.match(GUEST_TOKENS_RE);
    const guestTokens = guestMatch ? parseNumericLiteral(guestMatch[1]) : NaN;
    if (!Number.isFinite(guestTokens) || guestTokens < MIN_GUEST_MAX_TOKENS || guestTokens > MAX_GUEST_MAX_TOKENS) {
      issues.push(
        `AI Token Budget Law violation in ${WORKER_AI_HANDLER_PATH}: GUEST_MAX_TOKENS must be between ${MIN_GUEST_MAX_TOKENS} and ${MAX_GUEST_MAX_TOKENS} (found ${guestMatch ? guestMatch[1] : 'missing'}).`
      );
    }

    const authMatch = handlerFile.content.match(AUTH_TOKENS_RE);
    const authTokens = authMatch ? parseNumericLiteral(authMatch[1]) : NaN;
    if (!Number.isFinite(authTokens) || authTokens < MIN_AUTH_MAX_TOKENS || authTokens > MAX_AUTH_MAX_TOKENS) {
      issues.push(
        `AI Token Budget Law violation in ${WORKER_AI_HANDLER_PATH}: AUTH_MAX_TOKENS must be between ${MIN_AUTH_MAX_TOKENS} and ${MAX_AUTH_MAX_TOKENS} (found ${authMatch ? authMatch[1] : 'missing'}).`
      );
    }

    const inputCharsMatch = handlerFile.content.match(MAX_TOTAL_CHARS_RE);
    const inputChars = inputCharsMatch ? parseNumericLiteral(inputCharsMatch[1]) : NaN;
    if (!Number.isFinite(inputChars) || inputChars <= 0 || inputChars > MAX_INPUT_TOTAL_CHARS) {
      issues.push(
        `AI Token Budget Law violation in ${WORKER_AI_HANDLER_PATH}: MAX_TOTAL_CHARS must be > 0 and <= ${MAX_INPUT_TOTAL_CHARS} (found ${inputCharsMatch ? inputCharsMatch[1] : 'missing'}).`
      );
    }

    if (!handlerFile.content.includes('X-Prompt-Truncated')) {
      issues.push(
        `Zero Silent Prompt Truncation Law violation (§9.9) in ${WORKER_AI_HANDLER_PATH}: must emit X-Prompt-Truncated header when incoming messages are clipped.`
      );
    }
  }

  // Enforce §9.8: Deterministic Runtime LLM Capability Measurement
  const metricsFile = snapshot.getFile(AI_CAPABILITY_METRICS_PATH);
  if (!metricsFile) {
    issues.push(
      `Runtime LLM Capability Measurement Law violation (§9.8): missing "${AI_CAPABILITY_METRICS_PATH}".`
    );
  } else {
    if (!/export\s+function\s+recordAiCapabilitySample\b/.test(metricsFile.content)) {
      issues.push(
        `Runtime LLM Capability Measurement Law violation (§9.8): ${AI_CAPABILITY_METRICS_PATH} must export recordAiCapabilitySample().`
      );
    }
    if (!/export\s+function\s+summarizeAiCapabilities\b/.test(metricsFile.content)) {
      issues.push(
        `Runtime LLM Capability Measurement Law violation (§9.8): ${AI_CAPABILITY_METRICS_PATH} must export summarizeAiCapabilities().`
      );
    }
  }

  const storageRegistryFile = snapshot.getFile(STORAGE_REGISTRY_PATH);
  if (!storageRegistryFile || !storageRegistryFile.content.includes(AI_CAPABILITY_METRICS_KEY)) {
    issues.push(
      `Runtime LLM Capability Measurement Law violation (§9.8): ${STORAGE_REGISTRY_PATH} must register "${AI_CAPABILITY_METRICS_KEY}".`
    );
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
    if (!file.relPath.startsWith('src/utils/ai/') && MAX_TOKENS_FIELD_RE.test(stripped)) {
      issues.push(
        `AI Token Budget Law violation in ${file.relPath}: feature modules outside src/utils/ai/ must not hardcode max_tokens.`
      );
    }
  }

  return issues;
}
