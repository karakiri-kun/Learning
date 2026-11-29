import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import {
  CURRICULUM_UPGRADE_CATALOG,
  CURRICULUM_VERSION,
  CURRICULUM_VERSION_LABEL,
  CURRENT_LESSON_REVISIONS,
  LEGACY_V2_TO_V3_LESSON_MAP,
  LEGACY_V2_TO_V3_TASK_MAP,
  UPGRADED_TASK_LESSON_MAP,
  UPGRADED_TASK_REVISIONS,
} from '../data/curriculumManifest.ts';
import {
  LESSON_BY_ID,
  LESSON_BY_SLUG,
  TASK_ID_BY_SLUG,
  VALID_LESSON_IDS,
  VALID_TASK_IDS,
} from '../data/lessonRegistry.ts';
import type {
  CurriculumUpgradeRecommendation,
  CurriculumUpgradeReport,
  MasteryStats,
  PredictQuestion,
  QuirkQAItem,
} from '../types/workbench.ts';
import {
  DEFAULT_MASTERY_STATS,
  clampLessonIdToUnlocked,
  evaluateCurriculumGates,
  reconcileGatedCompletedLessons,
} from './masteryEngine.ts';

/**
 * Content fingerprints that unambiguously identify pre-v3 IEEE 754 lessons when
 * stored under legacy lesson IDs 9–12 (before Prelim Lessons 9–10 were inserted).
 */
const LEGACY_V2_IEEE_CODE_MARKERS =
  /\b(?:exact_dyadic|non_dyadic|16_777_216|q_min_normal|biased_e|trailing_t|reconstructed|min_sub|two_sub|pos_z|neg_z|largest_sub|custom_qnan|dec64_bias|cohort_size|non_canonical_declets|is_snan)\b/;

/**
 * Content fingerprints that identify v3 Track II Lessons 9–10 (nibble grouping / bit shifts).
 */
const V3_BRIDGE_CODE_MARKERS =
  /\b(?:bin_byte|hex_byte|byte_dec|nibbles_match|bin_fifteen|hex_fifteen|matches_fifteen|binary_fraction_exact|decimal_tenth_rounds|low_nibble|high_back|low_back|top_sign_bit|as_int)\b/;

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

/**
 * Detects whether a stored snapshot contains pre-v3 IEEE 754 progress sitting on
 * legacy numeric lesson IDs 9–12 that must be safely shifted to Lessons 11–14.
 */
export function detectLegacyV2IeeeProgress(snapshot: MigratableProgressSnapshot): boolean {
  if (typeof snapshot.curriculumVersion === 'number' && snapshot.curriculumVersion >= 3) {
    return false;
  }

  // If immutable slugs are present, slug resolution supersedes heuristic ID shifting.
  if (
    (snapshot.completedLessonSlugs && snapshot.completedLessonSlugs.length > 0) ||
    (snapshot.completedTaskSlugs && snapshot.completedTaskSlugs.length > 0)
  ) {
    return false;
  }

  // Gather code snippets stored under IDs 9..12 or tasks l9-t*..l12-t*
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

  // If any code under 9..12 already contains v3 Track II bridge markers, do NOT shift!
  if (legacyCodeBlobs.some((blob) => V3_BRIDGE_CODE_MARKERS.test(blob))) {
    return false;
  }

  // Explicit v2 IEEE 754 markers in code under 9..12 => definite legacy v2 progress
  if (legacyCodeBlobs.some((blob) => LEGACY_V2_IEEE_CODE_MARKERS.test(blob))) {
    return true;
  }

  // Active task labels under 9..12 mentioning IEEE 754 sections
  for (const id of [9, 10, 11, 12]) {
    const label = snapshot.activeTaskByLesson?.[id]?.label ?? '';
    if (/IEEE 754|§3\.|Significand|Subnormal|NaN|Binary32/i.test(label)) {
      return true;
    }
  }

  // Structural heuristic: explicit curriculumVersion === 2 (or missing) with IDs in 9..12 and ZERO IDs in 13..14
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
  if (has9to12 && !has13or14) {
    return true;
  }

  return false;
}

