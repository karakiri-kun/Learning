import { ChevronDown, ChevronUp, Target, X } from 'lucide-react';
import { memo, useEffect, useState } from 'react';
import {
  CHESS_GOAL_FOCUS_OPTIONS,
  CHESS_WEEKLY_HOUR_OPTIONS,
  formatChessGoalSummary,
  MAX_GOAL_NOTE_LENGTH,
  resolveTargetRatingDraftCommit,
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
  const [ratingDraft, setRatingDraft] = useState<string>(() =>
    goal.targetRating === null ? '' : String(goal.targetRating)
  );

  useEffect(() => {
    setRatingDraft(goal.targetRating === null ? '' : String(goal.targetRating));
  }, [goal.targetRating]);

  const handleFocus = (focus: ChessGoalFocus) => {
    onChange({ ...goal, focus });
  };

  const handleHours = (weeklyHours: ChessWeeklyHours) => {
    onChange({ ...goal, weeklyHours });
  };

  const handleTargetRatingChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    setRatingDraft(digits);
    if (digits === '') {
      onChange({ ...goal, targetRating: null });
    }
  };

  const commitRatingDraft = () => {
    const { targetRating, normalizedDraft } = resolveTargetRatingDraftCommit(ratingDraft);
    setRatingDraft(normalizedDraft);
    if (goal.targetRating !== targetRating) {
      onChange({ ...goal, targetRating });
    }
  };

  const handleClearRating = () => {
    setRatingDraft('');
    if (goal.targetRating !== null) {
      onChange({ ...goal, targetRating: null });
    }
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
              <div className="relative">
                <input
                  id="chess-goal-target-rating"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={4}
                  value={ratingDraft}
                  onChange={(e) => handleTargetRatingChange(e.target.value)}
                  onBlur={commitRatingDraft}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.currentTarget.blur();
                    }
                  }}
                  placeholder="e.g. 1200"
                  className="w-full rounded-md border border-subtle bg-surface-base pl-2.5 pr-7 py-1 text-xs text-ink-primary placeholder:text-ink-muted/70"
                />
                {ratingDraft.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearRating}
                    aria-label="Clear target rating"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-ink-muted hover:text-ink-primary transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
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
