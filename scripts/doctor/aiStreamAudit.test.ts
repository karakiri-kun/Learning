import assert from 'node:assert/strict';
import test from 'node:test';
import { auditAiStreamLaw } from './aiStreamAudit.ts';
import type { RepoSnapshot, SnapshotFile } from './repoSnapshot.ts';

function makeSnapshot(files: Record<string, string>): RepoSnapshot {
  const entries = new Map<string, SnapshotFile>();
  for (const [relPath, content] of Object.entries(files)) {
    entries.set(relPath, { relPath, absPath: relPath, content, lines: content.split(/\r?\n/) });
  }
  const getRelPaths: RepoSnapshot['getRelPaths'] = (filter) => {
    const results: string[] = [];
    for (const relPath of entries.keys()) {
      if (filter?.dir && !relPath.startsWith(`${filter.dir}/`)) continue;
      if (filter?.exts && !filter.exts.some((ext) => relPath.endsWith(ext))) continue;
      if (filter?.includeTests === false && /\.test\./.test(relPath)) continue;
      results.push(relPath);
    }
    return results;
  };
  return {
    rootDir: '/mock',
    allRelPaths: [...entries.keys()],
    hasFile: (relPath) => entries.has(relPath),
    getFile: (relPath) => entries.get(relPath) ?? null,
    getStrippedContent: (relPath) => entries.get(relPath)?.content ?? null,
    getRelPaths,
    getFiles: (filter) => getRelPaths(filter).map((p) => entries.get(p)!),
  };
}

const VALID_FILES: Record<string, string> = {
  'worker/aiHandler.ts': `
    export const MAX_TOTAL_CHARS = 6_000;
    export const GUEST_MAX_TOKENS = 600;
    export const AUTH_MAX_TOKENS = 900;
    export const opts = { chat_template_kwargs: { enable_thinking: false } };
    export const headers = { 'X-Prompt-Truncated': '1' };
  `,
  'src/utils/ai/aiCapabilityMetrics.ts': `
    export function recordAiCapabilitySample() {}
    export function summarizeAiCapabilities() {}
  `,
  'src/utils/storageRegistry.ts': `
    export const STORAGE_REGISTRY = [{ key: 'rbw_ai_capability_metrics_v1' }];
  `,
  'shared/openAiStream.ts': `
    export async function readOpenAiSseStream(body: ReadableStream<Uint8Array>) {
      const reader = body.getReader();
      try {
        const finish_reason = 'stop';
        return finish_reason;
      } finally {
        reader.releaseLock();
      }
    }
  `,
  'src/utils/ai/localLlmClient.ts': `
    import { readOpenAiSseStream } from '../../../shared/openAiStream.ts';
    export const run = readOpenAiSseStream;
  `,
};

test('auditAiStreamLaw passes when token budgets, releaseLock, finish_reason, and single parser hold', () => {
  const issues = auditAiStreamLaw(makeSnapshot(VALID_FILES));
  assert.deepEqual(issues, []);
});

test('auditAiStreamLaw negative proof: catches missing enable_thinking: false in worker/aiHandler.ts', () => {
  const issues = auditAiStreamLaw(
    makeSnapshot({
      ...VALID_FILES,
      'worker/aiHandler.ts': `
        export const MAX_TOTAL_CHARS = 6_000;
        export const GUEST_MAX_TOKENS = 600;
        export const AUTH_MAX_TOKENS = 900;
      `,
    })
  );
  assert.ok(issues.some((i) => i.includes('enable_thinking: false')));
});

test('auditAiStreamLaw negative proof: catches GUEST_MAX_TOKENS = 200 (too low) and 1_500 (too high)', () => {
  const lowIssues = auditAiStreamLaw(
    makeSnapshot({
      ...VALID_FILES,
      'worker/aiHandler.ts': `
        export const MAX_TOTAL_CHARS = 6_000;
        export const GUEST_MAX_TOKENS = 200;
        export const AUTH_MAX_TOKENS = 900;
        export const opts = { chat_template_kwargs: { enable_thinking: false } };
      `,
    })
  );
  assert.ok(lowIssues.some((i) => i.includes('GUEST_MAX_TOKENS must be between 450 and 800')));

  const highIssues = auditAiStreamLaw(
    makeSnapshot({
      ...VALID_FILES,
      'worker/aiHandler.ts': `
        export const MAX_TOTAL_CHARS = 6_000;
        export const GUEST_MAX_TOKENS = 1_500;
        export const AUTH_MAX_TOKENS = 900;
        export const opts = { chat_template_kwargs: { enable_thinking: false } };
      `,
    })
  );
  assert.ok(highIssues.some((i) => i.includes('GUEST_MAX_TOKENS must be between 450 and 800')));
});

