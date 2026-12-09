import { useCallback, useEffect, useState } from 'react';
import type { CoachNudgeReason } from '../../components/math/MathCoachNudge';

const DWELL_FREEZE_MS = 90_000;
const DEFER_COOLDOWN_MS = 120_000;

/**
 * Real-time micro-task struggle & freeze detector for MathProblemLab:
 *  - 2 consecutive wrong submissions on the same problem
 *  - 90+ seconds of silent dwell with no input or submission
 *  - Clicking "Reveal All Steps" immediately before any attempt
 */
export function useMathStruggleDetector(itemKey: string, isSolved: boolean) {
  const [wrongStreak, setWrongStreak] = useState(0);
  const [attemptsOnItem, setAttemptsOnItem] = useState(0);
  const [nudgeReason, setNudgeReason] = useState<CoachNudgeReason | null>(null);
  const [lastDiagnostic, setLastDiagnostic] = useState<string | null>(null);
  const [activityTick, setActivityTick] = useState(0);
  const [deferredUntilMs, setDeferredUntilMs] = useState(0);

  useEffect(() => {
    setWrongStreak(0);
    setAttemptsOnItem(0);
    setNudgeReason(null);
    setLastDiagnostic(null);
    setDeferredUntilMs(0);
    setActivityTick((t) => t + 1);
  }, [itemKey]);

  useEffect(() => {
    if (isSolved || nudgeReason !== null) return;
    const now = Date.now();
    const waitMs = Math.max(DWELL_FREEZE_MS, deferredUntilMs - now);
    const id = window.setTimeout(() => {
      setNudgeReason('dwell-freeze');
    }, waitMs);
    return () => window.clearTimeout(id);
  }, [activityTick, deferredUntilMs, isSolved, itemKey, nudgeReason]);

  const recordInputActivity = useCallback(() => {
    setActivityTick((t) => t + 1);
  }, []);

  const recordAttemptOutcome = useCallback(
    (passed: boolean, diagnosticDetail?: string | null) => {
      setAttemptsOnItem((c) => c + 1);
      setActivityTick((t) => t + 1);
      if (passed) {
        setWrongStreak(0);
        setNudgeReason(null);
        return;
      }
      setWrongStreak((prev) => {
        const next = prev + 1;
        if (next >= 2 && Date.now() >= deferredUntilMs) {
          setLastDiagnostic(diagnosticDetail ?? null);
          setNudgeReason('consecutive-wrong');
        }
        return next;
      });
    },
    [deferredUntilMs]
  );

  const recordRevealAllClicked = useCallback(() => {
    if (attemptsOnItem === 0 && !isSolved && Date.now() >= deferredUntilMs) {
      setNudgeReason('instant-reveal');
    }
  }, [attemptsOnItem, deferredUntilMs, isSolved]);

  const deferNudge = useCallback(() => {
    setNudgeReason(null);
    setDeferredUntilMs(Date.now() + DEFER_COOLDOWN_MS);
    setActivityTick((t) => t + 1);
  }, []);

  const clearNudge = useCallback(() => {
    setNudgeReason(null);
  }, []);

  return {
    nudgeReason: isSolved ? null : nudgeReason,
    lastDiagnostic,
    recordInputActivity,
    recordAttemptOutcome,
    recordRevealAllClicked,
    deferNudge,
    clearNudge,
  };
}
