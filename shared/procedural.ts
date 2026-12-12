/**
 * Shared Procedural & Multi-Course Catalog Boundary (`/shared/procedural.ts`).
 *
 * Exposes pure, browser-safe course catalog metadata, multi-course unified problem bank queries,
 * procedural math concept families, and procedural Rust synthesis utilities across `server/` and
 * `src/` without coupling `server/` directly to internal `src/` paths.
 */
export {
  COURSE_BY_ID,
  COURSE_CATALOG,
  isValidCourseId,
} from '../src/data/courseCatalog.ts';

export {
  getMathCourseSpec,
  MATH_COURSE_IDS,
  type MathCourseId,
} from '../src/data/courses/mathCourses.ts';

export {
  getUnifiedBankSummaryByCourse,
  queryUnifiedProblemBank,
  type ActiveBankCourseId,
  type CourseProblemBankSummary,
  type UnifiedProblemBankFilter,
  type UnifiedProblemModality,
  type UnifiedProblemRecord,
} from '../src/data/unifiedProblemBankDb.ts';

export {
  ALL_PROCEDURAL_CONCEPT_FAMILIES,
  getConceptFamilyById,
  getStageConceptFamilies,
  type GeneratedDrillProblem,
  type ProceduralConceptFamily,
} from '../src/utils/math/cramGenerators/index.ts';

export type { CramDifficultyTier } from '../src/utils/math/cramBktMastery.ts';

export {
  buildDynamicRustConceptBrief,
  generateProceduralRustDrill,
  generateProceduralRustPredictQuestion,
  type DynamicRustConceptBrief,
  type ProceduralRustTrace,
} from '../src/utils/rust/proceduralRustEngine.ts';

export { buildRustTraceForLesson } from '../src/utils/rust/proceduralRustTraces.ts';

export {
  COURSE_RELEASE_MANIFEST,
  WORKBENCH_APP_VERSION,
  WORKBENCH_RELEASE_DATE,
  WORKBENCH_SCHEMA_VERSION,
} from '../src/utils/governance/releaseManifest.ts';

export { deriveLcgSeed } from '../src/utils/seededPrimitives.ts';

export type {
  CourseCatalogEntry,
  CourseId,
  MathCourseSpec,
  MathModuleSpec,
} from '../src/types/course.ts';
