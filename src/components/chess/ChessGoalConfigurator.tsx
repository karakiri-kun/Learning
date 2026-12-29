import { ChevronDown, ChevronUp, Target } from 'lucide-react';
import { memo, useState } from 'react';
import {
  CHESS_GOAL_FOCUS_OPTIONS,
  CHESS_WEEKLY_HOUR_OPTIONS,
  formatChessGoalSummary,
  MAX_GOAL_NOTE_LENGTH,
  MAX_TARGET_RATING,
  MIN_TARGET_RATING,
  type ChessGoalFocus,
  type ChessTrainingGoal,
  type ChessWeeklyHours,
} from '../../utils/chess/chessGoals';
import { Button } from '../ui/Button';

export interface ChessGoalConfiguratorProps {
  goal: ChessTrainingGoal;
  onChange: (next: ChessTrainingGoal) => void;
  embedded?: boolean;
}

export const ChessGoalConfigurator = memo(function ChessGoalConfigurator({
  goal,
  onChange,
  embedded = false,
}: ChessGoalConfiguratorProps) {
  const [expanded, setExpanded] = useState(false);

  const handleFocus = (focus: ChessGoalFocus) => {
    onChange({ ...goal, focus });
  };

  const handleHours = (weeklyHours: ChessWeeklyHours) => {
    onChange({ ...goal, weeklyHours });
  };

  const handleTargetRating = (raw: string) => {
    if (!raw.trim()) {
      onChange({ ...goal, targetRating: null });
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    onChange({ ...goal, targetRating: parsed });
  };

  const handleCustomNote = (customNote: string) => {
    onChange({ ...goal, customNote: customNote.slice(0, MAX_GOAL_NOTE_LENGTH) });
  };

  return (
    <div
      className={
        embedded
          ? 'space-y-2'
          : 'rounded-xl border border-subtle bg-surface-panel px-3.5 py-2.5 space-y-2.5'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Target className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
          <span className="text-xs font-medium text-ink-primary truncate">
            Goal: {formatChessGoalSummary(goal)}
          </span>
          {!expanded && goal.customNote && (
            <span className="hidden sm:inline text-[11px] text-ink-muted truncate max-w-xs">
              — {goal.customNote}
            </span>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
        >
          <span>{expanded ? 'Done' : 'Edit Goal'}</span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </Button>
      </div>

      {expanded && (
        <div className="space-y-2.5 pt-2 border-t border-subtle">
          <div className="space-y-1">
            <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Focus
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CHESS_GOAL_FOCUS_OPTIONS.map((opt) => {
                const active = goal.focus === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleFocus(opt.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'border-strong bg-surface-elevated text-ink-primary'
                        : 'border-subtle bg-surface-base/40 text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                Weekly Budget
              </div>
              <div className="flex items-center gap-1.5">
                {CHESS_WEEKLY_HOUR_OPTIONS.map((hours) => {
                  const active = goal.weeklyHours === hours;
                  return (
                    <button
                      key={hours}
                      type="button"
                      onClick={() => handleHours(hours)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'border-strong bg-surface-elevated text-ink-primary'
                          : 'border-subtle bg-surface-base/40 text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      {hours}h/wk
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="chess-goal-target-rating"
                className="block text-[11px] font-medium uppercase tracking-wider text-ink-muted"
              >
                Target Rating (optional)
              </label>
              <input
                id="chess-goal-target-rating"
                type="number"
                min={MIN_TARGET_RATING}
                max={MAX_TARGET_RATING}
                value={goal.targetRating ?? ''}
                onChange={(e) => handleTargetRating(e.target.value)}
                placeholder="e.g. 1200"
                className="w-full rounded-md border border-subtle bg-surface-base px-2.5 py-1 text-xs text-ink-primary placeholder:text-ink-muted/70"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="chess-goal-custom-note"
              className="block text-[11px] font-medium uppercase tracking-wider text-ink-muted"
            >
              Custom Focus Note (optional)
            </label>
            <input
              id="chess-goal-custom-note"
              type="text"
              maxLength={MAX_GOAL_NOTE_LENGTH}
              value={goal.customNote}
              onChange={(e) => handleCustomNote(e.target.value)}
              placeholder="e.g. Stop losing to Closed Sicilian"
              className="w-full rounded-md border border-subtle bg-surface-base px-2.5 py-1 text-xs text-ink-primary placeholder:text-ink-muted/70"
            />
          </div>
        </div>
      )}
    </div>
  );
});
