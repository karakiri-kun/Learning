import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_LESSONS } from '../data/curriculum';
import { playNotificationChime } from '../utils/audioChime';
import {
  createPlannerNotification,
  evaluateScheduledNudges,
  pickChimeToneForNotification,
  shouldDeliverNotificationChannels,
} from '../utils/notificationEngine';
import {
  buildDefaultPlannerState,
  buildIdleTimerState,
  buildMaxVelocityNotificationPrefs,
  buildMaxVelocityStudyPlanConfig,
  computePlannerMetrics,
  evaluateStrictLockInNavigation,
  exportStudyPlanToIcs,
  exportStudyPlanToJson,
  exportStudyPlanToMarkdown,
  formatSecondsClock,
  generateAdaptiveStudyPlan,
  markOverdueBlocks,
  rebalanceOverdueBlocks,
  toLocalDateKey,
} from '../utils/studyPlannerEngine';
import {
  initGoogleCalendarAuth,
  removeSyncedStudyPlanFromGoogleCalendar,
  signInWithGoogleCalendar,
  signOutGoogleCalendar,
  syncStudyPlanToGoogleCalendar,
  type GoogleCalendarSyncResult,
  type GoogleCalendarUserSummary,
} from '../utils/googleCalendarClient';
import type {
  LockInGuardViolation,
  MasteryStats,
  NotificationAction,
  NotificationCategory,
  NotificationPreferences,
  NotificationSeverity,
  PlannerNotification,
  PlannerState,
  ScheduledStudyBlock,
  StudyPlanConfig,
  StudySessionLog,
} from '../types/workbench';

const PLANNER_STORAGE_KEY = 'rbw.studyPlanner.v1';
const BASE_DOCUMENT_TITLE = 'Rust Beginner Workbench';
const MAX_NOTIFICATIONS = 40;
const MAX_SESSION_LOGS = 120;

function buildAutopilotInitialState(params: UseStudyPlannerParams): PlannerState {
  const nowMs = Date.now();
  const today = toLocalDateKey(new Date(nowMs));
  const maxConfig = buildMaxVelocityStudyPlanConfig(today);
  const maxPrefs = buildMaxVelocityNotificationPrefs();
  const { blocks, effectiveDailyMinutes } = generateAdaptiveStudyPlan({
    config: maxConfig,
    lessons: DEFAULT_LESSONS,
    completedLessons: params.completedLessons,
    completedTaskIds: params.completedTaskIds,
    staleTaskIds: params.staleTaskIds,
    masteryStats: params.masteryStats,
    todayKey: today,
  });
  const resolvedConfig: StudyPlanConfig = {
    ...maxConfig,
    dailyMinutes: effectiveDailyMinutes,
  };
  const pendingCount = blocks.filter((b) => b.status !== 'completed').length;
  const finishDate = blocks[blocks.length - 1]?.date ?? today;

  const welcomeNotification = createPlannerNotification({
    category: 'schedule',
    severity: 'success',
    title: 'Maximum Mastery Autopilot ready',
    message: `Pre-configured ${pendingCount} blocks at ${effectiveDailyMinutes}m/day (7d/wk, Strict Lock-In) targeting mastery by ${finishDate}. Sync to Google Calendar or start Block 1 anytime.`,
    dedupeKey: 'autopilot-init',
    nowMs,
    action: {
      label: 'Open Plan',
      kind: 'open-plan',
    },
  });

  return {
    isConfigured: true,
    createdAt: nowMs,
    updatedAt: nowMs,
    config: resolvedConfig,
    blocks,
    sessionLogs: [],
    timer: {
      ...buildIdleTimerState(null),
      plannedSeconds: resolvedConfig.focusBlockMinutes * 60,
      remainingSeconds: resolvedConfig.focusBlockMinutes * 60,
    },
    notificationPrefs: maxPrefs,
    notifications: [welcomeNotification],
    emittedDedupeKeys: { 'autopilot-init': nowMs },
  };
}

