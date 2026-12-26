import { useCallback, useEffect, useLayoutEffect, useMemo } from 'react';
import { getCachedCourseModuleCatalog, loadCourseModuleCatalog } from '../data/courseModuleCatalogLoader';
import { isMathCourseId } from '../data/courses/mathCourseMeta';
import type { MathPlannerModuleMeta } from '../data/courseSummaryCatalog';
import { useStudyPlanner } from '../hooks/useStudyPlanner';
import {
  getCoursePlannerSummary,
  normalizeBlockCourseId,
} from '../utils/planner/coursePlannerAdapter';
import type { ActiveMathCourseId, MathLaunchIntent } from '../hooks/useCourseHub';
import type { CourseId, MathCourseId, MathCourseProgress } from '../types/course';
import type {
  CurriculumGateSnapshot,
  MasteryStats,
  NotificationAction,
  ScheduledStudyBlock,
} from '../types/workbench';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';

export interface PlannerRuntimeActions {
  handleLaunchPlannedBlock: (block: ScheduledStudyBlock) => void;
  handleStartQuickSprint: (minutes: number) => void;
  handleToggleMute1h: () => void;
  handleTriggerNotificationAction: (action: NotificationAction, toastId?: string) => void;
}

export interface StudyPlannerRuntimePayload {
  planner: ReturnType<typeof useStudyPlanner>;
  plannerActions: PlannerRuntimeActions;
}

export interface StudyPlannerRuntimeProps {
  activeCourseId: CourseId;
  activeLessonId: number;
  activeLessonShortLabel: string;
  mathProgressByCourse: Record<MathCourseId, MathCourseProgress>;
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  masteryStats: MasteryStats;
  gateSnapshot: CurriculumGateSnapshot | null;
  selectCourse: (courseId: CourseId) => void;
  launchMathModuleItem: (intent: Omit<MathLaunchIntent, 'seq'>) => void;
  openPlannerDrawer: () => void;
  closePlannerDrawer: () => void;
  requestRustRuntime: () => void;
  pendingBackup: WorkbenchProgressBackup | null;
  onConsumePendingBackup: () => void;
  onPublish: (payload: StudyPlannerRuntimePayload) => void;
}

