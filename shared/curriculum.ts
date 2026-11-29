/**
 * Shared Curriculum & Reference Boundary (`/shared/curriculum.ts`).
 *
 * Exposes pure curriculum specifications, lesson registry, rules, quick cards,
 * and curated drills to both `server/` and `src/` through a single explicit boundary contract.
 */
export * from '../src/data/curriculum.ts';
export * from '../src/data/curriculumBundles.ts';
export * from '../src/data/lessonRegistry.ts';
export * from '../src/data/mastery/camp/campCuratedCodingDrills.ts';
export * from '../src/data/masteryBank.ts';
export * from '../src/data/mastery/campChallengeBank.ts';
export * from '../src/data/rustcQuickCards.ts';
