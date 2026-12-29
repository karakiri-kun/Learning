/**
 * Platform, Runtime & Full-Code Coverage Audit (`scripts/doctor/platformRuntimeAudit.ts`).
 *
 * Permanent Doctor Check [19] enforcing 6 platform & governance invariants:
 *  1. 100% Directory-to-Standard Coverage Manifest (`CODE_COVERAGE_MANIFEST`).
 *  2. `supabase/migrations/*.sql` Security Law (RLS on `public` tables + locked `search_path` on `SECURITY DEFINER`).
 *  3. `public/` Integrity Law (`public/_headers` security headers + `public/sw.js` `/assets/` `text/html` guard).
 *  4. Edge/Server Route Parity Law (`worker/index.ts` & `server/routes/*.ts` routes belong to `LIVE_API_ROUTES`).
 *  5. `worker/` Boundary Firewall (`worker/` never imports `src/` or `server/`).
 *  6. Browser Storage Registry Completeness (`src/` persisted keys registered in `src/utils/storageRegistry.ts`).
 */
import path from 'node:path';
import { ALLOWED_REPO_DOCS, LIVE_API_ROUTES } from './docsStandardAudit.ts';
import { auditAiStreamLaw } from './aiStreamAudit.ts';
import { auditHostingAndServerHealth } from './hostingHealthAudit.ts';
import { parseRegisteredDoctorCheckIds } from './productDesignAudit.ts';
import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';

export interface CodeCoverageEntry {
  readonly standardDoc: string;
  readonly doctorCheckIds: readonly number[];
}

export const CODE_COVERAGE_MANIFEST: Readonly<Record<string, CodeCoverageEntry>> = {
  'src/components': { standardDoc: 'docs/DESIGN_STANDARD.md', doctorCheckIds: [17, 18] },
  'src/context': { standardDoc: 'docs/CODE_ARCHITECTURE_STANDARD.md', doctorCheckIds: [4, 7, 13, 19] },
  'src/data': { standardDoc: 'docs/CODE_ARCHITECTURE_STANDARD.md', doctorCheckIds: [0, 1, 2, 3, 12, 14, 15, 19] },
  'src/hooks': { standardDoc: 'docs/CODE_ARCHITECTURE_STANDARD.md', doctorCheckIds: [4, 7, 13, 19] },
  'src/testUtils': { standardDoc: 'docs/CODE_ARCHITECTURE_STANDARD.md', doctorCheckIds: [8, 16, 19] },
  'src/types': { standardDoc: 'docs/CODE_ARCHITECTURE_STANDARD.md', doctorCheckIds: [4, 7, 13, 19] },
  'src/utils': { standardDoc: 'docs/CODE_ARCHITECTURE_STANDARD.md', doctorCheckIds: [4, 5, 6, 7, 13, 19] },
  server: { standardDoc: 'docs/PLATFORM_RUNTIME_STANDARD.md', doctorCheckIds: [4, 7, 19] },
  worker: { standardDoc: 'docs/PLATFORM_RUNTIME_STANDARD.md', doctorCheckIds: [4, 7, 19] },
  shared: { standardDoc: 'docs/CODE_ARCHITECTURE_STANDARD.md', doctorCheckIds: [4, 5, 6, 7, 19] },
  scripts: { standardDoc: 'docs/CODE_ARCHITECTURE_STANDARD.md', doctorCheckIds: [7, 8, 10, 16, 19] },
  supabase: { standardDoc: 'docs/PLATFORM_RUNTIME_STANDARD.md', doctorCheckIds: [19] },
  public: { standardDoc: 'docs/PLATFORM_RUNTIME_STANDARD.md', doctorCheckIds: [19] },
};

const NON_CODE_TOP_LEVEL_DIRS = new Set(['docs', '.github']);
const REQUIRED_SECURITY_HEADERS = [
  'X-Content-Type-Options',
  'Referrer-Policy',
  'Permissions-Policy',
] as const;

export interface PlatformRuntimeAuditResult {
  issues: string[];
  coveredDirCount: number;
  uncoveredDirCount: number;
  auditedTableCount: number;
  auditedSecurityDefinerCount: number;
  checkedApiRouteCount: number;
  workerBoundaryViolationCount: number;
  registeredStorageKeyCount: number;
  unregisteredStorageKeyCount: number;
}

