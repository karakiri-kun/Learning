import { memo, useEffect, useRef, useState } from 'react';
import {
  CalendarClock,
  Lock,
  LogOut,
  Pause,
  Play,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Timer,
  User,
} from 'lucide-react';
import { useCloudAccountState, usePlannerTopBarState } from '../context/WorkbenchContext';
import { useCourseHubState } from '../context/courseHubContext';
import { useGovernanceState } from '../context/governanceContext';
import {
  IEEE_STANDALONE_LESSON_IDS,
  PROBABILITY_TOTAL_ITEMS,
  SIGNALS_TOTAL_ITEMS,
} from '../data/courseCatalog';
import { CURATED_BANK_INDEX_BY_COURSE } from '../data/unifiedProblemBankDb';
import { DEFAULT_LESSONS } from '../data/curriculum';
import { formatSecondsClock } from '../utils/studyPlannerEngine';
import { handleMenuKeyDown } from '../utils/tablistKeyboard';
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
  const { appVersion, canInspectGovernance, openConsole } = useGovernanceState();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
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
        className="min-h-8 sm:min-h-9 px-2.5 sm:px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--surface-interactive)] hover:bg-white/[0.08] border border-[var(--border-strong)] rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
      >
        <User className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
        <span className="hidden sm:inline">{isBusy ? 'Signing in…' : 'Sign in'}</span>
      </button>
    );
  }

  const initial = (user.displayName || user.email || 'U').trim().charAt(0).toUpperCase();

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        data-testid="topbar-account-menu"
        onClick={() => setMenuOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !menuOpen) {
            e.preventDefault();
            setMenuOpen(true);
            requestAnimationFrame(() => {
              menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
            });
          }
        }}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label="Account menu"
        title={user.displayName || user.email}
        className="min-h-8 sm:min-h-9 px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] bg-[var(--surface-interactive)] hover:bg-white/[0.08] border border-[var(--border-strong)] rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
      >
        {user.photoUrl ? (
          <img
            src={user.photoUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-4 h-4 rounded-full object-cover shrink-0"
          />
        ) : (
          <span
            className="w-4 h-4 rounded-full text-white text-[11px] font-semibold flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'color-mix(in srgb, var(--course-accent) 45%, #11141A)' }}
          >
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
          onKeyDown={(e) => handleMenuKeyDown(e, () => setMenuOpen(false), triggerRef.current)}
          className="absolute right-0 top-full mt-1.5 w-56 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] shadow-xl p-2 z-50"
        >
          <div className="px-2 py-1.5 border-b border-[var(--border-subtle)] mb-1">
            <p className="text-xs font-medium text-[var(--text-primary)] truncate">
              {user.displayName || 'Signed in'}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">{user.email}</p>
          </div>
          {authError && (
            <p className="px-2 py-1 text-[11px] text-amber-300">{authError}</p>
          )}
          <button
            type="button"
            role="menuitem"
            data-testid="account-menu-whats-new"
            onClick={() => {
              setMenuOpen(false);
              openConsole('releases');
            }}
            className="w-full min-h-8 px-2 py-1.5 rounded text-left text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>What&apos;s new (v{appVersion})</span>
          </button>
          {canInspectGovernance && (
            <button
              type="button"
              role="menuitem"
              data-testid="account-menu-maintainer-console"
              onClick={() => {
                setMenuOpen(false);
                openConsole('health');
              }}
              className="w-full min-h-8 px-2 py-1.5 rounded text-left text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 transition-colors"
            >
              <Shield
                className="w-3.5 h-3.5"
                style={{ color: 'var(--course-accent)' }}
                aria-hidden="true"
              />
              <span>Maintainer Console</span>
            </button>
          )}
          <div className="my-1 border-t border-[var(--border-subtle)]" />
          <button
            type="button"
            role="menuitem"
            disabled={isBusy}
            onClick={() => {
              setMenuOpen(false);
              void signOut();
            }}
            className="w-full min-h-8 px-2 py-1.5 rounded text-left text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white flex items-center gap-2 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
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
          style={
            timer.phase !== 'break'
              ? {
                  borderColor: 'color-mix(in srgb, var(--course-accent) 60%, transparent)',
                  backgroundColor: 'color-mix(in srgb, var(--course-accent) 14%, #14171F)',
                }
              : undefined
          }
          className={`min-h-9 flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-mono tabular-nums whitespace-nowrap shrink-0 ${
            timer.phase === 'break'
              ? 'bg-sky-500/10 border-sky-500/35 text-sky-200'
              : 'text-[#F5F7FA]'
          }`}
        >
          <button
            type="button"
            onClick={onOpenPlanTab}
            title="Click to view active timer in Study Plan"
            className="flex items-center gap-1.5 hover:text-white transition-colors"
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
              <span className="hidden lg:inline text-[11px] font-sans text-[#CBD1DC] max-w-[160px] truncate">
                · {timer.activeBlockTitle}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={timer.isRunning ? onPauseTimer : onResumeTimer}
            aria-label={timer.isRunning ? 'Pause focus timer' : 'Resume focus timer'}
            className="min-h-6 min-w-6 p-1 inline-flex items-center justify-center rounded hover:bg-white/10 text-[#F3F4F6]"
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
        className="min-h-9 px-2.5 py-1.5 text-xs font-medium text-[#CBD1DC] hover:text-white hover:bg-white/[0.06] rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
      >
        <CalendarClock
          className="w-3.5 h-3.5 shrink-0"
          style={{ color: 'var(--course-accent)' }}
          aria-hidden="true"
        />
        <span className="hidden md:inline">Study Plan</span>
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
  totalLessons,
  completedCount,
  rustCompletedCount = completedCount,
  ieeeCompletedCount = 0,
  pendingUpgradeCount = 0,
  onOpenUpgradeChecklist,
  onOpenRulesModal,
  onPrefetchRulesModal,
}: TopBarProps) {
  const { activeCourseId, activeCourse, selectCourse, probabilityProgress, signalsProgress } =
    useCourseHubState();
  const probTotal = PROBABILITY_TOTAL_ITEMS;
  const probCuratedIndex = CURATED_BANK_INDEX_BY_COURSE.probability;
  const probCuratedDone =
    probabilityProgress.completedProblemIds.filter((id) => probCuratedIndex.has(id)).length +
    probabilityProgress.passedTrapIds.filter((id) => probCuratedIndex.has(id)).length;
  const probPersonalDone =
    probabilityProgress.completedProblemIds.filter((id) => !probCuratedIndex.has(id)).length;

  const snsTotal = SIGNALS_TOTAL_ITEMS;
  const snsCuratedIndex = CURATED_BANK_INDEX_BY_COURSE['signals-systems'];
  const snsCuratedDone =
    signalsProgress.completedProblemIds.filter((id) => snsCuratedIndex.has(id)).length +
    signalsProgress.passedTrapIds.filter((id) => snsCuratedIndex.has(id)).length;
  const snsPersonalDone =
    signalsProgress.completedProblemIds.filter((id) => !snsCuratedIndex.has(id)).length;

  const isCodeLab = activeCourse.labMode === 'rustc';
  const showUpgradeCheck =
    isCodeLab && pendingUpgradeCount > 0 && completedCount > 0 && onOpenUpgradeChecklist;

  const progressText =
    activeCourseId === 'probability'
      ? `${probCuratedDone}/${probTotal} verified${probPersonalDone > 0 ? ` (+${probPersonalDone})` : ''}`
      : activeCourseId === 'signals-systems'
        ? `${snsCuratedDone}/${snsTotal} verified${snsPersonalDone > 0 ? ` (+${snsPersonalDone})` : ''}`
        : activeCourse.labMode === 'coming-soon'
          ? activeCourse.courseCode
          : `${completedCount}/${totalLessons} verified`;

  return (
    <header className="h-10 sm:h-12 shrink-0 bg-[var(--surface-panel)] border-b border-[var(--border-subtle)] px-2 sm:px-4 lg:px-5 flex items-center justify-between gap-1.5 sm:gap-4 relative z-30">
      {/* Zone 1: Brand Wordmark + Course Switcher */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 whitespace-nowrap shrink-0 min-w-0">
        <div className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0">
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-[2px] inline-block shrink-0"
            style={{ backgroundColor: activeCourse.accentColor }}
          />
          <span className="font-[var(--font-display)] text-[13.5px] sm:text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
            <span className="hidden lg:inline">Mastery Workbench</span>
            <span className="hidden min-[410px]:inline lg:hidden">Workbench</span>
          </span>
        </div>

        <span aria-hidden="true" className="hidden min-[410px]:inline text-white/20 select-none">
          /
        </span>

        <CourseSwitcher
          activeCourseId={activeCourseId}
          progressByCourse={{
            rust: { done: rustCompletedCount, total: DEFAULT_LESSONS.length },
            ieee754: { done: ieeeCompletedCount, total: IEEE_STANDALONE_LESSON_IDS.length },
            probability: { done: probCuratedDone, total: probTotal },
            'signals-systems': { done: snsCuratedDone, total: snsTotal },
          }}
          onSelectCourse={selectCourse}
        />
      </div>

      {/* Zone 2 & 3: Quiet Progress, Study Plan, Alerts, Rules & Account */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0 min-w-0">
        <span
          data-testid="topbar-course-progress"
          className="hidden sm:inline text-xs text-[var(--text-muted)] whitespace-nowrap shrink-0 tabular-nums mr-1"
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
            className="min-h-8 sm:min-h-9 px-2 sm:px-2.5 py-1 text-xs font-medium text-amber-300 hover:bg-amber-500/15 rounded-md whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors"
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {pendingUpgradeCount} v4 {pendingUpgradeCount === 1 ? 'check' : 'checks'}
            </span>
          </button>
        )}

        <TopBarPlannerControls />

        {isCodeLab && (
          <button
            type="button"
            onClick={onOpenRulesModal}
            onPointerEnter={() => onPrefetchRulesModal?.()}
            onFocus={() => onPrefetchRulesModal?.()}
            aria-label="Edit Curriculum Rules"
            title="Edit Curriculum Rules"
            className="min-h-8 sm:min-h-9 px-2 sm:px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Rules</span>
          </button>
        )}

        <span aria-hidden="true" className="hidden sm:inline-block w-px h-4 bg-white/[0.08] mx-0.5" />

        <TopBarAccountControl />
      </div>
    </header>
  );
});
