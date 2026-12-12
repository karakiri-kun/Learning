import { memo, useState } from 'react';
import { ArrowLeft, Clock, Coffee, Flame, Pause, Play, Zap } from 'lucide-react';
import {
  PACE_MODE_META,
  type CramAutoPauseReason,
  type CramPaceMode,
} from '../../hooks/math/useProbabilityCramSchedule';
import type { ProbabilityCramReadiness } from '../../utils/math/probabilityCramEngine';

const STAGE_SHORT_NAMES: Record<number, string> = {
  1: 'Foundations',
  2: 'Distributions',
  3: 'Joint & LMMSE',
  4: 'CLT & Markov',
  5: 'Mock Exam',
};

interface ProbabilityCramHeaderProps {
  subView: 'spine' | 'tree' | 'mock';
  planTitle?: string;
  courseRangeLabel?: string;
  subtitle?: string;
  fastTrackBannerCopy?: string;
  finderTitle?: string;
  finderDescription?: string;
  stageShortNames?: Readonly<Record<number, string>>;
  readiness: ProbabilityCramReadiness;
  currentStageNumber: number;
  completedGuidedStageSet: ReadonlySet<string>;
  hasConfiguredDay: boolean;
  paceMode: CramPaceMode;
  targetFinishMs: number | null;
  fastTrackEnabled: boolean;
  flowModeEnabled?: boolean;
  isClockRunning?: boolean;
  autoPausedReason?: CramAutoPauseReason;
  bankedMinutes?: number;
  pacing: {
    overrunMinutes: number;
    status: 'on-pace' | 'tight' | 'behind';
    label: string;
  };
  onBackToPlan: () => void;
  onToggleKickoffEditor: () => void;
  onEnableFastTrack: () => void;
  onToggleFastTrack?: () => void;
  onToggleFlowMode?: () => void;
  onStartAdHocBreak?: (minutes: 5 | 10 | 15) => void;
  onExtendFinish?: (deltaMinutes: number) => void;
  onRebalanceRemaining?: () => void;
  onPauseClock?: () => void;
  onResumeClock?: () => void;
}

