# Mastery Workbench — Platform & Runtime Standard

Rooted in `docs/APP_CONSTITUTION.md` (Articles VI, VII) and enforced by Doctor Check `[19]` (`scripts/doctor/platformRuntimeAudit.ts`). Every backend, edge worker, database migration, static asset header, and browser storage contract must satisfy these four laws.

---

## 1. `supabase/` SQL Migration Security Law

Every migration under `supabase/migrations/*.sql` is treated as production security infrastructure:

1. **Mandatory Row-Level Security (RLS)**: Every `create table` statement in the `public` schema must have a matching `alter table ... enable row level security` statement in the migrations corpus.
2. **Hardened `SECURITY DEFINER` Functions**: Every `security definer` function definition must explicitly lock its search path with `set search_path = ''` (or `set search_path = pg_catalog`) so privilege-escalated functions cannot be hijacked via schema shadowing.
3. **Explicit RLS + Table Grant Parity**: Every RLS policy for `anon` or `authenticated` must be paired with explicit table-level `grant` statements so Postgres never fails with `42501` permission denied, while internal schemas remain revoked from client roles.
4. **Zero Public PII Leaks**: Never expose personal email addresses in publicly readable tables; record opaque `updated_by_uid` values and gate governance writes behind `public.admin_roles`.

---

## 2. `public/` Edge Headers & Service Worker Integrity Law

Static delivery under `public/` must preserve browser security posture and prevent stale-asset cache poisoning:

1. **Security Header Baseline (`public/_headers`)**: `public/_headers` must exist and declare `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy` alongside the Content-Security-Policy derived from `shared/externalIntegrations.ts`.
2. **Cache-Poisoning Guard (`public/sw.js`)**: `public/sw.js` must exist and reject `text/html` responses for `/assets/` requests (evicting poisoned cache entries and returning `404` instead of caching SPA fallback HTML as JavaScript/CSS).
3. **Immutable vs. No-Cache Split**: Hashed bundles under `/assets/*` use immutable long-lived caching; `/index.html`, `/sw.js`, `/manifest.webmanifest`, and `/offline-manifest.json` use `no-cache`.

---

## 3. `worker/` & `server/` Route Surface Parity Law

Cloudflare Workers (`worker/index.ts`) and the local Express runtime (`server/routes/rustRoutes.ts`, `server/routes/runtimeRoute.ts`, `server.ts`) share one canonical HTTP API contract:

1. **Single Canonical Route Manifest**: Every literal `/api/...` route registered in `worker/index.ts` and `server/routes/*.ts` must belong to `LIVE_API_ROUTES` in `scripts/doctor/docsStandardAudit.ts` (`/api/health`, `/api/runtime/capabilities`, `/api/rust/execute`, `/api/rust/warm`, `/api/chess/import`).
2. **No Shadow or Undocumented Endpoints**: Adding a new backend endpoint requires registering it in `LIVE_API_ROUTES`, implementing parity across `worker/` and `server/`, and documenting it under Doctor Check `[9]`.
3. **Strict `worker/` Boundary Firewall**: Files under `worker/` execute in the Cloudflare Workers isolate runtime and must never import from `src/` or `server/`.
4. **Loopback & Same-Origin Guards**: Mutating Rust execution endpoints enforce same-origin checks and rate limiting in both edge and local runtimes.

---

## 4. Browser Storage Sovereignty

Client persistence remains local-first, auditable, and safe to evict selectively:

1. **Central Storage Registry (`src/utils/storageRegistry.ts`)**: Persisted `localStorage` and `sessionStorage` keys are cataloged by backend, category (`progress`, `preference`, `cache`, `governance`), and owner module in `src/utils/storageRegistry.ts`.
2. **Safe Cache Eviction**: Non-essential `cache` keys may be cleared by `clearNonEssentialStorageCaches()` without ever touching learner `progress` or `preference` keys.
3. **Versioned Migrations**: Any schema change to persisted learner snapshots must bump schema versions with deterministic merge/migration coverage in `src/utils/cloudSyncMerge.ts`.
