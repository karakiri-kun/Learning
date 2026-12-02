import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildDefaultPlannerState,
  computePlannerMetrics,
  markOverdueBlocks,
  toLocalDateKey,
} from '../utils/studyPlannerEngine';
import type { MasteryStats, PlannerState } from '../types/workbench';
import { loadStoredPlannerState, savePlannerState } from './planner/plannerStorage';
import { useFocusTimer } from './planner/useFocusTimer';
import { useGoogleCalendarSync, type GoogleCalendarSyncMeta } from './planner/useGoogleCalendarSync';
import { usePlannerNotifications } from './planner/usePlannerNotifications';
import { usePlannerSchedule } from './planner/usePlannerSchedule';
import { useStrictLockIn } from './planner/useStrictLockIn';

export type { GoogleCalendarSyncMeta };

export interface UseStudyPlannerParams {
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  masteryStats: MasteryStats;
}

export function useStudyPlanner({
  completedLessons,
  completedTaskIds,
  staleTaskIds,
  masteryStats,
}: UseStudyPlannerParams) {
  const [state, setState] = useState<PlannerState>(() => loadStoredPlannerState());
  const stateRef = useRef<PlannerState>(state);
  stateRef.current = state;

  useEffect(() => {
    savePlannerState(state);
  }, [state]);

  const notifications = usePlannerNotifications({
    notifications: state.notifications,
    stateRef,
    setState,
  });

  const strictLockIn = useStrictLockIn({
    stateRef,
    pushNotification: notifications.pushNotification,
  });

  const schedule = usePlannerSchedule({
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats,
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

  const googleCalendar = useGoogleCalendarSync({
    stateRef,
    pushNotification: notifications.pushNotification,
  });

  const todayKey = toLocalDateKey(new Date());

  const normalizedBlocks = useMemo(
    () => markOverdueBlocks(state.blocks, todayKey),
    [state.blocks, todayKey]
  );

  const metrics = useMemo(
    () =>
      computePlannerMetrics({
        blocks: normalizedBlocks,
        sessionLogs: state.sessionLogs,
        todayKey,
      }),
    [normalizedBlocks, state.sessionLogs, todayKey]
  );

  const resetPlanner = useCallback(() => {
    setState(buildDefaultPlannerState());
    notifications.clearToasts();
    strictLockIn.dismissLockInViolation();
  }, [strictLockIn, notifications]);

  return {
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
    resetPlanner,
  };
}
