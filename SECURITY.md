# Security Policy

## Architecture Security Guarantees

- **Database Isolation**: Supabase PostgreSQL tables enforce Row-Level Security (RLS) paired with explicit table grants in `supabase/migrations/`. Public tables such as `governance_runtime` store zero personal email PII.
- **Content Security Policy (CSP)**: Every external client origin is centrally allowlisted in `shared/externalIntegrations.ts` with zero production wildcards.
- **Zero Cloud LLM Keys**: Mastery Workbench uses **100% Local LLM (Ollama / LM Studio)** and deterministic offline fallbacks; no cloud AI API keys or telemetry secrets exist in client or server environments.
- **Execution Isolation**: Production Rust compilation proxies through `worker/rustHandler.ts` to `play.rust-lang.org`; local `rustc` execution in `server/` is disabled by default and restricted to loopback unless explicitly overridden (`ALLOW_UNSAFE_LOCAL_RUSTC_NON_LOOPBACK`).

## Reporting a Vulnerability

If you discover a security issue — including Supabase RLS gaps, OAuth/session handling flaws, XSS/CSP bypasses, or secret exposure — **do not open a public GitHub issue**.

Report it privately via **GitHub Private Security Advisories**:
- Open the **Security** tab of `https://github.com/karakiri-kun/Learning` → **Report a vulnerability**.

`@karakiri-kun` will triage the report, coordinate a fix, and credit you in the release notes if desired.
