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
6. **Deterministic Routing & Fallback Cascade**: Multi-provider capabilities (AI coaching, deterministic execution oracles, URL routing) flow through one dedicated pure router (`src/utils/ai/aiCoachRouter.ts`, `src/utils/urlRouter.ts`) with **`auto`** as the default mode, deterministic fallback ordering, zero unconfigured `localhost` console-error probes, and transparent resolved-route attribution in the UI.

---

## 4. Runtime Stability & Zero-Orphan Hygiene

State hooks, context providers, and module graphs stay leak-free and dead-code-free (enforced by Doctor Check `[10]` and Doctor Check `[13]`):

1. **Stable Provider & Hook Contracts**: Context providers in `src/context/` and hooks in `src/hooks/` memoize values and callbacks to prevent render-loop churn (`scripts/doctor/runtimeStabilityAudit.ts`).
2. **Zero Orphaned Files**: Every module in `src/` must remain reachable from the application or test entrypoints (`scripts/doctor/stalenessAudit.ts`).
3. **Zero Dead i18n Keys & Circular Cycles**: Remove unused localization keys and keep the module dependency graph acyclic (`scripts/doctor/circularDependencyAudit.ts`).
4. **Canonical Primitive Sovereignty (Universalism)**: Every shared interactive capability across the application (keyboard sequence navigation, stepped history cursors, modal shells, tactile audio, disambiguation pickers, critical-state visual signifiers) MUST live in **one** canonical primitive or hook and be consumed by every surface — never duplicated per tab or bolted onto a single view while sibling views degrade.
   - **Cardinality-Transition Particularism (`1 → N`)**: Shared hooks, routers, and discovery surfaces MUST resolve `Object Kind` instances dynamically from their canonical registry rather than hardcoding single-instance ID comparisons.
   - **Scalar-to-Collection Supersession**: Introducing a collection-backed `User Data` model MUST remove competing standalone scalar inputs for the same aggregate in the same PR and perform lossless read-time migration.
   - **Primitive Promotion Supersession**: Promoting a shared component to a canonical UI primitive MUST migrate or enforce zero-ratchet retirement of hand-rolled equivalents.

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
3. **Statistical Grounding & Stratum-Scoped Denominators**: Quantitative diagnostics MUST use stratum/side-scoped denominators (`entityCount / stratumTotal`, never pooled global totals), tag small-sample items (`n < 5`) explicitly, roll up fragmented sub-categories into parent families, rank leaks macro-before-micro (forbidding small-sample `n < 5` items as `#1 leak` over high-volume macro leaks), and cap small-sample allocations at `<= 15–20%` of any user budget.
4. **Statistical Practice Retirement**: **Objective-First Dynamic Practice**: every recommended drill MUST lead with a measurable statistical exit objective (baseline metric → target threshold), treating time estimates strictly as a dynamic pace ceiling that retires early once the objective is met. A recommended drill or training plan becomes statistically retired or irrelevant when any of four measurable conditions holds:
   - **Goal Met**: the learner's measured rating or mastery reaches or exceeds their configured target.
   - **Weakness Resolved**: a flagged area with an actual baseline weakness (`baseline < 55%`) demonstrates **genuine new activity since the snapshot** (`>= 2` new observations) AND **positive measurable improvement** (`current > baseline`, either `+15` percentage points or crossing `>= 55%`) — never triggering on `0` new observations or unchanged metrics.
   - **Exposure Decayed**: a flagged area drops below `< 5%` of total activity and is no longer a top-3 loss contributor.
   - **Practice Mastery Demonstrated**: the learner completes the required clean reps on the interactive instrument, automatically marking the linked drill complete and prompting plan/calendar rebalance.
5. **Causal Evidence Grounding & Scope Parity**: Diagnostics over transcript-backed datasets MUST consume deterministic event-level telemetry extracted from stored transcripts rather than outcome totals alone, and every entity-scoped analytics or AI view MUST filter all sibling datasets by the same active scope with zero cross-entity bleed. **Analytics-to-Synthesis Parity**: every deterministic diagnostic signal rendered on an analytics view (summary metrics, causal telemetry, continuity audit, and goal attainment forecast) MUST flow into its compiled coaching/planning synthesis from the same deterministic source — zero split-brain exceptions between what the analytics screen displays and what the synthesized dossier reasons over.
6. **Oracle-Ownership & Deterministic-Skeleton Synthesis (Article VI)**: Whenever the repository provides a deterministic oracle for a domain (compiler, rules/move engine, arithmetic, or budget allocator), AI surfaces MUST NOT free-author those outputs; deterministic code computes and locks all quantitative values, pre-computed ratios, verified sequences, budget reconciliations, actor agency, and preventive pre-action checklists, restricting LLMs to narrow prose slots behind a hard post-generation validator that rejects unverified tokens. (Enforced by Doctor Check `[18]` and `[19]`.)
7. **Concept-Targeted Practice Synthesis**: Practice queues derived from learner telemetry MUST map diagnosed error classes to clean, concept-targeted pedagogical drills (carrying an explicit concept label, a telemetry-grounded reason, and a transferable principle), rather than relying solely on raw noisy transcript snapshots; any raw transcript-extracted items must filter out extreme already-decided states and remain clearly distinguished from concept drills.
8. **Temporal Continuity & Missing-Data Honesty**: Longitudinal diagnostics over timestamped observation series MUST run a deterministic continuity audit (`src/utils/temporalContinuity.ts`) detecting large unrecorded time spans and impossible single-step metric discontinuities within the same stratum, and surface an explicit continuity caveat rather than presenting gapped or regime-mixed history as a continuous sample.
9. **Logical Consistency & Retroactive Domain Coherence**:
   - **Conservation & Referential Integrity**: Pure domain state mutations MUST preserve conservation invariants (internal transfers/reassignments never create or destroy aggregate totals) and atomically resolve remaining state and foreign references on entity deletion/retirement.
   - **Complete `N >= 2` Entity Lifecycle**: Multi-instance `User Data` collections MUST define their full legal transition graph (create, mutate, inter-entity transfer/reassignment when `N >= 2`, and safe close/retire with explicit confirmation) rather than shipping half-lifecycles.
   - **Single-Oracle Mathematical Parity**: All UI panels, simulators, and synthesis compilers reading the same `User Data` MUST derive from shared pure oracle functions so sibling views can never display contradictory values for the same state.
   - **Retroactive Logical Coherence (Transitive State-Space Audit)**: Whenever a PR adds a new mode, state, or entity that expands the domain state space (zero-value/empty states, `N >= 2` collections, uncertain/unobserved estimates, formula-derived targets), it MUST retroactively audit and update every existing calculation and consumer whose assumptions are invalidated — backed by pure unit tests locking those invariants.
   - **Partial-Period Observation Honesty**: Time-bucketed empirical estimators MUST compute and expose actual observed calendar span (`spanDays`) alongside bucket count, and MUST flag partial periods (`monthsObserved === 1 && spanDays < 28`) so downstream summaries and AI briefs never present a few days of running logs as a full steady-state period.
