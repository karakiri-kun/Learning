# Rust Beginner Workbench

An interactive dark-mode learning workbench for **The Rust Reference (Chapters 8 & 10)**, **bit-level data representation**, and **IEEE Std 754-2019 Clause 3** floating-point formats. It pairs a real `rustc` execution backend with 14 progressive lessons across 3 curriculum tracks, **Mastery Gate v4.1** (3-stage progression + 6 cumulative synthesis checkpoints), an **Adaptive Study Planner & Focus Timer** (with Strict Lock-In, built-in notifications, open-format `.ics`/`.md`/`.json` exports, and optional Google Calendar sync), a 7-round Training Camp Examiner, a Mastery quiz & timed sprint trainer, an AI Mastery Mentor, and a spec-locked AI Coding Coach.

## Features

- **14 Progressive Lessons Across 3 Tracks (42 Guided Mini-Tasks, Curriculum v4.1)**:
  - **Track I — Core Values & Compound Types (Lessons 1–5, Rust Reference §10.1.1–§10.1.7)**: Bindings, `let` shadowing & `bool` (`§10.1.1`), Numeric Types & Literals (`§10.1.2`, `§8.2.1`), Characters & Unicode Scalars (`§10.1.3`), Tuples & Unit (`§10.1.6`), and Arrays (`§10.1.7`).
  - **Track II — Expressions, Conversions & Bit Representation (Lessons 6–10, Rust Reference §8.2 & Bit Foundations)**: Primitive Casts with `as` (`§8.2.15`), Comparison Operators (`§8.2.8`), Logical & Boolean Operators (`§8.2.4`, `§8.2.9`), Nibble-to-Hex Grouping, Binary Fractions & Scientific Notation (`0b`/`0x`, exact dyadic fractions vs. repeating `0.1`, and `^` XOR vs. power), and Bit Shifts, Masks & `.to_bits()` (`<<`, `>>`, `&`, `|`, field packing, and raw float bit X-rays).
  - **Track III — IEEE Std 754-2019 Clause 3 (Lessons 11–14, IEEE 754-2019 §3.1–§3.7)**: Levels, Radix, Precision & Quantum/ULP Spacing (`p`, `emax`, `emin` — `§3.1–§3.3`), Binary Interchange Bit Layout (`S`, `E`, `T` & Implicit Leading Bit — `§3.4(c)`, `Table 3.5`), Subnormal Numbers & Signed Zeros (`E = 0` — `§3.3`, `§3.4(d)–(e)`), and Infinities, Quiet/Signaling NaNs & Decimal Cohorts (`E = 2^w - 1` — `§3.4(a)–(b)`, `§6.2.1`, `§3.5`, `§3.7`).
- **3-Stage Mastery Gate v4.1 & 6 Cumulative Synthesis Checkpoints**:
  - Every lesson unlocks sequentially only after passing **Stage 1 (Guided `rustc` Steps)**, **Stage 2 (Lesson Deep Mastery: Predict-rustc recall + Bayesian skill mastery + `rustc`-verified coding drill)**, and at milestone Lessons `3, 5, 8, 10, 12, 14` **Stage 3 (Cumulative Synthesis Sprint & cross-lesson coding drill)**.
  - All 14 lessons and all 6 synthesis checkpoints are **100% solvable offline** using curated drills and Predict banks without an AI key (verified automatically by `npm run doctor`).
- **Study-First Layout, Adaptive Study Planner & Focus Timer**:
  - Dedicated 5-tab left pane (`Plan`, `Lesson`, `Lessons`, `Mastery`, `Quirks`) with zero horizontal scrolling.
  - **Calm First-Visit Onboarding**: Side-by-side comparison between **Option 1: Fast-Track Autopilot** (1-click `120m/day`, `7d/wk`, Strict Lock-In, 1d/3d/7d spaced reviews) and **Option 2: Custom Schedule** (custom daily minutes, study days, start time, and Guided / Firm / Strict enforcement).
  - **Focus Timer & Strict Lock-In**: Live countdown in both UI and browser tab title, break cadence, Web Audio milestone chimes, in-app toast center, optional desktop notifications, quiet hours, and Strict Lock-In navigation guards with early-exit reason logging.
  - **Open-Format Exports & Optional Google Calendar Direct Sync**: Export schedules anytime to RFC 5545 `.ics` (Apple Calendar, Thunderbird, Nextcloud, Outlook), `.md` (Obsidian/Logseq checklist), or `.json`, or connect Google Calendar for 2-pass idempotent sync (Firebase Auth & Google Calendar client are strictly lazy-loaded on click—0 KB paid on initial page load).
