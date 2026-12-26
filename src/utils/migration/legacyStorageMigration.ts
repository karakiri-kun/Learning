import { getCachedFullLessons } from '../../data/curriculumCache.ts';
import { LESSON_META_INDEX } from '../../data/lessonMetaIndex.ts';
import {
  CURRICULUM_VERSION,
  CURRENT_LESSON_REVISIONS,
  LEGACY_V2_TO_V3_TASK_MAP,
} from '../../data/curriculumManifest.ts';
import type {
  CurriculumUpgradeReport,
  MasteryStats,
  QuirkQAItem,
} from '../../types/workbench.ts';
import { backfillMicroSkillMastery } from '../mastery/microSkillBackfill.ts';
import { mergeUpgradeReports } from './upgradeReport.ts';
import type {
  LocalStorageMigrationKeys,
  MigratableProgressSnapshot,
  ProgressMigrationOutcome,
  StorageLike,
} from './migrationMapper.ts';

export const LEGACY_V2_IEEE_CODE_MARKERS =
  /\b(?:exact_dyadic|non_dyadic|16_777_216|q_min_normal|biased_e|trailing_t|reconstructed|min_sub|two_sub|pos_z|neg_z|largest_sub|custom_qnan|dec64_bias|cohort_size|non_canonical_declets|is_snan)\b/;

const V3_BRIDGE_CODE_MARKERS =
  /\b(?:bin_byte|hex_byte|byte_dec|nibbles_match|bin_fifteen|hex_fifteen|matches_fifteen|binary_fraction_exact|decimal_tenth_rounds|low_nibble|high_back|low_back|top_sign_bit|as_int)\b/;

export function detectLegacyV2IeeeProgress(snapshot: MigratableProgressSnapshot): boolean {
  if (typeof snapshot.curriculumVersion === 'number' && snapshot.curriculumVersion >= 3) {
    return false;
  }

  if (
    (snapshot.completedLessonSlugs && snapshot.completedLessonSlugs.length > 0) ||
    (snapshot.completedTaskSlugs && snapshot.completedTaskSlugs.length > 0)
  ) {
    return false;
  }

  const legacyCodeBlobs: string[] = [];
  for (const id of [9, 10, 11, 12]) {
    const lessonCode = snapshot.codeByLesson?.[id];
    if (typeof lessonCode === 'string') legacyCodeBlobs.push(lessonCode);
  }
  for (const taskId of Object.keys(LEGACY_V2_TO_V3_TASK_MAP)) {
    const taskCode = snapshot.codeByTaskId?.[taskId];
    if (typeof taskCode === 'string') legacyCodeBlobs.push(taskCode);
    const passCode = snapshot.lastPassingCodeByTaskId?.[taskId];
    if (typeof passCode === 'string') legacyCodeBlobs.push(passCode);
  }

  if (legacyCodeBlobs.some((blob) => V3_BRIDGE_CODE_MARKERS.test(blob))) {
    return false;
  }

  if (legacyCodeBlobs.some((blob) => LEGACY_V2_IEEE_CODE_MARKERS.test(blob))) {
    return true;
  }

  for (const id of [9, 10, 11, 12]) {
    const label = snapshot.activeTaskByLesson?.[id]?.label ?? '';
    if (/IEEE 754|§3\.|Significand|Subnormal|NaN|Binary32/i.test(label)) {
      return true;
    }
  }

  const touchedIds = new Set<number>();
  if (typeof snapshot.activeLessonId === 'number') touchedIds.add(snapshot.activeLessonId);
  for (const id of snapshot.completedLessons ?? []) touchedIds.add(id);
  for (const taskId of snapshot.completedTaskIds ?? []) {
    const m = /^l(\d+)-t\d+$/.exec(taskId);
    if (m) touchedIds.add(Number(m[1]));
  }
  for (const key of Object.keys(snapshot.quirkHistoryByLesson ?? {})) {
    touchedIds.add(Number(key));
  }

  const has9to12 = [9, 10, 11, 12].some((id) => touchedIds.has(id));
  const has13or14 = touchedIds.has(13) || touchedIds.has(14);
  return has9to12 && !has13or14;
}

