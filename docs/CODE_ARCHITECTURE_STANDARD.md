# Mastery Workbench — Code Architecture Standard

Rooted in `docs/APP_CONSTITUTION.md` (Articles VI, VII) and enforced by Doctor Check `[4]`, Doctor Check `[6]`, Doctor Check `[7]`, Doctor Check `[13]`, and Doctor Check `[19]`. Governs `src/hooks/`, `src/context/`, `src/utils/`, `src/types/`, `src/data/`, `src/testUtils/`, `shared/`, and `scripts/`.

---

## 1. 4-Way Boundary Firewall

Runtime boundaries are mechanically enforced by Doctor Check `[4]` (`scripts/doctor/securityAndBoundaryAudits.ts`) and Doctor Check `[19]` (`scripts/doctor/platformRuntimeAudit.ts`):

1. **`src/` is Strictly Browser-Only**: Client code under `src/` (`src/components/`, `src/hooks/`, `src/context/`, `src/utils/`, `src/types/`, `src/data/`) must never import `server/`, `worker/`, or Node built-ins (`node:*`, `fs`, `path`).
2. **`server/` & `worker/` Isolation**: Neither `server/` nor `worker/` may import from `src/`, and `worker/` must never import from `server/`.
3. **`shared/` Pure Contracts**: Modules under `shared/` (`shared/externalIntegrations.ts`, `shared/offlineFallbacks.ts`) remain pure, browser-safe, and free of Node or DOM-only side effects.
4. **`scripts/` Tooling Separation**: CLI audits, test runners, and E2E harnesses live strictly under `scripts/` (`scripts/curriculum-doctor.mjs`, `scripts/run-tests.mjs`, `scripts/evolve.mjs`).

---

## 2. Global 500-Line Modularity Cap

File size discipline prevents monolithic god-modules and keeps diffs reviewable (enforced by Doctor Check `[7]` and Doctor Check `[16]`):

1. **Production Code Ceiling**: Every non-data, non-test `.ts`, `.tsx`, and `.mjs` file across `src/`, `server/`, `worker/`, `shared/`, and `scripts/` must stay `<= 500` lines (`LEGACY_LINE_CEILINGS = {}`).
2. **Test File Ceiling**: Every `*.test.{ts,tsx,mjs}` file must stay `<= 600` lines (`LEGACY_OVERSIZED_TEST_ALLOWLIST` is empty).
3. **Clean Decomposition**: Split oversized modules by domain responsibility (pure math/state logic in `src/utils/`, React orchestration in `src/hooks/`, presentation in `src/components/`).

---

## 3. Lazy SDK Bundle Quarantine & CSP Origin Registry

Core study loads fast offline and never leaks unapproved external origins (enforced by Doctor Check `[5]` and Doctor Check `[6]`):

1. **Lazy SDK Quarantine**: Heavy optional client SDKs (`google-calendar-client`, `webgpu-llm-client`) remain dynamically loaded behind `createLazyModuleLoader` (`LAZY_QUARANTINED_MODULES`) and never enter the eager initial bundle via static imports.
2. **Zero-Wildcard CSP Origin Registry**: Every external `https://` origin contacted by `src/` must be declared in `shared/externalIntegrations.ts` and stay synchronized with `public/_headers` with zero production wildcards.
3. **Lazy-Boundary Intent & URL Sovereignty**: Deep-link query parameters (`?room=`, `?tab=`, `?view=`, `?item=`) and pre-mount user intents MUST be captured synchronously in the eager shell (`src/App.tsx` / `src/utils/urlRouter.ts`) and passed as props (or persisted across OAuth redirects) — never left exclusively to a `React.lazy` chunk's mount effect. Eager URL sync (`src/hooks/useWorkbenchUrlSync.ts`) MUST preserve all recognized query parameters for the active route losslessly (enforced by Doctor Check `[10]` and `src/utils/urlRouter.test.ts`).
4. **CDN Runtime ESM Safety**: Any browser-executed dynamic `import()` targeting `https://cdn.jsdelivr.net/npm/...` MUST use a bundled `/+esm` endpoint (never raw `/dist/*.js` files that may contain unresolvable bare module specifiers), enforced by Doctor Check `[19]`.
5. **URL-Sovereign Primary Tabs**: Top-level navigation tabs inside any routed Tier-2/Tier-3 page (courses and `/labs/*`) MUST sync to `?tab=` via `src/utils/urlRouter.ts` so `F5` reloads and shared links preserve the active tab without resetting to tab 1.
6. **Deterministic Routing & Fallback Cascade**: Multi-provider capabilities (AI coaching, Rust execution, URL routing) flow through one dedicated pure router (`src/utils/ai/aiCoachRouter.ts`, `src/utils/urlRouter.ts`) with **`auto`** as the default mode, deterministic fallback ordering, zero unconfigured `localhost` console-error probes, and transparent resolved-route attribution in the UI.

---

## 4. Runtime Stability & Zero-Orphan Hygiene

State hooks, context providers, and module graphs stay leak-free and dead-code-free (enforced by Doctor Check `[10]` and Doctor Check `[13]`):

1. **Stable Provider & Hook Contracts**: Context providers in `src/context/` and hooks in `src/hooks/` memoize values and callbacks to prevent render-loop churn (`scripts/doctor/runtimeStabilityAudit.ts`).
2. **Zero Orphaned Files**: Every module in `src/` must remain reachable from the application or test entrypoints (`scripts/doctor/stalenessAudit.ts`).
3. **Zero Dead i18n Keys & Circular Cycles**: Remove unused localization keys and keep the module dependency graph acyclic (`scripts/doctor/circularDependencyAudit.ts`).

