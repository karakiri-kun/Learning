import { ArrowRight, CheckSquare, Square } from 'lucide-react';
import type { ChessDossierRecord } from '../../utils/chess/chessDossierStore';
import {
  resolveDrillPracticeAction,
  type ChessOpeningPracticeTarget,
} from '../../utils/chess/chessOpeningPractice';
import { InlineFormattedText } from '../InlineFormattedText';
import { Button } from '../ui/Button';

export interface ChessDossierModalFooterProps {
  activeDossier: ChessDossierRecord | null;
  primaryPlayer: string | null;
  completedDrillCount: number;
  practiceTargets: readonly ChessOpeningPracticeTarget[];
  onToggleDrill: (drillId: string) => void;
  onPracticeOpening?: (target: ChessOpeningPracticeTarget) => void;
  onOpenPuzzles?: () => void;
}

export function ChessDossierModalFooter({
  activeDossier,
  completedDrillCount,
  practiceTargets,
  onToggleDrill,
  onPracticeOpening,
  onOpenPuzzles,
}: ChessDossierModalFooterProps) {
  if (!activeDossier || activeDossier.drills.length === 0) {
    return null;
  }

  return (
    <div className="border-t border-subtle pt-3 space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-ink-primary">Weekly Drill Tracker</span>
        <span className="font-mono text-[11px] text-ink-muted">
          {completedDrillCount}/{activeDossier.drills.length} done
        </span>
      </div>
      <ul className="space-y-1.5">
        {activeDossier.drills.map((drill) => {
          const action = resolveDrillPracticeAction(drill, practiceTargets);
          return (
            <li
              key={drill.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md border border-subtle bg-surface-base/40 px-2.5 py-2 text-xs"
            >
              <button
                type="button"
                onClick={() => onToggleDrill(drill.id)}
                className="flex items-start gap-2 text-left min-w-0 cursor-pointer"
              >
                {drill.completed ? (
                  <CheckSquare className="w-4 h-4 text-tone-ok shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Square className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span className="min-w-0">
                  <span
                    className={`font-semibold block ${
                      drill.completed ? 'line-through text-ink-muted' : 'text-ink-primary'
                    }`}
                  >
                    <InlineFormattedText text={drill.title} />
                  </span>
                  {drill.detail && (
                    <span className="text-[11px] text-ink-secondary leading-relaxed block">
                      <InlineFormattedText text={drill.detail} />
                    </span>
                  )}
                </span>
              </button>
              {action?.kind === 'opening' && onPracticeOpening && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0 self-end sm:self-center"
                  onClick={() => onPracticeOpening(action.target)}
                >
                  <span>Practice on Board</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              )}
              {action?.kind === 'puzzles' && onOpenPuzzles && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0 self-end sm:self-center"
                  onClick={onOpenPuzzles}
                >
                  <span>Open Puzzles</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
