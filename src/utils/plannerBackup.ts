import { isValidCourseId } from '../data/courseSummaryCatalog.ts';
import { getCachedCourseModuleCatalog } from '../data/courseModuleCatalogCache.ts';
import { MATH_COURSE_IDS } from '../data/courses/mathCourseMeta.ts';
import { getCachedFullLessons } from '../data/curriculumCache.ts';
import {
  PLACEHOLDER_LESSON_SPECS,
  VALID_LESSON_META_ID_SET as VALID_LESSON_IDS,
  VALID_TASK_ID_SET as VALID_TASK_IDS,
} from '../data/lessonMetaIndex.ts';
import { buildCourseStudyUnits } from './planner/coursePlannerAdapter.ts';
import { MAX_DAILY_STUDY_MINUTES } from './planner/plannerDateAndDefaults.ts';
import { sanitizeUntrustedRuleText } from './specGuard.ts';
import {
  buildDefaultNotificationPrefs,
  buildDefaultPlannerState,
  buildDefaultStudyPlanConfig,
  generateAdaptiveStudyPlan,
  rebalanceOverdueBlocks,
  toLocalDateKey,
} from './studyPlannerEngine.ts';
import type { CourseId, MathCourseId, MathCourseProgress } from '../types/course.ts';
import type {
  EnforcementMode,
  MasteryStats,
  NotificationPreferences,
  PlannerSkillFocus,
  PlannerState,
  ScheduledStudyBlock,
  StudyBlockKind,
  StudyBlockStatus,
  StudyPacePreset,
  StudyPlanConfig,
  StudySessionLog,
} from '../types/workbench.ts';

/**
 * Portable Study Planner snapshot embedded inside `rust-workbench-progress.v2` backups.
 * Intentionally omits transient runtime state (live ticking timer seconds, unread toast
 * queue, and dedupe keys) so restoring on another device is clean and deterministic.
 */
export interface PlannerBackupSnapshot {
  isConfigured: boolean;
  createdAt: number | null;
  updatedAt: number | null;
  config: StudyPlanConfig;
  blocks: ScheduledStudyBlock[];
  sessionLogs: StudySessionLog[];
  notificationPrefs: NotificationPreferences;
}

const VALID_GOAL_MODES = new Set<StudyPlanConfig['goalMode']>(['daily-budget', 'target-date']);
const VALID_ENFORCEMENT = new Set<EnforcementMode>(['guided', 'firm', 'strict']);
const VALID_PACE_PRESETS = new Set<StudyPacePreset>(['steady', 'accelerated', 'intensive', 'custom']);
const VALID_BLOCK_KINDS = new Set<StudyBlockKind>(['lesson-tasks', 'mastery-gate', 'spaced-review', 'synthesis-sprint']);
const VALID_BLOCK_STATUS = new Set<StudyBlockStatus>(['scheduled', 'in-progress', 'completed', 'missed']);
const VALID_SKILLS = new Set<PlannerSkillFocus>([
  'mutability-shadowing', 'numeric-overflow-casts', 'unicode-scalars', 'tuple-shape-unit',
  'array-types-bounds', 'operators-precedence-logic', 'ieee754-formats-bits', 'compound-nesting',
]);

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const MODULE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

const CURATED_MATH_ITEM_ID_RE = /^[a-z0-9-]+-m\d+-(?:p|t)\d+$/;

function isValidPlannerTaskId(id: string): boolean {
  const cached = getCachedCourseModuleCatalog();
  return VALID_TASK_IDS.has(id) || (cached ? MATH_COURSE_IDS.some((cid) => cached.getMathCuratedItemIdSet(cid).has(id)) : CURATED_MATH_ITEM_ID_RE.test(id));
}

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.round(raw)));
}

function sanitizeDateKey(raw: unknown): string | null {
  return typeof raw === 'string' && DATE_KEY_RE.test(raw) ? raw : null;
}

function sanitizeTimeString(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && HHMM_RE.test(raw) ? raw : fallback;
}

/**
 * Extracts a clean portable planner snapshot for progress backup export.
 * Returns `undefined` when the learner has never configured a plan or logged focus history.
 */
export function extractPlannerBackupSnapshot(state: PlannerState): PlannerBackupSnapshot | undefined {
  if (!state.isConfigured && state.blocks.length === 0 && state.sessionLogs.length === 0) {
    return undefined;
  }
  return {
    isConfigured: state.isConfigured,
    createdAt: state.createdAt,
    updatedAt: state.updatedAt,
    config: { ...state.config, studyDays: [...state.config.studyDays] },
    blocks: state.blocks.slice(0, 300),
    sessionLogs: state.sessionLogs.slice(0, 120),
    notificationPrefs: { ...state.notificationPrefs, mutedUntilMs: null },
  };
}

