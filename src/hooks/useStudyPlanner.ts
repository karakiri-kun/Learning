import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCachedFullLessons } from '../data/curriculumLoader';
import { PLACEHOLDER_LESSON_SPECS } from '../data/lessonMetaIndex';
import {
  buildDefaultPlannerState,
  computePlannerMetrics,
  markOverdueBlocks,
  reconcileBlocksWithCurriculumProgress,
  toLocalDateKey,
} from '../utils/studyPlannerEngine';
import { DEFAULT_MASTERY_STATS } from '../utils/mastery/masteryModel';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import { extractMathProgressByCourseFromBundle } from '../utils/math/mathProgressMerge';
import type { CourseId, MathCourseId, MathCourseProgress } from '../types/course';
import type { CurriculumGateSnapshot, MasteryStats, PlannerState } from '../types/workbench';
import { loadStoredPlannerState } from './planner/plannerStorage';
import { useFocusTimer } from './planner/useFocusTimer';
import { useDebouncedPlannerSave } from './planner/useDebouncedPlannerSave';
import { useGoogleCalendarSync, type GoogleCalendarSyncMeta } from './planner/useGoogleCalendarSync';
import { usePlannerNotifications } from './planner/usePlannerNotifications';
import { usePlannerSchedule } from './planner/usePlannerSchedule';
import { useStrictLockIn } from './planner/useStrictLockIn';

export type { GoogleCalendarSyncMeta };

export interface UseStudyPlannerParams {
  activeCourseId?: CourseId;
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress | null>>;
  probabilityProgress?: MathCourseProgress | null;
  signalsProgress?: MathCourseProgress | null;
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  masteryStats: MasteryStats;
  gateSnapshot?: CurriculumGateSnapshot | null;
}

export function useStudyPlanner({
  activeCourseId = 'rust',
  mathProgressByCourse,
  probabilityProgress = null,
  signalsProgress = null,
  completedLessons,
  completedTaskIds,
  staleTaskIds,
  masteryStats,
  gateSnapshot = null,
}: UseStudyPlannerParams) {
  const [state, setState] = useState<PlannerState>(() => loadStoredPlannerState());
  const stateRef = useRef<PlannerState>(state);
  stateRef.current = state;

  useDebouncedPlannerSave(state, stateRef);

  const notifications = usePlannerNotifications({ notifications: state.notifications, stateRef, setState });
  const strictLockIn = useStrictLockIn({ stateRef, pushNotification: notifications.pushNotification });
  const schedule = usePlannerSchedule({
    activeCourseId,
    mathProgressByCourse,
    probabilityProgress,
    signalsProgress,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats,
    gateSnapshot,
    stateRef,
    setState,
    deliverChannels: notifications.deliverChannels,
    pushNotification: notifications.pushNotification,
  });
  const focusTimer = useFocusTimer({
    timer: state.timer,
    tabTitleTimer: state.notificationPrefs.tabTitleTimer,
    stateRef,
    setState,
    deliverChannels: notifications.deliverChannels,
    onClearLockIn: strictLockIn.dismissLockInViolation,
  });
  const googleCalendar = useGoogleCalendarSync({ stateRef, pushNotification: notifications.pushNotification });

  const todayKey = toLocalDateKey(new Date());
  const reconciledBlocksResult = useMemo(
    () =>
      reconcileBlocksWithCurriculumProgress(state.blocks, {
        lessons: getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS,
        completedLessons,
        completedTaskIds,
        staleTaskIds,
        gateSnapshot,
        mathProgressByCourse,
        probabilityProgress,
        signalsProgress,
      }),
    [state.blocks, completedLessons, completedTaskIds, staleTaskIds, gateSnapshot, mathProgressByCourse, probabilityProgress, signalsProgress]
  );

  useEffect(() => {
    if (!reconciledBlocksResult.changed) return;
    setState((prev) => ({ ...prev, updatedAt: Date.now(), blocks: reconciledBlocksResult.blocks }));
  }, [reconciledBlocksResult]);

  const normalizedBlocks = useMemo(() => markOverdueBlocks(reconciledBlocksResult.blocks, todayKey), [reconciledBlocksResult.blocks, todayKey]);
  const metrics = useMemo(() => computePlannerMetrics({ blocks: normalizedBlocks, sessionLogs: state.sessionLogs, todayKey }), [normalizedBlocks, state.sessionLogs, todayKey]);

  const { clearToasts } = notifications;
  const { dismissLockInViolation } = strictLockIn;

  const resetPlanner = useCallback(() => {
    setState(buildDefaultPlannerState());
    clearToasts();
    dismissLockInViolation();
  }, [dismissLockInViolation, clearToasts]);

  const restorePlannerFromBackup = useCallback(
    async (backup: WorkbenchProgressBackup) => {
      const { reconcilePlannerAfterProgressImport } = await import('../utils/plannerBackup');
      const reconciled = reconcilePlannerAfterProgressImport({
        importedPlannerState: backup.plannerState,
        currentPlannerState: stateRef.current,
        activeCourseId: backup.activeCourseId ?? activeCourseId,
        mathProgressByCourse: {
          ...mathProgressByCourse,
          ...extractMathProgressByCourseFromBundle(backup.mathProgress),
        },
        probabilityProgress: backup.mathProgress?.probability ?? probabilityProgress,
        signalsProgress: backup.mathProgress?.signals ?? signalsProgress,
        completedLessons: backup.completedLessons,
        completedTaskIds: backup.completedTaskIds,
        staleTaskIds: backup.staleTaskIds ?? [],
        masteryStats: backup.masteryStats ?? DEFAULT_MASTERY_STATS,
      });
      setState(reconciled.nextState);
      clearToasts();
      dismissLockInViolation();
    },
    [activeCourseId, clearToasts, dismissLockInViolation, mathProgressByCourse, probabilityProgress, signalsProgress]
  );

  return useMemo(
    () => ({
      state,
      blocks: normalizedBlocks,
      metrics,
      unreadCount: notifications.unreadCount,
      activeToasts: notifications.activeToasts,
      browserPermission: notifications.browserPermission,
      ...strictLockIn,
      ...googleCalendar,
      ...schedule,
      ...focusTimer,
      dismissToast: notifications.dismissToast,
      markNotificationRead: notifications.markNotificationRead,
      markAllNotificationsRead: notifications.markAllNotificationsRead,
      clearNotifications: notifications.clearNotifications,
      updateNotificationPrefs: notifications.updateNotificationPrefs,
      requestBrowserNotificationPermission: notifications.requestBrowserNotificationPermission,
      sendTestNotification: notifications.sendTestNotification,
      restorePlannerFromBackup,
      resetPlanner,
    }),
    [state, normalizedBlocks, metrics, notifications, strictLockIn, googleCalendar, schedule, focusTimer, restorePlannerFromBackup, resetPlanner]
  );
}
