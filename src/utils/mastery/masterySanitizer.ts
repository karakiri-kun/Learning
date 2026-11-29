import type {
  DrillSkillFocus,
  MasteryEvidenceModality,
  MasteryStats,
  MissedQuestionProgress,
  SkillMasteryEntry,
  SkillOutcomeSample,
  TaskIndependenceLevel,
  TaskMasteryEvidence,
} from '../../types/workbench.ts';
import {
  DEFAULT_MASTERY_STATS,
  MISSED_CLEARANCE_TARGET,
  RECENT_OUTCOMES_WINDOW,
  VALID_SKILL_FOCUS_KEYS,
} from './masteryModel.ts';

const VALID_INDEPENDENCE = new Set<TaskIndependenceLevel>([
  'independent',
  'hint-assisted',
  'manual',
]);
const VALID_MODALITIES = new Set<MasteryEvidenceModality>([
  'predict',
  'sprint',
  'fix-bug',
  'scratch-challenge',
  'task-independent',
  'task-assisted',
]);

function sanitizeUniqueIdTail(raw: unknown, maxLen: number, maxCount: number): string[] {
  if (!Array.isArray(raw)) return [];
  return [
    ...new Set(
      raw
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .map((id) => id.trim().slice(0, maxLen))
    ),
  ].slice(-maxCount);
}

/**
 * Validates, clamps, and sanitizes an untrusted MasteryStats object from localStorage or an imported backup.
 * Guarantees `totalCorrect <= totalAnswered`, `skill.correct <= skill.answered`, and bounded arrays.
 * Fully backwards-compatible with v1 MasteryStats objects that omit newer optional fields.
 */
