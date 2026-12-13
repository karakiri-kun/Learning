import type { CourseId } from '../../types/course.ts';
import type {
  FsrsCourseHealthSummary,
  FsrsDeck,
  FsrsDeckSummary,
  FsrsReviewQueueItem,
} from '../../types/fsrs.ts';
import { IEEE754_MODULES } from '../../data/courses/ieee754/index.ts';
import { LINALG_MODULES } from '../../data/courses/linalg/index.ts';
import { PROBABILITY_MODULES } from '../../data/courses/probability/index.ts';
import { SIGNALS_MODULES } from '../../data/courses/signals/index.ts';
import { formatFsrsStatusLabel, getCardRetrievability, MS_PER_DAY } from './fsrsEngine.ts';
import { parseFsrsCardKey } from './fsrsGradeMapper.ts';

interface ResolvedItemMeta {
  title: string;
  subtitle: string;
  moduleId?: string;
  lessonId?: number;
}

let cachedMathIndex: Map<string, ResolvedItemMeta> | null = null;

function getMathItemIndex(): Map<string, ResolvedItemMeta> {
  if (cachedMathIndex) return cachedMathIndex;
  const map = new Map<string, ResolvedItemMeta>();
  const indexCourse = (
    courseId: Exclude<CourseId, 'rust'>,
    modules: typeof PROBABILITY_MODULES
  ) => {
    for (const mod of modules) {
      for (const prob of mod.problems) {
        map.set(`${courseId}:${prob.id}`, {
          title: prob.title,
          subtitle: `M${mod.number} · ${mod.shortTitle}`,
          moduleId: mod.id,
        });
      }
      for (const trap of mod.traps) {
        map.set(`${courseId}:${trap.id}`, {
          title: trap.title,
          subtitle: `M${mod.number} Trap · ${mod.shortTitle}`,
          moduleId: mod.id,
        });
      }
    }
  };
  indexCourse('probability', PROBABILITY_MODULES);
  indexCourse('signals-systems', SIGNALS_MODULES);
  indexCourse('linear-algebra', LINALG_MODULES);
  indexCourse('ieee754', IEEE754_MODULES);
  cachedMathIndex = map;
  return map;
}

function resolveCardMeta(courseId: CourseId, itemId: string): ResolvedItemMeta {
  if (courseId !== 'rust') {
    const found = getMathItemIndex().get(`${courseId}:${itemId}`);
    if (found) return found;
  }
  const kcMatch = /^kc-l(\d+)-(\d+)$/i.exec(itemId);
  if (kcMatch) {
    const lessonId = Number(kcMatch[1]);
    const subIdx = kcMatch[2];
    return {
      title: `Lesson ${lessonId} · Micro-Skill ${lessonId}.${subIdx}`,
      subtitle: courseId === 'ieee754' ? 'IEEE 754-2019 KC' : 'Rust Mastery KC',
      lessonId,
    };
  }
  if (courseId !== 'rust') {
    return {
      title: itemId,
      subtitle:
        courseId === 'probability'
          ? 'Probability Custom'
          : courseId === 'signals-systems'
            ? 'Signals Custom'
            : courseId === 'linear-algebra'
              ? 'Linear Algebra Review'
              : 'IEEE 754 Review',
    };
  }
  return {
    title: itemId,
    subtitle: 'Rust Review',
  };
}

/**
 * Builds a prioritized cross-course retention queue and per-course memory health summary.
 * Due items come first (sorted by lowest retrievability), followed by soonest-fading items.
 */
export function buildFsrsDeckSummary(
  deck: FsrsDeck,
  nowMs: number,
  options?: { maxQueueItems?: number; visibleCourseIds?: ReadonlySet<CourseId> }
): FsrsDeckSummary {
  const maxQueueItems = options?.maxQueueItems ?? 8;
  const visible = options?.visibleCourseIds;
  const items: FsrsReviewQueueItem[] = [];
  const courseBuckets = new Map<CourseId, { tracked: number; due: number; rSum: number }>();

  for (const [cardKey, card] of Object.entries(deck)) {
    const parsed = parseFsrsCardKey(cardKey);
    if (!parsed) continue;
    if (visible && !visible.has(parsed.courseId)) continue;

    const r = getCardRetrievability(card, nowMs);
    const retrievabilityPct = Math.round(r * 100);
    const isDue = card.due <= nowMs;
    const overdueDays = isDue ? (nowMs - card.due) / MS_PER_DAY : 0;
    const meta = resolveCardMeta(parsed.courseId, parsed.itemId);

    const bucket = courseBuckets.get(parsed.courseId) ?? { tracked: 0, due: 0, rSum: 0 };
    bucket.tracked += 1;
    if (isDue) bucket.due += 1;
    bucket.rSum += retrievabilityPct;
    courseBuckets.set(parsed.courseId, bucket);

    items.push({
      cardKey,
      courseId: parsed.courseId,
      itemId: parsed.itemId,
      title: meta.title,
      subtitle: meta.subtitle,
      moduleId: meta.moduleId,
      lessonId: meta.lessonId,
      card,
      retrievability: r,
      retrievabilityPct,
      isDue,
      overdueDays,
      statusLabel: formatFsrsStatusLabel(card, nowMs),
    });
  }

  items.sort((a, b) => {
    if (a.isDue !== b.isDue) return a.isDue ? -1 : 1;
    if (a.isDue && b.isDue) return a.retrievability - b.retrievability;
    return a.card.due - b.card.due;
  });

  const byCourse: Partial<Record<CourseId, FsrsCourseHealthSummary>> = {};
  let totalTracked = 0;
  let totalDue = 0;
  let totalRSum = 0;

  for (const [courseId, b] of courseBuckets.entries()) {
    totalTracked += b.tracked;
    totalDue += b.due;
    totalRSum += b.rSum;
    byCourse[courseId] = {
      courseId,
      trackedCount: b.tracked,
      dueCount: b.due,
      avgRetrievabilityPct: b.tracked > 0 ? Math.round(b.rSum / b.tracked) : 100,
    };
  }

  return {
    totalTracked,
    totalDue,
    avgRetrievabilityPct: totalTracked > 0 ? Math.round(totalRSum / totalTracked) : 100,
    byCourse,
    queue: items.slice(0, maxQueueItems),
  };
}
