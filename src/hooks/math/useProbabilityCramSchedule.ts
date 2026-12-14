import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mirrorLocalFirstRecord } from '../../utils/storage/localFirstOutboxDb.ts';
import {
  computeDynamicStageBudgets,
  computeTimeBankSummary,
  type StagePlacement,
} from '../../utils/math/cramDiagnosticEngine.ts';
import {
  bankActiveSlice,
  computeStagePacing,
  CRAM_SCHEDULE_STORAGE_KEY,
  DEFAULT_SCHEDULE_STATE,
  formatTimeInputValue,
  getAllocatedMinutesForStage,
  IDLE_AUTO_PAUSE_MS,
  loadScheduleState,
  MAX_SINGLE_SLICE_MS,
  PACE_MODE_META,
  reconcileStaleClockOnLoad,
  type CramAutoPauseReason,
  type CramPaceMode,
  type CramScheduleState,
} from '../../utils/math/cramScheduleHelpers.ts';

export {
  computeStagePacing,
  CRAM_SCHEDULE_STORAGE_KEY,
  formatTimeInputValue,
  getAllocatedMinutesForStage,
  IDLE_AUTO_PAUSE_MS,
  PACE_MODE_META,
  reconcileStaleClockOnLoad,
  type CramAutoPauseReason,
  type CramPaceMode,
  type CramScheduleState,
};

