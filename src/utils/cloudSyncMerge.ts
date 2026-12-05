import type {
  MasteryStats,
  PlannerState,
  PredictQuestion,
} from '../types/workbench.ts';
import type { CampFrontierProgress } from './masteryEngine.ts';
import { sanitizeMasteryStats } from './masteryEngine.ts';

export const CLOUD_SCHEMA_VERSION = 1;
const VALID_ID_RE = /[^a-zA-Z0-9_-]/g;

export interface CloudUserInfo {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
}

export interface CloudWorkbenchPayload {
  schemaVersion: number;
  activeLessonId: number;
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  masteryStats: MasteryStats;
  campFrontier?: CampFrontierProgress;
  plannerState?: Partial<PlannerState>;
}

export interface CloudCodeDraftRecord {
  draftKey: string;
  lessonId: number;
  taskId?: string;
  code: string;
  passed: boolean;
}

export interface CloudProblemAttemptInput {
  problemId: string;
  microSkillId: string;
  modality: 'guided-task' | 'predict-rustc' | 'coding-drill' | 'camp-diagnostic';
  lessonId: number;
  passed: boolean;
  durationMs: number;
  errorCode?: string;
}

export interface CloudCustomProblemRecord {
  problemId: string;
  modality: 'predict-rustc' | 'coding-drill';
  lessonId: number;
  microSkillId: string;
  title: string;
  difficulty: 'foundation' | 'edge-case' | 'synthesis';
  payload: Record<string, unknown>;
}

/**
 * Normalizes any identifier to satisfy Firestore `isValidId` (`^[a-zA-Z0-9_-]{1,128}$`).
 */
export function sanitizeCloudId(raw: string, fallback = 'item'): string {
  const cleaned = raw.replace(VALID_ID_RE, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (!cleaned) return fallback;
  return cleaned.slice(0, 128);
}

/**
 * Recursively strips `undefined` values so Firestore writes never fail on optional keys.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefinedDeep(val);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Bounds outgoing workbench cloud payload to exact `firebase-blueprint.json` limits.
 */
export function sanitizeWorkbenchCloudPayload(
  payload: CloudWorkbenchPayload
): CloudWorkbenchPayload {
  const activeLessonId =
    Number.isInteger(payload.activeLessonId) && payload.activeLessonId >= 1 && payload.activeLessonId <= 64
      ? payload.activeLessonId
      : 1;

  const completedLessons = [...new Set(payload.completedLessons)]
    .filter((id) => Number.isInteger(id) && id >= 1 && id <= 64)
    .sort((a, b) => a - b)
    .slice(0, 32);

  const completedTaskIds = [...new Set(payload.completedTaskIds)]
    .filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 64)
    .slice(0, 120);

  const staleTaskIds = [...new Set(payload.staleTaskIds)]
    .filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 64)
    .slice(0, 120);

  const sanitized: CloudWorkbenchPayload = {
    schemaVersion: CLOUD_SCHEMA_VERSION,
    activeLessonId,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats: stripUndefinedDeep(sanitizeMasteryStats(payload.masteryStats)),
  };

  if (payload.campFrontier) {
    sanitized.campFrontier = stripUndefinedDeep(payload.campFrontier);
  }
  if (payload.plannerState) {
    sanitized.plannerState = stripUndefinedDeep(payload.plannerState);
  }
  return sanitized;
}

/**
 * Monotonic merge between local browser progress and synced cloud progress:
 * verified task completions, lesson completions, solved drills, and mastery evidence
 * are unioned so signing in never discards verified offline or cross-device progress.
 */
