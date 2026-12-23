# AGENTS.md — AI & Maintainer Engineering Contract

This repository (**Mastery Workbench**) is a multi-course engineering & math learning platform (`Rust`, `IEEE Std 754-2019`, `Probability & Stochastics`, `Linear Algebra`, `Signals & Systems`, `Engineering Mathematics`, and `Microprocessor Systems`).

Read this file before making structural, curriculum, schema, or Supabase changes. Most rules below are mechanically enforced by `npm run doctor` and `npm run verify`.

---

## 1. Repository Architecture & Hard Boundaries

- **`src/`** — Browser-only React + TypeScript client. **Never** import from `server/` or Node built-ins (`node:*`, `fs`, `path`, etc.).
- **`server/`** — Express proxy & AI/Rust execution server. **Never** import from `src/`; share domain code exclusively via `shared/`.
- **`shared/`** — Pure, browser-safe contracts shared by client and server (`shared/externalIntegrations.ts`, `shared/offlineFallbacks.ts`).
- **`scripts/`** — Node CLI tooling (`curriculum-doctor.mjs`, `integrationDoctor.ts`, `doctor/*`, `verify-all.mjs`, `evolve.mjs`).
- **500-Line Modularity Ceiling:** Every non-data, non-test `.ts`/`.tsx` file in `src/`, `server/`, `shared/`, and `scripts/` MUST stay `<= 500` lines (`LEGACY_LINE_CEILINGS = {}`). Split large features into focused modules.
- **Lazy SDK Quarantine:** Heavy optional client modules (`googleCalendarClient.ts`) MUST remain dynamically loaded via `createLazyModuleLoader` and registered in `shared/externalIntegrations.ts` (`LAZY_QUARANTINED_MODULES`). Never statically import them on the initial app load path.
- **CSP Origin Registry:** Any new external `https://` origin referenced in `src/` MUST be registered in `shared/externalIntegrations.ts` with zero production wildcards.
- **Clean `public/`:** Never leave unreferenced screenshots or scratch files in `public/` (`public/assets/aistudio` is forbidden by tests).

---

## 2. Mandatory Playbooks

### A. Adding Course Content, Lecture Weeks, or a New Course
Whenever you add lessons, modules, problems, traps, or activate a planned course (`linear-algebra`):
1. **Catalog & Problem Bank:** Register/update the course in `src/data/courseCatalog.ts` and partition its items in `src/data/unifiedProblemBankDb.ts` (zero cross-course ID leaks or duplicates).
2. **Study Planner Parity:** Ensure planner modules/units in `src/data/courseCatalog.ts` and `src/utils/planner/coursePlannerAdapter.ts` match the curriculum 1-to-1.
3. **Verifiers / Math KaTeX:**
   - For Rust/IEEE lessons: every `miniTask` needs a deterministic verifier in `src/utils/verifiers/` and non-pre-solved `starterCode`; every KC needs offline-solvable drills & Predict items.
   - For Math courses: every formula and worked problem MUST have a curated KaTeX override in `src/utils/math/mathExpressionLatex.ts`.
4. **Release Manifest & Changelog (Enforced by `npm run doctor`):**
   - Update `COURSE_RELEASE_MANIFEST[courseId]` in `src/utils/governance/releaseManifest.ts`: bump `contentRevision`, update `releaseSnapshot` (`unitCount`, `curatedItemCount`), `versionTag`, and `highlights`.
   - Bump `WORKBENCH_APP_VERSION` in `src/utils/governance/releaseManifest.ts` AND `"version"` in `package.json` together.
   - Prepend a matching entry for the new version in `RELEASE_CHANGELOG` (`src/utils/governance/releaseManifest.ts`).
5. **Cloud Course Allowlists:** If adding a brand-new `CourseId`, add it to `CourseId` (`src/types/course.ts`) and ensure any Supabase schema constraints in `supabase/migrations/*.sql` accept the new course ID.

