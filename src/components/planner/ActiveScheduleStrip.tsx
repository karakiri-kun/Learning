import { memo, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';

interface ActiveScheduleStripProps {
  totalBlocks: number;
  courseBlocks: number;
  scope: 'course' | 'all';
  activeSubTab: 'today' | 'calendar' | 'setup';
  isGoogleCalendarConnected?: boolean;
  isDeleting?: boolean;
  onViewAllBlocks: () => void;
  onConfigure: () => void;
  onDeleteSchedule: () => void | Promise<void>;
}

export const ActiveScheduleStrip = memo(function ActiveScheduleStrip({
  totalBlocks,
  courseBlocks,
  scope,
  activeSubTab,
  isGoogleCalendarConnected = false,
  isDeleting = false,
  onViewAllBlocks,
  onConfigure,
  onDeleteSchedule,
}: ActiveScheduleStripProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (totalBlocks === 0) return null;

  return (
    <div
      data-testid="planner-active-schedule-strip"
      className="px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-2 flex-wrap text-xs"
    >
      <span className="text-[#C4C9D4] font-mono tabular-nums">
        Active schedule: <strong className="text-white">{totalBlocks}</strong> blocks
        {scope === 'course' && courseBlocks < totalBlocks ? ` (${courseBlocks} in this course)` : ''}
      </span>
      <div className="flex items-center gap-2.5 flex-wrap">
        {activeSubTab !== 'calendar' && (
          <button
            type="button"
            onClick={onViewAllBlocks}
            className="text-[11.5px] text-emerald-300 hover:text-emerald-200 font-medium"
          >
            View All Blocks
          </button>
        )}
        {activeSubTab !== 'setup' && (
          <button
            type="button"
            onClick={onConfigure}
            className="text-[11.5px] text-[#9BA3B0] hover:text-white font-medium"
          >
            Configure
          </button>
        )}
        {!confirmDelete ? (
          <button
            type="button"
            data-testid="planner-delete-schedule-btn"
            onClick={() => setConfirmDelete(true)}
            className="text-[11.5px] text-rose-300/90 hover:text-rose-200 inline-flex items-center gap-1 font-medium"
          >
            <Trash2 className="w-3 h-3" aria-hidden="true" />
            <span>Delete Schedule</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <button
              type="button"
              data-testid="planner-confirm-delete-schedule-btn"
              disabled={isDeleting}
              onClick={() => {
                void Promise.resolve(onDeleteSchedule()).finally(() => setConfirmDelete(false));
              }}
              className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1"
            >
              {isDeleting && <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />}
              <span>
                {isDeleting
                  ? 'Deleting…'
                  : isGoogleCalendarConnected
                    ? `Confirm Delete (${totalBlocks} + Google Cal)`
                    : `Confirm Delete (${totalBlocks})`}
              </span>
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setConfirmDelete(false)}
              className="text-[11px] text-[#9BA3B0] hover:text-white disabled:opacity-50"
            >
              Cancel
            </button>
          </span>
        )}
      </div>
    </div>
  );
});
