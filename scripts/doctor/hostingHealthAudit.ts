/**
 * Hosting, Deployment & Server Health Audit (`scripts/doctor/hostingHealthAudit.ts`).
 *
 * Modular audit invoked by Doctor Check [19] enforcing Section 6 of
 * `docs/PLATFORM_RUNTIME_STANDARD.md`:
 *  1. `wrangler.jsonc` Deployment Config Contract.
 *  2. Static Asset Ceilings (`dist/`): single file <= 10 MiB, total <= 40 MiB.
 *  3. Outbound `fetch(` / `fetchImpl(` Timeout Hygiene & mutating route guards.
 *  4. Uncached Health Probe (`/api/health` with `Cache-Control: no-store`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { NETWORK_DEPENDENT_ATTR } from '../../shared/objectKinds.ts';
import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';

export const HOSTING_MAX_SINGLE_ASSET_BYTES = 10 * 1024 * 1024;
export const HOSTING_MAX_TOTAL_DIST_BYTES = 40 * 1024 * 1024;

const BYTES_PER_MIB = 1024 * 1024;

export interface HostingHealthAuditResult {
  issues: string[];
  checkedDistFiles: number;
  maxAssetBytes: number;
  totalDistBytes: number;
}

interface WranglerConfig {
  main?: unknown;
  assets?: {
    directory?: unknown;
    not_found_handling?: unknown;
    run_worker_first?: unknown;
  };
  observability?: {
    enabled?: unknown;
  };
}

function stripJsonComments(raw: string): string {
  return raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

function formatMiB(bytes: number): string {
  return (bytes / BYTES_PER_MIB).toFixed(2);
}

function walkFilesRecursive(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFilesRecursive(full));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function auditWranglerConfig(rootDir: string, snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];
  const wranglerPath = path.join(rootDir, 'wrangler.jsonc');
  let raw: string | null = snapshot.getFile('wrangler.jsonc')?.content ?? null;
  if (raw === null && fs.existsSync(wranglerPath)) {
    raw = fs.readFileSync(wranglerPath, 'utf8');
  }
  if (raw === null) {
    issues.push('Missing required deployment config "wrangler.jsonc".');
    return issues;
  }

  let parsed: WranglerConfig;
  try {
    parsed = JSON.parse(stripJsonComments(raw)) as WranglerConfig;
  } catch (err) {
    issues.push(
      `Invalid JSON in wrangler.jsonc: ${err instanceof Error ? err.message : 'parse error'}.`
    );
    return issues;
  }

  if (parsed.main !== 'worker/index.ts') {
    issues.push(
      `wrangler.jsonc contract violation: "main" must be "worker/index.ts" (got ${JSON.stringify(parsed.main)}).`
    );
  }
  if (parsed.assets?.directory !== './dist') {
    issues.push(
      `wrangler.jsonc contract violation: "assets.directory" must be "./dist" (got ${JSON.stringify(parsed.assets?.directory)}).`
    );
  }
  if (parsed.assets?.not_found_handling !== 'single-page-application') {
    issues.push(
      `wrangler.jsonc contract violation: "assets.not_found_handling" must be "single-page-application" (got ${JSON.stringify(parsed.assets?.not_found_handling)}).`
    );
  }
  if (
    !Array.isArray(parsed.assets?.run_worker_first) ||
    !parsed.assets.run_worker_first.includes('/api/*')
  ) {
    issues.push(
      'wrangler.jsonc contract violation: "assets.run_worker_first" must be an array containing "/api/*".'
    );
  }
  if (parsed.observability?.enabled !== true) {
    issues.push(
      'wrangler.jsonc contract violation: "observability.enabled" must be true.'
    );
  }

  return issues;
}

function auditDistAssetCeilings(rootDir: string) {
  const issues: string[] = [];
  const distDir = path.join(rootDir, 'dist');
  let checkedDistFiles = 0;
  let maxAssetBytes = 0;
  let totalDistBytes = 0;

  if (!fs.existsSync(distDir) || !fs.statSync(distDir).isDirectory()) {
    return { issues, checkedDistFiles, maxAssetBytes, totalDistBytes };
  }

  for (const filePath of walkFilesRecursive(distDir)) {
    const size = fs.statSync(filePath).size;
    checkedDistFiles += 1;
    totalDistBytes += size;
    if (size > maxAssetBytes) maxAssetBytes = size;

    if (size > HOSTING_MAX_SINGLE_ASSET_BYTES) {
      const rel = path.relative(rootDir, filePath).split(path.sep).join('/');
      issues.push(
        `Static asset ceiling violation: "${rel}" is ${formatMiB(size)} MiB (max ${formatMiB(HOSTING_MAX_SINGLE_ASSET_BYTES)} MiB).`
      );
    }
  }

  if (totalDistBytes > HOSTING_MAX_TOTAL_DIST_BYTES) {
    issues.push(
      `Static asset ceiling violation: total dist/ size is ${formatMiB(totalDistBytes)} MiB (max ${formatMiB(HOSTING_MAX_TOTAL_DIST_BYTES)} MiB).`
    );
  }

  return { issues, checkedDistFiles, maxAssetBytes, totalDistBytes };
}

function auditOutboundFetchTimeoutsAndGuards(snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];
  const candidateFiles = [
    ...snapshot.getFiles({ dir: 'src', exts: ['.ts', '.tsx'], includeTests: false }),
    ...snapshot.getFiles({ dir: 'worker', exts: ['.ts'], includeTests: false }),
    ...snapshot.getFiles({ dir: 'server/routes', exts: ['.ts'], includeTests: false }),
  ];

  const outboundFetchCallRe = /(?<![.\w$])(?:fetch|fetchImpl)\s*\(/;
  const abortTimeoutRe = /\b(?:AbortController|AbortSignal)\b/;

  for (const file of candidateFiles) {
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    if (file.relPath === 'worker/types.ts') continue;
    if (file.relPath === 'worker/index.ts') {
      // worker/index.ts defines the handler fetch() and delegates to env.ASSETS.fetch(request).
      if (!stripped.includes('isSameOriginRequest')) {
        issues.push(
          'worker/index.ts must enforce isSameOriginRequest for mutating /api/* POST routes.'
        );
      }
      if (!stripped.includes('createWorkerRateLimiter') || !stripped.includes('429')) {
        issues.push(
          'worker/index.ts must enforce rate limiting (createWorkerRateLimiter / 429) for mutating /api/* POST routes.'
        );
      }
      continue;
    }

    if (outboundFetchCallRe.test(stripped) && !abortTimeoutRe.test(stripped)) {
      issues.push(
        `Outbound timeout violation in ${file.relPath}: calls fetch(/fetchImpl( without AbortController or AbortSignal.`
      );
    }
  }

  return issues;
}

function auditHealthProbeContract(snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];

  const workerEntry = snapshot.getFile('worker/index.ts');
  if (!workerEntry) {
    issues.push('Missing required worker entrypoint "worker/index.ts" for /api/health probe check.');
  } else {
    const stripped = snapshot.getStrippedContent('worker/index.ts') ?? workerEntry.content;
    if (!stripped.includes('/api/health') || !stripped.includes('no-store')) {
      issues.push(
        'Health probe violation in worker/index.ts: must define "/api/health" and set Cache-Control "no-store".'
      );
    }
  }

  const runtimeRoute = snapshot.getFile('server/routes/runtimeRoute.ts');
  const serverEntry = snapshot.getFile('server.ts');
  const expressHealthHost = [runtimeRoute, serverEntry].find(
    (f) => f && (snapshot.getStrippedContent(f.relPath) ?? f.content).includes('/api/health')
  );
  if (!expressHealthHost) {
    issues.push(
      'Health probe violation: Express server (server.ts or server/routes/runtimeRoute.ts) must define "/api/health".'
    );
  } else {
    const stripped =
      snapshot.getStrippedContent(expressHealthHost.relPath) ?? expressHealthHost.content;
    if (!stripped.includes('no-store')) {
      issues.push(
        `Health probe violation in ${expressHealthHost.relPath}: "/api/health" must set Cache-Control "no-store".`
      );
    }
  }

  return issues;
}

function auditNetworkStatusLaw(snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];
  const componentFiles = snapshot.getFiles({ dir: 'src/components', exts: ['.tsx'], includeTests: false });
  const networkDependentFiles = componentFiles.filter((file) => {
    const src = snapshot.getStrippedContent(file.relPath) ?? file.content;
    return src.includes(`${NETWORK_DEPENDENT_ATTR}="true"`);
  });

  if (networkDependentFiles.length === 0) return issues;

  const hookFile = snapshot.getFile('src/hooks/useNetworkStatus.ts');
  if (!hookFile) {
    issues.push('Missing canonical connectivity hook "src/hooks/useNetworkStatus.ts".');
    return issues;
  }
  const hookSrc = snapshot.getStrippedContent(hookFile.relPath) ?? hookFile.content;
  if (!hookSrc.includes('useNetworkStatus')) {
    issues.push('src/hooks/useNetworkStatus.ts must define "useNetworkStatus".');
  }
  for (const file of networkDependentFiles) {
    const src = snapshot.getStrippedContent(file.relPath) ?? file.content;
    if (!src.includes('useNetworkStatus')) {
      issues.push(`${file.relPath} must import and use "useNetworkStatus" for offline-aware degradation.`);
    }
  }
  return issues;
}

function auditWorkerMemoryDisposal(snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];
  const srcFiles = snapshot.getFiles({ dir: 'src', exts: ['.ts', '.tsx'], includeTests: false });

  for (const file of srcFiles) {
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    if (stripped.includes('new Worker(') && !stripped.includes('.terminate(')) {
      issues.push(
        `Worker memory leak risk in ${file.relPath}: instantiates "new Worker(" without a paired ".terminate(" lifecycle method.`
      );
    }
  }

  return issues;
}

export function auditEdgeAiHandlerLaw(snapshot: RepoSnapshot): string[] {
  const file = snapshot.getFile('worker/aiHandler.ts');
  if (!file) return [];

  const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
  const issues: string[] = [];

  if (!/\bMAX_[A-Z0-9_]+\b|\bmax_tokens\b|\b32\s*\*\s*1024\b/.test(stripped)) {
    issues.push(
      'Edge AI handler law violation in worker/aiHandler.ts: must enforce explicit payload/message bounds (MAX_ constant, 32 KB limit, or max_tokens).'
    );
  }
  if (/\bfetch\s*\(/.test(stripped) && !/\b(?:AbortSignal|AbortController)\b/.test(stripped)) {
    issues.push(
      'Edge AI handler law violation in worker/aiHandler.ts: outbound Supabase verification fetch() must bind an AbortSignal or AbortController timeout.'
    );
  }
  if (!/\b(?:3021|429)\b/.test(stripped)) {
    issues.push(
      'Edge AI handler law violation in worker/aiHandler.ts: must handle Workers AI quota exhaustion (3021 / 429).'
    );
  }
  if (!/\b503\b/.test(stripped)) {
    issues.push(
      'Edge AI handler law violation in worker/aiHandler.ts: must return 503 when env.AI binding is absent.'
    );
  }

  return issues;
}

export function auditIndexedDbRegistryCompleteness(snapshot: RepoSnapshot): string[] {
  const registryFile = snapshot.getFile('src/utils/storageRegistry.ts');
  if (!registryFile) return [];

  const registeredDbs = new Set<string>();
  const registryEntryRe = /key:\s*['"]([^'"]+)['"][^}]*backend:\s*['"]indexedDB['"]/g;
  for (const match of registryFile.content.matchAll(registryEntryRe)) {
    registeredDbs.add(match[1]);
  }

  const issues: string[] = [];
  const srcFiles = snapshot.getFiles({ dir: 'src', exts: ['.ts', '.tsx'], includeTests: false });
  const openCallRe = /\bindexedDB\.open\(\s*(?:['"]([^'"]+)['"]|([A-Za-z_$][A-Za-z0-9_$]*))/g;

  for (const file of srcFiles) {
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    for (const match of stripped.matchAll(openCallRe)) {
      let dbName: string | undefined = match[1];
      if (!dbName && match[2]) {
        const ident = match[2];
        const constRe = new RegExp(`\\bconst\\s+${ident}\\s*=\\s*['"]([^'"]+)['"]`);
        const constMatch = constRe.exec(stripped);
        dbName = constMatch?.[1];
      }
      if (!dbName) continue;
      if (!registeredDbs.has(dbName)) {
        issues.push(
          `Zero-Shadow Storage violation (PLATFORM_RUNTIME_STANDARD §4.1): IndexedDB database "${dbName}" in ${file.relPath} is not registered in src/utils/storageRegistry.ts with backend: 'indexedDB'.`
        );
      }
    }
  }

  return issues;
}

export function auditProgressIndexedDbDurability(snapshot: RepoSnapshot): string[] {
  const registryFile = snapshot.getFile('src/utils/storageRegistry.ts');
  if (!registryFile) return [];

  const progressDbs = new Set<string>();
  const entryRe = /\{([^}]*)\}/g;
  for (const match of registryFile.content.matchAll(entryRe)) {
    const body = match[1];
    if (!/backend:\s*['"]indexedDB['"]/.test(body) || !/category:\s*['"]progress['"]/.test(body)) {
      continue;
    }
    const keyMatch = /key:\s*['"]([^'"]+)['"]/.exec(body);
    if (keyMatch) progressDbs.add(keyMatch[1]);
  }
  if (progressDbs.size === 0) return [];

  const issues: string[] = [];
  const srcFiles = snapshot.getFiles({ dir: 'src/utils', exts: ['.ts'], includeTests: false });
  const openCallRe = /\bindexedDB\.open\(\s*(?:['"]([^'"]+)['"]|([A-Za-z_$][A-Za-z0-9_$]*))/g;
  const silentPutCatchRe = /\.put\([\s\S]{0,600}?\}\s*catch\s*\{\s*\}/;

  for (const file of srcFiles) {
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    let opensProgressDb = false;
    for (const match of stripped.matchAll(openCallRe)) {
      let dbName: string | undefined = match[1];
      if (!dbName && match[2]) {
        const constMatch = new RegExp(`\\bconst\\s+${match[2]}\\s*=\\s*['"]([^'"]+)['"]`).exec(stripped);
        dbName = constMatch?.[1];
      }
      if (dbName && progressDbs.has(dbName)) {
        opensProgressDb = true;
        break;
      }
    }
    if (!opensProgressDb) continue;

    if (!/navigator\.storage\??\.persist/.test(stripped)) {
      issues.push(
        `Fail-Loud Write Durability violation (PLATFORM_RUNTIME_STANDARD §4.4): progress IndexedDB module \`${file.relPath}\` must request persistent storage via \`navigator.storage?.persist?.()\`.`
      );
    }
    if (stripped.includes('.put(')) {
      if (!stripped.includes('tx.onabort')) {
        issues.push(
          `Fail-Loud Write Durability violation (PLATFORM_RUNTIME_STANDARD §4.4): progress IndexedDB module \`${file.relPath}\` must handle \`tx.onabort\` on write transactions.`
        );
      }
      if (silentPutCatchRe.test(stripped)) {
        issues.push(
          `Fail-Loud Write Durability violation (PLATFORM_RUNTIME_STANDARD §4.4): progress IndexedDB module \`${file.relPath}\` must not silently swallow write failures in an empty catch block.`
        );
      }
    }
  }

  return issues;
}

/**
 * Runs all Hosting, Deployment, Server Health, Network Connectivity, Worker Disposal & IndexedDB Registry checks for Doctor Check [19].
 */
