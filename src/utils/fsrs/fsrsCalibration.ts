import type { MathCourseId, MathCourseProgress } from '../../types/course.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import { getMathCourseSpec, MATH_COURSE_IDS } from '../../data/courses/mathCourses.ts';
import { evaluateMathItemHealth, getMathItemMetaIndex } from './mathItemHealth.ts';

export type CalibrationQuadrant =
  | 'illusion'
  | 'calibrated-solid'
  | 'underconfident'
  | 'known-weak';

export interface CalibrationItemRecord {
  courseId: MathCourseId;
  moduleId: string;
  itemId: string;
  title: string;
  subtitle: string;
  quadrant: CalibrationQuadrant;
  confidence: 'guessed' | 'shaky' | 'solid';
  retrievabilityPct: number;
  difficulty: number;
  lapses: number;
  reason: string;
}

export interface CalibrationMatrixSummary {
  totalRated: number;
  calibrationScorePct: number;
  counts: Record<CalibrationQuadrant, number>;
  illusionItems: CalibrationItemRecord[];
  knownWeakItems: CalibrationItemRecord[];
  underconfidentItems: CalibrationItemRecord[];
}

export function computeCalibrationMatrix(params: {
  deck: FsrsDeck;
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  probabilityProgress?: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
  linalgProgress?: MathCourseProgress;
  ieee754Progress?: MathCourseProgress;
  nowMs?: number;
}): CalibrationMatrixSummary {
  const {
    deck,
    mathProgressByCourse,
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    ieee754Progress,
    nowMs = Date.now(),
  } = params;
  const metaMap = getMathItemMetaIndex();

  const progressByCourse: Partial<Record<MathCourseId, MathCourseProgress>> = {
    ...mathProgressByCourse,
    ...(probabilityProgress && !mathProgressByCourse?.probability
      ? { probability: probabilityProgress }
      : {}),
    ...(signalsProgress && !mathProgressByCourse?.['signals-systems']
      ? { 'signals-systems': signalsProgress }
      : {}),
    ...(linalgProgress && !mathProgressByCourse?.['linear-algebra']
      ? { 'linear-algebra': linalgProgress }
      : {}),
    ...(ieee754Progress && !mathProgressByCourse?.ieee754
      ? { ieee754: ieee754Progress }
      : {}),
  };

  const counts: Record<CalibrationQuadrant, number> = {
    illusion: 0,
    'calibrated-solid': 0,
    underconfident: 0,
    'known-weak': 0,
  };
  const illusionItems: CalibrationItemRecord[] = [];
  const knownWeakItems: CalibrationItemRecord[] = [];
  const underconfidentItems: CalibrationItemRecord[] = [];

  const inspectCourse = (
    courseId: MathCourseId,
    progress?: MathCourseProgress
  ) => {
    if (!progress?.confidenceByItemId) return;
    const courseTitle = getMathCourseSpec(courseId).title;
    for (const [itemId, confidence] of Object.entries(progress.confidenceByItemId)) {
      const h = evaluateMathItemHealth({
        courseId,
        itemId,
        deck,
        progress,
        nowMs,
        defaultRetrievabilityWhenMissing: 0.9,
      });
      const r = h.retrievability;
      const retrievabilityPct = h.retrievabilityPct;
      const difficulty = h.difficulty;
      const lapses = h.lapses;
      const tier = h.tier;
      const attempts = Math.max(1, h.attempts);
      const meta = metaMap.get(`${courseId}:${itemId}`) ?? {
        title: itemId,
        subtitle: courseTitle,
        moduleId: progress.activeModuleId,
      };

      const objectivelyWeak = h.isObjectivelyWeak;

      let quadrant: CalibrationQuadrant;
      let reason: string;
      if (confidence === 'solid') {
        if (objectivelyWeak) {
          quadrant = 'illusion';
          reason =
            lapses > 0
              ? `Rated Solid, but lapsed ${lapses}x`
              : tier === 'assisted'
                ? 'Rated Solid, but solved with hints'
                : r < 0.78
                  ? `Rated Solid, but recall faded to ${retrievabilityPct}%`
                  : `Rated Solid after ${attempts} attempts`;
        } else {
          quadrant = 'calibrated-solid';
          reason = 'Verified cold & strong recall';
        }
      } else {
        if (!objectivelyWeak && tier === 'verified' && attempts <= 1 && r >= 0.85) {
          quadrant = 'underconfident';
          reason = `Rated ${confidence}, yet aced cold on 1st try`;
        } else {
          quadrant = 'known-weak';
          reason = `Honest ${confidence} rating (${retrievabilityPct}% recall)`;
        }
      }

      counts[quadrant] += 1;
      const rec: CalibrationItemRecord = {
        courseId,
        moduleId: meta.moduleId,
        itemId,
        title: meta.title,
        subtitle: meta.subtitle,
        quadrant,
        confidence,
        retrievabilityPct,
        difficulty,
        lapses,
        reason,
      };
      if (quadrant === 'illusion') illusionItems.push(rec);
      else if (quadrant === 'known-weak') knownWeakItems.push(rec);
      else if (quadrant === 'underconfident') underconfidentItems.push(rec);
    }
  };

  for (const courseId of MATH_COURSE_IDS) {
    inspectCourse(courseId, progressByCourse[courseId]);
  }

  illusionItems.sort((a, b) => a.retrievabilityPct - b.retrievabilityPct || b.lapses - a.lapses);
  knownWeakItems.sort((a, b) => a.retrievabilityPct - b.retrievabilityPct);

  const totalRated =
    counts.illusion + counts['calibrated-solid'] + counts.underconfident + counts['known-weak'];
  const accurateCount = counts['calibrated-solid'] + counts['known-weak'];
  const calibrationScorePct =
    totalRated > 0 ? Math.round((accurateCount / totalRated) * 100) : 100;

  return {
    totalRated,
    calibrationScorePct,
    counts,
    illusionItems,
    knownWeakItems,
    underconfidentItems,
  };
}
