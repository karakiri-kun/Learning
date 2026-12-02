import { memo } from 'react';
import {
  CalendarClock,
  Compass,
  Lock,
  Pause,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  Timer,
  Zap,
} from 'lucide-react';
import { usePlannerTopBarState } from '../context/WorkbenchContext';
import { formatSecondsClock } from '../utils/studyPlannerEngine';
import { NotificationCenterPopover } from './planner/NotificationCenterPopover';

interface TopBarProps {
  totalLessons: number;
  completedCount: number;
  pendingUpgradeCount?: number;
  onOpenUpgradeChecklist?: () => void;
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
    onApplyMaxVelocityAutopilot,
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
            title={timer.activeBlockTitle ?? 'Open Mastery Planner'}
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
          <button
            type="button"
            onClick={onOpenPlanTab}
            aria-pressed={activePaneTab === 'plan'}
            title="Open Study Schedule, Focus Timer & Calendar Sync"
            className={`px-2 py-1 text-xs font-medium rounded-[4px] flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              activePaneTab === 'plan'
                ? 'bg-[#282221] text-white border border-[#E05A2B]/55'
                : 'text-[#D1D5DB] hover:text-white hover:bg-[#252932]'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
            <span>Study Plan</span>
            {isConfigured ? (
              <span className="font-mono tabular-nums text-[11px] text-[#9CA3AF]">
                {todayCompletedCount}/{todayTotalBlocks} · {todayFocusedMinutes}/{dailyMinutes}m
              </span>
            ) : (
              <span className="hidden lg:inline text-[11px] text-[#8B92A0]">Unscheduled</span>
            )}
          </button>

          {isConfigured ? (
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
                  ? `Start scheduled block: ${nextTodayBlock.title} (${nextTodayBlock.durationMinutes}m)`
                  : `Start ${focusBlockMinutes}m focus sprint`
              }
              className="px-2 py-1 text-[11.5px] font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              <Play className="w-3 h-3 fill-current" aria-hidden="true" />
              <span className="hidden xl:inline">
                {nextTodayBlock ? 'Start Block' : `${focusBlockMinutes}m Sprint`}
              </span>
              <span className="xl:hidden">Focus</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onApplyMaxVelocityAutopilot();
                onOpenPlanTab();
              }}
              title="Enable 1-click Maximum Mastery Autopilot schedule (120m/day, 7d/wk, Strict Lock-In)"
              className="px-2 py-1 text-[11.5px] font-semibold text-[#F8D0C0] bg-[#281E1A] hover:bg-[#362620] border border-[#E05A2B]/45 rounded-[4px] flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              <Zap className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
              <span>Autopilot</span>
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

      {/* Right & Center Utility Zone: Verified Progress + Study Mission Command Dock + Notifications + AI Mentor + Rules */}
      <div className="flex items-center gap-2 shrink-0 min-w-0">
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

        <button
          type="button"
          onClick={onToggleMentor}
          aria-expanded={isMentorOpen}
          aria-label={isMentorOpen ? 'Close AI Mentor' : 'Open AI Mentor'}
          title={
            isMentorOpen
              ? 'Close AI Mastery Mentor (Ctrl+Shift+M)'
              : 'Open AI Mastery Mentor (Ctrl+Shift+M)'
          }
          className={`tactile-surface px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B] ${
            isMentorOpen
              ? 'bg-[#282221] text-white border-[#E05A2B]/70'
              : 'bg-[#20232A] hover:bg-[#2A2E38] text-[#ECEEF2] border-[#323640]'
          }`}
        >
          <Compass className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
          <span>AI Mentor</span>
        </button>

        <button
          type="button"
          onClick={onOpenRulesModal}
          onPointerEnter={() => onPrefetchRulesModal?.()}
          onFocus={() => onPrefetchRulesModal?.()}
          aria-label="Edit Curriculum Rules"
          className="tactile-surface px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#20232A] hover:bg-[#2A2E38] border border-[#323640] rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B]"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
          <span className="lg:hidden">Rules</span>
          <span className="hidden lg:inline">Edit Curriculum Rules</span>
        </button>
      </div>
    </header>
  );
});