---

## 5. 100% Directory-to-Standard Coverage Law

No code directory in the repository may exist outside machine-enforced governance (enforced by Doctor Check `[19]` in `scripts/doctor/platformRuntimeAudit.ts`):

1. **Complete Coverage Manifest**: Every direct subdirectory of `src/` and every top-level code directory (`server/`, `worker/`, `shared/`, `scripts/`, `supabase/`, `public/`) must be mapped in `CODE_COVERAGE_MANIFEST`.
2. **Dual Binding Requirement**: Each manifest entry must bind to an existing Standard document registered in `ALLOWED_REPO_DOCS` (`scripts/doctor/docsStandardAudit.ts`) AND at least one live Check ID in `scripts/curriculum-doctor.mjs`.
3. **Zero Standardless Code**: Adding a new code directory without registering its governing Standard and Doctor Check fails CI immediately.

---

## 6. Statistical Integrity & Stratum Honesty

Rooted in `docs/APP_CONSTITUTION.md` (Article VI):

1. **Zero-Sample Refusal**: Predictive models must return `predictable: false` when either compared entity has `N = 0` observations in the selected stratum — never substitute a hardcoded prior rating to fabricate win probabilities.
2. **Common-Support & Simpson's Paradox Guard**: Pooled cross-stratum comparisons must detect disjoint or severely skewed strata (e.g., 100% Rapid vs. 100% Blitz) and surface an explicit `confoundedStrataWarning`.
3. **Sample-Size Weighting & Small-Sample Honesty in AI Telemetry**: AI coaching prompts (`src/utils/chess/chessCoachClient.ts`) MUST rank opening leaks by loss volume/impact rather than raw small-`n` percentages, tag every opening with its **color-scoped denominator** (`games / colorGames`, never `games / totalGames`) plus an explicit `[small sample]` cue when `n < 5`, include parent-family rollups so macro repertoires aren't fragmented, enforce a **Macro-Before-Micro** hierarchy (forbidding small-sample `n < 5` openings as `#1 leak` over high-volume macro signals), and enforce a `PROPORTIONAL BUDGET` rule capping small-sample openings at `<= 15–20%` of weekly study hours.
4. **Statistical Practice Retirement**: A recommended drill or training plan becomes statistically retired or irrelevant when any of four measurable conditions holds:
   - **Goal Met**: the learner's measured rating or mastery reaches or exceeds their configured target.
   - **Weakness Resolved**: a flagged area improves by `>= +15` percentage points or crosses `>= 55%` across `>= 4` games/attempts since the plan snapshot.
   - **Exposure Decayed**: a flagged area drops below `< 5%` of total activity and is no longer a top-3 loss contributor.
   - **Practice Mastery Demonstrated**: the learner completes the required clean reps on the interactive instrument, automatically marking the linked drill complete and prompting plan/calendar rebalance.
5. **Causal Evidence Grounding for AI Diagnostics**:
   - AI diagnostic prompts over transcript-backed datasets (such as PGN move lists or attempt logs) MUST consume deterministic event-level causal telemetry extracted from the stored transcripts rather than asking an LLM to speculate root causes from aggregate outcome totals alone.
   - All sibling datasets passed into an entity-scoped analytics or AI view (e.g. games, aggregate stats, and blunder puzzles) MUST be filtered by the same active entity scope with zero cross-entity bleed.
6. **Zero LLM Arithmetic, Actor Agency & Preventive Actionability**:
   - **Pre-Computed Ratios (Zero LLM Arithmetic)**: Every numerator/denominator count passed to an AI diagnostic prompt MUST include its deterministically pre-computed percentage (e.g., `47/54 = 87%`), and the prompt MUST forbid mental arithmetic or invented percentages.
   - **Complete Oracle Coverage & Actor Agency**: Every entity highlighted as a leak or top item in an AI prompt MUST include its oracle-verified sequence/facts when available, and prompts MUST enforce actor agency (distinguishing choices the user initiates from opponent-initiated responses).
   - **Preventive-Order Actionability**: Prescriptive checklists MUST place blunder/safety checks strictly before committing an irreversible action, never post-hoc. Defensive safety checks must target incoming opponent threats (*what the opponent just attacked/threatened*) rather than conflating them with offensive opportunity checks.
   - **No Cross-Opening Conflation & Explicit Budget Reconciliation**: Prompts MUST never combine distinct openings into one shared move/pawn prescription, and MUST explicitly account for remaining ceiling hours as play/game-review/rest when drills are below the weekly ceiling.
7. **Oracle-Ownership & Deterministic-Skeleton Synthesis (Article VI)**:
   - Whenever the repository contains a deterministic oracle for a domain (e.g., UCI chess engine for moves/evals, `chess.js` for board geometry, TypeScript for arithmetic/budgets, `rustc` for Rust), an LLM MUST NOT free-author those values.
   - Quantitative/technical dossiers MUST be compiled by a deterministic skeleton (`src/utils/chess/chessDossierCompiler.ts`) that owns 100% of numbers, percentages, budget math, engine-verified continuations, and checklists, restricting the LLM to narrow prose slots behind a hard post-generation validator that rejects unverified moves or percentages.
