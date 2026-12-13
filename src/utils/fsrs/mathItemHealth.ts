/**
 * Single Source of Truth for Math Item Health Heuristics & Metadata Index.
 *
 * Shared by `fsrsCalibration.ts`, `fsrsCribSheet.ts`, `fsrsQueueBuilder.ts`, and
 * `surgicalDrillEngine.ts` so Illusion-of-Competence, Fading-Recall, and Hard-Item
 * thresholds never drift across diagnostics, crib sheets, and review queues.
 */
import { getMathCourseSpec, MATH_COURSE_IDS } from '../../data/courses/mathCourses.ts';
import type {
  MathConfidenceRating,
  MathCourseId,
  MathCourseProgress,
  MathMasteryTier,
} from '../../types/course.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import { getCardRetrievability } from './fsrsEngine.ts';
import { makeFsrsCardKey } from './fsrsGradeMapper.ts';

export const FADING_RETENTION_THRESHOLD = 0.85;
export const ILLUSION_RETENTION_THRESHOLD = 0.78;
export const HARD_DIFFICULTY_THRESHOLD = 7.0;
export const ILLUSION_DIFFICULTY_THRESHOLD = 7.2;

export interface MathItemMetaEntry {
  readonly title: string;
  readonly subtitle: string;
  readonly moduleId: string;
}

export interface MathItemHealthSnapshot {
  readonly card?: FsrsDeck[string];
  readonly retrievability: number;
  readonly retrievabilityPct: number;
  readonly difficulty: number;
  readonly lapses: number;
  readonly tier?: MathMasteryTier;
  readonly confidence?: MathConfidenceRating;
  readonly attempts: number;
  readonly isFading: boolean;
  readonly isHard: boolean;
  readonly isAssisted: boolean;
  readonly isShaky: boolean;
  readonly isObjectivelyWeak: boolean;
  readonly isIllusion: boolean;
  readonly isDue: boolean;
}

let cachedMetaIndex: ReadonlyMap<string, MathItemMetaEntry> | null = null;

export function getMathItemMetaIndex(): ReadonlyMap<string, MathItemMetaEntry> {
  if (cachedMetaIndex) return cachedMetaIndex;
  const map = new Map<string, MathItemMetaEntry>();
  for (const courseId of MATH_COURSE_IDS) {
    const spec = getMathCourseSpec(courseId);
    for (const mod of spec.modules) {
      for (const p of mod.problems) {
        map.set(`${courseId}:${p.id}`, {
          title: p.title,
          subtitle: `M${mod.number} · ${mod.shortTitle}`,
          moduleId: mod.id,
        });
      }
      for (const t of mod.traps) {
        map.set(`${courseId}:${t.id}`, {
          title: t.title,
          subtitle: `M${mod.number} Trap · ${mod.shortTitle}`,
          moduleId: mod.id,
        });
      }
    }
  }
  cachedMetaIndex = map;
  return map;
}

export function evaluateMathItemHealth(params: {
  courseId: MathCourseId;
  itemId: string;
  deck: FsrsDeck;
  progress?: MathCourseProgress;
  nowMs?: number;
  defaultRetrievabilityWhenMissing?: number;
}): MathItemHealthSnapshot {
  const {
    courseId,
    itemId,
    deck,
    progress,
    nowMs = Date.now(),
    defaultRetrievabilityWhenMissing = 1,
  } = params;
  const card = deck[makeFsrsCardKey(courseId, itemId)];
  const retrievability = card
    ? getCardRetrievability(card, nowMs)
    : defaultRetrievabilityWhenMissing;
  const retrievabilityPct = Math.round(retrievability * 100);
  const difficulty = card?.d ?? 5.0;
  const lapses = card?.l ?? 0;
  const tier = progress?.masteryTierByItemId?.[itemId];
  const confidence = progress?.confidenceByItemId?.[itemId];
  const attempts = progress?.attemptsByItemId?.[itemId] ?? 0;

  const isFading = Boolean(card && retrievability < FADING_RETENTION_THRESHOLD);
  const isHard = Boolean(card && difficulty > HARD_DIFFICULTY_THRESHOLD);
  const isAssisted = tier === 'assisted';
  const isShaky = confidence === 'guessed' || confidence === 'shaky';
  const isObjectivelyWeak =
    lapses > 0 ||
    isAssisted ||
    attempts >= 3 ||
    retrievability < ILLUSION_RETENTION_THRESHOLD ||
    difficulty > ILLUSION_DIFFICULTY_THRESHOLD;
  const isIllusion = confidence === 'solid' && isObjectivelyWeak;
  const isDue = Boolean(card && card.due <= nowMs);

  return {
    card,
    retrievability,
    retrievabilityPct,
    difficulty,
    lapses,
    tier,
    confidence,
    attempts,
    isFading,
    isHard,
    isAssisted,
    isShaky,
    isObjectivelyWeak,
    isIllusion,
    isDue,
  };
}