### B. Changing LocalStorage or Supabase Schemas
1. Bump `CURRICULUM_VERSION` / `WORKBENCH_SCHEMA_VERSION` or `CLOUD_SCHEMA_VERSION` when introducing breaking persistence changes and provide a deterministic migration in `src/utils/curriculumMigration.ts` or `src/utils/cloudSyncMerge.ts`.
2. Add a numbered SQL migration under `supabase/migrations/` and keep `supabase-public-config.json` valid.
3. **Privacy & Security Invariants:**
   - Never store personal email PII in publicly readable tables (such as `public.governance_runtime`); use opaque UIDs (`updated_by_uid`).
   - All governance writes MUST require admin/maintainer role membership in `public.admin_roles` with RLS enabled.
4. Always pair RLS policies for `anon` or `authenticated` with explicit table-level `grant` statements.

### C. Adding Tests (6-Rule Testing Standard)

Enforced by: Doctor Check [16]

1. **Automatic test discovery** — `scripts/run-tests.mjs` discovers all `*.test.{ts,tsx,mjs}` files under `src/`, `server/`, `worker/`, and `scripts/`. Never hardcode test file lists in `package.json`.
2. **Strict `<= 600`-line domain co-location** — Keep each test file focused on one domain and `<= 600` lines (`MAX_TEST_FILE_LINES` in `scripts/doctor/testSuiteAudit.ts`). `LEGACY_OVERSIZED_TEST_ALLOWLIST` may only shrink monotonically to zero.
3. **Positive structural invariants over ad-hoc ban patches** — Guard architecture with general invariants (Unused Dependency Guard, API route surface, Pedagogy Check `[14]`) instead of one-off package or string ban lists.
4. **Test public contracts over private internals** — Keep pure logic decoupled from React UI and assert observable behavior with `node:test` + `node:assert/strict` via `tsx --test`.
5. **Shared test utilities (`src/testUtils/`)** — Reuse shared fixtures, temp-dir helpers, and fake clocks instead of copy-pasting boilerplate across test files.
6. **Permanent automated enforcement (Doctor Check `[16]`)** — `npm run doctor` Check `[16]` (`scripts/doctor/testSuiteAudit.ts`) enforces unused dependencies, the 600-line ratcheting ceiling, and zero stale env/route references on every run.

### D. Runtime Meta-Governance Console
- Normal learners see zero debug/governance chrome unless a maintenance banner or returning-learner update notice is active.
- Maintainers open the console via the signed-in Account menu, `Ctrl+Shift+G`, or `?governance=1`.
- Never remove or weaken the core Rust protection in `src/utils/governance/governancePolicy.ts` (Rust cannot be hidden via course overrides).

### E. CI Workflows, Branch Protection, Browser E2E & Supabase Migrations
- **Branch Protection Check Names:** Never rename the `verify` job `name:` in `.github/workflows/ci-quality-gate.yml` (`Quality Gate (Lint, Build, Doctor, Evolve & Tests)`) without simultaneously updating GitHub branch protection rules on `main`. GitHub matches required checks by exact string and will stay permanently pending if renamed.
- **Parallel CI Topology:** Keep fast static/unit checks (`verify`) and `browser-e2e` as separate parallel jobs so browser/Rust provisioning never blocks unit/build feedback.
- **Browser E2E Selector Contract:** `src/utils/architectureBoundaries.test.ts` statically scans `scripts/e2e/*.mjs` for literal `data-testid="..."` strings. For dynamic IDs (e.g. `course-option-*`, `home-course-card-*`, `lesson-chapter-*`), query via `el.getAttribute('data-testid') === ...` instead of string-concatenated `[data-testid="..."` selectors.
- **Zero Console Errors in E2E:** Never silence real network/auth/runtime errors in `scripts/e2e-workbench.mjs` to make E2E pass; fix the underlying bug instead. On Windows local runs, `E2E_PLAYWRIGHT_BROWSER=chrome` may be set if `chrome-for-testing` is not installed (Linux CI uses default `chromium`).
- **Supabase RLS + Table Grant Parity:** Whenever adding an RLS policy in `supabase/migrations/*.sql` for `anon` or `authenticated`, explicitly pair it with the corresponding table-level privilege (e.g., `grant select on table public.<name> to anon, authenticated;`). RLS policies alone do not grant table access and will fail with PostgreSQL `42501 permission denied`.
- **UI Ergonomics (Right-Pinned Action Bars):** Never pair variable-length text without `flex-1 min-w-0` alongside a primary forward CTA inside a `flex-wrap justify-between` container (which drops the button to the far left on long copy). Use `flex-col sm:flex-row sm:items-center justify-between` with `flex-1 min-w-0` on text and `shrink-0 self-end sm:self-center` (or `ml-auto` on wrapped button bars) so `Next`/`Done`/`Continue` buttons stay right-pinned.

