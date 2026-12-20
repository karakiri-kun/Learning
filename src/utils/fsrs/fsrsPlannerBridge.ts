import { getMathCourseRegistryEntry, isMathCourseId } from '../../data/courses/mathCourses.ts';
import type { CourseId } from '../../types/course.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import {
  computeExamAwareRetention,
  computeIntervalDays,
  getCardRetrievability,
  MS_PER_DAY,
} from './fsrsEngine.ts';
import { parseFsrsCardKey } from './fsrsGradeMapper.ts';

export interface FsrsPlannedReviewBlockSpec {
  courseId: CourseId;
  offsetDays: number;
  cardCount: number;
  avgRecallPct: number;
  targetRetentionPct: number;
  daysUntilTarget: number | null;
  primaryLessonId: number;
  primaryModuleId?: string;
  title: string;
  subtitle: string;
  durationMinutes: number;
}

export function computeDaysUntilDateKey(
  todayKey: string,
  targetDateKey?: string
): number | null {
  if (!targetDateKey || !/^\d{4}-\d{2}-\d{2}$/.test(targetDateKey)) return null;
  const todayMs = Date.parse(`${todayKey}T00:00:00Z`);
  const targetMs = Date.parse(`${targetDateKey}T00:00:00Z`);
  if (!Number.isFinite(todayMs) || !Number.isFinite(targetMs)) return null;
  const diffDays = Math.round((targetMs - todayMs) / MS_PER_DAY);
  return diffDays >= 0 ? diffDays : null;
}

function inferLessonIdFromItemId(itemId: string, fallbackLessonId: number): number {
  const kcMatch = /^kc-l(\d+)-/i.exec(itemId);
  if (kcMatch) return Number(kcMatch[1]);
  return fallbackLessonId;
}

function inferModuleIdFromItemId(courseId: CourseId, itemId: string): string | undefined {
  if (!isMathCourseId(courseId)) return undefined;
  const prefix = getMathCourseRegistryEntry(courseId).idPrefix;
  const m = new RegExp(`^(${prefix}-m\\d+)`, 'i').exec(itemId);
  return m ? m[1] : undefined;
}

/**
 * Generates live FSRS-6 spaced-review block specs for a course, tightening target retention
 * automatically when `targetFinishDate` is within 14 days.
 */
export function buildFsrsPlannerReviewBlocks(params: {
  courseId: CourseId;
  deck: FsrsDeck;
  todayKey: string;
  targetFinishDate?: string;
  fallbackLessonId?: number;
  nowMs?: number;
  horizonDays?: number;
  maxBlocks?: number;
}): FsrsPlannedReviewBlockSpec[] {
  const {
    courseId,
    deck,
    todayKey,
    targetFinishDate,
    fallbackLessonId = 1,
    nowMs = Date.now(),
    horizonDays = 14,
    maxBlocks = 4,
  } = params;

  const daysUntilTarget = computeDaysUntilDateKey(todayKey, targetFinishDate);
  const targetRetention = computeExamAwareRetention(daysUntilTarget);
  const targetRetentionPct = Math.round(targetRetention * 100);

  type BucketItem = { itemId: string; recallPct: number; effectiveDueMs: number };
  const buckets = new Map<number, BucketItem[]>();

  for (const [cardKey, card] of Object.entries(deck)) {
    const parsed = parseFsrsCardKey(cardKey);
    if (!parsed || parsed.courseId !== courseId || card.st === 4) continue;

    // Re-evaluate due date under exam-aware target retention
    const intervalDays = computeIntervalDays(card.s, targetRetention);
    const effectiveDueMs = Math.min(card.due, Math.round(card.last + intervalDays * MS_PER_DAY));
    const rawOffsetDays = Math.floor((effectiveDueMs - nowMs) / MS_PER_DAY);
    const offsetDays = Math.max(0, rawOffsetDays);
    if (offsetDays > horizonDays) continue;

    const recallPct = Math.round(getCardRetrievability(card, nowMs) * 100);
    const list = buckets.get(offsetDays) ?? [];
    list.push({ itemId: parsed.itemId, recallPct, effectiveDueMs });
    buckets.set(offsetDays, list);
  }

  const sortedOffsets = Array.from(buckets.keys())
    .sort((a, b) => a - b)
    .slice(0, maxBlocks);

  return sortedOffsets.map((offsetDays) => {
    const items = buckets.get(offsetDays)!;
    items.sort((a, b) => a.recallPct - b.recallPct);
    const weakest = items[0];
    const avgRecallPct = Math.round(
      items.reduce((sum, i) => sum + i.recallPct, 0) / items.length
    );
    const durationMinutes = Math.min(25, Math.max(10, items.length * 3));
    const examBoostSuffix =
      daysUntilTarget !== null && targetRetention > 0.9
        ? ` · exam boost R=${targetRetentionPct}% (${daysUntilTarget}d left)`
        : ` · FSRS-6 forgetting curve`;

    return {
      courseId,
      offsetDays,
      cardCount: items.length,
      avgRecallPct,
      targetRetentionPct,
      daysUntilTarget,
      primaryLessonId: inferLessonIdFromItemId(weakest.itemId, fallbackLessonId),
      primaryModuleId: inferModuleIdFromItemId(courseId, weakest.itemId),
      title: `FSRS Review: ${items.length} ${items.length === 1 ? 'memory' : 'memories'} (${avgRecallPct}% recall)`,
      subtitle: `${offsetDays === 0 ? 'Due today' : `Due in ${offsetDays}d`}${examBoostSuffix}`,
      durationMinutes,
    };
  });
}
