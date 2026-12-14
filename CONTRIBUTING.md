# Contributing to Learning Workbench

Thanks for helping build this multi-course interactive learning workbench! Please read [GOVERNANCE.md](./GOVERNANCE.md) first — `@karakiri-kun` is the Project Lead and final reviewer on all changes to `main`.

New to the codebase? Start with [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for a map of the code.

## 1. Local Setup

```bash
git clone https://github.com/karakiri-kun/Learning.git
cd Learning
npm ci
cp .env.example .env
npm run dev
```

## 2. Branch & Pull Request Workflow

1. Create a focused branch from `main` (e.g., `feat/signals-bode-lab`, `fix/ieee-subnormal-hint`).
2. Keep PRs small, single-purpose, and aligned with existing conventions.
3. Before opening a PR (or pushing updates), run **all** mandatory local checks:

```bash
npm run lint
npm run build
npm run evolve -- --check
npm run doctor
```

Every PR automatically runs these exact checks in GitHub Actions (`Quality Gate`). **All checks must pass before `@karakiri-kun` reviews.**

## 3. Non-Negotiable Architecture & Quality Rules

- **Zero-Bloat & 500-Line Ceiling**: Non-data files under `src/` must stay at or below **500 lines** (enforced by Doctor Check `[7]`). Split large components/engines into focused modules.
- **Offline-First Deterministic Grading**: Math, Design (`kind: 'design'`), Flowchart/FSM (`kind: 'flowchart'`), and Structural Diagram (`kind: 'diagram'`) verifiers must run deterministically offline in 0ms with zero third-party graph libraries.
- **Self-Verifying Curriculum**: Every new `design`, `flowchart`, or `diagram` problem must include both `canonicalSolution` (must pass 100%) and `canonicalFlawedAttempt` (must fail ≥1 check), verified automatically by Doctor.
- **Problem-First Plain English**: Entry headlines for foundation labs and module bridges must lead with the concrete problem in everyday words — raw ASCII `^`/`_` placeholders in headlines fail Doctor Check `[12]`.
- **Release Manifest & README Sync**: If you add or remove curated problems/traps/modules:
  1. Update `src/data/courseCatalog.ts` and the corresponding `*FormulaLatex.ts` map.
  2. Bump `WORKBENCH_APP_VERSION` in `src/utils/governance/releaseManifest.ts` + `package.json`, update `COURSE_RELEASE_MANIFEST` counts, and prepend `RELEASE_CHANGELOG`.
  3. Run `npm run doctor -- --sync-readme` so `README.md` live stats stay in sync.

## 4. Commit Convention

Use concise Conventional Commits:
- `feat(course|design-lab|flowchart-lab|ui): ...`
- `fix(math|sync|auth|visualizer): ...`
- `docs(governance|readme): ...`
- `refactor(engine): ...`