- **Real `rustc` Execution & Declarative Verification**:
  - Compiles and runs code via an Express proxy to `play.rust-lang.org` (or local `rustc`) with reference-counted request coalescing, priority concurrency limits, bounded LRU caching, retry/circuit-breaker protection, and zero-latency local pre-flight lint hints.
  - Guided steps are checked deterministically against comment-stripped source (`defineDeclarativeTaskVerifier`, `defineTaskVerifier`, `extractLetBindings`, boolean truth-table evaluation, symbolic integer formulas, and bitmask equivalents) plus real `rustc` stdout/stderr.
- **Rust Training Camp, Mastery & AI Coach / Mentor**:
  - 7-round multi-format Training Camp Examiner, curated compiler-prediction bank with Bayesian + forgetting-curve mastery tracking, streaming AI Coding Coach, Quirk Chat, docked AI Mastery Mentor, and deterministic offline fallbacks shared between client and server.
- **Full-Fidelity Slug-Aware Progress Backups (`v2`)**:
  - Exports and restores lessons, guided steps, code buffers, mastery stats, Training Camp frontier, Mentor history, curriculum rules, **and Study Planner state** (schedule config, completed block history, focus session logs, and notification preferences).
  - Restoring a backup automatically migrates legacy `v1` payloads and **re-reconciles & rebalances pending Study Planner blocks** so restored schedules stay 100% in sync with restored lesson progress.

## Quick Start

### Prerequisites

- **Node.js 20+** for development (`npm run dev` / `npx tsx server.ts`), or **Node.js 22.6+** if running `npm start` directly with native TypeScript execution (`node server.ts`).
- **Optional — Gemini API key** (`GEMINI_API_KEY`): Enables AI Coach, AI Drill Lab, Training Camp Examiner, AI Mentor, and Quirk Chat. Real `rustc` execution, pre-flight linting, guided verification, Study Planner, open exports, and all offline Mastery Gate checkpoints work without an API key.
- **Optional — Local `rustc`**: Install `rustc` on `PATH` and set `RUST_LOCAL_EXECUTION=true` for offline/local compilation.
- **Optional — Google Calendar Sync (Forks / Self-Hosting)**: Direct Google Calendar sync uses client-side Firebase Auth (`GoogleAuthProvider` with `calendar.events` scope) configured via `firebase-applet-config.json` at the repo root. If you fork or self-host this repo, you can either supply your own Firebase Web App config in `firebase-applet-config.json` (the server automatically pins its `authDomain` in the production CSP with zero wildcards) or omit/leave it disconnected—the entire workbench and `.ics`/`.md`/`.json` calendar exports work 100% locally without Google or Firebase.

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
| `npm run doctor` | Run the 7-check Curriculum & Architecture Doctor (matrix, starter guard, offline gate simulator, 4-way boundary firewall, external URL ↔ CSP guard, lazy SDK quarantine, idempotent sync & global 500-line ceiling) |
| `npm run verify` | Run the full local verification pipeline (`doctor` → `test` → `lint` → `build`, plus E2E if server is running) |
| `npm run verify -- --require-e2e` | Run the full pipeline and require the Playwright browser E2E suite to pass |
| `npm test` | Run all unit, SSR component, curriculum integrity, migration, boundary, planner, security, and API integration tests |
| `npm run test:e2e` | Run the Playwright end-to-end workbench verification suite (`scripts/e2e-workbench.mjs`) |
| `npm run lint` | Run TypeScript strict type checking (`tsc --noEmit`) |
| `npm run build` | Build the production client bundle into `dist/` |
| `npm start` | Start the production server (`node server.ts`, requires Node 22.6+ or `npx tsx server.ts`) |
| `npm run clean` | Cross-platform cleanup of `dist/` and `server.js` |

## Architecture & Boundaries

