import { useCallback, useMemo, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { getCourseById } from '../../data/courseSummaryCatalog';
import { isMathCourseId } from '../../data/courses/mathCourseMeta';
import type { ProbabilityCramStage } from '../../data/courses/probability/cramData';
import { getCachedFullLessons } from '../../data/curriculumLoader';
import { PLACEHOLDER_LESSON_SPECS } from '../../data/lessonMetaIndex';
import type { CourseId, MathCourseId, MathCourseProgress } from '../../types/course';
import { createPlannerNotification } from '../../utils/notificationEngine';
import { buildCourseStudyUnits, getUnverifiedBlockNotice, isSelfCheckableStudyBlock, loadCramStagesForCourse, normalizeBlockCourseId } from '../../utils/planner/coursePlannerAdapter';
import {
  buildMaxVelocityNotificationPrefs, buildMaxVelocityStudyPlanConfig, computePlannerMetrics,
  exportStudyPlanToIcs, exportStudyPlanToJson, exportStudyPlanToMarkdown,
  generateAdaptiveStudyPlan, isStudyBlockVerifiedByProgress, rebalanceOverdueBlocks, toLocalDateKey,
} from '../../utils/studyPlannerEngine';
import type { CurriculumGateSnapshot, MasteryStats, NotificationPreferences, PlannerNotification, PlannerState, ScheduledStudyBlock, StudyPlanConfig } from '../../types/workbench';
import { triggerTextFileDownload } from '../../utils/downloadTextFile';
import { MAX_NOTIFICATIONS } from './plannerStorage';
import type { PushNotificationParams } from './usePlannerNotifications';

interface UsePlannerScheduleParams {
  activeCourseId: CourseId;
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress | null>>;
  probabilityProgress?: MathCourseProgress | null;
  signalsProgress?: MathCourseProgress | null;
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  masteryStats: MasteryStats;
  gateSnapshot?: CurriculumGateSnapshot | null;
  stateRef: MutableRefObject<PlannerState>;
  setState: Dispatch<SetStateAction<PlannerState>>;
  deliverChannels: (notification: PlannerNotification, prefs: NotificationPreferences) => void;
  pushNotification: (input: PushNotificationParams) => PlannerNotification;
}

export function usePlannerSchedule({
  activeCourseId,
  mathProgressByCourse,
  probabilityProgress = null,
  signalsProgress = null,
  completedLessons,
  completedTaskIds,
  staleTaskIds,
  masteryStats,
  gateSnapshot = null,
  stateRef,
  setState,
  deliverChannels,
  pushNotification,
}: UsePlannerScheduleParams) {
  const createOrUpdatePlan = useCallback(
    (nextConfig: StudyPlanConfig) => {
      const applyPlan = (cramStages?: readonly ProbabilityCramStage[]) => {
        const nowMs = Date.now();
        const today = toLocalDateKey(new Date(nowMs));
        const rustLessons = getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS;
        const courseUnits = buildCourseStudyUnits({
          courseId: activeCourseId,
          focusBlockMinutes: nextConfig.focusBlockMinutes,
          rustLessons,
          completedLessons,
          completedTaskIds,
          staleTaskIds,
          mathProgressByCourse,
          probabilityProgress,
          signalsProgress,
          cramMode: nextConfig.dailyMinutes >= 480,
          cramStages,
        });

        const liveVelocity =
          stateRef.current.sessionLogs.length >= 2
            ? computePlannerMetrics({
                blocks: stateRef.current.blocks,
                sessionLogs: stateRef.current.sessionLogs,
                todayKey: today,
              }).velocityMultiplier
            : undefined;

        const { blocks, effectiveDailyMinutes } = generateAdaptiveStudyPlan({
          config: nextConfig,
          lessons: rustLessons,
          completedLessons,
          completedTaskIds,
          staleTaskIds,
          masteryStats,
          todayKey: today,
          existingCompletedBlocks: stateRef.current.blocks,
          courseId: activeCourseId,
          customUnits: courseUnits,
          mathProgressByCourse,
          probabilityProgress,
          signalsProgress,
          velocityMultiplier: liveVelocity,
        });

        const resolvedConfig: StudyPlanConfig = { ...nextConfig, dailyMinutes: effectiveDailyMinutes };
        const courseBlocks = blocks.filter((b) => normalizeBlockCourseId(b) === activeCourseId);
        const pendingCount = courseBlocks.filter((b) => b.status !== 'completed').length;
        const lastDate = courseBlocks[courseBlocks.length - 1]?.date ?? today;
        const course = getCourseById(activeCourseId);

        const notification = createPlannerNotification({
          category: 'schedule',
          severity: 'success',
          title: `${course.shortTitle} schedule updated`,
          message: `Scheduled ${pendingCount} focused blocks (${effectiveDailyMinutes}m/day) targeting completion by ${lastDate}.`,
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
              ? { ...prev.timer, plannedSeconds: resolvedConfig.focusBlockMinutes * 60, remainingSeconds: resolvedConfig.focusBlockMinutes * 60 }
              : prev.timer,
          notifications: [notification, ...prev.notifications].slice(0, MAX_NOTIFICATIONS),
        }));
        deliverChannels(notification, stateRef.current.notificationPrefs);
      };

      if (nextConfig.dailyMinutes >= 480 && isMathCourseId(activeCourseId)) {
        void loadCramStagesForCourse(activeCourseId).then(applyPlan, () => applyPlan());
        return;
      }
      applyPlan();
    },
    [activeCourseId, completedLessons, completedTaskIds, staleTaskIds, masteryStats, mathProgressByCourse, probabilityProgress, signalsProgress, stateRef, setState, deliverChannels]
  );

  const applyMaxVelocityAutopilot = useCallback(() => {
    const today = toLocalDateKey(new Date());
    const maxPrefs = buildMaxVelocityNotificationPrefs();
    setState((prev) => ({ ...prev, notificationPrefs: { ...maxPrefs, browserNotifications: prev.notificationPrefs.browserNotifications } }));
    createOrUpdatePlan(buildMaxVelocityStudyPlanConfig(today));
  }, [createOrUpdatePlan, setState]);

  const rebalanceOverdue = useCallback(() => {
    const nowMs = Date.now();
    const today = toLocalDateKey(new Date(nowMs));
    const result = rebalanceOverdueBlocks({ blocks: stateRef.current.blocks, config: stateRef.current.config, todayKey: today });
    if (result.movedCount === 0) return 0;

    const notification = createPlannerNotification({
      category: 'schedule',
      severity: 'info',
      title: `Rebalanced ${result.movedCount} overdue ${result.movedCount === 1 ? 'block' : 'blocks'}`,
      message: 'Missed blocks have been packed into your upcoming study days without dropping mastery coverage.',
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
      const target = stateRef.current.blocks.find((b) => b.id === blockId);
      if (!target) return;

      if (!isSelfCheckableStudyBlock(target)) {
        const verified = isStudyBlockVerifiedByProgress(target, {
          lessons: getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS,
          completedLessons,
          completedTaskIds,
          staleTaskIds,
          gateSnapshot,
          mathProgressByCourse,
          probabilityProgress,
          signalsProgress,
        });
        if (!verified) {
          pushNotification({
            category: 'schedule',
            severity: 'info',
            title: `${target.title} checks off automatically once verified`,
            message: getUnverifiedBlockNotice(target),
          });
        }
        return;
      }

      const nowMs = Date.now();
      setState((prev) => ({
        ...prev,
        updatedAt: nowMs,
        blocks: prev.blocks.map((b) =>
          b.id !== blockId
            ? b
            : b.status === 'completed'
              ? { ...b, status: 'scheduled' as const, completedAt: undefined }
              : { ...b, status: 'completed' as const, completedAt: nowMs, actualMinutes: b.actualMinutes ?? b.durationMinutes }
        ),
      }));
    },
    [completedLessons, completedTaskIds, gateSnapshot, mathProgressByCourse, probabilityProgress, signalsProgress, pushNotification, setState, staleTaskIds, stateRef]
  );

  const exportScheduleFile = useCallback(
    (kind: 'ics' | 'md' | 'json') => {
      const today = toLocalDateKey(new Date());
      const cur = stateRef.current;
      const m = computePlannerMetrics({ blocks: cur.blocks, sessionLogs: cur.sessionLogs, todayKey: today });
      if (kind === 'ics') {
        const ics = exportStudyPlanToIcs(cur.blocks);
        triggerTextFileDownload(`study-plan-${today}.ics`, ics, 'text/calendar;charset=utf-8');
        pushNotification({ category: 'schedule', severity: 'success', title: 'Calendar file exported (.ics)', message: 'Import into Apple Calendar, Thunderbird, Nextcloud, Outlook, or Google Calendar for 10-minute reminders.' });
        return ics;
      }
      if (kind === 'md') {
        const md = exportStudyPlanToMarkdown(cur.blocks, cur.config, m);
        triggerTextFileDownload(`study-checklist-${today}.md`, md, 'text/markdown;charset=utf-8');
        pushNotification({ category: 'schedule', severity: 'success', title: 'Markdown checklist exported (.md)', message: 'Ready for Obsidian, Logseq, Notion, or any Markdown notes app.' });
        return md;
      }
      const json = exportStudyPlanToJson(cur.blocks, cur.config, m);
      triggerTextFileDownload(`study-plan-${today}.json`, json, 'application/json;charset=utf-8');
      pushNotification({ category: 'schedule', severity: 'success', title: 'Open JSON schedule exported (.json)', message: 'Structured schedule snapshot saved for scripts or calendar automation.' });
      return json;
    },
    [pushNotification, stateRef]
  );

  const replaceScheduleBlocks = useCallback(
    (nextBlocks: ScheduledStudyBlock[], title?: string, message?: string) => {
      const nowMs = Date.now();
      const notification = title
        ? createPlannerNotification({ category: 'schedule', severity: 'info', title, message: message ?? 'Study schedule updated from telemetry.', nowMs })
        : null;
      setState((prev) => ({
        ...prev, isConfigured: prev.isConfigured || nextBlocks.length > 0, createdAt: prev.createdAt ?? nowMs, updatedAt: nowMs, blocks: nextBlocks,
        notifications: notification ? [notification, ...prev.notifications].slice(0, MAX_NOTIFICATIONS) : prev.notifications,
      }));
      if (notification) deliverChannels(notification, stateRef.current.notificationPrefs);
    },
    [deliverChannels, setState, stateRef]
  );

  const downloadIcsCalendar = useCallback(() => exportScheduleFile('ics'), [exportScheduleFile]);
  const downloadMarkdownChecklist = useCallback(() => exportScheduleFile('md'), [exportScheduleFile]);
  const downloadJsonSchedule = useCallback(() => exportScheduleFile('json'), [exportScheduleFile]);

  return useMemo(
    () => ({ createOrUpdatePlan, applyMaxVelocityAutopilot, rebalanceOverdue, replaceScheduleBlocks, toggleBlockComplete, downloadIcsCalendar, downloadMarkdownChecklist, downloadJsonSchedule }),
    [createOrUpdatePlan, applyMaxVelocityAutopilot, rebalanceOverdue, replaceScheduleBlocks, toggleBlockComplete, downloadIcsCalendar, downloadMarkdownChecklist, downloadJsonSchedule]
  );
}