/**
 * Validates and clamps an untrusted `plannerState` object from an imported backup JSON.
 */
export function sanitizePlannerBackupSnapshot(raw: unknown): PlannerBackupSnapshot | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;

  const defaultConfig = buildDefaultStudyPlanConfig();
  const rawCfg =
    obj.config && typeof obj.config === 'object' && !Array.isArray(obj.config)
      ? (obj.config as Record<string, unknown>)
      : {};

  const rawStudyDays = Array.isArray(rawCfg.studyDays)
    ? [
        ...new Set(
          rawCfg.studyDays.filter(
            (d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6
          )
        ),
      ].sort((a, b) => a - b)
    : defaultConfig.studyDays;

  const config: StudyPlanConfig = {
    goalMode: VALID_GOAL_MODES.has(rawCfg.goalMode as StudyPlanConfig['goalMode'])
      ? (rawCfg.goalMode as StudyPlanConfig['goalMode'])
      : defaultConfig.goalMode,
    dailyMinutes: clampInt(rawCfg.dailyMinutes, 15, MAX_DAILY_STUDY_MINUTES, defaultConfig.dailyMinutes),
    targetFinishDate: sanitizeDateKey(rawCfg.targetFinishDate),
    studyDays: rawStudyDays.length > 0 ? rawStudyDays : defaultConfig.studyDays,
    preferredStartTime: sanitizeTimeString(rawCfg.preferredStartTime, defaultConfig.preferredStartTime),
    focusBlockMinutes: clampInt(rawCfg.focusBlockMinutes, 15, 90, defaultConfig.focusBlockMinutes),
    breakMinutes: clampInt(rawCfg.breakMinutes, 3, 20, defaultConfig.breakMinutes),
    enforcementMode: VALID_ENFORCEMENT.has(rawCfg.enforcementMode as EnforcementMode)
      ? (rawCfg.enforcementMode as EnforcementMode)
      : defaultConfig.enforcementMode,
    includeSpacedReviews:
      typeof rawCfg.includeSpacedReviews === 'boolean'
        ? rawCfg.includeSpacedReviews
        : defaultConfig.includeSpacedReviews,
    pacePreset: VALID_PACE_PRESETS.has(rawCfg.pacePreset as StudyPacePreset)
      ? (rawCfg.pacePreset as StudyPacePreset)
      : defaultConfig.pacePreset,
  };

  const defaultPrefs = buildDefaultNotificationPrefs();
  const rawPrefs =
    obj.notificationPrefs && typeof obj.notificationPrefs === 'object' && !Array.isArray(obj.notificationPrefs)
      ? (obj.notificationPrefs as Record<string, unknown>)
      : {};

  const notificationPrefs: NotificationPreferences = {
    inAppToasts: typeof rawPrefs.inAppToasts === 'boolean' ? rawPrefs.inAppToasts : defaultPrefs.inAppToasts,
    soundChimes: typeof rawPrefs.soundChimes === 'boolean' ? rawPrefs.soundChimes : defaultPrefs.soundChimes,
    browserNotifications:
      typeof rawPrefs.browserNotifications === 'boolean'
        ? rawPrefs.browserNotifications
        : defaultPrefs.browserNotifications,
    tabTitleTimer: typeof rawPrefs.tabTitleTimer === 'boolean' ? rawPrefs.tabTitleTimer : defaultPrefs.tabTitleTimer,
    idleReminderMinutes: clampInt(rawPrefs.idleReminderMinutes, 0, 30, defaultPrefs.idleReminderMinutes),
    quietHoursEnabled:
      typeof rawPrefs.quietHoursEnabled === 'boolean' ? rawPrefs.quietHoursEnabled : defaultPrefs.quietHoursEnabled,
    quietHoursStart: sanitizeTimeString(rawPrefs.quietHoursStart, defaultPrefs.quietHoursStart),
    quietHoursEnd: sanitizeTimeString(rawPrefs.quietHoursEnd, defaultPrefs.quietHoursEnd),
    mutedUntilMs: null,
  };

  const blocks: ScheduledStudyBlock[] = [];
  if (Array.isArray(obj.blocks)) {
    for (const item of obj.blocks.slice(0, 300)) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const b = item as Record<string, unknown>;
      const lessonId = Number(b.lessonId);
      const date = sanitizeDateKey(b.date);
      const kind = b.kind as StudyBlockKind;
      const status = b.status as StudyBlockStatus;
      if (
        typeof b.id !== 'string' ||
        !b.id.trim() ||
        !VALID_LESSON_IDS.has(lessonId) ||
        !date ||
        !VALID_BLOCK_KINDS.has(kind) ||
        !VALID_BLOCK_STATUS.has(status)
      ) {
        continue;
      }
      const courseId = isValidCourseId(b.courseId) ? b.courseId : undefined;
      const moduleId =
        typeof b.moduleId === 'string' && MODULE_ID_RE.test(b.moduleId) ? b.moduleId : undefined;
      const taskIds = Array.isArray(b.taskIds)
        ? b.taskIds.filter((t): t is string => typeof t === 'string' && isValidPlannerTaskId(t))
        : undefined;
      const skillFocus = VALID_SKILLS.has(b.skillFocus as PlannerSkillFocus)
        ? (b.skillFocus as PlannerSkillFocus)
        : undefined;

      blocks.push({
        id: sanitizeUntrustedRuleText(b.id, 96),
        ...(courseId ? { courseId } : {}),
        ...(moduleId ? { moduleId } : {}),
        date,
        startTime: sanitizeTimeString(b.startTime, config.preferredStartTime),
        durationMinutes: clampInt(b.durationMinutes, 5, 180, config.focusBlockMinutes),
        kind,
        lessonId,
        title: sanitizeUntrustedRuleText(typeof b.title === 'string' ? b.title : '', 140) || `Lesson ${lessonId} Block`,
        subtitle: sanitizeUntrustedRuleText(typeof b.subtitle === 'string' ? b.subtitle : '', 200),
        ...(taskIds && taskIds.length > 0 ? { taskIds } : {}),
        ...(skillFocus ? { skillFocus } : {}),
        ...(typeof b.reviewIntervalDays === 'number' && Number.isFinite(b.reviewIntervalDays)
          ? { reviewIntervalDays: clampInt(b.reviewIntervalDays, 1, 30, 1) }
          : {}),
        status: status === 'in-progress' ? 'scheduled' : status,
        ...(typeof b.completedAt === 'number' && Number.isFinite(b.completedAt)
          ? { completedAt: Math.floor(b.completedAt) }
          : {}),
        ...(typeof b.actualMinutes === 'number' && Number.isFinite(b.actualMinutes)
          ? { actualMinutes: clampInt(b.actualMinutes, 1, 240, config.focusBlockMinutes) }
          : {}),
      });
    }
  }

  const sessionLogs: StudySessionLog[] = [];
  if (Array.isArray(obj.sessionLogs)) {
    for (const item of obj.sessionLogs.slice(0, 120)) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const l = item as Record<string, unknown>;
      const lessonId = Number(l.lessonId);
      const kind = l.kind as StudyBlockKind;
      if (
        typeof l.id !== 'string' ||
        !l.id.trim() ||
        !VALID_LESSON_IDS.has(lessonId) ||
        !VALID_BLOCK_KINDS.has(kind) ||
        typeof l.startedAt !== 'number' ||
        !Number.isFinite(l.startedAt) ||
        typeof l.endedAt !== 'number' ||
        !Number.isFinite(l.endedAt)
      ) {
        continue;
      }
      const courseId = isValidCourseId(l.courseId) ? l.courseId : undefined;
      sessionLogs.push({
        id: sanitizeUntrustedRuleText(l.id, 96),
        blockId: typeof l.blockId === 'string' ? sanitizeUntrustedRuleText(l.blockId, 96) : null,
        ...(courseId ? { courseId } : {}),
        lessonId,
        kind,
        title: sanitizeUntrustedRuleText(typeof l.title === 'string' ? l.title : '', 140) || `Lesson ${lessonId} Session`,
        startedAt: Math.floor(l.startedAt),
        endedAt: Math.floor(Math.max(l.startedAt, l.endedAt)),
        focusedSeconds: clampInt(l.focusedSeconds, 0, 86_400, 0),
        completed: Boolean(l.completed),
        ...(typeof l.abandonReason === 'string' && l.abandonReason.trim()
          ? { abandonReason: sanitizeUntrustedRuleText(l.abandonReason, 240) }
          : {}),
      });
    }
  }

  return {
    isConfigured: Boolean(obj.isConfigured),
    createdAt: typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? Math.floor(obj.createdAt) : null,
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? Math.floor(obj.updatedAt) : null,
    config,
    blocks,
    sessionLogs,
    notificationPrefs,
  };
}

