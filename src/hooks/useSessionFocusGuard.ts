import { useCallback, useEffect, useRef, useState } from 'react';
import { FOCUS_DRIFT_LOG_KEY } from '../utils/diagnostics/metacognitiveDiagnostics';

export type FocusDriftReason = 'quick-break' | 'got-distracted' | 'looking-up-notes';

const MIN_AWAY_SECONDS_FOR_PROMPT = 120;

export interface SessionReentryPrompt {
  awaySeconds: number;
}

function logFocusDriftEvent(awaySeconds: number, reason?: FocusDriftReason) {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(FOCUS_DRIFT_LOG_KEY);
    const prev: unknown = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(prev) ? prev : [];
    const next = [
      ...list.slice(-49),
      { at: Date.now(), awaySeconds, ...(reason ? { reason } : {}) },
    ];
    window.localStorage.setItem(FOCUS_DRIFT_LOG_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function formatAwayDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

/**
 * Page Visibility API guard for focused study sessions:
 * - Fires `onTabHidden` immediately when `document.hidden === true` (pausing timers cleanly)
 * - Displays a calm, non-punitive Re-Entry prompt if the learner returns after >2 min away
 */
export function useSessionFocusGuard({
  isActive,
  onTabHidden,
  onResume,
}: {
  isActive: boolean;
  onTabHidden?: () => void;
  onResume?: () => void;
}) {
  const hiddenAtRef = useRef<number | null>(null);
  const [reentryPrompt, setReentryPrompt] = useState<SessionReentryPrompt | null>(null);

  useEffect(() => {
    if (!isActive || typeof document === 'undefined') {
      hiddenAtRef.current = null;
      setReentryPrompt(null);
      return;
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
        onTabHidden?.();
      } else if (hiddenAtRef.current !== null) {
        const awaySeconds = Math.max(0, Math.round((Date.now() - hiddenAtRef.current) / 1000));
        hiddenAtRef.current = null;
        if (awaySeconds >= MIN_AWAY_SECONDS_FOR_PROMPT) {
          setReentryPrompt({ awaySeconds });
        } else {
          onResume?.();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isActive, onResume, onTabHidden]);

  const dismissReentry = useCallback(
    (reason?: FocusDriftReason) => {
      if (reentryPrompt) {
        logFocusDriftEvent(reentryPrompt.awaySeconds, reason);
      }
      setReentryPrompt(null);
      onResume?.();
    },
    [onResume, reentryPrompt]
  );

  return { reentryPrompt, dismissReentry };
}
