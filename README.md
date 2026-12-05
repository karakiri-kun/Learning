# Mastery Workbench (Rust, IEEE 754-2019 & Engineering Math)

An interactive dark-mode multi-course learning workbench featuring a top-bar **Course Switcher** across 5 focused engineering & math courses: **Rust Language** (The Rust Reference Chapters 8 & 10), standalone **IEEE Std 754-2019** (Clause 3 floating-point standard unlocked from Lesson 1 with zero Rust prerequisites), **Probability & Stochastics (`ENCE605020`)** with a dedicated Interactive Math Lab, Scientific Scratchpad, and SVG visualizers, plus ready-for-materials tracks for **Linear Algebra** and **Signals & Systems**.

<!-- AUTO-SYNC:STATS-START -->
| Area | Live Verified Snapshot (auto-checked by `npm run doctor`) |
| --- | --- |
| **Curriculum** | 14 lessons across 4 co-located bundles (42 atomic sub-skills, KC 1.1..14.3) |
| **Verified Problem Bank** | 260 compiler-verified items (42 guided tasks · 94 Predict · 60 coding drills · 64 Training Camp diagnostics) |
| **Cloud Sync & Auth** | Unified Google Sign-In + Cloud Firestore persistence (`firestore.rules`) with offline-first local fallback |
| **Automated Guards** | 10-check Doctor (`npm run doctor`) + 5-block AlphaEvolve harness (`npm run evolve -- --check`) |
<!-- AUTO-SYNC:STATS-END -->

## Features

- **5-Course Multi-Subject Hub (Duolingo-Style Course Switcher)**:
  - **Rust Language (`RUST-101`, `rustc` Lab)**: 14 progressive lessons across 3 tracks (42 atomic sub-skills, Mastery Gate v4.1) with a cross-course bridge to standalone IEEE 754.
  - **IEEE Std 754-2019 (`IEEE-754`, Standalone `rustc` Lab)**: Independent 4-lesson course (Clause 3 `§3.1–§3.7`: representation levels, binary32/64 bit layouts, subnormals/signed zeros, infinities/NaNs/decimal cohorts) unlocked immediately at Lesson 1/4 with shared verified progress.
  - **Probability & Stochastics (`ENCE605020`, Dedicated Math Lab)**: 6 exam-ready modules (Weeks 1–6: Axioms & Bayes, Counting & Discrete RVs, 6 Discrete Families + Crime Index Case Study, Continuous RVs & Copenhagen Switchboard, Bivariate PMF/PDF & CPU Triangle, Covariance & Bivariate Gaussian), 18 worked problems, 13 Exam-Trap rapid checks, 5 interactive SVG visualizers, a zero-`eval` Scientific Math Scratchpad, and a complete Formula Cheat Sheet.
  - **Linear Algebra (`MATH-LA`) & Signals & Systems (`EE-SNS`)**: Dedicated course slots staged with core syllabi, ready for lecture materials.
- **14 Code-Lab Lessons Across 3 Tracks (42 Atomic Sub-Skills, Curriculum v4.1)**:
  - **Track I — Core Values & Compound Types (Lessons 1–5, Rust Reference §10.1.1–§10.1.7)**: Bindings, `let` shadowing & `bool` (`§10.1.1`), Numeric Types & Literals (`§10.1.2`, `§8.2.1`), Characters & Unicode Scalars (`§10.1.3`), Tuples & Unit (`§10.1.6`), and Arrays (`§10.1.7`).
  - **Track II — Expressions, Conversions & Bit Representation (Lessons 6–10, Rust Reference §8.2 & Bit Foundations)**: Primitive Casts with `as` (`§8.2.15`), Comparison Operators (`§8.2.8`), Logical & Boolean Operators (`§8.2.4`, `§8.2.9`), Nibble-to-Hex Grouping, Binary Fractions & Scientific Notation (`0b`/`0x`, exact dyadic fractions vs. repeating `0.1`, and `^` XOR vs. power), and Bit Shifts, Masks & `.to_bits()` (`<<`, `>>`, `&`, `|`, field packing, and raw float bit X-rays).
  - **Track III — IEEE Std 754-2019 Clause 3 (Lessons 11–14, IEEE 754-2019 §3.1–§3.7)**: Levels, Radix, Precision & Quantum/ULP Spacing (`p`, `emax`, `emin` — `§3.1–§3.3`), Binary Interchange Bit Layout (`S`, `E`, `T` & Implicit Leading Bit — `§3.4(c)`, `Table 3.5`), Subnormal Numbers & Signed Zeros (`E = 0` — `§3.3`, `§3.4(d)–(e)`), and Infinities, Quiet/Signaling NaNs & Decimal Cohorts (`E = 2^w - 1` — `§3.4(a)–(b)`, `§6.2.1`, `§3.5`, `§3.7`).
