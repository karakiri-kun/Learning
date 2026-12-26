import { getCachedFullLessons } from '../../data/curriculumCache.ts';
import {
  CURRICULUM_VERSION,
  CURRENT_LESSON_REVISIONS,
  LEGACY_V2_TO_V3_LESSON_MAP,
  LEGACY_V2_TO_V3_TASK_MAP,
  UPGRADED_TASK_LESSON_MAP,
  UPGRADED_TASK_REVISIONS,
} from '../../data/curriculumManifest.ts';
import {
  LESSON_META_BY_ID as LESSON_BY_ID,
  LESSON_META_BY_SLUG as LESSON_BY_SLUG,
  LESSON_META_INDEX,
  TASK_META_ID_BY_SLUG as TASK_ID_BY_SLUG,
  VALID_LESSON_META_ID_SET as VALID_LESSON_IDS,
  VALID_TASK_ID_SET as VALID_TASK_IDS,
} from '../../data/lessonMetaIndex.ts';
import type {
  CurriculumUpgradeReport,
  MasteryStats,
  PredictQuestion,
  QuirkQAItem,
} from '../../types/workbench.ts';
import { DEFAULT_MASTERY_STATS } from '../mastery/masteryModel.ts';
import { backfillMicroSkillMastery } from '../mastery/microSkillBackfill.ts';
import {
  clampLessonIdToUnlocked,
  evaluateCurriculumGates,
  reconcileGatedCompletedLessons,
} from '../mastery/masteryGate.ts';
import { buildPersonalizedUpgradeReport } from './upgradeReport.ts';
import {
  detectLegacyV2IeeeProgress,
  executeLocalStorageCurriculumMigration,
  hasAnyMeaningfulProgress,
  LEGACY_V2_IEEE_CODE_MARKERS,
} from './legacyStorageMigration.ts';

export { detectLegacyV2IeeeProgress, hasAnyMeaningfulProgress };

export interface MigratableProgressSnapshot {
  curriculumVersion?: number;
  lessonRevisionBySlug?: Record<string, number>;
  completedLessonSlugs?: string[];
  completedTaskSlugs?: string[];
  activeLessonId?: number;
  completedLessons?: number[];
  completedTaskIds?: string[];
  staleTaskIds?: string[];
  codeByLesson?: Record<number, string>;
  codeByTaskId?: Record<string, string>;
  lastPassingCodeByTaskId?: Record<string, string>;
  quirkHistoryByLesson?: Record<number, QuirkQAItem[]>;
  activeTaskByLesson?: Record<number, { id: string | null; label: string }>;
  errorCountsByLesson?: Record<number, Record<string, number>>;
  recentDrillTitlesByLesson?: Record<number, string[]>;
  masteryStats?: MasteryStats;
  aiPredictQuestions?: PredictQuestion[];
  syntaxHintUsedTasks?: string[];
  taskAttemptsById?: Record<string, number>;
}

