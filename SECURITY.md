# Security Policy

## Architecture Security Guarantees

- **Database Isolation**: Supabase PostgreSQL tables enforce Row-Level Security (RLS) paired with explicit table grants in `supabase/migrations/`. Public tables such as `governance_runtime` store zero personal email PII.
- **Content Security Policy (CSP) & Client Session Storage**: Every external client origin is centrally allowlisted in `shared/externalIntegrations.ts` with zero production wildcards. Supabase auth uses client-side `localStorage` session persistence (deliberate static-SPA tradeoff) mitigated by the strict production CSP and KaTeX `trust: false` rendering.
- **Zero Cloud LLM Keys**: Mastery Workbench uses **100% Local LLM (Ollama / LM Studio)** and deterministic offline fallbacks; no cloud AI API keys or telemetry secrets exist in client or server environments.
- **Execution Isolation & Local `rustc` Threat Model**: Production Rust compilation proxies through `worker/rustHandler.ts` to the sandboxed `play.rust-lang.org` service. Optional local `rustc` execution (`RUST_LOCAL_EXECUTION="true"` in `server/localRustcSandbox.ts`) is disabled by default and restricted to loopback unless explicitly overridden (`ALLOW_UNSAFE_LOCAL_RUSTC_NON_LOOPBACK`). Its static token filter is best-effort defense-in-depth against accidental footguns only — it provides **no OS, container, or seccomp sandbox** against adversarial code and must only be enabled for trusted solo local development.

## Reporting a Vulnerability

If you discover a security issue — including Supabase RLS gaps, OAuth/session handling flaws, XSS/CSP bypasses, or secret exposure — **do not open a public GitHub issue**.

Report it privately via **GitHub Private Security Advisories**:
- Open the **Security** tab of `https://github.com/karakiri-kun/Learning` → **Report a vulnerability**.

`@karakiri-kun` will triage the report, coordinate a fix, and credit you in the release notes if desired.
