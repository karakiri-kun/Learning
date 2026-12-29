# Security Standard

Rooted in `docs/APP_CONSTITUTION.md` (Articles VI & VII) and enforced by Doctor Checks `[4]`, `[6]`, `[16]`, and `[19]`. Every backend proxy, client component, dependency, edge header, and database migration must satisfy these five Laws.

---

## Law 1 — Zero-Trust Input & SSRF Host Allowlist

Backend proxies in `worker/` and `server/` must never act as open HTTP relays.

1. **Allowlisted Upstream Hosts**: Outbound `fetch()` calls in `worker/` and `server/` may only target explicitly allowlisted hosts (`play.rust-lang.org`, `api.chess.com`, `barlmjebqylivgtqsury.supabase.co` strictly for `/auth/v1/user` JWT verification in the edge AI coach handler, or loopback `127.0.0.1` / `localhost` for local development) using hardcoded origin prefixes.
2. **No Arbitrary User URLs**: Never pass raw user-supplied URLs or request objects directly into `fetch()`. Validate dynamic archive/resource URLs against a strict hardcoded `https://` origin prefix before fetching.
3. **Parameter Validation**: Validate all user parameters (usernames, identifiers, bounds) with strict allowlist regexes and safe encoding (`encodeURIComponent`) before constructing upstream paths.
4. **Enforcement**: Doctor Check `[4]` (`scripts/doctor/securitySupplyChainAudit.ts`).

---

## Law 2 — Client XSS, Eval & Secret-Leak Prohibition

Browser code in `src/` must prevent code injection and credential leakage into client bundles.

1. **No Dynamic Code Execution**: `eval()`, `new Function()`, and raw `innerHTML` mutations are prohibited in production client code.
2. **KaTeX-Only `dangerouslySetInnerHTML`**: `dangerouslySetInnerHTML` in `src/components/` is permitted exclusively inside verified KaTeX math rendering components that import `katex` (currently `src/components/math/MathFormula.tsx`). All other formatted text must use safe React renderers such as `src/components/InlineFormattedText.tsx`.
3. **No Secret Names in `VITE_*` Env Vars**: Client-exposed `import.meta.env.VITE_*` identifiers must never carry secret-bearing suffixes (secret, service-role, private-key, password, or access-token). Only public publishable configuration is permitted on the client.
4. **Enforcement**: Doctor Check `[4]` (`scripts/doctor/securitySupplyChainAudit.ts`).

---

## Law 3 — Permissive Supply-Chain & License Hygiene

Production dependencies shipped to learners must remain permissively licensed and auditable.

1. **Permissive Production Licenses**: Direct dependencies in `package.json` (`dependencies`) must carry permissive licenses (`MIT`, `Apache-2.0`, `BSD`, `ISC`, `0BSD`).
2. **Zero Copyleft Contamination**: No `GPL` or `AGPL` copyleft package may enter `package.json` `dependencies` without explicit Constitutional review and amendment.
3. **Lazy SDK Quarantine**: Heavy optional SDKs remain dynamically loaded and quarantined from the eager entry bundle via `shared/externalIntegrations.ts`.
4. **Enforcement**: Doctor Check `[4]` (`scripts/doctor/securitySupplyChainAudit.ts`), Doctor Check `[6]` (`scripts/doctor/securityAndBoundaryAudits.ts`), and Doctor Check `[16]` (`scripts/doctor/testSuiteAudit.ts`).

---

## Law 4 — CSP, Transport & Edge Header Integrity

Delivery layers must defend against clickjacking, MIME sniffing, script injection, and cache poisoning.

1. **Zero-Wildcard CSP**: Production Content Security Policy is derived from `shared/externalIntegrations.ts`, contains zero wildcards (`*`), and stays strictly synced between `server/middleware/security.ts` and `public/_headers`. `script-src` permits `'wasm-unsafe-eval'` (never `'unsafe-eval'`) strictly for WebAssembly execution, and Hugging Face weight-delivery origins are explicitly allowlisted with zero wildcards.
2. **Hardened Transport & Security Headers**: `public/_headers` enforces HSTS (`max-age=31536000; includeSubDomains`), `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy`.
3. **Mutating Route Guards**: Mutating API routes (`/api/rust/execute`, `/api/rust/warm`, `/api/chess/import`, `/api/ai/coach`) enforce same-origin and rate-limit guards in the runtime middleware.
4. **Service Worker Cache Integrity**: `public/sw.js` rejects `text/html` responses under `/assets/` to prevent cache poisoning during deployments.
5. **Enforcement**: Doctor Check `[4]` and `[5]` (`scripts/doctor/securityAndBoundaryAudits.ts`) plus Doctor Check `[19]` (`scripts/doctor/platformRuntimeAudit.ts`).

---

## Law 5 — Database RLS & Zero Public PII

Cloud persistence and authentication must enforce least-privilege access at the database boundary (cross-reference `docs/PLATFORM_RUNTIME_STANDARD.md`).

1. **Mandatory RLS & Explicit Grants**: Every `public` table in `supabase/migrations/` enables Row Level Security (`enable row level security`) paired with explicit table-level `grant` statements for `anon`/`authenticated`.
2. **Locked `SECURITY DEFINER` Search Paths**: Every `SECURITY DEFINER` function locks `set search_path = ''` to prevent search-path hijacking.
3. **OAuth 2.0 PKCE, Least-Privilege Scopes & Zero Public Email PII**: Client authentication uses PKCE; default Google Sign-In (`src/utils/storage/supabaseCloudAdapter.ts`) must request only standard non-sensitive identity scopes (`includeCalendarScope: false` / never requesting `calendar.events` at initial login) and must surface OAuth callback `?error=` failures cleanly. Publicly readable tables never store personal email PII (use opaque user IDs instead).
4. **Enforcement**: Doctor Check `[19]` (`scripts/doctor/platformRuntimeAudit.ts`) and `src/utils/storage/supabaseRlsMigrations.test.ts`.

---

## Verification Matrix

| Law | Primary Guard | Automated Verification |
| --- | --- | --- |
| Law 1 — SSRF Host Allowlist | Doctor Check `[4]` | `scripts/doctor/securityGuards.test.ts` |
| Law 2 — XSS & `VITE_*` Secrets | Doctor Check `[4]` | `scripts/doctor/securityGuards.test.ts` |
| Law 3 — Permissive Licenses | Doctor Check `[4]`, `[6]`, `[16]` | `scripts/doctor/securityGuards.test.ts` |
| Law 4 — CSP & Edge Headers | Doctor Check `[4]`, `[5]`, `[19]` | `scripts/doctor/platformRuntimeAudit.test.ts` |
| Law 5 — RLS & Zero Public PII | Doctor Check `[19]` | `src/utils/storage/supabaseRlsMigrations.test.ts` |
