# Rust Beginner Workbench

An interactive dark-mode learning workbench for Rust Reference fundamentals (**Chapters 8 & 10**), pairing a real `rustc` execution backend with guided progressive lessons, deterministic task verification, a Mastery quiz & timed sprint trainer, and a spec-locked AI Coding Coach.

## Features

- **8 Progressive Lessons (Rust Reference Ch. 8 & 10)**: Booleans (`§10.1.1`), Numeric Types & Literals (`§10.1.2`, `§8.2.1`), Characters & Unicode Scalars (`§10.1.3`), Tuples & Unit (`§10.1.6`), Arrays (`§10.1.7`), Primitive Casts with `as` (`§8.2.15`), Comparison Operators (`§8.2.8`), and Logical & Boolean Operators (`§8.2.4`, `§8.2.9`).
- **Real `rustc` Execution**: Compiles and runs code via an Express proxy to `play.rust-lang.org` with request coalescing, bounded LRU caching, retry/circuit-breaker protection, and zero-latency local pre-flight lint hints.
- **Guided Practice & Deterministic Verification**: Every lesson includes 3 progressive steps (*Warm-up*, *Hands-on*, *Fix the Error*) checked deterministically against comment-stripped source and real `rustc` output.
- **Mastery & Timed Sprint Modes**: Predict `rustc` behavior before running it, drill under a countdown timer with keyboard shortcuts (`1`–`4` to pick, `Enter` to lock/advance), and verify answers live on `rustc`.
- **Spec-Locked AI Coach & Quirk Chat**: Streams plain-English compiler explanations, checks code against active requirements, generates compiler-verified drills & quizzes via function calling, and falls back deterministically when offline.

## Quick Start

### Prerequisites

- **Node.js 20+** for development (`npm run dev` / `npx tsx server.ts`), or **Node.js 22.6+** if running `npm start` directly with native TypeScript execution (`node server.ts`).
- Optional: a **Gemini API key** (`GEMINI_API_KEY`) for AI Coach, AI Drill Lab, and Quirk Chat features (real `rustc` execution, pre-flight linting, guided verification, and curated Mastery quizzes work even without an API key).
- Optional: a local **`rustc`** installation on `PATH` if you want offline/local compilation (`RUST_LOCAL_EXECUTION=true`).

### Install & Run Locally

```bash
npm install   # or: bun install
cp .env.example .env
# Edit .env and set GEMINI_API_KEY if you want AI Coach features
# Optional: set GEMINI_MODEL_FAST / GEMINI_MODEL_REASONING to override model IDs
# Optional (single-user local dev only): set RUST_LOCAL_EXECUTION="true" and RUST_EDITION="2024"
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Express + Vite development server on port `3000` |
| `npm test` | Run all unit, security, AI router, and curriculum integrity tests |
| `npm run lint` | Run TypeScript strict type checking (`tsc --noEmit` with `"strict": true`) |
| `npm run build` | Build the production client bundle into `dist/` |
| `npm start` | Start the production server (`node server.ts`, requires Node 22.6+ or `npx tsx server.ts`) |
| `npm run clean` | Cross-platform cleanup of `dist/` and `server.js` |

## Project Structure

- `src/data/curriculum.ts` — Single source of truth for lessons, mini-tasks, syntax decoders, glossary terms, and topic guards
- `src/data/lessonRegistry.ts` — Dynamic lesson lookup, ordering, and range helpers
- `src/utils/taskVerifier.ts` — Keyed map of deterministic mini-task verifiers (`BUILT_IN_TASK_VERIFIERS`)
- `src/utils/curriculumIntegrity.ts` — Automated integrity auditor run inside `npm test`
- `server/` — Express API routes (`/api/rust/*`, `/api/tutor`, `/api/tutor/stream`), security headers, rate limiter, Playground proxy, and Gemini router

## Adding or Restructuring Lessons

1. Add or update the lesson entry in `src/data/curriculum.ts` (including `coachNote`, `crossLessonKeywords`, and `topicCheck`).
2. Register deterministic mini-task verifiers in `BUILT_IN_TASK_VERIFIERS` inside `src/utils/taskVerifier.ts` (or via `registerMiniTaskVerifier`).
3. Add curated prediction questions for the lesson in `src/data/masteryBank.ts`.
4. Run `npm test` — the built-in curriculum integrity suite automatically checks for missing verifiers, orphaned IDs, broken step numbers, or missing mastery coverage.
