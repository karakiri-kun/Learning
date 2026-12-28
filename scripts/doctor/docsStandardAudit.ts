/**
 * Positive-Truth Documentation Standard Audit (`scripts/doctor/docsStandardAudit.ts`).
 *
 * Enforced by Doctor Check [9]. Verifies 6 positive structural truths across repository
 * Markdown files with zero hardcoded negative ban lists:
 *  1. Explicit Documentation Manifest (`ALLOWED_REPO_DOCS`): every `.md` outside
 *     `docs/reference/` must be registered, and every registered doc must exist.
 *  2. Real Path Truth: every backticked repo file path must exist on disk.
 *  3. Real API Route Truth: every backticked `/api/...` route must be in `LIVE_API_ROUTES`.
 *  4. Real `npm run` Script Truth: every backticked `npm run <script>` must exist in `package.json`.
 *  5. Real Env Var Truth: every backticked env-style identifier must be declared in `.env.example`
 *     or belong to the runtime standard env allowlist.
 *  6. Conciseness Cap: every registered `.md` file must stay `<= 220` lines.
 */
import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';

export const ALLOWED_REPO_DOCS: ReadonlyArray<string> = [
  'README.md',
  'docs/ARCHITECTURE.md',
  'docs/APP_CONSTITUTION.md',
  'docs/DESIGN_STANDARD.md',
  'docs/STYLING_STANDARD.md',
  'docs/LAYOUT_STANDARD.md',
  'docs/PLATFORM_RUNTIME_STANDARD.md',
  'docs/CODE_ARCHITECTURE_STANDARD.md',
  'docs/TESTING_STANDARD.md',
  'docs/SECURITY_STANDARD.md',
  'docs/DEVELOPMENT_STANDARD.md',
  'AGENTS.md',
  'CONTRIBUTING.md',
  'GOVERNANCE.md',
  'SECURITY.md',
  '.github/PULL_REQUEST_TEMPLATE.md',
];

export const LIVE_API_ROUTES: ReadonlySet<string> = new Set([
  '/api/health',
  '/api/runtime/capabilities',
  '/api/rust/execute',
  '/api/rust/warm',
  '/api/chess/import',
  '/api/ai/coach',
]);

export const STANDARD_RUNTIME_ENV_VARS: ReadonlySet<string> = new Set([
  'NODE_ENV',
  'PATH',
  'E2E_BASE_URL',
  'E2E_PLAYWRIGHT_BROWSER',
  'CARGO_HOME',
]);

export const MAX_REPO_DOC_LINES = 220;

