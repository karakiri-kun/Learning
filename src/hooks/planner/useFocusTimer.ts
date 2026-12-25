import { useCallback, useEffect, useMemo, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { playNotificationChime } from '../../utils/audioChime';
import { createPlannerNotification } from '../../utils/notificationEngine';
import {
  buildIdleTimerState,
  formatSecondsClock,
  toLocalDateKey,
} from '../../utils/studyPlannerEngine';
import type {
  FocusTimerState,
  NotificationPreferences,
  PlannerNotification,
  PlannerState,
  ScheduledStudyBlock,
  StudySessionLog,
} from '../../types/workbench';
import { MAX_NOTIFICATIONS, MAX_SESSION_LOGS } from './plannerStorage';

const BASE_DOCUMENT_TITLE = 'Mastery Workbench';

interface UseFocusTimerParams {
  timer: FocusTimerState;
  tabTitleTimer: boolean;
  stateRef: MutableRefObject<PlannerState>;
  setState: Dispatch<SetStateAction<PlannerState>>;
  deliverChannels: (notification: PlannerNotification, prefs: NotificationPreferences) => void;
  onClearLockIn: () => void;
}

const isCodeFocusCourse = (courseId?: FocusTimerState['activeCourseId']): boolean =>
  (courseId ?? 'rust') === 'rust' || courseId === 'ieee754';

const buildSessionLog = (
  t: FocusTimerState,
  nowMs: number,
  focusedSeconds: number,
  completed: boolean,
  abandonReason?: string
): StudySessionLog => ({
  id: `log-${nowMs}`,
  blockId: t.activeBlockId,
  courseId: t.activeCourseId ?? 'rust',
  lessonId: t.activeLessonId ?? 1,
  kind: t.activeBlockKind ?? 'lesson-tasks',
  title: t.activeBlockTitle ?? 'Focused Study Block',
  startedAt: t.startedAtMs ?? nowMs - focusedSeconds * 1000,
  endedAt: nowMs,
  focusedSeconds,
  completed,
  ...(abandonReason ? { abandonReason } : {}),
});

const updateBlockAfterFocus = (
  blk: ScheduledStudyBlock,
  activeBlockId: string | null,
  actualMinutes: number,
  nowMs: number
): ScheduledStudyBlock => {
  if (blk.id !== activeBlockId) return blk;
  const keepDone = blk.kind === 'spaced-review' || blk.status === 'completed';
  return {
    ...blk,
    status: keepDone ? 'completed' : 'scheduled',
    ...(keepDone ? { completedAt: blk.completedAt ?? nowMs } : {}),
    actualMinutes: (blk.actualMinutes ?? 0) + actualMinutes,
  };
};

export function useFocusTimer({
  timer,
  tabTitleTimer,
  stateRef,
  setState,
  deliverChannels,
  onClearLockIn,
}: UseFocusTimerParams) {
  const lastActivityMsRef = useRef<number>(Date.now());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const touch = () => { lastActivityMsRef.current = Date.now(); };
    window.addEventListener('pointerdown', touch, { passive: true });
    window.addEventListener('keydown', touch, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
    };
  }, []);

  const savedRouteTitleRef = useRef<string | null>(null);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isTimerTitle = /^\[\d{2}:\d{2}\s+(?:Focus|Break)\]/.test(document.title);
    if (tabTitleTimer && timer.phase !== 'idle') {
      if (!isTimerTitle) savedRouteTitleRef.current = document.title || BASE_DOCUMENT_TITLE;
      const prefix = timer.phase === 'focus' ? 'Focus' : 'Break';
      document.title = `[${formatSecondsClock(timer.remainingSeconds)} ${prefix}] ${savedRouteTitleRef.current || BASE_DOCUMENT_TITLE}`;
      return;
    }
    if (isTimerTitle) {
      document.title = savedRouteTitleRef.current || BASE_DOCUMENT_TITLE;
      savedRouteTitleRef.current = null;
    }
  }, [timer.phase, timer.remainingSeconds, tabTitleTimer]);

  useEffect(() => {
    if (!timer.isRunning || timer.phase === 'idle') return;

    const interval = window.setInterval(() => {
      const nowMs = Date.now();
      const prev = stateRef.current;
      const t = prev.timer;
      if (!t.isRunning || t.phase === 'idle') return;

      const deltaSec = Math.max(1, Math.floor((nowMs - (t.lastTickMs ?? nowMs)) / 1000));
      const nextRemaining = Math.max(0, t.remainingSeconds - deltaSec);
      const nextElapsed = t.elapsedSeconds + deltaSec;

      let pendingToast: PlannerNotification | null = null;
      let shouldClearLockIn = false;
      let nextState: PlannerState;

      if (nextRemaining === 0) {
        shouldClearLockIn = true;
        if (t.phase === 'focus') {
          const focusedSec = Math.max(60, nextElapsed);
          const actualMinutes = Math.max(1, Math.round(focusedSec / 60));
          const nextBlocks = prev.blocks.map((blk) =>
            updateBlockAfterFocus(blk, t.activeBlockId, actualMinutes, nowMs)
          );
          const logEntry = buildSessionLog(t, nowMs, focusedSec, true);
          pendingToast = createPlannerNotification({
            category: 'milestone',
            severity: 'success',
            title: 'Focus block completed!',
            message: `Logged ${actualMinutes} focused min on "${logEntry.title}". Take a ${prev.config.breakMinutes}-min break to consolidate memory.`,
            nowMs,
            action: { label: `Start ${prev.config.breakMinutes}m Break`, kind: 'start-break' },
          });
          nextState = {
            ...prev,
            updatedAt: nowMs,
            blocks: nextBlocks,
            sessionLogs: [logEntry, ...prev.sessionLogs].slice(0, MAX_SESSION_LOGS),
            timer: buildIdleTimerState(toLocalDateKey(new Date(nowMs))),
            notifications: [pendingToast, ...prev.notifications].slice(0, MAX_NOTIFICATIONS),
          };
        } else {
          pendingToast = createPlannerNotification({
            category: 'timer',
            severity: 'info',
            title: 'Break complete — ready for next block',
            message: 'Your short recovery break just ended. Launch your next scheduled mastery block.',
            nowMs,
            action: { label: 'Open Plan', kind: 'open-plan' },
          });
          nextState = {
            ...prev,
            updatedAt: nowMs,
            timer: buildIdleTimerState(t.dailyCheckInDate),
            notifications: [pendingToast, ...prev.notifications].slice(0, MAX_NOTIFICATIONS),
          };
        }
      } else {
        let halfwayNudged = t.halfwayNudged;
        let finalStretchNudged = t.finalStretchNudged;
        let idleNudged = t.idleNudged;

        if (t.phase === 'focus') {
          const isCodeCourse = isCodeFocusCourse(t.activeCourseId);
          if (!halfwayNudged && t.plannedSeconds >= 600 && nextRemaining <= t.plannedSeconds / 2) {
            halfwayNudged = true;
            pendingToast = createPlannerNotification({
              category: 'pacing',
              severity: 'info',
              title: 'Halfway checkpoint',
              message: isCodeCourse
                ? `${formatSecondsClock(nextRemaining)} left in "${t.activeBlockTitle ?? 'Focus Block'}". Run rustc early to verify your progress.`
                : `${formatSecondsClock(nextRemaining)} left in "${t.activeBlockTitle ?? 'Focus Block'}". Verify your active derivations early.`,
              nowMs,
            });
          } else if (!finalStretchNudged && t.plannedSeconds >= 300 && nextRemaining <= 180) {
            finalStretchNudged = true;
            pendingToast = createPlannerNotification({
              category: 'pacing',
              severity: 'warning',
              title: 'Final 3 minutes',
              message: isCodeCourse
                ? 'Wrap up your current code check and pass rustc before the timer expires.'
                : 'Wrap up your current problem check and verify your answers before the timer expires.',
              nowMs,
            });
          } else if (
            !idleNudged &&
            prev.notificationPrefs.idleReminderMinutes > 0 &&
            nowMs - lastActivityMsRef.current >= prev.notificationPrefs.idleReminderMinutes * 60_000
          ) {
            idleNudged = true;
            pendingToast = createPlannerNotification({
              category: 'pacing',
              severity: 'warning',
              title: 'Still working on your focus block?',
              message: `No workbench or keyboard activity detected for ${prev.notificationPrefs.idleReminderMinutes} min. Pause the timer if you stepped away so your velocity stays accurate.`,
              nowMs,
            });
          }
        }

        nextState = {
          ...prev,
          timer: {
            ...t,
            remainingSeconds: nextRemaining,
            elapsedSeconds: nextElapsed,
            lastTickMs: nowMs,
            halfwayNudged,
            finalStretchNudged,
            idleNudged,
          },
          ...(pendingToast
            ? { notifications: [pendingToast, ...prev.notifications].slice(0, MAX_NOTIFICATIONS) }
            : {}),
        };
      }

      stateRef.current = nextState;
      setState(nextState);

      if (pendingToast) deliverChannels(pendingToast, nextState.notificationPrefs);
      if (shouldClearLockIn) onClearLockIn();
    }, 1_000);

    return () => window.clearInterval(interval);
  }, [timer.isRunning, timer.phase, deliverChannels, onClearLockIn, setState, stateRef]);

  const startFocusBlock = useCallback(
    (
      blockOrCustom:
        | ScheduledStudyBlock
        | { courseId?: ScheduledStudyBlock['courseId']; lessonId: number; title: string; durationMinutes: number }
    ) => {
      const nowMs = Date.now();
      const today = toLocalDateKey(new Date(nowMs));
      lastActivityMsRef.current = nowMs;

      const isBlock = 'id' in blockOrCustom;
      const durationMinutes = Math.max(1, blockOrCustom.durationMinutes);
      const plannedSeconds = durationMinutes * 60;
      const blockId = isBlock ? blockOrCustom.id : null;
      const courseId = blockOrCustom.courseId ?? 'rust';
      const lessonId = blockOrCustom.lessonId;
      const title = blockOrCustom.title;
      const kind = isBlock ? blockOrCustom.kind : 'lesson-tasks';
      const isCodeCourse = courseId === 'rust' || courseId === 'ieee754';

      const notification = createPlannerNotification({
        category: 'timer',
        severity: 'info',
        title:
          stateRef.current.config.enforcementMode === 'strict'
            ? `Lock-In started (${durationMinutes}m)`
            : `Focus block started (${durationMinutes}m)`,
        message: isCodeCourse
          ? `Locked onto "${title}". Stay in the editor and pass rustc before the clock runs out.`
          : `Focused on "${title}". Work through your active problems and verify before the clock runs out.`,
        nowMs,
      });

      setState((prev) => ({
        ...prev,
        updatedAt: nowMs,
        blocks: prev.blocks.map((b) =>
          b.id === blockId
            ? { ...b, status: 'in-progress' as const }
            : b.status === 'in-progress'
              ? { ...b, status: 'scheduled' as const }
              : b
        ),
        timer: {
          phase: 'focus',
          activeBlockId: blockId,
          activeCourseId: courseId,
          activeLessonId: lessonId,
          activeBlockTitle: title,
          activeBlockKind: kind,
          plannedSeconds,
          remainingSeconds: plannedSeconds,
          elapsedSeconds: 0,
          isRunning: true,
          startedAtMs: nowMs,
          lastTickMs: nowMs,
          halfwayNudged: false,
          finalStretchNudged: false,
          idleNudged: false,
          dailyCheckInDate: today,
        },
        notifications: [notification, ...prev.notifications].slice(0, MAX_NOTIFICATIONS),
      }));
      onClearLockIn();
      if (stateRef.current.notificationPrefs.soundChimes) playNotificationChime('start');
      deliverChannels(notification, { ...stateRef.current.notificationPrefs, soundChimes: false });
    },
    [deliverChannels, onClearLockIn, setState, stateRef]
  );

  const pauseTimer = useCallback(() => {
    setState((prev) => ({ ...prev, timer: { ...prev.timer, isRunning: false, lastTickMs: null } }));
  }, [setState]);

  const resumeTimer = useCallback(() => {
    const nowMs = Date.now();
    lastActivityMsRef.current = nowMs;
    setState((prev) => ({
      ...prev,
      timer:
        prev.timer.phase === 'idle'
          ? prev.timer
          : { ...prev.timer, isRunning: true, lastTickMs: nowMs, idleNudged: false },
    }));
  }, [setState]);

  const completeActiveBlock = useCallback(() => {
    const nowMs = Date.now();
    const t = stateRef.current.timer;
    if (t.phase === 'idle') return;
    if (t.phase === 'break') {
      setState((prev) => ({ ...prev, timer: buildIdleTimerState(prev.timer.dailyCheckInDate) }));
      return;
    }

    const focusedSeconds = Math.max(60, t.elapsedSeconds);
    const actualMinutes = Math.max(1, Math.round(focusedSeconds / 60));
    const isCodeCourse = isCodeFocusCourse(t.activeCourseId);
    const logEntry = buildSessionLog(t, nowMs, focusedSeconds, true);
    const activeBlk = stateRef.current.blocks.find((b) => b.id === t.activeBlockId);
    const marksComplete = !activeBlk || activeBlk.kind === 'spaced-review' || activeBlk.status === 'completed';

    const notification = createPlannerNotification({
      category: 'milestone',
      severity: 'success',
      title: marksComplete ? 'Block verified & logged!' : 'Focus session logged!',
      message: marksComplete
        ? `Completed "${logEntry.title}" in ${actualMinutes}m. Great momentum.`
        : isCodeCourse
          ? `Logged ${actualMinutes}m on "${logEntry.title}". Finish its rustc & Mastery checks to check off this block.`
          : `Logged ${actualMinutes}m on "${logEntry.title}". Finish its problem & exam-trap checks to check off this block.`,
      nowMs,
      action: { label: `Take ${stateRef.current.config.breakMinutes}m Break`, kind: 'start-break' },
    });

    setState((prev) => ({
      ...prev,
      updatedAt: nowMs,
      blocks: prev.blocks.map((b) => updateBlockAfterFocus(b, t.activeBlockId, actualMinutes, nowMs)),
      sessionLogs: [logEntry, ...prev.sessionLogs].slice(0, MAX_SESSION_LOGS),
      timer: buildIdleTimerState(toLocalDateKey(new Date(nowMs))),
      notifications: [notification, ...prev.notifications].slice(0, MAX_NOTIFICATIONS),
    }));
    onClearLockIn();
    deliverChannels(notification, stateRef.current.notificationPrefs);
  }, [deliverChannels, onClearLockIn, setState, stateRef]);

  const abandonActiveBlock = useCallback(
    (reason: string) => {
      const nowMs = Date.now();
      const t = stateRef.current.timer;
      if (t.phase === 'idle') return;

      const trimmedReason = reason.trim() || 'Ended session early';
      const logEntry =
        t.phase === 'focus' ? buildSessionLog(t, nowMs, t.elapsedSeconds, false, trimmedReason) : null;

      const notification = createPlannerNotification({
        category: 'lockin',
        severity: 'warning',
        title: 'Focus block ended early',
        message: `Logged exit reason: "${trimmedReason}". Block returned to your scheduled queue.`,
        nowMs,
      });

      setState((prev) => ({
        ...prev,
        updatedAt: nowMs,
        blocks: prev.blocks.map((b) =>
          b.id === t.activeBlockId && b.status === 'in-progress'
            ? { ...b, status: 'scheduled' as const }
            : b
        ),
        sessionLogs: logEntry
          ? [logEntry, ...prev.sessionLogs].slice(0, MAX_SESSION_LOGS)
          : prev.sessionLogs,
        timer: buildIdleTimerState(prev.timer.dailyCheckInDate),
        notifications: [notification, ...prev.notifications].slice(0, MAX_NOTIFICATIONS),
      }));
      onClearLockIn();
      deliverChannels(notification, stateRef.current.notificationPrefs);
    },
    [deliverChannels, onClearLockIn, setState, stateRef]
  );

  const startBreakTimer = useCallback(
    (minutes?: number) => {
      const nowMs = Date.now();
      const mins = Math.max(1, minutes ?? stateRef.current.config.breakMinutes);
      const plannedSeconds = mins * 60;
      setState((prev) => ({
        ...prev,
        timer: {
          ...buildIdleTimerState(prev.timer.dailyCheckInDate),
          phase: 'break',
          activeBlockTitle: `${mins}m Consolidation Break`,
          plannedSeconds,
          remainingSeconds: plannedSeconds,
          isRunning: true,
          startedAtMs: nowMs,
          lastTickMs: nowMs,
        },
      }));
    },
    [setState, stateRef]
  );

  return useMemo(
    () => ({ startFocusBlock, pauseTimer, resumeTimer, completeActiveBlock, abandonActiveBlock, startBreakTimer }),
    [startFocusBlock, pauseTimer, resumeTimer, completeActiveBlock, abandonActiveBlock, startBreakTimer]
  );
}