function loadStoredPlannerState(params: UseStudyPlannerParams): PlannerState {
  const fallback = buildDefaultPlannerState();
  if (typeof window === 'undefined' || !window.localStorage) {
    return buildAutopilotInitialState(params);
  }
  try {
    const raw = window.localStorage.getItem(PLANNER_STORAGE_KEY);
    if (!raw) return buildAutopilotInitialState(params);
    const parsed = JSON.parse(raw) as Partial<PlannerState>;
    if (!parsed || typeof parsed !== 'object') return buildAutopilotInitialState(params);
    const merged: PlannerState = {
      ...fallback,
      ...parsed,
      config: { ...fallback.config, ...(parsed.config ?? {}) },
      timer: { ...fallback.timer, ...(parsed.timer ?? {}) },
      notificationPrefs: {
        ...fallback.notificationPrefs,
        ...(parsed.notificationPrefs ?? {}),
      },
      blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
      sessionLogs: Array.isArray(parsed.sessionLogs) ? parsed.sessionLogs : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      emittedDedupeKeys:
        parsed.emittedDedupeKeys && typeof parsed.emittedDedupeKeys === 'object'
          ? parsed.emittedDedupeKeys
          : {},
    };
    // Reconcile elapsed running timer cleanly if user reloaded mid-session
    if (merged.timer.isRunning && merged.timer.lastTickMs && merged.timer.phase !== 'idle') {
      const deltaSec = Math.max(0, Math.floor((Date.now() - merged.timer.lastTickMs) / 1000));
      merged.timer = {
        ...merged.timer,
        remainingSeconds: Math.max(0, merged.timer.remainingSeconds - deltaSec),
        elapsedSeconds: merged.timer.elapsedSeconds + deltaSec,
        lastTickMs: Date.now(),
      };
    }
    return merged;
  } catch {
    return buildAutopilotInitialState(params);
  }
}

export interface UseStudyPlannerParams {
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  masteryStats: MasteryStats;
}

export interface GoogleCalendarSyncMeta extends GoogleCalendarSyncResult {
  syncedAt: number;
}

