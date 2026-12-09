import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface PwaInstallUpdateState {
  canInstall: boolean;
  isStandalone: boolean;
  isOffline: boolean;
  updateAvailable: boolean;
  promptInstall: () => Promise<boolean>;
  applyUpdate: () => void;
}

let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;
let waitingWorkerGlobal: ServiceWorker | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const fn of listeners) fn();
}

let initialized = false;

export function initPwaServiceWorker(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPromptGlobal = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPromptGlobal = null;
    notifyListeners();
  });

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          if (reg.waiting) {
            waitingWorkerGlobal = reg.waiting;
            notifyListeners();
          }
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (
                installing.state === 'installed' &&
                navigator.serviceWorker.controller
              ) {
                waitingWorkerGlobal = installing;
                notifyListeners();
              }
            });
          });
        })
        .catch(() => undefined);
    });

    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    });
  }
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    Boolean(nav.standalone) ||
    window.matchMedia?.('(display-mode: standalone)')?.matches === true
  );
}

export function usePwaInstallUpdate(): PwaInstallUpdateState {
  const [, setTick] = useState(0);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    initPwaServiceWorker();
    const bump = () => setTick((t) => t + 1);
    listeners.add(bump);

    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      listeners.delete(bump);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<boolean> => {
    const promptEvt = deferredPromptGlobal;
    if (!promptEvt) return false;
    try {
      await promptEvt.prompt();
      const choice = await promptEvt.userChoice;
      deferredPromptGlobal = null;
      notifyListeners();
      return choice.outcome === 'accepted';
    } catch {
      return false;
    }
  }, []);

  const applyUpdate = useCallback(() => {
    if (waitingWorkerGlobal) {
      waitingWorkerGlobal.postMessage({ type: 'SKIP_WAITING' });
    } else if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }, []);

  return {
    canInstall: Boolean(deferredPromptGlobal) && !detectStandalone(),
    isStandalone: detectStandalone(),
    isOffline,
    updateAvailable: Boolean(waitingWorkerGlobal),
    promptInstall,
    applyUpdate,
  };
}
