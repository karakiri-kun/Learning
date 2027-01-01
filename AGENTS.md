# AGENTS.md — Agent Operating Manual

**Mastery Workbench** is a calm, offline-first mastery platform. This file is a concise operating manual; all product, architecture, and workflow laws live in `docs/APP_CONSTITUTION.md` and its binding `docs/*_STANDARD.md` files.

## 0. Read Order

1. Read `docs/APP_CONSTITUTION.md` (Supreme Charter & Binding Standards index) first.
2. Read the governing `docs/*_STANDARD.md` for every surface you touch (including `docs/DEVELOPMENT_STANDARD.md` for documentation, git, CI, release manifests, pedagogy, oracles, and E2E).

## 1. Mandatory Root-Cause Triage

Before fixing any bug, visual defect, runtime failure, or UX flaw, explicitly classify it as:
- **(a) Constitutional gap** — missing or ambiguous principle in `docs/APP_CONSTITUTION.md`
- **(b) Standard / Law gap** — missing or ambiguous rule in a `docs/*_STANDARD.md`
- **(c) Enforcement gap** — rule exists in Law but lacked an automated Doctor Check or negative-proof test

Under the Zero-Mundane-Gap Hypothesis, every user-facing defect exposes either a Legal Gap `(a)/(b)` or an Enforcement Gap `(c)`. Fix the root layer first — never patch symptoms blindly.

## 2. Operating Discipline

- **Zero Silent Bypasses**: Never weaken a Doctor Check, raise a `0` ratchet ceiling, add `.skip`/`.only`/`.todo` test bypasses, or ship changes outside the Constitution.
- **Scoped Feature PRs**: Keep changes scoped to one clean PR on a feature branch; follow `docs/DEVELOPMENT_STANDARD.md` for releases, courses, and schema migrations.
- **Supersession Impact Sweep**: Before opening any PR that adds a new `Object Kind` instance, collection-backed model, or canonical primitive, grep for (a) hardcoded sibling IDs in shared hooks/discovery chrome, (b) older scalar inputs editing the same derived metric, and (c) hand-rolled primitive equivalents — and retire/migrate them in the same PR.
- **Logical Consistency & Retroactive Invariant Check**: Before opening any PR that adds a new state, mode, or `User Data` collection, verify (a) conservation & referential integrity on mutations/deletions, (b) complete `N >= 2` lifecycle transitions, (c) single-oracle parity across all consuming views, and (d) retroactive validity of every existing calculation under the expanded state space, locking each invariant with unit tests.
- **Vendor-Agnostic Documentation**: Keep repository docs and standards completely vendor-agnostic.

## 3. Verification Gate

Run before completing any task:

```bash
npm run doctor -- --sync-readme
npm run doctor
npm test
npm run lint
npm run build
npm run evolve -- --check
npm run verify -- --skip-e2e
```