export function auditHostingAndServerHealth(
  rootDir: string,
  snapshot?: RepoSnapshot
): HostingHealthAuditResult {
  const snap = snapshot ?? createRepoSnapshot(rootDir);
  const wranglerIssues = auditWranglerConfig(rootDir, snap);
  const dist = auditDistAssetCeilings(rootDir);
  const fetchIssues = auditOutboundFetchTimeoutsAndGuards(snap);
  const healthIssues = auditHealthProbeContract(snap);
  const networkIssues = auditNetworkStatusLaw(snap);
  const workerIssues = auditWorkerMemoryDisposal(snap);
  const edgeAiIssues = auditEdgeAiHandlerLaw(snap);
  const indexedDbIssues = auditIndexedDbRegistryCompleteness(snap);
  const durabilityIssues = auditProgressIndexedDbDurability(snap);

  return {
    issues: [
      ...wranglerIssues,
      ...dist.issues,
      ...fetchIssues,
      ...healthIssues,
      ...networkIssues,
      ...workerIssues,
      ...edgeAiIssues,
      ...indexedDbIssues,
      ...durabilityIssues,
    ],
    checkedDistFiles: dist.checkedDistFiles,
    maxAssetBytes: dist.maxAssetBytes,
    totalDistBytes: dist.totalDistBytes,
  };
}
