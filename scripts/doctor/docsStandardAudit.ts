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
import fs from 'node:fs';
import path from 'node:path';

export const ALLOWED_REPO_DOCS: ReadonlyArray<string> = [
  'README.md',
  'docs/ARCHITECTURE.md',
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
]);

export const STANDARD_RUNTIME_ENV_VARS: ReadonlySet<string> = new Set([
  'NODE_ENV',
  'PATH',
  'E2E_BASE_URL',
  'E2E_PLAYWRIGHT_BROWSER',
  'CARGO_HOME',
]);

export const MAX_REPO_DOC_LINES = 220;

const IGNORED_DIRS = new Set(['node_modules', 'dist', '.git']);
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

function toPosix(rootDir: string, fullPath: string): string {
  return path.relative(rootDir, fullPath).replace(/\\/g, '/');
}

function isReferenceSpec(relPath: string): boolean {
  return relPath.startsWith('docs/reference/');
}

function collectMarkdownFiles(rootDir: string): string[] {
  const results: string[] = [];
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        results.push(toPosix(rootDir, fullPath));
      }
    }
  };
  walk(rootDir);
  return results.sort((a, b) => a.localeCompare(b));
}

function loadLivePackageScripts(rootDir: string): ReadonlySet<string> {
  const pkgPath = path.join(rootDir, 'package.json');
  if (!fs.existsSync(pkgPath)) return new Set();
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
    scripts?: Record<string, string>;
  };
  return new Set(Object.keys(pkg.scripts ?? {}));
}

export function loadAllowedEnvVars(rootDir: string): ReadonlySet<string> {
  const allowed = new Set<string>(STANDARD_RUNTIME_ENV_VARS);
  const envExamplePath = path.join(rootDir, '.env.example');
  if (fs.existsSync(envExamplePath)) {
    const lines = fs.readFileSync(envExamplePath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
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
  rootDir: string,
  relPath: string,
  liveScripts: ReadonlySet<string>,
  allowedEnvVars: ReadonlySet<string>,
  counters: DocsStandardAuditResult
): void {
  const fullPath = path.join(rootDir, relPath);
  const content = fs.readFileSync(fullPath, 'utf8');
  const lines = content.split(/\r?\n/);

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
        if (!fs.existsSync(path.join(rootDir, rawCandidate))) {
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
export function runDocsStandardAudit(rootDir: string): DocsStandardAuditResult {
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
  const discoveredDocs = collectMarkdownFiles(rootDir).filter((rel) => !isReferenceSpec(rel));

  // 1. Explicit Documentation Manifest
  for (const relPath of discoveredDocs) {
    if (!allowedSet.has(relPath)) {
      result.unregisteredDocCount += 1;
      result.issues.push(
        `Unregistered Markdown file "${relPath}" is not listed in ALLOWED_REPO_DOCS (docs/reference/*.md is excluded).`
      );
    }
  }

  const liveScripts = loadLivePackageScripts(rootDir);
  const allowedEnvVars = loadAllowedEnvVars(rootDir);

  for (const relPath of ALLOWED_REPO_DOCS) {
    const fullPath = path.join(rootDir, relPath);
    if (!fs.existsSync(fullPath)) {
      result.issues.push(`Registered doc "${relPath}" from ALLOWED_REPO_DOCS is missing on disk.`);
      continue;
    }
    result.registeredDocCount += 1;
    auditSingleDocTruths(rootDir, relPath, liveScripts, allowedEnvVars, result);
  }

  return result;
}
