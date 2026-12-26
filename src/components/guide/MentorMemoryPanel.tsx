import { memo, useCallback, useEffect, useState } from 'react';
import { Brain, Pin, PinOff, Trash2, X } from 'lucide-react';
import {
  deleteMentorMemory,
  loadMentorMemories,
  togglePinMentorMemory,
  type MentorMemoryEntry,
} from '../../utils/mentor/mentorMemoryStore';

export interface MentorMemoryPanelProps {
  readonly activeCourseId?: string;
  readonly refreshSeq?: number;
  readonly onClose: () => void;
  readonly onCountChange?: (count: number) => void;
}

/**
 * Collapsible cross-session Mentor Memory panel (lazy-loaded).
 * Allows learners to inspect, pin/unpin, or delete stored coaching insights.
 */
const MentorMemoryPanel = memo(function MentorMemoryPanel({
  activeCourseId,
  refreshSeq = 0,
  onClose,
  onCountChange,
}: MentorMemoryPanelProps) {
  const [memories, setMemories] = useState<MentorMemoryEntry[]>(() => loadMentorMemories());
  const [courseFilter, setCourseFilter] = useState<'course' | 'all'>('all');

  const syncFromStore = useCallback(() => {
    const loaded = loadMentorMemories();
    setMemories(loaded);
    onCountChange?.(loaded.length);
  }, [onCountChange]);

  useEffect(() => {
    syncFromStore();
  }, [refreshSeq, syncFromStore]);

  const handleTogglePin = (id: string) => {
    const next = togglePinMentorMemory(id);
    setMemories(next);
    onCountChange?.(next.length);
  };

  const handleDelete = (id: string) => {
    const next = deleteMentorMemory(id);
    setMemories(next);
    onCountChange?.(next.length);
  };

  const visible =
    courseFilter === 'course' && activeCourseId
      ? memories.filter((m) => m.courseId.toLowerCase() === activeCourseId.toLowerCase())
      : memories;

  return (
    <div
      data-testid="mentor-memory-panel"
      className="rounded-md bg-surface-canvas border border-strong p-2.5 space-y-2 shrink-0"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Brain className="w-3.5 h-3.5 text-[var(--course-accent)] shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold text-ink-primary truncate">
            Mentor Memories ({memories.length})
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {activeCourseId && (
            <button
              type="button"
              onClick={() => setCourseFilter((prev) => (prev === 'all' ? 'course' : 'all'))}
              className="px-1.5 py-0.5 text-[11px] text-ink-secondary hover:text-white bg-surface-elevated border border-subtle rounded transition-colors"
            >
              {courseFilter === 'course' ? `Course: ${activeCourseId}` : 'All courses'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Mentor Memories panel"
            className="p-0.5 text-ink-muted hover:text-white hover:bg-white/[0.06] rounded transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="text-[11px] text-ink-muted leading-relaxed">
          No saved memories yet. Click <span className="text-ink-secondary">Remember this insight</span> on any Guide reply to carry key breakthroughs across sessions.
        </p>
      ) : (
        <ul className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
          {visible.map((mem) => (
            <li
              key={mem.id}
              className="p-2 rounded-[4px] bg-surface-elevated border border-subtle flex items-start justify-between gap-2"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1 text-[11px] font-mono text-ink-muted">
                  <span className="px-1 py-0.25 rounded bg-surface-canvas border border-subtle text-[var(--course-accent)]">
                    {mem.courseId}
                  </span>
                  <span>#{mem.topicTag}</span>
                  {mem.pinned && (
                    <span className="text-amber-300 font-semibold">Pinned</span>
                  )}
                </div>
                <p className="text-[11px] text-ink-secondary leading-snug break-words">
                  {mem.summary}
                </p>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleTogglePin(mem.id)}
                  aria-label={mem.pinned ? 'Unpin memory' : 'Pin memory'}
                  title={mem.pinned ? 'Unpin memory' : 'Pin memory'}
                  className="p-1 text-ink-muted hover:text-amber-300 hover:bg-white/[0.06] rounded transition-colors"
                >
                  {mem.pinned ? (
                    <PinOff className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <Pin className="w-3 h-3" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(mem.id)}
                  aria-label="Delete memory"
                  title="Delete memory"
                  className="p-1 text-ink-muted hover:text-rose-300 hover:bg-white/[0.06] rounded transition-colors"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

export default MentorMemoryPanel;