const BACKTICK_SPAN_RE = /`([^`\r\n]+)`/g;
const REPO_FILE_PATH_RE =
  /(?:^|[\s('"./])((?:src|server|worker|scripts|shared|supabase|docs|public|\.github)\/[A-Za-z0-9_./*-]+\.(?:ts|tsx|mjs|js|css|json|sql|md)|[A-Za-z0-9_.-]+\.rules)(?=$|[\s)'",:;?#])/g;
const API_ROUTE_RE =
  /(?:^|[\s('":]|(?:GET|POST|PUT|DELETE|PATCH|HEAD)\s+)(\/api\/[A-Za-z0-9_/*:.-]*)/g;
const NPM_RUN_RE = /\bnpm run ([A-Za-z0-9:_-]+)/g;
const ENV_DECL_RE = /^\s*#?\s*([A-Z][A-Z0-9_]*)\s*=/;
const ENV_TOKEN_RE =
  /\b([A-Z][A-Z0-9_]*_(?:API_KEY|KEY|SECRET|TOKEN|ENDPOINT|URL|PORT|EDITION|EXECUTION|ORIGIN|HOSTS))\b/g;

export interface DocsStandardAuditResult {
  issues: string[];
  registeredDocCount: number;
  unregisteredDocCount: number;
  checkedPathCount: number;
  checkedRouteCount: number;
  checkedScriptCount: number;
  checkedEnvCount: number;
  oversizedDocCount: number;
}

function isReferenceSpec(relPath: string): boolean {
  return relPath.startsWith('docs/reference/');
}

function loadLivePackageScripts(snapshot: RepoSnapshot): ReadonlySet<string> {
  const pkgFile = snapshot.getFile('package.json');
  if (!pkgFile) return new Set();
  const pkg = JSON.parse(pkgFile.content) as {
    scripts?: Record<string, string>;
  };
  return new Set(Object.keys(pkg.scripts ?? {}));
}

export function loadAllowedEnvVars(
  rootDir: string,
  snapshot?: RepoSnapshot
): ReadonlySet<string> {
  const snap = snapshot ?? createRepoSnapshot(rootDir);
  const allowed = new Set<string>(STANDARD_RUNTIME_ENV_VARS);
  const envExampleFile = snap.getFile('.env.example');
  if (envExampleFile) {
    for (const line of envExampleFile.lines) {
      const match = ENV_DECL_RE.exec(line);
      if (match) allowed.add(match[1]);
    }
  }
  return allowed;
}

function extractBacktickSpans(line: string): string[] {
  const spans: string[] = [];
  BACKTICK_SPAN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = BACKTICK_SPAN_RE.exec(line)) !== null) {
    spans.push(match[1]);
  }
  return spans;
}

function isWildcardOrPlaceholder(value: string): boolean {
  return value.includes('*') || value.includes('<') || value.includes('>') || value.includes('...');
}

function auditSingleDocTruths(
  snapshot: RepoSnapshot,
  relPath: string,
  liveScripts: ReadonlySet<string>,
  allowedEnvVars: ReadonlySet<string>,
  counters: DocsStandardAuditResult
): void {
  const file = snapshot.getFile(relPath);
  if (!file) return;
  const lines = file.lines;

  if (lines.length > MAX_REPO_DOC_LINES) {
    counters.oversizedDocCount += 1;
    counters.issues.push(
      `Doc conciseness cap exceeded in ${relPath}: ${lines.length} lines (max ${MAX_REPO_DOC_LINES}).`
    );
  }

  for (let idx = 0; idx < lines.length; idx += 1) {
    const lineNo = idx + 1;
    const spans = extractBacktickSpans(lines[idx]);

    for (const span of spans) {
      // 2. Real Path Truth
      REPO_FILE_PATH_RE.lastIndex = 0;
      let pathMatch: RegExpExecArray | null;
      while ((pathMatch = REPO_FILE_PATH_RE.exec(span)) !== null) {
        const rawCandidate = pathMatch[1].replace(/^\.\//, '');
        if (isWildcardOrPlaceholder(rawCandidate)) continue;
        counters.checkedPathCount += 1;
        if (!snapshot.hasFile(rawCandidate)) {
          counters.issues.push(
            `Missing repo path in ${relPath}:${lineNo}: \`${rawCandidate}\` does not exist on disk.`
          );
        }
      }

      // 3. Real API Route Truth
      API_ROUTE_RE.lastIndex = 0;
      let routeMatch: RegExpExecArray | null;
      while ((routeMatch = API_ROUTE_RE.exec(span)) !== null) {
        const rawRoute = routeMatch[1];
        if (isWildcardOrPlaceholder(rawRoute)) continue;
        const route = rawRoute.replace(/[.,;:!?)]+$/, '');
        counters.checkedRouteCount += 1;
        if (!LIVE_API_ROUTES.has(route)) {
          counters.issues.push(
            `Unknown API route in ${relPath}:${lineNo}: \`${route}\` is not in LIVE_API_ROUTES.`
          );
        }
      }

      // 4. Real npm run Script Truth
      NPM_RUN_RE.lastIndex = 0;
      let scriptMatch: RegExpExecArray | null;
      while ((scriptMatch = NPM_RUN_RE.exec(span)) !== null) {
        const scriptName = scriptMatch[1];
        counters.checkedScriptCount += 1;
        if (!liveScripts.has(scriptName)) {
          counters.issues.push(
            `Unknown npm script in ${relPath}:${lineNo}: \`npm run ${scriptName}\` is not declared in package.json.`
          );
        }
      }

      // 5. Real Env Var Truth
      ENV_TOKEN_RE.lastIndex = 0;
      let envMatch: RegExpExecArray | null;
      while ((envMatch = ENV_TOKEN_RE.exec(span)) !== null) {
        const envName = envMatch[1];
        counters.checkedEnvCount += 1;
        if (!allowedEnvVars.has(envName)) {
          counters.issues.push(
            `Unknown env var in ${relPath}:${lineNo}: \`${envName}\` is not declared in .env.example or runtime standards.`
          );
        }
      }
    }
  }
}

/**
 * Runs all 6 positive-truth documentation checks for Doctor Check [9].
 */
export function runDocsStandardAudit(
  rootDir: string,
  snapshot?: RepoSnapshot
): DocsStandardAuditResult {
  const snap = snapshot ?? createRepoSnapshot(rootDir);
  const result: DocsStandardAuditResult = {
    issues: [],
    registeredDocCount: 0,
    unregisteredDocCount: 0,
    checkedPathCount: 0,
    checkedRouteCount: 0,
    checkedScriptCount: 0,
    checkedEnvCount: 0,
    oversizedDocCount: 0,
  };

  const allowedSet = new Set(ALLOWED_REPO_DOCS);
  const discoveredDocs = snap
    .getRelPaths({ exts: ['.md'] })
    .filter((rel) => !isReferenceSpec(rel));

  // 1. Explicit Documentation Manifest
  for (const relPath of discoveredDocs) {
    if (!allowedSet.has(relPath)) {
      result.unregisteredDocCount += 1;
      result.issues.push(
        `Unregistered Markdown file "${relPath}" is not listed in ALLOWED_REPO_DOCS (docs/reference/*.md is excluded).`
      );
    }
  }

  const liveScripts = loadLivePackageScripts(snap);
  const allowedEnvVars = loadAllowedEnvVars(rootDir, snap);

  for (const relPath of ALLOWED_REPO_DOCS) {
    if (!snap.hasFile(relPath)) {
      result.issues.push(`Registered doc "${relPath}" from ALLOWED_REPO_DOCS is missing on disk.`);
      continue;
    }
    result.registeredDocCount += 1;
    auditSingleDocTruths(snap, relPath, liveScripts, allowedEnvVars, result);
  }

  return result;
}
