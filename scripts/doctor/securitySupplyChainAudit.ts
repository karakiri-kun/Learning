/**
 * Machine-Enforced Security & Supply-Chain Guards (`scripts/doctor/securitySupplyChainAudit.ts`).
 *
 * Enforces Laws 1–3 of `docs/SECURITY_STANDARD.md` under Doctor Check [4]:
 *  1. SSRF Outbound Host Allowlist Guard (`worker/` & `server/`)
 *  2. Client `VITE_*` Secret-Name Exposure Guard (`src/`)
 *  3. `dangerouslySetInnerHTML` KaTeX-Only Guard (`src/components/`)
 *  4. Permissive Production Dependency License Guard (`package.json` + `node_modules`)
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';

export const ALLOWED_BACKEND_UPSTREAM_HOSTS: ReadonlySet<string> = new Set([
  'play.rust-lang.org',
  'api.chess.com',
  'barlmjebqylivgtqsury.supabase.co',
  '127.0.0.1',
  'localhost',
]);

export const VERIFIED_KATEX_RENDERERS: ReadonlySet<string> = new Set([
  'src/components/math/MathFormula.tsx',
]);

const FORBIDDEN_VITE_SECRET_RE =
  /import\.meta\.env\.(VITE_[A-Z0-9_]*(?:SECRET|SERVICE_ROLE|PRIVATE_KEY|PASSWORD|ACCESS_TOKEN)[A-Z0-9_]*)\b/g;

const COPYLEFT_LICENSE_RE = /\b(?:AGPL|GPL)(?:[-+.\s0-9]|$)/i;

const FETCH_URL_LITERAL_RE = /\bfetch\s*\(\s*['"`](https?:\/\/[^'"`\s$]+)/g;
const FETCH_URL_ASSIGN_RE = /\b\w*url\w*\s*=\s*['"`](https?:\/\/[^'"`\s$]+)/gi;
const FETCH_DYNAMIC_REQ_RE = /\bfetch\s*\(\s*(?:req\.|request\.query|params\.|url\b)/g;

/**
 * 1. SSRF Outbound Host Allowlist Guard (`worker/` & `server/`).
 * Verifies every `https://` / `http://` literal passed to `fetch(...)` or assigned
 * to a `*url*` variable in files calling `fetch()` targets `ALLOWED_BACKEND_UPSTREAM_HOSTS`,
 * and flags dynamic `fetch(req.../url)` patterns that bypass explicit host allowlisting.
 */
export function auditBackendSsrfAllowlist(
  repoRoot: string,
  snapshot?: RepoSnapshot
): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const issues: string[] = [];
  const backendRels = snap.getRelPaths({
    dirs: ['worker', 'server'],
    exts: ['.ts'],
    includeTests: false,
  });

  for (const relPath of backendRels) {
    const stripped = snap.getStrippedContent(relPath);
    if (stripped === null) continue;

    // Check literal URLs passed directly to fetch()
    FETCH_URL_LITERAL_RE.lastIndex = 0;
    let urlMatch: RegExpExecArray | null;
    while ((urlMatch = FETCH_URL_LITERAL_RE.exec(stripped)) !== null) {
      const rawUrl = urlMatch[1];
      let host = '';
      try {
        host = new URL(rawUrl).hostname;
      } catch {
        issues.push(`SSRF guard: ${relPath} passes malformed URL "${rawUrl}" to fetch().`);
        continue;
      }
      if (!ALLOWED_BACKEND_UPSTREAM_HOSTS.has(host)) {
        issues.push(
          `SSRF guard: ${relPath} fetches non-allowlisted host "${host}" (${rawUrl}). Allowed hosts: ${[...ALLOWED_BACKEND_UPSTREAM_HOSTS].join(', ')}.`
        );
      }
    }

    // Check URL variable assignments in files that call fetch()
    if (/\bfetch\s*\(/.test(stripped)) {
      FETCH_URL_ASSIGN_RE.lastIndex = 0;
      let assignMatch: RegExpExecArray | null;
      while ((assignMatch = FETCH_URL_ASSIGN_RE.exec(stripped)) !== null) {
        const rawUrl = assignMatch[1];
        let host = '';
        try {
          host = new URL(rawUrl).hostname;
        } catch {
          continue;
        }
        if (!ALLOWED_BACKEND_UPSTREAM_HOSTS.has(host)) {
          issues.push(
            `SSRF guard: ${relPath} calls fetch() and constructs non-allowlisted upstream URL "${rawUrl}".`
          );
        }
      }
    }

    // Flag direct dynamic fetch(req.query... / fetch(url)) patterns
    FETCH_DYNAMIC_REQ_RE.lastIndex = 0;
    const dynMatch = FETCH_DYNAMIC_REQ_RE.exec(stripped);
    if (dynMatch) {
      issues.push(
        `SSRF guard: ${relPath} uses dynamic "${dynMatch[0]}" without a hardcoded allowlisted origin prefix.`
      );
    }
  }

  return issues;
}

/**
 * 2. Client `VITE_*` Secret-Name Exposure Guard (`src/`).
 * Bans `import.meta.env.VITE_*(SECRET|SERVICE_ROLE|PRIVATE_KEY|PASSWORD|ACCESS_TOKEN)`.
 */
