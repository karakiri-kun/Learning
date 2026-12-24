# Mastery Workbench

An interactive learning workbench with **8 active courses**, a **Dual-Track Convergent + Interpretive** architecture, deterministic offline verification, and **100% Local LLM (Ollama / LM Studio) + Offline Reference** guidance. Static assets and edge API routes run on **Cloudflare Workers**, with optional cloud persistence on **Supabase PostgreSQL**.

<!-- AUTO-SYNC:STATS-START -->
| Area | Live Verified Snapshot (auto-checked by `npm run doctor`) |
| --- | --- |
| **Release & Schema** | v2.19.0 · Schema v4 (`AGENTS.md` engineering contract) |
| **Active Courses (8)** | Rust: 14 lessons / 260 items · IEEE 754: 10 modules / 54 items · Probability: 10 modules / 65 items · Linear Algebra: 10 modules / 54 items · Eng. Math IA: 12 modules / 62 items · Signals & Systems: 11 modules / 68 items · Microprocessor: 9 modules / 62 items · German Reading: 12 modules / 84 items |
| **Rust Core Graph** | 14 lessons across 4 bundles (42 KCs, 260 items) |
| **Cloud Sync & Governance** | Google Sign-In + Supabase PostgreSQL RLS & `governance_runtime` (`supabase/migrations/`) |
| **Automated Guards** | 19-check Doctor (`npm run doctor`) + 5-block AlphaEvolve (`npm run evolve -- --check`) |
<!-- AUTO-SYNC:STATS-END -->

## Courses & Tracks

All courses are registered in `src/data/courseCatalog.ts` and share unified FSRS retention, Study Planner schedules, and cloud sync:

| Track | Course | Code | Mode |
| --- | --- | --- | --- |
| Convergent | **Rust Language** | `RUST-101` | Real `rustc` compiler lab (14 lessons, 42 atomic KCs) |
| Convergent | **IEEE Std 754-2019** | `IEEE-754` | Math & bit-layout lab (Clauses 3–11) |
| Convergent | **Probability & Stochastics** | `ENCE605020` | Interactive math lab + 1-Day Cram Studio |
| Convergent | **Linear Algebra (VMLS)** | `EE-ALIN` | Applied vectors, LS, QR & KKT labs |
| Convergent | **Engineering Mathematics IA** | `MA2072` | Classical linear algebra & vector calculus |
| Convergent | **Signals & Systems** | `EE-SNS` | Complex/phasor, ROC & Bode labs |
| Convergent | **Microprocessor Systems** | `EL3012` | ESP32 SoC, GPIO, FreeRTOS & IoT labs |
| Convergent | **German for Reading** | `GER-101` | Mechanical scholarly syntax parsing |

The **Interpretive track** contract (`src/types/interpretive.ts`, `src/data/interpretive/interpretiveCourseRegistry.ts`) supports non-convergent reflective workspaces alongside the convergent courses.

## Platform Highlights

- **Edge & Local Execution**: Cloudflare Workers (`worker/index.ts`) serves production assets and `/api/*` routes; Express (`server.ts`) powers local dev and E2E testing against `play.rust-lang.org` or optional local `rustc`.
- **Zero Cloud AI Keys**: No external LLM API keys are required or shipped. Guidance runs via local LLMs (Ollama / LM Studio) or deterministic offline fallbacks (`shared/offlineFallbacks.ts`).
- **Local-First + Supabase Sync**: Offline IndexedDB outbox syncs seamlessly to Supabase PostgreSQL with Row-Level Security (`supabase/migrations/`).
- **18-Check Automated Guardrails**: `npm run doctor` enforces curriculum solvability, boundaries, CSP parity, styling, product design, test hygiene, and positive-truth docs.

## Quick Start

### Prerequisites

- **Node.js 20+** for development (`npm run dev`), or **Node.js 22.6+** for native TypeScript execution (`npm start`).
- **Optional — Local `rustc`**: Set `RUST_LOCAL_EXECUTION="true"` and `RUST_EDITION="2021"` in `.env` for local compilation (otherwise uses `play.rust-lang.org`).
- **Optional — Supabase Sync**: Configure `supabase-public-config.json` and apply `supabase/migrations/`. Without it, the app runs 100% local-first.

### Run Locally

```bash
npm install
cp .env.example .env
# Optional: edit PORT, APP_URL, RUST_LOCAL_EXECUTION, or RUST_EDITION
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Express + Vite dev server on `PORT` (default `3000`) |
| `npm run doctor` | Run all 18 curriculum, architecture, design, and docs checks |
| `npm run doctor -- --sync-readme` | Refresh the `AUTO-SYNC:STATS` table and run all checks |
| `npm run test` / `npm test` | Run all auto-discovered tests via `scripts/run-tests.mjs` |
| `npm run test:e2e` | Run Playwright browser E2E suite (`scripts/e2e-workbench.mjs`) |
| `npm run lint` | Run strict TypeScript type-checking (`tsc --noEmit`) |
| `npm run build` | Build production client bundle into `dist/` |
| `npm run preview` | Preview the production Vite build locally |
| `npm run evolve` | Run AlphaEvolve multi-objective benchmark & advisor |
| `npm run evolve -- --check` | Strict AlphaEvolve fitness gate across all targets |
| `npm run verify` | Full local gate (`doctor`, `test`, `lint`, `build`, `evolve`) |
| `npm start` | Start production Express server (`node server.ts`) |
| `npm run clean` | Remove build outputs (`dist/` and `server.js`) |
| `npm run autosave` / `npm run autosave:once` | Run git snapshot autosave loop or single pass |

## Documentation Map

- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — System boundaries, courses, verifiers, persistence, and API surface.
- [`AGENTS.md`](./AGENTS.md) — Engineering contract and executable standards bound to `npm run doctor`.
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — Branch, PR, and local verification workflow.
- [`GOVERNANCE.md`](./GOVERNANCE.md) — Project leadership, decision-making, and release authority.
- [`SECURITY.md`](./SECURITY.md) — Vulnerability reporting, RLS, CSP, and local-only AI model.
