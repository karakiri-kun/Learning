import type { CourseId, MathCourseProgress } from '../../types/course.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import { PROBABILITY_MODULES } from '../../data/courses/probability/index.ts';
import { SIGNALS_MODULES } from '../../data/courses/signals/index.ts';
import { getCardRetrievability } from './fsrsEngine.ts';
import { makeFsrsCardKey } from './fsrsGradeMapper.ts';

export type CalibrationQuadrant =
  | 'illusion'
  | 'calibrated-solid'
  | 'underconfident'
  | 'known-weak';

export interface CalibrationItemRecord {
  courseId: 'probability' | 'signals-systems';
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

function buildMathMetaMap(): Map<string, { title: string; subtitle: string; moduleId: string }> {
  const map = new Map<string, { title: string; subtitle: string; moduleId: string }>();
  const add = (courseId: string, mods: typeof PROBABILITY_MODULES) => {
    for (const mod of mods) {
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
  };
  add('probability', PROBABILITY_MODULES);
  add('signals-systems', SIGNALS_MODULES);
  return map;
}

/**
 * Cross-references self-rated confidence (`guessed`/`shaky`/`solid`) against objective
 * performance (FSRS lapses, retrievability, verified vs. assisted, attempts) to flag
 * Illusion of Competence vs. Underconfidence.
 */
export function computeCalibrationMatrix(params: {
  deck: FsrsDeck;
  probabilityProgress?: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
  nowMs?: number;
}): CalibrationMatrixSummary {
  const { deck, probabilityProgress, signalsProgress, nowMs = Date.now() } = params;
  const metaMap = buildMathMetaMap();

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
    courseId: 'probability' | 'signals-systems',
    progress?: MathCourseProgress
  ) => {
    if (!progress?.confidenceByItemId) return;
    for (const [itemId, confidence] of Object.entries(progress.confidenceByItemId)) {
      const card = deck[makeFsrsCardKey(courseId as CourseId, itemId)];
      const r = card ? getCardRetrievability(card, nowMs) : 0.9;
      const retrievabilityPct = Math.round(r * 100);
      const difficulty = card?.d ?? 5.0;
      const lapses = card?.l ?? 0;
      const tier = progress.masteryTierByItemId?.[itemId];
      const attempts = progress.attemptsByItemId[itemId] ?? 1;
      const meta = metaMap.get(`${courseId}:${itemId}`) ?? {
        title: itemId,
        subtitle: courseId === 'probability' ? 'Probability' : 'Signals',
        moduleId: progress.activeModuleId,
      };

      const objectivelyWeak =
        lapses > 0 || tier === 'assisted' || attempts >= 3 || r < 0.78 || difficulty > 7.2;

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

  inspectCourse('probability', probabilityProgress);
  inspectCourse('signals-systems', signalsProgress);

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