export function sanitizeMasteryStats(raw: unknown): MasteryStats {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return DEFAULT_MASTERY_STATS;
  }
  const obj = raw as Record<string, unknown>;
  const clampInt = (val: unknown, max: number) =>
    typeof val === 'number' && Number.isFinite(val)
      ? Math.max(0, Math.min(max, Math.floor(val)))
      : 0;
  const clampTs = (val: unknown): number | undefined =>
    typeof val === 'number' && Number.isFinite(val) && val > 0 ? Math.floor(val) : undefined;

  const totalAnswered = clampInt(obj.totalAnswered, 10_000);
  const totalCorrect = Math.min(totalAnswered, clampInt(obj.totalCorrect, 10_000));
  const missedQuestionIds = sanitizeUniqueIdTail(obj.missedQuestionIds, 64, 40);

  const bySkill: Record<string, SkillMasteryEntry> = {};
  if (obj.bySkill && typeof obj.bySkill === 'object' && !Array.isArray(obj.bySkill)) {
    for (const [key, entry] of Object.entries(obj.bySkill as Record<string, unknown>)) {
      if (
        !VALID_SKILL_FOCUS_KEYS.has(key as Exclude<DrillSkillFocus, 'auto'>) ||
        !entry ||
        typeof entry !== 'object' ||
        Array.isArray(entry)
      ) {
        continue;
      }
      const rec = entry as Record<string, unknown>;
      const answered = clampInt(rec.answered, 10_000);
      const correct = Math.min(answered, clampInt(rec.correct, 10_000));
      if (answered > 0) {
        const cleanEntry: SkillMasteryEntry = { answered, correct };
        if (Array.isArray(rec.recentOutcomes)) {
          const outcomes = rec.recentOutcomes
            .filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
            .map((n) => (n > 0 ? 1 : 0))
            .slice(-RECENT_OUTCOMES_WINDOW);
          if (outcomes.length > 0) cleanEntry.recentOutcomes = outcomes;
        }
        if (Array.isArray(rec.recentSamples)) {
          const samples: SkillOutcomeSample[] = [];
          for (const rawSample of rec.recentSamples.slice(-RECENT_OUTCOMES_WINDOW)) {
            if (!rawSample || typeof rawSample !== 'object' || Array.isArray(rawSample)) {
              continue;
            }
            const s = rawSample as Record<string, unknown>;
            const ok: 0 | 1 = typeof s.ok === 'number' && s.ok > 0 ? 1 : 0;
            const rawW = typeof s.w === 'number' && Number.isFinite(s.w) ? s.w : 1.0;
            const w = Math.round(Math.max(0.1, Math.min(2.5, rawW)) * 100) / 100;
            const itemId =
              typeof s.itemId === 'string' && s.itemId.trim().length > 0
                ? s.itemId.trim().slice(0, 120)
                : undefined;
            const modality =
              typeof s.modality === 'string' &&
              VALID_MODALITIES.has(s.modality as MasteryEvidenceModality)
                ? (s.modality as MasteryEvidenceModality)
                : undefined;
            samples.push({
              ok,
              w,
              ...(itemId ? { itemId } : {}),
              ...(modality ? { modality } : {}),
            });
          }
          if (samples.length > 0) cleanEntry.recentSamples = samples;
        }
        const distinct = sanitizeUniqueIdTail(rec.distinctPassedIds, 120, 60);
        if (distinct.length > 0) cleanEntry.distinctPassedIds = distinct;
        const lastPracticedAt = clampTs(rec.lastPracticedAt);
        if (lastPracticedAt !== undefined) cleanEntry.lastPracticedAt = lastPracticedAt;
        const drillsPassed = clampInt(rec.drillsPassed, 1_000);
        if (drillsPassed > 0) cleanEntry.drillsPassed = drillsPassed;
        const independentTasksPassed = clampInt(rec.independentTasksPassed, 200);
        if (independentTasksPassed > 0) cleanEntry.independentTasksPassed = independentTasksPassed;
        const assistedTasksPassed = clampInt(rec.assistedTasksPassed, 200);
        if (assistedTasksPassed > 0) cleanEntry.assistedTasksPassed = assistedTasksPassed;
        bySkill[key] = cleanEntry;
      }
    }
  }

  const missedSet = new Set(missedQuestionIds);
  const missedProgress: Record<string, MissedQuestionProgress> = {};
  if (
    obj.missedProgress &&
    typeof obj.missedProgress === 'object' &&
    !Array.isArray(obj.missedProgress)
  ) {
    for (const [qId, rawProg] of Object.entries(obj.missedProgress as Record<string, unknown>)) {
      if (!missedSet.has(qId) || !rawProg || typeof rawProg !== 'object' || Array.isArray(rawProg)) {
        continue;
      }
      const rec = rawProg as Record<string, unknown>;
      missedProgress[qId] = {
        consecutiveCorrect: clampInt(rec.consecutiveCorrect, MISSED_CLEARANCE_TARGET),
        nextReviewAt: clampTs(rec.nextReviewAt) ?? 0,
        lastMissedAt: clampTs(rec.lastMissedAt) ?? 0,
      };
    }
  }

  const seenQuestionIds = sanitizeUniqueIdTail(obj.seenQuestionIds, 64, 80);
  const passedQuestionIds = sanitizeUniqueIdTail(obj.passedQuestionIds, 64, 100);
  const solvedDrillIds = sanitizeUniqueIdTail(obj.solvedDrillIds, 120, 100);

  const taskMastery: Record<string, TaskMasteryEvidence> = {};
  if (obj.taskMastery && typeof obj.taskMastery === 'object' && !Array.isArray(obj.taskMastery)) {
    for (const [taskId, rawEv] of Object.entries(obj.taskMastery as Record<string, unknown>)) {
      if (!taskId.trim() || !rawEv || typeof rawEv !== 'object' || Array.isArray(rawEv)) {
        continue;
      }
      const rec = rawEv as Record<string, unknown>;
      const independence = VALID_INDEPENDENCE.has(rec.independence as TaskIndependenceLevel)
        ? (rec.independence as TaskIndependenceLevel)
        : 'manual';
      const verifiedRevision = clampInt(rec.verifiedRevision, 100);
      taskMastery[taskId.trim().slice(0, 48)] = {
        independence,
        attempts: clampInt(rec.attempts, 500),
        hintsUsed: clampInt(rec.hintsUsed, 50),
        completedAt: clampTs(rec.completedAt) ?? 0,
        ...(verifiedRevision > 0 ? { verifiedRevision } : {}),
      };
    }
  }

  const bestSprintPct =
    typeof obj.bestSprintPct === 'number' && Number.isFinite(obj.bestSprintPct)
      ? Math.max(0, Math.min(100, Math.round(obj.bestSprintPct)))
      : null;

  const sprintsCompleted = clampInt(obj.sprintsCompleted, 10_000);

  return {
    totalAnswered,
    totalCorrect,
    missedQuestionIds,
    bySkill,
    bestSprintPct,
    sprintsCompleted,
    missedProgress,
    seenQuestionIds,
    passedQuestionIds,
    solvedDrillIds,
    taskMastery,
  };
}
