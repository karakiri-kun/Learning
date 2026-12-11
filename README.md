# Mastery Workbench (Rust, IEEE 754-2019 & Engineering Math)

An interactive dark-mode multi-course learning workbench featuring a top-bar **Course Switcher** across 5 focused engineering & math courses: **Rust Language** (The Rust Reference Chapters 8 & 10), standalone **IEEE Std 754-2019** (Clause 3 floating-point standard unlocked from Lesson 1 with zero Rust prerequisites), **Probability & Stochastics (`ENCE605020`)** and **Signals & Systems (`EE-SNS`)** with dedicated Interactive Math Labs, Scientific & Complex/Phasor Scratchpads, SVG visualizers, and a **1-Day Exam Cram Studio**, plus a ready-for-materials track for **Linear Algebra (`MATH-LA`)**.

<!-- AUTO-SYNC:STATS-START -->
| Area | Live Verified Snapshot (auto-checked by `npm run doctor`) |
| --- | --- |
| **Release & Schema** | v2.10.0 · Schema v4 (Maintainer Console + `AGENTS.md` engineering contract) |
| **Rust & IEEE Curriculum** | 14 lessons across 4 co-located bundles (42 atomic sub-skills, KC 1.1..14.3) |
| **Multi-Course Problem Banks** | Rust: 260 compiler-verified items (42 tasks · 94 Predict · 60 drills · 64 Camp) · IEEE 754: 20 items · Probability: 10 modules / 62 items · Signals & Systems: 11 modules / 65 items |
| **Cloud Sync & Governance** | Unified Google Sign-In + Cloud Firestore persistence & `/governance/runtime` controls (`firestore.rules`, `npm run lint:rules`) |
| **Automated Guards** | 11-check Doctor (`npm run doctor`) + 5-block AlphaEvolve harness (`npm run evolve -- --check`) |
<!-- AUTO-SYNC:STATS-END -->

## Features

- **5-Course Multi-Subject Hub (Duolingo-Style Course Switcher)**:
  - **Rust Language (`RUST-101`, `rustc` Lab)**: 14 progressive lessons across 3 tracks (42 atomic sub-skills, Mastery Gate v4.1) with a cross-course bridge to standalone IEEE 754.
  - **IEEE Std 754-2019 (`IEEE-754`, Standalone `rustc` Lab)**: Independent 4-lesson course (Clause 3 `§3.1–§3.7`: representation levels, binary32/64 bit layouts, subnormals/signed zeros, infinities/NaNs/decimal cohorts) unlocked immediately at Lesson 1/4 with shared verified progress.
  - **Probability & Stochastics (`ENCE605020`, Dedicated Math Lab & 1-Day Cram Studio)**: 10 exam-ready modules (Weeks 1–14: Axioms & Bayes, Counting & Discrete RVs, 6 Discrete Families + Crime Index, Continuous RVs & Copenhagen Switchboard, Bivariate PMF/PDF & CPU Triangle, Covariance & Bivariate Gaussian, Derived RVs & Tower Property, Random Vectors & Linear MMSE, LLN & Central Limit Theorem, and Markov Chains & $P^n$), 62 curated items (36 worked problems + 26 Exam-Trap rapid checks), 10 interactive SVG visualizers (one for every module M1–M10), 100% KaTeX formula rendering, a zero-`eval` Scientific Math Scratchpad, a complete Formula Cheat Sheet, and the **1-Day Exam Cram Studio** (`1-Day` tab: 5-Stage 8h Survival Spine, 15-leaf Distribution Decision Tree, and cross-module No-Hints Mock Exam).
  - **Signals & Systems (`EE-SNS`, Dedicated Math & Complex/Phasor Lab)**: 11 lecture modules (Lectures 01–11: Signals & Operations, System Properties, DT Operator Algebra, Poles & Modes, Z-Transform & ROC, ADC/Nyquist/PCM, Laplace Transform & s-Plane ROC, DT & CT Convolution, Fourier Series & RC Filters, Continuous-Time Fourier Transform, and DTFT/DFT/FFT), 60 curated items (38 worked problems + 22 Exam-Trap rapid checks), 58 KaTeX formulas, 8 interactive SVG visualizers, and a rectangular/polar complex-phasor (`a + bj`, `r∠θ°`) answer engine.
  - **Linear Algebra (`MATH-LA`)**: Dedicated course slot staged with a core 4-part syllabus, ready for lecture materials.
- **Native Meta-Governance, Runtime Integrity & Maintainer Console**:
  - Tracks app version, schema version, and per-course content revisions with automatic returning-learner update banners and zero UI clutter for normal learners.
  - Includes a lazy-loaded **Maintainer Console** (Account menu when signed in as maintainer, `Ctrl+Shift+G`, or `?governance=1`) for live runtime health diagnostics, cache cleanup, JSON report export, and Firestore-backed maintenance banners, feature flags, and course visibility overrides (`/governance/runtime`).
