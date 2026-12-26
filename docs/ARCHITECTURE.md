# Architecture

A concise map of the codebase. See [`AGENTS.md`](../AGENTS.md) for enforced standards, [`CONTRIBUTING.md`](../CONTRIBUTING.md) for workflow, and [`GOVERNANCE.md`](../GOVERNANCE.md) for decision authority.

## 1. Top-Level Layout

| Path | Responsibility | Boundary |
| :--- | :--- | :--- |
| `src/` | Browser-only React 19 + TypeScript client | Never imports `server/` or Node built-ins |
| `worker/` | Cloudflare Workers edge API (`worker/index.ts`, `worker/rustHandler.ts`) | Stateless; serves static assets & `/api/*` |
| `server/` | Express local dev & E2E proxy (`server/routes/rustRoutes.ts`, `server/routes/runtimeRoute.ts`) | Never imports `src/` |
| `shared/` | Pure browser-safe contracts (`shared/externalIntegrations.ts`, `shared/offlineFallbacks.ts`) | Zero DOM or Node APIs |
| `scripts/` | Node tooling: `scripts/curriculum-doctor.mjs`, `scripts/doctor/`, `scripts/run-tests.mjs`, `scripts/evolve.mjs` | Not shipped to browser |
| `supabase/migrations/` | Numbered PostgreSQL + RLS migrations (`001`–`004`) | Apply sequentially |
| `wrangler.jsonc` | Cloudflare Workers Static Assets + Worker entry config | Keep `assets.directory` at `./dist` |
| `.github/` | `CODEOWNERS`, `.github/workflows/ci-quality-gate.yml`, PR templates | Owned by `@karakiri-kun` |

Doctor Checks `[4]`–`[7]` enforce boundaries, CSP origin registration, lazy SDK quarantine, and the 500-line modularity ceiling.

## 2. Dual-Track Course Architecture

`src/data/courseCatalog.ts` is the single registry driving navigation, planners, problem banks, and release checks:

- **Convergent tracks (`epistemology: 'convergent'`)**:
  - `labMode: 'rustc'` — **Rust Language** (14 lessons, 42 atomic KCs, real `rustc` verification).
  - `labMode: 'math'` — **IEEE 754**, **Probability**, **Linear Algebra**, **Engineering Math IA**, **Signals & Systems**, **Microprocessor Systems**, and **German for Reading**.
- **Interpretive track (`epistemology: 'interpretive'`)**:
  - Contract and workspace primitives in `src/types/interpretive.ts`, `src/data/interpretive/interpretiveCourseRegistry.ts`, `src/components/interpretive/InterpretiveWorkspace.tsx`, and `src/utils/interpretive/interpretiveProgress.ts`.

Course metadata lives in `src/data/courseCatalog.ts`; partitioned problem records live in `src/data/unifiedProblemBankDb.ts`.

## 3. Client Structure (`src/`)

- **Entry & State**: `src/main.tsx` → `src/App.tsx`; state in `src/context/` (`WorkbenchContext.tsx`, `workbenchStore.ts`, `courseHubContext.tsx`, `CramStudioContext.tsx`, `governanceContext.tsx`).
- **Hooks & UI**: `src/hooks/` (cloud sync, FSRS retention, runtime governance, Rust runner) and `src/components/` grouped by feature (`math/`, `mastery/`, `lesson/`, `visualizers/`, `planner/`, `governance/`, `interpretive/`).
- **Pure Logic**: `src/utils/` stays decoupled from React so tests execute directly via `node:test` + `tsx`.
- **i18n**: Bilingual EN/ID copy via `useLanguage`.

## 4. Offline Verifiers & Learning Engines

Every answer is verified deterministically in the browser with zero network or `eval`:

- **Math & structured labs**: `MathAnswerSpec` (`src/types/course.ts`) dispatches inside `src/utils/math/mathAnswerVerifier.ts` across `numeric`, `complex`, `choice`, `keyword`, `design`, `flowchart`, and `diagram` kinds.
- **Self-verification**: `src/utils/math/mathCurriculumAuditor.ts` requires every design, flowchart, and diagram problem to include a passing `canonicalSolution` and failing `canonicalFlawedAttempt`.
- **Rust verification**: `src/utils/verifiers/` validates compiler stdout/stderr and declarative AST/pattern rules against real `rustc` output.
- **Retention & Pedagogy**: `src/utils/fsrs/` (spaced repetition), `src/utils/math/cramBktMastery.ts` (BKT), `src/utils/math/foundationsEngine.ts`, and `src/utils/math/mathExpressionLatex.ts` (KaTeX rendering).

## 5. Persistence & Cloud Sync

```text
UI → localStorage / IndexedDB (src/utils/storage/localFirstOutboxDb.ts)
   → src/utils/storage/cloudPersistenceAdapter.ts
   → src/utils/storage/supabaseCloudAdapter.ts (PostgREST + GoTrue OAuth)
```

- All Supabase tables enforce RLS (`001_initial_schema.sql`, `002_relational_superpowers.sql`, `003_grant_governance_runtime_select.sql`, `004_add_focus_audio_presets.sql` in `supabase/migrations/`).
- Public client config lives in `supabase-public-config.json`.
- Conflict-free progress merging lives in `src/utils/cloudSyncMerge.ts`.

## 6. Edge & Local Server API Surface

Both `worker/index.ts` (production Cloudflare Worker) and `server.ts` + `server/routes/` (local dev/E2E Express server) expose strictly these 4 live routes:

| Route | Purpose |
| :--- | :--- |
| `GET /api/health` | Runtime health, Rust edition, execution backend, `aiProvider: 'local-only'` |
| `GET /api/runtime/capabilities` | Read-only backend capabilities |
| `POST /api/rust/execute` | Same-origin Rust execution proxy (`play.rust-lang.org` or local `rustc` in dev) |
| `POST /api/rust/warm` | Optional compiler/playground warm-up |

AI assistance uses **100% Local LLM (Ollama / LM Studio)** or deterministic offline fallbacks (`shared/offlineFallbacks.ts`, `shared/mathMentorFallback.ts`). No cloud LLM endpoints or API keys exist.

## 7. Governance, Releases & Quality Gates

- `src/utils/governance/releaseManifest.ts` holds `WORKBENCH_APP_VERSION`, `COURSE_RELEASE_MANIFEST`, and `RELEASE_CHANGELOG`; Doctor Check `[10]` verifies parity with `package.json` and live bank counts.
- Tests are auto-discovered by `scripts/run-tests.mjs` across `src/`, `server/`, `worker/`, and `scripts/`.
- Core verification commands: `npm test`, `npm run lint`, `npm run build`, `npm run doctor` (19 checks), and `npm run evolve -- --check`.
- CI (`.github/workflows/ci-quality-gate.yml`) gates every PR targeting `main`.