- **Centralized App-Layer Study Planner, Focus Timer & Proactive Guide (All 5 Courses)**:
  - Course-independent **Study Plan** drawer & top-bar control (`TopBar` + `AppPlannerDrawer`) supporting multi-course schedules (Rust 14-lesson track, standalone IEEE 754 4-lesson track, Probability & Stochastics 6-module exam track, and syllabus focus sprints for Linear Algebra & Signals & Systems) with per-course or all-course calendar views, Focus Timer, milestone chimes, desktop notifications, `.ics`/`.md`/`.json` exports, and Google Calendar sync.
  - Unified **Proactive Guide & Inline Ask Guide** across every workspace (`ProactiveSessionConductor` for code labs and `AppCourseConductor` for math & theory tracks)—keeping technical details tucked away until requested.
- **Focused 3-Tab Workspace & 3-Stage Mastery Gate v4.1**:
  - Clean 3-tab primary rail (**Today**, **Roadmap**, **Reference**) in both code and math workspaces; Rust/IEEE lessons unlock sequentially after passing Guided `rustc` Steps, Lesson Deep Mastery (Predict checks + Bayesian skill mastery + `rustc`-verified coding drill), and Cumulative Synthesis checkpoints at Lessons `3, 5, 8, 10, 12, 14`—100% solvable offline.
- **260-Item Compiler-Verified Problem Bank & Training Camp**:
  - Covers all 42 atomic sub-skills (`KC 1.1..14.3`) across 4 modalities: 42 guided mini-tasks, 94 Predict-`rustc` questions, 60 non-spoiler coding drills, and 64 Training Camp diagnostics (`Verdict Blitz`, `Exact Recall`, `Spot Fault`, `Explain Why`).
- **Unified Google Sign-In & Cloud Firestore Sync**:
  - Sign in once with Google (lazy-loaded Firebase Auth + Firestore SDK—0 kB paid on initial load) to persist and merge lesson progress, mastery evidence, passing code drafts, study planner schedules, attempt history, and verified AI-generated Predict problems across devices.
  - Per-user isolation and strict schema/size bounds are enforced by `firestore.rules`. Full offline-first local mode and slug-aware `v2` JSON backups remain available without signing in.
- **Real `rustc` Execution & Declarative Verification**:
  - Compiles and runs code via an Express proxy to `play.rust-lang.org` (or local `rustc`) with request coalescing, bounded LRU caching, circuit-breaker resilience, and 0 ms local pre-flight linting.

## Quick Start

### Prerequisites

- **Node.js 20+** for development (`npm run dev`), or **Node.js 22.6+** to run `npm start` directly with native TypeScript execution (`node server.ts`).
- **Optional — Gemini API key** (`GEMINI_API_KEY`): Enables AI Coach, AI Drill Lab, Training Camp Examiner, AI Guide chat, and Quirk Chat. Real `rustc` execution, pre-flight linting, guided verification, Study Planner, open exports, and all offline Mastery Gate checkpoints work without an API key.
- **Optional — Local `rustc`**: Install `rustc` on `PATH` and set `RUST_LOCAL_EXECUTION=true` for local compilation.
- **Optional — Cloud Sync & Google Calendar (Forks / Self-Hosting)**: Cloud Firestore sync and Google Calendar sync use client-side Firebase Auth + Firestore configured via `firebase-applet-config.json` at the repo root and guarded by `firestore.rules`. The server automatically pins `authDomain` in the production CSP with zero wildcards. Without it, the workbench runs 100% locally with `.ics`/`.md`/`.json` exports and `v2` JSON backups.

### Install & Run Locally

```bash
npm install   # or: bun install
cp .env.example .env
# Edit .env and set GEMINI_API_KEY if you want AI Coach / Guide / Camp features
# Optional: set GEMINI_MODEL_FAST / GEMINI_MODEL_REASONING to override model IDs
# Optional (single-user local dev only): set RUST_LOCAL_EXECUTION="true" and RUST_EDITION="2024"
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Express + Vite development server on port `3000` |
| `npm run doctor` | Run the 10-check Curriculum, Architecture & README Freshness Doctor |
| `npm run doctor -- --sync-readme` | Refresh the auto-synced stats table in `README.md` from live codebase counts and re-run all checks |
| `npm run evolve` | Run the 4-axis AlphaEvolve benchmark + Trigger Advisor (tells you whether any `# EVOLVE-BLOCK` needs `--propose`) |
| `npm run evolve -- --check` | Strict gate asserting all 5 `# EVOLVE-BLOCK` targets exist, held-out F1 >= 0.95, and composite score >= 95 |
| `npm run evolve -- --propose <blockId> --apply` | Propose and sandbox-test a Pareto-verified Gemini mutation for a specific `# EVOLVE-BLOCK` |
| `npm run evolve -- --repair-failing` | Automatically propose & sandbox-test mutations *only* for sub-100 `# EVOLVE-BLOCK` targets |
| `npm run verify` | Run the full local verification pipeline (`doctor` → `test` → `lint` → `build` → `evolve --check`, plus E2E if server is running) |
| `npm run verify -- --require-e2e` | Run the full pipeline and require the Playwright browser E2E suite to pass |
| `npm test` | Run all unit, SSR component, curriculum integrity, migration, boundary, planner, cloud-merge, security, and API integration tests |
| `npm run test:e2e` | Run the Playwright end-to-end workbench verification suite (`scripts/e2e-workbench.mjs`) |
| `npm run lint` | Run TypeScript strict type checking (`tsc --noEmit`) |
| `npm run build` | Build the production client bundle into `dist/` |
| `npm start` | Start the production server (`node server.ts`, requires Node 22.6+ or `npx tsx server.ts`) |
| `npm run clean` | Cross-platform cleanup of `dist/` and `server.js` |