export function auditClientViteSecretExposure(
  repoRoot: string,
  snapshot?: RepoSnapshot
): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const issues: string[] = [];
  const srcRels = snap.getRelPaths({ dir: 'src', exts: ['.ts', '.tsx'], includeTests: false });

  for (const relPath of srcRels) {
    const stripped = snap.getStrippedContent(relPath);
    if (stripped === null) continue;

    FORBIDDEN_VITE_SECRET_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = FORBIDDEN_VITE_SECRET_RE.exec(stripped)) !== null) {
      issues.push(
        `Client secret-leak guard: ${relPath} exposes forbidden secret env var "${match[1]}" via import.meta.env.`
      );
    }
  }

  return issues;
}

/**
 * 3. `dangerouslySetInnerHTML` KaTeX-Only Guard (`src/components/`).
 * Permits `dangerouslySetInnerHTML` only in verified KaTeX math renderers that import `katex`.
 */
export function auditDangerouslySetInnerHtmlKatexOnly(
  repoRoot: string,
  snapshot?: RepoSnapshot
): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const issues: string[] = [];
  const compRels = snap.getRelPaths({
    dir: 'src/components',
    exts: ['.ts', '.tsx'],
    includeTests: false,
  });

  for (const relPath of compRels) {
    const stripped = snap.getStrippedContent(relPath);
    if (stripped === null) continue;
    if (!stripped.includes('dangerouslySetInnerHTML')) continue;

    const importsKatex = /(?:from\s+|import\s*\(\s*)['"]katex['"]/.test(stripped);
    if (!VERIFIED_KATEX_RENDERERS.has(relPath) && !importsKatex) {
      issues.push(
        `XSS guard: ${relPath} uses dangerouslySetInnerHTML outside verified KaTeX math rendering components.`
      );
    }
  }

  return issues;
}

/**
 * 4. Permissive Production Dependency License Guard (`package.json` + `node_modules`).
 * Fails if any direct production dependency carries a GPL or AGPL copyleft license.
 */
export function auditPermissiveDependencyLicenses(
  repoRoot: string,
  snapshot?: RepoSnapshot
): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const pkgFile = snap.getFile('package.json');
  if (!pkgFile) return [];

  const nodeModulesDir = path.join(repoRoot, 'node_modules');
  if (!fs.existsSync(nodeModulesDir)) return [];

  const pkg = JSON.parse(pkgFile.content) as {
    dependencies?: Record<string, string>;
  };
  const issues: string[] = [];

  for (const depName of Object.keys(pkg.dependencies ?? {})) {
    const depPkgPath = path.join(nodeModulesDir, ...depName.split('/'), 'package.json');
    if (!fs.existsSync(depPkgPath)) continue;

    let depPkg: { license?: string | { type?: string }; licenses?: Array<{ type?: string }> };
    try {
      depPkg = JSON.parse(fs.readFileSync(depPkgPath, 'utf8'));
    } catch {
      continue;
    }

    const licenseText =
      typeof depPkg.license === 'string'
        ? depPkg.license
        : depPkg.license?.type ??
          (Array.isArray(depPkg.licenses)
            ? depPkg.licenses.map((l) => l.type ?? '').join(' OR ')
            : '');

    if (licenseText && COPYLEFT_LICENSE_RE.test(licenseText)) {
      issues.push(
        `License guard: production dependency "${depName}" carries copyleft license "${licenseText}". Only permissive licenses (MIT, Apache-2.0, BSD, ISC, 0BSD) are allowed in package.json dependencies.`
      );
    }
  }

  return issues;
}

/**
 * 5. Least-Privilege Google OAuth Scope Guard (`supabaseCloudAdapter.ts` & `supabaseRestPrimitives.ts`).
 * Enforces Law 5 §3: default Google Sign-In must not request sensitive `calendar.events` scope.
 */
export function auditLeastPrivilegeGoogleOAuth(
  repoRoot: string,
  snapshot?: RepoSnapshot
): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const issues: string[] = [];

  const adapter = snap.getStrippedContent('src/utils/storage/supabaseCloudAdapter.ts');
  if (adapter && /signInWithGoogleAccount[\s\S]*?includeCalendarScope\s*:\s*true/.test(adapter)) {
    issues.push(
      'OAuth least-privilege guard: src/utils/storage/supabaseCloudAdapter.ts passes includeCalendarScope: true in signInWithGoogleAccount().'
    );
  }

  const primitives = snap.getStrippedContent('src/utils/storage/supabaseRestPrimitives.ts');
  if (
    primitives &&
    /buildSupabaseGoogleOAuthUrl[\s\S]*?includeCalendarScope\s*!==\s*false/.test(primitives)
  ) {
    issues.push(
      'OAuth least-privilege guard: src/utils/storage/supabaseRestPrimitives.ts defaults includeCalendarScope to true (!== false) in buildSupabaseGoogleOAuthUrl().'
    );
  }

  return issues;
}

/**
 * Runs all Security & Supply-Chain guards for Doctor Check [4].
 */
export function runSecuritySupplyChainGuards(
  repoRoot: string,
  snapshot?: RepoSnapshot
): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  return [
    ...auditBackendSsrfAllowlist(repoRoot, snap),
    ...auditClientViteSecretExposure(repoRoot, snap),
    ...auditDangerouslySetInnerHtmlKatexOnly(repoRoot, snap),
    ...auditPermissiveDependencyLicenses(repoRoot, snap),
    ...auditLeastPrivilegeGoogleOAuth(repoRoot, snap),
  ];
}
