# Security Policy

## Architecture Security Guarantees

- **Database Isolation**: Supabase PostgreSQL tables enforce Row-Level Security (RLS) paired with explicit table grants in `supabase/migrations/`. Public tables such as `governance_runtime` store zero personal email PII.
- **Content Security Policy (CSP) & Client Session Storage**: Every external client origin is centrally allowlisted in `shared/externalIntegrations.ts` with zero production wildcards. Supabase auth uses client-side `localStorage` session persistence (deliberate static-SPA tradeoff) mitigated by the strict production CSP and KaTeX `trust: false` rendering.
- **Zero Cloud LLM Keys**: Mastery Workbench uses **100% Local LLM (Ollama / LM Studio)** and deterministic offline fallbacks; no cloud AI API keys or telemetry secrets exist in client or server environments.
- **Execution Isolation & Local `rustc` Threat Model**: Production Rust compilation proxies through `worker/rustHandler.ts` (strict same-origin `Origin` header + per-IP sliding-window rate limiting) to the sandboxed `play.rust-lang.org` service. Optional local `rustc` execution (`RUST_LOCAL_EXECUTION="true"`) is disabled by default, requires both a loopback TCP peer and a loopback `Host` header (`localhost`, `127.0.0.1`, or `[::1]`) to block DNS rebinding, and runs compilation + execution inside an ephemeral network-isolated Docker container (`server/localRustcDocker.ts`, configurable via `RUST_SANDBOX_DOCKER_IMAGE`). If Docker is unavailable, local execution **fails closed** and falls back to `play.rust-lang.org` unless the ephemeral-VM CI escape hatch `RUST_LOCAL_UNSANDBOXED_CI_ONLY="true"` is explicitly set. The static token check in `server/localRustcSandbox.ts` is an optional accidental-footgun lint only; real OS isolation is enforced by Docker.

## Reporting a Vulnerability

If you discover a security issue — including Supabase RLS gaps, OAuth/session handling flaws, XSS/CSP bypasses, or secret exposure — **do not open a public GitHub issue**.

Report it privately via **GitHub Private Security Advisories**:
- Open the **Security** tab of `https://github.com/karakiri-kun/Learning` → **Report a vulnerability**.

`@karakiri-kun` will triage the report, coordinate a fix, and credit you in the release notes if desired.
