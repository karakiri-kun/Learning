/**
 * Runtime-agnostic Rust edition allowlist resolver shared by Node/Express
 * (`server/`) and Cloudflare Workers (`worker/`).
 */
export type SupportedRustEdition = '2018' | '2021' | '2024';

const ALLOWED_EDITIONS = new Set<SupportedRustEdition>(['2018', '2021', '2024']);

/**
 * Resolves `RUST_EDITION` against an explicit allowlist, defaulting to `2021`.
 */
export function resolveRustEdition(
  env?: { readonly RUST_EDITION?: string }
): SupportedRustEdition {
  const raw = env?.RUST_EDITION?.trim();
  if (raw && ALLOWED_EDITIONS.has(raw as SupportedRustEdition)) {
    return raw as SupportedRustEdition;
  }
  return '2021';
}
