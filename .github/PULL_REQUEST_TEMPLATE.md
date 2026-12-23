## Summary
<!-- What does this PR change and why? Link any related issue (`Closes #...`). -->

## Scope
- [ ] Rust Track (`RUST-101`)
- [ ] IEEE Std 754-2019 (`IEEE-754`)
- [ ] Probability & Stochastics (`ENCE605020`)
- [ ] Linear Algebra VMLS (`EE-ALIN`)
- [ ] Engineering Mathematics IA (`MA2072`)
- [ ] Signals & Systems (`EE-SNS`)
- [ ] Microprocessor Systems (`EL3012`)
- [ ] German for Reading (`GER-101`)
- [ ] Platform / Engines / Sync / Docs

## Mandatory Verification Checklist
- [ ] `npm run doctor` passes **18/18** checks (including docs truth, 500-line ceiling & design standards)
- [ ] `npm test` passes (auto-discovered via `scripts/run-tests.mjs`)
- [ ] `npm run lint` passes with 0 errors
- [ ] `npm run build` succeeds cleanly
- [ ] `npm run evolve -- --check` passes
- [ ] If curated items/modules changed: `src/data/courseCatalog.ts`, `src/utils/governance/releaseManifest.ts`, `package.json`, and `README.md` (`npm run doctor -- --sync-readme`) are synced

## Notes for Project Lead (`@karakiri-kun`)
<!-- Highlight any pedagogical, UI, or architectural trade-offs you want @karakiri-kun to weigh in on. -->
