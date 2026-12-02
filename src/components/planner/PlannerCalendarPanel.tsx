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
import type { GoogleCalendarSyncMeta } from '../../hooks/useStudyPlanner';
import type {
  GoogleCalendarSyncProgress,
  GoogleCalendarUserSummary,
} from '../../utils/googleCalendarSync';
import type { ScheduledStudyBlock } from '../../types/workbench';
import { GoogleCalendarSyncCard } from './GoogleCalendarSyncCard';

interface PlannerCalendarPanelProps {
  blocks: ScheduledStudyBlock[];
  todayKey: string;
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

      {/* Calendar Header & Open-Format Exports */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="p-1.5 rounded-[4px] bg-[#1A1C22] border border-[#2A2E38] text-[#9CA3AF] hover:text-white"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <h3 className="text-sm font-semibold text-[#F3F4F6] min-w-[140px] text-center">
            {monthLabel}
          </h3>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="p-1.5 rounded-[4px] bg-[#1A1C22] border border-[#2A2E38] text-[#9CA3AF] hover:text-white"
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
            className="ml-1 px-2 py-1 text-xs text-[#9CA3AF] hover:text-white bg-[#1A1C22] border border-[#2A2E38] rounded-[4px] whitespace-nowrap shrink-0"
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
            className="tactile-surface px-2.5 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#20232A] hover:bg-[#2A2E38] disabled:opacity-45 border border-[#323640] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <Download className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
            <span>.ics</span>
          </button>
          <button
            type="button"
            data-testid="export-md-btn"
            disabled={blocks.length === 0}
            onClick={onExportMarkdown}
            title="Download open Markdown checklist for Obsidian, Logseq, or Notion"
            className="tactile-surface px-2.5 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#20232A] hover:bg-[#2A2E38] disabled:opacity-45 border border-[#323640] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <FileText className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
            <span>.md</span>
          </button>
          <button
            type="button"
            data-testid="export-json-btn"
            disabled={blocks.length === 0}
            onClick={onExportJson}
            title="Download open JSON schedule snapshot"
            className="tactile-surface px-2.5 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#20232A] hover:bg-[#2A2E38] disabled:opacity-45 border border-[#323640] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <FileJson className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
            <span>.json</span>
          </button>
        </div>
      </div>

      {/* Month Grid */}
      <div
        data-testid="planner-calendar-grid"
        className="border border-[#262A34] rounded-md overflow-hidden bg-[#131518]"
      >
        <div className="grid grid-cols-7 border-b border-[#242832] bg-[#181B22]">
          {WEEKDAY_LABELS.map((label) => (
            <div
              key={label}
              className="py-1.5 text-center text-[11px] font-medium text-[#8B92A0]"
            >
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-px bg-[#222630]">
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
                className={`min-h-[60px] p-1.5 text-left flex flex-col justify-between transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#E05A2B] ${
                  isSelected
                    ? 'bg-[#232630] ring-1 ring-inset ring-[#E05A2B]'
                    : cell.inMonth
                      ? 'bg-[#15181E] hover:bg-[#1C2028]'
                      : 'bg-[#111317] text-[#5B6270] hover:bg-[#161920]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isToday
                        ? 'text-[#E05A2B] font-semibold'
                        : cell.inMonth
                          ? 'text-[#E5E7EB]'
                          : 'text-[#5B6270]'
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                  {dayBlocks.length > 0 && (
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        hasOverdue
                          ? 'text-amber-400'
                          : allCompleted
                            ? 'text-emerald-400'
                            : 'text-[#9CA3AF]'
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
                            : 'bg-[#E05A2B]/80'
                      }`}
                    />
                    <div className="text-[10px] font-mono tabular-nums text-[#8B92A0] truncate">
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
          <h4 id="selected-day-agenda" className="text-xs font-semibold text-[#ECEEF2] font-mono tabular-nums">
            Agenda for {selectedDateKey}
            {selectedDateKey === todayKey ? ' (Today)' : ''}
          </h4>
          <span className="text-xs font-mono tabular-nums text-[#8B92A0]">
            {selectedBlocks.length} {selectedBlocks.length === 1 ? 'block' : 'blocks'} ·{' '}
            {formatMinutesAsDuration(selectedTotalMins)}
          </span>
        </div>

        {selectedBlocks.length === 0 ? (
          <div className="p-3.5 rounded-md bg-[#16181D] border border-[#242832] text-xs text-[#8B92A0]">
            No study blocks scheduled on {selectedDateKey}.
          </div>
        ) : (
          <div className="divide-y divide-[#242832] border border-[#262A34] rounded-md bg-[#16181D] overflow-hidden">
            {selectedBlocks.map((blk) => {
              const isDone = blk.status === 'completed';
              const isMissed = blk.status === 'missed' || (!isDone && blk.date < todayKey);
              return (
                <div
                  key={blk.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => onToggleBlockComplete(blk.id)}
                      aria-label={isDone ? `Mark "${blk.title}" incomplete` : `Mark "${blk.title}" done`}
                      className="mt-0.5 text-[#8B92A0] hover:text-emerald-400 shrink-0"
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Circle className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono tabular-nums text-[#8B92A0] flex items-center gap-1.5 flex-wrap">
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
                          isDone ? 'line-through text-[#7B8291]' : 'text-[#F3F4F6]'
                        }`}
                      >
                        {blk.title}
                      </div>
                      <div className="text-[11.5px] text-[#9CA3AF]">{blk.subtitle}</div>
                    </div>
                  </div>

                  {!isDone && (
                    <button
                      type="button"
                      onClick={() => onLaunchBlock(blk)}
                      className="tactile-surface px-2.5 py-1 text-xs font-medium text-[#ECEEF2] bg-[#252932] hover:bg-[#303542] border border-[#363B47] rounded-[4px] flex items-center gap-1 whitespace-nowrap shrink-0"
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
