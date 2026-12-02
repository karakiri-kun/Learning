import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { DEFAULT_LESSONS } from '../../data/curriculum';
import { createPlannerNotification } from '../../utils/notificationEngine';
import {
  buildMaxVelocityNotificationPrefs,
  buildMaxVelocityStudyPlanConfig,
  computePlannerMetrics,
  exportStudyPlanToIcs,
  exportStudyPlanToJson,
  exportStudyPlanToMarkdown,
  generateAdaptiveStudyPlan,
  rebalanceOverdueBlocks,
  toLocalDateKey,
} from '../../utils/studyPlannerEngine';
import type {
  MasteryStats,
  NotificationPreferences,
  PlannerNotification,
  PlannerState,
  StudyPlanConfig,
} from '../../types/workbench';
import { MAX_NOTIFICATIONS, triggerTextFileDownload } from './plannerStorage';
import type { PushNotificationParams } from './usePlannerNotifications';

interface UsePlannerScheduleParams {
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  masteryStats: MasteryStats;
  stateRef: MutableRefObject<PlannerState>;
  setState: Dispatch<SetStateAction<PlannerState>>;
  deliverChannels: (notification: PlannerNotification, prefs: NotificationPreferences) => void;
  pushNotification: (input: PushNotificationParams) => PlannerNotification;
}

