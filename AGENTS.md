# AGENTS.md — AI & Maintainer Engineering Contract

**Mastery Workbench** is an 8-course engineering, math, and scholarly reading platform (`Rust`, `IEEE Std 754-2019`, `Probability & Stochastics`, `Linear Algebra (VMLS)`, `Engineering Mathematics IA`, `Signals & Systems`, `Microprocessor Systems`, `German for Reading`).

Read this file before structural, curriculum, schema, or Supabase changes. Rules below are mechanically enforced by `npm run doctor` and `npm run verify`.

## 0. Constitutional Mandate (Read First)

1. **Supreme Charter**: Every AI agent and maintainer MUST read and abide by `docs/APP_CONSTITUTION.md` (Articles I–VII) before writing or modifying any code, UI, test, or doc.
2. **Full Standard Alignment (Zero Standardless Code)**: Every file and directory MUST comply with its governing Constitutional Standard (`docs/DESIGN_STANDARD.md`, `docs/STYLING_STANDARD.md`, `docs/LAYOUT_STANDARD.md`, `docs/PLATFORM_RUNTIME_STANDARD.md`, `docs/CODE_ARCHITECTURE_STANDARD.md`, `docs/TESTING_STANDARD.md`, `docs/SECURITY_STANDARD.md`). Any new code directory, standard doc, or persisted browser storage key MUST be registered and covered by automated tests.
3. **Zero Silent Bypass**: Never weaken a Doctor Check, raise a `0` ratchet ceiling, add `.skip`/`.only`/`.todo` test bypasses, or ship UI/layout changes outside the Constitution.
4. **Mandatory Root-Cause Triage**: Before fixing any bug, visual defect, runtime failure, or UX flaw, explicitly classify it as **(a) Constitutional gap**, **(b) Standard / Law gap**, **(c) Enforcement gap**, or **(d) Mundane implementation oversight** (Law and Enforcement are sound; straightforward coding/integration mistake). Fix the root layer first — never patch symptoms blindly.

## 1. Architecture & Hard Boundaries

Governed by `docs/CODE_ARCHITECTURE_STANDARD.md` and `docs/PLATFORM_RUNTIME_STANDARD.md`:

- **`src/`** — Browser-only React + TypeScript client. Never import `server/` or Node built-ins (`node:*`, `fs`, `path`).
- **`worker/`** — Cloudflare Workers edge runtime (`worker/index.ts`, `worker/rustHandler.ts`).
- **`server/`** — Express local dev & E2E proxy (`server/routes/rustRoutes.ts`, `server/routes/runtimeRoute.ts`). Never import `src/`.
- **`shared/`** — Pure, browser-safe contracts (`shared/externalIntegrations.ts`, `shared/offlineFallbacks.ts`).
- **`scripts/`** — Node CLI tooling (`scripts/curriculum-doctor.mjs`, `scripts/doctor/`, `scripts/run-tests.mjs`, `scripts/evolve.mjs`).
- **500-Line Ceiling**: Every non-data, non-test `.ts`/`.tsx`/`.mjs` file MUST stay `<= 500` lines (`LEGACY_LINE_CEILINGS = {}`).
- **Lazy SDK Quarantine**: Heavy optional client modules stay dynamically loaded via `createLazyModuleLoader` and registered in `shared/externalIntegrations.ts`.
- **CSP Origin Registry**: Every external `https://` origin used in `src/` MUST be registered in `shared/externalIntegrations.ts` with zero production wildcards.

## 2. Mandatory Playbooks

### A. Adding Course Content or a New Course
1. **Catalog & Bank**: Register/update the course in `src/data/courseCatalog.ts` and partition items in `src/data/unifiedProblemBankDb.ts` (zero cross-course leaks).
2. **Planner Parity**: Match planner modules/units in `src/data/courseCatalog.ts` and `src/utils/planner/coursePlannerAdapter.ts` 1-to-1.
3. **Verifiers & KaTeX**: Rust tasks require deterministic verifiers (`src/utils/verifiers/`) and unsolved starters; Math courses require curated KaTeX overrides (`src/utils/math/mathExpressionLatex.ts`).
4. **Release Manifest**: Update `COURSE_RELEASE_MANIFEST[courseId]` (`contentRevision`, `releaseSnapshot`, `versionTag`, `highlights`), bump `WORKBENCH_APP_VERSION` in `src/utils/governance/releaseManifest.ts` together with `package.json`, and prepend `RELEASE_CHANGELOG`.
5. **Cloud Allowlists**: Add any new `CourseId` to `src/types/course.ts` and verify `supabase/migrations/` constraints accept it.