function discoverCodeDirectories(snapshot: RepoSnapshot): string[] {
  const dirs = new Set<string>();
  for (const relPath of snapshot.allRelPaths) {
    const parts = relPath.split('/');
    if (parts.length < 2) continue;
    const top = parts[0];
    if (NON_CODE_TOP_LEVEL_DIRS.has(top)) continue;
    if (top === 'src') {
      if (parts.length >= 3) dirs.add(`src/${parts[1]}`);
    } else {
      dirs.add(top);
    }
  }
  return [...dirs].sort((a, b) => a.localeCompare(b));
}

function auditCodeCoverageManifest(snapshot: RepoSnapshot) {
  const issues: string[] = [];
  const allowedDocsSet = new Set(ALLOWED_REPO_DOCS);
  const doctorFile = snapshot.getFile('scripts/curriculum-doctor.mjs');
  const registeredCheckIds = doctorFile
    ? parseRegisteredDoctorCheckIds(doctorFile.content)
    : new Set<number>();

  if (!doctorFile) {
    issues.push('scripts/curriculum-doctor.mjs not found for CODE_COVERAGE_MANIFEST verification.');
  }

  let coveredDirCount = 0;
  let uncoveredDirCount = 0;

  for (const dir of discoverCodeDirectories(snapshot)) {
    const entry = CODE_COVERAGE_MANIFEST[dir];
    if (!entry) {
      uncoveredDirCount += 1;
      issues.push(
        `Uncovered code directory "${dir}" is missing from CODE_COVERAGE_MANIFEST (add a governing Standard doc and Doctor Check ID).`
      );
      continue;
    }

    let valid = true;
    if (!allowedDocsSet.has(entry.standardDoc)) {
      valid = false;
      issues.push(
        `CODE_COVERAGE_MANIFEST["${dir}"] references "${entry.standardDoc}", which is not registered in ALLOWED_REPO_DOCS.`
      );
    }
    if (!snapshot.hasFile(entry.standardDoc)) {
      valid = false;
      issues.push(`CODE_COVERAGE_MANIFEST["${dir}"] references missing Standard doc "${entry.standardDoc}".`);
    }
    if (entry.doctorCheckIds.length === 0) {
      valid = false;
      issues.push(`CODE_COVERAGE_MANIFEST["${dir}"] must list at least one Doctor Check ID.`);
    } else if (doctorFile) {
      for (const checkId of entry.doctorCheckIds) {
        if (!registeredCheckIds.has(checkId)) {
          valid = false;
          issues.push(
            `CODE_COVERAGE_MANIFEST["${dir}"] references Doctor Check [${checkId}], which is not registered in scripts/curriculum-doctor.mjs.`
          );
        }
      }
    }

    if (valid) coveredDirCount += 1;
    else uncoveredDirCount += 1;
  }

  return { issues, coveredDirCount, uncoveredDirCount };
}

