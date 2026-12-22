import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  FileJson,
  FileText,
  Play,
} from 'lucide-react';
import {
  formatMinutesAsDuration,
  parseLocalDateKey,
  toLocalDateKey,
} from '../../utils/studyPlannerEngine';
import { isSelfCheckableStudyBlock } from '../../utils/planner/coursePlannerAdapter';
import type { ScheduledStudyBlock } from '../../types/workbench';
import { GoogleCalendarSyncCard } from './GoogleCalendarSyncCard';

interface PlannerCalendarPanelProps {
  blocks: ScheduledStudyBlock[];
  todayKey: string;
  onLaunchBlock: (block: ScheduledStudyBlock) => void;
  onToggleBlockComplete: (blockId: string) => void;
  onExportIcs: () => void;
  onExportMarkdown: () => void;
  onExportJson: () => void;
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function PlannerCalendarPanel({
  blocks,
  todayKey,
  onLaunchBlock,
  onToggleBlockComplete,
  onExportIcs,
  onExportMarkdown,
  onExportJson,
}: PlannerCalendarPanelProps) {
  const initialDate = parseLocalDateKey(todayKey);
  const [viewYear, setViewYear] = useState<number>(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(initialDate.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const blocksByDate = useMemo(() => {
    const map = new Map<string, ScheduledStudyBlock[]>();
    for (const blk of blocks) {
      const list = map.get(blk.date) ?? [];
      list.push(blk);
      map.set(blk.date, list);
    }
    return map;
  }, [blocks]);

  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = firstOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ dateKey: string; dayNum: number; inMonth: boolean }> = [];

    // Leading days from previous month
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    for (let i = startOffset - 1; i >= 0; i--) {
      const dt = new Date(viewYear, viewMonth - 1, prevMonthDays - i);
      cells.push({ dateKey: toLocalDateKey(dt), dayNum: dt.getDate(), inMonth: false });
    }
    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(viewYear, viewMonth, d);
      cells.push({ dateKey: toLocalDateKey(dt), dayNum: d, inMonth: true });
    }
    // Trailing days to fill full weeks (35 or 42 cells)
    let trailing = 1;
    while (cells.length % 7 !== 0) {
      const dt = new Date(viewYear, viewMonth + 1, trailing++);
      cells.push({ dateKey: toLocalDateKey(dt), dayNum: dt.getDate(), inMonth: false });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const selectedBlocks = blocksByDate.get(selectedDateKey) ?? [];
  const selectedTotalMins = selectedBlocks.reduce((acc, b) => acc + b.durationMinutes, 0);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <div className="space-y-4">
      <GoogleCalendarSyncCard />

      {/* Calendar Header & Open-Format Exports */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="p-1.5 rounded-[4px] bg-surface-elevated border border-subtle text-ink-muted hover:text-ink-primary"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <h3 className="text-sm font-semibold text-ink-primary min-w-[140px] text-center">
            {monthLabel}
          </h3>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="p-1.5 rounded-[4px] bg-surface-elevated border border-subtle text-ink-muted hover:text-ink-primary"
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              const dt = parseLocalDateKey(todayKey);
              setViewYear(dt.getFullYear());
              setViewMonth(dt.getMonth());
              setSelectedDateKey(todayKey);
            }}
            className="ml-1 px-2 py-1 text-xs text-ink-muted hover:text-ink-primary bg-surface-elevated border border-subtle rounded-[4px] whitespace-nowrap shrink-0"
          >
            Today
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            data-testid="export-ics-btn"
            disabled={blocks.length === 0}
            onClick={onExportIcs}
            title="Download .ics calendar file with 10-minute session reminders for Thunderbird, Nextcloud, Apple, Google, or Outlook"
            className="tactile-surface px-2.5 py-1.5 text-xs font-medium text-ink-primary bg-surface-elevated hover:bg-surface-interactive disabled:opacity-45 border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <Download className="w-3.5 h-3.5 text-[var(--course-accent)]" aria-hidden="true" />
            <span>.ics</span>
          </button>
          <button
            type="button"
            data-testid="export-md-btn"
            disabled={blocks.length === 0}
            onClick={onExportMarkdown}
            title="Download open Markdown checklist for Obsidian, Logseq, or Notion"
            className="tactile-surface px-2.5 py-1.5 text-xs font-medium text-ink-primary bg-surface-elevated hover:bg-surface-interactive disabled:opacity-45 border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <FileText className="w-3.5 h-3.5 text-[var(--course-accent)]" aria-hidden="true" />
            <span>.md</span>
          </button>
          <button
            type="button"
            data-testid="export-json-btn"
            disabled={blocks.length === 0}
            onClick={onExportJson}
            title="Download open JSON schedule snapshot"
            className="tactile-surface px-2.5 py-1.5 text-xs font-medium text-ink-primary bg-surface-elevated hover:bg-surface-interactive disabled:opacity-45 border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <FileJson className="w-3.5 h-3.5 text-[var(--course-accent)]" aria-hidden="true" />
            <span>.json</span>
          </button>
        </div>
      </div>

      {/* Month Grid */}
      <div
        data-testid="planner-calendar-grid"
        className="border border-subtle rounded-md overflow-hidden bg-surface-canvas"
      >
        <div className="grid grid-cols-7 border-b border-subtle bg-surface-panel">
          {WEEKDAY_LABELS.map((label) => (
            <div
              key={label}
              className="py-1.5 text-center text-[11px] font-medium text-ink-muted"
            >
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-px bg-surface-interactive/50">
          {calendarCells.map((cell) => {
            const dayBlocks = blocksByDate.get(cell.dateKey) ?? [];
            const isSelected = cell.dateKey === selectedDateKey;
            const isToday = cell.dateKey === todayKey;
            const hasOverdue = dayBlocks.some(
              (b) => b.status === 'missed' || (b.status !== 'completed' && b.date < todayKey)
            );
            const allCompleted =
              dayBlocks.length > 0 && dayBlocks.every((b) => b.status === 'completed');
            const totalMins = dayBlocks.reduce((acc, b) => acc + b.durationMinutes, 0);

            return (
              <button
                key={cell.dateKey}
                type="button"
                data-testid={`calendar-day-${cell.dateKey}`}
                onClick={() => setSelectedDateKey(cell.dateKey)}
                className={`min-h-[60px] p-1.5 text-left flex flex-col justify-between transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--course-accent)] ${
                  isSelected
                    ? 'bg-surface-overlay ring-1 ring-inset ring-[var(--course-accent)]'
                    : cell.inMonth
                      ? 'bg-surface-panel hover:bg-surface-elevated'
                      : 'bg-surface-canvas text-ink-muted/50 hover:bg-surface-panel'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isToday
                        ? 'text-[var(--course-accent)] font-semibold'
                        : cell.inMonth
                          ? 'text-ink-primary'
                          : 'text-ink-muted/50'
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                  {dayBlocks.length > 0 && (
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        hasOverdue
                          ? 'text-amber-400'
                          : allCompleted
                            ? 'text-emerald-400'
                            : 'text-ink-muted'
                      }`}
                    >
                      {dayBlocks.length}
                    </span>
                  )}
                </div>

                {dayBlocks.length > 0 && (
                  <div className="space-y-0.5 mt-1">
                    <div
                      className={`h-1 rounded-full ${
                        hasOverdue
                          ? 'bg-amber-400/80'
                          : allCompleted
                            ? 'bg-emerald-400/80'
                            : 'bg-[var(--course-accent)]/80'
                      }`}
                    />
                    <div className="text-[11px] font-mono tabular-nums text-ink-muted truncate">
                      {formatMinutesAsDuration(totalMins)}
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Agenda */}
      <section aria-labelledby="selected-day-agenda" className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h4 id="selected-day-agenda" className="text-xs font-semibold text-ink-primary font-mono tabular-nums">
            Agenda for {selectedDateKey}
            {selectedDateKey === todayKey ? ' (Today)' : ''}
          </h4>
          <span className="text-xs font-mono tabular-nums text-ink-muted">
            {selectedBlocks.length} {selectedBlocks.length === 1 ? 'block' : 'blocks'} ·{' '}
            {formatMinutesAsDuration(selectedTotalMins)}
          </span>
        </div>

        {selectedBlocks.length === 0 ? (
          <div className="p-3.5 rounded-md bg-surface-panel border border-subtle text-xs text-ink-muted">
            No study blocks scheduled on {selectedDateKey}.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06] border border-subtle rounded-md bg-surface-panel overflow-hidden">
            {selectedBlocks.map((blk) => {
              const isDone = blk.status === 'completed';
              const isMissed = blk.status === 'missed' || (!isDone && blk.date < todayKey);
              const isManual = isSelfCheckableStudyBlock(blk);
              return (
                <div
                  key={blk.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => (isManual || isDone ? onToggleBlockComplete(blk.id) : onLaunchBlock(blk))}
                      aria-label={
                        isDone
                          ? `Mark "${blk.title}" incomplete`
                          : isManual
                            ? `Mark "${blk.title}" done`
                            : `Launch "${blk.title}" to verify and complete`
                      }
                      title={
                        isDone
                          ? 'Mark incomplete'
                          : isManual
                            ? 'Mark done'
                            : 'Launch block to verify and auto-check'
                      }
                      className="mt-0.5 text-ink-muted hover:text-emerald-400 shrink-0"
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Circle className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono tabular-nums text-ink-muted flex items-center gap-1.5 flex-wrap">
                        <span>{blk.startTime}</span>
                        <span aria-hidden="true">·</span>
                        <span>{blk.durationMinutes}m</span>
                        {isMissed && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-400 font-semibold">Overdue</span>
                          </>
                        )}
                      </div>
                      <div
                        className={`text-xs font-semibold mt-0.5 ${
                          isDone ? 'line-through text-ink-muted' : 'text-ink-primary'
                        }`}
                      >
                        {blk.title}
                      </div>
                      <div className="text-xs text-ink-muted">{blk.subtitle}</div>
                    </div>
                  </div>

                  {!isDone && (
                    <button
                      type="button"
                      onClick={() => onLaunchBlock(blk)}
                      className="tactile-surface px-2.5 py-1 text-xs font-medium text-ink-primary bg-surface-elevated hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>Start</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