- **14 Code-Lab Lessons Across 3 Tracks (42 Atomic Sub-Skills, Curriculum v4.1)**:
  - **Track I — Core Values & Compound Types (Lessons 1–5, Rust Reference §10.1.1–§10.1.7)**: Bindings, `let` shadowing & `bool` (`§10.1.1`), Numeric Types & Literals (`§10.1.2`, `§8.2.1`), Characters & Unicode Scalars (`§10.1.3`), Tuples & Unit (`§10.1.6`), and Arrays (`§10.1.7`).
  - **Track II — Expressions, Conversions & Bit Representation (Lessons 6–10, Rust Reference §8.2 & Bit Foundations)**: Primitive Casts with `as` (`§8.2.15`), Comparison Operators (`§8.2.8`), Logical & Boolean Operators (`§8.2.4`, `§8.2.9`), Nibble-to-Hex Grouping, Binary Fractions & Scientific Notation (`0b`/`0x`, exact dyadic fractions vs. repeating `0.1`, and `^` XOR vs. power), and Bit Shifts, Masks & `.to_bits()` (`<<`, `>>`, `&`, `|`, field packing, and raw float bit X-rays).
  - **Track III — IEEE Std 754-2019 Clause 3 (Lessons 11–14, IEEE 754-2019 §3.1–§3.7)**: Levels, Radix, Precision & Quantum/ULP Spacing (`p`, `emax`, `emin` — `§3.1–§3.3`), Binary Interchange Bit Layout (`S`, `E`, `T` & Implicit Leading Bit — `§3.4(c)`, `Table 3.5`), Subnormal Numbers & Signed Zeros (`E = 0` — `§3.3`, `§3.4(d)–(e)`), and Infinities, Quiet/Signaling NaNs & Decimal Cohorts (`E = 2^w - 1` — `§3.4(a)–(b)`, `§6.2.1`, `§3.5`, `§3.7`).
- **Centralized App-Layer Study Planner, Focus Timer & Proactive Guide (All 5 Courses)**:
  - Course-independent **Study Plan** drawer & top-bar control (`TopBar` + `AppPlannerDrawer`) supporting multi-course schedules (Rust 14-lesson track, standalone IEEE 754 4-lesson track, Probability & Stochastics 10-module exam track, Signals & Systems 11-module exam track, and syllabus focus sprints for Linear Algebra) with pace presets up to **1-Day Cram · 9h** (`600m/day`), per-course or all-course calendar views, Focus Timer, milestone chimes, desktop notifications, `.ics`/`.md`/`.json` exports, and Google Calendar sync.
  - Unified **Proactive Guide & Inline Ask Guide** across every workspace (`ProactiveSessionConductor` for code labs and `AppCourseConductor` for math & theory tracks)—keeping technical details tucked away until requested.
- **Focused Multi-Tab Workspaces & 3-Stage Mastery Gate v4.1**:
  - Dedicated primary rails tailored to each lab (**Today**, **Roadmap**, **Mastery**, **Reference** in code labs; **Today**, **1-Day** Cram Studio, **Roadmap**, **Bank**, **Formulas** in math workspaces); Rust/IEEE lessons unlock sequentially after passing Guided `rustc` Steps, Lesson Deep Mastery (Predict checks + Bayesian skill mastery + `rustc`-verified coding drill), and Cumulative Synthesis checkpoints at Lessons `3, 5, 8, 10, 12, 14`—100% solvable offline.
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
| `npm run doctor` | Run the 11-check Curriculum, Governance, Architecture & README Freshness Doctor |
| `npm run doctor -- --sync-readme` | Refresh the auto-synced stats table in `README.md` from live codebase counts and re-run all checks |
| `npm run evolve` | Run the 4-axis AlphaEvolve benchmark + Trigger Advisor (tells you whether any `# EVOLVE-BLOCK` needs `--propose`) |
| `npm run evolve -- --check` | Strict gate asserting all 5 `# EVOLVE-BLOCK` targets exist, held-out F1 >= 0.95, and composite score >= 95 |
| `npm run evolve -- --propose <blockId> --apply` | Propose and sandbox-test a Pareto-verified Gemini mutation for a specific `# EVOLVE-BLOCK` |
| `npm run evolve -- --repair-failing` | Automatically propose & sandbox-test mutations *only* for sub-100 `# EVOLVE-BLOCK` targets |
| `npm run verify` | Run the full local verification pipeline (`doctor` → `test` → `lint` → `lint:rules` → `build` → `evolve --check`, plus E2E if server is running) |
| `npm run verify -- --require-e2e` | Run the full pipeline and require the Playwright browser E2E suite to pass |
| `npm test` | Run all unit, SSR component, curriculum integrity, governance, migration, boundary, planner, cloud-merge, security, and API integration tests |
| `npm run test:e2e` | Run the Playwright end-to-end workbench verification suite (`scripts/e2e-workbench.mjs`) |
| `npm run lint` | Run TypeScript strict type checking (`tsc --noEmit`) |
| `npm run lint:rules` | Validate Firestore security rules with `@firebase/eslint-plugin-security-rules` (`eslint firestore.rules`) |
| `npm run build` | Build the production client bundle into `dist/` |
| `npm start` | Start the production server (`node server.ts`, requires Node 22.6+ or `npx tsx server.ts`) |
| `npm run clean` | Cross-platform cleanup of `dist/` and `server.js` |

