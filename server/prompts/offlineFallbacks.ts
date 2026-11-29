/**
 * Server Offline Fallbacks (`/server/prompts/offlineFallbacks.ts`).
 *
 * Re-exports the single-source-of-truth deterministic fallback engine from `/shared/offlineFallbacks.ts`
 * so server and client never drift.
 */
export {
  buildDeterministicExplainFallback,
  buildDeterministicQuirkFallback,
  buildDeterministicCheckCodeFallback,
  type DeterministicCheckCodeFallbackInput,
} from '../../shared/offlineFallbacks.ts';
