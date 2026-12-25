import type {
  MasteryStats,
  MissedQuestionProgress,
  PlannerState,
  SkillMasteryEntry,
  SkillOutcomeSample,
  TaskIndependenceLevel,
  TaskMasteryEvidence,
} from '../types/workbench.ts';
import type { CampFrontierProgress } from './mastery/camp/campTypes.ts';
import { MISSED_CLEARANCE_TARGET } from './mastery/masteryModel.ts';

const INDEPENDENCE_RANK: Record<TaskIndependenceLevel, number> = {
  manual: 1,
  'hint-assisted': 2,
  independent: 3,
};

function mergeTaskMasteryEntry(
  cloudEntry: TaskMasteryEvidence | undefined,
  localEntry: TaskMasteryEvidence | undefined
): TaskMasteryEvidence | undefined {
  if (!cloudEntry) return localEntry;
  if (!localEntry) return cloudEntry;

  const cRank = INDEPENDENCE_RANK[cloudEntry.independence] ?? 0;
  const lRank = INDEPENDENCE_RANK[localEntry.independence] ?? 0;
  const cRev = cloudEntry.verifiedRevision ?? 0;
  const lRev = localEntry.verifiedRevision ?? 0;

  const winner =
    lRank > cRank
      ? localEntry
      : cRank > lRank
        ? cloudEntry
        : lRev > cRev
          ? localEntry
          : cRev > lRev
            ? cloudEntry
            : localEntry.completedAt >= cloudEntry.completedAt
              ? localEntry
              : cloudEntry;

  const maxRev = Math.max(cRev, lRev);
  return {
    independence: winner.independence,
    attempts: Math.max(cloudEntry.attempts ?? 0, localEntry.attempts ?? 0),
    hintsUsed:
      lRank === cRank
        ? Math.min(cloudEntry.hintsUsed ?? 0, localEntry.hintsUsed ?? 0)
        : winner.hintsUsed ?? 0,
    completedAt: Math.max(cloudEntry.completedAt ?? 0, localEntry.completedAt ?? 0),
    ...(maxRev > 0 ? { verifiedRevision: maxRev } : {}),
  };
}

export function mergeTaskMasteryMaps(
  cloudMap: Record<string, TaskMasteryEvidence> | undefined,
  localMap: Record<string, TaskMasteryEvidence> | undefined
): Record<string, TaskMasteryEvidence> {
  const keys = new Set([...Object.keys(cloudMap ?? {}), ...Object.keys(localMap ?? {})]);
  const merged: Record<string, TaskMasteryEvidence> = {};
  for (const key of keys) {
    const entry = mergeTaskMasteryEntry(cloudMap?.[key], localMap?.[key]);
    if (entry) merged[key] = entry;
  }
  return merged;
}

function mergeSampleWindows(
  primary: readonly SkillOutcomeSample[] | undefined,
  secondary: readonly SkillOutcomeSample[] | undefined
): SkillOutcomeSample[] | undefined {
  const p = primary ?? [];
  const s = secondary ?? [];
  if (p.length === 0 && s.length === 0) return undefined;
  if (p.length === 0) return s.slice(-10);
  if (s.length === 0) return p.slice(-10);

  const seenItemIds = new Set(p.map((x) => x.itemId).filter(Boolean));
  const extraPassed = s.filter(
    (x) => x.ok === 1 && typeof x.itemId === 'string' && x.itemId.length > 0 && !seenItemIds.has(x.itemId)
  );
  return [...extraPassed, ...p].slice(-10);
}

