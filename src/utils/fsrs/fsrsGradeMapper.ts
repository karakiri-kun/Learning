import { MATH_COURSE_IDS } from '../../data/courses/mathCourses.ts';
import type {
  CourseId,
  MathConfidenceRating,
  MathCourseId,
  MathCourseProgress,
  MathMasteryTier,
} from '../../types/course.ts';
import type { CompactFsrsCard, FsrsDeck, FsrsRating } from '../../types/fsrs.ts';
import type { MasteryStats } from '../../types/mastery.ts';
import { MS_PER_DAY } from './fsrsEngine.ts';

export function makeFsrsCardKey(courseId: CourseId, itemId: string): string {
  return `${courseId}:${itemId}`;
}

export function parseFsrsCardKey(cardKey: string): { courseId: CourseId; itemId: string } | null {
  const idx = cardKey.indexOf(':');
  if (idx <= 0 || idx >= cardKey.length - 1) return null;
  const courseId = cardKey.slice(0, idx) as CourseId;
  const itemId = cardKey.slice(idx + 1);
  return { courseId, itemId };
}

/**
 * Maps a Math problem/trap outcome into an implicit FSRS-6 rating (1..4) without
 * forcing the learner through manual Anki buttons.
 */
export function deriveMathFsrsRating(params: {
  passed: boolean;
  tier?: MathMasteryTier;
  confidence?: MathConfidenceRating;
  attempts?: number;
}): FsrsRating {
  if (!params.passed) return 1;
  if (params.tier === 'assisted' || params.confidence === 'guessed') return 2;
  if (params.confidence === 'solid' && (params.attempts ?? 1) <= 1) return 4;
  return 3;
}

/**
 * Maps a Rust/IEEE atomic KC or Predict-rustc outcome into an implicit FSRS-6 rating (1..4).
 */
export function deriveCodeFsrsRating(params: {
  passed: boolean;
  hintsUsed?: number;
  attempts?: number;
}): FsrsRating {
  if (!params.passed) return 1;
  if ((params.hintsUsed ?? 0) > 0) return 2;
  if ((params.attempts ?? 1) <= 1) return 4;
  return 3;
}

/**
 * Cold-start backfill: seeds an initial FSRS deck from existing Math & Rust progress
 * using staggered stability so returning learners never get hit with a 50-card backlog.
 */
export function backfillFsrsDeckFromProgress(
  existingDeck: FsrsDeck,
  params: {
    mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
    probability?: MathCourseProgress;
    signals?: MathCourseProgress;
    masteryStats?: MasteryStats;
  },
  nowMs: number
): FsrsDeck {
  let changed = false;
  const next: FsrsDeck = { ...existingDeck };

  const seedMathCourse = (courseId: CourseId, prog?: MathCourseProgress) => {
    if (!prog) return;
    const itemIds = [...new Set([...prog.completedProblemIds, ...prog.passedTrapIds])];
    itemIds.forEach((itemId, idx) => {
      const key = makeFsrsCardKey(courseId, itemId);
      if (next[key]) return;
      const tier = prog.masteryTierByItemId?.[itemId];
      const conf = prog.confidenceByItemId?.[itemId];
      // Stagger initial due dates so returning learners get a calm 3-5 card ramp
      const staggerDays = (idx % 5) * 0.45;
      let s = 3.0;
      let d = 5.2;
      let dueOffsetDays = 1.0 + staggerDays;
      if (tier === 'assisted' || conf === 'guessed') {
        s = 0.8;
        d = 6.8;
        dueOffsetDays = 0.25 + staggerDays * 0.5;
      } else if (conf === 'solid') {
        s = 9.0;
        d = 4.0;
        dueOffsetDays = 4.0 + staggerDays;
      } else if (conf === 'shaky') {
        s = 2.0;
        d = 6.0;
        dueOffsetDays = 0.75 + staggerDays;
      }
      const card: CompactFsrsCard = {
        s,
        d,
        last: Math.round(nowMs - 0.5 * MS_PER_DAY),
        due: Math.round(nowMs + dueOffsetDays * MS_PER_DAY),
        r: 1,
        l: 0,
        st: 2,
      };
      next[key] = card;
      changed = true;
    });
  };

  const resolvedByCourse: Partial<Record<MathCourseId, MathCourseProgress | undefined>> = {
    probability: params.mathProgressByCourse?.probability ?? params.probability,
    'signals-systems': params.mathProgressByCourse?.['signals-systems'] ?? params.signals,
    'linear-algebra': params.mathProgressByCourse?.['linear-algebra'],
    ieee754: params.mathProgressByCourse?.ieee754,
  };
  for (const courseId of MATH_COURSE_IDS) {
    seedMathCourse(courseId, resolvedByCourse[courseId]);
  }

  // Seed Rust / IEEE atomic micro-skills (42 KCs)
  const byMicro = params.masteryStats?.byMicroSkill;
  if (byMicro) {
    Object.entries(byMicro).forEach(([kcId, entry], idx) => {
      if (!entry || entry.answered <= 0) return;
      const courseId: CourseId =
        kcId.startsWith('kc-l11') ||
        kcId.startsWith('kc-l12') ||
        kcId.startsWith('kc-l13') ||
        kcId.startsWith('kc-l14')
          ? 'ieee754'
          : 'rust';
      const key = makeFsrsCardKey(courseId, kcId);
      if (next[key]) return;
      const acc = entry.correct / Math.max(1, entry.answered);
      const last = entry.lastPracticedAt ?? Math.round(nowMs - MS_PER_DAY);
      const s = acc >= 0.9 ? 8.0 : acc >= 0.7 ? 3.5 : 1.0;
      const d = acc >= 0.9 ? 4.2 : acc >= 0.7 ? 5.6 : 7.0;
      const staggerDays = (idx % 4) * 0.5;
      next[key] = {
        s,
        d,
        last,
        due: Math.round(last + (s + staggerDays) * MS_PER_DAY),
        r: Math.min(20, entry.answered),
        l: Math.max(0, entry.answered - entry.correct),
        st: 2,
      };
      changed = true;
    });
  }

  return changed ? next : existingDeck;
}
