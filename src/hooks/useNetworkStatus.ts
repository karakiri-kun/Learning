import { useSyncExternalStore } from 'react';

export interface NetworkStatus {
  isOnline: boolean;
  isOffline: boolean;
}

const ONLINE_SNAPSHOT: NetworkStatus = { isOnline: true, isOffline: false };
const OFFLINE_SNAPSHOT: NetworkStatus = { isOnline: false, isOffline: true };

/**
 * Returns `true` only when running in a browser environment whose `navigator.onLine`
 * is explicitly `false`. SSR-safe and treats `undefined` as online.
 */
export function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function subscribe(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getSnapshot(): NetworkStatus {
  return isBrowserOffline() ? OFFLINE_SNAPSHOT : ONLINE_SNAPSHOT;
}

function getServerSnapshot(): NetworkStatus {
  return ONLINE_SNAPSHOT;
}

/**
 * Canonical hook for browser connectivity status. Subscribes to `online` / `offline`
 * events via `useSyncExternalStore` so controls recover automatically with zero reload.
 */
export function useNetworkStatus(): NetworkStatus {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