- **`shared/` — Browser-Safe Shared Contracts**:
  - `shared/externalIntegrations.ts` — Single source of truth for external client origins, Content-Security-Policy (CSP) derivation (`server/middleware/security.ts`), and `LAZY_QUARANTINED_MODULES` bundle rules.
  - `shared/offlineFallbacks.ts` — Single deterministic offline fallback engine shared by both Express routes and client resilience helpers.
- **4-Way Boundary Firewall** (enforced by `scripts/integrationDoctor.ts` in `npm run doctor` & `npm test`):
  - `server/` production files may never import from `src/` (must use `shared/*`).
  - `src/` production files may never import from `server/` or Node.js built-ins (`node:*`, `fs`, `path`, etc.).
  - `shared/` files must remain 100% browser-safe pure domain facades (no `node:*`, `server/`, or React `components`/`hooks`/`context` imports).
  - Every non-data, non-test `.ts`/`.tsx` file in `src/`, `server/`, and `shared/` inherits a **global 500-line default modularity ceiling** (with tighter caps on decomposed modules and frozen legacy caps).
- **`src/` — React Workbench Client**:
  - `src/data/curriculumBundles.ts` & `src/data/lessons/` — Co-located 3-track curriculum bundles (`CURRICULUM_BUNDLES`), immutable semantic slugs (`lessonRegistry.ts`), and versioned migration manifest (`curriculumManifest.ts`).
  - `src/utils/verifiers/` & `src/utils/taskVerifier.ts` — Declarative `defineDeclarativeTaskVerifier` / `defineTaskVerifier` DSL and AST-light Rust helpers.
  - `src/utils/studyPlannerEngine.ts`, `src/utils/plannerBackup.ts`, `src/utils/idempotentSyncEngine.ts`, `src/utils/googleCalendarSync.ts` — Adaptive study scheduling, full-fidelity backup reconciliation, and generic 2-pass idempotent sync engine.
  - `src/hooks/planner/` & `src/components/planner/` — Modular planner hooks (`usePlannerSchedule`, `useFocusTimer`, `usePlannerNotifications`, `useStrictLockIn`, `useGoogleCalendarSync`) and focused UI cards (`ScheduleModeBanner`, `FocusTimerCard`, `TodayBlockList`, `PlannerExportBar`, `NotificationPrefsSection`, `GoogleCalendarSyncCard`).
  - `src/context/` — Single-store `useSyncExternalStore` state (`workbenchStore.ts`, `workbenchSlices.ts`, `WorkbenchContext.tsx`) with shallow selector slicing (`useGoogleCalendarSlice`, `usePlannerState`, `useLessonPaneState`, etc.).
- **`server/` — Express Execution & AI Proxy**:
  - Routes for `/api/rust/*`, `/api/tutor`, `/api/tutor/stream`, `/api/camp/*`, `/api/mentor/*`, `/api/telemetry`, and `/api/health`.
  - CSP derived directly from `shared/externalIntegrations.ts` + pinned `firebase-applet-config.json` `authDomain`, CSRF/same-origin guard, rate limiting, local `rustc` runner, Rust Playground proxy, and Gemini AI router.
- **`scripts/` — Verification & Tooling**:
  - `scripts/integrationDoctor.ts` & `scripts/curriculum-doctor.mjs` — Automated 7-check architecture & curriculum doctor.
  - `scripts/verify-all.mjs` & `scripts/e2e-workbench.mjs` — One-command verification and full-loop Playwright E2E runner.

## Adding or Restructuring Lessons & Integrations

1. **Lessons**: Add/update the lesson in `src/data/lessons/*.ts` with an immutable `slug`, positive `contentRevision`, `track`, `primarySkill`, `secondarySkills`, `coachNote`, `crossLessonKeywords`, `topicCheck`, and per-task `slug`s, then add deterministic verifiers (`src/utils/verifiers/*.ts`) and curated Predict/drill items registered in `CURRICULUM_BUNDLES` (`src/data/curriculumBundles.ts`).
2. **External APIs / Heavy SDKs**: Register any new external origin in `shared/externalIntegrations.ts` (never hand-edit CSP strings separately) and wrap heavy optional SDKs via `createLazyModuleLoader` (`src/utils/lazyClientModule.ts`) + `LAZY_QUARANTINED_MODULES`.
3. **Verify**: Run `npm run verify -- --require-e2e` — `doctor`, 200+ unit/integration tests, TypeScript lint, production build, and browser E2E automatically validate every invariant.