export function usePlannerSchedule({
  completedLessons,
  completedTaskIds,
  staleTaskIds,
  masteryStats,
  stateRef,
  setState,
  deliverChannels,
  pushNotification,
}: UsePlannerScheduleParams) {
  const createOrUpdatePlan = useCallback(
    (nextConfig: StudyPlanConfig) => {
      const nowMs = Date.now();
      const today = toLocalDateKey(new Date(nowMs));
      const { blocks, effectiveDailyMinutes } = generateAdaptiveStudyPlan({
        config: nextConfig,
        lessons: DEFAULT_LESSONS,
        completedLessons,
        completedTaskIds,
        staleTaskIds,
        masteryStats,
        todayKey: today,
        existingCompletedBlocks: stateRef.current.blocks,
      });

      const resolvedConfig: StudyPlanConfig = {
        ...nextConfig,
        dailyMinutes: effectiveDailyMinutes,
      };
      const pendingCount = blocks.filter((b) => b.status !== 'completed').length;
      const lastDate = blocks[blocks.length - 1]?.date ?? today;

      const notification = createPlannerNotification({
        category: 'schedule',
        severity: 'success',
        title: 'Mastery schedule updated',
        message: `Scheduled ${pendingCount} focused blocks (${effectiveDailyMinutes}m/day) targeting full mastery by ${lastDate}.`,
        nowMs,
      });

      setState((prev) => ({
        ...prev,
        isConfigured: true,
        createdAt: prev.createdAt ?? nowMs,
        updatedAt: nowMs,
        config: resolvedConfig,
        blocks,
        timer:
          prev.timer.phase === 'idle'
            ? {
                ...prev.timer,
                plannedSeconds: resolvedConfig.focusBlockMinutes * 60,
                remainingSeconds: resolvedConfig.focusBlockMinutes * 60,
              }
            : prev.timer,
        notifications: [notification, ...prev.notifications].slice(0, MAX_NOTIFICATIONS),
      }));
      deliverChannels(notification, stateRef.current.notificationPrefs);
    },
    [
      completedLessons,
      completedTaskIds,
      staleTaskIds,
      masteryStats,
      stateRef,
      setState,
      deliverChannels,
    ]
  );

  const applyMaxVelocityAutopilot = useCallback(() => {
    const today = toLocalDateKey(new Date());
    const maxConfig = buildMaxVelocityStudyPlanConfig(today);
    const maxPrefs = buildMaxVelocityNotificationPrefs();
    setState((prev) => ({
      ...prev,
      notificationPrefs: {
        ...maxPrefs,
        browserNotifications: prev.notificationPrefs.browserNotifications,
      },
    }));
    createOrUpdatePlan(maxConfig);
  }, [createOrUpdatePlan, setState]);

  const rebalanceOverdue = useCallback(() => {
    const nowMs = Date.now();
    const today = toLocalDateKey(new Date(nowMs));
    const result = rebalanceOverdueBlocks({
      blocks: stateRef.current.blocks,
      config: stateRef.current.config,
      todayKey: today,
    });
    if (result.movedCount === 0) return 0;

    const notification = createPlannerNotification({
      category: 'schedule',
      severity: 'info',
      title: `Rebalanced ${result.movedCount} overdue ${result.movedCount === 1 ? 'block' : 'blocks'}`,
      message:
        'Missed blocks have been packed into your upcoming study days without dropping mastery coverage.',
      nowMs,
    });

    setState((prev) => ({
      ...prev,
      updatedAt: nowMs,
      blocks: result.blocks,
      notifications: [notification, ...prev.notifications].slice(0, MAX_NOTIFICATIONS),
    }));
    deliverChannels(notification, stateRef.current.notificationPrefs);
    return result.movedCount;
  }, [deliverChannels, setState, stateRef]);

  const toggleBlockComplete = useCallback(
    (blockId: string) => {
      const nowMs = Date.now();
      setState((prev) => ({
        ...prev,
        updatedAt: nowMs,
        blocks: prev.blocks.map((b) => {
          if (b.id !== blockId) return b;
          if (b.status === 'completed') {
            return { ...b, status: 'scheduled' as const, completedAt: undefined };
          }
          return {
            ...b,
            status: 'completed' as const,
            completedAt: nowMs,
            actualMinutes: b.actualMinutes ?? b.durationMinutes,
          };
        }),
      }));
    },
    [setState]
  );

  const downloadIcsCalendar = useCallback(() => {
    const ics = exportStudyPlanToIcs(stateRef.current.blocks);
    triggerTextFileDownload(
      ics,
      `rust-mastery-plan-${toLocalDateKey(new Date())}.ics`,
      'text/calendar;charset=utf-8'
    );
    pushNotification({
      category: 'schedule',
      severity: 'success',
      title: 'Calendar file exported (.ics)',
      message:
        'Import into Apple Calendar, Thunderbird, Nextcloud, Outlook, or Google Calendar for 10-minute session reminders.',
    });
    return ics;
  }, [pushNotification, stateRef]);

  const downloadMarkdownChecklist = useCallback(() => {
    const today = toLocalDateKey(new Date());
    const current = stateRef.current;
    const currentMetrics = computePlannerMetrics({
      blocks: current.blocks,
      sessionLogs: current.sessionLogs,
      todayKey: today,
    });
    const md = exportStudyPlanToMarkdown(current.blocks, current.config, currentMetrics);
    triggerTextFileDownload(md, `rust-mastery-checklist-${today}.md`, 'text/markdown;charset=utf-8');
    pushNotification({
      category: 'schedule',
      severity: 'success',
      title: 'Markdown checklist exported (.md)',
      message: 'Ready for Obsidian, Logseq, Notion, or any open-source Markdown notes app.',
    });
    return md;
  }, [pushNotification, stateRef]);

  const downloadJsonSchedule = useCallback(() => {
    const today = toLocalDateKey(new Date());
    const current = stateRef.current;
    const currentMetrics = computePlannerMetrics({
      blocks: current.blocks,
      sessionLogs: current.sessionLogs,
      todayKey: today,
    });
    const json = exportStudyPlanToJson(current.blocks, current.config, currentMetrics);
    triggerTextFileDownload(json, `rust-mastery-plan-${today}.json`, 'application/json;charset=utf-8');
    pushNotification({
      category: 'schedule',
      severity: 'success',
      title: 'Open JSON schedule exported (.json)',
      message: 'Structured schedule snapshot saved for scripts or external calendar automation.',
    });
    return json;
  }, [pushNotification, stateRef]);

  return {
    createOrUpdatePlan,
    applyMaxVelocityAutopilot,
    rebalanceOverdue,
    toggleBlockComplete,
    downloadIcsCalendar,
    downloadMarkdownChecklist,
    downloadJsonSchedule,
  };
}