/**
 * Returns true if the learner has any saved progress worth migrating or surfacing
 * upgrade recommendations for (returns false for brand-new users with clean storage).
 */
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
    for (const lesson of DEFAULT_LESSONS) {
      const saved = snapshot.codeByLesson[lesson.id];
      if (typeof saved === 'string' && saved.trim() && saved !== lesson.starterCode) {
        return true;
      }
    }
  }
  return false;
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

/**
 * Computes a personalized CurriculumUpgradeReport tailored to the learner's actual
 * progress, directing them to prove upgraded steps in rustc or complete newly inserted bridge lessons.
 * Returns null for brand-new learners or already up-to-date v3 learners with zero stale obligations.
 */
export function buildPersonalizedUpgradeReport(params: {
  fromVersion: number;
  storedRevisions: Record<string, number>;
  completedLessons: readonly number[];
  historicalCompletedLessons?: readonly number[];
  completedTaskIds: readonly string[];
  staleTaskIds: readonly string[];
  activeLessonId: number;
  historicalActiveLessonId?: number;
  migratedLessonIds: readonly number[];
  retractedLessonIds?: readonly number[];
  retractedFromLessonId?: number;
  maxUnlockedLessonId?: number;
  hasProgress: boolean;
}): CurriculumUpgradeReport | null {
  const {
    fromVersion,
    storedRevisions,
    completedLessons,
    historicalCompletedLessons = completedLessons,
    completedTaskIds,
    staleTaskIds,
    activeLessonId,
    historicalActiveLessonId = activeLessonId,
    migratedLessonIds,
    retractedLessonIds = [],
    retractedFromLessonId,
    maxUnlockedLessonId = 1,
    hasProgress,
  } = params;

  if (!hasProgress) return null;

  const hasRetraction =
    retractedLessonIds.length > 0 || typeof retractedFromLessonId === 'number';
  const hasRevisionDrift = DEFAULT_LESSONS.some(
    (lesson) => (storedRevisions[lesson.slug] ?? 1) < lesson.contentRevision
  );
  const needsUpgradeCheck =
    fromVersion < CURRICULUM_VERSION ||
    hasRevisionDrift ||
    staleTaskIds.length > 0 ||
    hasRetraction;
  if (!needsUpgradeCheck) return null;

  const completedLessonSet = new Set(historicalCompletedLessons);
  const completedTaskSet = new Set(completedTaskIds);
  const staleTaskSet = new Set(staleTaskIds);
  const allTouchedTaskIds = [...completedTaskIds, ...staleTaskIds];

  const highestTouchedLesson = Math.max(
    historicalActiveLessonId,
    activeLessonId,
    0,
    ...historicalCompletedLessons,
    ...completedLessons,
    ...allTouchedTaskIds.map((id) => {
      const m = /^l(\d+)-t\d+$/.exec(id);
      return m ? Number(m[1]) : 0;
    })
  );

  const recommendations: CurriculumUpgradeRecommendation[] = [];

  if (hasRetraction) {
    const gateLesson = LESSON_BY_ID.get(maxUnlockedLessonId) ?? DEFAULT_LESSONS[0];
    const isSynthesisGate = gateLesson.id >= 2;
    recommendations.push({
      id: `v4-mastery-gate-l${gateLesson.id}`,
      kind: 'mastery-gate',
      lessonId: gateLesson.id,
      lessonSlug: gateLesson.slug,
      title: isSynthesisGate
        ? `Prove Lesson ${gateLesson.id} Mastery + Combined L1–${gateLesson.id} Synthesis`
        : 'Prove Lesson 1 Deep Mastery to unlock Lesson 2',
      reason:
        'v4 locks further lessons until deep mastery is verified (rustc steps, >= 80% skill score, Predict recall, coding drill, and Combined 1–K Synthesis from Lesson 2 onward). All your prior mastery scores, drill history, and error metrics were preserved.',
      actionLabel: `Open Lesson ${gateLesson.id} Gate`,
    });
  }

  for (const desc of CURRICULUM_UPGRADE_CATALOG) {
    const lesson = LESSON_BY_SLUG.get(desc.lessonSlug);
    if (!lesson) continue;
    const prevRev =
      storedRevisions[lesson.slug] ??
      (fromVersion < desc.introducedInVersion ? 1 : lesson.contentRevision);

    if (desc.lessonSlug === 'rust-bool') {
      const isStaleStep3 = staleTaskSet.has('l1-t3');
      const touchedL1 =
        isStaleStep3 ||
        completedLessonSet.has(lesson.id) ||
        completedTaskSet.has('l1-t3') ||
        completedTaskSet.has('l1-t2') ||
        highestTouchedLesson >= 2;
      if (isStaleStep3 || (touchedL1 && prevRev < desc.minRevision)) {
        const needsStep3Redo =
          isStaleStep3 || completedTaskSet.has('l1-t3') || completedLessonSet.has(lesson.id);
        recommendations.push({
          id: desc.id,
          kind: needsStep3Redo ? 'redo-step' : 'review-concept',
          lessonId: lesson.id,
          lessonSlug: lesson.slug,
          taskId: desc.taskId,
          title: desc.title,
          reason: desc.reason,
          actionLabel: needsStep3Redo ? desc.actionLabel : 'Review Lesson 1',
        });
      }
      continue;
    }

    if (desc.lessonSlug === 'ieee-levels') {
      const isStaleStep1 = staleTaskSet.has('l11-t1');
      const touchedL11 =
        isStaleStep1 ||
        completedLessonSet.has(lesson.id) ||
        completedTaskSet.has('l11-t1') ||
        migratedLessonIds.includes(lesson.id);
      if (isStaleStep1 || (touchedL11 && prevRev < desc.minRevision)) {
        recommendations.push({
          id: desc.id,
          kind: 'redo-step',
          lessonId: lesson.id,
          lessonSlug: lesson.slug,
          taskId: desc.taskId,
          title: desc.title,
          reason: desc.reason,
          actionLabel: desc.actionLabel,
        });
      }
      continue;
    }

    if (desc.lessonSlug === 'bit-binary-fractions' || desc.lessonSlug === 'bit-shifts-masks') {
      const reachedOperatorsOrBeyond =
        highestTouchedLesson >= 6 || migratedLessonIds.length > 0;
      const shouldSuggestBridge =
        reachedOperatorsOrBeyond &&
        !completedLessonSet.has(lesson.id) &&
        (fromVersion < 3 || staleTaskSet.has('l11-t1'));
      if (shouldSuggestBridge) {
        recommendations.push({
          id: desc.id,
          kind: 'new-lesson',
          lessonId: lesson.id,
          lessonSlug: lesson.slug,
          title: desc.title,
          reason: desc.reason,
          actionLabel: desc.actionLabel,
        });
      }
    }
  }

  if (recommendations.length === 0 && migratedLessonIds.length === 0 && !hasRetraction) {
    return null;
  }

  const invalidatedLessonNumbers = [
    ...new Set(
      staleTaskIds
        .map((tid) => UPGRADED_TASK_LESSON_MAP[tid])
        .filter((lid): lid is number => typeof lid === 'number')
    ),
  ].sort((a, b) => a - b);

  const reverifyClause =
    invalidatedLessonNumbers.length > 0
      ? ` Lesson${invalidatedLessonNumbers.length > 1 ? 's' : ''} ${invalidatedLessonNumbers.join(' & ')} ${invalidatedLessonNumbers.length > 1 ? 'were' : 'was'} reopened until you compile and verify the upgraded step${invalidatedLessonNumbers.length > 1 ? 's' : ''} with rustc.`
      : '';

  const retractionClause = hasRetraction
    ? retractedLessonIds.length > 0
      ? ` Your completion bar was retracted (${retractedLessonIds.length} previously marked ${retractedLessonIds.length === 1 ? 'lesson' : 'lessons'} locked under the v4 Mastery Gate Standard) and all prior mastery scores, drill passes, and compiler telemetry were preserved.`
      : ` Lesson ${retractedFromLessonId} is now locked until Lesson ${maxUnlockedLessonId}'s Mastery Gate passes — all prior mastery scores, drill passes, and compiler telemetry were preserved.`
    : '';

  const shiftedSummary =
    migratedLessonIds.length > 0
      ? `Your existing IEEE 754 progress was safely shifted to Lessons ${migratedLessonIds.join(', ')} so Track II bridge Lessons 9–10 fit ahead of them.${reverifyClause}${retractionClause}`
      : hasRetraction
        ? `Curriculum v4 now enforces Mandatory Deep Mastery Gates and Cumulative 1–K Synthesis before unlocking further lessons.${reverifyClause}${retractionClause}`
        : `The curriculum has been upgraded to 3 tracks with \`let\` shadowing in Lesson 1, new bit-level bridge Lessons 9–10, and upgraded guided steps.${reverifyClause}`;

  return {
    fromVersion,
    toVersion: CURRICULUM_VERSION,
    detectedAt: new Date().toISOString(),
    headline: hasRetraction
      ? `Curriculum upgraded to ${CURRICULUM_VERSION_LABEL} · Completion bar retracted until mastery verified`
      : migratedLessonIds.length > 0
        ? `Curriculum upgraded to ${CURRICULUM_VERSION_LABEL} · Re-verification required`
        : `Curriculum upgraded to ${CURRICULUM_VERSION_LABEL} · Verify new concepts`,
    summary: shiftedSummary,
    migratedLessonIds: [...migratedLessonIds],
    ...(retractedLessonIds.length > 0 ? { retractedLessonIds: [...retractedLessonIds] } : {}),
    ...(typeof retractedFromLessonId === 'number' ? { retractedFromLessonId } : {}),
    recommendations,
  };
}

