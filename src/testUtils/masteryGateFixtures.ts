import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import { MASTERY_PREDICT_BANK } from '../data/masteryBank.ts';
import { pickCuratedOfflineDrill } from '../data/mastery/camp/campCuratedCodingDrills.ts';
import {
  buildCumulativeLessonRange,
  recordCompletedSprint,
  recordDrillPassOutcome,
  recordMasteryOutcome,
  recordTaskCompletionEvidence,
} from '../utils/masteryEngine.ts';
import type { StorageLike } from '../utils/migration/migrationMapper.ts';
import type { MasteryStats } from '../types/workbench.ts';
import { createMemoryStorage } from './mockStorage.ts';

export function createJsonMemoryStorage(initial: Record<string, unknown> = {}): StorageLike & {
  dump: () => Record<string, unknown>;
} {
  const base = createMemoryStorage();
  const keys = new Set<string>();
  for (const [k, v] of Object.entries(initial)) {
    base.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
    keys.add(k);
  }
  return {
    getItem(key: string) {
      return base.getItem(key);
    },
    setItem(key: string, value: string) {
      base.setItem(key, value);
      keys.add(key);
    },
    removeItem(key: string) {
      base.removeItem(key);
      keys.delete(key);
    },
    dump() {
      const out: Record<string, unknown> = {};
      for (const k of keys) {
        const v = base.getItem(k);
        if (v === null) continue;
        try {
          out[k] = JSON.parse(v);
        } catch {
          out[k] = v;
        }
      }
      return out;
    },
  };
}

/**
 * Helper: cleanly satisfies Stage A (guided rustc steps) + Stage B (Lesson K deep mastery)
 * using ONLY offline self-contained curated Predict questions (`lessons <= K`) and curated offline drills!
 */
export function passLessonStageAAndB(
  lessonId: number,
  state: { completedTaskIds: string[]; stats: MasteryStats },
  now: number
): { completedTaskIds: string[]; stats: MasteryStats } {
  const lesson = DEFAULT_LESSONS.find((l) => l.id === lessonId)!;
  let stats = state.stats;
  const completedTaskIds = [...state.completedTaskIds];

  // Stage A: all guided steps verified by rustc at current revision
  for (const task of lesson.miniTasks) {
    if (!completedTaskIds.includes(task.id)) completedTaskIds.push(task.id);
    stats = recordTaskCompletionEvidence(
      stats,
      task.id,
      {
        independence: 'independent',
        attempts: 1,
        hintsUsed: 0,
        completedAt: now,
        verifiedRevision: 2,
      },
      lessonId
    );
  }

  // Stage B1 & B2: pass all self-contained curated Predict-rustc questions for this lesson (no future lesson leakage!)
  const selfContainedQs = MASTERY_PREDICT_BANK.filter(
    (q) => q.lessons.includes(lessonId) && q.lessons.every((id) => id <= lessonId)
  );
  if (selfContainedQs.length < 2) {
    throw new Error(
      `Expected Lesson ${lessonId} to have >= 2 self-contained curated Predict questions, found ${selfContainedQs.length}`
    );
  }
  for (const q of selfContainedQs) {
    stats = recordMasteryOutcome(stats, q, true, now, { modality: 'predict' });
  }

  // Stage B3: pass >= 1 offline curated rustc-verified coding drill for Lesson K (single-lesson scope)
  const offlineDrill = pickCuratedOfflineDrill({
    lessonIds: [lessonId],
    skillFocus: lesson.primarySkill,
  });
  const drillRes = recordDrillPassOutcome(
    stats,
    {
      mode: offlineDrill.mode,
      title: offlineDrill.title,
      starterCode: offlineDrill.starterCode,
      lessonIds: [lessonId],
      difficulty: 'edge-case',
      skillFocus: lesson.primarySkill,
    },
    now
  );
  stats = drillRes.stats;

  return { completedTaskIds, stats };
}

/**
 * Helper: satisfies Stage C (Combined 1..K Synthesis) via a qualifying Combined 1..K Sprint
 * (>= 85%, >= 4 rounds) + Combined 1..K Curated Offline Coding Drill uniting Lesson K with earlier lessons.
 */
export function passLessonStageC(
  lessonId: number,
  state: { completedTaskIds: string[]; stats: MasteryStats },
  now: number
): { completedTaskIds: string[]; stats: MasteryStats } {
  const range = buildCumulativeLessonRange(lessonId);
  let stats = recordCompletedSprint(
    state.stats,
    {
      totalCount: 5,
      correctCount: 5,
      accuracyPct: 100,
      totalElapsedSec: 90,
      avgSecondsPerRound: 18,
      gradeLabel: 'Spec Fluent',
      missedQuestionIds: [],
      missedProperties: [],
    },
    {
      lessonIds: range,
      source: 'sprint',
      now,
    }
  );

  const combinedOffline = pickCuratedOfflineDrill({
    lessonIds: range,
    skillFocus: 'auto',
  });
  const combinedDrill = recordDrillPassOutcome(
    stats,
    {
      mode: combinedOffline.mode,
      title: combinedOffline.title,
      starterCode: combinedOffline.starterCode,
      lessonIds: range,
      difficulty: 'edge-case',
      skillFocus: 'auto',
    },
    now + 1000
  );
  stats = combinedDrill.stats;

  return { completedTaskIds: state.completedTaskIds, stats };
}
