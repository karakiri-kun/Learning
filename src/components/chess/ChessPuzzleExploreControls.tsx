import { ChevronLeft, ChevronRight, Compass, RotateCcw } from 'lucide-react';
import { memo, useEffect } from 'react';
import {
  formatExploreLine,
  isEditableKeyboardTarget,
  type PuzzleExploreFrame,
} from '../../utils/chess/chessPuzzleExplore';
import { Button } from '../ui/Button';

export interface ChessPuzzleExploreEval {
  readonly label: string;
  readonly bestMoveUci: string | null;
  readonly bestMoveSan: string | null;
}

export interface ChessPuzzleExploreControlsProps {
  puzzleFen: string;
  exploreHistory: readonly PuzzleExploreFrame[];
  cursor: number;
  totalPlies: number;
  exploreEval: ChessPuzzleExploreEval | null;
  canStepPv: boolean;
  onStepBack: () => void;
  onStepForward: () => void;
  onStepPv: () => void;
  onResetPosition: () => void;
}

export const ChessPuzzleExploreControls = memo(function ChessPuzzleExploreControls({
  puzzleFen,
  exploreHistory,
  cursor,
  totalPlies,
  exploreEval,
  canStepPv,
  onStepBack,
  onStepForward,
  onStepPv,
  onResetPosition,
}: ChessPuzzleExploreControlsProps) {
  const lineText = formatExploreLine(puzzleFen, exploreHistory);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableKeyboardTarget(event.target)) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onStepBack();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (cursor < totalPlies) onStepForward();
        else if (canStepPv) onStepPv();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cursor, totalPlies, canStepPv, onStepBack, onStepForward, onStepPv]);

  return (
    <div className="rounded-lg border border-sky-500/25 bg-surface-elevated/70 p-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-sky-300">
          <Compass className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Exploring continuations · FSRS locked</span>
        </span>
        {exploreEval && (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-subtle bg-surface-panel px-2 py-0.5 font-mono text-[11px] tabular-nums text-ink-secondary">
            <span>Eval: {exploreEval.label}</span>
            {exploreEval.bestMoveSan && (
              <span className="text-sky-300">· Best: {exploreEval.bestMoveSan}</span>
            )}
          </span>
        )}
      </div>

      {lineText && (
        <div className="rounded-md bg-surface-panel/80 px-2.5 py-1.5 font-mono text-[11px] text-ink-primary break-words select-all">
          {lineText}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          variant="ghost"
          size="sm"
          disabled={cursor <= 0}
          onClick={onStepBack}
        >
          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={cursor >= totalPlies}
          onClick={onStepForward}
        >
          <span>Forward</span>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={!canStepPv}
          onClick={onStepPv}
        >
          <span>Step Engine PV</span>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={totalPlies === 0}
          onClick={onResetPosition}
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset Position</span>
        </Button>
        <span className="ml-auto rounded border border-subtle bg-surface-panel px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">
          ←/→
        </span>
      </div>
    </div>
  );
});
