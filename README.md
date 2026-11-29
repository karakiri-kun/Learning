# Rust Beginner Workbench

An interactive dark-mode learning workbench for **The Rust Reference (Chapters 8 & 10)**, **bit-level data representation**, and **IEEE Std 754-2019 Clause 3** floating-point formats, pairing a real `rustc` execution backend with 14 progressive lessons across 3 curriculum tracks, declarative deterministic task verification, a 7-round Training Camp Examiner, a Mastery quiz & timed sprint trainer, an AI Mastery Mentor, and a spec-locked AI Coding Coach.

## Features

- **14 Progressive Lessons Across 3 Tracks (42 Guided Mini-Tasks, Curriculum v3)**:
  - **Track I — Core Values & Compound Types (Lessons 1–5, Rust Reference §10.1.1–§10.1.7)**: Bindings, `let` shadowing & `bool` (`§10.1.1`), Numeric Types & Literals (`§10.1.2`, `§8.2.1`), Characters & Unicode Scalars (`§10.1.3`), Tuples & Unit (`§10.1.6`), and Arrays (`§10.1.7`).
  - **Track II — Expressions, Conversions & Bit Representation (Lessons 6–10, Rust Reference §8.2 & Bit Foundations)**: Primitive Casts with `as` (`§8.2.15`), Comparison Operators (`§8.2.8`), Logical & Boolean Operators (`§8.2.4`, `§8.2.9`), Nibble-to-Hex Grouping, Binary Fractions & Scientific Notation (`0b`/`0x`, exact dyadic fractions vs. repeating `0.1`, and `^` XOR vs. power), and Bit Shifts, Masks & `.to_bits()` (`<<`, `>>`, `&`, `|`, field packing, and raw float bit X-rays).
  - **Track III — IEEE Std 754-2019 Clause 3 (Lessons 11–14, IEEE 754-2019 §3.1–§3.7)**: Levels, Radix, Precision & Quantum/ULP Spacing (`p`, `emax`, `emin` — `§3.1–§3.3`), Binary Interchange Bit Layout (`S`, `E`, `T` & Implicit Leading Bit — `§3.4(c)`, `Table 3.5`), Subnormal Numbers & Signed Zeros (`E = 0` — `§3.3`, `§3.4(d)–(e)`), and Infinities, Quiet/Signaling NaNs & Decimal Cohorts (`E = 2^w - 1` — `§3.4(a)–(b)`, `§6.2.1`, `§3.5`, `§3.7`).
- **Real `rustc` Execution**: Compiles and runs code via an Express proxy to `play.rust-lang.org` (or local `rustc`) with reference-counted request coalescing, priority concurrency limits, bounded LRU caching, retry/circuit-breaker protection, and zero-latency local pre-flight lint hints.
- **Guided Practice & Declarative Verification**: Every lesson includes 3 progressive steps (*Warm-up*, *Hands-on*, *Fix the Error*) checked deterministically against comment-stripped source (`defineTaskVerifier`, `extractLetBindings`, boolean truth-table evaluation, commutative expressions, and bitmask equivalents) plus real `rustc` stdout/stderr.
- **Rust Training Camp, Mastery & Timed Sprint Modes**: 7-round multi-format Examiner probing core Rust Reference and IEEE 754 Clause 3 nuances, 40 curated compiler-prediction questions with balanced choices, Bayesian + forgetting-curve skill mastery scoring, and timed sprints.
- **Spec-Locked AI Coach, Quirk Chat & Mastery Mentor**: Streams plain-English compiler explanations, grades code against active task/drill requirements, generates compiler-verified drills and Predict quizzes via tool calling, coaches across sessions via the docked AI Mentor drawer, and falls back deterministically when offline.
- **Self-Aware Curriculum Upgrades & Slug-Aware Backups**: Lessons and mini-tasks carry immutable semantic slugs and `contentRevision` metadata. Returning learners on older saved state or `rust-workbench-progress.v1` backups are safely migrated to v3 (preserving code buffers, completions, and Q&A history) and shown targeted one-click redo/bridge recommendations; exports use slug-aware `rust-workbench-progress.v2` JSON.

## Quick Start

### Prerequisites

