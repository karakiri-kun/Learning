import { IEEE_STANDALONE_LESSON_IDS } from '../data/courseSummaryCatalog';
import type {
  LessonSpec,
  MasteryStats,
  PlannerNotification,
  PlannerState,
  RustRuntimeInfo,
} from '../types/workbench';
import type { CampFrontierProgress } from '../utils/masteryEngine';

const LIGHT_RUST_LESSONS_META: readonly (readonly [number, string, string, string])[] = [
  [1, 'bool', 'First Steps in Rust, Bindings & Booleans', '§10.1.1'],
  [2, 'Numbers', 'Numeric Types & Literals', '§10.1.2'],
  [3, 'char', 'Character Type & Literals', '§10.1.3'],
  [4, 'Tuples', 'Tuple Types & Unit Type', '§10.1.6'],
  [5, 'Arrays', 'Fixed-Size Array Types', '§10.1.7'],
  [6, 'Type Casts', 'Type Casting & Type Alignment (as)', '§8.2.15'],
  [7, 'Comparisons', 'Comparison Operators', '§8.2.8'],
  [8, 'Logical Ops', 'Logical & Boolean Operators', '§8.2.4'],
  [9, 'Binary & Fractions', 'Nibble-to-Hex Grouping, Binary Fractions & Scientific Notation', 'Track II'],
  [10, 'Shifts, Masks & Bits', 'Bit Shifts, Masks & Peeking Inside Floats (<<, >>, &, |, .to_bits())', 'Track II'],
  [11, 'IEEE 754 Levels & Precision', 'Why Floats Run Out of Precision (IEEE 754 Radix & Quantum)', 'IEEE 754 §3.1'],
  [12, 'Binary32/64 Bit Layout', 'Inside a 32-Bit Float (Sign, Exponent & Fraction Bits)', 'IEEE 754 §3.4'],
  [13, 'Subnormals & Signed Zero', 'Reaching Zero Smoothly (Subnormal Numbers & Signed Zeros)', 'IEEE 754 §3.3'],
  [14, 'Infinities, NaNs & Cohorts', 'Handling Overflow, Errors & Exact Decimals (Inf, NaN & Decimal64)', 'IEEE 754 §3.4(a)–(b)'],
];

const EMPTY_TOPIC_CHECK = { match: () => true, mismatchReason: '' };

export const LIGHT_DEFAULT_RUST_RUNTIME: RustRuntimeInfo = {
  rustEdition: '2021',
  executionBackend: 'rust-playground',
};

export const LIGHT_DEFAULT_MASTERY_STATS: MasteryStats = {
  totalAnswered: 0,
  totalCorrect: 0,
  missedQuestionIds: [],
  bySkill: {},
  bestSprintPct: null,
  sprintsCompleted: 0,
  missedProgress: {},
  seenQuestionIds: [],
  passedQuestionIds: [],
  solvedDrillIds: [],
  drillPassHistory: [],
  cumulativeSprintHistory: [],
  taskMastery: {},
};

export const LIGHT_DEFAULT_CAMP_FRONTIER: CampFrontierProgress = {
  frontierDepth: 1,
  peakFrontierDepth: 1,
  sessionsCompleted: 0,
  totalRoundsPassed: 0,
  totalRoundsAttempted: 0,
  provenNuances: [],
  shakyNuances: [],
  recentComboSignatures: [],
};

export const LIGHT_PLACEHOLDER_LESSONS: readonly LessonSpec[] = LIGHT_RUST_LESSONS_META.map(
  ([id, shortLabel, title, sectionRef]) => ({
    id,
    slug: `lesson-${id}`,
    contentRevision: 1,
    shortLabel,
    title,
    track: id <= 5 ? 'rust-core' : id <= 10 ? 'expressions-bits' : 'ieee-754',
    sections: [sectionRef],
    summary: '',
    everydayAnalogy: '',
    syntaxBreakdownTitle: '',
    syntaxBreakdown: [],
    howToCode: [],
    compilerMentalModel: '',
    glossaryTerms: [],
    referenceNotes: [],
    specTableHeading: '',
    specTable: [],
    starterCode: '',
    coachNote: '',
    primarySkill: 'mutability-shadowing',
    crossLessonKeywords: /$^/,
    topicCheck: EMPTY_TOPIC_CHECK,
    miniTasks: [
      { id: `l${id}-t1`, slug: `l${id}-t1`, stepNumber: 1, level: 'Warm-up', title: 'Step 1', goal: '', hint: '', starterCode: '', expectedCue: '' },
      { id: `l${id}-t2`, slug: `l${id}-t2`, stepNumber: 2, level: 'Hands-on', title: 'Step 2', goal: '', hint: '', starterCode: '', expectedCue: '' },
      { id: `l${id}-t3`, slug: `l${id}-t3`, stepNumber: 3, level: 'Fix the Error', title: 'Step 3', goal: '', hint: '', starterCode: '', expectedCue: '' },
    ],
  })
);

function safeReadJson(key: string): unknown {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function hasCloudSyncEnabledHint(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem('rbw_cloud_sync_enabled_v1') === '1';
  } catch {
    return false;
  }
}

export interface LightRustProgressSummary {
  activeLessonId: number;
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  editorSplitPct: number;
  ieeeCompletedLessonsCount: number;
}

