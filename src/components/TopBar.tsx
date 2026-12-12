import { memo } from 'react';
import {
  CalendarClock,
  Home,
  Lock,
  Pause,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  Timer,
} from 'lucide-react';
import {
  usePlannerTopBarState,
  useShellState,
} from '../context/WorkbenchContext';
import { useCourseHubState } from '../context/courseHubContext';
import {
  IEEE754_CURATED_ITEM_ID_SET,
  IEEE754_TOTAL_ITEMS,
  LINALG_CURATED_ITEM_ID_SET,
  LINALG_TOTAL_ITEMS,
  PROBABILITY_CURATED_ITEM_ID_SET,
  PROBABILITY_TOTAL_ITEMS,
  SIGNALS_CURATED_ITEM_ID_SET,
  SIGNALS_TOTAL_ITEMS,
} from '../data/courseCatalog';
import { selectCourseProgressViewModel } from '../hooks/progress/courseLessonScope';
import { formatSecondsClock } from '../utils/studyPlannerEngine';
import { AudioMuteToggleButton } from './navigation/AudioMuteToggleButton';
import { TopBarAccountControl } from './navigation/TopBarAccountControl';
import { CourseSwitcher } from './CourseSwitcher';
import { NotificationCenterPopover } from './planner/NotificationCenterPopover';

interface TopBarProps {
  isHomeView?: boolean;
  activeContextLabel?: string;
  canOpenCourseHome?: boolean;
  totalLessons: number;
  completedCount: number;
  rustCompletedCount?: number;
  ieeeCompletedCount?: number;
  pendingUpgradeCount?: number;
  onGoHome?: () => void;
  onSelectCourse?: (courseId: import('../types/course').CourseId) => void;
  onOpenCourseHome?: () => void;
  onOpenUpgradeChecklist?: () => void;
  onOpenRulesModal: () => void;
  onPrefetchRulesModal?: () => void;
}

