import {
  CheckCircle2,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { memo } from 'react';
import type { ChessBlunderPuzzle } from '../../utils/chess/chessTypes';
import { formatEvalLabel } from '../../utils/chess/uciEngineClient';
import { formatFsrsStatusLabel } from '../../utils/fsrs/fsrsEngine';
import { Button } from '../ui/Button';
import { SurfaceCard } from '../ui/SurfaceCard';

export type ChessPuzzleSourceFilter = 'concept' | 'game-blunder' | 'all';

export interface ChessPuzzleQueueCardProps {
  activePuzzle: ChessBlunderPuzzle;
  filteredPuzzles: readonly ChessBlunderPuzzle[];
  sourceFilter: ChessPuzzleSourceFilter;
  onSourceFilterChange: (next: ChessPuzzleSourceFilter) => void;
  dueCount: number;
  nowMs: number;
  solveState: 'playing' | 'solved' | 'wrong';
  feedback: string | null;
  canScan: boolean;
  isScanning: boolean;
  scanProgress: { done: number; total: number } | null;
  onScanGames: () => void;
  onRefreshConcepts: () => void;
  onSelectPuzzle: (id: string) => void;
  confirmingClear: boolean;
  onSetConfirmingClear: (val: boolean) => void;
  onResetPuzzles?: () => void;
  onDeletePuzzle?: () => void;
  onClearPuzzles?: () => void;
}

export const ChessPuzzleQueueCard = memo(function ChessPuzzleQueueCard({
  activePuzzle,
  filteredPuzzles,
  sourceFilter,
  onSourceFilterChange,
  dueCount,
  nowMs,
  solveState,
  feedback,
  canScan,
  isScanning,
  scanProgress,
  onScanGames,
  onRefreshConcepts,
  onSelectPuzzle,
  confirmingClear,
  onSetConfirmingClear,
  onResetPuzzles,
  onDeletePuzzle,
  onClearPuzzles,
}: ChessPuzzleQueueCardProps) {
  const isConcept = activePuzzle.source === 'concept';

  return (
    <SurfaceCard className="p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xs font-semibold text-ink-primary">
              {isConcept && activePuzzle.conceptTitle
                ? activePuzzle.conceptTitle
                : 'Find the Best Move'}
            </h3>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-strong bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-ink-primary">
              <span
                className={`w-2 h-2 rounded-sm border border-strong ${
                  activePuzzle.sideToMove === 'w' ? 'bg-ink-primary' : 'bg-surface-canvas'
                }`}
                aria-hidden="true"
              />
              {activePuzzle.sideToMove === 'w' ? 'White to play' : 'Black to play'}
            </span>
          </div>
          {isConcept ? (
            activePuzzle.whyForYou && (
              <div className="inline-flex items-center rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-200">
                {activePuzzle.whyForYou}
              </div>
            )
          ) : (
            <div className="text-[11px] text-ink-muted">
              {activePuzzle.openingName} · You played {activePuzzle.playedMoveSan}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono text-[11px] tabular-nums text-ink-muted">
            {dueCount}/{filteredPuzzles.length} due
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-ink-secondary">
        <span>Before {formatEvalLabel(activePuzzle.evalBeforeCp, null)}</span>
        {!isConcept && (
          <span className="text-rose-400">-{activePuzzle.winDropPct.toFixed(0)}% win</span>
        )}
        <span className="text-ink-muted">{formatFsrsStatusLabel(activePuzzle.fsrs, nowMs)}</span>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-3 py-2 text-xs flex items-start gap-2 ${
            solveState === 'solved'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : solveState === 'wrong'
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                : 'border-sky-500/30 bg-sky-500/10 text-sky-200'
          }`}
        >
          {solveState === 'solved' && (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{feedback}</span>
        </div>
      )}

      {isConcept && solveState === 'solved' && activePuzzle.conceptTip && (
        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 leading-relaxed">
          <span className="font-semibold">Rule to remember:</span> {activePuzzle.conceptTip}
        </div>
      )}

      <div className="pt-2 border-t border-subtle space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-subtle bg-surface-canvas p-0.5 text-[11px]">
            {(
              [
                ['concept', 'Concepts'],
                ['game-blunder', 'Your Blunders'],
                ['all', 'All'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => onSourceFilterChange(val)}
                className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                  sourceFilter === val
                    ? 'bg-surface-elevated text-ink-primary font-medium'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="text-ink-muted hover:text-ink-primary"
              onClick={onRefreshConcepts}
              title="Refresh Concept Drills"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="sr-only">Refresh Concept Drills</span>
            </Button>
            {canScan && (
              <Button
                variant="ghost"
                size="sm"
                className="text-ink-muted hover:text-ink-primary"
                disabled={isScanning}
                onClick={onScanGames}
              >
                {isScanning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {isScanning && scanProgress
                    ? `${scanProgress.done}/${scanProgress.total}`
                    : 'Scan'}
                </span>
              </Button>
            )}
          </div>
        </div>

        <ul className="space-y-1 max-h-48 overflow-y-auto">
          {filteredPuzzles.map((p) => {
            const pIsConcept = p.source === 'concept';
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onSelectPuzzle(p.id)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left cursor-pointer ${
                    p.id === activePuzzle.id
                      ? 'bg-surface-elevated text-ink-primary font-medium'
                      : 'text-ink-secondary hover:bg-surface-elevated/40'
                  }`}
                >
                  <span className="truncate flex items-center gap-1.5">
                    {pIsConcept ? (
                      <>
                        <span className="shrink-0 rounded border border-strong bg-surface-canvas px-1 py-0.5 text-[11px] text-ink-muted">
                          Concept
                        </span>
                        <span className="truncate">{p.conceptTitle ?? p.openingName}</span>
                      </>
                    ) : (
                      <span className="truncate">
                        {p.sideToMove === 'w' ? 'W' : 'B'} · played {p.playedMoveSan}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">
                    {formatFsrsStatusLabel(p.fsrs, nowMs)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {(onResetPuzzles || onDeletePuzzle || onClearPuzzles) && (
          <div className="pt-2 border-t border-subtle flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {onResetPuzzles && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-ink-muted hover:text-ink-primary"
                  onClick={onResetPuzzles}
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset All</span>
                </Button>
              )}
              {onDeletePuzzle && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-ink-muted hover:text-tone-error"
                  onClick={onDeletePuzzle}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </Button>
              )}
            </div>
            {onClearPuzzles &&
              (confirmingClear ? (
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-tone-error hover:text-tone-error"
                    onClick={onClearPuzzles}
                  >
                    <span>Confirm Clear</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-ink-muted hover:text-ink-primary"
                    onClick={() => onSetConfirmingClear(false)}
                  >
                    <span>Cancel</span>
                  </Button>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-ink-muted hover:text-tone-error"
                  onClick={() => onSetConfirmingClear(true)}
                >
                  <span>Clear Queue</span>
                </Button>
              ))}
          </div>
        )}
      </div>
    </SurfaceCard>
  );
});
