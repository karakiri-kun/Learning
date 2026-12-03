import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import {
  CURRICULUM_UPGRADE_CATALOG,
  CURRICULUM_VERSION,
  CURRICULUM_VERSION_LABEL,
  UPGRADED_TASK_LESSON_MAP,
} from '../../data/curriculumManifest.ts';
import {
  LESSON_BY_ID,
  LESSON_BY_SLUG,
} from '../../data/lessonRegistry.ts';
import type {
  CurriculumUpgradeRecommendation,
  CurriculumUpgradeReport,
} from '../../types/lesson.ts';

/**
 * Computes a personalized CurriculumUpgradeReport tailored to the learner's actual
 * progress, directing them to prove upgraded steps in rustc or complete newly inserted bridge lessons.
 * Returns null for brand-new learners or already up-to-date v3/v4 learners with zero stale obligations.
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
  nextTargetMicroSkillId?: string;
  nextTargetMicroSkillCode?: string;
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
    nextTargetMicroSkillId,
    nextTargetMicroSkillCode,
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
    const kcId = nextTargetMicroSkillId ?? `kc-l${gateLesson.id}-1`;
    const kcCode = nextTargetMicroSkillCode ?? `KC ${gateLesson.id}.1`;
    recommendations.push({
      id: `v4-mastery-gate-l${gateLesson.id}`,
      kind: 'mastery-gate',
      lessonId: gateLesson.id,
      lessonSlug: gateLesson.slug,
      microSkillId: kcId,
      microSkillCode: kcCode,
      title: isSynthesisGate
        ? `Prove Lesson ${gateLesson.id} Mastery (${kcCode}) + Combined L1–${gateLesson.id} Synthesis`
        : `Prove Lesson 1 Deep Mastery (${kcCode}) to unlock Lesson 2`,
      reason:
        `v4 locks further lessons until deep mastery is verified across all 3 sub-lesson Atomic Micro-Skills (KC ${gateLesson.id}.1–${gateLesson.id}.3), >= 80% Bayesian skill score, Predict recall, coding drill, and Combined 1–K Synthesis. All your prior mastery scores, drill history, and error metrics were preserved and backfilled into the 42-KC graph.`,
      actionLabel: `Open Lesson ${gateLesson.id} Gate`,
    });
  }

  const coveredTaskIds = new Set<string>();

  for (const desc of CURRICULUM_UPGRADE_CATALOG) {
    const lesson = LESSON_BY_SLUG.get(desc.lessonSlug);
    if (!lesson) continue;
    const prevRev =
      storedRevisions[lesson.slug] ??
      (fromVersion < desc.introducedInVersion ? 1 : lesson.contentRevision);

    if (desc.taskId) {
      const isStaleTask = staleTaskSet.has(desc.taskId);
      const hasCompletedTaskOrLesson =
        isStaleTask ||
        completedTaskSet.has(desc.taskId) ||
        completedLessonSet.has(lesson.id);
      const hasTouchedLesson =
        hasCompletedTaskOrLesson ||
        migratedLessonIds.includes(lesson.id) ||
        lesson.miniTasks.some((t) => completedTaskSet.has(t.id)) ||
        (desc.allowReviewFallbackWhenLessonTouched
          ? highestTouchedLesson > lesson.id
          : false);

      if (isStaleTask || (hasTouchedLesson && prevRev < desc.minRevision)) {
        const useRedoStep =
          hasCompletedTaskOrLesson || !desc.allowReviewFallbackWhenLessonTouched;
        recommendations.push({
          id: desc.id,
          kind: useRedoStep ? 'redo-step' : 'review-concept',
          lessonId: lesson.id,
          lessonSlug: lesson.slug,
          taskId: desc.taskId,
          title: desc.title,
          reason: desc.reason,
          actionLabel: useRedoStep
            ? desc.actionLabel
            : (desc.reviewActionLabel ?? `Review Lesson ${lesson.id}`),
        });
        coveredTaskIds.add(desc.taskId);
      }
      continue;
    }

    if (desc.kind === 'new-lesson') {
      const minThreshold =
        desc.minHighestTouchedLessonToSuggest ?? Math.max(1, lesson.id - 3);
      const reachedPrerequisite =
        highestTouchedLesson >= minThreshold || migratedLessonIds.length > 0;
      const shouldSuggestBridge =
        reachedPrerequisite &&
        !completedLessonSet.has(lesson.id) &&
        (fromVersion < desc.introducedInVersion || staleTaskIds.length > 0);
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

  // Generic fallback for any future task in `staleTaskIds` not already represented in `CURRICULUM_UPGRADE_CATALOG`
  for (const staleTaskId of staleTaskIds) {
    if (coveredTaskIds.has(staleTaskId)) continue;
    const lessonId = UPGRADED_TASK_LESSON_MAP[staleTaskId];
    const lesson = typeof lessonId === 'number' ? LESSON_BY_ID.get(lessonId) : undefined;
    const task = lesson?.miniTasks.find((t) => t.id === staleTaskId);
    if (!lesson || !task) continue;
    recommendations.push({
      id: task.upgradeNote?.id ?? `upgrade-${task.id}-redo`,
      kind: 'redo-step',
      lessonId: lesson.id,
      lessonSlug: lesson.slug,
      taskId: task.id,
      title:
        task.upgradeNote?.title ??
        `Lesson ${lesson.id} Step ${task.stepNumber} upgraded: ${task.title}`,
      reason:
        task.upgradeNote?.reason ??
        `Step ${task.stepNumber} (${task.title}) has updated verification criteria. Compile & pass it with rustc to re-verify your mastery.`,
      actionLabel:
        task.upgradeNote?.actionLabel ?? `Redo L${lesson.id} Step ${task.stepNumber}`,
    });
    coveredTaskIds.add(staleTaskId);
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

export function mergeUpgradeReports(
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
