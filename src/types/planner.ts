import type { CourseId } from './course.ts';
import type { DrillSkillFocus } from './tutor.ts';

export type PlannerSkillFocus = Exclude<DrillSkillFocus, 'auto'>;

export type EnforcementMode = 'guided' | 'firm' | 'strict';

export type StudyBlockKind =
  | 'lesson-tasks'
  | 'mastery-gate'
  | 'spaced-review'
  | 'synthesis-sprint';

export type StudyBlockStatus = 'scheduled' | 'in-progress' | 'completed' | 'missed';

export type StudyPacePreset = 'steady' | 'accelerated' | 'intensive' | 'custom';

export type TimerPhase = 'idle' | 'focus' | 'break';

export interface StudyPlanConfig {
  /** Whether the user targets a finish date or sets a fixed daily minute budget. */
  goalMode: 'daily-budget' | 'target-date';
  /** Target daily focused minutes (15..600). */
  dailyMinutes: number;
  /** Optional target completion date (YYYY-MM-DD in local time). */
  targetFinishDate: string | null;
  /** Days of week available for study (0=Sun..6=Sat). */
  studyDays: number[];
  /** Preferred local start time in HH:MM (24h) for reminders & .ics export. */
  preferredStartTime: string;
  /** Default focus block length in minutes (15..90). */
  focusBlockMinutes: number;
  /** Short break length in minutes (3..20). */
  breakMinutes: number;
  /** Accountability enforcement level. */
  enforcementMode: EnforcementMode;
  /** Whether to auto-inject 1d/3d/7d spaced-repetition blocks for weak or missed skills. */
  includeSpacedReviews: boolean;
  /** Preset label for UI clarity. */
  pacePreset: StudyPacePreset;
}

export interface ScheduledStudyBlock {
  id: string;
  /** Course this study block belongs to (defaults to 'rust' for legacy blocks). */
  courseId?: CourseId;
  /** Optional module identifier for math/theory courses (e.g. 'prob-m1'). */
  moduleId?: string;
  /** Local date string YYYY-MM-DD. */
  date: string;
  /** Local HH:MM start time. */
  startTime: string;
  durationMinutes: number;
  kind: StudyBlockKind;
  lessonId: number;
  title: string;
  subtitle: string;
  taskIds?: string[];
  skillFocus?: PlannerSkillFocus;
  /** Spaced-repetition interval in days if kind === 'spaced-review'. */
  reviewIntervalDays?: number;
  status: StudyBlockStatus;
  completedAt?: number;
  actualMinutes?: number;
}

export interface StudySessionLog {
  id: string;
  blockId: string | null;
  courseId?: CourseId;
  lessonId: number;
  kind: StudyBlockKind;
  title: string;
  startedAt: number;
  endedAt: number;
  focusedSeconds: number;
  completed: boolean;
  abandonReason?: string;
}

export interface FocusTimerState {
  phase: TimerPhase;
  activeBlockId: string | null;
  activeCourseId?: CourseId | null;
  activeLessonId: number | null;
  activeBlockTitle: string | null;
  activeBlockKind: StudyBlockKind | null;
  plannedSeconds: number;
  remainingSeconds: number;
  elapsedSeconds: number;
  isRunning: boolean;
  startedAtMs: number | null;
  lastTickMs: number | null;
  halfwayNudged: boolean;
  finalStretchNudged: boolean;
  idleNudged: boolean;
  /** Last confirmed daily commitment date (YYYY-MM-DD) for Firm/Strict check-ins. */
  dailyCheckInDate: string | null;
}

export type NotificationCategory =
  | 'schedule'
  | 'timer'
  | 'pacing'
  | 'review'
  | 'lockin'
  | 'milestone';

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'urgent';

export type ChimeTone = 'start' | 'milestone' | 'complete' | 'nudge' | 'lockin';

export interface NotificationAction {
  label: string;
  kind:
    | 'open-plan'
    | 'start-next-block'
    | 'rebalance-overdue'
    | 'open-review'
    | 'return-to-focus'
    | 'start-break';
  blockId?: string;
  lessonId?: number;
}

export interface PlannerNotification {
  id: string;
  dedupeKey?: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  message: string;
  createdAt: number;
  read: boolean;
  action?: NotificationAction;
}

export interface NotificationPreferences {
  inAppToasts: boolean;
  soundChimes: boolean;
  browserNotifications: boolean;
  tabTitleTimer: boolean;
  idleReminderMinutes: number;
  quietHoursEnabled: boolean;
  quietHoursStart: string; // HH:MM
  quietHoursEnd: string; // HH:MM
  mutedUntilMs: number | null;
}

export interface LockInGuardViolation {
  attemptedTarget: string;
  reason: string;
  activeLessonId: number;
  activeBlockTitle: string;
}

export interface PlannerMetrics {
  todayKey: string;
  totalRemainingMinutes: number;
  remainingScheduledBlocks: number;
  completedBlocksCount: number;
  overdueBlocksCount: number;
  todayBlocksCount: number;
  todayCompletedCount: number;
  todayFocusedMinutes: number;
  totalFocusedMinutes: number;
  adherencePct: number;
  currentStreakDays: number;
  projectedFinishDate: string | null;
  daysToFinish: number | null;
  velocityMultiplier: number;
  nextDueBlock: ScheduledStudyBlock | null;
}

export interface PlannerState {
  isConfigured: boolean;
  createdAt: number | null;
  updatedAt: number | null;
  config: StudyPlanConfig;
  blocks: ScheduledStudyBlock[];
  sessionLogs: StudySessionLog[];
  timer: FocusTimerState;
  notificationPrefs: NotificationPreferences;
  notifications: PlannerNotification[];
  emittedDedupeKeys: Record<string, number>;
}