## Architecture & Automated Guards

- **`AGENTS.md` — AI & Human Maintainer Playbook**:
  - Authoritative engineering contract covering multi-course release workflows, schema migrations, Firestore security invariants, and mandatory verification commands.
- **`shared/` — Browser-Safe Shared Contracts**:
  - `shared/externalIntegrations.ts` — Single source of truth for external client origins (including Firestore & Firebase Auth), Content-Security-Policy (CSP) derivation (`server/middleware/security.ts`), and `LAZY_QUARANTINED_MODULES` bundle rules.
  - `shared/offlineFallbacks.ts` — Deterministic offline fallback engine shared by both Express routes and client resilience helpers.
- **11-Check Architecture, Governance & Freshness Doctor** (`scripts/curriculum-doctor.mjs`, `scripts/integrationDoctor.ts`, `scripts/doctor/`):
  - Enforces the 42-KC Problem Bank graph, cross-verification matrix, unsolved starter guard, 100% offline gate solvability, 4-way `src/`/`server/`/`shared/`/Node boundary firewall, external URL ↔ CSP parity (0 prod wildcards), lazy SDK bundle quarantine, idempotent sync convergence, **global 500-line modularity ceiling (`LEGACY_LINE_CEILINGS = {}`)**, registered test suite guard, **README Freshness Guard**, and the **Governance & AI-Dev Contract** (`package.json` ↔ release manifest version parity, multi-course content fingerprints, live runtime integrity audit, Firestore blueprint/rules parity, and `AGENTS.md` freshness).
- **AlphaEvolve Multi-Objective Harness & Trigger Advisor** (`scripts/evolve.mjs`, `scripts/alphaEvolveEngine.ts`, `scripts/alphaEvolveAdvisor.ts`, `scripts/alphaEvolveRunner.ts`):
  - Benchmarks 5 `# EVOLVE-BLOCK` targets (`predict-question-ranker`, `camp-kc-selector`, `preflight-fast-checks`, `quirk-rustc-trigger`, `vite-chunk-topology`) across 4 axes with train/held-out validation splits and Pareto dominance auto-revert.
  - Prints explicit Trigger Advisor guidance after every run so `--propose` or `--repair-failing` is only raised when a benchmark regresses or harder edge cases are added.
- **`src/` — React Workbench Client, Meta-Governance & Cloud Sync**:
  - `src/utils/governance/` & `src/components/governance/` — Unified multi-course release manifest, returning-learner update detection, live runtime integrity diagnostics, and lazy-loaded Firestore Maintainer Console.
  - `src/utils/cloudSyncClient.ts`, `src/utils/cloudSyncMerge.ts`, `src/hooks/useCloudSync.ts` — Lazy-loaded Firestore persistence, deterministic conflict-free progress/mastery merge, and automatic passing draft & attempt sync.
  - `src/utils/guideCalmCopy.ts` & `src/components/guide/ProactiveSessionConductor.tsx` — Jargon-free Proactive Guide presentation with progressive disclosure.
  - `src/data/curriculumBundles.ts`, `src/data/microSkillGraph.ts`, `src/data/unifiedProblemBankDb.ts` — Co-located 14-lesson bundles, 42-KC graph, and partitioned multi-course Problem Banks.
  - `src/utils/planner/`, `src/hooks/planner/`, `src/components/planner/` — Modular study schedule generator, lock-in rules, exporters, focus timer, and Google Calendar sync.
  - `src/context/` — Single-store `useSyncExternalStore` architecture (`workbenchStore.ts`, `workbenchSlices.ts`, `WorkbenchContext.tsx`).
- **`server/` — Express Execution & AI Proxy**:
  - Routes for `/api/rust/*`, `/api/tutor`, `/api/tutor/stream`, `/api/camp/*`, `/api/mentor/*`, `/api/telemetry`, and `/api/health`, protected by CSP, CSRF/same-origin checks, and rate limiting.

## Adding Lessons, Courses, or Integrations

Follow [`AGENTS.md`](./AGENTS.md) for the complete contributor & AI-developer checklist:
1. **Lessons & Courses**: Update `src/data/lessons/*.ts` (or `src/data/courses/*`), verifiers (`src/utils/verifiers/*.ts`) or KaTeX overrides (`src/utils/math/mathExpressionLatex.ts`), and register counts in `src/utils/governance/releaseManifest.ts` (`COURSE_RELEASE_MANIFEST`, `WORKBENCH_APP_VERSION`, `RELEASE_CHANGELOG`) + `package.json`.
2. **External APIs / Heavy SDKs**: Register any new external origin in `shared/externalIntegrations.ts` and wrap heavy optional SDKs via `createLazyModuleLoader` + `LAZY_QUARANTINED_MODULES`.
3. **Keep Docs, Rules & Benchmarks Synced**: Run `npm run doctor -- --sync-readme` whenever counts change, then run `npm run verify -- --require-e2e` to validate all 11 doctor audits, unit/integration tests, TypeScript lint, Firestore security rules lint, production build, AlphaEvolve fitness, and browser E2E.
