import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import {
  GoogleCalendarAuthExpiredError,
  type GoogleCalendarSyncProgress,
  type GoogleCalendarSyncResult,
  type GoogleCalendarUserSummary,
} from '../../utils/googleCalendarSync';
import { createLazyModuleLoader } from '../../utils/lazyClientModule';
import type { PlannerState } from '../../types/workbench';
import type { PushNotificationParams } from './usePlannerNotifications';

export interface GoogleCalendarSyncMeta extends GoogleCalendarSyncResult {
  syncedAt: number;
}

type GoogleCalendarClientModule = typeof import('../../utils/googleCalendarClient');

const googleCalendarClientLoader = createLazyModuleLoader<GoogleCalendarClientModule>(
  () => import('../../utils/googleCalendarClient')
);

interface UseGoogleCalendarSyncParams {
  stateRef: MutableRefObject<PlannerState>;
  pushNotification: (params: PushNotificationParams) => void;
}

/**
 * Lazy-loaded Google Calendar controller.
 * Firebase SDK & auth are NEVER imported or booted until the user explicitly clicks
 * "Sign in with Google", keeping initial page loads zero-overhead for offline learners.
 */
export function useGoogleCalendarSync({
  stateRef,
  pushNotification,
}: UseGoogleCalendarSyncParams) {
  const [googleCalendarUser, setGoogleCalendarUser] = useState<GoogleCalendarUserSummary | null>(
    null
  );
  const [isGoogleCalendarConnected, setIsGoogleCalendarConnected] = useState<boolean>(false);
  const [isGoogleCalendarBusy, setIsGoogleCalendarBusy] = useState<boolean>(false);
  const [googleCalendarError, setGoogleCalendarError] = useState<string | null>(null);
  const [googleCalendarLastSync, setGoogleCalendarLastSync] =
    useState<GoogleCalendarSyncMeta | null>(null);
  const [googleCalendarProgress, setGoogleCalendarProgress] =
    useState<GoogleCalendarSyncProgress | null>(null);

  const authUnsubRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      authUnsubRef.current?.();
      authUnsubRef.current = null;
    };
  }, []);

  const loadClientModule = useCallback(async (): Promise<GoogleCalendarClientModule> => {
    const mod = await googleCalendarClientLoader.load();
    if (!authUnsubRef.current) {
      authUnsubRef.current = mod.initGoogleCalendarAuth(
        (user) => {
          setGoogleCalendarUser(user);
          setIsGoogleCalendarConnected(true);
        },
        () => {
          setGoogleCalendarUser(null);
          setIsGoogleCalendarConnected(false);
        }
      );
    }
    return mod;
  }, []);

  const connectGoogleCalendar = useCallback(async () => {
    setIsGoogleCalendarBusy(true);
    setGoogleCalendarError(null);
    try {
      const mod = await loadClientModule();
      const result = await mod.signInWithGoogleCalendar();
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
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked by popup settings.';
      setGoogleCalendarError(msg);
      return false;
    } finally {
      setIsGoogleCalendarBusy(false);
    }
  }, [loadClientModule, pushNotification]);

  const disconnectGoogleCalendar = useCallback(async () => {
    setIsGoogleCalendarBusy(true);
    setGoogleCalendarError(null);
    try {
      const loaded = googleCalendarClientLoader.peekLoaded();
      if (loaded) {
        await loaded.signOutGoogleCalendar();
      }
      setGoogleCalendarUser(null);
      setIsGoogleCalendarConnected(false);
    } finally {
      setIsGoogleCalendarBusy(false);
    }
  }, []);

  const syncToGoogleCalendar = useCallback(async () => {
    setIsGoogleCalendarBusy(true);
    setGoogleCalendarError(null);
    setGoogleCalendarProgress({ phase: 'checking', done: 0, total: 1 });
    try {
      const mod = await loadClientModule();
      const res = await mod.syncStudyPlanToGoogleCalendar(stateRef.current.blocks, {
        onProgress: setGoogleCalendarProgress,
      });
      setGoogleCalendarLastSync({ ...res, syncedAt: Date.now() });
      const summaryParts = [
        res.created > 0 ? `${res.created} added` : null,
        res.updated > 0 ? `${res.updated} updated` : null,
        res.deleted > 0 ? `${res.deleted} removed` : null,
        res.skipped > 0 ? `${res.skipped} already up to date` : null,
      ].filter(Boolean);
      pushNotification({
        category: 'schedule',
        severity: 'success',
        title:
          res.created + res.updated + res.deleted === 0
            ? 'Google Calendar already up to date'
            : 'Synced to Google Calendar',
        message: `${res.totalActive} active study blocks (${summaryParts.join(', ') || 'no changes needed'}) with 10m & 1m reminders.`,
      });
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not sync events to Google Calendar.';
      setGoogleCalendarError(msg);
      if (err instanceof GoogleCalendarAuthExpiredError || /expired|Sign in/i.test(msg)) {
        setIsGoogleCalendarConnected(false);
      }
      return null;
    } finally {
      setIsGoogleCalendarBusy(false);
      setGoogleCalendarProgress(null);
    }
  }, [loadClientModule, pushNotification, stateRef]);

  const removeSyncedGoogleCalendarEvents = useCallback(async () => {
    setIsGoogleCalendarBusy(true);
    setGoogleCalendarError(null);
    setGoogleCalendarProgress({ phase: 'checking', done: 0, total: 1 });
    try {
      const mod = await loadClientModule();
      const res = await mod.removeSyncedStudyPlanFromGoogleCalendar(setGoogleCalendarProgress);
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
      if (err instanceof GoogleCalendarAuthExpiredError || /expired|Sign in/i.test(msg)) {
        setIsGoogleCalendarConnected(false);
      }
      return null;
    } finally {
      setIsGoogleCalendarBusy(false);
      setGoogleCalendarProgress(null);
    }
  }, [loadClientModule, pushNotification]);

  return {
    googleCalendarUser,
    isGoogleCalendarConnected,
    isGoogleCalendarBusy,
    googleCalendarError,
    googleCalendarLastSync,
    googleCalendarProgress,
    connectGoogleCalendar,
    disconnectGoogleCalendar,
    syncToGoogleCalendar,
    removeSyncedGoogleCalendarEvents,
  };
}
