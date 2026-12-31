# Mastery Workbench — Platform & Runtime Standard

Rooted in `docs/APP_CONSTITUTION.md` (Articles VI, VII) and enforced by Doctor Check `[19]` (`scripts/doctor/platformRuntimeAudit.ts`). Every backend, edge worker, database migration, static asset header, and browser storage contract must satisfy these four laws.

---

## 1. `supabase/` SQL Migration Security Law

Every migration under `supabase/migrations/*.sql` is treated as production security infrastructure:

1. **Mandatory Row-Level Security (RLS)**: Every `create table` statement in the `public` schema must have a matching `alter table ... enable row level security` statement in the migrations corpus.
2. **Hardened `SECURITY DEFINER` Functions**: Every `security definer` function definition must explicitly lock its search path with `set search_path = ''` (or `set search_path = pg_catalog`) so privilege-escalated functions cannot be hijacked via schema shadowing.
3. **Explicit RLS + Table Grant Parity**: Every RLS policy for `anon` or `authenticated` must be paired with explicit table-level `grant` statements so Postgres never fails with `42501` permission denied, while internal schemas remain revoked from client roles.
4. **Zero Public PII Leaks**: Never expose personal email addresses in publicly readable tables; record opaque `updated_by_uid` values and gate governance writes behind `public.admin_roles`.

---

## 2. `public/` Edge Headers & Service Worker Integrity Law

Static delivery under `public/` must preserve browser security posture and prevent stale-asset cache poisoning:

1. **Security Header Baseline (`public/_headers`)**: `public/_headers` must exist and declare `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy` alongside the Content-Security-Policy derived from `shared/externalIntegrations.ts`.
2. **Cache-Poisoning Guard (`public/sw.js`)**: `public/sw.js` must exist and reject `text/html` responses for `/assets/` requests (evicting poisoned cache entries and returning `404` instead of caching SPA fallback HTML as JavaScript/CSS).
3. **Immutable vs. No-Cache Split**: Hashed bundles under `/assets/*` use immutable long-lived caching; `/index.html`, `/sw.js`, `/manifest.webmanifest`, and `/offline-manifest.json` use `no-cache`.
4. **Zero-Surprise-Reload Service Worker Lifecycle**: `public/sw.js` must never call `self.skipWaiting()` unconditionally inside `install`, and client code must never auto-reload on `controllerchange`; rely on network-first navigate (4s timeout) plus `vite:preloadError` recovery.

---

## 3. `worker/` & `server/` Route Surface Parity Law

Cloudflare Workers (`worker/index.ts`) and the local Express runtime (`server/routes/rustRoutes.ts`, `server/routes/runtimeRoute.ts`, `server.ts`) share one canonical HTTP API contract:

1. **Single Canonical Route Manifest**: Every literal `/api/...` route registered in `worker/index.ts` and `server/routes/*.ts` must belong to `LIVE_API_ROUTES` in `scripts/doctor/docsStandardAudit.ts` (`/api/health`, `/api/runtime/capabilities`, `/api/rust/execute`, `/api/rust/warm`, `/api/chess/import`, `/api/ai/coach`).
2. **No Shadow or Undocumented Endpoints**: Adding a new backend endpoint requires registering it in `LIVE_API_ROUTES`, implementing parity across `worker/` and `server/`, and documenting it under Doctor Check `[9]`.
3. **Strict `worker/` Boundary Firewall**: Files under `worker/` execute in the Cloudflare Workers isolate runtime and must never import from `src/` or `server/`.
4. **Loopback & Same-Origin Guards**: Mutating Rust execution endpoints enforce same-origin checks and rate limiting in both edge and local runtimes.

---

## 4. Browser Storage Sovereignty

Client persistence remains local-first, auditable, and safe to evict selectively:

1. **Central Storage Registry (`src/utils/storageRegistry.ts`)**: All browser persistence backends (`localStorage`, `sessionStorage`, and `indexedDB`) are governed by declared Object Identity (`key`, `backend`, `category`, `owner`) in `src/utils/storageRegistry.ts` — zero unregistered shadow keys or databases (enforced by Doctor Check `[19]`).
2. **Safe Cache Eviction**: Non-essential `cache` keys may be cleared by `clearNonEssentialStorageCaches()` without ever touching learner `progress` or `preference` keys.
3. **Versioned Migrations**: Any schema change to persisted learner snapshots must bump schema versions with deterministic merge/migration coverage in `src/utils/cloudSyncMerge.ts`.
4. **Fail-Loud Write Durability & Persistent Storage**: Every `User Data` IndexedDB store registered with `category: 'progress'` in `src/utils/storageRegistry.ts` MUST propagate write errors loudly (never silently swallowing `.put(` failures into a RAM-only `catch {}`), handle both `tx.onerror` and `tx.onabort` on write transactions, and request `navigator.storage?.persist?.()` so browsers do not silently evict durable learner data (enforced repo-wide by Doctor Check `[19]`).