---

## 3. Executable Engineering Standards

Every engineering standard below is bound to a permanent automated check in `npm run doctor`. Styling (visual tokens, color, type scale) and Product Design (copy truth, affordance honesty, CTA hierarchy, standard binding) are intentionally separated.

### Pedagogy Standard

Enforced by: Doctor Check [14]

**First-Principles Teaching (Visual Concept Engine):**
1. **One concept per visual stage** — never combine multiple new concepts on one screen.
2. **Concrete visual first, symbol last** — visually show and let the learner count/manipulate physical boxes, zones, or switches *before* introducing formal symbols (`w`, `t`, `E`, `B`, `e_max`).
3. **Zero undefined jargon** in introductory headlines, subtitles, or mission prompts — plain everyday English first.
4. **Practice prerequisite parity** — every term/formula tested in Practice must be visually demonstrated beforehand.
5. **Declarative specs over monolithic TSX** — build concepts with reusable visual primitives in `src/components/math/conceptEngine/` and keep every non-data, non-test file strictly under 500 lines.
6. **Causal Mechanism ("Why Before Rule"):** Never state a convention ("X is set aside") without first showing the concrete problem or failure that forces the rule (e.g., why `1.0 × 2^e` can never equal `0`).
7. **Visual Continuity & Coordinate Truth:** Carry the prior stage's physical visual (e.g., bit boxes) into the next stage, and never misalign a numeric indicator against a non-proportional visual bar.

**5-Phase Pedagogy Spine:**
1. **Single Running Anchor** — frame one concrete target naturally inside the chapter headline/subtitle and `Put It Together` synthesis stage so every chapter builds toward a real artifact (never via a floating decorative top banner).
2. **Zero Mid-Topic Detours** — keep unrelated prerequisites in the topic where they are actually used (e.g., `found-hex` belongs at the start of `ieee-m2`, not inside `ieee-m1`).
3. **One Concept Taught Once** — never explain the same mechanism in two chapters (e.g., `found-sci2` covers Normalize & Zoom only; `found-normal-bias` owns centered bias).
4. **Mandatory `assembly-pipeline` Synthesis** — place a `"Put It Together"` `bridge` chapter using `AssemblyPipelinePrimitive` (`sourceCallback`, sequential choice lock-in, and live assembled output chambers) between foundations and the interactive lab.
5. **Formula-to-Assembly Traceability** — open the interactive lab and worked example on the exact running anchor assembled in `"Put It Together"` (e.g., `−6.5` / `0xC0D00000` for `ieee-m1`).
6. **Faded Completion Check** — end `example` mode with a compact 1-piece self-check (`fadedExampleChecks.ts` / `lesson-faded-check`) before learners transition to Practice.

### Testing Standard

Enforced by: Doctor Check [16]

- Automated discovery via `scripts/run-tests.mjs` (`*.test.{ts,tsx,mjs}`), strict `<= 600`-line domain co-location (`LEGACY_OVERSIZED_TEST_ALLOWLIST` shrinks monotonically to zero), positive structural invariants, public-contract assertions, shared helpers in `src/testUtils/`, and unused dependency hygiene (`scripts/doctor/testSuiteAudit.ts`).