function mergeSkillEntry(
  cloudEntry: SkillMasteryEntry | undefined,
  localEntry: SkillMasteryEntry | undefined
): SkillMasteryEntry | undefined {
  if (!cloudEntry) return localEntry;
  if (!localEntry) return cloudEntry;

  const answered = Math.max(cloudEntry.answered ?? 0, localEntry.answered ?? 0);
  const correct = Math.min(answered, Math.max(cloudEntry.correct ?? 0, localEntry.correct ?? 0));
  const distinctPassedIds = [
    ...new Set([...(cloudEntry.distinctPassedIds ?? []), ...(localEntry.distinctPassedIds ?? [])]),
  ];

  const cTs = cloudEntry.lastPracticedAt ?? 0;
  const lTs = localEntry.lastPracticedAt ?? 0;
  const lastPracticedAt = Math.max(cTs, lTs);

  const localIsNewer =
    lTs > cTs ||
    (lTs === cTs && (localEntry.recentSamples?.length ?? 0) > (cloudEntry.recentSamples?.length ?? 0));

  const recentSamples = localIsNewer
    ? mergeSampleWindows(localEntry.recentSamples, cloudEntry.recentSamples)
    : mergeSampleWindows(cloudEntry.recentSamples, localEntry.recentSamples);

  const recentOutcomes = recentSamples
    ? recentSamples.map((s) => s.ok)
    : localIsNewer
      ? (localEntry.recentOutcomes ?? cloudEntry.recentOutcomes)?.slice(-10)
      : (cloudEntry.recentOutcomes ?? localEntry.recentOutcomes)?.slice(-10);

  return {
    answered,
    correct,
    ...(recentOutcomes ? { recentOutcomes } : {}),
    ...(recentSamples ? { recentSamples } : {}),
    ...(distinctPassedIds.length > 0 ? { distinctPassedIds } : {}),
    ...(lastPracticedAt > 0 ? { lastPracticedAt } : {}),
    drillsPassed: Math.max(cloudEntry.drillsPassed ?? 0, localEntry.drillsPassed ?? 0),
    independentTasksPassed: Math.max(
      cloudEntry.independentTasksPassed ?? 0,
      localEntry.independentTasksPassed ?? 0
    ),
    assistedTasksPassed: Math.max(
      cloudEntry.assistedTasksPassed ?? 0,
      localEntry.assistedTasksPassed ?? 0
    ),
  };
}

export function mergeSkillMasteryMaps(
  cloudMap: Record<string, SkillMasteryEntry> | undefined,
  localMap: Record<string, SkillMasteryEntry> | undefined
): Record<string, SkillMasteryEntry> {
  const keys = new Set([...Object.keys(cloudMap ?? {}), ...Object.keys(localMap ?? {})]);
  const merged: Record<string, SkillMasteryEntry> = {};
  for (const key of keys) {
    const entry = mergeSkillEntry(cloudMap?.[key], localMap?.[key]);
    if (entry) merged[key] = entry;
  }
  return merged;
}

function getLatestPracticeTimestamp(stats: MasteryStats): number {
  let latest = 0;
  for (const entry of Object.values(stats.bySkill ?? {})) {
    if ((entry.lastPracticedAt ?? 0) > latest) latest = entry.lastPracticedAt ?? 0;
  }
  for (const entry of Object.values(stats.byMicroSkill ?? {})) {
    if ((entry.lastPracticedAt ?? 0) > latest) latest = entry.lastPracticedAt ?? 0;
  }
  return latest;
}

/**
 * Merges missedQuestionIds and missedProgress monotonically while preventing
 * stale devices from resurrecting misses that the other device already cleared.
 */
