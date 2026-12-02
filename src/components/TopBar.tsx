import { memo } from 'react';
import {
  BookOpenCheck,
  CalendarClock,
  Compass,
  Lock,
  Pause,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  Timer,
} from 'lucide-react';
import { usePlannerTopBarState } from '../context/WorkbenchContext';
import { formatSecondsClock } from '../utils/studyPlannerEngine';
import { NotificationCenterPopover } from './planner/NotificationCenterPopover';

interface TopBarProps {
  totalLessons: number;
  completedCount: number;
  pendingUpgradeCount?: number;
  onOpenUpgradeChecklist?: () => void;
  isGuideVisible?: boolean;
  onToggleGuide?: () => void;
  isMentorOpen: boolean;
  onToggleMentor: () => void;
  onOpenRulesModal: () => void;
  onPrefetchRulesModal?: () => void;
}

const TopBarPlannerControls = memo(function TopBarPlannerControls() {
  const {
    isConfigured,
    dailyMinutes,
    focusBlockMinutes,
    todayFocusedMinutes,
    todayCompletedCount,
    todayTotalBlocks,
    nextTodayBlock,
    activePaneTab,
    timer,
    enforcementMode,
    notifications,
    unreadCount,
    notificationPrefs,
    onOpenPlanTab,
    onLaunchPlannedBlock,
    onStartQuickSprint,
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
      {timer.phase !== 'idle' ? (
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
            title="Click to view active timer in the Plan tab"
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
      ) : (
        <div
          data-testid="topbar-study-dock"
          className="hidden sm:flex items-center gap-1 bg-[#1B1E24] border border-[#2C313D] rounded-md p-0.5 shrink-0"
        >
          {isConfigured ? (
            <>
              <button
                type="button"
                onClick={onOpenPlanTab}
                aria-pressed={activePaneTab === 'plan'}
                title="View today's scheduled blocks and calendar in the Plan tab"
                className={`px-2 py-1 text-xs font-medium rounded-[4px] flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  activePaneTab === 'plan'
                    ? 'bg-[#282221] text-white border border-[#E05A2B]/55'
                    : 'text-[#D1D5DB] hover:text-white hover:bg-[#252932]'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
                <span>Today&apos;s Plan:</span>
                <span className="font-mono tabular-nums text-[11px] text-[#E5E7EB]">
                  {todayCompletedCount}/{todayTotalBlocks} blocks
                </span>
                <span className="hidden xl:inline font-mono tabular-nums text-[11px] text-[#9CA3AF]">
                  ({todayFocusedMinutes}/{dailyMinutes}m)
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (nextTodayBlock) {
                    onLaunchPlannedBlock(nextTodayBlock);
                  } else {
                    onStartQuickSprint(focusBlockMinutes);
                  }
                }}
                title={
                  nextTodayBlock
                    ? `Load "${nextTodayBlock.title}" into the editor and start a ${nextTodayBlock.durationMinutes}-minute focus timer`
                    : `Start a ${focusBlockMinutes}-minute focus timer on the current lesson`
                }
                className="px-2.5 py-1 text-[11.5px] font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                <span>
                  {nextTodayBlock
                    ? `Start Block (${nextTodayBlock.durationMinutes}m)`
                    : `Start ${focusBlockMinutes}m Timer`}
                </span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenPlanTab}
              aria-pressed={activePaneTab === 'plan'}
              title="Open the Plan tab to choose a 1-click Fast-Track schedule or customize your own study hours"
              className={`px-2.5 py-1 text-xs font-medium rounded-[4px] flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activePaneTab === 'plan'
                  ? 'bg-[#282221] text-white border border-[#E05A2B]/55'
                  : 'text-[#D1D5DB] hover:text-white hover:bg-[#252932]'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
              <span>{activePaneTab === 'plan' ? 'Setting Up Study Plan' : 'Set Up Study Plan →'}</span>
            </button>
          )}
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
  pendingUpgradeCount = 0,
  onOpenUpgradeChecklist,
  isGuideVisible = true,
  onToggleGuide,
  isMentorOpen,
  onToggleMentor,
  onOpenRulesModal,
  onPrefetchRulesModal,
}: TopBarProps) {
  return (
    <header className="h-12 shrink-0 bg-[#15171B] border-b border-[#2A2D34] px-3 sm:px-4 lg:px-5 flex items-center justify-between gap-2.5 overflow-hidden">
      {/* Brand Title */}
      <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
        <span
          aria-hidden="true"
          className="w-2.5 h-2.5 rounded-[2px] bg-[#E05A2B] inline-block shrink-0"
        />
        <span className="font-[var(--font-display)] text-[14px] sm:text-[15px] font-semibold tracking-tight text-[#F3F4F6]">
          Rust <span className="hidden md:inline">Beginner </span>Workbench
        </span>
      </div>

      {/* Right Utility Zone: Verified Progress + Study Shortcut + Notifications + Guide + AI Mentor + Rules */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
        <span
          className="hidden md:inline text-xs text-[#8B92A0] whitespace-nowrap shrink-0 font-mono tabular-nums"
          aria-label={`Progress: ${completedCount} of ${totalLessons} lessons verified`}
        >
          {completedCount}/{totalLessons} verified
        </span>

        {pendingUpgradeCount > 0 && onOpenUpgradeChecklist && (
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

        {onToggleGuide && (
          <button
            type="button"
            data-testid="topbar-guide-toggle"
            onClick={onToggleGuide}
            aria-pressed={isGuideVisible}
            aria-label={isGuideVisible ? 'Hide Live Guide bar' : 'Show Live Guide bar'}
            title={
              isGuideVisible
                ? 'Hide the Live Interactive Guide bar'
                : 'Show the Live Interactive Guide bar'
            }
            className={`tactile-surface px-2 sm:px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B] ${
              isGuideVisible
                ? 'bg-[#20242D] text-[#F3F4F6] border-[#383E4C]'
                : 'bg-[#20232A] hover:bg-[#2A2E38] text-[#AEB5C2] hover:text-white border-[#323640]'
            }`}
          >
            <BookOpenCheck className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
            <span className="hidden sm:inline">Guide</span>
          </button>
        )}

        <button
          type="button"
          data-guide-target="mentor-btn"
          onClick={onToggleMentor}
          aria-expanded={isMentorOpen}
          aria-label={isMentorOpen ? 'Close AI Mentor' : 'Open AI Mentor'}
          title={
            isMentorOpen
              ? 'Close AI Mastery Mentor (Ctrl+Shift+M)'
              : 'Open AI Mastery Mentor (Ctrl+Shift+M)'
          }
          className={`tactile-surface px-2 sm:px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B] ${
            isMentorOpen
              ? 'bg-[#282221] text-white border-[#E05A2B]/70'
              : 'bg-[#20232A] hover:bg-[#2A2E38] text-[#ECEEF2] border-[#323640]'
          }`}
        >
          <Compass className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
          <span className="sm:hidden">Mentor</span>
          <span className="hidden sm:inline">AI Mentor</span>
        </button>

        <button
          type="button"
          onClick={onOpenRulesModal}
          onPointerEnter={() => onPrefetchRulesModal?.()}
          onFocus={() => onPrefetchRulesModal?.()}
          aria-label="Edit Curriculum Rules"
          title="Edit Curriculum Rules"
          className="tactile-surface px-2 sm:px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#20232A] hover:bg-[#2A2E38] border border-[#323640] rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B]"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
          <span className="hidden sm:inline lg:hidden">Rules</span>
          <span className="hidden lg:inline">Edit Curriculum Rules</span>
        </button>
      </div>
    </header>
  );
});