export function useProbabilityCramSchedule(
  currentStageNumber: number,
  storageKey: string = CRAM_SCHEDULE_STORAGE_KEY,
  stageCompletedPctByNum?: Readonly<Partial<Record<number, number>>>
) {
  const [schedule, setSchedule] = useState<CramScheduleState>(() => loadScheduleState(storageKey));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const lastActivityMsRef = useRef<number>(Date.now());
  const scheduleRef = useRef(schedule);
  scheduleRef.current = schedule;

  useEffect(() => {
    setSchedule(loadScheduleState(storageKey));
  }, [storageKey]);

  const persist = useCallback(
    (updater: (prev: CramScheduleState) => CramScheduleState) => {
      setSchedule((prev) => {
        const next = updater(prev);
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(next));
          mirrorLocalFirstRecord('cramSchedules', storageKey, next);
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [storageKey]
  );

  // Track user pointer/keyboard activity while clock is running for 3-minute idle auto-pause
  useEffect(() => {
    if (typeof window === 'undefined' || !schedule.activeStageStartedAtMs) return;
    lastActivityMsRef.current = Date.now();
    const touch = () => {
      lastActivityMsRef.current = Date.now();
    };
    window.addEventListener('pointerdown', touch, { passive: true });
    window.addEventListener('keydown', touch, { passive: true });
    window.addEventListener('wheel', touch, { passive: true });
    window.addEventListener('touchstart', touch, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
      window.removeEventListener('wheel', touch);
      window.removeEventListener('touchstart', touch);
    };
  }, [schedule.activeStageStartedAtMs]);

  // 15s heartbeat + 3-minute idle auto-pause
  useEffect(() => {
    if (!schedule.activeStageStartedAtMs) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (now - lastActivityMsRef.current >= IDLE_AUTO_PAUSE_MS) {
        persist((prev) => bankActiveSlice(prev, lastActivityMsRef.current, 'idle'));
      } else {
        persist((prev) => (prev.activeStageStartedAtMs ? { ...prev, lastHeartbeatMs: now } : prev));
      }
    }, 15_000);
    return () => window.clearInterval(id);
  }, [persist, schedule.activeStageStartedAtMs]);

  // Global visibilitychange + pagehide + beforeunload + FocusGuard events
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const pauseAway = () => {
      const now = Date.now();
      setNowMs(now);
      persist((prev) => bankActiveSlice(prev, now, 'away'));
    };
    const onResume = () => {
      const now = Date.now();
      lastActivityMsRef.current = now;
      setNowMs(now);
      persist((prev) => {
        if (prev.activeStageNumber === null || prev.activeStageStartedAtMs !== null) return prev;
        return { ...prev, activeStageStartedAtMs: now, lastHeartbeatMs: now, autoPausedReason: null };
      });
    };
    const onVisibility = () => {
      if (document.hidden) pauseAway();
    };
    const onUnload = () => {
      const cur = scheduleRef.current;
      if (cur.activeStageStartedAtMs !== null) {
        const next = bankActiveSlice(cur, Date.now(), 'away');
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(next));
          mirrorLocalFirstRecord('cramSchedules', storageKey, next);
        } catch {
          // ignore
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onUnload);
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('rbw:cram-clock-pause', pauseAway);
    window.addEventListener('rbw:cram-clock-resume', onResume);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onUnload);
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('rbw:cram-clock-pause', pauseAway);
      window.removeEventListener('rbw:cram-clock-resume', onResume);
    };
  }, [persist, storageKey]);

  const startDayPlan = useCallback(
    (
      paceMode: CramPaceMode,
      customTargetFinishMs?: number | null,
      stagePlacements?: Partial<Record<number, StagePlacement>>
    ) => {
      const now = Date.now();
      const hours = PACE_MODE_META[paceMode].hours;
      const targetFinishMs =
        customTargetFinishMs && customTargetFinishMs > now
          ? customTargetFinishMs
          : now + hours * 3_600_000;
      setNowMs(now);
      persist((prev) => ({
        ...prev,
        cramSessionStartMs: now,
        targetFinishMs,
        paceMode,
        fastTrackEnabled: paceMode === 'emergency',
        stagePlacements: stagePlacements ?? prev.stagePlacements,
      }));
    },
    [persist]
  );

  const resetSchedule = useCallback(() => {
    setNowMs(Date.now());
    setSchedule(DEFAULT_SCHEDULE_STATE);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
    }
  }, [storageKey]);

  const startStageClock = useCallback(
    (stageNumber: number) => {
      const now = Date.now();
      lastActivityMsRef.current = now;
      setNowMs(now);
      persist((prev) => {
        const banked = bankActiveSlice(prev, now, null);
        return {
          ...banked,
          cramSessionStartMs: banked.cramSessionStartMs ?? now,
          targetFinishMs:
            banked.targetFinishMs ?? now + PACE_MODE_META[banked.paceMode].hours * 3_600_000,
          activeStageNumber: stageNumber,
          activeStageStartedAtMs: now,
          lastHeartbeatMs: now,
          autoPausedReason: null,
        };
      });
    },
    [persist]
  );

  const pauseStageClock = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    persist((prev) => bankActiveSlice(prev, now, null));
  }, [persist]);

  const resumeStageClock = useCallback(() => {
    startStageClock(currentStageNumber);
  }, [currentStageNumber, startStageClock]);

  const toggleFastTrack = useCallback(
    (next?: boolean) => {
      persist((prev) => ({
        ...prev,
        fastTrackEnabled: typeof next === 'boolean' ? next : !prev.fastTrackEnabled,
      }));
    },
    [persist]
  );

  const enableFastTrack = useCallback(() => toggleFastTrack(true), [toggleFastTrack]);

  const extendFinishTime = useCallback(
    (deltaMinutes: number) => {
      const now = Date.now();
      setNowMs(now);
      persist((prev) => {
        const baseFinish = prev.targetFinishMs ?? now + PACE_MODE_META[prev.paceMode].hours * 3_600_000;
        return { ...prev, targetFinishMs: baseFinish + deltaMinutes * 60_000 };
      });
    },
    [persist]
  );

  const rebalanceRemainingStages = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    persist((prev) => {
      const banked = bankActiveSlice(prev, now, null);
      const minFinish = now + 90 * 60_000;
      return {
        ...banked,
        cramSessionStartMs: now,
        targetFinishMs: banked.targetFinishMs && banked.targetFinishMs > minFinish ? banked.targetFinishMs : minFinish,
        activeStageStartedAtMs: prev.activeStageStartedAtMs ? now : null,
        lastHeartbeatMs: now,
      };
    });
  }, [persist]);

  const markBreakCompleted = useCallback(
    (afterStageNumber: number) => {
      persist((prev) =>
        prev.completedBreaksAfterStage.includes(afterStageNumber)
          ? prev
          : { ...prev, completedBreaksAfterStage: [...prev.completedBreaksAfterStage, afterStageNumber] }
      );
    },
    [persist]
  );

  const toggleFlowMode = useCallback(
    (next?: boolean) => {
      persist((prev) => ({
        ...prev,
        flowModeEnabled: typeof next === 'boolean' ? next : !prev.flowModeEnabled,
      }));
    },
    [persist]
  );

  const recordBreakDuration = useCallback(
    (actualMinutes: number) => {
      if (!Number.isFinite(actualMinutes) || actualMinutes <= 0) return;
      persist((prev) => ({
        ...prev,
        totalBreakMinutesTaken: (prev.totalBreakMinutesTaken ?? 0) + Math.round(actualMinutes),
      }));
    },
    [persist]
  );

  const currentStageElapsedMs = useMemo(() => {
    const base = schedule.stageElapsedMs[currentStageNumber] ?? 0;
    if (schedule.activeStageNumber === currentStageNumber && schedule.activeStageStartedAtMs) {
      return base + Math.max(0, Math.min(MAX_SINGLE_SLICE_MS, nowMs - schedule.activeStageStartedAtMs));
    }
    return base;
  }, [currentStageNumber, nowMs, schedule.activeStageNumber, schedule.activeStageStartedAtMs, schedule.stageElapsedMs]);

  const stageBudgetMinutes = useMemo(
    () =>
      computeDynamicStageBudgets({
        baseStageMinutes: PACE_MODE_META[schedule.paceMode].stageMinutes,
        targetFinishMs: schedule.targetFinishMs,
        sessionStartMs: schedule.cramSessionStartMs,
        nowMs,
        stagePlacements: schedule.stagePlacements,
        stageCompletedPctByNum,
        stageElapsedMs: schedule.stageElapsedMs,
      }),
    [nowMs, schedule.cramSessionStartMs, schedule.paceMode, schedule.stageElapsedMs, schedule.stagePlacements, schedule.targetFinishMs, stageCompletedPctByNum]
  );

  const timeBank = useMemo(
    () =>
      computeTimeBankSummary({
        baseStageMinutes: PACE_MODE_META[schedule.paceMode].stageMinutes,
        stageCompletedPctByNum,
        stageElapsedMs: schedule.stageElapsedMs,
      }),
    [schedule.paceMode, schedule.stageElapsedMs, stageCompletedPctByNum]
  );

  const pacing = useMemo(
    () => computeStagePacing(currentStageNumber, currentStageElapsedMs, schedule.paceMode, stageBudgetMinutes[currentStageNumber]),
    [currentStageElapsedMs, currentStageNumber, schedule.paceMode, stageBudgetMinutes]
  );

  return {
    schedule,
    hasConfiguredDay: schedule.cramSessionStartMs !== null,
    isClockRunning: schedule.activeStageStartedAtMs !== null,
    autoPausedReason: schedule.autoPausedReason,
    bankedMinutes: timeBank.bankedMinutes,
    pacing,
    stageBudgetMinutes,
    startDayPlan,
    resetSchedule,
    startStageClock,
    pauseStageClock,
    resumeStageClock,
    enableFastTrack,
    toggleFastTrack,
    extendFinishTime,
    rebalanceRemainingStages,
    markBreakCompleted,
    toggleFlowMode,
    recordBreakDuration,
  };
}
