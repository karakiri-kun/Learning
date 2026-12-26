/**
 * Backward-compatible full course catalog barrel.
 *
 * Production UI and `/` Home code should import lightweight metadata from
 * `./courseSummaryCatalog.ts` and load detailed 88-module definitions on demand
 * via `./courseModuleCatalogCache.ts` (`loadCourseModuleCatalog`) or `./courseModuleCatalog.ts`.
 */
export * from './courseSummaryCatalog.ts';
export * from './courseModuleCatalog.ts';