test('auditAiStreamLaw negative proof: catches AUTH_MAX_TOKENS = 2_048 and excessive MAX_TOTAL_CHARS', () => {
  const issues = auditAiStreamLaw(
    makeSnapshot({
      ...VALID_FILES,
      'worker/aiHandler.ts': `
        export const MAX_TOTAL_CHARS = 50_000;
        export const GUEST_MAX_TOKENS = 600;
        export const AUTH_MAX_TOKENS = 2_048;
        export const opts = { chat_template_kwargs: { enable_thinking: false } };
      `,
    })
  );
  assert.ok(issues.some((i) => i.includes('AUTH_MAX_TOKENS must be between 600 and 1024')));
  assert.ok(issues.some((i) => i.includes('MAX_TOTAL_CHARS must be > 0 and <= 8000')));
});

test('auditAiStreamLaw negative proof: catches hardcoded max_tokens outside src/utils/ai/', () => {
  const issues = auditAiStreamLaw(
    makeSnapshot({
      ...VALID_FILES,
      'src/components/chess/BadCoach.tsx': `
        export const cfg = { max_tokens: 4000 };
      `,
    })
  );
  assert.ok(issues.some((i) => i.includes('src/components/chess/BadCoach.tsx')));
  assert.ok(issues.some((i) => i.includes('AI Token Budget Law violation')));
});

test('auditAiStreamLaw negative proof: catches missing releaseLock() and missing finish_reason', () => {
  const issues = auditAiStreamLaw(
    makeSnapshot({
      ...VALID_FILES,
      'shared/openAiStream.ts': `
        export async function readOpenAiSseStream(body: ReadableStream<Uint8Array>) {
          return body.getReader().read();
        }
      `,
    })
  );
  assert.ok(issues.some((i) => i.includes('releaseLock()')));
  assert.ok(issues.some((i) => i.includes('finish_reason')));
});

test('auditAiStreamLaw negative proof: catches ad-hoc data: SSE parser in src/', () => {
  const issues = auditAiStreamLaw(
    makeSnapshot({
      ...VALID_FILES,
      'src/components/BadCoach.tsx': `
        export function parse(line: string) {
          if (!line.startsWith('data:')) return null;
          if (line === '[DONE]') return null;
          return line;
        }
      `,
    })
  );
  assert.ok(issues.some((i) => i.includes('src/components/BadCoach.tsx')));
  assert.ok(issues.some((i) => i.includes('Ad-hoc SSE parser violation')));
});

test('auditAiStreamLaw negative proof: catches missing X-Prompt-Truncated header in worker/aiHandler.ts', () => {
  const issues = auditAiStreamLaw(
    makeSnapshot({
      ...VALID_FILES,
      'worker/aiHandler.ts': `
        export const MAX_TOTAL_CHARS = 6_000;
        export const GUEST_MAX_TOKENS = 600;
        export const AUTH_MAX_TOKENS = 900;
        export const opts = { chat_template_kwargs: { enable_thinking: false } };
      `,
    })
  );
  assert.ok(issues.some((i) => i.includes('X-Prompt-Truncated')));
});

test('auditAiStreamLaw negative proof: catches missing recordAiCapabilitySample in aiCapabilityMetrics.ts', () => {
  const issues = auditAiStreamLaw(
    makeSnapshot({
      ...VALID_FILES,
      'src/utils/ai/aiCapabilityMetrics.ts': `
        export function summarizeAiCapabilities() {}
      `,
    })
  );
  assert.ok(issues.some((i) => i.includes('recordAiCapabilitySample')));
});