/**
 * Pure migration engine for both browser localStorage snapshots and imported JSON backups.
 * Resolves immutable slugs when present, safely shifts legacy v2 IEEE 754 IDs (9–12 -> 11–14),
 * strictly invalidates outdated completions on materially upgraded tasks so completion percentages
 * remain 100% honest, and produces a targeted CurriculumUpgradeReport.
 */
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

  // 1. Resolve lesson completions (prefer immutable slugs when present, else remap numeric IDs)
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

  // 2. Resolve task completions (prefer immutable task slugs when present, else remap task IDs)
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

  // Track which shifted IEEE lesson IDs (11..14) actually carried user progress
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

  // 3. Remap activeLessonId and keyed maps
  const rawActiveId = rawSnapshot.activeLessonId ?? 1;
  const mappedActiveId = didShiftLegacyIeeeIds ? mapLegacyLessonId(rawActiveId) : rawActiveId;
  const activeLessonId = VALID_LESSON_IDS.has(mappedActiveId) ? mappedActiveId : 1;

  const codeByLesson = remapLessonKeyedRecord(rawSnapshot.codeByLesson, didShiftLegacyIeeeIds);
  if (codeByLesson && didShiftLegacyIeeeIds) {
    // Ensure newly inserted Lessons 9 & 10 receive clean starter code
    for (const freshId of [9, 10]) {
      const freshLesson = LESSON_BY_ID.get(freshId);
      if (freshLesson) {
        codeByLesson[freshId] = freshLesson.starterCode;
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
        const task = lesson.miniTasks.find((t) => t.id === validId);
        if (task) {
          return { id: validId, label: `Step ${task.stepNumber}: ${task.title}` };
        }
      }
      return {
        id: validId,
        label: lesson
          ? `Lesson ${lesson.id} Example (${lesson.sections[0]})`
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
          label: `Lesson ${freshLesson.id} Example (${freshLesson.sections[0]})`,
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

  // 4. Strict invalidation of materially upgraded tasks whose prior pass occurred on an older revision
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
          const upgradedTask = parentLesson.miniTasks.find((t) => t.id === taskId);
          if (activeTaskByLesson?.[parentLesson.id]?.id === taskId && upgradedTask) {
            codeByLesson[parentLesson.id] = upgradedTask.starterCode;
          } else if (
            taskId === 'l11-t1' &&
            typeof codeByLesson[parentLesson.id] === 'string' &&
            /\bexact_dyadic\b/.test(codeByLesson[parentLesson.id])
          ) {
            codeByLesson[parentLesson.id] = parentLesson.starterCode;
          }
        }
      }
    }
  }

  // Invariant: any task in staleTaskSet MUST NOT remain in completedTaskIds, and its parent lesson
  // MUST NOT remain marked 100% completed in completedLessons until re-verified with rustc.
  const staleTaskIds = [...staleTaskSet];
  let didInvalidateStaleTasks = invalidatedTaskIds.length > 0;
  if (staleTaskSet.size > 0) {
    const prevTaskLen = completedTaskIds.length;
    completedTaskIds = completedTaskIds.filter((id) => !staleTaskSet.has(id));
    if (completedTaskIds.length !== prevTaskLen) didInvalidateStaleTasks = true;

    const lessonsWithStaleTasks = new Set<number>();
    for (const lesson of DEFAULT_LESSONS) {
      if (lesson.miniTasks.some((t) => staleTaskSet.has(t.id))) {
        lessonsWithStaleTasks.add(lesson.id);
      }
    }
    const prevLessonLen = completedLessons.length;
    completedLessons = completedLessons.filter((id) => !lessonsWithStaleTasks.has(id));
    if (completedLessons.length !== prevLessonLen) didInvalidateStaleTasks = true;
  }

  const activeLessonIdBeforeGate = activeLessonId;

  // 5. v4 Mandatory Deep Mastery Gate enforcement:
  //    Retract unverified completions & clamp activeLessonId into the unlocked frontier
  //    WHILE preserving 100% of masteryStats, completedTaskIds (non-stale), error telemetry, and saved code.
  const gateSnapshot = evaluateCurriculumGates({
    completedTaskIds,
    staleTaskIds,
    masteryStats: masteryStats ?? DEFAULT_MASTERY_STATS,
    aiPredictQuestions: rawSnapshot.aiPredictQuestions,
    now: options?.now,
  });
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

