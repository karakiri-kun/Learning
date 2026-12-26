import { getCachedFullLessons } from '../data/curriculumCache.ts';
import {
  CURRICULUM_VERSION,
  CURRENT_LESSON_REVISIONS,
} from '../data/curriculumManifest.ts';
import {
  LESSON_META_INDEX,
  LESSON_META_SLUG_BY_ID as LESSON_SLUG_BY_ID,
  TASK_META_SLUG_BY_ID as TASK_SLUG_BY_ID,
  VALID_LESSON_META_ID_SET as VALID_LESSON_IDS,
  VALID_TASK_ID_SET as VALID_TASK_IDS,
} from '../data/lessonMetaIndex.ts';
import { normalizePassingSnippetKey, prunePassingSnippetMap } from './codeCacheKey.ts';
import {
  migrateProgressPayload,
  type MigratableProgressSnapshot,
} from './migration/migrationMapper.ts';
import { sanitizeStoredAiPredictQuestions } from './mastery/aiPredictStorage.ts';
import { sanitizeCampFrontier } from './mastery/camp/campFrontierSanitizer.ts';
import type { CampFrontierProgress } from './mastery/camp/campTypes.ts';
import { sanitizeMasteryStats } from './mastery/masterySanitizer.ts';
import { sanitizeStoredMentorMessages } from './mentorHistorySanitizer.ts';
import type { MentorMessage } from './mentorEngine.ts';
import {
  sanitizePlannerBackupSnapshot,
  type PlannerBackupSnapshot,
} from './plannerBackup.ts';
import { isValidCourseId } from '../data/courseSummaryCatalog.ts';
import {
  sanitizeMathProgressBundle,
  type CloudMathProgressBundle,
} from './cloudSyncMerge.ts';
import { sanitizeUntrustedRuleText, validateCurriculumImport } from './specGuard.ts';
import { sanitizeFsrsDeck } from './fsrs/fsrsStorage.ts';
import { sanitizeCramBktStore, type CramBktStore } from './math/cramBktMastery.ts';
import type { CourseId } from '../types/course.ts';
import type { FsrsDeck } from '../types/fsrs.ts';
import type {
  CurriculumRules,
  CurriculumUpgradeReport,
  MasteryStats,
  PredictQuestion,
  QuirkQAItem,
} from '../types/workbench.ts';

export interface WorkbenchProgressBackup {
  schema: 'rust-workbench-progress.v1' | 'rust-workbench-progress.v2';
  curriculumVersion?: number;
  lessonRevisionBySlug?: Record<string, number>;
  completedLessonSlugs?: string[];
  completedTaskSlugs?: string[];
  exportedAt: string;
  activeLessonId: number;
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds?: string[];
  codeByLesson: Record<number, string>;
  codeByTaskId?: Record<string, string>;
  lastPassingCodeByTaskId?: Record<string, string>;
  quirkHistoryByLesson: Record<number, QuirkQAItem[]>;
  activeTaskByLesson?: Record<number, { id: string | null; label: string }>;
  errorCountsByLesson?: Record<number, Record<string, number>>;
  recentDrillTitlesByLesson?: Record<number, string[]>;
  masteryStats?: MasteryStats;
  campFrontier?: CampFrontierProgress;
  rules?: CurriculumRules;
  mentorHistory?: MentorMessage[];
  aiPredictQuestions?: PredictQuestion[];
  /** Optional active course and math-course progress across all math tracks. */
  activeCourseId?: CourseId;
  mathProgress?: CloudMathProgressBundle;
  plannerState?: PlannerBackupSnapshot;
  fsrsDeck?: FsrsDeck;
  cramBkt?: CramBktStore;
  upgradeReport?: CurriculumUpgradeReport;
}

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Helper to attach immutable v2 curriculum metadata (version, revisions, slugs)
 * to exported backups so future curriculum restructures stay 100% lossless.
 */
export function buildBackupCurriculumMetadata(
  completedLessons: readonly number[],
  completedTaskIds: readonly string[]
): Pick<
  WorkbenchProgressBackup,
  'schema' | 'curriculumVersion' | 'lessonRevisionBySlug' | 'completedLessonSlugs' | 'completedTaskSlugs'
