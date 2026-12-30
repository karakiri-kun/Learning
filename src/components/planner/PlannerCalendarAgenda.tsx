import { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { formatMinutesAsDuration } from '../../utils/studyPlannerEngine';
import { isSelfCheckableStudyBlock } from '../../utils/planner/coursePlannerAdapter';
import {
  addNativeCalendarEvent,
  deleteNativeCalendarEvent,
  toggleNativeCalendarEvent,
  type NativeCalendarCategory,
  type NativeCalendarEvent,
} from '../../utils/planner/nativeCalendarStore';
import type { ScheduledStudyBlock } from '../../types/workbench';

interface PlannerCalendarAgendaProps {
  selectedDateKey: string;
  todayKey: string;
  selectedBlocks: ScheduledStudyBlock[];
  selectedNativeEvents: NativeCalendarEvent[];
  onNativeEventsChange: (events: NativeCalendarEvent[]) => void;
  onLaunchBlock: (block: ScheduledStudyBlock) => void;
  onToggleBlockComplete: (blockId: string) => void;
}

const DURATION_OPTIONS = [30, 45, 60, 90] as const;
const CATEGORY_OPTIONS: readonly { value: NativeCalendarCategory; label: string }[] = [
  { value: 'chess', label: 'Chess' },
  { value: 'study', label: 'Study' },
  { value: 'custom', label: 'Custom' },
];

const CATEGORY_BADGE_CLASSES: Record<NativeCalendarCategory, string> = {
  chess: 'bg-surface-elevated text-ink-primary border-strong',
  study: 'bg-surface-elevated text-tone-ok border-subtle',
  custom: 'bg-surface-elevated text-ink-secondary border-subtle',
};

export function PlannerCalendarAgenda({
  selectedDateKey,
  todayKey,
  selectedBlocks,
  selectedNativeEvents,
  onNativeEventsChange,
  onLaunchBlock,
  onToggleBlockComplete,
}: PlannerCalendarAgendaProps) {
  const [isAddingEvent, setIsAddingEvent] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDetail, setDraftDetail] = useState('');
  const [draftTime, setDraftTime] = useState('19:00');
  const [draftDuration, setDraftDuration] = useState<number>(45);
  const [draftCategory, setDraftCategory] = useState<NativeCalendarCategory>('study');

  const selectedTotalCount = selectedBlocks.length + selectedNativeEvents.length;
  const selectedTotalMins =
    selectedBlocks.reduce((acc, b) => acc + b.durationMinutes, 0) +
    selectedNativeEvents.reduce((acc, e) => acc + e.durationMinutes, 0);

  const resetDraft = () => {
    setDraftTitle('');
    setDraftDetail('');
    setDraftTime('19:00');
    setDraftDuration(45);
    setDraftCategory('study');
    setIsAddingEvent(false);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftTitle.trim();
    if (!trimmed) return;
    const next = addNativeCalendarEvent({
      dateKey: selectedDateKey,
      startTime: draftTime || '19:00',
      durationMinutes: draftDuration,
      title: trimmed,
      detail: draftDetail.trim(),
      category: draftCategory,
    });
    onNativeEventsChange(next);
    resetDraft();
  };

  return (
    <section aria-labelledby="selected-day-agenda" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <h4
            id="selected-day-agenda"
            className="text-xs font-semibold text-ink-primary font-mono tabular-nums"
          >
            Agenda for {selectedDateKey}
            {selectedDateKey === todayKey ? ' (Today)' : ''}
          </h4>
          <span className="text-xs font-mono tabular-nums text-ink-muted">
            {selectedTotalCount} {selectedTotalCount === 1 ? 'item' : 'items'} ·{' '}
            {formatMinutesAsDuration(selectedTotalMins)}
          </span>
        </div>
        <button
          type="button"
          data-testid="calendar-add-event-btn"
          onClick={() => setIsAddingEvent((open) => !open)}
          className="tactile-surface px-2.5 py-1 text-xs font-medium text-ink-primary bg-surface-elevated hover:bg-surface-interactive border border-strong rounded flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          {isAddingEvent ? (
            <>
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5 text-[var(--course-accent)]" aria-hidden="true" />
              <span>Add Event</span>
            </>
          )}
        </button>
      </div>

      {isAddingEvent && (
        <form
          onSubmit={handleSaveEvent}
          className="p-3 rounded-md bg-surface-panel border border-strong space-y-2.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Event title (e.g. Review Catalan lines)"
              autoFocus
              required
              className="w-full px-2.5 py-1.5 text-xs rounded bg-surface-canvas border border-subtle text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-[var(--course-accent)]"
            />
            <input
              type="time"
              value={draftTime}
              onChange={(e) => setDraftTime(e.target.value)}
              aria-label="Start time"
              className="px-2.5 py-1.5 text-xs font-mono rounded bg-surface-canvas border border-subtle text-ink-primary focus:outline-none focus:border-[var(--course-accent)]"
            />
          </div>

          <input
            type="text"
            value={draftDetail}
            onChange={(e) => setDraftDetail(e.target.value)}
            placeholder="Notes or detail (optional)"
            className="w-full px-2.5 py-1.5 text-xs rounded bg-surface-canvas border border-subtle text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-[var(--course-accent)]"
          />

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1" role="group" aria-label="Duration">
                {DURATION_OPTIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDraftDuration(mins)}
                    className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors ${
                      draftDuration === mins
                        ? 'bg-surface-overlay text-[var(--course-accent)] border-[var(--course-accent)]'
                        : 'bg-surface-canvas text-ink-muted border-subtle hover:text-ink-primary'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1" role="group" aria-label="Category">
                {CATEGORY_OPTIONS.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setDraftCategory(cat.value)}
                    className={`px-2 py-0.5 text-[11px] font-medium rounded border transition-colors ${
                      draftCategory === cat.value
                        ? 'bg-surface-overlay text-ink-primary border-strong'
                        : 'bg-surface-canvas text-ink-muted border-subtle hover:text-ink-primary'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={resetDraft}
                className="px-2.5 py-1 text-xs text-ink-muted hover:text-ink-primary rounded border border-subtle bg-surface-canvas"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 text-xs font-medium text-ink-primary rounded border border-[var(--course-accent)] bg-surface-elevated hover:bg-surface-interactive"
              >
                Save
              </button>
            </div>
          </div>
        </form>
      )}

      {selectedTotalCount === 0 ? (
        <div className="p-3.5 rounded-md bg-surface-panel border border-subtle text-xs text-ink-muted">
          No study blocks or events scheduled on {selectedDateKey}.
        </div>
      ) : (
        <div className="divide-y divide-subtle border border-subtle rounded-md bg-surface-panel overflow-hidden">
          {selectedNativeEvents.map((ev) => (
            <div
              key={ev.id}
              className="px-3.5 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onNativeEventsChange(toggleNativeCalendarEvent(ev.id))}
                  aria-label={
                    ev.completed ? `Mark "${ev.title}" incomplete` : `Mark "${ev.title}" done`
                  }
                  className="mt-0.5 text-ink-muted hover:text-emerald-400 shrink-0"
                >
                  {ev.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Circle className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono tabular-nums text-ink-muted flex items-center gap-1.5 flex-wrap">
                    <span>{ev.startTime}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ev.durationMinutes}m</span>
                    <span
                      className={`px-1.5 py-0.2 rounded border font-sans font-medium capitalize ${CATEGORY_BADGE_CLASSES[ev.category]}`}
                    >
                      {ev.category}
                    </span>
                  </div>
                  <div
                    className={`text-xs font-semibold mt-0.5 ${
                      ev.completed ? 'line-through text-ink-muted' : 'text-ink-primary'
                    }`}
                  >
                    {ev.title}
                  </div>
                  {ev.detail && <div className="text-xs text-ink-muted">{ev.detail}</div>}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNativeEventsChange(deleteNativeCalendarEvent(ev.id))}
                aria-label={`Delete "${ev.title}"`}
                title="Delete event"
                className="p-1.5 rounded text-ink-muted hover:text-ink-primary hover:bg-surface-elevated shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}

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
                    onClick={() =>
                      isManual || isDone ? onToggleBlockComplete(blk.id) : onLaunchBlock(blk)
                    }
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
                    className="tactile-surface px-2.5 py-1 text-xs font-medium text-ink-primary bg-surface-elevated hover:bg-surface-interactive border border-strong rounded flex items-center gap-1 whitespace-nowrap shrink-0"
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
  );
}