export function hasAnyMeaningfulProgress(snapshot: MigratableProgressSnapshot): boolean {
  if ((snapshot.completedLessons?.length ?? 0) > 0) return true;
  if ((snapshot.completedTaskIds?.length ?? 0) > 0) return true;
  if ((snapshot.staleTaskIds?.length ?? 0) > 0) return true;
  if (typeof snapshot.activeLessonId === 'number' && snapshot.activeLessonId > 1) return true;
  if (Object.values(snapshot.quirkHistoryByLesson ?? {}).some((list) => list.length > 0)) {
    return true;
  }
  if (Object.keys(snapshot.codeByTaskId ?? {}).length > 0) return true;
  if (Object.keys(snapshot.lastPassingCodeByTaskId ?? {}).length > 0) return true;
  if (
    snapshot.masteryStats &&
    (snapshot.masteryStats.totalAnswered > 0 ||
      snapshot.masteryStats.sprintsCompleted > 0 ||
      (snapshot.masteryStats.solvedDrillIds?.length ?? 0) > 0 ||
      Object.keys(snapshot.masteryStats.taskMastery ?? {}).length > 0)
  ) {
    return true;
  }
  if (snapshot.codeByLesson) {
    const fullLessons = getCachedFullLessons();
    if (fullLessons) {
      for (const lesson of fullLessons) {
        const saved = snapshot.codeByLesson[lesson.id];
        if (typeof saved === 'string' && saved.trim() && saved !== lesson.starterCode) {
          return true;
        }
      }
    }
  }
  return false;
}

