import { useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Circle,
  Coffee,
  Download,
  FileJson,
  FileText,
  Lock,
  Pause,
  Play,
  RefreshCw,
  Square,
  Timer,
  Zap,
} from 'lucide-react';
import {
  formatMinutesAsDuration,
  formatSecondsClock,
} from '../../utils/studyPlannerEngine';
import type { GoogleCalendarSyncMeta } from '../../hooks/useStudyPlanner';
import type {
  GoogleCalendarSyncProgress,
  GoogleCalendarUserSummary,
} from '../../utils/googleCalendarSync';
import type {
  FocusTimerState,
  PlannerMetrics,
  ScheduledStudyBlock,
  StudyPlanConfig,
} from '../../types/workbench';
import { GoogleCalendarSyncCard } from './GoogleCalendarSyncCard';

interface TodayFocusPanelProps {
  isConfigured: boolean;
  config: StudyPlanConfig;
  blocks: ScheduledStudyBlock[];
  metrics: PlannerMetrics;
  timer: FocusTimerState;
  activeLessonId: number;
  activeLessonLabel: string;
  googleCalendarUser: GoogleCalendarUserSummary | null;
  isGoogleCalendarConnected: boolean;
  isGoogleCalendarBusy: boolean;
  googleCalendarError: string | null;
  googleCalendarLastSync: GoogleCalendarSyncMeta | null;
  googleCalendarProgress: GoogleCalendarSyncProgress | null;
  onConnectGoogleCalendar: () => Promise<boolean>;
  onDisconnectGoogleCalendar: () => Promise<void>;
  onSyncGoogleCalendar: () => Promise<unknown>;
  onRemoveSyncedGoogleCalendar: () => Promise<unknown>;
  onApplyMaxVelocityAutopilot: () => void;
  onExportIcs: () => void;
  onExportMarkdown: () => void;
  onExportJson: () => void;
  onLaunchBlock: (block: ScheduledStudyBlock) => void;
  onStartQuickSprint: (minutes: number) => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onCompleteActiveBlock: () => void;
  onRequestAbandonBlock: () => void;
  onStartBreak: () => void;
  onToggleBlockComplete: (blockId: string) => void;
  onRebalanceOverdue: () => void;
  onOpenSetup: () => void;
  onOpenCalendar: () => void;
}

const QUICK_SPRINT_OPTIONS = [15, 25, 30, 45] as const;

