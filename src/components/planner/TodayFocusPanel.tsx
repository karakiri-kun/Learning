import { AlertTriangle, RefreshCw } from 'lucide-react';
import { formatMinutesAsDuration } from '../../utils/studyPlannerEngine';
import type {
  FocusTimerState,
  PlannerMetrics,
  ScheduledStudyBlock,
  StudyPlanConfig,
} from '../../types/workbench';
import { FocusTimerCard } from './FocusTimerCard';
import { PlannerExportBar } from './PlannerExportBar';
import { ScheduleModeBanner } from './ScheduleModeBanner';
import { TodayBlockList } from './TodayBlockList';

interface TodayFocusPanelProps {
  isConfigured: boolean;
  config: StudyPlanConfig;
  blocks: ScheduledStudyBlock[];
  metrics: PlannerMetrics;
  timer: FocusTimerState;
  activeLessonId: number;
  activeLessonLabel: string;
  readyUnitLabel?: string;
  onboardingQuestion?: string;
  autopilotCoverageBullet?: string;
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

export function TodayFocusPanel({
  isConfigured,
  config,
  blocks,
  metrics,
  timer,
  activeLessonId,
  activeLessonLabel,
  readyUnitLabel,
  onboardingQuestion,
  autopilotCoverageBullet,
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
  const overdueBlocks = blocks.filter(
    (b) => b.status !== 'completed' && (b.status === 'missed' || b.date < metrics.todayKey)
  );
  const todayBlocks = blocks.filter((b) => b.date === metrics.todayKey);
  const upcomingBlocks = blocks
    .filter((b) => b.date > metrics.todayKey && b.status !== 'completed')
    .slice(0, 3);

  return (
    <div className="space-y-5">
      <ScheduleModeBanner
        isConfigured={isConfigured}
        config={config}
        onboardingQuestion={onboardingQuestion}
        autopilotCoverageBullet={autopilotCoverageBullet}
        onApplyMaxVelocityAutopilot={onApplyMaxVelocityAutopilot}
        onOpenSetup={onOpenSetup}
        onStartQuickSprint={onStartQuickSprint}
      />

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
            className="tactile-surface px-3 py-1.5 text-xs font-semibold text-amber-100 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Auto-Rebalance</span>
          </button>
        </section>
      )}

      {/* Pace Metrics: quiet 1-line status before opt-in; full 4-metric strip once configured */}
      {!isConfigured ? (
        <div
          aria-label="Mastery pace status"
          className="py-2.5 border-y border-white/[0.07] flex items-center justify-between gap-3 flex-wrap text-xs"
        >
          <div className="flex items-center gap-2 text-[var(--text-muted)]">
            <span>Schedule:</span>
            <span
              data-testid="planner-projected-finish"
              className="inline-block font-mono font-medium text-[#ECEEF2] whitespace-nowrap"
            >
              {metrics.projectedFinishDate ?? 'Unscheduled'}
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono tabular-nums text-[11.5px] text-[var(--text-muted)]">
            <span>{metrics.todayFocusedMinutes}m focused today</span>
            <span aria-hidden="true" className="text-[#3A404E]">
              ·
            </span>
            <span>{metrics.currentStreakDays}d streak</span>
          </div>
        </div>
      ) : (
        <section
          aria-label="Mastery pace metrics"
          className="grid grid-cols-2 @[520px]:grid-cols-4 gap-px bg-white/[0.07] border border-white/[0.07] rounded-md overflow-hidden"
        >
          <div className="bg-[var(--surface-elevated)] px-3.5 py-2.5">
            <div className="text-[11px] text-[var(--text-muted)]">Projected Finish</div>
            <div
              data-testid="planner-projected-finish"
              className="mt-1 text-sm font-semibold font-mono tabular-nums text-[#F3F4F6] whitespace-nowrap"
            >
              {metrics.projectedFinishDate ?? 'Unscheduled'}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
              {metrics.daysToFinish !== null
                ? metrics.daysToFinish === 0
                  ? 'Target today'
                  : `${metrics.daysToFinish}d remaining`
                : `${formatMinutesAsDuration(metrics.totalRemainingMinutes)} est.`}
            </div>
          </div>

          <div className="bg-[var(--surface-elevated)] px-3.5 py-2.5">
            <div className="text-[11px] text-[var(--text-muted)]">Plan Adherence</div>
            <div className="mt-1 text-sm font-semibold font-mono tabular-nums text-[#F3F4F6]">
              {metrics.adherencePct}%
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
              {metrics.completedBlocksCount} blocks done
            </div>
          </div>

          <div className="bg-[var(--surface-elevated)] px-3.5 py-2.5">
            <div className="text-[11px] text-[var(--text-muted)]">Focused Today</div>
            <div className="mt-1 text-sm font-semibold font-mono tabular-nums text-[#F3F4F6]">
              {metrics.todayFocusedMinutes}m / {config.dailyMinutes}m
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
              {metrics.totalFocusedMinutes}m total logged
            </div>
          </div>

          <div className="bg-[var(--surface-elevated)] px-3.5 py-2.5">
            <div className="text-[11px] text-[var(--text-muted)]">Streak &amp; Pace</div>
            <div className="mt-1 text-sm font-semibold font-mono tabular-nums text-[#F3F4F6]">
              {metrics.currentStreakDays}d streak
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
              {metrics.velocityMultiplier.toFixed(2)}x velocity
            </div>
          </div>
        </section>
      )}

      {isConfigured && (
        <PlannerExportBar
          hasBlocks={blocks.length > 0}
          onExportIcs={onExportIcs}
          onExportMarkdown={onExportMarkdown}
          onExportJson={onExportJson}
        />
      )}

      <FocusTimerCard
        config={config}
        timer={timer}
        todayBlocks={todayBlocks}
        activeLessonId={activeLessonId}
        activeLessonLabel={activeLessonLabel}
        readyUnitLabel={readyUnitLabel}
        deemphasizePrimaryCta={!isConfigured}
        onLaunchBlock={onLaunchBlock}
        onStartQuickSprint={onStartQuickSprint}
        onPauseTimer={onPauseTimer}
        onResumeTimer={onResumeTimer}
        onCompleteActiveBlock={onCompleteActiveBlock}
        onRequestAbandonBlock={onRequestAbandonBlock}
        onStartBreak={onStartBreak}
      />

      {isConfigured && (
        <TodayBlockList
          isConfigured={isConfigured}
          todayBlocks={todayBlocks}
          upcomingBlocks={upcomingBlocks}
          metrics={metrics}
          timer={timer}
          onLaunchBlock={onLaunchBlock}
          onToggleBlockComplete={onToggleBlockComplete}
          onOpenSetup={onOpenSetup}
          onOpenCalendar={onOpenCalendar}
        />
      )}
    </div>
  );
}