const TopBarPlannerControls = memo(function TopBarPlannerControls() {
  const {
    timer,
    enforcementMode,
    notifications,
    unreadCount,
    notificationPrefs,
    onOpenPlanTab,
    onPauseTimer,
    onResumeTimer,
    onMarkRead,
    onMarkAllRead,
    onClearAll,
    onToggleMute1h,
    onTriggerAction,
  } = usePlannerTopBarState();

  return (
    <>
      {timer.phase !== 'idle' && (
        <div
          data-testid="topbar-live-timer"
          style={
            timer.phase !== 'break'
              ? {
                  borderColor: 'color-mix(in srgb, var(--course-accent) 60%, transparent)',
                  backgroundColor: 'color-mix(in srgb, var(--course-accent) 14%, var(--surface-panel))',
                }
              : undefined
          }
          className={`h-8 flex items-center gap-1.5 pl-2.5 pr-1 rounded-md border text-xs font-mono tabular-nums whitespace-nowrap shrink-0 ${
            timer.phase === 'break'
              ? 'bg-sky-500/10 border-sky-500/35 text-sky-200'
              : 'text-[var(--text-primary)]'
          }`}
        >
          <button
            type="button"
            onClick={onOpenPlanTab}
            title="Click to view active timer in Study Plan"
            className="h-7 flex items-center gap-1.5 hover:text-white transition-colors"
          >
            {enforcementMode === 'strict' && timer.phase === 'focus' && timer.isRunning ? (
              <Lock
                className="w-3 h-3"
                style={{ color: 'var(--course-accent)' }}
                aria-hidden="true"
              />
            ) : (
              <Timer
                className="w-3.5 h-3.5"
                style={{ color: 'var(--course-accent)' }}
                aria-hidden="true"
              />
            )}
            <span>{formatSecondsClock(timer.remainingSeconds)}</span>
            {timer.activeBlockTitle && (
              <span className="hidden xl:inline text-xs font-sans text-[var(--text-secondary)] max-w-[160px] truncate">
                · {timer.activeBlockTitle}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={timer.isRunning ? onPauseTimer : onResumeTimer}
            aria-label={timer.isRunning ? 'Pause focus timer' : 'Resume focus timer'}
            className="h-7 w-7 inline-flex items-center justify-center rounded hover:bg-white/10 text-[var(--text-primary)]"
          >
            {timer.isRunning ? (
              <Pause className="w-3 h-3" aria-hidden="true" />
            ) : (
              <Play className="w-3 h-3 fill-current" aria-hidden="true" />
            )}
          </button>
        </div>
      )}

      <button
        type="button"
        data-testid="topbar-open-plan-btn"
        onClick={onOpenPlanTab}
        title="Open centralized Study Plan, Calendar & Focus Timer"
        aria-label="Open Study Plan"
        className="h-8 px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.03] hover:bg-white/[0.08] border border-[var(--border-subtle)] rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
      >
        <CalendarClock
          className="w-3.5 h-3.5 shrink-0"
          style={{ color: 'var(--course-accent)' }}
          aria-hidden="true"
        />
        <span className="hidden sm:inline">Study Plan</span>
      </button>

      <NotificationCenterPopover
        notifications={notifications}
        unreadCount={unreadCount}
        prefs={notificationPrefs}
        onMarkRead={onMarkRead}
        onMarkAllRead={onMarkAllRead}
        onClearAll={onClearAll}
        onToggleMute1h={onToggleMute1h}
        onTriggerAction={(action) => onTriggerAction(action)}
        onOpenPlannerSettings={onOpenPlanTab}
      />
    </>
  );
});

export const TopBar = memo(function TopBar({
  isHomeView = false,
  activeContextLabel,
  canOpenCourseHome = false,
  totalLessons,
  completedCount,
  rustCompletedCount = completedCount,
  ieeeCompletedCount = 0,
  pendingUpgradeCount = 0,
  onGoHome,
  onSelectCourse,
  onOpenCourseHome,
  onOpenUpgradeChecklist,
  onOpenRulesModal,
  onPrefetchRulesModal,
}: TopBarProps) {
  const {
    activeCourseId,
    activeCourse,
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    ieee754Progress,
  } = useCourseHubState();
  const { onGuardedSelectCourse } = useShellState();

  const isCodeLab = activeCourse.labMode === 'rustc';
  const showUpgradeCheck =
    isCodeLab && pendingUpgradeCount > 0 && completedCount > 0 && onOpenUpgradeChecklist;

  const { progressByCourse } = selectCourseProgressViewModel({
    activeCourseId,
    activeCourseLabMode: activeCourse.labMode,
    activeCourseCode: activeCourse.courseCode,
    completedCount,
    totalLessons,
    rustCompletedCount,
    ieeeCompletedCount,
    probCuratedIndex: PROBABILITY_CURATED_ITEM_ID_SET,
    probTotal: PROBABILITY_TOTAL_ITEMS,
    probabilityProgress,
    snsCuratedIndex: SIGNALS_CURATED_ITEM_ID_SET,
    snsTotal: SIGNALS_TOTAL_ITEMS,
    signalsProgress,
    linalgCuratedIndex: LINALG_CURATED_ITEM_ID_SET,
    linalgTotal: LINALG_TOTAL_ITEMS,
    linalgProgress,
    ieeeMathCuratedIndex: IEEE754_CURATED_ITEM_ID_SET,
    ieeeMathTotal: IEEE754_TOTAL_ITEMS,
    ieeeMathProgress: ieee754Progress,
  });

  return (
    <header
      data-testid="app-top-shell"
      className="h-12 shrink-0 bg-[var(--surface-panel)] border-b border-[var(--border-subtle)] px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4 relative z-30"
    >
      {/* Left Context Compartment: Mobile Home + Course Breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 min-w-0">
        {onGoHome && (
          <button
            type="button"
            data-testid="topbar-home-btn"
            onClick={onGoHome}
            aria-label="Home"
            title="Home"
            className={`md:hidden h-8 px-2 rounded-md inline-flex items-center gap-1.5 shrink-0 text-xs font-medium transition-colors ${
              isHomeView
                ? 'bg-white/[0.08] text-white'
                : 'text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Home className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Home</span>
          </button>
        )}

        {onGoHome && (
          <span aria-hidden="true" className="md:hidden text-white/20 select-none">
            /
          </span>
        )}

        {isHomeView && (
          <div className="hidden md:flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
            <span>Home</span>
          </div>
        )}

        {/* Mobile-only Course Switcher (desktop uses the left navigation rail exclusively) */}
        <div className="md:hidden">
          <CourseSwitcher
            activeCourseId={activeCourseId}
            progressByCourse={progressByCourse}
            onSelectCourse={(targetCourseId) => {
              if (onSelectCourse) {
                onSelectCourse(targetCourseId);
              } else {
                onGuardedSelectCourse(targetCourseId);
              }
            }}
          />
        </div>

        {/* Desktop breadcrumb: static course label -> Course Home -> active tab/lesson */}
        {!isHomeView && (
          <div className="hidden md:flex items-center gap-2 min-w-0 text-xs">
            {canOpenCourseHome && onOpenCourseHome ? (
              <button
                type="button"
                data-testid="topbar-course-home-btn"
                onClick={onOpenCourseHome}
                className="font-medium text-[var(--text-primary)] hover:text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-[2px] inline-block shrink-0"
                  style={{ backgroundColor: activeCourse.accentColor }}
                />
                <span>{activeCourse.shortTitle}</span>
              </button>
            ) : (
              <span className="font-medium text-[var(--text-primary)] inline-flex items-center gap-2 whitespace-nowrap shrink-0">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-[2px] inline-block shrink-0"
                  style={{ backgroundColor: activeCourse.accentColor }}
                />
                <span>{activeCourse.shortTitle}</span>
              </span>
            )}
            <span aria-hidden="true" className="text-white/20 select-none">
              /
            </span>
            {canOpenCourseHome && onOpenCourseHome ? (
              <>
                <button
                  type="button"
                  onClick={onOpenCourseHome}
                  className="text-[var(--text-secondary)] hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Course Home
                </button>
                <span aria-hidden="true" className="text-white/20 select-none">
                  /
                </span>
                <span className="font-mono text-[var(--text-muted)] truncate max-w-[240px]">
                  {activeContextLabel}
                </span>
              </>
            ) : (
              <span className="font-mono text-[var(--text-muted)] whitespace-nowrap">
                Course Home
              </span>
            )}
          </div>
        )}
      </div>

      {/* Right Global Utility Compartment */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
        {showUpgradeCheck && (
          <button
            type="button"
            data-testid="topbar-upgrade-indicator"
            onClick={onOpenUpgradeChecklist}
            title="View pending curriculum v4 updates & mastery gates"
            aria-label={`${pendingUpgradeCount} curriculum v4 checks require verification`}
            className="h-8 px-2.5 text-xs font-medium text-amber-300 bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/25 rounded-md whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors"
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {pendingUpgradeCount} v4 {pendingUpgradeCount === 1 ? 'check' : 'checks'}
            </span>
          </button>
        )}

        <TopBarPlannerControls />

        {/* Mobile-only Sound & Preferences (desktop holds a single instance in the sidebar footer) */}
        <div className="md:hidden flex items-center gap-1">
          <AudioMuteToggleButton variant="topbar" />
          <button
            type="button"
            onClick={onOpenRulesModal}
            onPointerEnter={() => onPrefetchRulesModal?.()}
            onFocus={() => onPrefetchRulesModal?.()}
            aria-label="Preferences"
            title="Preferences"
            className="h-8 px-2 text-xs font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <span aria-hidden="true" className="hidden sm:inline-block w-px h-4 bg-white/[0.08] mx-0.5" />

        <TopBarAccountControl />
      </div>
    </header>
  );
});