- **Node.js 20+** for development (`npm run dev` / `npx tsx server.ts`), or **Node.js 22.6+** if running `npm start` directly with native TypeScript execution (`node server.ts`).
- Optional: a **Gemini API key** (`GEMINI_API_KEY`) for AI Coach, AI Drill Lab, Training Camp Examiner, AI Mentor, and Quirk Chat features (real `rustc` execution, pre-flight linting, guided verification, and all 40 curated Mastery quizzes work without an API key).
- Optional: a local **`rustc`** installation on `PATH` for offline/local compilation (`RUST_LOCAL_EXECUTION=true`).

### Install & Run Locally

```bash
npm install   # or: bun install
cp .env.example .env
# Edit .env and set GEMINI_API_KEY if you want AI Coach / Mentor / Camp features
# Optional: set GEMINI_MODEL_FAST / GEMINI_MODEL_REASONING to override model IDs
# Optional (single-user local dev only): set RUST_LOCAL_EXECUTION="true" and RUST_EDITION="2024"
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Express + Vite development server on port `3000` |
| `npm test` | Run unit, SSR component, curriculum integrity, migration, security, and API integration tests |
| `npm run test:e2e` | Run end-to-end workbench verification script (`scripts/e2e-workbench.mjs`) |
| `npm run lint` | Run TypeScript strict type checking (`tsc --noEmit`) |
| `npm run build` | Build the production client bundle into `dist/` |
| `npm start` | Start the production server (`node server.ts`, requires Node 22.6+ or `npx tsx server.ts`) |
| `npm run clean` | Cross-platform cleanup of `dist/` and `server.js` |

## Project Structure

- `src/data/curriculumBundles.ts` — Co-located bundle registry (`CURRICULUM_BUNDLES`) uniting each module's lessons, deterministic verifiers, and curated Predict questions in one place
- `src/data/lessons/` — Modular track lesson specs (`scalarLessons.ts`, `compoundLessons.ts`, `operatorLessons.ts`, `ieee754PrelimLessons.ts`, `ieee754Lessons.ts`, `rules.ts`)
- `src/data/lessonRegistry.ts` — Derived lookups by numeric ID or immutable semantic slug, 3-track metadata (`TRACK_META`), adjacency/boundary helpers, and dynamic ranges
- `src/data/curriculumManifest.ts` & `src/utils/curriculumMigration.ts` — Curriculum version manifest (`CURRICULUM_VERSION`), legacy v2→v3 safe migration engine, and personalized upgrade/redo report builder
- `src/utils/verifiers/` & `src/utils/taskVerifier.ts` — Declarative `defineTaskVerifier` builder, AST-light binding/truth-table helpers, and `BUILT_IN_TASK_VERIFIERS` derived from `CURRICULUM_BUNDLES`
- `src/utils/curriculumIntegrity.ts` — Automated integrity gate (run inside `npm test`) verifying unique IDs/slugs, positive `contentRevision`, verifier coverage, forbidden starter syntax, and mastery bank coverage
- `src/context/` — Single-store `useSyncExternalStore` workbench state (`workbenchStore.ts`, `workbenchSlices.ts`, `WorkbenchContext.tsx`) with shallow selector slicing
- `server/` — Express API routes (`/api/rust/*`, `/api/tutor`, `/api/tutor/stream`, `/api/camp/*`, `/api/mentor/*`, `/api/telemetry`), CSRF/origin & rate-limit guards, local `rustc` runner, Rust Playground proxy, and Gemini AI router

## Adding or Restructuring Lessons

1. Add or update the lesson entry in the appropriate `src/data/lessons/*.ts` module with a unique immutable `slug`, positive `contentRevision`, `track`, `primarySkill`, `secondarySkills`, `coachNote`, `crossLessonKeywords`, `topicCheck`, and per-task `slug`s.
2. Add the lesson's deterministic mini-task verifiers in `src/utils/verifiers/*.ts` (using `defineTaskVerifier` from `src/utils/verifiers/helpers.ts`) and curated Predict questions in `src/data/mastery/*.ts`.
3. Register any brand-new module once in `CURRICULUM_BUNDLES` (`src/data/curriculumBundles.ts`) — `DEFAULT_LESSONS`, `BUILT_IN_TASK_VERIFIERS`, `MASTERY_PREDICT_BANK`, `SKILL_FOCUS_META`, and `lessonRegistry` all derive from it automatically.
4. If reordering existing lessons or upgrading a task's core concept, bump `CURRICULUM_VERSION` / `contentRevision` and add an entry to `src/data/curriculumManifest.ts` so returning learners are migrated safely.
5. Run `npm test` — the curriculum integrity and migration suites automatically catch missing verifiers, duplicate or missing slugs, broken step numbering, or uncovered mastery lessons.
