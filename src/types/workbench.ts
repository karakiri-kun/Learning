/**
 * Backwards-compatible barrel re-exporting domain-segmented type modules:
 * - `./rust.ts` (rustc execution, diagnostics, task verification)
 * - `./lesson.ts` (lessons, curriculum rules, upgrade migration reports)
 * - `./tutor.ts` (AI tutor modes, drills, verification harnesses, quirk Q&A)
 * - `./mastery.ts` (Predict questions, sprints, mastery stats, curriculum gates)
 */
export * from './index.ts';
