import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  FlipVertical2,
  RotateCcw,
} from 'lucide-react';
import { memo } from 'react';
import type { ChessGameRecord, ChessReplayFrame } from '../../utils/chess/chessTypes';
import { Button } from '../ui/Button';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ChessBoardSvg } from './ChessBoardSvg';

function formatClock(seconds: number | undefined): string {
  if (seconds === undefined) return '';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export interface ChessBoardReplayPanelProps {
  activeGame: ChessGameRecord | null;
  replayFrames: readonly ChessReplayFrame[];
  safeFrameIdx: number;
  displayFen: string;
  displayLastMove: { from: string; to: string } | null;
  flipped: boolean;
  freeMode: boolean;
  selectedSquare: string | null;
  legalTargets: readonly string[];
  onSetFrameIdx: (idx: number) => void;
  onPrevFrame: () => void;
  onNextFrame: () => void;
  onToggleFlip: () => void;
  onToggleFreeMode: () => void;
  onResetFreeBoard: () => void;
  onSquareClick: (square: string) => void;
}

export const ChessBoardReplayPanel = memo(function ChessBoardReplayPanel({
  activeGame,
  replayFrames,
  safeFrameIdx,
  displayFen,
  displayLastMove,
  flipped,
  freeMode,
  selectedSquare,
  legalTargets,
  onSetFrameIdx,
  onPrevFrame,
  onNextFrame,
  onToggleFlip,
  onToggleFreeMode,
  onResetFreeBoard,
  onSquareClick,
}: ChessBoardReplayPanelProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
      <div className="space-y-3">
        <ChessBoardSvg
          fen={displayFen}
          flipped={flipped}
          lastMove={displayLastMove}
          selectedSquare={selectedSquare}
          legalTargets={legalTargets}
          onSquareClick={onSquareClick}
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {!freeMode && (
            <>
              <Button variant="secondary" size="sm" onClick={() => onSetFrameIdx(0)}>
                <ChevronsLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
              <Button variant="secondary" size="sm" onClick={onPrevFrame}>
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
              <Button variant="secondary" size="sm" onClick={onNextFrame}>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onSetFrameIdx(Math.max(0, replayFrames.length - 1))}
              >
                <ChevronsRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" onClick={onToggleFlip}>
            <FlipVertical2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Flip</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={onToggleFreeMode}>
            <span>{freeMode ? 'Replay Mode' : 'Free Board'}</span>
          </Button>
          {freeMode && (
            <Button variant="ghost" size="sm" onClick={onResetFreeBoard}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      <SurfaceCard className="p-3.5 space-y-2.5 max-h-96 overflow-y-auto">
        {freeMode ? (
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-ink-primary">Free Practice Board</h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Click a piece to see legal moves and practice positions freely.
            </p>
          </div>
        ) : activeGame ? (
          <>
            <div>
              <div className="text-xs font-semibold text-ink-primary">
                {activeGame.whiteName} vs. {activeGame.blackName}
              </div>
              <div className="text-[11px] text-ink-muted">
                {activeGame.eco} · {activeGame.openingName}
              </div>
            </div>
            <div className="flex flex-wrap gap-1 font-mono text-xs">
              {replayFrames.slice(1).map((frame, i) => {
                const idx = i + 1;
                const isCurrent = idx === safeFrameIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSetFrameIdx(idx)}
                    className={`px-1.5 py-0.5 rounded cursor-pointer ${
                      isCurrent
                        ? 'bg-sky-500/25 text-sky-200 font-semibold'
                        : 'text-ink-secondary hover:bg-surface-elevated'
                    }`}
                  >
                    {frame.color === 'w' ? `${frame.moveNumber}. ` : ''}
                    {frame.san}
                    {frame.clockSec !== undefined && (
                      <span className="ml-1 text-[11px] text-ink-muted">
                        {formatClock(frame.clockSec)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-ink-primary">No game selected</h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Pick a game from Import &amp; Games to step through its moves, or switch to Free Board.
            </p>
          </div>
        )}
      </SurfaceCard>
    </div>
  );
});
