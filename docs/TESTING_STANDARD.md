# Mastery Workbench — Testing Standard

Rooted in `docs/APP_CONSTITUTION.md` (Articles VI, VII) and enforced by Doctor Check `[15]` (`scripts/doctor/groundTruthOracleAudit.ts`) and Doctor Check `[16]` (`scripts/doctor/testSuiteAudit.ts`). Governs automated verification across `src/`, `server/`, `worker/`, `shared/`, and `scripts/`.

---

## 1. 1-to-1 Standard-to-Test Alignment Law

Every architectural, design, styling, layout, platform, and testing standard must be backed by automated test coverage on disk (enforced by Doctor Check `[16]` in `scripts/doctor/testSuiteAudit.ts`):

1. **Complete Standard Manifest**: Every `docs/*_STANDARD.md` file discovered on disk must have a non-empty entry in `STANDARD_TEST_COVERAGE_MANIFEST` inside `scripts/doctor/testSuiteAudit.ts`.
2. **Verified Test Existence**: Every test path listed in `STANDARD_TEST_COVERAGE_MANIFEST` must exist on disk and run automatically under `npm test`.
3. **Zero Unverified Standards**: Ratifying a new `docs/*_STANDARD.md` without registering its automated test suite fails `npm run doctor` immediately.

---

## 2. 4-Tier Verification Pyramid

Mastery Workbench enforces four complementary verification tiers:

1. **Tier 1 — Unit & Contract Tests (`node:test`)**: Fast, deterministic assertions via `node:test` and `node:assert/strict`, executed automatically by `scripts/run-tests.mjs` (`npm test`).
2. **Tier 2 — Static Governance Audits**: All 20 structural, curriculum, boundary, styling, design, and runtime invariants enforced by `scripts/curriculum-doctor.mjs` (Checks `[0]`–`[19]` via `npm run doctor`).
3. **Tier 3 — Ground-Truth Oracles**: Live `rustc` compilation and execution across all 7 Rust banks (`scripts/doctor/rustcTruthOracle.ts` via `npm run test:rustc-oracle`) plus hardware IEEE 754 bit-exact verification (`src/utils/math/ieee754HardwareOracle.test.ts`).
4. **Tier 4 — Live Playwright Desktop & Mobile E2E**: Full-browser visual, layout, accessibility, and zero-console-error verification via `scripts/e2e/e2eDesignAudit.mjs`.

---

## 3. Zero-Bypass Test Integrity Law

Tests must never silently pass by skipping, narrowing, or omitting assertions (enforced by Doctor Check `[16]` in `scripts/doctor/testSuiteAudit.ts`):

1. **Zero Skipped Tests**: Permanently `0` statically skipped tests (`.skip` or `{ skip: true }`).
2. **Zero Focused Tests**: Permanently `0` focused tests (`.only` or `{ only: true }`) that silently drop sibling suites.
3. **Zero Todo Placeholders**: Permanently `0` unimplemented placeholders (`.todo` or `{ todo: true }`).
4. **Zero Assertion-Free Test Files**: Every discovered test file must execute at least one `assert.` check.
5. **Strict 600-Line Ceiling**: Every test file must stay `<= 600` lines (`MAX_TEST_FILE_LINES`, with `LEGACY_OVERSIZED_TEST_ALLOWLIST` permanently empty).
6. **Negative-Proof Guard Integrity**: Every Doctor audit test file (`scripts/doctor/*.test.ts`) must include at least one negative-case assertion (injecting a Law violation and asserting a failure/issue is reported), proving the guard actually fires on broken state rather than passing as a happy-path no-op.

---

## 4. Full Auto-Discovery & Hygiene

No test file may be silently orphaned from CI:

1. **Automatic Discovery**: `scripts/run-tests.mjs` recursively discovers every `*.test.{ts,tsx,mjs}` file across `src/`, `server/`, `worker/`, `shared/`, and `scripts/` (ignoring `node_modules` and `dist`).
2. **Positive Dependency & Reference Hygiene**: Doctor Check `[16]` also verifies every `package.json` dependency is actively used and blocks stale env/route references outside explicit 404 negative-contract tests.
