# Contributing to Mastery Workbench

Thanks for contributing! Read [`GOVERNANCE.md`](./GOVERNANCE.md) for decision authority and [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for the codebase map.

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
2. Keep PRs single-purpose and aligned with existing module boundaries.
3. Run all mandatory local checks before opening or updating a PR:

```bash
npm run doctor
npm test
npm run lint
npm run build
npm run evolve -- --check
```

CI (`.github/workflows/ci-quality-gate.yml`) runs these checks on every PR targeting `main`.

## 3. Non-Negotiable Quality Rules

- **Modularity Ceiling**: Non-data, non-test `.ts`/`.tsx`/`.mjs` files stay `<= 500` lines (Doctor Check `[7]`).
- **Auto-Discovered Tests**: Name test files `*.test.{ts,tsx,mjs}` under `src/`, `server/`, `worker/`, or `scripts/` so `scripts/run-tests.mjs` picks them up automatically; keep each test file `<= 600` lines (Doctor Check `[16]`).
- **Positive-Truth Docs**: Register any new repo `.md` file in `ALLOWED_REPO_DOCS` (`scripts/doctor/docsStandardAudit.ts`), keep every registered doc `<= 220` lines, and verify every backticked path, route, script, and env var (Doctor Check `[9]`).
- **Offline Deterministic Grading**: Math, `design`, `flowchart`, and `diagram` verifiers run offline with zero `eval`, and every flagship lab ships both `canonicalSolution` and `canonicalFlawedAttempt`.
- **Release & README Sync**: When changing curated item counts or modules, update `src/data/courseCatalog.ts`, `src/utils/governance/releaseManifest.ts`, and `package.json`, then run `npm run doctor -- --sync-readme`.

## 4. Commit Convention

Use concise Conventional Commits:
- `feat(course|design-lab|flowchart-lab|ui): ...`
- `fix(math|sync|auth|visualizer): ...`
- `docs(readme|architecture|governance): ...`
- `refactor(engine): ...`
