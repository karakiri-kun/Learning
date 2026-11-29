/**
 * Shared Deterministic Verifier & Diagnostic Boundary (`/shared/verifiers.ts`).
 *
 * Exposes pure compiler diagnostics, spec guard, task verifier, drill harness,
 * lexer, formatter, and cache-key utilities across `server/` and `src/` without
 * coupling `server/` to internal `src/utils/` paths.
 */
export * from '../src/utils/specGuard.ts';
export * from '../src/utils/rustLexer.ts';
export * from '../src/utils/rustFormatter.ts';
export * from '../src/utils/rustcParser.ts';
export * from '../src/utils/taskVerifier.ts';
export * from '../src/utils/drillVerifier.ts';
export * from '../src/utils/drillHarness.ts';
export * from '../src/utils/codeCacheKey.ts';
export * from '../src/utils/lruCache.ts';
