# Architecture

A map of the codebase for new maintainers. Read this alongside [AGENTS.md](../AGENTS.md) (hard rules), [CONTRIBUTING.md](../CONTRIBUTING.md) (workflow) and [GOVERNANCE.md](../GOVERNANCE.md) (who decides).

## 1. Top-level layout

| Path | What lives there | Hard boundary |
| :--- | :--- | :--- |
| `src/` | Browser-only React + TypeScript client | Never imports `server/` or Node built-ins (`node:*`, `fs`, `path`) |
| `server/` | Express proxy for the Rust Playground / local `rustc`, AI tutor + mentor routes, rate limiting | Never imports `src/` |
| `shared/` | Pure, browser-safe contracts used by both sides (`externalIntegrations.ts`, `offlineFallbacks.ts`, `problemBank.ts`, `verifiers.ts`, ...) | Must stay free of DOM and Node APIs |
| `scripts/` | Node CLI tooling: `curriculum-doctor.mjs`, `doctor/*`, `evolve.mjs` (AlphaEvolve harness), `verify-all.mjs` | Not shipped to the browser |
| `supabase/migrations/` | `001_initial_schema.sql`, `002_relational_superpowers.sql`, `003_grant_governance_runtime_select.sql` (RLS on every table) | Apply in order |
| `wrangler.jsonc` | Cloudflare Workers Static Assets deployment config (`mastery-workbench.fahrezapurnomo162.workers.dev`) | Keep `assets.directory` at `./dist` |
| `.github/` | `CODEOWNERS`, CI `Quality Gate`, production deploy workflow, PR/issue templates | Owned by `@karakiri-kun` |

These boundaries are enforced mechanically by `npm run doctor` (check `[4]` 4-way boundary firewall, `[5]` CSP origin registry, `[6]` lazy SDK quarantine, `[7]` 500-line ceiling).

## 2. Courses: one catalog drives everything

`src/data/courseCatalog.ts` is the single source of truth. A course is either:

- `labMode: 'rustc'` — the Rust track (14 lessons, CodeMirror editor, real `rustc` verification), or
- `labMode: 'math'` — `ieee754`, `probability`, `linear-algebra`, `signals-systems`, `microprocessor`, `engineering-math`.

```
src/data/
  courseCatalog.ts          course/module/problem-id registry, planner modules, totals
  courses/                  math course content
    mathCourses.ts            assembles modules per course
    mathCramPacks.ts          1-Day Cram stage packs
    mathTopicIntuitionData.ts per-module "core idea" subtitles + symbol legends
    flagship*Problems.ts      Design / Flowchart / Diagram labs (see section 4)
  lessons/                  Rust lessons (+ rustDesignFlowchartLabs.ts)
  mastery/ math/ pedagogy/  problem banks, procedural data, concept DAG
```

Module and problem data lives under `src/data/courses/<course>/`. Every problem carries an `answerSpec` that decides how it is graded.

## 3. Client structure (`src/`)

- **Entry:** `main.tsx` -> `App.tsx`.
- **State:** `src/context/` — `WorkbenchContext.tsx` + `workbenchStore.ts` / `workbenchSlices.ts`, `courseHubContext.tsx` (active course), `CramStudioContext.tsx`, `governanceContext.tsx`.
- **Hooks:** `src/hooks/` — cloud sync (`useCloudSync.ts`), FSRS (`useFsrsRetention.ts`), runtime governance, URL sync, Rust runner; `hooks/math/useMathProblemLabController.ts` drives the math problem lab.
- **Components:** `src/components/` split by feature (`math/`, `mastery/`, `lesson/`, `visualizers/`, `planner/`, `governance/`, ...). Heavy visualizers are lazy-loaded.
- **Types:** `src/types/` — `course.ts` holds `MathAnswerSpec`, `MathProblem`, `CourseId`.
- **Logic:** `src/utils/` — see sections 4 and 5. Keep pure logic out of React so it can be tested with `node:test` via `tsx --test`.

## 4. Grading: every answer is verified offline

`MathAnswerSpec` (in `src/types/course.ts`) is a discriminated union on `kind`. `verifyMathProblemAnswer` in `src/utils/math/mathAnswerVerifier.ts` dispatches on it. All verifiers are deterministic, run in the browser, and need no network.

| `kind` | Verifier | UI |
| :--- | :--- | :--- |
| `numeric`, `complex`, `choice`, `keyword` | `mathAnswerVerifier.ts` + `safeMathEvaluator.ts` (no `eval`) + `complexMathEvaluator.ts` | `MathProblemPromptForm` |
| `design` | `designConstraintVerifier.ts` — evaluates a parameter vector against named constraints; many valid answers | `DesignWorkbenchForm.tsx` |
| `flowchart` | `flowchartSimulator.ts` — runs test traces through the learner's FSM / decision graph (cycle + dead-end detection, state budget) | `FlowchartBuilderForm.tsx` (SVG) |
| `diagram` | `signalFlowEvaluator.ts` — Direct Form II impulse response, pole-zero magnitude, KKT block assembly | `DiagramWorkbenchForm.tsx` |

Design, flowchart and diagram answers are serialized to a JSON string and passed through the same `answerText` channel as numeric answers, so the lab controller, feedback banner and mastery tracking did not need new plumbing. Results can carry `checks[]` (itemized pass/fail) rendered by `MathProblemFeedbackBanner`.

