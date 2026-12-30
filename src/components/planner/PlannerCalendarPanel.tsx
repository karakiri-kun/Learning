import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileJson, FileText } from 'lucide-react';
import {
  formatMinutesAsDuration,
  parseLocalDateKey,
  toLocalDateKey,
} from '../../utils/studyPlannerEngine';
import {
  NATIVE_CALENDAR_CHANGED_EVENT,
  NATIVE_CALENDAR_STORAGE_KEY,
  loadNativeCalendarEvents,
  type NativeCalendarEvent,
} from '../../utils/planner/nativeCalendarStore';
import type { ScheduledStudyBlock } from '../../types/workbench';
import { PlannerCalendarAgenda } from './PlannerCalendarAgenda';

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
  const [nativeEvents, setNativeEvents] = useState<NativeCalendarEvent[]>(() =>
    loadNativeCalendarEvents()
  );

  useEffect(() => {
    const syncFromStore = () => setNativeEvents(loadNativeCalendarEvents());
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === NATIVE_CALENDAR_STORAGE_KEY) {
        syncFromStore();
      }
    };
    window.addEventListener(NATIVE_CALENDAR_CHANGED_EVENT, syncFromStore);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(NATIVE_CALENDAR_CHANGED_EVENT, syncFromStore);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const blocksByDate = useMemo(() => {
    const map = new Map<string, ScheduledStudyBlock[]>();
    for (const blk of blocks) {
      const list = map.get(blk.date) ?? [];
      list.push(blk);
      map.set(blk.date, list);
    }
    return map;
  }, [blocks]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, NativeCalendarEvent[]>();
    for (const ev of nativeEvents) {
      const list = map.get(ev.dateKey) ?? [];
      list.push(ev);
      map.set(ev.dateKey, list);
    }
    return map;
  }, [nativeEvents]);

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

    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    for (let i = startOffset - 1; i >= 0; i--) {
      const dt = new Date(viewYear, viewMonth - 1, prevMonthDays - i);
      cells.push({ dateKey: toLocalDateKey(dt), dayNum: dt.getDate(), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(viewYear, viewMonth, d);
      cells.push({ dateKey: toLocalDateKey(dt), dayNum: d, inMonth: true });
    }
    let trailing = 1;
    while (cells.length % 7 !== 0) {
      const dt = new Date(viewYear, viewMonth + 1, trailing++);
      cells.push({ dateKey: toLocalDateKey(dt), dayNum: dt.getDate(), inMonth: false });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="p-1.5 rounded bg-surface-elevated border border-subtle text-ink-muted hover:text-ink-primary"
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
            className="p-1.5 rounded bg-surface-elevated border border-subtle text-ink-muted hover:text-ink-primary"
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
            className="ml-1 px-2 py-1 text-xs text-ink-muted hover:text-ink-primary bg-surface-elevated border border-subtle rounded whitespace-nowrap shrink-0"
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
            title="Download .ics calendar file with 10-minute session reminders"
            className="tactile-surface px-2.5 py-1.5 text-xs font-medium text-ink-primary bg-surface-elevated hover:bg-surface-interactive disabled:opacity-45 border border-strong rounded flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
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
            className="tactile-surface px-2.5 py-1.5 text-xs font-medium text-ink-primary bg-surface-elevated hover:bg-surface-interactive disabled:opacity-45 border border-strong rounded flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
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
            className="tactile-surface px-2.5 py-1.5 text-xs font-medium text-ink-primary bg-surface-elevated hover:bg-surface-interactive disabled:opacity-45 border border-strong rounded flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <FileJson className="w-3.5 h-3.5 text-[var(--course-accent)]" aria-hidden="true" />
            <span>.json</span>
          </button>
        </div>
      </div>

      <div
        data-testid="planner-calendar-grid"
        className="border border-subtle rounded-md overflow-hidden bg-surface-canvas"
      >
        <div className="grid grid-cols-7 border-b border-subtle bg-surface-panel">
          {WEEKDAY_LABELS.map((label) => (
            <div key={label} className="py-1.5 text-center text-[11px] font-medium text-ink-muted">
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-px bg-surface-interactive/50">
          {calendarCells.map((cell) => {
            const dayBlocks = blocksByDate.get(cell.dateKey) ?? [];
            const dayEvents = eventsByDate.get(cell.dateKey) ?? [];
            const totalCount = dayBlocks.length + dayEvents.length;
            const isSelected = cell.dateKey === selectedDateKey;
            const isToday = cell.dateKey === todayKey;
            const hasOverdue = dayBlocks.some(
              (b) => b.status === 'missed' || (b.status !== 'completed' && b.date < todayKey)
            );
            const allCompleted =
              totalCount > 0 &&
              dayBlocks.every((b) => b.status === 'completed') &&
              dayEvents.every((e) => e.completed);
            const hasChess = dayEvents.some((e) => e.category === 'chess');
            const totalMins =
              dayBlocks.reduce((acc, b) => acc + b.durationMinutes, 0) +
              dayEvents.reduce((acc, e) => acc + e.durationMinutes, 0);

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
                  {totalCount > 0 && (
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        hasOverdue
                          ? 'text-amber-400'
                          : allCompleted
                            ? 'text-emerald-400'
                            : 'text-ink-muted'
                      }`}
                    >
                      {totalCount}
                    </span>
                  )}
                </div>

                {totalCount > 0 && (
                  <div className="space-y-0.5 mt-1">
                    <div className="flex items-center gap-0.5">
                      <div
                        className={`h-1 flex-1 rounded-full ${
                          hasOverdue
                            ? 'bg-amber-400/80'
                            : allCompleted
                              ? 'bg-emerald-400/80'
                              : 'bg-[var(--course-accent)]/80'
                        }`}
                      />
                      {hasChess && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-ink-primary shrink-0"
                          title="Includes Chess drill"
                        />
                      )}
                    </div>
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

      <PlannerCalendarAgenda
        selectedDateKey={selectedDateKey}
        todayKey={todayKey}
        selectedBlocks={blocksByDate.get(selectedDateKey) ?? []}
        selectedNativeEvents={eventsByDate.get(selectedDateKey) ?? []}
        onNativeEventsChange={setNativeEvents}
        onLaunchBlock={onLaunchBlock}
        onToggleBlockComplete={onToggleBlockComplete}
      />
    </div>
  );
}