function mergeUpgradeReports(
  existing: CurriculumUpgradeReport | undefined,
  incoming: CurriculumUpgradeReport | null
): CurriculumUpgradeReport | null {
  if (!incoming) return existing ?? null;
  if (!existing || existing.manualPreview) return incoming;
  const byId = new Map<string, CurriculumUpgradeRecommendation>();
  for (const rec of existing.recommendations) byId.set(rec.id, rec);
  for (const rec of incoming.recommendations) byId.set(rec.id, rec);
  const mergedRetracted = [
    ...new Set([...(existing.retractedLessonIds ?? []), ...(incoming.retractedLessonIds ?? [])]),
  ].sort((a, b) => a - b);
  return {
    ...incoming,
    migratedLessonIds: [
      ...new Set([...existing.migratedLessonIds, ...incoming.migratedLessonIds]),
    ].sort((a, b) => a - b),
    ...(mergedRetracted.length > 0 ? { retractedLessonIds: mergedRetracted } : {}),
    ...(incoming.retractedFromLessonId !== undefined
      ? { retractedFromLessonId: incoming.retractedFromLessonId }
      : existing.retractedFromLessonId !== undefined
        ? { retractedFromLessonId: existing.retractedFromLessonId }
        : {}),
    recommendations: [...byId.values()],
  };
}