function auditSupabaseMigrations(snapshot: RepoSnapshot) {
  const issues: string[] = [];
  const sqlFiles = snapshot.getFiles({ dir: 'supabase/migrations', exts: ['.sql'] });
  const createdPublicTables = new Map<string, string>();
  const rlsEnabledTables = new Set<string>();
  let auditedSecurityDefinerCount = 0;

  const createTableRe =
    /\bcreate\s+table\s+(?:if\s+not\s+exists\s+)?(?:([a-zA-Z_][a-zA-Z0-9_]*)\.)?([a-zA-Z_][a-zA-Z0-9_]*)\b/gi;
  const enableRlsRe =
    /\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(?:public\.)?([a-zA-Z_][a-zA-Z0-9_]*)\s+enable\s+row\s+level\s+security\b/gi;
  const functionStmtRe = /\bcreate\s+(?:or\s+replace\s+)?function\s+([a-zA-Z0-9_."]+)\s*\([^;]*?;/gi;

  for (const file of sqlFiles) {
    const cleaned = file.content.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\r\n]*/g, ' ');

    for (const m of cleaned.matchAll(createTableRe)) {
      const schema = m[1]?.toLowerCase();
      const tableName = m[2].toLowerCase();
      if (schema && schema !== 'public') continue;
      if (!createdPublicTables.has(tableName)) createdPublicTables.set(tableName, file.relPath);
    }

    for (const m of cleaned.matchAll(enableRlsRe)) {
      rlsEnabledTables.add(m[1].toLowerCase());
    }

    const withoutBodies = cleaned.replace(/\$([a-zA-Z0-9_]*)\$[\s\S]*?\$\1\$/g, '$$ $$');
    for (const m of withoutBodies.matchAll(functionStmtRe)) {
      const stmt = m[0];
      if (!/\bsecurity\s+definer\b/i.test(stmt)) continue;
      auditedSecurityDefinerCount += 1;
      if (!/\bset\s+search_path\s*=\s*(?:''|""|pg_catalog\b)/i.test(stmt)) {
        issues.push(
          `SQL security violation in ${file.relPath}: SECURITY DEFINER function "${m[1]}" must declare \`set search_path = ''\` (or \`pg_catalog\`).`
        );
      }
    }
  }

  for (const [tableName, relPath] of createdPublicTables) {
    if (!rlsEnabledTables.has(tableName)) {
      issues.push(
        `SQL RLS violation in ${relPath}: table "public.${tableName}" is missing \`alter table public.${tableName} enable row level security\`.`
      );
    }
  }

  return { issues, auditedTableCount: createdPublicTables.size, auditedSecurityDefinerCount };
}

