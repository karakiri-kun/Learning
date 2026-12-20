# AGENTS.md — AI & Maintainer Engineering Contract

This repository (**Mastery Workbench**) is a multi-course engineering & math learning platform (`Rust`, `IEEE Std 754-2019`, `Probability & Stochastics`, `Linear Algebra`, `Signals & Systems`, `Engineering Mathematics`, and `Microprocessor Systems`).

Read this file before making structural, curriculum, schema, or Firebase changes. Most rules below are mechanically enforced by `npm run doctor` and `npm run verify`.

---

## 1. Repository Architecture & Hard Boundaries

- **`src/`** — Browser-only React + TypeScript client. **Never** import from `server/` or Node built-ins (`node:*`, `fs`, `path`, etc.).
- **`server/`** — Express proxy & AI/Rust execution server. **Never** import from `src/`; share domain code exclusively via `shared/`.
- **`shared/`** — Pure, browser-safe contracts shared by client and server (`shared/externalIntegrations.ts`, `shared/offlineFallbacks.ts`).
- **`scripts/`** — Node CLI tooling (`curriculum-doctor.mjs`, `integrationDoctor.ts`, `doctor/*`, `verify-all.mjs`, `evolve.mjs`).
- **500-Line Modularity Ceiling:** Every non-data, non-test `.ts`/`.tsx` file in `src/`, `server/`, `shared/`, and `scripts/` MUST stay `<= 500` lines (`LEGACY_LINE_CEILINGS = {}`). Split large features into focused modules.
- **Lazy SDK Quarantine:** Heavy optional SDKs (`firebase/*`, `googleCalendarClient.ts`, `governanceCloudClient.ts`) MUST remain dynamically loaded via `createLazyModuleLoader` and registered in `shared/externalIntegrations.ts` (`LAZY_QUARANTINED_MODULES`). Never statically import them on the initial app load path.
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
5. **Cloud Course Allowlists:** If adding a brand-new `CourseId`, add it to `CourseId` (`src/types/course.ts`), `firebase-blueprint.json` (`courseId.enum`), and `isValidCourseId()` in `firestore.rules`.

### B. Changing LocalStorage or Firestore Schemas
1. Bump `CURRICULUM_VERSION` / `WORKBENCH_SCHEMA_VERSION` or `CLOUD_SCHEMA_VERSION` when introducing breaking persistence changes and provide a deterministic migration in `src/utils/curriculumMigration.ts` or `src/utils/cloudSyncMerge.ts`.
2. Update `firebase-blueprint.json` and `firestore.rules` in lockstep.
3. **Privacy & Security Invariants:**
   - Never store personal email PII in publicly readable documents (such as `/governance/runtime`); use opaque UIDs (`updatedByUid`).
   - All governance writes MUST require `isAdmin()` with verified email enforcement; never allow client self-escalation on `/admins/{adminUid}`.
4. Always validate rules with `npm run lint:rules` (`eslint firestore.rules`) and deploy rules when modified.

### C. Adding Tests
- Every `*.test.ts` or `*.test.tsx` file anywhere in `src/`, `server/`, `shared/`, or `scripts/` MUST be registered in `package.json` `"scripts.test"` (enforced by `auditRegisteredTestFiles`).
- Keep pure logic decoupled from React UI and test with `node:test` + `node:assert/strict` via `tsx --test`.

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

## 3. Version Control Is Mandatory

- This repo is under git. Never leave work uncommitted: run `npm run autosave:once` (or keep `npm run autosave` running in a terminal) so every change is snapshotted automatically.
- Before and after every task, an agent MUST commit (`npm run autosave:once`, or a proper `git commit` with a descriptive message). Never rewrite or delete `.git`.
- `npm run doctor` check [11] Git Hygiene Guard FAILS if the repo is missing or any change sits uncommitted for more than 30 minutes.

## 3. Required Verification Gate Before Finishing a Task

Run these commands after making changes:

```bash
# 1. If curriculum counts, courses, or scripts changed, refresh README live stats:
npm run doctor -- --sync-readme

# 2. Run all 14 architecture, curriculum, governance, freshness & staleness checks (incl. [13] Orphan File & Dead i18n Guard):
npm run doctor

# 3. Run the full verification pipeline (doctor -> tests -> tsc -> firestore rules lint -> vite build -> AlphaEvolve):
npm run verify -- --skip-e2e
# (Or run `npm run verify -- --require-e2e` when the dev server is running on port 3000)

# 4. Deploy production build (`dist/`) to Firebase Hosting (`https://gen-lang-client-0356877739.web.app`):
npm run deploy:hosting
```

Individual commands:
- `npm test` — All registered unit, component, governance, and server integration tests.
- `npm run lint` — Strict TypeScript check (`tsc --noEmit`).
- `npm run lint:rules` — Firestore security rules ESLint validation (`eslint firestore.rules`).
- `npm run build` — Production Vite bundle into `dist/` (also verified for lazy SDK chunk isolation).
- `npm run evolve -- --check` — Multi-objective fitness gate across all 5 `# EVOLVE-BLOCK` targets.
- `npm run deploy:hosting` — Syncs/restores cached Firebase CLI session (`.firebase/firebase-tools.json`) across container restarts and deploys `dist/` to Firebase Hosting.
