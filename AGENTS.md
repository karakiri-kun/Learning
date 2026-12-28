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

Governs repository Markdown truth and conciseness (`scripts/doctor/docsStandardAudit.ts` + `scripts/doctor/readmeFreshnessAudit.ts`):
1. **Explicit Manifest**: Every `.md` outside `docs/reference/` must be registered in `ALLOWED_REPO_DOCS`.
2. **Real Path Truth**: Every backticked repo file path must exist on disk (skipping wildcards/placeholders).
3. **Real API Route Truth**: Every backticked `/api/...` route must belong to `LIVE_API_ROUTES`.
4. **Real Script Truth**: Every backticked `npm run <script>` must exist in `package.json`.
5. **Real Env Var Truth**: Every backticked env var must be declared in `.env.example` or standard runtime defaults (`NODE_ENV`, `PATH`, `E2E_BASE_URL`, `E2E_PLAYWRIGHT_BROWSER`, `CARGO_HOME`).
6. **Conciseness Cap**: Every registered `.md` stays `<= 220` lines, and `README.md` `AUTO-SYNC:STATS` stays synced dynamically across all active courses.

### Pedagogy Standard

Enforced by: Doctor Check [14]

1. **One concept per visual stage** — concrete visual first, formal symbols last.
2. **Zero undefined jargon** in introductory headlines, subtitles, or mission prompts.
3. **Practice prerequisite parity** — demonstrate every tested term/formula beforehand.
4. **Causal mechanism ("Why Before Rule")** — show the failure/problem before stating conventions.
5. **Visual continuity & coordinate truth** — preserve prior physical visuals and proportional axes.
6. **5-Phase Spine**: single running anchor, zero mid-topic detours, one concept taught once, mandatory `assembly-pipeline` synthesis stage, formula-to-assembly traceability, and faded completion check before Practice.

### Ground-Truth Oracle Standard

Enforced by: Doctor Check [15]

1. **No unverified `compilerVerified: true`**: Compiler outcomes, error codes, fault lines, and expected stdout must be backed by live `rustc` execution (`scripts/doctor/rustcTruthOracle.ts`).
2. **All 7 Rust banks gated in CI**: `npm run test:rustc-oracle` compiles and executes `MASTERY_PREDICT_BANK`, `CURATED_VERDICT_BLITZ`, `CURATED_EXACT_RECALL`, `CURATED_SPOT_FAULT`, `CURATED_EXPLAIN_WHY`, `CURATED_BUG_SURGERY`, and `DEFAULT_LESSONS` (including all 14 `Fix the Error` `miniTasks`) inside the Rust-toolchain CI job in `.github/workflows/ci-quality-gate.yml`.
3. **Runtime-panic tests use `std::hint::black_box`**: Hide runtime inputs from MIR constant folding so `rustc` compiles and panics at runtime instead of failing compile-time `unconditional_panic`.
4. **Hardware IEEE 754 oracle**: `src/utils/math/ieee754HardwareOracle.test.ts` independently verifies hardware-computable `IEEE754_COURSE_SPEC` answers with `Float32Array`, `Float64Array`, `DataView`, `Math.fround`, and `BigInt`.
5. **Honest oracle separation**: Keep executable compiler and hardware oracles distinct from curated static fixtures and deterministic unit checks.

### Testing Standard

Enforced by: Doctor Check [16]

Governs automated verification, 1-to-1 standard-to-test coverage, and zero-bypass test integrity (`docs/TESTING_STANDARD.md` + `scripts/doctor/testSuiteAudit.ts`):
1. **Auto-discovery** via `scripts/run-tests.mjs` (`*.test.{ts,tsx,mjs}` under `src/`, `server/`, `worker/`, `shared/`, `scripts/`).
2. **1-to-1 Standard Coverage**: Every `docs/*_STANDARD.md` maps to verified test file(s) in `STANDARD_TEST_COVERAGE_MANIFEST`.
3. **Zero-Bypass Integrity & Size Cap**: `0` `.skip`/`.only`/`.todo` bypasses, `0` assertion-free test files, and strict `<= 600`-line ceiling (`LEGACY_OVERSIZED_TEST_ALLOWLIST` is empty).
4. **Public-contract assertions** via `node:test` + `node:assert/strict`, positive dependency hygiene, and stale env/route detection.

### Styling Standard

Enforced by: Doctor Check [17]

Governs visual tokens, typography, radii, and primitive composition (`docs/STYLING_STANDARD.md` + `scripts/doctor/stylingAudit.ts`):
1. **Canvas Token Sync**: `--surface-canvas` in `src/index.css` matches `index.html` theme color and body background.
2. **Zero Legacy `[var(--...)]` Syntax**: Use `@theme` utilities instead of arbitrary `[var(--...)]` tokens.
3. **UI Hex, Palette & Scale Ratchets**: Non-viz components follow `docs/STYLING_STANDARD.md` semantic tokens, canonical type/radius scales, and shared primitives.

### Product Design Standard

Enforced by: Doctor Check [18]

Governs learner comprehension, interaction honesty, layout geometry, and executable standards (`docs/APP_CONSTITUTION.md`, `docs/DESIGN_STANDARD.md`, `docs/LAYOUT_STANDARD.md`, and `scripts/doctor/productDesignAudit.ts`):
1. **App Constitution (Articles I–VII) & Binding Standards**: All 7 Articles in `docs/APP_CONSTITUTION.md` plus every `docs/*_STANDARD.md` are bidirectionally bound and machine-checked.
2. **Every Element Earns Its Pixels**: No decorative status boxes or redundant chrome.
3. **Affordance Honesty**: No non-interactive `<div>`/`<span>` with `cursor-pointer` lacking `onClick` or interactive `role=`.
4. **Copy-to-State Coherence**: Zero dangling meta-references or brittle directional layout copy.
5. **Primary-CTA Discipline**: `<= 2` `tactile-primary` usages per component file.
6. **Executable-Standard Binding**: Every standard section binds to a real check in `scripts/curriculum-doctor.mjs`.

### Platform & Runtime Standard

Enforced by: Doctor Check [19]

Governs backend, edge, database, static delivery, and full-codebase standard coverage (`docs/PLATFORM_RUNTIME_STANDARD.md`, `docs/CODE_ARCHITECTURE_STANDARD.md`, and `scripts/doctor/platformRuntimeAudit.ts`):
1. **100% Directory-to-Standard Coverage**: Every `src/*` subdirectory and top-level code directory (`server/`, `worker/`, `shared/`, `scripts/`, `supabase/`, `public/`) is mapped in `CODE_COVERAGE_MANIFEST` to a registered Standard doc and live Doctor Check.
2. **SQL Migration Security**: Every `public` table in `supabase/migrations/*.sql` enables RLS; every `security definer` function locks `search_path = ''`.
3. **Edge Headers & SW Guard**: `public/_headers` declares `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy`; `public/sw.js` blocks `/assets/` `text/html` cache poisoning.
4. **Route Parity & `worker/` Firewall**: Every `/api/...` route in `worker/index.ts` and `server/routes/*.ts` belongs to `LIVE_API_ROUTES`; `worker/` never imports `src/` or `server/`.
5. **Storage Key Sovereignty**: Every persisted browser storage key in `src/` MUST be registered in `src/utils/storageRegistry.ts`.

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
