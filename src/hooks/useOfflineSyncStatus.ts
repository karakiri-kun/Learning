import { useEffect, useState } from 'react';
import { listDirtyOutboxKeys } from '../utils/storage/localFirstOutboxDb';

export type SyncConfidenceTone = 'emerald' | 'amber' | 'neutral';

export interface SyncConfidenceBadge {
  readonly label: string;
  readonly tone: SyncConfidenceTone;
}

export interface OfflineSyncStatus extends SyncConfidenceBadge {
  readonly isOnline: boolean;
  readonly pendingCount: number;
}

const POLL_INTERVAL_MS = 4000;

/** Maps connectivity, sign-in state, and outbox depth to a calm status badge. */
export function formatSyncConfidenceLabel(params: {
  isSignedIn: boolean;
  isOnline: boolean;
  pendingCount: number;
}): SyncConfidenceBadge {
  const count = Math.max(0, Math.floor(params.pendingCount));
  if (!params.isOnline) {
    return {
      label: count > 0 ? `Offline · ${count} queued locally` : 'Offline · saving locally',
      tone: 'amber',
    };
  }
  if (!params.isSignedIn) {
    return { label: 'Local browser storage', tone: 'neutral' };
  }
  if (count > 0) {
    return {
      label: `${count} change${count === 1 ? '' : 's'} queued to sync`,
      tone: 'amber',
    };
  }
  return { label: 'All changes synced', tone: 'emerald' };
}

function readIsOnline(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

/**
 * Observes browser connectivity and local-first outbox queue depth only while
 * `isEnabled` is true (e.g. when the Account dropdown is open), ensuring zero
 * idle listeners or outbox reads on the Home screen.
 */
export function useOfflineSyncStatus(isSignedIn: boolean, isEnabled: boolean): OfflineSyncStatus {
  const [isOnline, setIsOnline] = useState<boolean>(readIsOnline);
  const [pendingCount, setPendingCount] = useState<number>(0);

  useEffect(() => {
    if (!isEnabled || typeof window === 'undefined') return;

    const refresh = () => {
      setIsOnline(readIsOnline());
      setPendingCount(listDirtyOutboxKeys().length);
    };

    refresh();
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    window.addEventListener('rbw:cloud-state-dirty', refresh);
    const intervalId = window.setInterval(refresh, POLL_INTERVAL_MS);

    return () => {
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
      window.removeEventListener('rbw:cloud-state-dirty', refresh);
      window.clearInterval(intervalId);
    };
  }, [isEnabled]);

  const badge = formatSyncConfidenceLabel({ isSignedIn, isOnline, pendingCount });
  return { isOnline, pendingCount, ...badge };
}
