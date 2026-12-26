import { useEffect, useMemo, useState } from 'react';
import type { CourseId, MathCourseId, MathCourseProgress } from '../types/course';
import type { FsrsDeck, FsrsDeckSummary } from '../types/fsrs';
import type { MasteryStats } from '../types/mastery';
import {
  loadFsrsCalibrationProfile,
  subscribeFsrsCalibration,
  type FsrsCalibrationProfile,
} from '../utils/fsrs/fsrsCalibration';
import { backfillFsrsDeckFromProgress } from '../utils/fsrs/fsrsGradeMapper';
import { buildFsrsDeckSummary } from '../utils/fsrs/fsrsQueueBuilder';
import { replaceFsrsDeck, subscribeFsrsDeck } from '../utils/fsrs/fsrsRuntime';
import { loadFsrsDeckFromStorage } from '../utils/fsrs/fsrsStorage';

interface IdleHost {
  requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
  cancelIdleCallback?: (id: number) => void;
}

/**
 * Schedules a non-blocking cold-start task during browser idle time, falling back
 * to `setTimeout(..., fallbackDelayMs)` on environments without `requestIdleCallback`
 * (e.g. Safari or Node SSR). Returns a cancellation cleanup function.
 */
export function scheduleIdleBackfill(
  task: () => void,
  host: IdleHost | undefined = typeof window !== 'undefined' ? window : undefined,
  fallbackDelayMs = 50
): () => void {
  let cancelled = false;
  const run = () => {
    if (!cancelled) task();
  };

  if (host && typeof host.requestIdleCallback === 'function') {
    const idleId = host.requestIdleCallback(run, { timeout: 1500 });
    return () => {
      cancelled = true;
      if (typeof host.cancelIdleCallback === 'function') {
        host.cancelIdleCallback(idleId);
      }
    };
  }

  const timerId = setTimeout(run, fallbackDelayMs);
  return () => {
    cancelled = true;
    clearTimeout(timerId);
  };
}

export function useFsrsRetention(params: {
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  probabilityProgress?: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
  masteryStats?: MasteryStats;
  visibleCourseIds?: ReadonlySet<CourseId>;
  maxQueueItems?: number;
}): {
  deck: FsrsDeck;
  summary: FsrsDeckSummary;
  calibrationProfile: FsrsCalibrationProfile;
} {
  const {
    mathProgressByCourse,
    probabilityProgress,
    signalsProgress,
    masteryStats,
    visibleCourseIds,
    maxQueueItems = 6,
  } = params;

  const [deck, setDeck] = useState<FsrsDeck>(() => loadFsrsDeckFromStorage());
  const [calibrationProfile, setCalibrationProfile] = useState<FsrsCalibrationProfile>(() =>
    loadFsrsCalibrationProfile()
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const unsubDeck = subscribeFsrsDeck((next) => {
      setDeck(next);
      setNowMs(Date.now());
    });
    const unsubCal = subscribeFsrsCalibration((next) => {
      setCalibrationProfile(next);
    });
    return () => {
      unsubDeck();
      unsubCal();
    };
  }, []);

  // Cold-start backfill: defer non-blocking seeding to browser idle time so `/` Home first paint stays unobstructed
  useEffect(() => {
    return scheduleIdleBackfill(() => {
      const current = loadFsrsDeckFromStorage();
      const backfilled = backfillFsrsDeckFromProgress(
        current,
        {
          mathProgressByCourse,
          probability: probabilityProgress,
          signals: signalsProgress,
          masteryStats,
        },
        Date.now()
      );
      if (backfilled !== current) {
        replaceFsrsDeck(backfilled);
      }
    });
  }, [mathProgressByCourse, probabilityProgress, signalsProgress, masteryStats]);

  // Refresh retrievability every 5 minutes while dashboard is open
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 5 * 60_000);
    return () => window.clearInterval(id);
  }, []);

  const summary = useMemo(
    () =>
      buildFsrsDeckSummary(deck, nowMs, {
        maxQueueItems,
        visibleCourseIds,
      }),
    [deck, maxQueueItems, nowMs, visibleCourseIds]
  );

  return { deck, summary, calibrationProfile };
}