---

## 5. On-Device Browser AI Runtime Law

In-browser WebGPU AI inference must stay hardware-gated, isolated from the UI thread, honest about readiness, and cleanly evictable:

1. **Hardware-Tiered Model Gating & Pre-Flight OOM Guard**: Every in-browser AI model tier (`e2b`, `e4b`) must declare measured shard-safe `minBufferMb`, `minStorageMb`, `requiresShaderF16`, and `maxContextTokens <= 4096` in `WEBGPU_MODEL_TIERS` (`src/utils/ai/webGpuLlmClient.ts`), and `src/utils/ai/webGpuWorkerClient.ts` must run a mandatory pre-flight `probeWebGpuCapability()` gate before loading weights or generating inside the worker.
2. **Approved LLM Model Registry & Capability Floor**: Approved workbench models must be permissively licensed (`Apache-2.0`/`MIT`), support reasoning/thinking, and clear `MMLU-Pro >= 50%` (strictly **Gemma 4 E2B** & **Gemma 4 E4B** for on-device/local, plus `@cf/google/gemma-4-26b-a4b-it` — Apache-2.0, `82.6%` MMLU-Pro — as the optional Edge AI tier with `chat_template_kwargs: { enable_thinking: false }`, Tiered 1A Guest `2 req/min` / `450 <= GUEST_MAX_TOKENS <= 800`, and 1B Verified Supabase user `10 req/min` / `600 <= AUTH_MAX_TOKENS <= 1,024` rate limiting and graceful degradation when `env.AI` is absent or quota-exhausted); sub-1B models (`< 1B` params) are prohibited — fail closed on below-gate GPUs instead of downgrading or OOM-crashing.
3. **Mandatory Web Worker Isolation**: Heavy in-browser inference SDKs (`@huggingface/transformers`, `onnxruntime-web`) may only be imported inside dedicated Web Worker modules (`*.worker.ts`), never on the React main thread.
4. **Zero-Stub Runtime Honesty**: Any browser-native AI mode exposed in settings must route through a wired runtime loader or fail closed with deterministic hardware/fallback feedback.
5. **Explicit Weight Cache Sovereignty**: Multi-GB browser model weights live in an explicit named cache with a one-click clear helper (`clearWebGpuModelCache()`) that never touches learner progress or preferences.
6. **Web-First Default & Single Router**: `DEFAULT_LOCAL_AI_CONFIG.mode = 'auto'`; feature modules must route inference through `streamLocalLlmChat()` in `src/utils/ai/localLlmClient.ts`, never importing `webGpuLlmClient` directly.

---

## 6. Hosting, Deployment & Server Health Law

Production hosting, Cloudflare Workers deployment, and local Express runtime parity must preserve bounded asset sizes, deterministic timeouts, and uncached readiness probes:

1. **Static Asset Ceilings (`dist/`)**: Every built asset in `dist/` (all file types: `.js`, `.wasm`, `.png`, `.json`, etc.) must stay `<= 10 MiB` (well below Cloudflare Workers Static Assets' 25 MiB hard ceiling) and total `dist/` size must stay `<= 40 MiB`.
2. **Deployment Config Contract (`wrangler.jsonc`)**: `wrangler.jsonc` must declare `main: "worker/index.ts"`, `assets.directory: "./dist"`, `assets.not_found_handling: "single-page-application"`, `assets.run_worker_first` containing `"/api/*"`, and `observability.enabled: true`.
3. **Outbound Upstream Timeouts & Mutating Route Guards**: Every `Request` object across `src/`, `worker/`, and `server/routes/` (every production `fetch(` / `fetchImpl(` call) must bind an `AbortController` or `AbortSignal` timeout (enforced by Doctor Check `[19]`), and every mutating `/api/*` route in `worker/index.ts` must enforce same-origin and rate-limit guards.
4. **Uncached Health Probe (`/api/health`)**: Both `worker/index.ts` and the Express server (`server.ts` / `server/routes/runtimeRoute.ts`) must expose `/api/health` with `Cache-Control: no-store` returning `ok: true` and `ready: true`.
5. **Stateless Host Portability**: `worker/` remains stateless and mirrored by `server/` with zero proprietary storage bindings required for core study flows. Optional edge bindings (`env.AI`) degrade gracefully (`503`) so core study and Express `server/` remain 100% portable without Cloudflare lock-in.

---

## 7. Network Connectivity & Offline-First Degradation Law

Browser connectivity transitions must degrade gracefully without breaking local study or firing doomed network calls:

1. **Local-First Guarantee**: Core study, FSRS-6, already-imported Chess games & Analytics, Play vs. Lozza, and cached WebGPU weights remain 100% usable offline.
2. **Proactive Offline Honesty**: Network-only actions (Chess.com/Lichess sync, PvP matchmaking, uncached WebGPU downloads) check connectivity upfront via `useNetworkStatus()` (`src/hooks/useNetworkStatus.ts`) and surface an honest offline cue instead of firing doomed `fetch()` calls.
3. **Zero-Reload Recovery**: Online/offline state subscribes to browser `online` and `offline` events so controls re-enable automatically when connectivity returns.

---

## 8. Resource, Memory & OOM Risk Law

Runtime memory, GPU buffers, browser storage, and background workers must stay strictly bounded and cleanly disposable:

1. **GPU & Buffer Gates (Pre-Flight OOM Prevention)**: GPU/WebGPU workloads declare measured, shard-safe `minBufferMb`, `minStorageMb`, and `requiresShaderF16` ceilings and pass a mandatory pre-flight probe (`probeWebGpuCapability()`) before allocating GPU buffers.
2. **Bounded Allocations & Context Ceilings**: Every unbounded stream or payload enforces an explicit hard cap — in-browser LLM context (`<= 4,096` tokens), API request bodies (`<= 100 KB`), external sync batches (`<= 50` games/sync), and static assets (`<= 10 MiB`).
3. **Worker & Handle Disposal (Memory Leak Prevention)**: Every module in `src/` that instantiates `new Worker(` MUST pair it with an explicit `.terminate()` lifecycle (`dispose()` / `unload()`) so workers never leak memory across sessions (enforced by Doctor Check `[19]`).
4. **Storage Quota Honesty**: Multi-GB browser caches check `navigator.storage.estimate()` upfront and expose a 1-click eviction path (`clearWebGpuModelCache()`).

---

## 9. Streaming, Reasoning-Channel & AI Token Efficiency Law

All streaming LLM completions across Edge AI, Ollama, and WebGPU must treat **AI Tokens** as a first-class bounded resource, preserve reasoning-channel honesty, and maintain clean stream lifecycles:

1. **Single Canonical SSE Parser (`shared/openAiStream.ts`)**: All OpenAI/Workers-AI `text/event-stream` responses must be parsed via `readOpenAiSseStream()` in `shared/openAiStream.ts`; feature modules in `src/` must never implement ad-hoc `data:` SSE parsers.
2. **Explicit Edge Thinking Control (`enable_thinking: false`)**: `worker/aiHandler.ts` must explicitly pass `chat_template_kwargs: { enable_thinking: false }` to `@cf/google/gemma-4-26b-a4b-it` so 100% of Edge tokens stream directly into visible coaching output without hidden reasoning burn or TTFB stalls.
3. **Efficiency-Calibrated Dual-Rail Output Band**: With Edge thinking disabled, enforce `450 <= GUEST_MAX_TOKENS <= 800` and `600 <= AUTH_MAX_TOKENS <= 1,024` (protecting the 10k free daily Neurons budget while ensuring complete coaching plans).
4. **Mandatory Input Prompt Budget**: Edge (`worker/aiHandler.ts` `MAX_TOTAL_CHARS <= 8,000`) and on-device WebGPU (`WEBGPU_MAX_CONTEXT_TOKENS <= 4,096`) must declare explicit input ceilings so prompts never overflow context windows or inflate token costs.
5. **Centralized Token Ownership**: Non-test feature modules under `src/` outside `src/utils/ai/` must never hardcode `max_tokens` — token budgets are owned exclusively by the AI transport layer.
6. **Reasoning-Channel & Truncation Honesty**: Stream parsers must strip `<|channel>thought...<channel|>` and `<think>...</think>`, surface `onThinking()` while reasoning streams, and distinguish `finish_reason: "length"` reasoning exhaustion from a truly empty response.
7. **Clean Reader & Abort Lifecycle**: Stream consumers must bind `AbortSignal` / connect timeouts and release stream readers in `finally` (`releaseLock()`).
8. **Deterministic Runtime LLM Capability Measurement**: Every AI generation MUST be passively measured locally in `<5ms` (zero extra LLM calls) for completion reliability, latency (`ttftMs`, `totalMs`), structural compliance, and deterministic grounding fidelity, stored in a bounded rolling scorecard (`src/utils/ai/aiCapabilityMetrics.ts`).
9. **Zero Silent Prompt Truncation**: Prompt builders MUST stay strictly within `worker/aiHandler.ts` `MAX_TOTAL_CHARS` (`<= 6,000`), verified by unit tests, and `worker/aiHandler.ts` MUST surface an explicit `X-Prompt-Truncated: 1` header if any incoming payload is ever clipped.