export function mergeMissedState(
  cloudStats: MasteryStats,
  localStats: MasteryStats
): {
  missedQuestionIds: string[];
  missedProgress: Record<string, MissedQuestionProgress>;
} {
  const cMissed = new Set(cloudStats.missedQuestionIds ?? []);
  const lMissed = new Set(localStats.missedQuestionIds ?? []);
  const cPassed = new Set(cloudStats.passedQuestionIds ?? []);
  const lPassed = new Set(localStats.passedQuestionIds ?? []);
  const cLatest = getLatestPracticeTimestamp(cloudStats);
  const lLatest = getLatestPracticeTimestamp(localStats);

  const allMissedIds = new Set([...cMissed, ...lMissed]);
  const missedQuestionIds: string[] = [];
  const missedProgress: Record<string, MissedQuestionProgress> = {};

  for (const id of allMissedIds) {
    const cProg = cloudStats.missedProgress?.[id];
    const lProg = localStats.missedProgress?.[id];
    const mergedProg: MissedQuestionProgress | undefined =
      cProg && lProg
        ? {
            consecutiveCorrect: Math.max(cProg.consecutiveCorrect, lProg.consecutiveCorrect),
            nextReviewAt: Math.max(cProg.nextReviewAt, lProg.nextReviewAt),
            lastMissedAt: Math.max(cProg.lastMissedAt, lProg.lastMissedAt),
          }
        : cProg ?? lProg;

    if (mergedProg && mergedProg.consecutiveCorrect >= MISSED_CLEARANCE_TARGET) {
      continue;
    }

    const clearedOnCloud = cPassed.has(id) && !cMissed.has(id);
    const clearedOnLocal = lPassed.has(id) && !lMissed.has(id);

    if (clearedOnCloud && !cMissed.has(id)) {
      const localMissTs = lProg?.lastMissedAt ?? 0;
      if (localMissTs === 0 || (cLatest > 0 && localMissTs <= cLatest)) {
        continue;
      }
    }
    if (clearedOnLocal && !lMissed.has(id)) {
      const cloudMissTs = cProg?.lastMissedAt ?? 0;
      if (cloudMissTs === 0 || (lLatest > 0 && cloudMissTs <= lLatest)) {
        continue;
      }
    }

    missedQuestionIds.push(id);
    if (mergedProg) {
      missedProgress[id] = mergedProg;
    }
  }

  return { missedQuestionIds, missedProgress };
}

export function mergeCampFrontierProgress(
  cloud: CampFrontierProgress | undefined,
  local: CampFrontierProgress | undefined
): CampFrontierProgress | undefined {
  if (!cloud) return local;
  if (!local) return cloud;

  const provenNuances = [...new Set([...(cloud.provenNuances ?? []), ...(local.provenNuances ?? [])])];
  const provenSet = new Set(provenNuances);
  const shakyNuances = [
    ...new Set([...(cloud.shakyNuances ?? []), ...(local.shakyNuances ?? [])]),
  ].filter((id) => !provenSet.has(id));
  const recentComboSignatures = [
    ...new Set([...(cloud.recentComboSignatures ?? []), ...(local.recentComboSignatures ?? [])]),
  ].slice(-30);

  return {
    frontierDepth: Math.max(cloud.frontierDepth ?? 1, local.frontierDepth ?? 1),
    peakFrontierDepth: Math.max(cloud.peakFrontierDepth ?? 1, local.peakFrontierDepth ?? 1),
    sessionsCompleted: Math.max(cloud.sessionsCompleted ?? 0, local.sessionsCompleted ?? 0),
    totalRoundsPassed: Math.max(cloud.totalRoundsPassed ?? 0, local.totalRoundsPassed ?? 0),
    totalRoundsAttempted: Math.max(cloud.totalRoundsAttempted ?? 0, local.totalRoundsAttempted ?? 0),
    provenNuances,
    shakyNuances,
    recentComboSignatures,
  };
}

export function mergePlannerStates(
  cloud: Partial<PlannerState> | undefined,
  local: Partial<PlannerState> | undefined
): Partial<PlannerState> | undefined {
  const cConfigured = Boolean(cloud?.isConfigured);
  const lConfigured = Boolean(local?.isConfigured);
  if (!cConfigured && !lConfigured) return cloud ?? local;
  if (cConfigured && !lConfigured) return cloud;
  if (lConfigured && !cConfigured) return local;

  const cDone = Array.isArray(cloud?.blocks)
    ? cloud.blocks.filter((b) => b.status === 'completed').length
    : 0;
  const lDone = Array.isArray(local?.blocks)
    ? local.blocks.filter((b) => b.status === 'completed').length
    : 0;
  return lDone > cDone ? local : cloud;
}