function readJson<T>(storage: StorageLike, key: string): T | undefined {
  try {
    const raw = storage.getItem(key);
    if (raw === null) return undefined;
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

function writeJson(storage: StorageLike, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function executeLocalStorageCurriculumMigration(
  storage: StorageLike,
  keys: LocalStorageMigrationKeys,
  migrateFn: (
    rawSnapshot: MigratableProgressSnapshot,
    options?: { strictRevisionAudit?: boolean; now?: number }
  ) => ProgressMigrationOutcome
): CurriculumUpgradeReport | null {
  const storedVersion = readJson<number>(storage, keys.curriculumVersion);
  const storedRevisions = readJson<Record<string, number>>(storage, keys.lessonRevisions) ?? {};
  const hasStaleAuditStamp = storage.getItem(keys.staleTaskIds) !== null;
  const storedMastery = readJson<MasteryStats>(storage, keys.masteryStats);
  if (storedMastery && !storedMastery.byMicroSkill) {
    const backfilled = backfillMicroSkillMastery(
      storedMastery,
      readJson<string[]>(storage, keys.completedTasks)
    );
    if (backfilled !== storedMastery) {
      writeJson(storage, keys.masteryStats, backfilled);
    }
  }

  const hasRevisionDrift = LESSON_META_INDEX.some(
    (lesson) => (storedRevisions[lesson.slug] ?? 0) < lesson.contentRevision
  );

  if (storedVersion === CURRICULUM_VERSION && !hasRevisionDrift && hasStaleAuditStamp) {
    return readJson<CurriculumUpgradeReport>(storage, keys.pendingUpgradeReport) ?? null;
  }

  const snapshot: MigratableProgressSnapshot = {
    curriculumVersion: typeof storedVersion === 'number' ? storedVersion : undefined,
    lessonRevisionBySlug: storedRevisions,
    activeLessonId: readJson<number>(storage, keys.activeLessonId),
    completedLessons: readJson<number[]>(storage, keys.completedLessons),
    completedTaskIds: readJson<string[]>(storage, keys.completedTasks),
    staleTaskIds: readJson<string[]>(storage, keys.staleTaskIds),
    codeByLesson: readJson<Record<number, string>>(storage, keys.codeByLesson),
    codeByTaskId: readJson<Record<string, string>>(storage, keys.codeByTaskId),
    lastPassingCodeByTaskId: readJson<Record<string, string>>(storage, keys.lastPassingCodeByTaskId),
    activeTaskByLesson: readJson<Record<number, { id: string | null; label: string }>>(storage, keys.activeTaskByLesson),
    quirkHistoryByLesson: readJson<Record<number, QuirkQAItem[]>>(storage, keys.quirkHistoryByLesson),
    errorCountsByLesson: readJson<Record<number, Record<string, number>>>(storage, keys.errorCounts),
    recentDrillTitlesByLesson: readJson<Record<number, string[]>>(storage, keys.recentDrillTitlesByLesson),
    masteryStats: readJson<MasteryStats>(storage, keys.masteryStats),
    syntaxHintUsedTasks: readJson<string[]>(storage, keys.syntaxHintUsedTasks),
    taskAttemptsById: readJson<Record<string, number>>(storage, keys.taskAttemptsById),
  };

  const strictRevisionAudit = !hasStaleAuditStamp && storedVersion === CURRICULUM_VERSION;
  const outcome = migrateFn(snapshot, { strictRevisionAudit });

  if (outcome.didShiftLegacyIeeeIds) {
    if (outcome.migrated.activeLessonId !== undefined) writeJson(storage, keys.activeLessonId, outcome.migrated.activeLessonId);
    if (outcome.migrated.completedLessons) writeJson(storage, keys.completedLessons, outcome.migrated.completedLessons);
    if (outcome.migrated.completedTaskIds) writeJson(storage, keys.completedTasks, outcome.migrated.completedTaskIds);
    if (outcome.migrated.codeByLesson) writeJson(storage, keys.codeByLesson, outcome.migrated.codeByLesson);
    if (outcome.migrated.codeByTaskId) writeJson(storage, keys.codeByTaskId, outcome.migrated.codeByTaskId);
    if (outcome.migrated.lastPassingCodeByTaskId) writeJson(storage, keys.lastPassingCodeByTaskId, outcome.migrated.lastPassingCodeByTaskId);
    if (outcome.migrated.activeTaskByLesson) writeJson(storage, keys.activeTaskByLesson, outcome.migrated.activeTaskByLesson);
    if (outcome.migrated.quirkHistoryByLesson) writeJson(storage, keys.quirkHistoryByLesson, outcome.migrated.quirkHistoryByLesson);
    if (outcome.migrated.errorCountsByLesson) writeJson(storage, keys.errorCounts, outcome.migrated.errorCountsByLesson);
    if (outcome.migrated.recentDrillTitlesByLesson) writeJson(storage, keys.recentDrillTitlesByLesson, outcome.migrated.recentDrillTitlesByLesson);
    if (outcome.migrated.masteryStats) writeJson(storage, keys.masteryStats, outcome.migrated.masteryStats);
    if (outcome.migrated.syntaxHintUsedTasks) writeJson(storage, keys.syntaxHintUsedTasks, outcome.migrated.syntaxHintUsedTasks);
    if (outcome.migrated.taskAttemptsById) writeJson(storage, keys.taskAttemptsById, outcome.migrated.taskAttemptsById);
  } else if (outcome.didInvalidateStaleTasks || outcome.didRetractForMasteryGates) {
    if (outcome.migrated.activeLessonId !== undefined) writeJson(storage, keys.activeLessonId, outcome.migrated.activeLessonId);
    if (outcome.migrated.completedLessons) writeJson(storage, keys.completedLessons, outcome.migrated.completedLessons);
    if (outcome.migrated.completedTaskIds) writeJson(storage, keys.completedTasks, outcome.migrated.completedTaskIds);
    if (outcome.migrated.codeByLesson) writeJson(storage, keys.codeByLesson, outcome.migrated.codeByLesson);
    if (outcome.migrated.codeByTaskId) writeJson(storage, keys.codeByTaskId, outcome.migrated.codeByTaskId);
    if (outcome.migrated.masteryStats) writeJson(storage, keys.masteryStats, outcome.migrated.masteryStats);
  }

  writeJson(storage, keys.staleTaskIds, outcome.migrated.staleTaskIds ?? []);
  writeJson(storage, keys.curriculumVersion, CURRICULUM_VERSION);
  writeJson(storage, keys.lessonRevisions, CURRENT_LESSON_REVISIONS);

  const existingReport = readJson<CurriculumUpgradeReport>(storage, keys.pendingUpgradeReport);
  const mergedReport = mergeUpgradeReports(existingReport, outcome.upgradeReport);
  if (mergedReport) {
    writeJson(storage, keys.pendingUpgradeReport, mergedReport);
    return mergedReport;
  }

  return null;
}