/**
 * Reconciles Study Planner state after restoring a Progress Backup across all courses.
 */
export function reconcilePlannerAfterProgressImport(params: {
  importedPlannerState?: PlannerBackupSnapshot;
  currentPlannerState: PlannerState;
  activeCourseId?: CourseId;
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress | null>>;
  probabilityProgress?: MathCourseProgress | null;
  signalsProgress?: MathCourseProgress | null;
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  masteryStats: MasteryStats;
  todayKey?: string;
  nowMs?: number;
}): { nextState: PlannerState; restoredFromBackup: boolean; reconciledPendingCount: number } {
  const nowMs = params.nowMs ?? Date.now();
  const todayKey = params.todayKey ?? toLocalDateKey(new Date(nowMs));
  const baseDefault = buildDefaultPlannerState(todayKey);

  const source = params.importedPlannerState ?? params.currentPlannerState;
  const restoredFromBackup = Boolean(params.importedPlannerState);

  if (!source.isConfigured) {
    return {
      restoredFromBackup,
      reconciledPendingCount: 0,
      nextState: {
        ...baseDefault,
        isConfigured: false,
        createdAt: source.createdAt,
        updatedAt: nowMs,
        config: source.config,
        blocks: [],
        sessionLogs: source.sessionLogs,
        notificationPrefs: source.notificationPrefs,
        timer: {
          ...baseDefault.timer,
          plannedSeconds: source.config.focusBlockMinutes * 60,
          remainingSeconds: source.config.focusBlockMinutes * 60,
        },
      },
    };
  }

  const distinctCourses = [...new Set(source.blocks.map((b) => b.courseId ?? 'rust'))];
  const coursesToReconcile: CourseId[] =
    distinctCourses.length > 0 ? distinctCourses : [params.activeCourseId ?? 'rust'];
  let rollingBlocks: ScheduledStudyBlock[] = source.blocks;
  let effectiveDailyMinutes = source.config.dailyMinutes;

  const resolvedMathByCourse: Partial<Record<MathCourseId, MathCourseProgress | null>> = {
    probability: params.mathProgressByCourse?.probability ?? params.probabilityProgress,
    'signals-systems': params.mathProgressByCourse?.['signals-systems'] ?? params.signalsProgress,
    ...(params.mathProgressByCourse ?? {}),
  };

  const activeRustLessons = getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS;
  for (const courseId of coursesToReconcile) {
    const customUnits = buildCourseStudyUnits({
      courseId,
      focusBlockMinutes: source.config.focusBlockMinutes,
      rustLessons: activeRustLessons,
      completedLessons: params.completedLessons,
      completedTaskIds: params.completedTaskIds,
      staleTaskIds: params.staleTaskIds,
      mathProgressByCourse: resolvedMathByCourse,
      probabilityProgress: params.probabilityProgress,
      signalsProgress: params.signalsProgress,
      cramMode: source.config.dailyMinutes >= 480,
    });
    const gen = generateAdaptiveStudyPlan({
      config: source.config,
      lessons: activeRustLessons,
      completedLessons: params.completedLessons,
      completedTaskIds: params.completedTaskIds,
      staleTaskIds: params.staleTaskIds,
      masteryStats: params.masteryStats,
      todayKey,
      existingCompletedBlocks: rollingBlocks,
      courseId,
      customUnits,
      mathProgressByCourse: resolvedMathByCourse,
      probabilityProgress: params.probabilityProgress,
      signalsProgress: params.signalsProgress,
    });
    rollingBlocks = gen.blocks;
    effectiveDailyMinutes = gen.effectiveDailyMinutes;
  }

  const resolvedConfig: StudyPlanConfig = {
    ...source.config,
    dailyMinutes: effectiveDailyMinutes,
  };

  const rebalanced = rebalanceOverdueBlocks({
    blocks: rollingBlocks,
    config: resolvedConfig,
    todayKey,
  });

  const reconciledPendingCount = rebalanced.blocks.filter((b) => b.status !== 'completed').length;

  return {
    restoredFromBackup,
    reconciledPendingCount,
    nextState: {
      ...baseDefault,
      isConfigured: true,
      createdAt: source.createdAt ?? nowMs,
      updatedAt: nowMs,
      config: resolvedConfig,
      blocks: rebalanced.blocks,
      sessionLogs: source.sessionLogs,
      notificationPrefs: source.notificationPrefs,
      timer: {
        ...baseDefault.timer,
        plannedSeconds: resolvedConfig.focusBlockMinutes * 60,
        remainingSeconds: resolvedConfig.focusBlockMinutes * 60,
      },
    },
  };
}