## Architecture & Automated Guards

- **`shared/` — Browser-Safe Shared Contracts**:
  - `shared/externalIntegrations.ts` — Single source of truth for external client origins (including Firestore & Firebase Auth), Content-Security-Policy (CSP) derivation (`server/middleware/security.ts`), and `LAZY_QUARANTINED_MODULES` bundle rules.
  - `shared/offlineFallbacks.ts` — Deterministic offline fallback engine shared by both Express routes and client resilience helpers.
- **10-Check Architecture & Freshness Doctor** (`scripts/curriculum-doctor.mjs`, `scripts/integrationDoctor.ts`, `scripts/doctor/`):
  - Enforces the 42-KC Problem Bank graph, cross-verification matrix, unsolved starter guard, 100% offline gate solvability, 4-way `src/`/`server/`/`shared/`/Node boundary firewall, external URL ↔ CSP parity (0 prod wildcards), lazy SDK bundle quarantine, idempotent sync convergence, **global 500-line modularity ceiling (`LEGACY_LINE_CEILINGS = {}`)**, registered test suite guard, and **README Freshness Guard** (`auditReadmeFreshness`).
- **AlphaEvolve Multi-Objective Harness & Trigger Advisor** (`scripts/evolve.mjs`, `scripts/alphaEvolveEngine.ts`, `scripts/alphaEvolveAdvisor.ts`, `scripts/alphaEvolveRunner.ts`):
  - Benchmarks 5 `# EVOLVE-BLOCK` targets (`predict-question-ranker`, `camp-kc-selector`, `preflight-fast-checks`, `quirk-rustc-trigger`, `vite-chunk-topology`) across 4 axes with train/held-out validation splits and Pareto dominance auto-revert.
  - Prints explicit Trigger Advisor guidance after every run so `--propose` or `--repair-failing` is only raised when a benchmark regresses or harder edge cases are added.
- **`src/` — React Workbench Client & Cloud Sync**:
  - `src/utils/cloudSyncClient.ts`, `src/utils/cloudSyncMerge.ts`, `src/hooks/useCloudSync.ts` — Lazy-loaded Firestore persistence, deterministic conflict-free progress/mastery merge, and automatic passing draft & attempt sync.
  - `src/utils/guideCalmCopy.ts` & `src/components/guide/ProactiveSessionConductor.tsx` — Jargon-free Proactive Guide presentation with progressive disclosure.
  - `src/data/curriculumBundles.ts`, `src/data/microSkillGraph.ts`, `src/data/problemBankDb.ts` — Co-located 14-lesson bundles, 42-KC graph, and unified 260-item Problem Bank index.
  - `src/utils/planner/`, `src/hooks/planner/`, `src/components/planner/` — Modular study schedule generator, lock-in rules, exporters, focus timer, and Google Calendar sync.
  - `src/context/` — Single-store `useSyncExternalStore` architecture (`workbenchStore.ts`, `workbenchSlices.ts`, `WorkbenchContext.tsx`).
- **`server/` — Express Execution & AI Proxy**:
  - Routes for `/api/rust/*`, `/api/tutor`, `/api/tutor/stream`, `/api/camp/*`, `/api/mentor/*`, `/api/telemetry`, and `/api/health`, protected by CSP, CSRF/same-origin checks, and rate limiting.

## Adding Lessons, Problems, or Integrations

1. **Lessons & Problems**: Update `src/data/lessons/*.ts`, verifiers (`src/utils/verifiers/*.ts`), and curated Predict/drill/Camp banks registered in `CURRICULUM_BUNDLES`.
2. **External APIs / Heavy SDKs**: Register any new external origin in `shared/externalIntegrations.ts` and wrap heavy optional SDKs via `createLazyModuleLoader` + `LAZY_QUARANTINED_MODULES`.
3. **Keep Docs & Benchmarks Synced**: Run `npm run doctor -- --sync-readme` whenever counts change, then run `npm run verify -- --require-e2e` to validate all 10 doctor audits, unit/integration tests, TypeScript lint, production build, AlphaEvolve fitness, and browser E2E.