### Styling Standard

Enforced by: Doctor Check [17]

Governs **visual tokens and CSS mechanics** (`scripts/doctor/stylingAudit.ts`):
1. **Canvas Token Sync** — `--surface-canvas` in `src/index.css` matches `index.html` `<meta name="theme-color">` and `<body class="bg-[#...]">` exactly.
2. **Zero Legacy `[var(--...)]` Syntax** — use `@theme` utilities (`bg-surface-*`, `text-ink-*`, `border-subtle`, `border-strong`) instead of arbitrary `[var(--...)]` tokens.
3. **Hardcoded UI Hex & Micro-Text Ratchets** — non-viz UI components stay within `MAX_LEGACY_UI_HEX_OCCURRENCES` and `MAX_LEGACY_MICRO_TEXT_OCCURRENCES` (integer `>= 11px` type scale).

### Product Design Standard

Enforced by: Doctor Check [18]

Governs **learner comprehension, interaction honesty, hierarchy, and executable standards** (`scripts/doctor/productDesignAudit.ts`):
1. **Every Element Must Earn Its Pixels:** Never add decorative status boxes, static banners, or chrome that adds zero interactive or instructional function.
2. **Affordance Honesty (Interactive-Looking = Interactive):** Never style a non-interactive `<div>` or `<span>` with `cursor-pointer` without `onClick` or an interactive `role=`; bordered accent chips/pills are reserved strictly for clickable controls.
3. **Copy-to-State Coherence:** Zero dangling meta-references (`our target`, `later we will`, `in the banner`) and zero brittle directional layout copy (`switches below`, `sliders below`, `buttons below`, `table below`).
4. **Primary-CTA Discipline:** Keep `<= 2` `tactile-primary` solid CTA usages per component file and one clear primary action per card/stage.
5. **Above-the-Fold Instrument Priority & Zero Redundant Copy:** Keep vertical chrome minimal above the headline and never repeat the title/mission in a second badge right above it.
6. **Executable-Standard Binding:** Every standard section in `AGENTS.md` binds explicitly via `Enforced by: Doctor Check [N]` to a real check in `scripts/curriculum-doctor.mjs`.

---

## 4. Version Control Is Mandatory

- This repo is under git. Never leave work uncommitted: run `npm run autosave:once` (or keep `npm run autosave` running in a terminal) so every change is snapshotted automatically.
- Before and after every task, an agent MUST commit (`npm run autosave:once`, or a proper `git commit` with a descriptive message). Never rewrite or delete `.git`.
- `npm run doctor` check [11] Git Hygiene Guard FAILS if the repo is missing or any change sits uncommitted for more than 30 minutes.

## 5. Required Verification Gate Before Finishing a Task

Run these commands after making changes:

```bash
# 1. If curriculum counts, courses, or scripts changed, refresh README live stats:
npm run doctor -- --sync-readme

# 2. Run all 18 architecture, curriculum, governance, styling, product design & staleness checks:
npm run doctor

# 3. Run the full verification pipeline (doctor -> tests -> tsc -> vite build -> AlphaEvolve):
npm run verify -- --skip-e2e
# (Or run `npm run verify -- --require-e2e` when the dev server is running on port 3000)

# 4. Production hosting runs on Cloudflare Workers Static Assets (`https://mastery-workbench.fahrezapurnomo162.workers.dev`) via `wrangler.jsonc`.
```

Individual commands:
- `npm test` — All registered unit, component, governance, and server integration tests.
- `npm run lint` — Strict TypeScript check (`tsc --noEmit`).
- `npm run build` — Production Vite bundle into `dist/` (also verified for lazy SDK chunk isolation).
- `npm run evolve -- --check` — Multi-objective fitness gate across all 5 `# EVOLVE-BLOCK` targets.