export function StudyPlannerRuntime({
  activeCourseId,
  activeLessonId,
  activeLessonShortLabel,
  mathProgressByCourse,
  completedLessons,
  completedTaskIds,
  staleTaskIds,
  masteryStats,
  gateSnapshot,
  selectCourse,
  launchMathModuleItem,
  openPlannerDrawer,
  closePlannerDrawer,
  requestRustRuntime,
  pendingBackup,
  onConsumePendingBackup,
  onPublish,
}: StudyPlannerRuntimeProps) {
  const planner = useStudyPlanner({
    activeCourseId,
    mathProgressByCourse,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats,
    gateSnapshot,
  });

  useEffect(() => {
    if (!pendingBackup) return;
    onConsumePendingBackup();
    void planner.restorePlannerFromBackup(pendingBackup);
  }, [onConsumePendingBackup, pendingBackup, planner.restorePlannerFromBackup]);

  const handleLaunchPlannedBlock = useCallback(
    (block: ScheduledStudyBlock) => {
      const targetCourseId = normalizeBlockCourseId(block);
      closePlannerDrawer();

      if (targetCourseId !== activeCourseId) {
        selectCourse(targetCourseId);
      }

      if (isMathCourseId(targetCourseId)) {
        const mathProgress = mathProgressByCourse[targetCourseId];
        const launchWithModules = (modules: readonly MathPlannerModuleMeta[]) => {
          const passedTraps = new Set(mathProgress?.passedTrapIds ?? []);
          const completedProblems = new Set(mathProgress?.completedProblemIds ?? []);
          const isTrapBlock = block.kind === 'mastery-gate' || block.kind === 'synthesis-sprint';
          const targetId = isTrapBlock
            ? block.taskIds?.find((id) => !passedTraps.has(id)) ?? block.taskIds?.[0]
            : block.taskIds?.find((id) => !completedProblems.has(id)) ?? block.taskIds?.[0];
          const owningModule =
            (targetId
              ? modules.find((m) =>
                  isTrapBlock ? m.trapIds.includes(targetId) : m.problemIds.includes(targetId)
                )
              : undefined) ??
            modules.find((m) => m.id === block.moduleId) ??
            modules[0];
          if (owningModule) {
            launchMathModuleItem({
              courseId: targetCourseId as ActiveMathCourseId,
              moduleId: owningModule.id,
              ...(targetId ? { itemId: targetId } : {}),
              itemKind: isTrapBlock ? 'trap' : 'problem',
            });
          }
        };
        const cached = getCachedCourseModuleCatalog();
        if (cached) {
          launchWithModules(cached.getMathPlannerModules(targetCourseId));
        } else {
          void loadCourseModuleCatalog().then((api) =>
            launchWithModules(api.getMathPlannerModules(targetCourseId))
          );
        }
        planner.startFocusBlock(block);
        return;
      }

      requestRustRuntime();
      planner.startFocusBlock({ ...block, courseId: targetCourseId });
    },
    [
      activeCourseId,
      closePlannerDrawer,
      launchMathModuleItem,
      mathProgressByCourse,
      planner,
      requestRustRuntime,
      selectCourse,
    ]
  );

  const handleStartQuickSprint = useCallback(
    (minutes: number) => {
      const summary = getCoursePlannerSummary({
        courseId: activeCourseId,
        activeLessonId,
        activeLessonLabel: activeLessonShortLabel,
        mathProgressByCourse,
      });
      let resolvedLessonId = activeLessonId;
      if (isMathCourseId(activeCourseId)) {
        const mathProgress = mathProgressByCourse[activeCourseId];
        const modules = getCachedCourseModuleCatalog()?.getMathPlannerModules(activeCourseId);
        const activeMod = modules
          ? modules.find((m) => m.id === mathProgress?.activeModuleId) ?? modules[0]
          : null;
        if (activeMod) {
          resolvedLessonId = activeMod.number;
        } else {
          const m = /-m(\d+)$/.exec(mathProgress?.activeModuleId ?? '');
          resolvedLessonId = m ? Number(m[1]) : 1;
        }
      }
      closePlannerDrawer();
      planner.startFocusBlock({
        courseId: activeCourseId,
        lessonId: resolvedLessonId,
        title: summary.activeUnitLabel,
        durationMinutes: minutes,
      });
    },
    [
      activeCourseId,
      activeLessonId,
      activeLessonShortLabel,
      closePlannerDrawer,
      mathProgressByCourse,
      planner,
    ]
  );

  const handleToggleMute1h = useCallback(() => {
    const now = Date.now();
    const currentlyMuted =
      typeof planner.state.notificationPrefs.mutedUntilMs === 'number' &&
      planner.state.notificationPrefs.mutedUntilMs > now;
    planner.updateNotificationPrefs({
      mutedUntilMs: currentlyMuted ? null : now + 60 * 60 * 1000,
    });
  }, [planner]);

  const handleTriggerNotificationAction = useCallback(
    (action: NotificationAction, toastId?: string) => {
      if (toastId) planner.dismissToast(toastId);
      if (action.kind === 'open-plan') {
        openPlannerDrawer();
        return;
      }
      if (action.kind === 'rebalance-overdue') {
        planner.rebalanceOverdue();
        openPlannerDrawer();
        return;
      }
      if (action.kind === 'start-break') {
        planner.startBreakTimer();
        return;
      }
      if (action.kind === 'return-to-focus') {
        planner.dismissLockInViolation();
        return;
      }
      if (action.kind === 'start-next-block') {
        const target =
          (action.blockId ? planner.blocks.find((b) => b.id === action.blockId) : null) ??
          planner.metrics.nextDueBlock;
        if (target) {
          handleLaunchPlannedBlock(target);
        } else {
          openPlannerDrawer();
        }
      }
    },
    [handleLaunchPlannedBlock, openPlannerDrawer, planner]
  );

  const plannerActions = useMemo<PlannerRuntimeActions>(
    () => ({
      handleLaunchPlannedBlock,
      handleStartQuickSprint,
      handleToggleMute1h,
      handleTriggerNotificationAction,
    }),
    [
      handleLaunchPlannedBlock,
      handleStartQuickSprint,
      handleToggleMute1h,
      handleTriggerNotificationAction,
    ]
  );

  const payload = useMemo<StudyPlannerRuntimePayload>(
    () => ({ planner, plannerActions }),
    [planner, plannerActions]
  );

  useLayoutEffect(() => {
    onPublish(payload);
  }, [onPublish, payload]);

  return null;
}
