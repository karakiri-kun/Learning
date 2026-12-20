import { useCallback, useEffect, useRef, useState } from 'react';
import type { CoachNudgeReason } from '../../components/math/MathCoachNudge';

export const DWELL_FREEZE_MS = 300_000;
const ACTIVITY_THROTTLE_MS = 1_000;

/**
 * Real-time micro-task struggle & freeze detector for MathProblemLab:
 *  - 2 consecutive wrong submissions on the same problem
 *  - 5 minutes of silent visible dwell with no workbench activity or submission
 *  - Clicking "Reveal All Steps" immediately before any attempt
 *
 * Once dismissed on a problem, the nudge stays suppressed until `itemKey` changes.
 */
export function useMathStruggleDetector(itemKey: string, isSolved: boolean) {
  const [wrongStreak, setWrongStreak] = useState(0);
  const [attemptsOnItem, setAttemptsOnItem] = useState(0);
  const [nudgeReason, setNudgeReason] = useState<CoachNudgeReason | null>(null);
  const [lastDiagnostic, setLastDiagnostic] = useState<string | null>(null);
  const [activityTick, setActivityTick] = useState(0);
  const [dismissedForItem, setDismissedForItem] = useState(false);
  const lastActivityAtRef = useRef(0);

  useEffect(() => {
    setWrongStreak(0);
    setAttemptsOnItem(0);
    setNudgeReason(null);
    setLastDiagnostic(null);
    setDismissedForItem(false);
    lastActivityAtRef.current = 0;
    setActivityTick((t) => t + 1);
  }, [itemKey]);

  useEffect(() => {
    if (isSolved || dismissedForItem || nudgeReason !== null) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const id = window.setTimeout(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setNudgeReason('dwell-freeze');
    }, DWELL_FREEZE_MS);
    return () => window.clearTimeout(id);
  }, [activityTick, dismissedForItem, isSolved, itemKey, nudgeReason]);

  useEffect(() => {
    if (isSolved || dismissedForItem || nudgeReason !== null) return;
    const onActivity = () => {
      const now = Date.now();
      if (now - lastActivityAtRef.current < ACTIVITY_THROTTLE_MS) return;
      lastActivityAtRef.current = now;
      setActivityTick((t) => t + 1);
    };
    const onVisibilityChange = () => {
      setActivityTick((t) => t + 1);
    };
    window.addEventListener('keydown', onActivity, { passive: true });
    window.addEventListener('pointerdown', onActivity, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('pointerdown', onActivity);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [dismissedForItem, isSolved, nudgeReason]);

  const recordInputActivity = useCallback(() => {
    lastActivityAtRef.current = Date.now();
    setActivityTick((t) => t + 1);
  }, []);

  const recordAttemptOutcome = useCallback(
    (passed: boolean, diagnosticDetail?: string | null) => {
      setAttemptsOnItem((c) => c + 1);
      lastActivityAtRef.current = Date.now();
      setActivityTick((t) => t + 1);
      if (passed) {
        setWrongStreak(0);
        setNudgeReason(null);
        return;
      }
      setWrongStreak((prev) => {
        const next = prev + 1;
        if (next >= 2 && !dismissedForItem) {
          setLastDiagnostic(diagnosticDetail ?? null);
          setNudgeReason('consecutive-wrong');
        }
        return next;
      });
    },
    [dismissedForItem]
  );

  const recordRevealAllClicked = useCallback(() => {
    if (attemptsOnItem === 0 && !isSolved && !dismissedForItem) {
      setNudgeReason('instant-reveal');
    }
  }, [attemptsOnItem, dismissedForItem, isSolved]);

  const deferNudge = useCallback(() => {
    setNudgeReason(null);
    setDismissedForItem(true);
  }, []);

  const clearNudge = useCallback(() => {
    setNudgeReason(null);
  }, []);

  return {
    nudgeReason: isSolved || dismissedForItem ? null : nudgeReason,
    lastDiagnostic,
    recordInputActivity,
    recordAttemptOutcome,
    recordRevealAllClicked,
    deferNudge,
    clearNudge,
  };
}
