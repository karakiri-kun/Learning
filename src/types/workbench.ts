/**
 * Canonical barrel re-exporting domain-segmented type modules:
 * - `./rust.ts` (rustc execution, diagnostics, task verification)
 * - `./lesson.ts` (lessons, curriculum rules, upgrade migration reports)
 * - `./tutor.ts` (AI tutor modes, drills, verification harnesses, quirk Q&A)
 * - `./mastery.ts` (Predict questions, sprints, mastery stats, curriculum gates)
 * - `./planner.ts` (Study planner schedules, sessions, notifications, calendar sync)
 */
export * from './rust.ts';
export * from './lesson.ts';
export * from './tutor.ts';
export * from './mastery.ts';
export * from './planner.ts';