/**
 * Synchronous, idempotent localStorage migration executed once before React state hydrates.
 * - Brand-new users: stamps current version/revisions & empty `staleTaskIds` silently (no upgrade banner).
 * - Returning pre-v3 users: safely shifts legacy IEEE 754 IDs (9–12 -> 11–14), revokes outdated
 *   completions on upgraded tasks/lessons into `staleTaskIds`, and persists a live `CurriculumUpgradeReport`.
 * - Returning v3 users who upgraded before strict re-verification audit existed: runs a one-time
 *   `strictRevisionAudit` to revoke unverified pre-v3 completions and require real rustc proof.
 */
export function runLocalStorageCurriculumMigration(
  storage: StorageLike,
  keys: LocalStorageMigrationKeys
): CurriculumUpgradeReport | null {
  const storedVersion = readJson<number>(storage, keys.curriculumVersion);
  const storedRevisions = readJson<Record<string, number>>(storage, keys.lessonRevisions) ?? {};
  const hasStaleAuditStamp = storage.getItem(keys.staleTaskIds) !== null;

  const hasRevisionDrift = DEFAULT_LESSONS.some(
    (lesson) => (storedRevisions[lesson.slug] ?? 0) < lesson.contentRevision
  );

  // Fast path: already migrated to current version, current revisions, and strict audit completed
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
    lastPassingCodeByTaskId: readJson<Record<string, string>>(
      storage,
      keys.lastPassingCodeByTaskId
    ),
    activeTaskByLesson: readJson<Record<number, { id: string | null; label: string }>>(
      storage,
      keys.activeTaskByLesson
    ),
    quirkHistoryByLesson: readJson<Record<number, QuirkQAItem[]>>(
      storage,
      keys.quirkHistoryByLesson
    ),
    errorCountsByLesson: readJson<Record<number, Record<string, number>>>(
      storage,
      keys.errorCounts
    ),
    recentDrillTitlesByLesson: readJson<Record<number, string[]>>(
      storage,
      keys.recentDrillTitlesByLesson
    ),
    masteryStats: readJson<MasteryStats>(storage, keys.masteryStats),
    syntaxHintUsedTasks: readJson<string[]>(storage, keys.syntaxHintUsedTasks),
    taskAttemptsById: readJson<Record<string, number>>(storage, keys.taskAttemptsById),
  };

  // Run one-time strict audit if the browser upgraded to v3 before staleTaskIds enforcement existed
  const strictRevisionAudit = !hasStaleAuditStamp && storedVersion === CURRICULUM_VERSION;
  const outcome = migrateProgressPayload(snapshot, { strictRevisionAudit });

  if (outcome.didShiftLegacyIeeeIds) {
    if (outcome.migrated.activeLessonId !== undefined) {
      writeJson(storage, keys.activeLessonId, outcome.migrated.activeLessonId);
    }
    if (outcome.migrated.completedLessons) {
      writeJson(storage, keys.completedLessons, outcome.migrated.completedLessons);
    }
    if (outcome.migrated.completedTaskIds) {
      writeJson(storage, keys.completedTasks, outcome.migrated.completedTaskIds);
    }
    if (outcome.migrated.codeByLesson) {
      writeJson(storage, keys.codeByLesson, outcome.migrated.codeByLesson);
    }
    if (outcome.migrated.codeByTaskId) {
      writeJson(storage, keys.codeByTaskId, outcome.migrated.codeByTaskId);
    }
    if (outcome.migrated.lastPassingCodeByTaskId) {
      writeJson(storage, keys.lastPassingCodeByTaskId, outcome.migrated.lastPassingCodeByTaskId);
    }
    if (outcome.migrated.activeTaskByLesson) {
      writeJson(storage, keys.activeTaskByLesson, outcome.migrated.activeTaskByLesson);
    }
    if (outcome.migrated.quirkHistoryByLesson) {
      writeJson(storage, keys.quirkHistoryByLesson, outcome.migrated.quirkHistoryByLesson);
    }
    if (outcome.migrated.errorCountsByLesson) {
      writeJson(storage, keys.errorCounts, outcome.migrated.errorCountsByLesson);
    }
    if (outcome.migrated.recentDrillTitlesByLesson) {
      writeJson(
        storage,
        keys.recentDrillTitlesByLesson,
        outcome.migrated.recentDrillTitlesByLesson
      );
    }
    if (outcome.migrated.masteryStats) {
      writeJson(storage, keys.masteryStats, outcome.migrated.masteryStats);
    }
    if (outcome.migrated.syntaxHintUsedTasks) {
      writeJson(storage, keys.syntaxHintUsedTasks, outcome.migrated.syntaxHintUsedTasks);
    }
    if (outcome.migrated.taskAttemptsById) {
      writeJson(storage, keys.taskAttemptsById, outcome.migrated.taskAttemptsById);
    }
  } else if (outcome.didInvalidateStaleTasks || outcome.didRetractForMasteryGates) {
    if (outcome.migrated.activeLessonId !== undefined) {
      writeJson(storage, keys.activeLessonId, outcome.migrated.activeLessonId);
    }
    if (outcome.migrated.completedLessons) {
      writeJson(storage, keys.completedLessons, outcome.migrated.completedLessons);
    }
    if (outcome.migrated.completedTaskIds) {
      writeJson(storage, keys.completedTasks, outcome.migrated.completedTaskIds);
    }
    if (outcome.migrated.codeByLesson) {
      writeJson(storage, keys.codeByLesson, outcome.migrated.codeByLesson);
    }
    if (outcome.migrated.codeByTaskId) {
      writeJson(storage, keys.codeByTaskId, outcome.migrated.codeByTaskId);
    }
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