> {
  return {
    schema: 'rust-workbench-progress.v2',
    curriculumVersion: CURRICULUM_VERSION,
    lessonRevisionBySlug: { ...CURRENT_LESSON_REVISIONS },
    completedLessonSlugs: completedLessons
      .map((id) => LESSON_SLUG_BY_ID.get(id))
      .filter((s): s is string => Boolean(s)),
    completedTaskSlugs: completedTaskIds
      .map((id) => TASK_SLUG_BY_ID.get(id))
      .filter((s): s is string => Boolean(s)),
  };
}

function toNumericKeyedRecord<T>(raw: unknown): Record<number, T> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<number, T> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const id = Number(k);
    if (Number.isInteger(id)) {
      out[id] = v as T;
    }
  }
  return out;
}

/**
 * Validates, migrates, and sanitizes an imported learner progress backup JSON string.
 * Supports both legacy `rust-workbench-progress.v1` and slug-aware `rust-workbench-progress.v2`
 * formats, safely shifting pre-v3 IEEE 754 progress (9–12 -> 11–14) and returning an optional
 * `upgradeReport` when imported progress is behind the current curriculum version.
 */
export function validateProgressBackup(rawJson: string):
  | { ok: true; data: WorkbenchProgressBackup }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax. Please check your progress backup file.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Progress backup must be a JSON object.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (
    obj.schema !== 'rust-workbench-progress.v1' &&
    obj.schema !== 'rust-workbench-progress.v2'
  ) {
    return {
      ok: false,
      error:
        'Unrecognized backup format. Expected schema "rust-workbench-progress.v2" or "rust-workbench-progress.v1".',
    };
  }

  // Run pure curriculum migration BEFORE strict live-ID filtering so legacy v2 IDs (9..12 -> 11..14)
  // and immutable v2 slugs resolve cleanly into current curriculum IDs.
  const rawLessonRevisions: Record<string, number> | undefined =
    obj.lessonRevisionBySlug &&
    typeof obj.lessonRevisionBySlug === 'object' &&
    !Array.isArray(obj.lessonRevisionBySlug)
      ? Object.fromEntries(
          Object.entries(obj.lessonRevisionBySlug as Record<string, unknown>).filter(
            ([k, v]) => !FORBIDDEN_OBJECT_KEYS.has(k) && typeof v === 'number' && Number.isFinite(v)
          ) as [string, number][]
        )
      : undefined;

  const preSanitizedMasteryStats =
    obj.masteryStats && typeof obj.masteryStats === 'object' && !Array.isArray(obj.masteryStats)
      ? sanitizeMasteryStats(obj.masteryStats)
      : undefined;
  const preSanitizedAiPredictQuestions = Array.isArray(obj.aiPredictQuestions)
    ? sanitizeStoredAiPredictQuestions(obj.aiPredictQuestions)
    : undefined;

  const rawSnapshot: MigratableProgressSnapshot = {
    curriculumVersion:
      typeof obj.curriculumVersion === 'number' ? obj.curriculumVersion : undefined,
    lessonRevisionBySlug: rawLessonRevisions,
    completedLessonSlugs: Array.isArray(obj.completedLessonSlugs)
      ? obj.completedLessonSlugs.filter((s): s is string => typeof s === 'string')
      : undefined,
    completedTaskSlugs: Array.isArray(obj.completedTaskSlugs)
      ? obj.completedTaskSlugs.filter((s): s is string => typeof s === 'string')
      : undefined,
    activeLessonId: typeof obj.activeLessonId === 'number' ? obj.activeLessonId : undefined,
    completedLessons: Array.isArray(obj.completedLessons)
      ? obj.completedLessons.filter((n): n is number => typeof n === 'number')
      : undefined,
    completedTaskIds: Array.isArray(obj.completedTaskIds)
      ? obj.completedTaskIds.filter((s): s is string => typeof s === 'string')
      : undefined,
    staleTaskIds: Array.isArray(obj.staleTaskIds)
      ? obj.staleTaskIds.filter((s): s is string => typeof s === 'string')
      : undefined,
    codeByLesson: toNumericKeyedRecord<string>(obj.codeByLesson),
    codeByTaskId:
      obj.codeByTaskId && typeof obj.codeByTaskId === 'object' && !Array.isArray(obj.codeByTaskId)
        ? (obj.codeByTaskId as Record<string, string>)
        : undefined,
    lastPassingCodeByTaskId:
      obj.lastPassingCodeByTaskId &&
      typeof obj.lastPassingCodeByTaskId === 'object' &&
      !Array.isArray(obj.lastPassingCodeByTaskId)
        ? (obj.lastPassingCodeByTaskId as Record<string, string>)
        : undefined,
    quirkHistoryByLesson: toNumericKeyedRecord<QuirkQAItem[]>(obj.quirkHistoryByLesson),
    activeTaskByLesson: toNumericKeyedRecord<{ id: string | null; label: string }>(
      obj.activeTaskByLesson
    ),
    errorCountsByLesson: toNumericKeyedRecord<Record<string, number>>(obj.errorCountsByLesson),
    recentDrillTitlesByLesson: toNumericKeyedRecord<string[]>(obj.recentDrillTitlesByLesson),
    masteryStats: preSanitizedMasteryStats,
    aiPredictQuestions: preSanitizedAiPredictQuestions,
  };

  const migrationOutcome = migrateProgressPayload(rawSnapshot);
  const src = migrationOutcome.migrated;

  const activeLessonId =
    typeof src.activeLessonId === 'number' && VALID_LESSON_IDS.has(src.activeLessonId)
      ? src.activeLessonId
      : LESSON_META_INDEX[0].id;

  const completedLessons = Array.isArray(src.completedLessons)
    ? [
        ...new Set(
          src.completedLessons.filter(
            (n): n is number => typeof n === 'number' && VALID_LESSON_IDS.has(n)
          )
        ),
      ]
    : [];

  const completedTaskIds = Array.isArray(src.completedTaskIds)
    ? [
        ...new Set(
          src.completedTaskIds.filter(
            (s): s is string => typeof s === 'string' && VALID_TASK_IDS.has(s)
          )
        ),
      ]
    : [];

  const staleTaskIds = Array.isArray(src.staleTaskIds)
    ? [
        ...new Set(
          src.staleTaskIds.filter(
            (s): s is string => typeof s === 'string' && VALID_TASK_IDS.has(s)
          )
        ),
      ]
    : [];

  const fullById = new Map((getCachedFullLessons() ?? []).map((l) => [l.id, l]));
  const codeByLesson: Record<number, string> = {};
  for (const lesson of LESSON_META_INDEX) {
    const full = fullById.get(lesson.id);
    if (full) codeByLesson[lesson.id] = full.starterCode;
    const candidate = src.codeByLesson?.[lesson.id];
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      codeByLesson[lesson.id] = candidate.slice(0, 32_768);
    }
  }

  let codeByTaskId: Record<string, string> | undefined;
  if (src.codeByTaskId) {
    const cleanTaskCode: Record<string, string> = {};
    for (const [taskId, candidate] of Object.entries(src.codeByTaskId)) {
      if (
        VALID_TASK_IDS.has(taskId) &&
        typeof candidate === 'string' &&
        candidate.trim().length > 0
      ) {
        cleanTaskCode[taskId] = candidate.slice(0, 32_768);
      }
    }
    if (Object.keys(cleanTaskCode).length > 0) {
      codeByTaskId = cleanTaskCode;
    }
  }

  let lastPassingCodeByTaskId: Record<string, string> | undefined;
  if (src.lastPassingCodeByTaskId) {
    const cleanPassCode: Record<string, string> = {};
    for (const [taskId, candidate] of Object.entries(src.lastPassingCodeByTaskId)) {
      const normalizedKey = normalizePassingSnippetKey(taskId);
      if (
        (VALID_TASK_IDS.has(normalizedKey) || normalizedKey.startsWith('drill:')) &&
        !FORBIDDEN_OBJECT_KEYS.has(normalizedKey) &&
        typeof candidate === 'string' &&
        candidate.trim().length > 0
      ) {
        cleanPassCode[normalizedKey] = candidate.slice(0, 32_768);
      }
    }
    const boundedPassCode = prunePassingSnippetMap(cleanPassCode, VALID_TASK_IDS);
    if (Object.keys(boundedPassCode).length > 0) {
      lastPassingCodeByTaskId = boundedPassCode;
    }
  }

  const quirkHistoryByLesson: Record<number, QuirkQAItem[]> = {};
  if (src.quirkHistoryByLesson) {
    for (const lesson of LESSON_META_INDEX) {
      const list = src.quirkHistoryByLesson[lesson.id];
      if (!Array.isArray(list)) continue;
      const sanitized = list
        .slice(-24)
        .filter((x): x is QuirkQAItem => Boolean(x && typeof x === 'object'))
        .map((item, idx) => {
          const rec = item as unknown as Record<string, unknown>;
          const id =
            typeof rec.id === 'string' ? rec.id.slice(0, 64) : `imported-${lesson.id}-${idx}`;
          const threadId =
            typeof rec.threadId === 'string' && rec.threadId.trim()
              ? rec.threadId.trim().slice(0, 64)
              : id;
          return {
            id,
            threadId,
            lessonId: lesson.id,
            question:
              typeof rec.question === 'string'
                ? sanitizeUntrustedRuleText(rec.question, 600)
                : '',
            title:
              typeof rec.title === 'string'
                ? sanitizeUntrustedRuleText(rec.title, 180) || 'Rust Quirk Explained'
                : 'Rust Quirk Explained',
            answer:
              typeof rec.answer === 'string' ? sanitizeUntrustedRuleText(rec.answer, 4000) : '',
            specCitations: Array.isArray(rec.specCitations)
              ? rec.specCitations
                  .filter((c): c is string => typeof c === 'string')
                  .map((c) => sanitizeUntrustedRuleText(c, 40))
                  .filter(Boolean)
                  .slice(0, 6)
              : [lesson.sectionRef],
            hints: Array.isArray(rec.hints)
              ? rec.hints
                  .filter((h): h is string => typeof h === 'string')
                  .map((h) => sanitizeUntrustedRuleText(h, 300))
                  .filter(Boolean)
                  .slice(0, 6)
              : [],
            followUpSuggestions: Array.isArray(rec.followUpSuggestions)
              ? rec.followUpSuggestions
                  .filter((f): f is string => typeof f === 'string')
                  .map((f) => sanitizeUntrustedRuleText(f, 180))
                  .filter(Boolean)
                  .slice(0, 3)
              : undefined,
            compilerVerified: Boolean(rec.compilerVerified),
            fallback: Boolean(rec.fallback),
            createdAt: typeof rec.createdAt === 'number' ? rec.createdAt : Date.now(),
          };
        })
        .filter((item) => item.question.length > 0 && item.answer.length > 0);
      if (sanitized.length > 0) {
        quirkHistoryByLesson[lesson.id] = sanitized;
      }
    }
  }

  let activeTaskByLesson: Record<number, { id: string | null; label: string }> | undefined;
  if (src.activeTaskByLesson) {
    const map: Record<number, { id: string | null; label: string }> = {};
    for (const lesson of LESSON_META_INDEX) {
      const entry = src.activeTaskByLesson[lesson.id];
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const rawId = typeof entry.id === 'string' && VALID_TASK_IDS.has(entry.id) ? entry.id : null;
        const label =
          typeof entry.label === 'string' && entry.label.trim()
            ? sanitizeUntrustedRuleText(entry.label, 120)
            : `Lesson ${lesson.id} Example (${lesson.sectionRef})`;
        map[lesson.id] = { id: rawId, label };
      } else {
        map[lesson.id] = {
          id: null,
          label: `Lesson ${lesson.id} Example (${lesson.sectionRef})`,
        };
      }
    }
    activeTaskByLesson = map;
  }

  let errorCountsByLesson: Record<number, Record<string, number>> | undefined;
  if (src.errorCountsByLesson) {
    const map: Record<number, Record<string, number>> = {};
    for (const lesson of LESSON_META_INDEX) {
      const counts = src.errorCountsByLesson[lesson.id];
      if (!counts || typeof counts !== 'object' || Array.isArray(counts)) continue;
      const cleanCounts: Record<string, number> = {};
      for (const [k, v] of Object.entries(counts as Record<string, unknown>).slice(0, 20)) {
        const safeKey = sanitizeUntrustedRuleText(k, 24);
        if (
          safeKey &&
          !FORBIDDEN_OBJECT_KEYS.has(safeKey) &&
          typeof v === 'number' &&
          Number.isFinite(v) &&
          v > 0
        ) {
          cleanCounts[safeKey] = Math.min(999, Math.floor(v));
        }
      }
      if (Object.keys(cleanCounts).length > 0) {
        map[lesson.id] = cleanCounts;
      }
    }
    errorCountsByLesson = map;
  }

  let recentDrillTitlesByLesson: Record<number, string[]> | undefined;
  if (src.recentDrillTitlesByLesson) {
    const map: Record<number, string[]> = {};
    for (const lesson of LESSON_META_INDEX) {
      const titles = src.recentDrillTitlesByLesson[lesson.id];
      if (!Array.isArray(titles)) continue;
      const clean = titles
        .filter((t): t is string => typeof t === 'string')
        .map((t) => sanitizeUntrustedRuleText(t, 120))
        .filter(Boolean)
        .slice(-10);
      if (clean.length > 0) map[lesson.id] = clean;
    }
    recentDrillTitlesByLesson = map;
  }

  let masteryStats: MasteryStats | undefined;
  if (src.masteryStats && typeof src.masteryStats === 'object' && !Array.isArray(src.masteryStats)) {
    masteryStats = sanitizeMasteryStats(src.masteryStats);
  }

  let campFrontier: CampFrontierProgress | undefined;
  if (obj.campFrontier && typeof obj.campFrontier === 'object' && !Array.isArray(obj.campFrontier)) {
    campFrontier = sanitizeCampFrontier(obj.campFrontier);
  }

  let rules: CurriculumRules | undefined;
  if (obj.rules && typeof obj.rules === 'object' && !Array.isArray(obj.rules)) {
    const validatedRules = validateCurriculumImport(JSON.stringify(obj.rules));
    if (validatedRules.ok) {
      rules = validatedRules.rules;
    }
  }

  let mentorHistory: MentorMessage[] | undefined;
  if (Array.isArray(obj.mentorHistory)) {
    const cleanMentor = sanitizeStoredMentorMessages(obj.mentorHistory);
    if (cleanMentor.length > 0) {
      mentorHistory = cleanMentor;
    }
  }

  let aiPredictQuestions: PredictQuestion[] | undefined;
  if (Array.isArray(obj.aiPredictQuestions)) {
    const cleanAiQuestions = sanitizeStoredAiPredictQuestions(obj.aiPredictQuestions);
    if (cleanAiQuestions.length > 0) {
      aiPredictQuestions = cleanAiQuestions;
    }
  }

  const plannerState = sanitizePlannerBackupSnapshot(obj.plannerState);
  const activeCourseId = isValidCourseId(obj.activeCourseId) ? obj.activeCourseId : undefined;
  const mathProgress = sanitizeMathProgressBundle(obj.mathProgress);
  const cleanFsrsDeck = sanitizeFsrsDeck(obj.fsrsDeck);
  const cramBkt = sanitizeCramBktStore(obj.cramBkt);
  const meta = buildBackupCurriculumMetadata(completedLessons, completedTaskIds);

  return {
    ok: true,
    data: {
      ...meta,
      // Preserve incoming schema tag when v1 was supplied so callers inspecting schema stay compatible
      schema: obj.schema === 'rust-workbench-progress.v1' ? 'rust-workbench-progress.v1' : 'rust-workbench-progress.v2',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      ...(activeCourseId ? { activeCourseId } : {}),
      activeLessonId,
      completedLessons,
      completedTaskIds,
      ...(staleTaskIds.length > 0 ? { staleTaskIds } : {}),
      codeByLesson,
      ...(codeByTaskId ? { codeByTaskId } : {}),
      ...(lastPassingCodeByTaskId ? { lastPassingCodeByTaskId } : {}),
      quirkHistoryByLesson,
      ...(activeTaskByLesson ? { activeTaskByLesson } : {}),
      ...(errorCountsByLesson ? { errorCountsByLesson } : {}),
      ...(recentDrillTitlesByLesson ? { recentDrillTitlesByLesson } : {}),
      ...(masteryStats ? { masteryStats } : {}),
      ...(campFrontier ? { campFrontier } : {}),
      ...(rules ? { rules } : {}),
      ...(mentorHistory ? { mentorHistory } : {}),
      ...(aiPredictQuestions ? { aiPredictQuestions } : {}),
      ...(mathProgress ? { mathProgress } : {}),
      ...(plannerState ? { plannerState } : {}),
      ...(Object.keys(cleanFsrsDeck).length > 0 ? { fsrsDeck: cleanFsrsDeck } : {}),
      ...(cramBkt ? { cramBkt } : {}),
      ...(migrationOutcome.upgradeReport ? { upgradeReport: migrationOutcome.upgradeReport } : {}),
    },
  };
}