export function readInitialRustProgressSummary(): LightRustProgressSummary {
  const rawLessonId = safeReadJson('rbw.activeLessonId.v1');
  const activeLessonId =
    typeof rawLessonId === 'number' &&
    Number.isInteger(rawLessonId) &&
    rawLessonId >= 1 &&
    rawLessonId <= LIGHT_PLACEHOLDER_LESSONS.length
      ? rawLessonId
      : 1;

  const rawCompleted = safeReadJson('rbw.completedLessons.v1');
  const completedLessons = Array.isArray(rawCompleted)
    ? [...new Set(rawCompleted.filter((x): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= 14))]
    : [];

  const rawTasks = safeReadJson('rbw.completedTasks.v2');
  const completedTaskIds = Array.isArray(rawTasks)
    ? [...new Set(rawTasks.filter((x): x is string => typeof x === 'string'))]
    : [];

  const rawStale = safeReadJson('rbw.staleTaskIds.v1');
  const staleTaskIds = Array.isArray(rawStale)
    ? [...new Set(rawStale.filter((x): x is string => typeof x === 'string'))]
    : [];

  const rawSplit = safeReadJson('rbw.editorSplitPct.v1');
  const editorSplitPct =
    typeof rawSplit === 'number' && Number.isFinite(rawSplit) && rawSplit >= 28 && rawSplit <= 76
      ? rawSplit
      : 55;

  const ieeeCompletedLessonsCount = completedLessons.filter((id) =>
    IEEE_STANDALONE_LESSON_IDS.includes(id)
  ).length;

  return {
    activeLessonId,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    editorSplitPct,
    ieeeCompletedLessonsCount,
  };
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface LightPlannerSummary {
  state: PlannerState;
  todayKey: string;
  todayFocusedMinutes: number;
  todayCompletedCount: number;
  totalFocusedMinutes: number;
  unreadCount: number;
  hasActiveState: boolean;
}

export function readInitialPlannerSummary(): LightPlannerSummary {
  const todayKey = getTodayDateKey();
  const defaultState: PlannerState = {
    isConfigured: false,
    createdAt: null,
    updatedAt: null,
    config: {
      goalMode: 'daily-budget',
      dailyMinutes: 60,
      targetFinishDate: null,
      studyDays: [0, 1, 2, 3, 4, 5, 6],
      preferredStartTime: '09:00',
      focusBlockMinutes: 25,
      breakMinutes: 5,
      enforcementMode: 'guided',
      includeSpacedReviews: true,
      pacePreset: 'steady',
    },
    blocks: [],
    sessionLogs: [],
    timer: {
      phase: 'idle',
      activeBlockId: null,
      activeCourseId: null,
      activeLessonId: null,
      activeBlockTitle: null,
      activeBlockKind: null,
      plannedSeconds: 1500,
      remainingSeconds: 1500,
      elapsedSeconds: 0,
      isRunning: false,
      startedAtMs: null,
      lastTickMs: null,
      halfwayNudged: false,
      finalStretchNudged: false,
      idleNudged: false,
      dailyCheckInDate: null,
    },
    notificationPrefs: {
      inAppToasts: true,
      soundChimes: true,
      browserNotifications: false,
      tabTitleTimer: true,
      idleReminderMinutes: 10,
      quietHoursEnabled: false,
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
      mutedUntilMs: null,
    },
    notifications: [],
    emittedDedupeKeys: {},
  };

  const raw = safeReadJson('rbw_study_planner_v1');
  if (!raw || typeof raw !== 'object') {
    return {
      state: defaultState,
      todayKey,
      todayFocusedMinutes: 0,
      todayCompletedCount: 0,
      totalFocusedMinutes: 0,
      unreadCount: 0,
      hasActiveState: false,
    };
  }

  const stored = raw as Partial<PlannerState>;
  const isConfigured = Boolean(stored.isConfigured);
  const blocks = Array.isArray(stored.blocks) ? stored.blocks : [];
  const notifications: PlannerNotification[] = Array.isArray(stored.notifications)
    ? stored.notifications
    : [];
  const sessionLogs = Array.isArray(stored.sessionLogs) ? stored.sessionLogs : [];
  const timer =
    stored.timer && typeof stored.timer === 'object'
      ? { ...defaultState.timer, ...stored.timer }
      : defaultState.timer;
  const config =
    stored.config && typeof stored.config === 'object'
      ? { ...defaultState.config, ...stored.config }
      : defaultState.config;
  const notificationPrefs =
    stored.notificationPrefs && typeof stored.notificationPrefs === 'object'
      ? { ...defaultState.notificationPrefs, ...stored.notificationPrefs }
      : defaultState.notificationPrefs;

  const unreadCount = notifications.filter((n) => !n.read).length;
  const todayStartMs = new Date(`${todayKey}T00:00:00`).getTime();
  const todayFocusedMinutes = Math.round(
    sessionLogs
      .filter((l) => l && typeof l.startedAt === 'number' && l.startedAt >= todayStartMs)
      .reduce((sum, l) => sum + (Number(l.focusedSeconds) || 0), 0) / 60
  );
  const totalFocusedMinutes = Math.round(
    sessionLogs.reduce((sum, l) => sum + (Number(l.focusedSeconds) || 0), 0) / 60
  );
  const todayCompletedCount = blocks.filter(
    (b) => b && b.date === todayKey && b.status === 'completed'
  ).length;
  const hasActiveState =
    isConfigured || timer.phase !== 'idle' || blocks.length > 0 || notifications.length > 0;

  return {
    state: {
      ...defaultState,
      ...stored,
      isConfigured,
      config,
      blocks,
      sessionLogs,
      timer,
      notificationPrefs,
      notifications,
      emittedDedupeKeys: stored.emittedDedupeKeys ?? {},
    },
    todayKey,
    todayFocusedMinutes,
    todayCompletedCount,
    totalFocusedMinutes,
    unreadCount,
    hasActiveState,
  };
}
