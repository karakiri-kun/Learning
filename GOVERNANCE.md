# Project Governance

This repository (`karakiri-kun/Learning`) uses a **Project Lead / BDFL (Benevolent Dictator For Life)** governance model designed to welcome active maintainer collaboration while preserving a clear, coherent pedagogical and architectural vision.

## Roles & Authority

### 1. Project Lead & Ultimate Voice (`@karakiri-kun`)
`@karakiri-kun` is the founder, sole Code Owner (`.github/CODEOWNERS`), and final decision-maker on all matters:
- **Final Merge Authority**: All pull requests targeting `main` require `@karakiri-kun`'s explicit approval.
- **Product & Pedagogical Direction**: Final say on course scope, learning flow, UX/UI taste, and terminology.
- **Architecture & Infrastructure**: Final say on database schemas (`supabase/migrations/`), security rules (`firestore.rules`, CSP origins), dependencies, and releases.
- **Tie-Breaking & Veto**: When maintainers disagree on an approach, `@karakiri-kun` makes the final call.

### 2. Maintainers
Trusted collaborators invited by `@karakiri-kun` who help steward the project:
- Triage issues, review community PRs, and mentor contributors.
- Author new problems, Design/Flowchart labs, visualizers, bug fixes, and refactors on feature branches.
- Leave technical reviews and "ready for lead sign-off" recommendations on PRs.
- May **not** bypass CI gates (`npm run doctor`, `npm run lint`, `npm run build`) or merge to `main` without `@karakiri-kun`'s sign-off.

### 3. Contributors
Anyone submitting bug reports, course proposals, or pull requests via forks/branches.

## Decision-Making Workflow

1. **Bug Fixes & Small Improvements**: Open a PR directly against `main` with passing CI checks. `@karakiri-kun` reviews and merges.
2. **New Courses, Engines, or Schema Changes**: Open a **Course / Lab Proposal** issue first so `@karakiri-kun` can approve the scope and design before implementation begins.
3. **Releases & Deployments**: `main` is always production-ready. Version bumps (`package.json` + `src/utils/governance/releaseManifest.ts`) and production deployments are finalized by `@karakiri-kun`.
