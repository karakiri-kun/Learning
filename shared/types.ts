/**
 * Shared Domain Type Boundary (`/shared/types.ts`).
 *
 * Explicit boundary contract consumed by both `server/` and `src/` so backend routes
 * and AI generators never reach directly into `src/types/workbench.ts`.
 */
export * from '../src/types/workbench.ts';
