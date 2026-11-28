import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import { getDefaultLesson, VALID_LESSON_IDS, VALID_TASK_IDS } from '../data/lessonRegistry.ts';
import { normalizePassingSnippetKey, prunePassingSnippetMap } from './codeCacheKey.ts';
import {
  sanitizeCampFrontier,
  sanitizeMasteryStats,
  sanitizeStoredAiPredictQuestions,
  type CampFrontierProgress,
} from './masteryEngine.ts';
import { sanitizeStoredMentorMessages, type MentorMessage } from './mentorEngine.ts';
import { sanitizeUntrustedRuleText, validateCurriculumImport } from './specGuard.ts';
import type { CurriculumRules, MasteryStats, PredictQuestion, QuirkQAItem } from '../types/workbench.ts';

export interface WorkbenchProgressBackup {
  schema: 'rust-workbench-progress.v1';
  exportedAt: string;
  activeLessonId: number;
  completedLessons: number[];
  completedTaskIds: string[];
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
}

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Validates and sanitizes an imported learner progress backup JSON string.
 * Rejects malformed files, sanitizes untrusted text fields, and preserves full backward
 * compatibility with older v1 backups that omit optional metadata fields.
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
  if (obj.schema !== 'rust-workbench-progress.v1') {
    return {
      ok: false,
      error: 'Unrecognized backup format. Expected schema "rust-workbench-progress.v1".',
    };
  }

  const activeLessonId =
    typeof obj.activeLessonId === 'number' && VALID_LESSON_IDS.has(obj.activeLessonId)
      ? obj.activeLessonId
      : getDefaultLesson().id;

  const completedLessons = Array.isArray(obj.completedLessons)
    ? [
        ...new Set(
          obj.completedLessons.filter(
            (n): n is number => typeof n === 'number' && VALID_LESSON_IDS.has(n)
          )
        ),
      ]
    : [];

  const completedTaskIds = Array.isArray(obj.completedTaskIds)
    ? [
        ...new Set(
          obj.completedTaskIds.filter(
            (s): s is string => typeof s === 'string' && VALID_TASK_IDS.has(s)
          )
        ),
      ]
    : [];

  const codeByLesson: Record<number, string> = {};
  for (const lesson of DEFAULT_LESSONS) {
    codeByLesson[lesson.id] = lesson.starterCode;
  }
  if (obj.codeByLesson && typeof obj.codeByLesson === 'object' && !Array.isArray(obj.codeByLesson)) {
    const rawCodeMap = obj.codeByLesson as Record<string, unknown>;
    for (const lesson of DEFAULT_LESSONS) {
      const candidate = rawCodeMap[String(lesson.id)];
      if (typeof candidate === 'string' && candidate.trim().length > 0) {
        codeByLesson[lesson.id] = candidate.slice(0, 32_768);
      }
    }
  }

  let codeByTaskId: Record<string, string> | undefined;
  if (obj.codeByTaskId && typeof obj.codeByTaskId === 'object' && !Array.isArray(obj.codeByTaskId)) {
    const rawTaskCode = obj.codeByTaskId as Record<string, unknown>;
    const cleanTaskCode: Record<string, string> = {};
    for (const [taskId, candidate] of Object.entries(rawTaskCode)) {
      if (VALID_TASK_IDS.has(taskId) && typeof candidate === 'string' && candidate.trim().length > 0) {
        cleanTaskCode[taskId] = candidate.slice(0, 32_768);
      }
    }
    if (Object.keys(cleanTaskCode).length > 0) {
      codeByTaskId = cleanTaskCode;
    }
  }

  let lastPassingCodeByTaskId: Record<string, string> | undefined;
  if (
    obj.lastPassingCodeByTaskId &&
    typeof obj.lastPassingCodeByTaskId === 'object' &&
    !Array.isArray(obj.lastPassingCodeByTaskId)
  ) {
    const rawPassCode = obj.lastPassingCodeByTaskId as Record<string, unknown>;
    const cleanPassCode: Record<string, string> = {};
    for (const [taskId, candidate] of Object.entries(rawPassCode)) {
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
  if (
    obj.quirkHistoryByLesson &&
    typeof obj.quirkHistoryByLesson === 'object' &&
    !Array.isArray(obj.quirkHistoryByLesson)
  ) {
    const rawQuirks = obj.quirkHistoryByLesson as Record<string, unknown>;
    for (const lesson of DEFAULT_LESSONS) {
      const list = rawQuirks[String(lesson.id)];
      if (!Array.isArray(list)) continue;
      const sanitized = list
        .slice(-24)
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
        .map((item, idx) => {
          const id =
            typeof item.id === 'string' ? item.id.slice(0, 64) : `imported-${lesson.id}-${idx}`;
          const threadId =
            typeof item.threadId === 'string' && item.threadId.trim()
              ? item.threadId.trim().slice(0, 64)
              : id;
          return {
            id,
            threadId,
            lessonId: lesson.id,
            question:
              typeof item.question === 'string'
                ? sanitizeUntrustedRuleText(item.question, 600)
                : '',
            title:
              typeof item.title === 'string'
                ? sanitizeUntrustedRuleText(item.title, 180) || 'Rust Quirk Explained'
                : 'Rust Quirk Explained',
            answer:
              typeof item.answer === 'string' ? sanitizeUntrustedRuleText(item.answer, 4000) : '',
            specCitations: Array.isArray(item.specCitations)
              ? item.specCitations
                  .filter((c): c is string => typeof c === 'string')
                  .map((c) => sanitizeUntrustedRuleText(c, 40))
                  .filter(Boolean)
                  .slice(0, 6)
              : lesson.sections,
            hints: Array.isArray(item.hints)
              ? item.hints
                  .filter((h): h is string => typeof h === 'string')
                  .map((h) => sanitizeUntrustedRuleText(h, 300))
                  .filter(Boolean)
                  .slice(0, 6)
              : [],
            followUpSuggestions: Array.isArray(item.followUpSuggestions)
              ? item.followUpSuggestions
                  .filter((f): f is string => typeof f === 'string')
                  .map((f) => sanitizeUntrustedRuleText(f, 180))
                  .filter(Boolean)
                  .slice(0, 3)
              : undefined,
            compilerVerified: Boolean(item.compilerVerified),
            fallback: Boolean(item.fallback),
            createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
          };
        })
        .filter((item) => item.question.length > 0 && item.answer.length > 0);
      if (sanitized.length > 0) {
        quirkHistoryByLesson[lesson.id] = sanitized;
      }
    }
  }

  let activeTaskByLesson: Record<number, { id: string | null; label: string }> | undefined;
  if (
    obj.activeTaskByLesson &&
    typeof obj.activeTaskByLesson === 'object' &&
    !Array.isArray(obj.activeTaskByLesson)
  ) {
    const rawTasks = obj.activeTaskByLesson as Record<string, unknown>;
    const map: Record<number, { id: string | null; label: string }> = {};
    for (const lesson of DEFAULT_LESSONS) {
      const entry = rawTasks[String(lesson.id)];
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const rec = entry as Record<string, unknown>;
        const rawId = typeof rec.id === 'string' && VALID_TASK_IDS.has(rec.id) ? rec.id : null;
        const label =
          typeof rec.label === 'string' && rec.label.trim()
            ? sanitizeUntrustedRuleText(rec.label, 120)
            : `Lesson ${lesson.id} Example (${lesson.sections[0]})`;
        map[lesson.id] = { id: rawId, label };
      } else {
        map[lesson.id] = {
          id: null,
          label: `Lesson ${lesson.id} Example (${lesson.sections[0]})`,
        };
      }
    }
    activeTaskByLesson = map;
  }

  let errorCountsByLesson: Record<number, Record<string, number>> | undefined;
  if (
    obj.errorCountsByLesson &&
    typeof obj.errorCountsByLesson === 'object' &&
    !Array.isArray(obj.errorCountsByLesson)
  ) {
    const rawErrs = obj.errorCountsByLesson as Record<string, unknown>;
    const map: Record<number, Record<string, number>> = {};
    for (const lesson of DEFAULT_LESSONS) {
      const counts = rawErrs[String(lesson.id)];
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
  if (
    obj.recentDrillTitlesByLesson &&
    typeof obj.recentDrillTitlesByLesson === 'object' &&
    !Array.isArray(obj.recentDrillTitlesByLesson)
  ) {
    const rawTitles = obj.recentDrillTitlesByLesson as Record<string, unknown>;
    const map: Record<number, string[]> = {};
    for (const lesson of DEFAULT_LESSONS) {
      const titles = rawTitles[String(lesson.id)];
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
  if (obj.masteryStats && typeof obj.masteryStats === 'object' && !Array.isArray(obj.masteryStats)) {
    masteryStats = sanitizeMasteryStats(obj.masteryStats);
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

  return {
    ok: true,
    data: {
      schema: 'rust-workbench-progress.v1',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      activeLessonId,
      completedLessons,
      completedTaskIds,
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
    },
  };
}

