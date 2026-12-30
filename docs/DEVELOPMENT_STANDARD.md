# Mastery Workbench — Development Standard

Rooted in `docs/APP_CONSTITUTION.md` (Articles VI and VII). This standard defines the repository's executable development, documentation, release, pedagogy, oracle, and E2E workflows. Enforced by Doctor Check `[9]`, `[11]`, `[12]`, `[14]`, and `[15]`.

---

## 1. Documentation Truth & Conciseness (Doctor Check `[9]`)

Enforced by `scripts/doctor/docsStandardAudit.ts` and `scripts/doctor/readmeFreshnessAudit.ts`.

1. **Manifest Registration**: Every Markdown file outside `docs/reference/` must be registered in `ALLOWED_REPO_DOCS` inside `scripts/doctor/docsStandardAudit.ts`.
2. **Conciseness Cap**: Every registered `.md` file must stay `<= 220` lines.
3. **Real Reference Truth**: Every backticked repo file path must exist on disk; every backticked `/api/...` route must be listed in `LIVE_API_ROUTES`; every backticked `npm run` script must exist in `package.json`; and every backticked environment variable must be declared in `.env.example` or runtime standards.
4. **Live Stats Sync**: Keep `README.md` `AUTO-SYNC:STATS` synchronized across all active courses via `npm run doctor -- --sync-readme`.

---

## 2. Git, CI & Release Manifest Hygiene (Doctor Checks `[11]` & `[12]`)

Enforced by `scripts/doctor/gitHygieneAudit.ts` and `scripts/doctor/governanceAudit.ts`.

1. **Clean Commits & Branches**: Commit work cleanly on feature branches and prune merged local branches with `npm run git:prune`.
2. **Release Manifest Parity**: Whenever curriculum content or version changes, update `COURSE_RELEASE_MANIFEST` (`contentRevision`, `releaseSnapshot`, `versionTag`, `highlights`), bump `WORKBENCH_APP_VERSION` in `src/utils/governance/releaseManifest.ts` together with `package.json`, and prepend `RELEASE_CHANGELOG`.
3. **Schema & Migration Discipline**: Add numbered SQL migrations under `supabase/migrations/` and maintain deterministic local/cloud migrations in `src/utils/cloudSyncMerge.ts`. Keep `supabase-public-config.json` valid, never expose personal email PII in public tables, and pair RLS policies with explicit table-level `grant` statements.
4. **CI Branch Protection Integrity**: Preserve the `verify` job name in `.github/workflows/ci-quality-gate.yml` so GitHub branch protection rules on `main` stay valid, and keep `verify` and `browser-e2e` jobs parallel.

---

## 3. Pedagogy & Course Authoring (Doctor Check `[14]`)

Enforced by `scripts/curriculum-doctor.mjs` and `src/utils/governance/runtimeIntegrityAudit.ts`.

1. **One Concept per Visual Stage**: Teach one concept per visual stage using a single running anchor and the 5-phase spine: concrete visual and causal mechanism ("Why Before Rule") first, zero undefined jargon, prerequisite parity before practice, and a mandatory `assembly-pipeline` synthesis stage with faded completion check.
2. **Catalog, Bank & Planner Parity**: Register courses in `src/data/courseCatalog.ts`, partition items in `src/data/unifiedProblemBankDb.ts` with zero cross-course leaks, and match planner modules/units 1-to-1 in `src/utils/planner/coursePlannerAdapter.ts`.
3. **Verifiers & KaTeX**: Rust tasks require deterministic verifiers under `src/utils/verifiers/` and unsolved starters; math courses require curated KaTeX overrides in `src/utils/math/mathExpressionLatex.ts`.

---

## 4. Ground-Truth Oracles (Doctor Check `[15]`)

Enforced by `scripts/doctor/rustcTruthOracle.ts` and `src/utils/math/ieee754HardwareOracle.test.ts`.

1. **Live `rustc` Backing**: Every `compilerVerified: true` Rust outcome must be backed by live `rustc` execution via `npm run test:rustc-oracle` (using `std::hint::black_box` for runtime panics) across all 7 Rust banks in CI.
2. **Hardware IEEE 754 Verification**: Hardware-computable IEEE 754 answers must be independently verified by `src/utils/math/ieee754HardwareOracle.test.ts`.

---

## 5. Browser E2E & Runtime Governance Hygiene

1. **Dynamic Selector Discipline**: Query dynamic IDs in E2E tests via `data-testid` attributes rather than brittle string-concatenated literal selectors.
2. **Zero Console Errors**: Fix underlying runtime errors in E2E runs; never silence real errors. On Windows, `E2E_PLAYWRIGHT_BROWSER=chrome` may be used locally.
3. **Hidden Meta-Governance Chrome**: Normal learners see zero governance chrome unless a maintenance banner or update notice is active. Maintainers access it via the Account menu, `Ctrl+Shift+G`, or `?governance=1`.
4. **Core Protection**: Never weaken core Rust protection in `src/utils/governance/governancePolicy.ts`.
5. **Universal E2E Surface Parity**: Every registered top-level course (`src/data/courseCatalog.ts`) and every registered interactive lab (`src/utils/labRegistry.ts`) MUST have an E2E interactive journey wired into `scripts/e2e-workbench.mjs` (verifying mount, zero console errors, cold-start primary action, and post-action state stability), enforced mechanically by Doctor Check `[18]`.

---

## 6. Legal Gaps & Enforcement Gaps (Zero-Mundane-Gap Law)

1. **No Mundane Oversight Excuse**: Every user-facing defect exposes either a **Legal Gap** or an **Enforcement Gap** — never patch symptoms blindly.
2. **Legal Gap** (`(a)` Constitutional or `(b)` Standard gap): A defect that is legal under current Standards MUST be closed by amending the governing `docs/*_STANDARD.md` (or `docs/APP_CONSTITUTION.md`) in the same PR.
3. **Enforcement Gap** (`(c)`): A defect that violated an existing Standard yet passed CI MUST be closed by adding a Doctor Check or negative-proof test alongside the fix.
4. **General Law → Repo-Wide Enforcement**:
   - Laws in `docs/*_STANDARD.md` must be stated as general, domain-agnostic principles (concrete surfaces cited only as examples).
   - Doctor Checks (`scripts/doctor/`) must enforce Laws **repo-wide** across `src/`, `worker/`, `server/`, and `supabase/` by pattern/role (with explicit legacy ratchets where needed) — never hardcoding single-feature filenames or literal English heading strings when a Law is general.
   - Domain-specific behavioral assertions (e.g. specific chess opening rules or course prompt contracts) belong in domain `*.test.ts` unit tests.
5. **Cold-Start & Input-Sufficiency Gate**:
   - Before shipping any analytics or AI diagnostic surface, verify what data is actually populated on the default cold-start user path without optional manual steps (never assume optional enrichment feeds are populated just because their TypeScript prop exists).
   - Unit tests for diagnostic prompts MUST include a cold-start case with empty optional feeds (`[]`) proving the default pipeline still supplies verified primary evidence.
