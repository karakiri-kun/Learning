import { useState } from 'react';
import { CheckCircle2, Coffee, Lock, Pause, Play, Square, Timer } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { formatSecondsClock } from '../../utils/studyPlannerEngine';
import type {
  FocusTimerState,
  ScheduledStudyBlock,
  StudyPlanConfig,
} from '../../types/workbench';

const QUICK_SPRINT_OPTIONS = [15, 25, 30, 45] as const;

interface FocusTimerCardProps {
  config: StudyPlanConfig;
  timer: FocusTimerState;
  todayBlocks: ScheduledStudyBlock[];
  activeLessonId: number;
  activeLessonLabel: string;
  readyUnitLabel?: string;
  deemphasizePrimaryCta?: boolean;
  onLaunchBlock: (block: ScheduledStudyBlock) => void;
  onStartQuickSprint: (minutes: number) => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onCompleteActiveBlock: () => void;
  onRequestAbandonBlock: () => void;
  onStartBreak: () => void;
}

export function FocusTimerCard({
  config,
  timer,
  todayBlocks,
  activeLessonId,
  activeLessonLabel,
  readyUnitLabel,
  deemphasizePrimaryCta = false,
  onLaunchBlock,
  onStartQuickSprint,
  onPauseTimer,
  onResumeTimer,
  onCompleteActiveBlock,
  onRequestAbandonBlock,
  onStartBreak,
}: FocusTimerCardProps) {
  const { pick } = useLanguage();
  const [selectedQuickMinutes, setSelectedQuickMinutes] = useState<number>(
    config.focusBlockMinutes
  );

  const progressPct =
    timer.plannedSeconds > 0
      ? Math.min(
          100,
          Math.round(((timer.plannedSeconds - timer.remainingSeconds) / timer.plannedSeconds) * 100)
        )
      : 0;

  return (
    <section
      data-testid="focus-timer-stage"
      className="p-4 rounded-md bg-surface-elevated border border-subtle space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <Timer
            className="w-4 h-4 shrink-0"
            style={{ color: 'var(--course-accent)' }}
            aria-hidden="true"
          />
          <span className="font-semibold text-ink-primary">
            {timer.phase === 'focus'
              ? pick('Active Focus Session', 'Sesi Fokus Aktif')
              : timer.phase === 'break'
                ? pick('Consolidation Break', 'Istirahat Konsolidasi')
                : pick('Focus Timer', 'Timer Fokus')}
          </span>
          <span aria-hidden="true">·</span>
          <span className="capitalize">
            {config.enforcementMode === 'strict'
              ? pick('Strict Lock-In', 'Mode Kunci Ketat')
              : config.enforcementMode === 'firm'
                ? pick('Firm Accountability', 'Disiplin Sedang')
                : pick('Guided Pace', 'Tempo Terarah')}
          </span>
        </div>

        {config.enforcementMode === 'strict' && timer.phase === 'focus' && timer.isRunning && (
          <span
            data-testid="strict-lockin-active-indicator"
            className="text-[11px] font-mono flex items-center gap-1 whitespace-nowrap"
            style={{ color: 'var(--course-accent)' }}
          >
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>
              {timer.activeCourseId && timer.activeCourseId !== 'rust' && timer.activeCourseId !== 'ieee754'
                ? 'Focus Lock Active'
                : `Locked to Lesson ${timer.activeLessonId}`}
            </span>
          </span>
        )}
      </div>

      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div
            data-testid="focus-timer-clock"
            className="text-3xl font-semibold font-mono tabular-nums tracking-tight text-ink-primary"
          >
            {formatSecondsClock(
              timer.phase === 'idle' ? selectedQuickMinutes * 60 : timer.remainingSeconds
            )}
          </div>
          <div className="text-xs text-ink-muted mt-1">
            {timer.phase !== 'idle'
              ? timer.activeBlockTitle ?? readyUnitLabel ?? activeLessonLabel
              : `Ready for ${readyUnitLabel ?? `Lesson ${activeLessonId}: ${activeLessonLabel}`}`}
          </div>
        </div>

        {timer.phase === 'idle' ? (() => {
          const firstToday = todayBlocks.find((b) => b.status !== 'completed');
          const primaryBtnStyle = deemphasizePrimaryCta ? undefined : { backgroundColor: 'color-mix(in srgb, var(--course-accent) 82%, var(--surface-canvas))' };
          const primaryBtnCls = `min-h-8 px-3.5 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--course-accent)] ${deemphasizePrimaryCta ? 'text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong' : 'text-white hover:brightness-110 active:brightness-95'}`;
          return (
            <div className="flex items-center gap-2 flex-wrap">
              <div role="group" aria-label="Quick focus duration" className="flex items-center gap-0.5 bg-surface-canvas/80 p-0.5 rounded border border-subtle">
                {QUICK_SPRINT_OPTIONS.map((mins) => (
                  <button key={mins} type="button" onClick={() => setSelectedQuickMinutes(mins)} className={`px-2 py-1 text-xs font-mono tabular-nums rounded-[3px] whitespace-nowrap shrink-0 transition-colors ${selectedQuickMinutes === mins ? 'bg-surface-interactive text-ink-primary' : 'text-ink-muted hover:text-ink-primary'}`}>
                    {mins}m
                  </button>
                ))}
              </div>
              <button type="button" data-testid="start-focus-timer-btn" onClick={() => (firstToday ? onLaunchBlock(firstToday) : onStartQuickSprint(selectedQuickMinutes))} style={primaryBtnStyle} className={primaryBtnCls}>
                <Play className="w-3.5 h-3.5 fill-current" style={deemphasizePrimaryCta ? { color: 'var(--course-accent)' } : undefined} aria-hidden="true" />
                <span>{firstToday ? pick(`Start Today’s Block (${firstToday.durationMinutes}m)`, `Mulai Blok Hari Ini (${firstToday.durationMinutes}m)`) : pick(`Start ${selectedQuickMinutes}m Focus Block`, `Mulai Blok Fokus ${selectedQuickMinutes}m`)}</span>
              </button>
              {firstToday && (
                <button type="button" onClick={() => onStartQuickSprint(selectedQuickMinutes)} className="min-h-8 px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary bg-surface-overlay/70 hover:bg-surface-interactive border border-subtle rounded-md whitespace-nowrap shrink-0 transition-colors">
                  {pick(`Quick ${selectedQuickMinutes}m`, `Cepat ${selectedQuickMinutes}m`)}
                </button>
              )}
            </div>
          );
        })() : (
          <div className="flex items-center gap-2 flex-wrap">
            {timer.isRunning ? (
              <button
                type="button"
                data-testid="pause-focus-timer-btn"
                onClick={onPauseTimer}
                className="px-3 py-1.5 text-xs font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive rounded flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{pick('Pause', 'Jeda')}</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="resume-focus-timer-btn"
                onClick={onResumeTimer}
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--course-accent) 82%, var(--surface-canvas))',
                }}
                className="px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110 rounded flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all"
              >
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>{pick('Resume', 'Lanjutkan')}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="complete-focus-block-btn"
              onClick={onCompleteActiveBlock}
              className="px-3 py-1.5 text-xs font-medium text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{timer.phase === 'break' ? pick('End Break', 'Akhiri Istirahat') : pick('Finish & Log', 'Selesai & Catat')}</span>
            </button>

            {timer.phase === 'focus' && (
              <button
                type="button"
                data-testid="abandon-focus-block-btn"
                onClick={onRequestAbandonBlock}
                className="px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:text-rose-300 hover:bg-rose-500/10 rounded flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
              >
                <Square className="w-3 h-3" aria-hidden="true" />
                <span>{pick('End Early', 'Akhiri Lebih Awal')}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Crisp progress bar */}
      <div className="h-1.5 w-full rounded-full bg-surface-canvas overflow-hidden">
        <div
          className={`h-full transition-[width] duration-300 ${timer.phase === 'break' ? 'bg-sky-400' : ''}`}
          style={{
            width: `${timer.phase === 'idle' ? 0 : progressPct}%`,
            backgroundColor: timer.phase === 'break' ? undefined : 'var(--course-accent)',
          }}
        />
      </div>

      {timer.phase === 'idle' && (
        <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            Break cadence:{' '}
            <span className="font-mono tabular-nums text-ink-secondary">{config.breakMinutes}m</span>{' '}
            after each block
          </span>
          <button
            type="button"
            onClick={onStartBreak}
            className="text-xs text-ink-muted hover:text-ink-primary flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{pick(`Start ${config.breakMinutes}m Break`, `Mulai Istirahat ${config.breakMinutes}m`)}</span>
          </button>
        </div>
      )}
    </section>
  );
}
