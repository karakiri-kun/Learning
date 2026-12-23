# Project Governance

This repository (`karakiri-kun/Learning`) uses a **Project Lead / BDFL** governance model to welcome maintainer collaboration while preserving a coherent pedagogical and architectural vision.

## Roles & Authority

### 1. Project Lead (`@karakiri-kun`)
Sole Code Owner (`.github/CODEOWNERS`) and final decision-maker:
- **Merge Authority**: All pull requests targeting `main` require `@karakiri-kun`'s approval.
- **Product & Pedagogy**: Final say on course scope, learning flow, UX/UI, and terminology.
- **Architecture & Security**: Final say on database schemas (`supabase/migrations/`), RLS grants, CSP origins (`shared/externalIntegrations.ts`), dependencies, and releases.
- **Tie-Breaking**: When contributors disagree, `@karakiri-kun` makes the final call.

### 2. Maintainers
Trusted collaborators who triage issues, review PRs, and author courses, labs, fixes, and refactors on feature branches. Maintainers may not bypass CI gates (`npm run doctor`, `npm test`, `npm run lint`, `npm run build`) or merge to `main` without `@karakiri-kun`'s sign-off.

### 3. Contributors
Anyone submitting bug reports, proposals, or pull requests via forks or branches.

## Decision Workflow

1. **Fixes & Small Improvements**: Open a PR against `main` with passing CI checks.
2. **New Courses, Engines, or Schema Changes**: Open a proposal issue first to confirm scope before implementation.
3. **Releases**: `main` stays production-ready; version bumps (`package.json` + `src/utils/governance/releaseManifest.ts`) and deployments are finalized by `@karakiri-kun`.
