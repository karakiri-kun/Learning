import { getCachedFullRules } from '../../data/curriculumLoader';
import {
  DEFAULT_ALLOWED_SYNTAX,
  DEFAULT_FORBIDDEN_CONCEPTS,
} from '../../data/lessons/rules';
import {
  clampValidLessonId,
  sanitizeEditorSplitPct,
  sanitizeValidLessonIdList,
  sanitizeValidTaskIdList,
} from '../../utils/domainValidators';
import { runLocalStorageCurriculumMigration } from '../../utils/migration/migrationMapper';
import { persistAiPredictQuestions } from '../../utils/mastery/aiPredictStorage';
import {
  DEFAULT_CAMP_FRONTIER,
  type CampFrontierProgress,
} from '../../utils/mastery/camp/campTypes';
import { persistCampFrontier } from '../../utils/mastery/camp/campFrontierSanitizer';
import { loadStoredMentorMessages, persistMentorMessages } from '../useMasteryMentor';
import type { WorkbenchProgressBackup } from '../../utils/progressBackup';
import type {
  CurriculumRules,
  CurriculumUpgradeReport,
  MasteryStats,
  PredictQuestion,
  QuirkQAItem,
} from '../../types/workbench';
import { STORAGE_KEYS } from './storageKeys';

export const parseStoredActiveLessonId = (raw: unknown): number | null =>
  typeof raw === 'number' && clampValidLessonId(raw, -1) === raw ? raw : null;

export const parseStoredLessonIdList = (raw: unknown): number[] | null =>
  Array.isArray(raw) ? sanitizeValidLessonIdList(raw) : null;

export const parseStoredTaskIdList = (raw: unknown): string[] | null =>
  Array.isArray(raw) ? sanitizeValidTaskIdList(raw) : null;

export const parseStoredEditorSplitPct = (raw: unknown): number | null =>
  sanitizeEditorSplitPct(raw);

export const LIGHT_DEFAULT_CURRICULUM_RULES: CurriculumRules = {
  version: 1,
  allowedSyntax: DEFAULT_ALLOWED_SYNTAX,
  forbiddenConcepts: DEFAULT_FORBIDDEN_CONCEPTS,
  lessonNotes: {},
};

export function parseStoredCurriculumRules(raw: unknown): CurriculumRules | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<CurriculumRules>;
  if (!Array.isArray(obj.allowedSyntax) || !Array.isArray(obj.forbiddenConcepts)) return null;
  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    allowedSyntax: obj.allowedSyntax,
    forbiddenConcepts: obj.forbiddenConcepts,
    lessonNotes: {
      ...(getCachedFullRules()?.lessonNotes ?? {}),
      ...(obj.lessonNotes ?? {}),
    },
  };
}

export function runInitialBrowserCurriculumMigration(): CurriculumUpgradeReport | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    return runLocalStorageCurriculumMigration(window.localStorage, STORAGE_KEYS);
  } catch {
    return null;
  }
}

export function persistPendingUpgradeReport(report: CurriculumUpgradeReport | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (!report || report.manualPreview) {
      window.localStorage.removeItem(STORAGE_KEYS.pendingUpgradeReport);
    } else {
      window.localStorage.setItem(STORAGE_KEYS.pendingUpgradeReport, JSON.stringify(report));
    }
  } catch {
    // ignore storage write restrictions
  }
}

export function evictDisposableLocalStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.drillResponseByLesson);
    const existingRaw = window.localStorage.getItem(STORAGE_KEYS.quirkHistoryByLesson);
    if (existingRaw) {
      const parsed = JSON.parse(existingRaw) as Record<string, QuirkQAItem[]>;
      const trimmed: Record<string, QuirkQAItem[]> = {};
      for (const [lessonKey, items] of Object.entries(parsed)) {
        if (Array.isArray(items) && items.length > 0) {
          trimmed[lessonKey] = items.slice(Math.floor(items.length / 2));
        }
      }
      window.localStorage.setItem(STORAGE_KEYS.quirkHistoryByLesson, JSON.stringify(trimmed));
    }
  } catch {
    // ignore nested storage failures
  }
}

export async function buildProgressBackupPayload(params: {
  activeLessonId: number;
  verifiedCompletedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  codeByLesson: Record<number, string>;
  codeByTaskId: Record<string, string>;
  lastPassingCodeByTaskId: Record<string, string>;
  quirkHistoryByLesson: Record<number, QuirkQAItem[]>;
  activeTaskByLesson: Record<number, { id: string | null; label: string }>;
  errorCountsByLesson: Record<number, Record<string, number>>;
  recentDrillTitlesByLesson: Record<number, string[]>;
  masteryStats: MasteryStats;
  campFrontier: CampFrontierProgress;
  rules: CurriculumRules;
  aiPredictQuestions: PredictQuestion[];
}): Promise<WorkbenchProgressBackup> {
  const { buildBackupCurriculumMetadata } = await import('../../utils/progressBackup');
  const storedMentor = loadStoredMentorMessages();
  return {
    ...buildBackupCurriculumMetadata(params.verifiedCompletedLessons, params.completedTaskIds),
    exportedAt: new Date().toISOString(),
    activeLessonId: params.activeLessonId,
    completedLessons: params.verifiedCompletedLessons,
    completedTaskIds: params.completedTaskIds,
    ...(params.staleTaskIds.length > 0 ? { staleTaskIds: params.staleTaskIds } : {}),
    codeByLesson: params.codeByLesson,
    codeByTaskId: params.codeByTaskId,
    ...(Object.keys(params.lastPassingCodeByTaskId).length > 0
      ? { lastPassingCodeByTaskId: params.lastPassingCodeByTaskId }
      : {}),
    quirkHistoryByLesson: params.quirkHistoryByLesson,
    activeTaskByLesson: params.activeTaskByLesson,
    errorCountsByLesson: params.errorCountsByLesson,
    recentDrillTitlesByLesson: params.recentDrillTitlesByLesson,
    masteryStats: params.masteryStats,
    campFrontier: params.campFrontier,
    rules: params.rules,
    ...(storedMentor.length > 0 ? { mentorHistory: storedMentor } : {}),
    ...(params.aiPredictQuestions.length > 0
      ? { aiPredictQuestions: params.aiPredictQuestions }
      : {}),
  };
}

export function persistImportedExternalStores(params: {
  mentorHistory: ReturnType<typeof loadStoredMentorMessages>;
  aiPredictQuestions: PredictQuestion[];
  campFrontier: CampFrontierProgress;
  upgradeReport?: CurriculumUpgradeReport | null;
}): void {
  persistMentorMessages(params.mentorHistory);
  persistAiPredictQuestions(params.aiPredictQuestions);
  persistCampFrontier(params.campFrontier);
  if (params.upgradeReport) {
    persistPendingUpgradeReport(params.upgradeReport);
  }
}

export function persistResetExternalStores(): void {
  persistMentorMessages([]);
  persistAiPredictQuestions([]);
  persistCampFrontier(DEFAULT_CAMP_FRONTIER);
  persistPendingUpgradeReport(null);
}
