import { Check, Copy } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChessColor } from '../../utils/chess/chessTypes';
import { Button } from '../ui/Button';

export function buildPracticePgn(params: {
  eco: string;
  openingName: string;
  userColor: ChessColor;
  sans: readonly string[];
}): string {
  const whiteName = params.userColor === 'white' ? 'Player' : 'Lozza Engine';
  const blackName = params.userColor === 'black' ? 'Player' : 'Lozza Engine';
  const headers = [
    '[Event "Opening Practice"]',
    `[ECO "${params.eco}"]`,
    `[Opening "${params.openingName}"]`,
    `[White "${whiteName}"]`,
    `[Black "${blackName}"]`,
  ];
  const moveTokens: string[] = [];
  for (let i = 0; i < params.sans.length; i += 2) {
    const moveNo = Math.floor(i / 2) + 1;
    const white = params.sans[i];
    const black = params.sans[i + 1];
    moveTokens.push(black ? `${moveNo}. ${white} ${black}` : `${moveNo}. ${white}`);
  }
  return `${headers.join('\n')}\n\n${moveTokens.join(' ')}`.trim();
}

export interface ChessPracticeMoveTapeProps {
  eco: string;
  openingName: string;
  userColor: ChessColor;
  sans: readonly string[];
  reps: number;
  targetReps: number;
  repCompleted: boolean;
  onNextRep: () => void;
  onContinueVsEngine: () => void;
  onExit: () => void;
}

export const ChessPracticeMoveTape = memo(function ChessPracticeMoveTape({
  eco,
  openingName,
  userColor,
  sans,
  reps,
  targetReps,
  repCompleted,
  onNextRep,
  onContinueVsEngine,
  onExit,
}: ChessPracticeMoveTapeProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const pgn = useMemo(
    () => buildPracticePgn({ eco, openingName, userColor, sans }),
    [eco, openingName, sans, userColor]
  );

  const handleCopy = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return;
    void navigator.clipboard
      .writeText(pgn)
      .then(() => {
        setCopied(true);
        if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
  }, [pgn]);

  const movePairs = useMemo(() => {
    const pairs: Array<{ moveNo: number; white: string; black?: string; wIdx: number; bIdx: number }> = [];
    for (let i = 0; i < sans.length; i += 2) {
      pairs.push({
        moveNo: Math.floor(i / 2) + 1,
        white: sans[i],
        black: sans[i + 1],
        wIdx: i,
        bIdx: i + 1,
      });
    }
    return pairs;
  }, [sans]);

  const goalMet = reps >= targetReps;

  return (
    <div className="space-y-2.5">
      {repCompleted && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-strong bg-surface-elevated px-3 py-2 text-xs">
          <span className="font-medium text-ink-primary">
            {goalMet
              ? `Goal met (${reps}/${targetReps})!`
              : `✓ Clean rep ${reps}/${targetReps} complete!`}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {goalMet ? (
              <>
                <Button variant="primary" size="sm" onClick={onExit}>
                  Back to Analytics →
                </Button>
                <Button variant="secondary" size="sm" onClick={onNextRep}>
                  Practice Again
                </Button>
              </>
            ) : (
              <>
                <Button variant="primary" size="sm" onClick={onNextRep}>
                  {`Start Rep ${reps + 1}/${targetReps} →`}
                </Button>
                <Button variant="secondary" size="sm" onClick={onContinueVsEngine}>
                  Continue vs Engine
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      <div className="rounded-lg border border-subtle bg-surface-panel p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-ink-secondary">Move Sequence (PGN)</span>
          <Button variant="ghost" size="sm" onClick={handleCopy} disabled={sans.length === 0}>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy PGN'}</span>
          </Button>
        </div>

        <div className="max-h-20 overflow-y-auto font-mono tabular-nums text-xs leading-relaxed text-ink-secondary">
          {movePairs.length === 0 ? (
            <span className="text-ink-muted">Make your first move on the board...</span>
          ) : (
            <div className="flex flex-wrap gap-x-2 gap-y-0.5">
              {movePairs.map((pair) => (
                <span key={pair.moveNo} className="whitespace-nowrap">
                  <span className="text-ink-muted mr-1">{pair.moveNo}.</span>
                  <span
                    className={
                      pair.wIdx === sans.length - 1
                        ? 'text-ink-primary font-semibold bg-surface-elevated px-1 rounded'
                        : 'text-ink-secondary'
                    }
                  >
                    {pair.white}
                  </span>
                  {pair.black && (
                    <span
                      className={
                        pair.bIdx === sans.length - 1
                          ? 'ml-1 text-ink-primary font-semibold bg-surface-elevated px-1 rounded'
                          : 'ml-1 text-ink-secondary'
                      }
                    >
                      {pair.black}
                    </span>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
