import { memo, useEffect, useRef, useState } from 'react';
import {
  Lock,
  LogOut,
  Pause,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  Timer,
  User,
} from 'lucide-react';
import { useCloudAccountState, usePlannerTopBarState } from '../context/WorkbenchContext';
import { useCourseHubState } from '../context/courseHubContext';
import { IEEE_STANDALONE_LESSON_IDS, PROBABILITY_TOTAL_ITEMS } from '../data/courseCatalog';
import { DEFAULT_LESSONS } from '../data/curriculum';
import { formatSecondsClock } from '../utils/studyPlannerEngine';
import { CourseSwitcher } from './CourseSwitcher';
import { NotificationCenterPopover } from './planner/NotificationCenterPopover';

interface TopBarProps {
  totalLessons: number;
  completedCount: number;
  rustCompletedCount?: number;
  ieeeCompletedCount?: number;
  pendingUpgradeCount?: number;
  onOpenUpgradeChecklist?: () => void;
  onOpenRulesModal: () => void;
  onPrefetchRulesModal?: () => void;
}

const TopBarAccountControl = memo(function TopBarAccountControl() {
  const { user, isBusy, authError, signIn, signOut } = useCloudAccountState();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  if (!user) {
    return (
      <button
        type="button"
        data-testid="topbar-account-signin"
        onClick={() => void signIn()}
        disabled={isBusy}
        title={authError ?? 'Sign in with Google to save progress across devices'}
        aria-label="Sign in with Google"
        className="px-2.5 py-1.5 text-xs font-medium text-[#D1D5DB] hover:text-[#F3F4F6] bg-[#1C1F26] hover:bg-[#262A33] border border-[#2D313B] rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B]"
      >
        <User className="w-3.5 h-3.5 text-[#9CA3AF]" aria-hidden="true" />
        <span>{isBusy ? 'Signing in…' : 'Sign in'}</span>
      </button>
    );
  }

  const initial = (user.displayName || user.email || 'U').trim().charAt(0).toUpperCase();

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        data-testid="topbar-account-menu"
        onClick={() => setMenuOpen((v) => !v)}
        aria-expanded={menuOpen}
        aria-label="Account menu"
        title={user.displayName || user.email}
        className="px-2 py-1 text-xs font-medium text-[#ECEEF2] bg-[#1C1F26] hover:bg-[#262A33] border border-[#2D313B] rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B]"
      >
        {user.photoUrl ? (
          <img
            src={user.photoUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-4 h-4 rounded-full object-cover shrink-0"
          />
        ) : (
          <span className="w-4 h-4 rounded-full bg-[#E05A2B]/25 text-[#F8D0C0] text-[10px] font-semibold flex items-center justify-center shrink-0">
            {initial}
          </span>
        )}
        <span className="hidden lg:inline max-w-[110px] truncate">
          {user.displayName || user.email}
        </span>
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 w-56 rounded-lg bg-[#1A1D24] border border-[#2E323C] shadow-xl p-2 z-50"
        >
          <div className="px-2 py-1.5 border-b border-[#272B34] mb-1">
            <p className="text-xs font-medium text-[#F3F4F6] truncate">
              {user.displayName || 'Signed in'}
            </p>
            <p className="text-[11px] text-[#9CA3AF] truncate">{user.email}</p>
          </div>
          {authError && (
            <p className="px-2 py-1 text-[11px] text-amber-300">{authError}</p>
          )}
          <button
            type="button"
            role="menuitem"
            disabled={isBusy}
            onClick={() => {
              setMenuOpen(false);
              void signOut();
            }}
            className="w-full px-2 py-1.5 rounded text-left text-xs text-[#D1D5DB] hover:bg-[#252932] hover:text-white flex items-center gap-2 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 text-[#9CA3AF]" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      )}
    </div>
  );
});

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
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-mono tabular-nums whitespace-nowrap shrink-0 ${
            timer.phase === 'break'
              ? 'bg-sky-500/10 border-sky-500/35 text-sky-200'
              : 'bg-[#281E1A] border-[#E05A2B]/60 text-[#F8D0C0]'
          }`}
        >
          <button
            type="button"
            onClick={onOpenPlanTab}
            title="Click to view active timer in Study Plan"
            className="flex items-center gap-1.5 hover:text-white transition-colors"
          >
            {enforcementMode === 'strict' && timer.phase === 'focus' && timer.isRunning ? (
              <Lock className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
            ) : (
              <Timer className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
            )}
            <span>{formatSecondsClock(timer.remainingSeconds)}</span>
            {timer.activeBlockTitle && (
              <span className="hidden lg:inline text-[11px] font-sans text-[#D5C3BC] max-w-[160px] truncate">
                · {timer.activeBlockTitle}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={timer.isRunning ? onPauseTimer : onResumeTimer}
            aria-label={timer.isRunning ? 'Pause focus timer' : 'Resume focus timer'}
            className="p-0.5 rounded hover:bg-white/10 text-[#F3F4F6]"
          >
            {timer.isRunning ? (
              <Pause className="w-3 h-3" aria-hidden="true" />
            ) : (
              <Play className="w-3 h-3 fill-current" aria-hidden="true" />
            )}
          </button>
        </div>
      )}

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
  totalLessons,
  completedCount,
  rustCompletedCount = completedCount,
  ieeeCompletedCount = 0,
  pendingUpgradeCount = 0,
  onOpenUpgradeChecklist,
  onOpenRulesModal,
  onPrefetchRulesModal,
}: TopBarProps) {
  const { activeCourseId, activeCourse, selectCourse, probabilityProgress } = useCourseHubState();
  const probTotal = PROBABILITY_TOTAL_ITEMS;
  const probDone =
    probabilityProgress.completedProblemIds.length + probabilityProgress.passedTrapIds.length;

  const isCodeLab = activeCourse.labMode === 'rustc';
  const showUpgradeCheck =
    isCodeLab && pendingUpgradeCount > 0 && completedCount > 0 && onOpenUpgradeChecklist;

  const progressText =
    activeCourseId === 'probability'
      ? `${probDone}/${probTotal} verified`
      : activeCourse.labMode === 'coming-soon'
        ? activeCourse.courseCode
        : `${completedCount}/${totalLessons} verified`;

  return (
    <header className="h-12 shrink-0 bg-[#15171B] border-b border-[#2A2D34] px-3 sm:px-4 lg:px-5 flex items-center justify-between gap-3 relative z-30">
      {/* Zone 1: Brand Wordmark + Course Switcher */}
      <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0 min-w-0">
        <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-[2px] inline-block shrink-0"
            style={{ backgroundColor: activeCourse.accentColor }}
          />
          <span className="font-[var(--font-display)] text-[14px] sm:text-[15px] font-semibold tracking-tight text-[#F3F4F6]">
            <span className="hidden lg:inline">Mastery Workbench</span>
            <span className="lg:hidden">Workbench</span>
          </span>
        </div>

        <span aria-hidden="true" className="text-[#363B47] select-none">
          /
        </span>

        <CourseSwitcher
          activeCourseId={activeCourseId}
          progressByCourse={{
            rust: { done: rustCompletedCount, total: DEFAULT_LESSONS.length },
            ieee754: { done: ieeeCompletedCount, total: IEEE_STANDALONE_LESSON_IDS.length },
            probability: { done: probDone, total: probTotal },
          }}
          onSelectCourse={selectCourse}
        />
      </div>

      {/* Zone 2 & 3: Quiet Progress, Live Sprint Timer, Alerts, Account & Rules */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 min-w-0">
        <span
          data-testid="topbar-course-progress"
          className="hidden sm:inline text-xs text-[#8B92A0] whitespace-nowrap shrink-0 font-mono tabular-nums"
          aria-label={`Progress: ${progressText}`}
        >
          {progressText}
        </span>

        {showUpgradeCheck && (
          <button
            type="button"
            data-testid="topbar-upgrade-indicator"
            onClick={onOpenUpgradeChecklist}
            title="View pending curriculum v4 updates & mastery gates"
            aria-label={`${pendingUpgradeCount} curriculum v4 checks require verification`}
            className="px-2 py-1 text-[11px] font-mono font-semibold text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 rounded-[4px] whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B]"
          >
            <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>
              {pendingUpgradeCount} v4 {pendingUpgradeCount === 1 ? 'check' : 'checks'}
            </span>
          </button>
        )}

        <TopBarPlannerControls />

        <TopBarAccountControl />

        {isCodeLab && (
          <button
            type="button"
            onClick={onOpenRulesModal}
            onPointerEnter={() => onPrefetchRulesModal?.()}
            onFocus={() => onPrefetchRulesModal?.()}
            aria-label="Edit Curriculum Rules"
            title="Edit Curriculum Rules"
            className="tactile-surface px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#20232A] hover:bg-[#2A2E38] border border-[#323640] rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
            <span className="hidden sm:inline">Rules</span>
          </button>
        )}
      </div>
    </header>
  );
});