### B. Changing LocalStorage or Supabase Schemas
1. Bump `CURRICULUM_VERSION` / `WORKBENCH_SCHEMA_VERSION` or `CLOUD_SCHEMA_VERSION` with a deterministic migration in `src/utils/cloudSyncMerge.ts` (and cover it in `src/utils/curriculumMigration.test.ts`).
2. Add a numbered SQL migration under `supabase/migrations/` and keep `supabase-public-config.json` valid.
3. **Privacy & RLS Invariants**: Never store personal email PII in publicly readable tables (use opaque `updated_by_uid`). Gate governance writes behind `public.admin_roles` with RLS enabled.
4. **RLS + Table Grant Parity**: Pair every RLS policy for `anon`/`authenticated` with explicit table-level `grant` statements (prevents PostgreSQL `42501`).

### C. Runtime Meta-Governance Console
- Normal learners see zero governance chrome unless a maintenance banner or update notice is active.
- Maintainers open it via the Account menu, `Ctrl+Shift+G`, or `?governance=1`.
- Never weaken core Rust protection in `src/utils/governance/governancePolicy.ts`.

### D. CI, Browser E2E & UI Ergonomics
- **Branch Protection Name**: Keep the `verify` job `name:` in `.github/workflows/ci-quality-gate.yml` synced with GitHub branch protection rules on `main`.
- **Parallel CI Topology**: Keep static/unit `verify` and `browser-e2e` jobs parallel.
- **E2E Selectors**: Query dynamic IDs via `el.getAttribute('data-testid')` rather than string-concatenated literal selectors.
- **Zero Console Errors in E2E**: Fix underlying issues; never silence real errors. On Windows, `E2E_PLAYWRIGHT_BROWSER=chrome` may be used locally.
- **Right-Pinned Action Bars**: Give variable-length text `flex-1 min-w-0` and forward CTAs `shrink-0 self-end sm:self-center` (or `ml-auto`).

## 3. Executable Engineering Standards

Every `### ... Standard` section below MUST declare `Enforced by: Doctor Check [N]` pointing to a live check in `scripts/curriculum-doctor.mjs`.

### Documentation Standard
Enforced by: Doctor Check [9]
Repository Markdown files must be registered in `ALLOWED_REPO_DOCS`, stay `<= 220` lines, and reference only real disk paths, `LIVE_API_ROUTES`, `package.json` scripts, and declared env vars (`scripts/doctor/docsStandardAudit.ts`, `scripts/doctor/readmeFreshnessAudit.ts`). `README.md` `AUTO-SYNC:STATS` stays synced dynamically across all active courses.

### Pedagogy Standard
Enforced by: Doctor Check [14]
Teach one concept per visual stage using a single running anchor and the 5-phase spine: concrete visual and causal mechanism ("Why Before Rule") first, zero undefined jargon, prerequisite parity before practice, and a mandatory `assembly-pipeline` synthesis stage with faded completion check.

### Ground-Truth Oracle Standard
Enforced by: Doctor Check [15]
Every `compilerVerified: true` Rust outcome must be backed by live `rustc` execution (`npm run test:rustc-oracle`, using `std::hint::black_box` for runtime panics) across all 7 Rust banks in CI (`scripts/doctor/rustcTruthOracle.ts`). Hardware-computable IEEE 754 answers are independently verified by `src/utils/math/ieee754HardwareOracle.test.ts`.

### Testing Standard
Enforced by: Doctor Check [16] — Canonical Law: `docs/TESTING_STANDARD.md`

### Styling Standard
Enforced by: Doctor Check [17] — Canonical Law: `docs/STYLING_STANDARD.md`

### Product Design Standard
Enforced by: Doctor Check [18] — Canonical Law: `docs/DESIGN_STANDARD.md` & `docs/LAYOUT_STANDARD.md`

### Platform & Runtime Standard
Enforced by: Doctor Check [19] — Canonical Law: `docs/PLATFORM_RUNTIME_STANDARD.md` & `docs/CODE_ARCHITECTURE_STANDARD.md`

### Security Standard
Enforced by: Doctor Check [4] — Canonical Law: `docs/SECURITY_STANDARD.md`

## 4. Version Control & Verification Gate

- Keep work committed cleanly (`npm run autosave:once` or explicit `git commit`) and prune merged local branches (`npm run git:prune`); Doctor Check `[11]` enforces git hygiene.
- Production deploys to Cloudflare Workers Static Assets (`wrangler.jsonc`).
- Run before completing any task:

```bash
npm run doctor -- --sync-readme
npm run doctor
npm test
npm run lint
npm run build
npm run evolve -- --check
npm run verify -- --skip-e2e
```