export interface ProgressMigrationOutcome {
  migrated: MigratableProgressSnapshot;
  didShiftLegacyIeeeIds: boolean;
  didInvalidateStaleTasks: boolean;
  didRetractForMasteryGates: boolean;
  migratedLessonIds: number[];
  invalidatedTaskIds: string[];
  retractedLessonIds: number[];
  retractedFromLessonId?: number;
  upgradeReport: CurriculumUpgradeReport | null;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LocalStorageMigrationKeys {
  curriculumVersion: string;
  lessonRevisions: string;
  pendingUpgradeReport: string;
  staleTaskIds: string;
  activeLessonId: string;
  completedLessons: string;
  completedTasks: string;
  codeByLesson: string;
  codeByTaskId: string;
  lastPassingCodeByTaskId: string;
  activeTaskByLesson: string;
  quirkHistoryByLesson: string;
  errorCounts: string;
  recentDrillTitlesByLesson: string;
  masteryStats: string;
  syntaxHintUsedTasks: string;
  taskAttemptsById: string;
}

function mapLegacyLessonId(id: number): number {
  return LEGACY_V2_TO_V3_LESSON_MAP[id] ?? id;
}

function mapLegacyTaskId(taskId: string): string {
  return LEGACY_V2_TO_V3_TASK_MAP[taskId] ?? taskId;
}

function remapLessonKeyedRecord<T>(
  record: Record<number, T> | undefined,
  shiftLegacy: boolean,
  transformValue?: (value: T, newLessonId: number) => T
): Record<number, T> | undefined {
  if (!record) return undefined;
  const next: Record<number, T> = {};
  for (const [rawKey, value] of Object.entries(record)) {
    const oldId = Number(rawKey);
    if (!Number.isInteger(oldId)) continue;
    const newId = shiftLegacy ? mapLegacyLessonId(oldId) : oldId;
    if (!VALID_LESSON_IDS.has(newId)) continue;
    next[newId] = transformValue ? transformValue(value, newId) : value;
  }
  return next;
}

function remapTaskKeyedRecord<T>(
  record: Record<string, T> | undefined,
  shiftLegacy: boolean
): Record<string, T> | undefined {
  if (!record) return undefined;
  const next: Record<string, T> = {};
  for (const [oldTaskId, value] of Object.entries(record)) {
    const newTaskId = shiftLegacy ? mapLegacyTaskId(oldTaskId) : oldTaskId;
    next[newTaskId] = value;
  }
  return next;
}

export function migrateProgressPayload(
  rawSnapshot: MigratableProgressSnapshot,
  options?: { strictRevisionAudit?: boolean; now?: number }
): ProgressMigrationOutcome {
  const strictRevisionAudit = Boolean(options?.strictRevisionAudit);
  const fromVersion =
    typeof rawSnapshot.curriculumVersion === 'number' &&
    Number.isInteger(rawSnapshot.curriculumVersion) &&
    rawSnapshot.curriculumVersion >= 1
      ? rawSnapshot.curriculumVersion
      : 2;

  const hasProgress = hasAnyMeaningfulProgress(rawSnapshot);
  const didShiftLegacyIeeeIds = hasProgress && detectLegacyV2IeeeProgress(rawSnapshot);

  let completedLessons: number[] = [];
  if (rawSnapshot.completedLessonSlugs && rawSnapshot.completedLessonSlugs.length > 0) {
    completedLessons = [
      ...new Set(
        rawSnapshot.completedLessonSlugs
          .map((slug) => LESSON_BY_SLUG.get(slug)?.id)
          .filter((id): id is number => typeof id === 'number')
      ),
    ];
  } else {
    completedLessons = [
      ...new Set(
        (rawSnapshot.completedLessons ?? [])
          .map((id) => (didShiftLegacyIeeeIds ? mapLegacyLessonId(id) : id))
          .filter((id) => VALID_LESSON_IDS.has(id))
      ),
    ];
  }
  const completedLessonsBeforeRevocation = [...completedLessons];

  let completedTaskIds: string[] = [];
  if (rawSnapshot.completedTaskSlugs && rawSnapshot.completedTaskSlugs.length > 0) {
    completedTaskIds = [
      ...new Set(
        rawSnapshot.completedTaskSlugs
          .map((slug) => TASK_ID_BY_SLUG.get(slug))
          .filter((id): id is string => typeof id === 'string')
      ),
    ];
  } else {
    completedTaskIds = [
      ...new Set(
        (rawSnapshot.completedTaskIds ?? [])
          .map((id) => (didShiftLegacyIeeeIds ? mapLegacyTaskId(id) : id))
          .filter((id) => VALID_TASK_IDS.has(id))
      ),
    ];
  }

  const migratedLessonIdsSet = new Set<number>();
  if (didShiftLegacyIeeeIds) {
    for (const oldId of [9, 10, 11, 12]) {
      const newId = mapLegacyLessonId(oldId);
      const hadLesson =
        (rawSnapshot.completedLessons ?? []).includes(oldId) ||
        rawSnapshot.activeLessonId === oldId ||
        (rawSnapshot.completedTaskIds ?? []).some((t) => t.startsWith(`l${oldId}-t`)) ||
        Boolean(
          rawSnapshot.codeByLesson?.[oldId] &&
            LEGACY_V2_IEEE_CODE_MARKERS.test(rawSnapshot.codeByLesson[oldId])
        );
      if (hadLesson) migratedLessonIdsSet.add(newId);
    }
  }
  const migratedLessonIds = [...migratedLessonIdsSet].sort((a, b) => a - b);

  const rawActiveId = rawSnapshot.activeLessonId ?? 1;
  const mappedActiveId = didShiftLegacyIeeeIds ? mapLegacyLessonId(rawActiveId) : rawActiveId;
  const activeLessonId = VALID_LESSON_IDS.has(mappedActiveId) ? mappedActiveId : 1;

  const codeByLesson = remapLessonKeyedRecord(rawSnapshot.codeByLesson, didShiftLegacyIeeeIds);
  if (codeByLesson && didShiftLegacyIeeeIds) {
    const fullLessons = getCachedFullLessons();
    for (const freshId of [9, 10]) {
      const freshFull = fullLessons?.find((l) => l.id === freshId);
      if (freshFull) {
        codeByLesson[freshId] = freshFull.starterCode;
      } else {
        delete codeByLesson[freshId];
      }
    }
  }

  const codeByTaskId = remapTaskKeyedRecord(rawSnapshot.codeByTaskId, didShiftLegacyIeeeIds);
  const lastPassingCodeByTaskId = remapTaskKeyedRecord(
    rawSnapshot.lastPassingCodeByTaskId,
    didShiftLegacyIeeeIds
  );

  const quirkHistoryByLesson = remapLessonKeyedRecord(
    rawSnapshot.quirkHistoryByLesson,
    didShiftLegacyIeeeIds,
    (items, newLessonId) =>
      Array.isArray(items) ? items.map((q) => ({ ...q, lessonId: newLessonId })) : []
  );

  const activeTaskByLesson = remapLessonKeyedRecord(
    rawSnapshot.activeTaskByLesson,
    didShiftLegacyIeeeIds,
    (entry, newLessonId) => {
      const lesson = LESSON_BY_ID.get(newLessonId);
      const remappedTaskId =
        entry.id && didShiftLegacyIeeeIds ? mapLegacyTaskId(entry.id) : entry.id;
      const validId = remappedTaskId && VALID_TASK_IDS.has(remappedTaskId) ? remappedTaskId : null;
      if (validId && lesson) {
        const task = lesson.tasks.find((t) => t.id === validId);
        if (task) {
          return { id: validId, label: `Step ${task.stepNumber}: ${task.title}` };
        }
      }
      return {
        id: validId,
        label: lesson
          ? `Lesson ${lesson.id} Example (${lesson.sectionRef})`
          : entry.label,
      };
    }
  );
  if (activeTaskByLesson && didShiftLegacyIeeeIds) {
    for (const freshId of [9, 10]) {
      const freshLesson = LESSON_BY_ID.get(freshId);
      if (freshLesson) {
        activeTaskByLesson[freshId] = {
          id: null,
          label: `Lesson ${freshLesson.id} Example (${freshLesson.sectionRef})`,
        };
      }
    }
  }

  const errorCountsByLesson = remapLessonKeyedRecord(
    rawSnapshot.errorCountsByLesson,
    didShiftLegacyIeeeIds
  );
  const recentDrillTitlesByLesson = remapLessonKeyedRecord(
    rawSnapshot.recentDrillTitlesByLesson,
    didShiftLegacyIeeeIds
  );

  let masteryStats = rawSnapshot.masteryStats;
  if (masteryStats && didShiftLegacyIeeeIds && masteryStats.taskMastery) {
    masteryStats = {
      ...masteryStats,
      taskMastery: remapTaskKeyedRecord(masteryStats.taskMastery, true) ?? {},
    };
  }

  const syntaxHintUsedTasks = rawSnapshot.syntaxHintUsedTasks
    ? [
        ...new Set(
          rawSnapshot.syntaxHintUsedTasks
            .map((id) => (didShiftLegacyIeeeIds ? mapLegacyTaskId(id) : id))
            .filter((id) => VALID_TASK_IDS.has(id))
        ),
      ]
    : undefined;

  const taskAttemptsById = remapTaskKeyedRecord(
    rawSnapshot.taskAttemptsById,
    didShiftLegacyIeeeIds
  );

  const storedRevisions = rawSnapshot.lessonRevisionBySlug ?? {};
  const staleTaskSet = new Set<string>(
    (rawSnapshot.staleTaskIds ?? [])
      .map((id) => (didShiftLegacyIeeeIds ? mapLegacyTaskId(id) : id))
      .filter((id) => VALID_TASK_IDS.has(id))
  );
  const invalidatedTaskIds: string[] = [];

  if (hasProgress) {
    for (const [taskId, requiredRev] of Object.entries(UPGRADED_TASK_REVISIONS)) {
      const parentLessonId = UPGRADED_TASK_LESSON_MAP[taskId];
      const parentLesson = LESSON_BY_ID.get(parentLessonId);
      if (!parentLesson) continue;

      const prevRev =
        storedRevisions[parentLesson.slug] ??
        (fromVersion < CURRICULUM_VERSION ? 1 : parentLesson.contentRevision);
      const ev = masteryStats?.taskMastery?.[taskId];
      const verifiedAtRequiredRev = Boolean(
        ev && ev.independence !== 'manual' && (ev.verifiedRevision ?? 0) >= requiredRev
      );

      if (verifiedAtRequiredRev) {
        staleTaskSet.delete(taskId);
        continue;
      }

      const hadPriorCompletion =
        completedTaskIds.includes(taskId) || completedLessons.includes(parentLesson.id);

      const shouldInvalidate =
        hadPriorCompletion && (prevRev < requiredRev || strictRevisionAudit);

      if (shouldInvalidate) {
        staleTaskSet.add(taskId);
        invalidatedTaskIds.push(taskId);
        if (codeByTaskId && taskId in codeByTaskId) {
          delete codeByTaskId[taskId];
        }
        if (codeByLesson) {
          const fullParent = getCachedFullLessons()?.find((l) => l.id === parentLesson.id);
          const upgradedTask = fullParent?.miniTasks.find((t) => t.id === taskId);
          if (activeTaskByLesson?.[parentLesson.id]?.id === taskId) {
            if (upgradedTask) {
              codeByLesson[parentLesson.id] = upgradedTask.starterCode;
            } else {
              delete codeByLesson[parentLesson.id];
            }
          } else if (
            taskId === 'l11-t1' &&
            typeof codeByLesson[parentLesson.id] === 'string' &&
            /\bexact_dyadic\b/.test(codeByLesson[parentLesson.id])
          ) {
            if (fullParent) {
              codeByLesson[parentLesson.id] = fullParent.starterCode;
            } else {
              delete codeByLesson[parentLesson.id];
            }
          }
        }
      }
    }
  }

  const staleTaskIds = [...staleTaskSet];
  let didInvalidateStaleTasks = invalidatedTaskIds.length > 0;
  if (staleTaskSet.size > 0) {
    const prevTaskLen = completedTaskIds.length;
    completedTaskIds = completedTaskIds.filter((id) => !staleTaskSet.has(id));
    if (completedTaskIds.length !== prevTaskLen) didInvalidateStaleTasks = true;

    const lessonsWithStaleTasks = new Set<number>();
    for (const lesson of LESSON_META_INDEX) {
      if (lesson.tasks.some((t) => staleTaskSet.has(t.id))) {
        lessonsWithStaleTasks.add(lesson.id);
      }
    }
    const prevLessonLen = completedLessons.length;
    completedLessons = completedLessons.filter((id) => !lessonsWithStaleTasks.has(id));
    if (completedLessons.length !== prevLessonLen) didInvalidateStaleTasks = true;
  }

  const activeLessonIdBeforeGate = activeLessonId;

  const gateSnapshot = evaluateCurriculumGates({
    completedTaskIds,
    staleTaskIds,
    masteryStats: masteryStats ?? DEFAULT_MASTERY_STATS,
    aiPredictQuestions: rawSnapshot.aiPredictQuestions,
    now: options?.now,
  });
  if (masteryStats) {
    masteryStats = backfillMicroSkillMastery(masteryStats, completedTaskIds);
  }
  const { nextCompletedLessons, retractedLessonIds } = reconcileGatedCompletedLessons(
    completedLessonsBeforeRevocation,
    gateSnapshot
  );
  completedLessons = nextCompletedLessons;

  const gatedActiveLessonId = clampLessonIdToUnlocked(activeLessonId, gateSnapshot);
  const retractedFromLessonId =
    gatedActiveLessonId !== activeLessonId ? activeLessonId : undefined;
  const didRetractForMasteryGates =
    retractedLessonIds.length > 0 || typeof retractedFromLessonId === 'number';
  const frontierGate = gateSnapshot.byLessonId[gateSnapshot.maxUnlockedLessonId];

  const upgradeReport = buildPersonalizedUpgradeReport({
    fromVersion,
    storedRevisions,
    completedLessons,
    historicalCompletedLessons: completedLessonsBeforeRevocation,
    completedTaskIds,
    staleTaskIds,
    activeLessonId: gatedActiveLessonId,
    historicalActiveLessonId: activeLessonIdBeforeGate,
    migratedLessonIds,
    retractedLessonIds,
    retractedFromLessonId,
    maxUnlockedLessonId: gateSnapshot.maxUnlockedLessonId,
    nextTargetMicroSkillId: frontierGate?.nextTargetMicroSkillId,
    nextTargetMicroSkillCode: frontierGate?.nextTargetMicroSkillCode,
    hasProgress,
  });

  return {
    migrated: {
      curriculumVersion: CURRICULUM_VERSION,
      lessonRevisionBySlug: { ...CURRENT_LESSON_REVISIONS },
      activeLessonId: gatedActiveLessonId,
      completedLessons,
      completedTaskIds,
      staleTaskIds,
      ...(codeByLesson ? { codeByLesson } : {}),
      ...(codeByTaskId ? { codeByTaskId } : {}),
      ...(lastPassingCodeByTaskId ? { lastPassingCodeByTaskId } : {}),
      ...(quirkHistoryByLesson ? { quirkHistoryByLesson } : {}),
      ...(activeTaskByLesson ? { activeTaskByLesson } : {}),
      ...(errorCountsByLesson ? { errorCountsByLesson } : {}),
      ...(recentDrillTitlesByLesson ? { recentDrillTitlesByLesson } : {}),
      ...(masteryStats ? { masteryStats } : {}),
      ...(syntaxHintUsedTasks ? { syntaxHintUsedTasks } : {}),
      ...(taskAttemptsById ? { taskAttemptsById } : {}),
    },
    didShiftLegacyIeeeIds,
    didInvalidateStaleTasks,
    didRetractForMasteryGates,
    migratedLessonIds,
    invalidatedTaskIds,
    retractedLessonIds,
    ...(typeof retractedFromLessonId === 'number' ? { retractedFromLessonId } : {}),
    upgradeReport,
  };
}

export function runLocalStorageCurriculumMigration(
  storage: StorageLike,
  keys: LocalStorageMigrationKeys
): CurriculumUpgradeReport | null {
  return executeLocalStorageCurriculumMigration(storage, keys, migrateProgressPayload);
}
