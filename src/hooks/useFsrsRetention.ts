import { useEffect, useMemo, useState } from 'react';
import type { CourseId, MathCourseId, MathCourseProgress } from '../types/course';
import type { FsrsDeck, FsrsDeckSummary } from '../types/fsrs';
import type { MasteryStats } from '../types/mastery';
import { backfillFsrsDeckFromProgress } from '../utils/fsrs/fsrsGradeMapper';
import { buildFsrsDeckSummary } from '../utils/fsrs/fsrsQueueBuilder';
import { replaceFsrsDeck, subscribeFsrsDeck } from '../utils/fsrs/fsrsRuntime';
import { loadFsrsDeckFromStorage } from '../utils/fsrs/fsrsStorage';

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
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const unsub = subscribeFsrsDeck((next) => {
      setDeck(next);
      setNowMs(Date.now());
    });
    return unsub;
  }, []);

  // Cold-start backfill: gently seed existing completed items with staggered intervals
  useEffect(() => {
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

  return { deck, summary };
}