**Self-verification.** `auditMathCurriculumSolvability` (`mathCurriculumAuditor.ts`, run by Doctor) requires every design/flowchart/diagram problem to ship a `canonicalSolution` that passes and a `canonicalFlawedAttempt` that fails. An unsolvable or always-passing problem cannot merge.

**Procedural variation.** `src/utils/math/cramGenerators/` produces seeded fresh numeric/choice problems; `proceduralDesignGenerators.ts` does the same for four Design Labs. `mathLabProceduralResolver.ts` picks between the anchor problem and a variation.

**Rust** uses a separate path: `MiniTask` + `src/utils/verifiers/` (declarative AST/regex/stdout checks) against real `rustc` output, plus `RustDesignFlowchartTab` (in `MasteryView`) which reuses the math engines above for lessons 6, 8 and 10.

## 5. Learning engines

- `src/utils/fsrs/` — FSRS spaced repetition: scheduler, queue builder, calibration, crib sheets, planner bridge.
- `src/utils/math/cramBktMastery.ts` — Bayesian Knowledge Tracing per concept for Cram/Drill modes.
- `src/utils/mastery/`, `src/utils/planner/` — Rust mastery gates, Training Camp planner, study planner.
- `src/utils/math/foundationsEngine.ts` + `src/components/math/foundationLabRegistry.tsx` — chapter sequencing (foundation labs -> bridges -> lab -> formula -> example). `src/data/pedagogy/conceptDag.ts` backs the concept-budget guard.
- `src/components/math/MathInlineText.tsx` + `src/utils/math/mathExpressionLatex.ts` — turn plain text like `2^(E-127)` into KaTeX. Formulas need curated LaTeX in the `*FormulaLatex.ts` maps.
- i18n: EN/ID via `useLanguage` (`pick(en, id)` / `t(key)`).

## 6. Persistence and sync

```
UI -> localStorage / IndexedDB (rbw-local-first-v1, dirty-key outbox)
          -> CloudPersistenceAdapter  (src/utils/storage/cloudPersistenceAdapter.ts)
                -> Supabase adapter (supabaseCloudAdapter.ts)
```

- Local-first: writes land locally first (`localFirstOutboxDb.ts`) and sync as deltas.
- Supabase: zero-dependency REST (`supabaseRestPrimitives.ts`), `supabaseCloudAdapter.ts`, `supabaseGovernanceAdapter.ts`, `supabaseLocalBackfill.ts` (one-time migration / cross-device hydration), `supabaseRelationalFeatures.ts` (IRT stats, FSRS fitting, study groups, pgvector mentor memory).
- All Supabase tables have RLS (`to authenticated`, `(select auth.uid())`). Public config lives in `supabase-public-config.json`.
- Schema changes: bump `CLOUD_SCHEMA_VERSION` / `CURRICULUM_VERSION`, add a migration in `supabase/migrations/` and update `src/utils/cloudSyncMerge.ts`.

## 7. Server (`server/`)

`aiRouter.ts` and `server/routes/*` expose the Rust run/verify endpoints (Rust Playground proxy or sandboxed local `rustc`), tutor/mentor streaming (SSE), camp and problem-bank routes. Every AI feature has a deterministic offline fallback (`shared/offlineFallbacks.ts`, `shared/mathMentorFallback.ts`) so the app works without keys or network. `rateLimit.ts` and `server/middleware/` cover abuse protection.

## 8. Governance and release

- `src/utils/governance/releaseManifest.ts` holds `WORKBENCH_APP_VERSION`, `COURSE_RELEASE_MANIFEST` (per-course `contentRevision` + `releaseSnapshot` counts) and `RELEASE_CHANGELOG`.
- Doctor check `[10]` fails if live item counts differ from the declared snapshot. When you add or remove problems you must bump the manifest, `package.json` version, changelog, and run `npm run doctor -- --sync-readme`.
- `governancePolicy.ts` + `governanceFlagRuntime.ts` implement the runtime maintenance/feature-flag console (Rust can never be hidden).

## 9. Quality gates

| Command | Purpose |
| :--- | :--- |
| `npm run lint` | `tsc --noEmit` |
| `npm run build` | Vite production build (code-split, lazy SDKs) |
| `npm run doctor` | 13 curriculum + architecture checks in `scripts/doctor/` |
| `npm run evolve -- --check` | AlphaEvolve fitness harness (target 100/100) |
| `npm test` | All registered test files (every `*.test.ts(x)` must be listed in `package.json`) |

CI (`.github/workflows/ci-quality-gate.yml`) runs these on every PR. Production static hosting deploys to **Cloudflare Workers Static Assets** (`mastery-workbench.fahrezapurnomo162.workers.dev`) using `wrangler.jsonc` and `public/_headers`.

## 10. Where to start for common tasks

| Task | Start here |
| :--- | :--- |
| Add a numeric/choice problem | `src/data/courses/<course>/...`, then `courseCatalog.ts` problem ids and the `*FormulaLatex.ts` map |
| Add a Design / Flowchart / Diagram lab | Copy a spec from `src/data/courses/flagship*Problems.ts`; include `canonicalSolution` and `canonicalFlawedAttempt` |
| Add a new answer kind | Extend `MathAnswerSpec`, add a verifier, a form component, and branches in `mathAnswerVerifier.ts`, `mathCurriculumAuditor.ts`, `MathProblemPromptForm.tsx` |
| Add a course | `AGENTS.md` playbook A (catalog, planner parity, formulas, release manifest, cloud allowlists) |
| Change persistence | Section 6, plus `AGENTS.md` playbook B |