export function useStudyPlanner({
  completedLessons,
  completedTaskIds,
  staleTaskIds,
  masteryStats,
}: UseStudyPlannerParams) {
  const [state, setState] = useState<PlannerState>(() =>
    loadStoredPlannerState({ completedLessons, completedTaskIds, staleTaskIds, masteryStats })
  );
  const [activeToasts, setActiveToasts] = useState<PlannerNotification[]>([]);
  const [lockInViolation, setLockInViolation] = useState<LockInGuardViolation | null>(null);
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission | 'unsupported'>(
    () => {
      if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
      return window.Notification.permission;
    }
  );
  const [googleCalendarUser, setGoogleCalendarUser] = useState<GoogleCalendarUserSummary | null>(
    null
  );
  const [isGoogleCalendarConnected, setIsGoogleCalendarConnected] = useState<boolean>(false);
  const [isGoogleCalendarBusy, setIsGoogleCalendarBusy] = useState<boolean>(false);
  const [googleCalendarError, setGoogleCalendarError] = useState<string | null>(null);
  const [googleCalendarLastSync, setGoogleCalendarLastSync] =
    useState<GoogleCalendarSyncMeta | null>(null);

  const lastActivityMsRef = useRef<number>(Date.now());
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const stateRef = useRef<PlannerState>(state);
  stateRef.current = state;

  // Persist planner state cleanly to localStorage
  useEffect(() => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota restrictions
    }
  }, [state]);

  // Track learner interaction activity for idle pacing reminders during focus sessions
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const touch = () => {
      lastActivityMsRef.current = Date.now();
    };
    window.addEventListener('pointerdown', touch, { passive: true });
    window.addEventListener('keydown', touch, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
    };
  }, []);

  // Clean up toast dismissal timers on unmount
  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  // Keep Firebase Auth / Google Calendar session state synced (token lives in memory only)
  useEffect(() => {
    return initGoogleCalendarAuth(
      (user) => {
        setGoogleCalendarUser(user);
        setIsGoogleCalendarConnected(true);
      },
      () => {
        setGoogleCalendarUser(null);
        setIsGoogleCalendarConnected(false);
      }
    );
  }, []);

  const dismissToast = useCallback((id: string) => {
    setActiveToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
  }, []);

  const deliverChannels = useCallback(
    (notification: PlannerNotification, prefs: NotificationPreferences) => {
      const channels = shouldDeliverNotificationChannels({
        prefs,
        severity: notification.severity,
        now: new Date(),
      });

      if (channels.toast) {
        setActiveToasts((prev) => [notification, ...prev.filter((x) => x.id !== notification.id)].slice(0, 3));
        const ttl = notification.severity === 'urgent' ? 11_000 : 7_500;
        if (typeof window !== 'undefined') {
          const timerId = window.setTimeout(() => {
            setActiveToasts((prev) => prev.filter((x) => x.id !== notification.id));
            toastTimersRef.current.delete(notification.id);
          }, ttl);
          toastTimersRef.current.set(notification.id, timerId);
        }
      }

      if (channels.sound) {
        playNotificationChime(
          pickChimeToneForNotification(notification.category, notification.severity)
        );
      }

      if (
        channels.browser &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(notification.title, {
            body: notification.message,
            tag: notification.dedupeKey || notification.id,
          });
        } catch {
          // Embedded iframes may restrict native Notification constructor; in-app toast already handled it
        }
      }
    },
    []
  );

  const pushNotification = useCallback(
    (params: {
      category: NotificationCategory;
      severity: NotificationSeverity;
      title: string;
      message: string;
      dedupeKey?: string;
      action?: NotificationAction;
    }) => {
      const notification = createPlannerNotification(params);
      setState((prev) => {
        if (params.dedupeKey && prev.emittedDedupeKeys[params.dedupeKey]) {
          return prev;
        }
        return {
          ...prev,
          notifications: [notification, ...prev.notifications].slice(0, MAX_NOTIFICATIONS),
          emittedDedupeKeys: params.dedupeKey
            ? { ...prev.emittedDedupeKeys, [params.dedupeKey]: notification.createdAt }
            : prev.emittedDedupeKeys,
        };
      });
      deliverChannels(notification, stateRef.current.notificationPrefs);
      return notification;
    },
    [deliverChannels]
  );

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

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  // Sync browser document title with live countdown when running
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const { timer, notificationPrefs } = state;
    if (notificationPrefs.tabTitleTimer && timer.phase !== 'idle') {
      const prefix = timer.phase === 'focus' ? 'Focus' : 'Break';
      const clock = formatSecondsClock(timer.remainingSeconds);
      document.title = `[${clock} ${prefix}] ${BASE_DOCUMENT_TITLE}`;
      return;
    }
    if (document.title !== BASE_DOCUMENT_TITLE) {
      document.title = BASE_DOCUMENT_TITLE;
    }
  }, [state.timer.phase, state.timer.remainingSeconds, state.notificationPrefs.tabTitleTimer]);

  // Proactive scheduled nudge evaluator (runs on mount and every 60s)
  useEffect(() => {
    const evaluate = () => {
      const current = stateRef.current;
      if (!current.isConfigured) return;
      const now = new Date();
      const currentMetrics = computePlannerMetrics({
        blocks: current.blocks,
        sessionLogs: current.sessionLogs,
        todayKey: toLocalDateKey(now),
      });
      const dueNudges = evaluateScheduledNudges({
        state: current,
        metrics: currentMetrics,
        now,
      });
      if (dueNudges.length === 0) return;

      setState((prev) => {
        const nextDedupe = { ...prev.emittedDedupeKeys };
        const fresh: PlannerNotification[] = [];
        for (const n of dueNudges) {
          if (n.dedupeKey && nextDedupe[n.dedupeKey]) continue;
          if (n.dedupeKey) nextDedupe[n.dedupeKey] = n.createdAt;
          fresh.push(n);
        }
        if (fresh.length === 0) return prev;
        return {
          ...prev,
          notifications: [...fresh, ...prev.notifications].slice(0, MAX_NOTIFICATIONS),
          emittedDedupeKeys: nextDedupe,
        };
      });

      for (const n of dueNudges) {
        deliverChannels(n, current.notificationPrefs);
      }
    };

    const initialTimer = window.setTimeout(evaluate, 1_500);
    const interval = window.setInterval(evaluate, 60_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [deliverChannels]);

  // Drift-free 1-second timer tick loop + halfway / final-stretch / completion / idle nudges
  useEffect(() => {
    if (!state.timer.isRunning || state.timer.phase === 'idle') return;

    const interval = window.setInterval(() => {
      const nowMs = Date.now();
      let pendingToast: PlannerNotification | null = null;
      let shouldDeliverCompletion = false;

      setState((prev) => {
        const t = prev.timer;
        if (!t.isRunning || t.phase === 'idle') return prev;
        const deltaSec = Math.max(1, Math.floor((nowMs - (t.lastTickMs ?? nowMs)) / 1000));
        const nextRemaining = Math.max(0, t.remainingSeconds - deltaSec);
        const nextElapsed = t.elapsedSeconds + deltaSec;

        // Timer completed!
        if (nextRemaining === 0) {
          shouldDeliverCompletion = true;
          if (t.phase === 'focus') {
            const focusedSec = Math.max(60, nextElapsed);
            const actualMinutes = Math.max(1, Math.round(focusedSec / 60));
            const nextBlocks: ScheduledStudyBlock[] = prev.blocks.map((blk) =>
              blk.id === t.activeBlockId
                ? {
                    ...blk,
                    status: 'completed' as const,
                    completedAt: nowMs,
                    actualMinutes,
                  }
                : blk
            );
            const logEntry: StudySessionLog = {
              id: `log-${nowMs}`,
              blockId: t.activeBlockId,
              lessonId: t.activeLessonId ?? 1,
              kind: t.activeBlockKind ?? 'lesson-tasks',
              title: t.activeBlockTitle ?? 'Focused Rust Sprint',
              startedAt: t.startedAtMs ?? nowMs - focusedSec * 1000,
              endedAt: nowMs,
              focusedSeconds: focusedSec,
              completed: true,
            };
            pendingToast = createPlannerNotification({
              category: 'milestone',
              severity: 'success',
              title: 'Focus block completed!',
              message: `Logged ${actualMinutes} focused min on "${logEntry.title}". Take a ${prev.config.breakMinutes}-min break to consolidate memory.`,
              nowMs,
              action: {
                label: `Start ${prev.config.breakMinutes}m Break`,
                kind: 'start-break',
              },
            });
            return {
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
              action: {
                label: 'Open Plan',
                kind: 'open-plan',
              },
            });
            return {
              ...prev,
              updatedAt: nowMs,
              timer: buildIdleTimerState(t.dailyCheckInDate),
              notifications: [pendingToast, ...prev.notifications].slice(0, MAX_NOTIFICATIONS),
            };
          }
        }

        // Focus pacing milestones & idle reminder
        let halfwayNudged = t.halfwayNudged;
        let finalStretchNudged = t.finalStretchNudged;
        let idleNudged = t.idleNudged;

        if (t.phase === 'focus') {
          if (!halfwayNudged && t.plannedSeconds >= 600 && nextRemaining <= t.plannedSeconds / 2) {
            halfwayNudged = true;
            pendingToast = createPlannerNotification({
              category: 'pacing',
              severity: 'info',
              title: 'Halfway checkpoint',
              message: `${formatSecondsClock(nextRemaining)} left in "${t.activeBlockTitle ?? 'Focus Block'}". Run rustc early to verify your progress.`,
              nowMs,
            });
          } else if (!finalStretchNudged && t.plannedSeconds >= 300 && nextRemaining <= 180) {
            finalStretchNudged = true;
            pendingToast = createPlannerNotification({
              category: 'pacing',
              severity: 'warning',
              title: 'Final 3 minutes',
              message: 'Wrap up your current code check and pass rustc before the timer expires.',
              nowMs,
            });
          } else if (
            !idleNudged &&
            prev.notificationPrefs.idleReminderMinutes > 0 &&
            nowMs - lastActivityMsRef.current >=
              prev.notificationPrefs.idleReminderMinutes * 60_000
          ) {
            idleNudged = true;
            pendingToast = createPlannerNotification({
              category: 'pacing',
              severity: 'warning',
              title: 'Still working on your Rust block?',
              message: `No editor or keyboard activity detected for ${prev.notificationPrefs.idleReminderMinutes} min. Pause the timer if you stepped away so your velocity stays accurate.`,
              nowMs,
            });
          }
        }

        return {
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
            ? {
                notifications: [pendingToast, ...prev.notifications].slice(0, MAX_NOTIFICATIONS),
              }
            : {}),
        };
      });

      if (pendingToast) {
        deliverChannels(pendingToast, stateRef.current.notificationPrefs);
      }
      if (shouldDeliverCompletion) {
        setLockInViolation(null);
      }
    }, 1_000);

    return () => window.clearInterval(interval);
  }, [state.timer.isRunning, state.timer.phase, deliverChannels]);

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
    [completedLessons, completedTaskIds, staleTaskIds, masteryStats, deliverChannels]
  );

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
  }, [deliverChannels]);

  const startFocusBlock = useCallback(
    (blockOrCustom: ScheduledStudyBlock | { lessonId: number; title: string; durationMinutes: number }) => {
      const nowMs = Date.now();
      const today = toLocalDateKey(new Date(nowMs));
      lastActivityMsRef.current = nowMs;

      const isBlock = 'id' in blockOrCustom;
      const durationMinutes = Math.max(1, blockOrCustom.durationMinutes);
      const plannedSeconds = durationMinutes * 60;
      const blockId = isBlock ? blockOrCustom.id : null;
      const lessonId = blockOrCustom.lessonId;
      const title = blockOrCustom.title;
      const kind = isBlock ? blockOrCustom.kind : 'lesson-tasks';

      const notification = createPlannerNotification({
        category: 'timer',
        severity: 'info',
        title:
          stateRef.current.config.enforcementMode === 'strict'
            ? `Lock-In started (${durationMinutes}m)`
            : `Focus block started (${durationMinutes}m)`,
        message: `Locked onto "${title}". Stay in the editor and pass rustc before the clock runs out.`,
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
      setLockInViolation(null);
      if (stateRef.current.notificationPrefs.soundChimes) {
        playNotificationChime('start');
      }
      deliverChannels(notification, { ...stateRef.current.notificationPrefs, soundChimes: false });
    },
    [deliverChannels]
  );

  const pauseTimer = useCallback(() => {
    setState((prev) => ({
      ...prev,
      timer: {
        ...prev.timer,
        isRunning: false,
        lastTickMs: null,
      },
    }));
  }, []);

  const resumeTimer = useCallback(() => {
    const nowMs = Date.now();
    lastActivityMsRef.current = nowMs;
    setState((prev) => ({
      ...prev,
      timer:
        prev.timer.phase === 'idle'
          ? prev.timer
          : {
              ...prev.timer,
              isRunning: true,
              lastTickMs: nowMs,
              idleNudged: false,
            },
    }));
  }, []);

  const completeActiveBlock = useCallback(() => {
    const nowMs = Date.now();
    const t = stateRef.current.timer;
    if (t.phase === 'idle') return;

    if (t.phase === 'break') {
      setState((prev) => ({
        ...prev,
        timer: buildIdleTimerState(prev.timer.dailyCheckInDate),
      }));
      return;
    }

    const focusedSeconds = Math.max(60, t.elapsedSeconds);
    const actualMinutes = Math.max(1, Math.round(focusedSeconds / 60));
    const logEntry: StudySessionLog = {
      id: `log-${nowMs}`,
      blockId: t.activeBlockId,
      lessonId: t.activeLessonId ?? 1,
      kind: t.activeBlockKind ?? 'lesson-tasks',
      title: t.activeBlockTitle ?? 'Focused Rust Block',
      startedAt: t.startedAtMs ?? nowMs - focusedSeconds * 1000,
      endedAt: nowMs,
      focusedSeconds,
      completed: true,
    };
    const notification = createPlannerNotification({
      category: 'milestone',
      severity: 'success',
      title: 'Block verified & logged!',
      message: `Completed "${logEntry.title}" in ${actualMinutes}m. Great momentum.`,
      nowMs,
      action: {
        label: `Take ${stateRef.current.config.breakMinutes}m Break`,
        kind: 'start-break',
      },
    });

    setState((prev) => ({
      ...prev,
      updatedAt: nowMs,
      blocks: prev.blocks.map((b) =>
        b.id === t.activeBlockId
          ? { ...b, status: 'completed' as const, completedAt: nowMs, actualMinutes }
          : b
      ),
      sessionLogs: [logEntry, ...prev.sessionLogs].slice(0, MAX_SESSION_LOGS),
      timer: buildIdleTimerState(toLocalDateKey(new Date(nowMs))),
      notifications: [notification, ...prev.notifications].slice(0, MAX_NOTIFICATIONS),
    }));
    setLockInViolation(null);
    deliverChannels(notification, stateRef.current.notificationPrefs);
  }, [deliverChannels]);

  const abandonActiveBlock = useCallback(
    (reason: string) => {
      const nowMs = Date.now();
      const t = stateRef.current.timer;
      if (t.phase === 'idle') return;

      const trimmedReason = reason.trim() || 'Ended session early';
      const logEntry: StudySessionLog | null =
        t.phase === 'focus'
          ? {
              id: `log-${nowMs}`,
              blockId: t.activeBlockId,
              lessonId: t.activeLessonId ?? 1,
              kind: t.activeBlockKind ?? 'lesson-tasks',
              title: t.activeBlockTitle ?? 'Focused Rust Block',
              startedAt: t.startedAtMs ?? nowMs,
              endedAt: nowMs,
              focusedSeconds: t.elapsedSeconds,
              completed: false,
              abandonReason: trimmedReason,
            }
          : null;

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
      setLockInViolation(null);
      deliverChannels(notification, stateRef.current.notificationPrefs);
    },
    [deliverChannels]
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
    []
  );

  const toggleBlockComplete = useCallback((blockId: string) => {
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
  }, []);

  const checkStrictLockIn = useCallback(
    (
      action:
        | { type: 'select-lesson'; targetLessonId: number }
        | { type: 'switch-tab'; targetTab: 'lesson' | 'courses' | 'mastery' | 'quirk' | 'plan' }
    ): boolean => {
      const violation = evaluateStrictLockInNavigation({
        enforcementMode: stateRef.current.config.enforcementMode,
        timer: stateRef.current.timer,
        action,
      });
      if (!violation) return true;

      setLockInViolation(violation);
      pushNotification({
        category: 'lockin',
        severity: 'urgent',
        title: `Strict Lock-In blocked switch to ${violation.attemptedTarget}`,
        message: violation.reason,
        action: {
          label: 'Return to Focus',
          kind: 'return-to-focus',
          lessonId: violation.activeLessonId,
        },
      });
      return false;
    },
    [pushNotification]
  );

  const dismissLockInViolation = useCallback(() => {
    setLockInViolation(null);
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const clearNotifications = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: [],
    }));
    setActiveToasts([]);
  }, []);

  const updateNotificationPrefs = useCallback((patch: Partial<NotificationPreferences>) => {
    setState((prev) => ({
      ...prev,
      notificationPrefs: { ...prev.notificationPrefs, ...patch },
    }));
  }, []);

  const requestBrowserNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPermission('unsupported');
      return 'unsupported' as const;
    }
    try {
      const result = await window.Notification.requestPermission();
      setBrowserPermission(result);
      if (result === 'granted') {
        updateNotificationPrefs({ browserNotifications: true });
      }
      return result;
    } catch {
      return window.Notification.permission;
    }
  }, [updateNotificationPrefs]);

  const sendTestNotification = useCallback(() => {
    pushNotification({
      category: 'schedule',
      severity: 'info',
      title: 'Notification system active',
      message:
        'In-app alerts, pacing chimes, and schedule reminders are wired and ready for your mastery sprints.',
      action: {
        label: 'View Plan',
        kind: 'open-plan',
      },
    });
  }, [pushNotification]);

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
  }, [createOrUpdatePlan]);

  const triggerTextDownload = useCallback((content: string, filename: string, mime: string) => {
    if (typeof document === 'undefined' || typeof URL === 'undefined') return;
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }, []);

  const downloadIcsCalendar = useCallback(() => {
    const ics = exportStudyPlanToIcs(stateRef.current.blocks);
    triggerTextDownload(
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
  }, [pushNotification, triggerTextDownload]);

  const downloadMarkdownChecklist = useCallback(() => {
    const today = toLocalDateKey(new Date());
    const current = stateRef.current;
    const currentMetrics = computePlannerMetrics({
      blocks: current.blocks,
      sessionLogs: current.sessionLogs,
      todayKey: today,
    });
    const md = exportStudyPlanToMarkdown(current.blocks, current.config, currentMetrics);
    triggerTextDownload(md, `rust-mastery-checklist-${today}.md`, 'text/markdown;charset=utf-8');
    pushNotification({
      category: 'schedule',
      severity: 'success',
      title: 'Markdown checklist exported (.md)',
      message: 'Ready for Obsidian, Logseq, Notion, or any open-source Markdown notes app.',
    });
    return md;
  }, [pushNotification, triggerTextDownload]);

  const downloadJsonSchedule = useCallback(() => {
    const today = toLocalDateKey(new Date());
    const current = stateRef.current;
    const currentMetrics = computePlannerMetrics({
      blocks: current.blocks,
      sessionLogs: current.sessionLogs,
      todayKey: today,
    });
    const json = exportStudyPlanToJson(current.blocks, current.config, currentMetrics);
    triggerTextDownload(json, `rust-mastery-plan-${today}.json`, 'application/json;charset=utf-8');
    pushNotification({
      category: 'schedule',
      severity: 'success',
      title: 'Open JSON schedule exported (.json)',
      message: 'Structured schedule snapshot saved for scripts or external calendar automation.',
    });
    return json;
  }, [pushNotification, triggerTextDownload]);

  const connectGoogleCalendar = useCallback(async () => {
    setIsGoogleCalendarBusy(true);
    setGoogleCalendarError(null);
    try {
      const result = await signInWithGoogleCalendar();
      setGoogleCalendarUser(result.user);
      setIsGoogleCalendarConnected(true);
      pushNotification({
        category: 'schedule',
        severity: 'success',
        title: 'Google Calendar connected',
        message: `Signed in as ${result.user.email ?? 'your Google account'}. Review & confirm to sync your study blocks.`,
      });
      return true;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked by popup settings.';
      setGoogleCalendarError(msg);
      return false;
    } finally {
      setIsGoogleCalendarBusy(false);
    }
  }, [pushNotification]);

  const disconnectGoogleCalendar = useCallback(async () => {
    setIsGoogleCalendarBusy(true);
    setGoogleCalendarError(null);
    try {
      await signOutGoogleCalendar();
      setGoogleCalendarUser(null);
      setIsGoogleCalendarConnected(false);
    } finally {
      setIsGoogleCalendarBusy(false);
    }
  }, []);

  const syncToGoogleCalendar = useCallback(async () => {
    setIsGoogleCalendarBusy(true);
    setGoogleCalendarError(null);
    try {
      const res = await syncStudyPlanToGoogleCalendar(stateRef.current.blocks);
      setGoogleCalendarLastSync({ ...res, syncedAt: Date.now() });
      pushNotification({
        category: 'schedule',
        severity: 'success',
        title: 'Synced to Google Calendar',
        message: `Synced ${res.totalActive} Rust study blocks (${res.created} added, ${res.updated} updated, ${res.deleted} cleaned up) with 10m & 1m reminders.`,
      });
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not sync events to Google Calendar.';
      setGoogleCalendarError(msg);
      if (/expired|Sign in/i.test(msg)) {
        setIsGoogleCalendarConnected(false);
      }
      return null;
    } finally {
      setIsGoogleCalendarBusy(false);
    }
  }, [pushNotification]);

  const removeSyncedGoogleCalendarEvents = useCallback(async () => {
    setIsGoogleCalendarBusy(true);
    setGoogleCalendarError(null);
    try {
      const res = await removeSyncedStudyPlanFromGoogleCalendar();
      setGoogleCalendarLastSync(null);
      pushNotification({
        category: 'schedule',
        severity: 'info',
        title: 'Removed synced Google Calendar events',
        message: `Removed ${res.deleted} Rust Mastery study ${res.deleted === 1 ? 'event' : 'events'} from your primary calendar.`,
      });
      return res;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not remove synced Google Calendar events.';
      setGoogleCalendarError(msg);
      if (/expired|Sign in/i.test(msg)) {
        setIsGoogleCalendarConnected(false);
      }
      return null;
    } finally {
      setIsGoogleCalendarBusy(false);
    }
  }, [pushNotification]);

  const resetPlanner = useCallback(() => {
    setState(
      buildAutopilotInitialState({
        completedLessons: [],
        completedTaskIds: [],
        staleTaskIds: [],
        masteryStats,
      })
    );
    setActiveToasts([]);
    setLockInViolation(null);
  }, [masteryStats]);

  return {
    state,
    blocks: normalizedBlocks,
    metrics,
    unreadCount,
    activeToasts,
    lockInViolation,
    browserPermission,
    googleCalendarUser,
    isGoogleCalendarConnected,
    isGoogleCalendarBusy,
    googleCalendarError,
    googleCalendarLastSync,
    createOrUpdatePlan,
    applyMaxVelocityAutopilot,
    rebalanceOverdue,
    startFocusBlock,
    pauseTimer,
    resumeTimer,
    completeActiveBlock,
    abandonActiveBlock,
    startBreakTimer,
    toggleBlockComplete,
    checkStrictLockIn,
    dismissLockInViolation,
    dismissToast,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    updateNotificationPrefs,
    requestBrowserNotificationPermission,
    sendTestNotification,
    downloadIcsCalendar,
    downloadMarkdownChecklist,
    downloadJsonSchedule,
    connectGoogleCalendar,
    disconnectGoogleCalendar,
    syncToGoogleCalendar,
    removeSyncedGoogleCalendarEvents,
    resetPlanner,
  };
}