export const ProbabilityCramHeader = memo(function ProbabilityCramHeader({
  subView,
  planTitle = 'Probability & Stochastics in One Day',
  courseRangeLabel = 'Probability & Stochastics (M1–M10)',
  subtitle = '5 focused stages from core intuition to a timed mock exam.',
  fastTrackBannerCopy = 'Switch to High-Yield Fast Track (core anchors only) so you still reach the Mock Exam on time.',
  finderTitle = 'Formula Finder & 60s Blitz',
  finderDescription = 'Walk the 2-step recognition tree to pick the right distribution, or drill speed with the 60s Blitz.',
  stageShortNames = STAGE_SHORT_NAMES,
  readiness,
  currentStageNumber,
  completedGuidedStageSet,
  hasConfiguredDay,
  paceMode,
  targetFinishMs,
  fastTrackEnabled,
  flowModeEnabled = false,
  isClockRunning = false,
  autoPausedReason = null,
  bankedMinutes = 0,
  pacing,
  onBackToPlan,
  onToggleKickoffEditor,
  onEnableFastTrack,
  onToggleFastTrack,
  onToggleFlowMode,
  onStartAdHocBreak,
  onExtendFinish,
  onRebalanceRemaining,
  onPauseClock,
  onResumeClock,
}: ProbabilityCramHeaderProps) {
  const [showBreakPicker, setShowBreakPicker] = useState(false);
  if (subView !== 'spine') {
    return (
      <header className="space-y-2 pb-4 border-b border-[var(--border-subtle)]">
        <button
          type="button"
          data-testid="cram-back-to-plan"
          onClick={onBackToPlan}
          className="text-xs font-medium text-[var(--text-secondary)] hover:text-white inline-flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to 1-Day Plan</span>
        </button>
        <div className="space-y-0.5">
          <h2 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
            {subView === 'tree' ? finderTitle : 'Timed Mock Exam'}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {subView === 'tree'
              ? finderDescription
              : 'Full exam simulation — chapter labels, hints, and formula drawers stay hidden until you submit.'}
          </p>
        </div>
      </header>
    );
  }

  const currentStageShortName = stageShortNames[currentStageNumber] ?? `Stage ${currentStageNumber}`;
  const targetFinishClock = targetFinishMs
    ? new Date(targetFinishMs).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : null;

  return (
    <header className="rounded-xl bg-[var(--surface-panel)]/75 border border-[var(--border-subtle)] overflow-hidden">
      <div className="px-5 sm:px-6 py-2.5 border-b border-[var(--border-subtle)] bg-white/[0.02] text-xs font-mono text-[var(--text-muted)] flex items-center justify-between gap-2 flex-wrap">
        <div>
          <span className="font-semibold" style={{ color: 'var(--course-accent)' }}>
            1-Day Exam Plan
          </span>
          <span aria-hidden="true" className="mx-1.5 opacity-50">·</span>
          <span>{courseRangeLabel}</span>
        </div>
        {hasConfiguredDay && (
          <div className="flex items-center gap-2 flex-wrap">
            {onStartAdHocBreak && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  data-testid="cram-adhoc-break-btn"
                  onClick={() => setShowBreakPicker((v) => !v)}
                  title="Take a mid-stage recovery break (pauses stage clock)"
                  className="text-[11px] px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.11] text-[var(--text-secondary)] hover:text-white inline-flex items-center gap-1 transition-colors"
                >
                  <Coffee className="w-3 h-3 text-emerald-300" aria-hidden="true" />
                  <span>Break</span>
                </button>
                {showBreakPicker && (
                  <div className="inline-flex items-center gap-0.5 rounded bg-[var(--surface-elevated)] border border-[var(--border-strong)] p-0.5">
                    {([5, 10, 15] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        data-testid={`cram-adhoc-break-${m}m`}
                        onClick={() => {
                          setShowBreakPicker(false);
                          onStartAdHocBreak(m);
                        }}
                        className="px-1.5 py-0.5 rounded text-[10px] font-mono text-emerald-200 hover:bg-emerald-500/20"
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {onToggleFlowMode && (
              <button
                type="button"
                data-testid="cram-flow-mode-btn"
                aria-pressed={flowModeEnabled}
                onClick={onToggleFlowMode}
                title={
                  flowModeEnabled
                    ? 'Flow Mode ON: skipping automatic Stage 2 & 4 breaks (click to re-enable)'
                    : 'Enable Flow Mode to skip automatic Stage 2 & 4 breaks'
                }
                className={`text-[11px] px-2 py-0.5 rounded border inline-flex items-center gap-1 transition-colors ${
                  flowModeEnabled
                    ? 'bg-violet-500/20 border-violet-400/50 text-violet-200'
                    : 'bg-white/[0.04] border-transparent text-[var(--text-muted)] hover:text-white'
                }`}
              >
                <Flame className="w-3 h-3" aria-hidden="true" />
                <span>{flowModeEnabled ? 'Flow: No Breaks' : 'Flow'}</span>
              </button>
            )}
            <button
              type="button"
              data-testid="cram-change-pace-btn"
              onClick={onToggleKickoffEditor}
              className="text-[11px] text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1 transition-colors"
            >
              <Clock className="w-3 h-3" aria-hidden="true" />
              <span>
                {PACE_MODE_META[paceMode].label}
                {targetFinishClock ? ` · Finish ${targetFinishClock}` : ''}
              </span>
            </button>
          </div>
        )}
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
            {planTitle}
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {subtitle}
          </p>
        </div>

        {/* 5-Segment Stage Milestone Bar + Live Pacing Pill */}
        <div className="space-y-2.5 pt-1 border-t border-[var(--border-subtle)]" aria-label="1-Day plan stages">
          <div className="flex items-center justify-between gap-2 flex-wrap text-xs font-mono pt-2">
          <span className="text-[var(--text-primary)] font-medium">
            Stage {currentStageNumber} of 5
            <span className="text-[var(--text-muted)] font-normal"> · {currentStageShortName}</span>
          </span>
          {hasConfiguredDay && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {bankedMinutes >= 5 && (
                <span
                  data-testid="cram-time-bank-pill"
                  title="Saved minutes from completed stages have been redistributed to remaining stages"
                  className="px-2 py-0.5 rounded text-[10.5px] bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 tabular-nums"
                >
                  Ahead +{bankedMinutes}m
                </span>
              )}
              {fastTrackEnabled && onToggleFastTrack && (
                <button
                  type="button"
                  data-testid="cram-disable-fast-track-btn"
                  onClick={onToggleFastTrack}
                  title="Fast Track active (core anchors only) — click to restore full traps"
                  className="px-2 py-0.5 rounded text-[10.5px] bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 inline-flex items-center gap-1 transition-colors"
                >
                  <Zap className="w-3 h-3" aria-hidden="true" />
                  <span>Fast Track ×</span>
                </button>
              )}
              <span
                data-testid="cram-pacing-pill"
                className={`px-2 py-0.5 rounded text-[11px] tabular-nums ${
                  pacing.status === 'behind'
                    ? 'bg-amber-500/15 text-amber-300'
                    : pacing.status === 'tight'
                      ? 'bg-sky-500/15 text-sky-300'
                      : 'bg-white/[0.06] text-[var(--text-secondary)]'
                }`}
              >
                {pacing.label}
              </span>
              {(onPauseClock || onResumeClock) && (
                <button
                  type="button"
                  data-testid="cram-clock-pause-resume-btn"
                  onClick={isClockRunning ? onPauseClock : onResumeClock}
                  title={isClockRunning ? 'Pause stage clock' : 'Resume stage clock'}
                  className={`px-2 py-0.5 rounded text-[11px] inline-flex items-center gap-1 border transition-colors ${
                    isClockRunning
                      ? 'bg-white/[0.06] hover:bg-white/[0.12] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white'
                      : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/35 text-emerald-200'
                  }`}
                >
                  {isClockRunning ? (
                    <>
                      <Pause className="w-3 h-3" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>Resume</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
        <div
          role="progressbar"
          aria-label={`Stage ${currentStageNumber} of 5: ${currentStageShortName}`}
          aria-valuenow={readiness.overallReadinessPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="grid grid-cols-5 gap-2"
        >
          {readiness.stages.map((s) => {
            const isCurrent = s.stage.stageNumber === currentStageNumber;
            const isCleared = s.completedPct === 100;
            const guidedDone = completedGuidedStageSet.has(s.stage.id);
            const visualFillPct = isCleared
              ? 100
              : s.completedPct > 0
                ? s.completedPct
                : guidedDone
                  ? 20
                  : 0;
            return (
              <div key={s.stage.id} className="space-y-1.5">
                <div
                  className={`h-2 rounded-full overflow-hidden transition-colors ${
                    isCurrent ? 'bg-white/[0.12] ring-1 ring-white/[0.14]' : 'bg-white/[0.06]'
                  }`}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${visualFillPct}%`,
                      backgroundColor: 'var(--course-accent)',
                    }}
                  />
                </div>
                <div
                  className={`text-[10.5px] font-mono truncate ${
                    isCurrent
                      ? 'text-[var(--text-primary)] font-medium'
                      : isCleared
                        ? 'text-emerald-400/90'
                        : 'text-[var(--text-muted)]'
                  }`}
                >
                  {s.stage.stageNumber}. {stageShortNames[s.stage.stageNumber] ?? `Stage ${s.stage.stageNumber}`}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Auto-Paused Idle / Away Welcome-Back Banner */}
      {hasConfiguredDay && !isClockRunning && autoPausedReason && onResumeClock && (
        <div
          data-testid="cram-idle-resume-banner"
          className="rounded-xl bg-sky-500/10 border border-sky-500/35 px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap text-xs"
        >
          <span className="text-sky-100">
            Welcome back — your stage clock was automatically paused while you were{' '}
            {autoPausedReason === 'idle' ? 'idle (3m+)' : 'away'}.
          </span>
          <button
            type="button"
            onClick={onResumeClock}
            className="px-3 py-1 rounded-md bg-sky-500/25 hover:bg-sky-500/35 text-sky-100 font-semibold inline-flex items-center gap-1 shrink-0"
          >
            <Play className="w-3 h-3 fill-current" aria-hidden="true" />
            <span>Resume Clock</span>
          </button>
        </div>
      )}

      {/* Dynamic Negotiation Bar (>15m overrun) */}
      {hasConfiguredDay && pacing.status === 'behind' && (
        <div
          data-testid="cram-behind-schedule-nudge"
          className="rounded-xl bg-amber-500/10 border border-amber-500/35 px-4 py-3 flex items-center justify-between gap-3 flex-wrap text-xs"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="font-semibold text-amber-200 inline-flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Running {pacing.overrunMinutes}m over Stage {currentStageNumber} budget</span>
            </div>
            <p className="text-[var(--text-secondary)]">
              {fastTrackEnabled
                ? 'Fast Track is active — extend your finish clock or rebalance remaining stages to stay calm.'
                : fastTrackBannerCopy}
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            {onExtendFinish && (
              <button
                type="button"
                data-testid="cram-negotiate-extend-btn"
                onClick={() => onExtendFinish(30)}
                className="px-2.5 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.15] text-white font-medium whitespace-nowrap"
              >
                +30m Extend Finish
              </button>
            )}
            {onRebalanceRemaining && (
              <button
                type="button"
                data-testid="cram-negotiate-rebalance-btn"
                onClick={onRebalanceRemaining}
                className="px-2.5 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.15] text-white font-medium whitespace-nowrap"
              >
                Rebalance Remaining
              </button>
            )}
            <button
              type="button"
              data-testid="cram-enable-fast-track-btn"
              onClick={onToggleFastTrack ?? onEnableFastTrack}
              className="px-3 py-1.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-semibold whitespace-nowrap"
            >
              {fastTrackEnabled ? 'Exit Fast Track' : 'Switch to Fast Track'}
            </button>
          </div>
        </div>
      )}
      </div>
    </header>
  );
});