export function TodayFocusPanel({
  isConfigured,
  config,
  blocks,
  metrics,
  timer,
  activeLessonId,
  activeLessonLabel,
  googleCalendarUser,
  isGoogleCalendarConnected,
  isGoogleCalendarBusy,
  googleCalendarError,
  googleCalendarLastSync,
  googleCalendarProgress,
  onConnectGoogleCalendar,
  onDisconnectGoogleCalendar,
  onSyncGoogleCalendar,
  onRemoveSyncedGoogleCalendar,
  onApplyMaxVelocityAutopilot,
  onExportIcs,
  onExportMarkdown,
  onExportJson,
  onLaunchBlock,
  onStartQuickSprint,
  onPauseTimer,
  onResumeTimer,
  onCompleteActiveBlock,
  onRequestAbandonBlock,
  onStartBreak,
  onToggleBlockComplete,
  onRebalanceOverdue,
  onOpenSetup,
  onOpenCalendar,
}: TodayFocusPanelProps) {
  const [selectedQuickMinutes, setSelectedQuickMinutes] = useState<number>(
    config.focusBlockMinutes
  );

  const overdueBlocks = blocks.filter(
    (b) => b.status !== 'completed' && (b.status === 'missed' || b.date < metrics.todayKey)
  );
  const todayBlocks = blocks.filter((b) => b.date === metrics.todayKey);
  const upcomingBlocks = blocks
    .filter((b) => b.date > metrics.todayKey && b.status !== 'completed')
    .slice(0, 3);

  const progressPct =
    timer.plannedSeconds > 0
      ? Math.min(
          100,
          Math.round(((timer.plannedSeconds - timer.remainingSeconds) / timer.plannedSeconds) * 100)
        )
      : 0;

  const isFastTrackAutopilot =
    isConfigured &&
    config.dailyMinutes === 120 &&
    config.studyDays.length === 7 &&
    config.enforcementMode === 'strict';

  const enforcementLabel =
    config.enforcementMode === 'strict'
      ? 'Strict Lock-In (blocks tab switching during timer)'
      : config.enforcementMode === 'firm'
        ? 'Firm Nudges'
        : 'Gentle Reminders';

  return (
    <div className="space-y-5">
      {/* Side-by-Side Schedule Mode Comparison (First-Visit / Unconfigured) */}
      {!isConfigured ? (
        <section
          data-testid="planner-onboarding-card"
          className="p-4 rounded-md bg-[#1A1C22] border border-[#2D323E] space-y-3.5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#F5F7FA]">
                How do you want to schedule your 14 Rust lessons?
              </h2>
              <p className="text-xs leading-relaxed text-[#B4BAC6]">
                Both options build a step-by-step calendar of Guided Tasks, Mastery Gates, and
                1d/3d/7d Spaced Reviews. Pick the <strong>1-click fast-track preset</strong> or{' '}
                <strong>set your own days and hours</strong>:
              </p>
            </div>
            <CalendarClock className="w-5 h-5 text-[#E05A2B] shrink-0 mt-0.5" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 @[540px]:grid-cols-2 gap-3">
            {/* Option 1: Fast-Track Autopilot Preset */}
            <div className="p-3.5 rounded-md bg-[#16181E] border border-[#E05A2B]/40 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
                    <span>Option 1: Fast-Track Autopilot</span>
                  </span>
                  <span className="px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-[#E05A2B]/20 text-[#F38C63] border border-[#E05A2B]/35 rounded">
                    1-Click Preset
                  </span>
                </div>
                <p className="text-[11.5px] leading-relaxed text-[#B4BAC6]">
                  Best if you want an instant, high-commitment bootcamp schedule with zero setup:
                </p>
                <ul className="text-[11px] text-[#D1D5DB] space-y-1 pl-3.5 list-disc">
                  <li>
                    <strong>120 min/day · 7 days/week</strong> (four 25m sprints + 5m breaks)
                  </li>
                  <li>
                    <strong>Strict Lock-In ON:</strong> keeps you on the active lesson tab while the
                    focus timer is counting down
                  </li>
                  <li>
                    <strong>Auto-schedules</strong> all 14 lessons + 1d/3d/7d spaced reviews
                  </li>
                </ul>
              </div>
              <button
                type="button"
                data-testid="enable-max-autopilot-btn"
                onClick={onApplyMaxVelocityAutopilot}
                className="tactile-primary w-full px-3 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
              >
                <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Start Fast-Track Autopilot (120m/day)</span>
              </button>
            </div>

            {/* Option 2: Custom Study Schedule */}
            <div className="p-3.5 rounded-md bg-[#16181E] border border-[#2D3342] flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" aria-hidden="true" />
                    <span>Option 2: Custom Schedule</span>
                  </span>
                  <span className="px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-[#222630] text-[#D1D5DB] border border-[#343A48] rounded">
                    Your Pace
                  </span>
                </div>
                <p className="text-[11.5px] leading-relaxed text-[#B4BAC6]">
                  Best if you study part-time, want weekends off, or prefer gentle reminders:
                </p>
                <ul className="text-[11px] text-[#D1D5DB] space-y-1 pl-3.5 list-disc">
                  <li>
                    <strong>Pick your daily time:</strong> 30m, 45m, 60m, 90m, or custom minutes
                  </li>
                  <li>
                    <strong>Pick your study days:</strong> e.g. Mon–Fri only or specific days
                  </li>
                  <li>
                    <strong>Pick focus rules:</strong> Gentle Reminders, Firm Nudges, or Strict
                    Lock-In
                  </li>
                </ul>
              </div>
              <button
                type="button"
                data-testid="planner-open-setup-btn"
                onClick={onOpenSetup}
                className="tactile-surface w-full px-3 py-2 text-xs font-semibold text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313F] border border-[#343A48] rounded-[4px] flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                <span>Customize Days, Hours &amp; Rules →</span>
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-[#262A34] flex items-center justify-between gap-2 flex-wrap text-xs text-[#9CA3AF]">
            <span>Don&apos;t want a multi-day calendar right now?</span>
            <button
              type="button"
              onClick={() => onStartQuickSprint(25)}
              className="font-medium text-[#ECEEF2] hover:text-white underline underline-offset-4"
            >
              Just start a single 25m focus timer →
            </button>
          </div>
        </section>
      ) : (
        /* Active Schedule Mode Summary Strip (Configured) */
        <section
          data-testid="active-schedule-mode-banner"
          className="p-3 rounded-md bg-[#161920] border border-[#2A2F3D] flex items-center justify-between gap-3 flex-wrap"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                Active Plan Mode:
              </span>
              <span className="px-2 py-0.5 text-xs font-semibold rounded bg-[#232733] text-white border border-[#343A4A]">
                {isFastTrackAutopilot ? '⚡ Fast-Track Autopilot Preset' : 'Custom Study Schedule'}
              </span>
            </div>
            <p className="text-xs text-[#B4BAC6]">
              {config.dailyMinutes}m/day · {config.studyDays.length} days/week ·{' '}
              {config.focusBlockMinutes}m sprints · {enforcementLabel}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={onOpenSetup}
              className="px-2.5 py-1 text-xs font-medium text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313F] border border-[#343A48] rounded-[4px] whitespace-nowrap"
            >
              Edit Days &amp; Rules
            </button>
            <button
              type="button"
              data-testid="autopilot-max-pace-btn"
              onClick={onApplyMaxVelocityAutopilot}
              title="Reset schedule to the 1-click Fast-Track Autopilot preset (120m/day, 7 days/week, Strict Lock-In)"
              className="px-2.5 py-1 text-xs font-medium text-[#F38C63] hover:text-white bg-[#261E1C] hover:bg-[#332420] border border-[#E05A2B]/40 rounded-[4px] flex items-center gap-1 whitespace-nowrap"
            >
              <Zap className="w-3 h-3" aria-hidden="true" />
              <span>
                {isFastTrackAutopilot ? 'Re-Pack Autopilot' : 'Switch to Fast-Track Autopilot'}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Overdue Recovery Bar */}
      {overdueBlocks.length > 0 && (
        <section
          data-testid="planner-overdue-banner"
          className="p-3.5 rounded-md bg-[#221A14] border border-amber-500/45 flex items-center justify-between gap-3 flex-wrap"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-amber-200">
                {overdueBlocks.length} overdue study{' '}
                {overdueBlocks.length === 1 ? 'block' : 'blocks'} behind schedule
              </div>
              <p className="text-[11.5px] text-amber-100/80 mt-0.5">
                Auto-rebalance packs missed blocks cleanly into upcoming study days without dropping
                mastery coverage.
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="rebalance-overdue-btn"
            onClick={onRebalanceOverdue}
            className="tactile-surface px-3 py-1.5 text-xs font-semibold text-amber-100 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Auto-Rebalance</span>
          </button>
        </section>
      )}

      {/* 4-Metric Velocity Strip (2x2 in split view, 4x1 when expanded >=640px — zero truncation) */}
      <section
        aria-label="Mastery pace metrics"
        className="grid grid-cols-2 @[640px]:grid-cols-4 gap-px bg-[#262A34] border border-[#262A34] rounded-md overflow-hidden"
      >
        <div className="bg-[#16181D] px-3.5 py-2.5">
          <div className="text-[11px] text-[#8B92A0]">Projected Finish</div>
          <div
            data-testid="planner-projected-finish"
            className="mt-1 text-sm font-semibold font-mono tabular-nums text-[#F3F4F6] whitespace-nowrap"
          >
            {metrics.projectedFinishDate ?? 'Unscheduled'}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#8B92A0] mt-0.5">
            {metrics.daysToFinish !== null
              ? metrics.daysToFinish === 0
                ? 'Target today'
                : `${metrics.daysToFinish}d remaining`
              : `${formatMinutesAsDuration(metrics.totalRemainingMinutes)} est.`}
          </div>
        </div>

        <div className="bg-[#16181D] px-3 py-2.5">
          <div className="text-[11px] text-[#8B92A0]">Plan Adherence</div>
          <div className="mt-1 text-sm font-semibold font-mono tabular-nums text-[#F3F4F6]">
            {metrics.adherencePct}%
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#8B92A0] mt-0.5">
            {metrics.completedBlocksCount} blocks done
          </div>
        </div>

        <div className="bg-[#16181D] px-3 py-2.5">
          <div className="text-[11px] text-[#8B92A0]">Focused Today</div>
          <div className="mt-1 text-sm font-semibold font-mono tabular-nums text-[#F3F4F6]">
            {metrics.todayFocusedMinutes}m / {config.dailyMinutes}m
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#8B92A0] mt-0.5">
            {metrics.totalFocusedMinutes}m total logged
          </div>
        </div>

        <div className="bg-[#16181D] px-3 py-2.5">
          <div className="text-[11px] text-[#8B92A0]">Streak &amp; Pace</div>
          <div className="mt-1 text-sm font-semibold font-mono tabular-nums text-[#F3F4F6]">
            {metrics.currentStreakDays}d streak
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#8B92A0] mt-0.5">
            {metrics.velocityMultiplier.toFixed(2)}x velocity
          </div>
        </div>
      </section>

      {/* Google Calendar Direct Sync + Open-Format Quick Exports (shown once user opts into a plan) */}
      {isConfigured && (
        <div className="space-y-2.5">
          <GoogleCalendarSyncCard
            blocks={blocks}
            user={googleCalendarUser}
            isConnected={isGoogleCalendarConnected}
            isBusy={isGoogleCalendarBusy}
            error={googleCalendarError}
            lastSync={googleCalendarLastSync}
            syncProgress={googleCalendarProgress}
            onConnect={onConnectGoogleCalendar}
            onDisconnect={onDisconnectGoogleCalendar}
            onSync={onSyncGoogleCalendar}
            onRemoveSynced={onRemoveSyncedGoogleCalendar}
          />

          <div className="flex items-center justify-between gap-2 flex-wrap px-3 py-2 rounded-md bg-[#14161B] border border-[#242832]">
            <span className="text-[11px] text-[#9CA3AF]">Export schedule snapshot:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                data-testid="today-export-ics-btn"
                disabled={blocks.length === 0}
                onClick={onExportIcs}
                title="Open-standard RFC 5545 calendar file for Thunderbird, Nextcloud, Apple Calendar, or Outlook"
                className="px-2.5 py-1 text-[11.5px] font-medium text-[#D1D5DB] hover:text-white bg-[#1D2028] hover:bg-[#272B36] disabled:opacity-45 border border-[#2E3340] rounded-[4px] flex items-center gap-1 whitespace-nowrap"
              >
                <Download className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                <span>.ics (Open Cal)</span>
              </button>
              <button
                type="button"
                data-testid="today-export-md-btn"
                disabled={blocks.length === 0}
                onClick={onExportMarkdown}
                title="Open-format Markdown checklist for Obsidian, Logseq, Notion, or GitHub"
                className="px-2.5 py-1 text-[11.5px] font-medium text-[#D1D5DB] hover:text-white bg-[#1D2028] hover:bg-[#272B36] disabled:opacity-45 border border-[#2E3340] rounded-[4px] flex items-center gap-1 whitespace-nowrap"
              >
                <FileText className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                <span>.md (Obsidian)</span>
              </button>
              <button
                type="button"
                data-testid="today-export-json-btn"
                disabled={blocks.length === 0}
                onClick={onExportJson}
                title="Structured open JSON schedule snapshot"
                className="px-2.5 py-1 text-[11.5px] font-medium text-[#D1D5DB] hover:text-white bg-[#1D2028] hover:bg-[#272B36] disabled:opacity-45 border border-[#2E3340] rounded-[4px] flex items-center gap-1 whitespace-nowrap"
              >
                <FileJson className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                <span>.json</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Primary Focus Timer Stage */}
      <section
        data-testid="focus-timer-stage"
        className="p-4 rounded-md bg-[#1A1C22] border border-[#2B303C] space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
            <Timer className="w-4 h-4 text-[#E05A2B] shrink-0" aria-hidden="true" />
            <span className="font-semibold text-[#ECEEF2]">
              {timer.phase === 'focus'
                ? 'Active Focus Session'
                : timer.phase === 'break'
                  ? 'Consolidation Break'
                  : 'Focus Timer'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">
              {config.enforcementMode === 'strict'
                ? 'Strict Lock-In'
                : config.enforcementMode === 'firm'
                  ? 'Firm Accountability'
                  : 'Guided Pace'}
            </span>
          </div>

          {config.enforcementMode === 'strict' && timer.phase === 'focus' && timer.isRunning && (
            <span
              data-testid="strict-lockin-active-indicator"
              className="text-[11px] font-mono text-[#F38C63] flex items-center gap-1 whitespace-nowrap"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Locked to Lesson {timer.activeLessonId}</span>
            </span>
          )}
        </div>

        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <div
              data-testid="focus-timer-clock"
              className="text-3xl font-semibold font-mono tabular-nums tracking-tight text-[#F5F7FA]"
            >
              {formatSecondsClock(
                timer.phase === 'idle' ? selectedQuickMinutes * 60 : timer.remainingSeconds
              )}
            </div>
            <div className="text-xs text-[#9CA3AF] mt-1">
              {timer.phase !== 'idle'
                ? timer.activeBlockTitle ?? activeLessonLabel
                : `Ready for Lesson ${activeLessonId}: ${activeLessonLabel}`}
            </div>
          </div>

          {timer.phase === 'idle' ? (
            <div className="flex items-center gap-2 flex-wrap">
              <div
                role="group"
                aria-label="Quick sprint duration"
                className="flex items-center gap-0.5 bg-[#111214] p-0.5 rounded-[4px] border border-[#262A34]"
              >
                {QUICK_SPRINT_OPTIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setSelectedQuickMinutes(mins)}
                    className={`px-2 py-1 text-xs font-mono tabular-nums rounded-[3px] whitespace-nowrap shrink-0 transition-colors ${
                      selectedQuickMinutes === mins
                        ? 'bg-[#262932] text-white'
                        : 'text-[#8B92A0] hover:text-[#ECEEF2]'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
              <button
                type="button"
                data-testid="start-focus-timer-btn"
                onClick={() => {
                  const firstToday = todayBlocks.find((b) => b.status !== 'completed');
                  if (firstToday) {
                    onLaunchBlock(firstToday);
                  } else {
                    onStartQuickSprint(selectedQuickMinutes);
                  }
                }}
                className="tactile-primary px-3.5 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
              >
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>Start Focus Block</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              {timer.isRunning ? (
                <button
                  type="button"
                  data-testid="pause-focus-timer-btn"
                  onClick={onPauseTimer}
                  className="tactile-surface px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#252932] hover:bg-[#303542] border border-[#363B47] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="resume-focus-timer-btn"
                  onClick={onResumeTimer}
                  className="tactile-primary px-3 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Resume</span>
                </button>
              )}

              <button
                type="button"
                data-testid="complete-focus-block-btn"
                onClick={onCompleteActiveBlock}
                className="tactile-surface px-3 py-1.5 text-xs font-medium text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/35 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{timer.phase === 'break' ? 'End Break' : 'Finish & Log'}</span>
              </button>

              {timer.phase === 'focus' && (
                <button
                  type="button"
                  data-testid="abandon-focus-block-btn"
                  onClick={onRequestAbandonBlock}
                  className="tactile-surface px-2.5 py-1.5 text-xs font-medium text-[#9CA3AF] hover:text-rose-300 bg-[#16181D] hover:bg-rose-500/10 border border-[#2B303C] hover:border-rose-500/35 rounded-[4px] flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Square className="w-3 h-3" aria-hidden="true" />
                  <span>End Early</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Crisp progress bar */}
        <div className="h-1.5 w-full rounded-full bg-[#111214] overflow-hidden">
          <div
            className={`h-full transition-[width] duration-300 ${
              timer.phase === 'break' ? 'bg-sky-400' : 'bg-[#E05A2B]'
            }`}
            style={{ width: `${timer.phase === 'idle' ? 0 : progressPct}%` }}
          />
        </div>

        {timer.phase === 'idle' && (
          <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#8B92A0]">
            <span>
              Break cadence: <span className="font-mono tabular-nums text-[#CBD1DC]">{config.breakMinutes}m</span> after each block
            </span>
            <button
              type="button"
              onClick={onStartBreak}
              className="text-xs text-[#9CA3AF] hover:text-white flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Start {config.breakMinutes}m Break</span>
            </button>
          </div>
        )}
      </section>

      {/* Today's Committed Blocks */}
      <section aria-labelledby="today-queue-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 id="today-queue-heading" className="text-sm font-semibold text-[#ECEEF2]">
            Today&apos;s Committed Blocks ({metrics.todayKey})
          </h3>
          <span className="text-xs font-mono tabular-nums text-[#8B92A0]">
            {metrics.todayCompletedCount}/{todayBlocks.length} done
          </span>
        </div>

        {todayBlocks.length === 0 ? (
          <div className="p-4 rounded-md bg-[#16181D] border border-[#262A34] text-xs text-[#9CA3AF] flex items-center justify-between gap-3 flex-wrap">
            <span>
              {isConfigured
                ? 'No blocks scheduled for today (rest day or all today’s blocks completed).'
                : 'No schedule built yet. Curate your mastery plan to populate today’s mission queue.'}
            </span>
            <button
              type="button"
              onClick={isConfigured ? onOpenCalendar : onOpenSetup}
              className="text-xs font-medium text-[#E05A2B] hover:text-[#F07347] whitespace-nowrap shrink-0"
            >
              {isConfigured ? 'Inspect Calendar →' : 'Curate Plan →'}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#242832] border border-[#262A34] rounded-md bg-[#16181D] overflow-hidden">
            {todayBlocks.map((block) => {
              const isActive = timer.activeBlockId === block.id && timer.phase === 'focus';
              const isDone = block.status === 'completed';
              return (
                <div
                  key={block.id}
                  data-testid={`today-block-${block.id}`}
                  className={`px-3.5 py-3 flex items-center justify-between gap-3 ${
                    isActive ? 'bg-[#211E1E]' : ''
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => onToggleBlockComplete(block.id)}
                      aria-label={isDone ? `Mark "${block.title}" incomplete` : `Mark "${block.title}" done`}
                      className="mt-0.5 text-[#8B92A0] hover:text-emerald-400 shrink-0"
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Circle className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="text-xs font-mono tabular-nums text-[#8B92A0] flex items-center gap-1.5 flex-wrap">
                        <span>{block.startTime}</span>
                        <span aria-hidden="true">·</span>
                        <span>{block.durationMinutes}m</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            block.kind === 'spaced-review'
                              ? 'text-sky-300'
                              : block.kind === 'mastery-gate'
                                ? 'text-amber-300'
                                : block.kind === 'synthesis-sprint'
                                  ? 'text-emerald-300'
                                  : 'text-[#C4C9D4]'
                          }
                        >
                          {block.kind === 'spaced-review'
                            ? 'Spaced Review'
                            : block.kind === 'mastery-gate'
                              ? 'Mastery Gate'
                              : block.kind === 'synthesis-sprint'
                                ? 'Synthesis Sprint'
                                : 'Guided Tasks'}
                        </span>
                      </div>
                      <div
                        className={`text-[13px] font-semibold mt-0.5 ${
                          isDone ? 'line-through text-[#7B8291]' : 'text-[#F3F4F6]'
                        }`}
                      >
                        {block.title}
                      </div>
                      <div className="text-xs text-[#9CA3AF] mt-0.5">{block.subtitle}</div>
                    </div>
                  </div>

                  {!isDone && (
                    <button
                      type="button"
                      data-testid={`launch-block-${block.id}`}
                      onClick={() => onLaunchBlock(block)}
                      className={`tactile-surface px-2.5 py-1.5 text-xs font-medium rounded-[4px] border whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-[#E05A2B]/20 text-[#F38C63] border-[#E05A2B]/60'
                          : 'bg-[#252932] hover:bg-[#303542] text-[#F3F4F6] border-[#363B47]'
                      }`}
                    >
                      <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>{isActive ? 'In Focus' : 'Launch & Focus'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Upcoming Preview */}
      {upcomingBlocks.length > 0 && (
        <section aria-labelledby="upcoming-blocks-heading" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 id="upcoming-blocks-heading" className="text-xs font-semibold text-[#C4C9D4]">
              Coming Up Next
            </h3>
            <button
              type="button"
              onClick={onOpenCalendar}
              className="text-xs text-[#E05A2B] hover:text-[#F07347] whitespace-nowrap shrink-0"
            >
              Full Calendar →
            </button>
          </div>
          <div className="divide-y divide-[#222630] border border-[#242832] rounded-md bg-[#131518]">
            {upcomingBlocks.map((blk) => (
              <div
                key={blk.id}
                className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 truncate">
                  <span className="font-mono tabular-nums text-[#8B92A0] mr-2">
                    {blk.date} {blk.startTime}
                  </span>
                  <span className="text-[#E5E7EB] font-medium">{blk.title}</span>
                </div>
                <span className="font-mono tabular-nums text-[#8B92A0] shrink-0">
                  {blk.durationMinutes}m
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