export function mergeCloudAndLocalWorkbenchState(params: {
  local: CloudWorkbenchPayload;
  cloud: CloudWorkbenchPayload;
}): CloudWorkbenchPayload {
  const { local, cloud } = params;
  const completedLessons = [...new Set([...local.completedLessons, ...cloud.completedLessons])]
    .sort((a, b) => a - b)
    .slice(0, 32);
  const completedTaskIds = [...new Set([...local.completedTaskIds, ...cloud.completedTaskIds])].slice(
    0,
    120
  );
  const completedTaskSet = new Set(completedTaskIds);
  const staleTaskIds = [...new Set([...local.staleTaskIds, ...cloud.staleTaskIds])]
    .filter((id) => !completedTaskSet.has(id))
    .slice(0, 120);

  const lStats = sanitizeMasteryStats(local.masteryStats);
  const cStats = sanitizeMasteryStats(cloud.masteryStats);

  const mergedDrillHistory = [
    ...(cStats.drillPassHistory ?? []),
    ...(lStats.drillPassHistory ?? []),
  ].filter((rec, idx, arr) => arr.findIndex((r) => r.id === rec.id) === idx);

  const mergedSprintHistory = [
    ...(cStats.cumulativeSprintHistory ?? []),
    ...(lStats.cumulativeSprintHistory ?? []),
  ].filter((rec, idx, arr) => arr.findIndex((r) => r.id === rec.id) === idx);

  const mergedStats: MasteryStats = sanitizeMasteryStats({
    ...cStats,
    totalAnswered: Math.max(lStats.totalAnswered, cStats.totalAnswered),
    totalCorrect: Math.max(lStats.totalCorrect, cStats.totalCorrect),
    bestSprintPct:
      lStats.bestSprintPct === null
        ? cStats.bestSprintPct
        : cStats.bestSprintPct === null
          ? lStats.bestSprintPct
          : Math.max(lStats.bestSprintPct, cStats.bestSprintPct),
    sprintsCompleted: Math.max(lStats.sprintsCompleted, cStats.sprintsCompleted),
    seenQuestionIds: [
      ...new Set([...(lStats.seenQuestionIds ?? []), ...(cStats.seenQuestionIds ?? [])]),
    ],
    passedQuestionIds: [
      ...new Set([...(lStats.passedQuestionIds ?? []), ...(cStats.passedQuestionIds ?? [])]),
    ],
    missedQuestionIds: [
      ...new Set([...(lStats.missedQuestionIds ?? []), ...(cStats.missedQuestionIds ?? [])]),
    ],
    solvedDrillIds: [
      ...new Set([...(lStats.solvedDrillIds ?? []), ...(cStats.solvedDrillIds ?? [])]),
    ],
    drillPassHistory: mergedDrillHistory,
    cumulativeSprintHistory: mergedSprintHistory,
    taskMastery: {
      ...(cStats.taskMastery ?? {}),
      ...(lStats.taskMastery ?? {}),
    },
    missedProgress: {
      ...(cStats.missedProgress ?? {}),
      ...(lStats.missedProgress ?? {}),
    },
    bySkill: {
      ...cStats.bySkill,
      ...lStats.bySkill,
    },
    byMicroSkill: {
      ...(cStats.byMicroSkill ?? {}),
      ...(lStats.byMicroSkill ?? {}),
    },
  });

  return sanitizeWorkbenchCloudPayload({
    schemaVersion: CLOUD_SCHEMA_VERSION,
    activeLessonId: Math.max(local.activeLessonId, cloud.activeLessonId),
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats: mergedStats,
    campFrontier: cloud.campFrontier ?? local.campFrontier,
    plannerState: cloud.plannerState ?? local.plannerState,
  });
}

/**
 * Merges cloud-persisted AI Predict questions with local ones without duplicates.
 */
export function mergeCloudCustomPredictQuestions(
  local: readonly PredictQuestion[],
  cloudRecords: readonly CloudCustomProblemRecord[]
): PredictQuestion[] {
  const byId = new Map<string, PredictQuestion>();
  for (const q of local) {
    byId.set(q.id, q);
  }
  for (const rec of cloudRecords) {
    if (rec.modality !== 'predict-rustc') continue;
    const candidate = rec.payload as unknown as Partial<PredictQuestion>;
    if (
      typeof candidate.id === 'string' &&
      typeof candidate.code === 'string' &&
      Array.isArray(candidate.choices) &&
      candidate.choices.length >= 2 &&
      typeof candidate.correctChoiceId === 'string'
    ) {
      if (!byId.has(candidate.id)) {
        byId.set(candidate.id, candidate as PredictQuestion);
      }
    }
  }
  return Array.from(byId.values()).slice(-60);
}
