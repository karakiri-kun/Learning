import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import { playNotificationChime } from '../../utils/audioChime';
import {
  createPlannerNotification,
  evaluateScheduledNudges,
  pickChimeToneForNotification,
  shouldDeliverNotificationChannels,
} from '../../utils/notificationEngine';
import { computePlannerMetrics, toLocalDateKey } from '../../utils/studyPlannerEngine';
import type {
  NotificationAction,
  NotificationCategory,
  NotificationPreferences,
  NotificationSeverity,
  PlannerNotification,
  PlannerState,
} from '../../types/workbench';
import { MAX_NOTIFICATIONS } from './plannerStorage';

export interface PushNotificationParams {
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  message: string;
  dedupeKey?: string;
  action?: NotificationAction;
}

interface UsePlannerNotificationsParams {
  notifications: PlannerNotification[];
  stateRef: MutableRefObject<PlannerState>;
  setState: Dispatch<SetStateAction<PlannerState>>;
}

export function usePlannerNotifications({
  notifications,
  stateRef,
  setState,
}: UsePlannerNotificationsParams) {
  const [activeToasts, setActiveToasts] = useState<PlannerNotification[]>([]);
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission | 'unsupported'>(
    () => {
      if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
      return window.Notification.permission;
    }
  );
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    setActiveToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
  }, []);

  const clearToasts = useCallback(() => {
    toastTimersRef.current.forEach((id) => window.clearTimeout(id));
    toastTimersRef.current.clear();
    setActiveToasts([]);
  }, []);

  const deliverChannels = useCallback(
    (notification: PlannerNotification, prefs: NotificationPreferences) => {
      const channels = shouldDeliverNotificationChannels({
        prefs,
        severity: notification.severity,
        now: new Date(),
      });

      if (channels.toast) {
        setActiveToasts((prev) =>
          [notification, ...prev.filter((x) => x.id !== notification.id)].slice(0, 3)
        );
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
    (params: PushNotificationParams) => {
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
    [deliverChannels, setState, stateRef]
  );

  // Proactive scheduled nudge evaluator (runs only when user has configured a plan)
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
  }, [deliverChannels, setState, stateRef]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
    },
    [setState]
  );

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, [setState]);

  const clearNotifications = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: [],
    }));
    clearToasts();
  }, [clearToasts, setState]);

  const updateNotificationPrefs = useCallback(
    (patch: Partial<NotificationPreferences>) => {
      setState((prev) => ({
        ...prev,
        notificationPrefs: { ...prev.notificationPrefs, ...patch },
      }));
    },
    [setState]
  );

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

  return useMemo(
    () => ({
      unreadCount,
      activeToasts,
      browserPermission,
      deliverChannels,
      pushNotification,
      dismissToast,
      clearToasts,
      markNotificationRead,
      markAllNotificationsRead,
      clearNotifications,
      updateNotificationPrefs,
      requestBrowserNotificationPermission,
      sendTestNotification,
    }),
    [
      unreadCount,
      activeToasts,
      browserPermission,
      deliverChannels,
      pushNotification,
      dismissToast,
      clearToasts,
      markNotificationRead,
      markAllNotificationsRead,
      clearNotifications,
      updateNotificationPrefs,
      requestBrowserNotificationPermission,
      sendTestNotification,
    ]
  );
}
