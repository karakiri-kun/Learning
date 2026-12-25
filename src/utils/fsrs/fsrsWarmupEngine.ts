import type { CourseId } from '../../types/course.ts';
import type { CompactFsrsCard, FsrsDeck, FsrsReviewQueueItem } from '../../types/fsrs.ts';
import { getCardRetrievability, MS_PER_DAY } from './fsrsEngine.ts';
import { parseFsrsCardKey } from './fsrsGradeMapper.ts';

export interface RetentionForecastPoint {
  dayOffset: number;
  label: string;
  avgRetentionPct: number;
  dueCount: number;
}

const FORECAST_HORIZON_DAYS = 7;
const DUE_RETENTION_THRESHOLD = 0.9;

function compareWarmupUrgency(a: FsrsReviewQueueItem, b: FsrsReviewQueueItem): number {
  if (a.isDue !== b.isDue) return a.isDue ? -1 : 1;
  if (a.retrievability !== b.retrievability) return a.retrievability - b.retrievability;
  if (a.card.due !== b.card.due) return a.card.due - b.card.due;
  return a.cardKey.localeCompare(b.cardKey);
}

/**
 * Interleaves due/at-risk review items across distinct courses using round-robin
 * selection by `courseId`, always picking the most urgent (lowest-retrievability)
 * card from each course first before cycling to fill up to `maxItems`.
 */
export function buildInterleavedWarmupQueue(
  queue: readonly FsrsReviewQueueItem[],
  maxItems = 5
): FsrsReviewQueueItem[] {
  const limit = Math.max(0, Math.floor(maxItems));
  if (limit === 0 || queue.length === 0) return [];

  const sorted = [...queue].sort(compareWarmupUrgency);
  const buckets = new Map<CourseId, FsrsReviewQueueItem[]>();

  for (const item of sorted) {
    const existing = buckets.get(item.courseId);
    if (existing) {
      existing.push(item);
    } else {
      buckets.set(item.courseId, [item]);
    }
  }

  const courseOrder = Array.from(buckets.keys());
  const result: FsrsReviewQueueItem[] = [];
  let cursor = 0;

  while (result.length < limit) {
    let pickedAny = false;
    for (const courseId of courseOrder) {
      if (result.length >= limit) break;
      const bucket = buckets.get(courseId);
      if (bucket && cursor < bucket.length) {
        result.push(bucket[cursor]);
        pickedAny = true;
      }
    }
    if (!pickedAny) break;
    cursor += 1;
  }

  return result;
}

/**
 * Projects average retrievability (0..100%) and cumulative due count (R < 0.90)
 * for dayOffset = 0..7 across all active (non-suspended) cards in `deck`.
 */
export function buildSevenDayRetentionForecast(
  deck: FsrsDeck,
  nowMs: number,
  visibleCourseIds?: ReadonlySet<CourseId>
): ReadonlyArray<RetentionForecastPoint> {
  const activeCards: CompactFsrsCard[] = [];

  for (const [cardKey, card] of Object.entries(deck)) {
    const parsed = parseFsrsCardKey(cardKey);
    if (!parsed) continue;
    if (visibleCourseIds && !visibleCourseIds.has(parsed.courseId)) continue;
    if (card.st === 4) continue;
    activeCards.push(card);
  }

  const points: RetentionForecastPoint[] = [];

  for (let dayOffset = 0; dayOffset <= FORECAST_HORIZON_DAYS; dayOffset += 1) {
    const label = dayOffset === 0 ? 'Today' : `+${dayOffset}d`;
    if (activeCards.length === 0) {
      points.push({
        dayOffset,
        label,
        avgRetentionPct: 100,
        dueCount: 0,
      });
      continue;
    }

    const targetMs = nowMs + dayOffset * MS_PER_DAY;
    let rSum = 0;
    let dueCount = 0;

    for (const card of activeCards) {
      const r = getCardRetrievability(card, targetMs);
      rSum += r;
      if (r < DUE_RETENTION_THRESHOLD) {
        dueCount += 1;
      }
    }

    points.push({
      dayOffset,
      label,
      avgRetentionPct: Math.round((rSum / activeCards.length) * 100),
      dueCount,
    });
  }

  return points;
}

/**
 * Returns a concise 1..5 minute warm-up time estimate for the given card count.
 */
export function computeDailyWarmupEstimateMinutes(cardCount: number): number {
  return Math.max(1, Math.min(5, Math.round(cardCount)));
}
