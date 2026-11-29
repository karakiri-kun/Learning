/**
 * Curriculum Migration Barrel (`src/utils/curriculumMigration.ts`).
 *
 * Splits pure progress state normalization & v2->v3->v4 migration (`./migration/migrationMapper.ts`)
 * from personalized upgrade recommendation & UI report generation (`./migration/upgradeReport.ts`).
 */
export * from './migration/migrationMapper.ts';
export * from './migration/upgradeReport.ts';