function auditPublicIntegrity(snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];
  const headersFile = snapshot.getFile('public/_headers');
  if (!headersFile) {
    issues.push('Missing required edge headers file "public/_headers".');
  } else {
    for (const headerName of REQUIRED_SECURITY_HEADERS) {
      if (!headersFile.content.includes(headerName)) {
        issues.push(`public/_headers is missing required security header "${headerName}".`);
      }
    }
  }

  const swFile = snapshot.getFile('public/sw.js');
  if (!swFile) {
    issues.push('Missing required service worker file "public/sw.js".');
  } else {
    if (!swFile.content.includes('/assets/') || !swFile.content.includes('text/html')) {
      issues.push('public/sw.js must guard `/assets/` responses against `text/html` cache poisoning.');
    }
    const installBlockMatch = swFile.content.match(
      /addEventListener\(\s*['"]install['"][\s\S]*?(?=addEventListener\(\s*['"]activate['"]|$)/
    );
    if (installBlockMatch && /skipWaiting\s*\(/.test(installBlockMatch[0])) {
      issues.push(
        'public/sw.js must not call `self.skipWaiting()` inside its `install` listener (Zero-Surprise-Reload SW lifecycle).'
      );
    }
  }

  const pwaHookFile = snapshot.getFile('src/hooks/usePwaInstallUpdate.ts');
  if (pwaHookFile) {
    if (
      pwaHookFile.content.includes('attachSwControllerChangeReload') ||
      pwaHookFile.content.includes('controllerchange')
    ) {
      issues.push(
        'src/hooks/usePwaInstallUpdate.ts must not attach a `controllerchange` auto-reload listener (Zero-Surprise-Reload SW lifecycle).'
      );
    }
  }

  return issues;
}

function auditEdgeAndServerRouteParity(snapshot: RepoSnapshot) {
  const issues: string[] = [];
  let checkedApiRouteCount = 0;
  const routeFiles = snapshot.getFiles({ dir: 'server/routes', exts: ['.ts'], includeTests: false });
  const workerEntry = snapshot.getFile('worker/index.ts');
  if (workerEntry) routeFiles.push(workerEntry);

  const apiLiteralRe = /['"](\/api\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*)['"]/g;
  for (const file of routeFiles) {
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    const lines = stripped.split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx += 1) {
      const line = lines[idx];
      if (/\brouter\.use\s*\(/.test(line) || /\.startsWith\s*\(/.test(line)) continue;
      for (const m of line.matchAll(apiLiteralRe)) {
        checkedApiRouteCount += 1;
        if (!LIVE_API_ROUTES.has(m[1])) {
          issues.push(
            `Route parity violation in ${file.relPath}:${idx + 1}: "${m[1]}" is not registered in LIVE_API_ROUTES (scripts/doctor/docsStandardAudit.ts).`
          );
        }
      }
    }
  }

  return { issues, checkedApiRouteCount };
}

function auditWorkerBoundaryFirewall(snapshot: RepoSnapshot) {
  const issues: string[] = [];
  let workerBoundaryViolationCount = 0;
  const workerFiles = snapshot.getFiles({ dir: 'worker', exts: ['.ts', '.tsx', '.mjs', '.js'] });
  const importRe = /\b(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g;

  for (const file of workerFiles) {
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    for (const m of stripped.matchAll(importRe)) {
      const specifier = m[1];
      if (!specifier.startsWith('.')) continue;
      const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file.relPath), specifier));
      if (
        resolved === 'src' ||
        resolved.startsWith('src/') ||
        resolved === 'server' ||
        resolved.startsWith('server/')
      ) {
        workerBoundaryViolationCount += 1;
        issues.push(
          `Worker boundary violation in ${file.relPath}: forbidden import "${specifier}" resolves into "${resolved}".`
        );
      }
    }
  }

  return { issues, workerBoundaryViolationCount };
}

const STORAGE_REGISTRY_PATH = 'src/utils/storageRegistry.ts';
const STORAGE_KEY_LITERAL_RE = /['"`]((?:rbw[._]|mw_|mastery-workbench:)[A-Za-z0-9._:-]+)['"`]/g;
const STORAGE_PREFIX_PROP_RE = /\b(?:cram)?[Ss]toragePrefix\s*:/;

function auditStorageRegistryCompleteness(snapshot: RepoSnapshot) {
  const issues: string[] = [];
  const registryFile = snapshot.getFile(STORAGE_REGISTRY_PATH);
  if (!registryFile) {
    issues.push(`Missing required storage registry "${STORAGE_REGISTRY_PATH}".`);
    return { issues, registeredStorageKeyCount: 0, unregisteredStorageKeyCount: 0 };
  }

  const registryText = snapshot.getStrippedContent(STORAGE_REGISTRY_PATH) ?? registryFile.content;
  const registeredKeys = new Set<string>();
  for (const m of registryText.matchAll(STORAGE_KEY_LITERAL_RE)) {
    if (!/[._:]$/.test(m[1])) registeredKeys.add(m[1]);
  }

  const unregistered = new Map<string, string>();
  const srcFiles = snapshot.getFiles({ dir: 'src', exts: ['.ts', '.tsx'], includeTests: false });
  for (const file of srcFiles) {
    if (file.relPath === STORAGE_REGISTRY_PATH) continue;
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    const lines = stripped.split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx += 1) {
      const line = lines[idx];
      if (STORAGE_PREFIX_PROP_RE.test(line)) continue;
      for (const m of line.matchAll(STORAGE_KEY_LITERAL_RE)) {
        const key = m[1];
        if (/[._:]$/.test(key)) continue;
        if (!registeredKeys.has(key) && !unregistered.has(key)) {
          unregistered.set(key, `${file.relPath}:${idx + 1}`);
        }
      }
    }
  }

  for (const [key, loc] of [...unregistered.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    issues.push(
      `Unregistered browser storage key "${key}" at ${loc} (register it in ${STORAGE_REGISTRY_PATH}).`
    );
  }

  return {
    issues,
    registeredStorageKeyCount: registeredKeys.size,
    unregisteredStorageKeyCount: unregistered.size,
  };
}

const WEBGPU_CLIENT_PATH = 'src/utils/ai/webGpuLlmClient.ts';
const FORBIDDEN_SUB_1B_MODEL_RE = /\b(?:Qwen3-0\.6B|0\.5B|0\.6B|0\.8B|360M)\b|\blite\s*:/i;
const WORKER_ONLY_AI_IMPORT_RE =
  /\b(?:from\s+|import\s*\(\s*)['"](?:@huggingface\/transformers|onnxruntime-web)(?:\/[^'"]*)?['"]/g;

function auditOnDeviceAiRuntimeLaw(snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];

  const clientFile = snapshot.getFile(WEBGPU_CLIENT_PATH);
  if (!clientFile) {
    issues.push(`Missing required WebGPU AI client "${WEBGPU_CLIENT_PATH}".`);
  } else {
    const content = clientFile.content;
    if (!content.includes('WEBGPU_MODEL_TIERS')) {
      issues.push(`${WEBGPU_CLIENT_PATH} must declare WEBGPU_MODEL_TIERS.`);
    }
    if (!/\be2b\s*:/.test(content) || !/\be4b\s*:/.test(content)) {
      issues.push(`${WEBGPU_CLIENT_PATH} WEBGPU_MODEL_TIERS must include e2b and e4b entries.`);
    }
    if (!content.includes('gemma-4-E2B') || !content.includes('gemma-4-E4B')) {
      issues.push(
        `${WEBGPU_CLIENT_PATH} must register approved Gemma 4 models (gemma-4-E2B and gemma-4-E4B).`
      );
    }
    const badModel = content.match(FORBIDDEN_SUB_1B_MODEL_RE);
    if (badModel) {
      issues.push(
        `LLM Model Capability Floor violation in ${WEBGPU_CLIENT_PATH}: forbidden sub-1B / unapproved model token "${badModel[0]}".`
      );
    }
    const maxCtxMatch = content.match(/\bWEBGPU_MAX_CONTEXT_TOKENS\s*=\s*(\d+)/);
    if (!maxCtxMatch || Number(maxCtxMatch[1]) > 4096) {
      issues.push(
        `${WEBGPU_CLIENT_PATH} must declare WEBGPU_MAX_CONTEXT_TOKENS <= 4096.`
      );
    }
    if (!content.includes('clearWebGpuModelCache')) {
      issues.push(`${WEBGPU_CLIENT_PATH} must export clearWebGpuModelCache.`);
    }
  }

  const srcFiles = snapshot.getFiles({ dir: 'src', exts: ['.ts', '.tsx'], includeTests: false });
  for (const file of srcFiles) {
    if (file.relPath.endsWith('.worker.ts')) continue;
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    for (const m of stripped.matchAll(WORKER_ONLY_AI_IMPORT_RE)) {
      issues.push(
        `On-device AI worker isolation violation in ${file.relPath}: "${m[0].trim()}" is only permitted inside *.worker.ts files.`
      );
    }
  }

  const workerClientFile = snapshot.getFile('src/utils/ai/webGpuWorkerClient.ts');
  if (workerClientFile && !/\bprobeWebGpuCapability\s*\(/.test(workerClientFile.content)) {
    issues.push(
      `Pre-flight GPU OOM guard violation: src/utils/ai/webGpuWorkerClient.ts must call probeWebGpuCapability( before loading or generating.`
    );
  }

  // Zero-Stub Runtime Honesty: registerWebGpuRuntime( must be invoked in a production file
  // under src/utils/ai/ other than src/utils/ai/webGpuLlmClient.ts.
  const aiFiles = snapshot.getFiles({ dir: 'src/utils/ai', exts: ['.ts', '.tsx'], includeTests: false });
  const hasRuntimeRegistrar = aiFiles.some((file) => {
    if (file.relPath === WEBGPU_CLIENT_PATH) return false;
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    return /\bregisterWebGpuRuntime\s*\(/.test(stripped);
  });
  if (!hasRuntimeRegistrar) {
    issues.push(
      `Zero-stub WebGPU violation: registerWebGpuRuntime( must be invoked in at least one production file under src/utils/ai/ other than ${WEBGPU_CLIENT_PATH}.`
    );
  }

  const headersFile = snapshot.getFile('public/_headers');
  if (headersFile && headersFile.content.includes("'unsafe-eval'")) {
    issues.push(
      `public/_headers must never contain 'unsafe-eval' (only 'wasm-unsafe-eval' is permitted).`
    );
  }

  // Auto-First Default & Dedicated Router: DEFAULT_LOCAL_AI_CONFIG in src/utils/ai/localLlmClient.ts must set mode: 'auto',
  // and src/utils/ai/aiCoachRouter.ts must exist and export resolveAutoAiRouteChain.
  const localClientFile = snapshot.getFile('src/utils/ai/localLlmClient.ts');
  if (!localClientFile || !/DEFAULT_LOCAL_AI_CONFIG[\s\S]*?mode:\s*['"]auto['"]/.test(localClientFile.content)) {
    issues.push(`Auto-first AI default violation: DEFAULT_LOCAL_AI_CONFIG in src/utils/ai/localLlmClient.ts must set mode: 'auto'.`);
  }
  const routerFile = snapshot.getFile('src/utils/ai/aiCoachRouter.ts');
  if (!routerFile || !/export\s+function\s+resolveAutoAiRouteChain\b/.test(routerFile.content)) {
    issues.push(`Dedicated AI Router violation: src/utils/ai/aiCoachRouter.ts must exist and export resolveAutoAiRouteChain.`);
  }
  if (localClientFile) {
    const badLocalModel = localClientFile.content.match(FORBIDDEN_SUB_1B_MODEL_RE);
    if (badLocalModel) {
      issues.push(
        `LLM Model Capability Floor violation in src/utils/ai/localLlmClient.ts: forbidden sub-1B / unapproved model token "${badLocalModel[0]}".`
      );
    }
  }

  // Single Canonical AI Router: non-test files outside src/utils/ai/ and src/components/rules/ must not import webGpuLlmClient directly.
  const directWebGpuImportRe = /\b(?:from\s+|import\s*\(\s*)['"][^'"]*webGpuLlmClient(?:\.ts)?['"]/g;
  for (const file of srcFiles) {
    if (file.relPath.startsWith('src/utils/ai/') || file.relPath.startsWith('src/components/rules/')) continue;
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    if (directWebGpuImportRe.test(stripped)) {
      directWebGpuImportRe.lastIndex = 0;
      issues.push(
        `Single AI Router violation in ${file.relPath}: must not import webGpuLlmClient directly; route inference through streamLocalLlmChat() in src/utils/ai/localLlmClient.ts.`
      );
    }
  }

  // CDN Runtime ESM Safety: browser-executed jsDelivr npm module URLs must use /+esm, not raw .js/.mjs files.
  const rawJsDelivrRe = /https:\/\/cdn\.jsdelivr\.net\/npm\/[^\s'"`)]+\.(?:m?js)\b/g;
  for (const file of srcFiles) {
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    for (const m of stripped.matchAll(rawJsDelivrRe)) {
      if (m[0].includes('/+esm')) continue;
      issues.push(
        `CDN runtime ESM violation in ${file.relPath}: "${m[0]}" must use a bundled /+esm endpoint instead of a raw .js/.mjs file.`
      );
    }
  }

  return issues;
}

/**
 * Runs all 7 platform, runtime, and full-code coverage invariants for Doctor Check [19].
 */
export function runPlatformRuntimeAudit(
  rootDir: string,
  snapshot?: RepoSnapshot
): PlatformRuntimeAuditResult {
  const snap = snapshot ?? createRepoSnapshot(rootDir);
  const coverage = auditCodeCoverageManifest(snap);
  const migrations = auditSupabaseMigrations(snap);
  const publicIssues = auditPublicIntegrity(snap);
  const routes = auditEdgeAndServerRouteParity(snap);
  const workerBoundary = auditWorkerBoundaryFirewall(snap);
  const storageRegistry = auditStorageRegistryCompleteness(snap);
  const onDeviceAi = auditOnDeviceAiRuntimeLaw(snap);
  const hostingHealth = auditHostingAndServerHealth(rootDir, snap);

  return {
    issues: [
      ...coverage.issues, ...migrations.issues, ...publicIssues,
      ...routes.issues, ...workerBoundary.issues, ...storageRegistry.issues,
      ...onDeviceAi, ...auditAiStreamLaw(snap), ...hostingHealth.issues,
    ],
    coveredDirCount: coverage.coveredDirCount,
    uncoveredDirCount: coverage.uncoveredDirCount,
    auditedTableCount: migrations.auditedTableCount,
    auditedSecurityDefinerCount: migrations.auditedSecurityDefinerCount,
    checkedApiRouteCount: routes.checkedApiRouteCount,
    workerBoundaryViolationCount: workerBoundary.workerBoundaryViolationCount,
    registeredStorageKeyCount: storageRegistry.registeredStorageKeyCount,
    unregisteredStorageKeyCount: storageRegistry.unregisteredStorageKeyCount,
  };
}
