import { Chess, type Square } from 'chess.js';
import {
  CheckCircle2,
  Lightbulb,
  Loader2,
  RotateCcw,
  Search,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FsrsRating } from '../../types/fsrs';
import { isAudioMuted, subscribeAudioMute, toggleAudioMuted } from '../../utils/audioChime';
import { classifyChessMoveSound, playChessMoveSound } from '../../utils/chess/chessSoundEffects';
import {
  extractTelemetryBlunderPuzzles,
  resolveNextPuzzleId,
  resolvePinnedActivePuzzleId,
} from '../../utils/chess/chessTelemetryPuzzles';
import type { ChessBlunderPuzzle, ChessGameRecord } from '../../utils/chess/chessTypes';
import { formatEvalLabel, type UciEngineClient } from '../../utils/chess/uciEngineClient';
import { formatFsrsStatusLabel, scheduleFsrsCard } from '../../utils/fsrs/fsrsEngine';
import { Button } from '../ui/Button';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ChessBoardSvg, type ChessBoardArrow } from './ChessBoardSvg';

export interface ChessBlunderPuzzlesPanelProps {
  puzzles: readonly ChessBlunderPuzzle[];
  scopedGames?: readonly ChessGameRecord[];
  getEngine?: () => UciEngineClient;
  onPuzzlesExtracted?: (extracted: ChessBlunderPuzzle[]) => Promise<void> | void;
  onUpdatePuzzle: (updated: ChessBlunderPuzzle) => Promise<void> | void;
  onDeletePuzzle?: (id: string) => Promise<void> | void;
  onResetPuzzles?: () => Promise<void> | void;
  onClearPuzzles?: () => Promise<void> | void;
  onJumpToBoard: () => void;
}

type SolveState = 'playing' | 'solved' | 'wrong';

export const ChessBlunderPuzzlesPanel = memo(function ChessBlunderPuzzlesPanel({
  puzzles,
  scopedGames,
  getEngine,
  onPuzzlesExtracted,
  onUpdatePuzzle,
  onDeletePuzzle,
  onResetPuzzles,
  onClearPuzzles,
  onJumpToBoard,
}: ChessBlunderPuzzlesPanelProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [displayFen, setDisplayFen] = useState<string | null>(null);
  const [audioMuted, setAudioMuted] = useState<boolean>(() => isAudioMuted());
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [solveState, setSolveState] = useState<SolveState>('playing');
  const [hintUsed, setHintUsed] = useState(false);
  const [failedOnce, setFailedOnce] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<{ done: number; total: number } | null>(null);
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const autoScannedKeyRef = useRef<string | null>(null);

  const canScan = Boolean(scopedGames && scopedGames.length > 0 && getEngine && onPuzzlesExtracted);

  const handleScanGames = useCallback(async () => {
    if (!scopedGames || scopedGames.length === 0 || !getEngine || !onPuzzlesExtracted || isScanning) return;
    setIsScanning(true);
    setScanProgress(null);
    setScanStatus(null);
    try {
      const existingIds = new Set(puzzles.map((p) => p.id));
      const extracted = await extractTelemetryBlunderPuzzles({
        games: scopedGames,
        existingPuzzleIds: existingIds,
        getEngine,
        maxPuzzles: 8,
        onProgress: (done, total) => setScanProgress({ done, total }),
      });
      if (extracted.length > 0) {
        await onPuzzlesExtracted(extracted);
        setScanStatus(`Added ${extracted.length} puzzle${extracted.length === 1 ? '' : 's'} from your games.`);
      } else {
        setScanStatus('No new blunder puzzles found in the current game set.');
      }
    } finally {
      setIsScanning(false);
      setScanProgress(null);
    }
  }, [scopedGames, getEngine, onPuzzlesExtracted, isScanning, puzzles]);

  useEffect(() => {
    if (!canScan || puzzles.length > 0 || isScanning) return;
    const scanKey = `${scopedGames?.length ?? 0}:${scopedGames?.[0]?.id ?? ''}`;
    if (autoScannedKeyRef.current === scanKey) return;
    autoScannedKeyRef.current = scanKey;
    void handleScanGames();
  }, [canScan, puzzles.length, isScanning, scopedGames, handleScanGames]);

  const sortedPuzzles = useMemo(
    () => [...puzzles].sort((a, b) => a.fsrs.due - b.fsrs.due),
    [puzzles]
  );

  useEffect(() => subscribeAudioMute(() => setAudioMuted(isAudioMuted())), []);

  useEffect(() => {
    if (sortedPuzzles.length === 0) return;
    const resolved = resolvePinnedActivePuzzleId(sortedPuzzles, activeId);
    if (resolved !== activeId) {
      setActiveId(resolved);
    }
  }, [sortedPuzzles, activeId]);

  const dueCount = useMemo(
    () => sortedPuzzles.filter((p) => p.fsrs.due <= nowMs).length,
    [sortedPuzzles, nowMs]
  );

  const activePuzzle = useMemo(() => {
    if (sortedPuzzles.length === 0) return null;
    if (activeId) {
      const found = sortedPuzzles.find((p) => p.id === activeId);
      if (found) return found;
    }
    return sortedPuzzles[0];
  }, [sortedPuzzles, activeId]);

  const resetPuzzleUi = useCallback((nextId: string | null) => {
    setActiveId(nextId);
    setDisplayFen(null);
    setSelectedSquare(null);
    setSolveState('playing');
    setHintUsed(false);
    setFailedOnce(false);
    setFeedback(null);
    setLastMove(null);
    setNowMs(Date.now());
  }, []);

  const legalTargets = useMemo(() => {
    if (!activePuzzle || !selectedSquare || solveState === 'solved') return [];
    try {
      const engine = new Chess(activePuzzle.fen);
      return engine
        .moves({ square: selectedSquare as Square, verbose: true })
        .map((m) => m.to);
    } catch {
      return [];
    }
  }, [activePuzzle, selectedSquare, solveState]);

  const gradeAndSave = useCallback(
    async (puzzle: ChessBlunderPuzzle, rating: FsrsRating) => {
      const ts = Date.now();
      const updatedFsrs = scheduleFsrsCard(puzzle.fsrs, rating, ts);
      await onUpdatePuzzle({ ...puzzle, fsrs: updatedFsrs });
      setNowMs(ts);
    },
    [onUpdatePuzzle]
  );

  const attemptMove = useCallback(
    async (from: string, to: string): Promise<boolean> => {
      if (!activePuzzle || solveState === 'solved') return false;
      const engine = new Chess(activePuzzle.fen);
      try {
        const move = engine.move({ from: from as Square, to: to as Square, promotion: 'q' });
        if (!move) return false;
        const playedUci = `${move.from}${move.to}${move.promotion ?? ''}`;
        const isCorrect =
          playedUci.startsWith(activePuzzle.bestMoveUci.slice(0, 4)) ||
          engine.isCheckmate();
        setSelectedSquare(null);
        setLastMove({ from: move.from, to: move.to });
        setActiveId(activePuzzle.id);

        if (isCorrect) {
          const rating: FsrsRating = failedOnce ? 1 : hintUsed ? 2 : 3;
          setDisplayFen(engine.fen());
          setSolveState('solved');
          setFeedback(
            `Best move found: ${activePuzzle.bestMoveSan}! (${failedOnce ? 'Retry scheduled' : hintUsed ? 'Hard · hint used' : 'Good · scheduled with FSRS-6'})`
          );
          if (engine.isCheckmate()) {
            playChessMoveSound('complete');
          } else {
            playChessMoveSound(classifyChessMoveSound({ san: move.san, captured: move.captured }));
            playChessMoveSound('complete');
          }
          await gradeAndSave(activePuzzle, rating);
        } else {
          setDisplayFen(null);
          setSolveState('wrong');
          setFailedOnce(true);
          setFeedback(
            `Not quite — ${move.san} misses the tactic. Try again or show hint.`
          );
          playChessMoveSound('offline');
          await gradeAndSave(activePuzzle, 1);
        }
        return true;
      } catch {
        return false;
      }
    },
    [activePuzzle, solveState, failedOnce, hintUsed, gradeAndSave]
  );

  const handleClearSelection = useCallback(() => setSelectedSquare(null), []);

  const handlePieceDrop = useCallback(
    (from: string, to: string) => {
      void attemptMove(from, to);
    },
    [attemptMove]
  );

  const handleSquareClick = useCallback(
    async (square: string) => {
      if (!activePuzzle || solveState === 'solved') return;
      if (selectedSquare && selectedSquare !== square) {
        if (await attemptMove(selectedSquare, square)) return;
      }
      const engine = new Chess(activePuzzle.fen);
      const piece = engine.get(square as Square);
      setSelectedSquare(piece && piece.color === activePuzzle.sideToMove ? square : null);
    },
    [activePuzzle, selectedSquare, solveState, attemptMove]
  );

  const handleNext = useCallback(() => {
    const nextId = resolveNextPuzzleId(sortedPuzzles, activePuzzle?.id ?? null);
    if (nextId) {
      resetPuzzleUi(nextId);
    }
  }, [sortedPuzzles, activePuzzle, resetPuzzleUi]);

  const arrows: ChessBoardArrow[] = useMemo(() => {
    if (!activePuzzle) return [];
    if (hintUsed || solveState === 'solved') {
      return [
        {
          from: activePuzzle.bestMoveUci.slice(0, 2),
          to: activePuzzle.bestMoveUci.slice(2, 4),
          color: solveState === 'solved' ? 'rgba(52, 211, 153, 0.85)' : 'rgba(56, 189, 248, 0.85)',
        },
      ];
    }
    return [];
  }, [activePuzzle, hintUsed, solveState]);

  if (!activePuzzle) {
    return (
      <SurfaceCard className="p-6 text-center space-y-3">
        {isScanning ? (
          <>
            <div className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-ink-primary">
              <Loader2 className="w-4 h-4 animate-spin text-sky-400" aria-hidden="true" />
              <span>
                Scanning your imported games with Lozza
                {scanProgress ? ` (${scanProgress.done}/${scanProgress.total})` : '...'}
              </span>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed max-w-md mx-auto">
              Verifying deterministic blunder candidates from your imported games to build personal FSRS-6 puzzles.
            </p>
          </>
        ) : (
          <>
            <h3 className="text-sm font-semibold text-ink-primary">No Blunder Puzzles Yet</h3>
            <p className="text-xs text-ink-muted leading-relaxed max-w-md mx-auto">
              {scanStatus ??
                'Analyze one of your imported games in Board & Replay, or scan your imported games with Lozza to turn blunders into personal FSRS-6 puzzles.'}
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
              {canScan && (
                <Button variant="primary" size="sm" onClick={() => void handleScanGames()}>
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Scan Games for Puzzles</span>
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={onJumpToBoard}>
                Open Board &amp; Replay
              </Button>
            </div>
          </>
        )}
      </SurfaceCard>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
      <div className="space-y-3">
        <ChessBoardSvg
          fen={displayFen ?? activePuzzle.fen}
          flipped={activePuzzle.sideToMove === 'b'}
          lastMove={lastMove}
          selectedSquare={selectedSquare}
          legalTargets={legalTargets}
          arrows={arrows}
          onSquareClick={handleSquareClick}
          onPieceDrop={solveState === 'solved' ? undefined : handlePieceDrop}
          onClearSelection={handleClearSelection}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={solveState === 'solved'}
            onClick={() => {
              setHintUsed(true);
              setFeedback(`Hint: Look at the highlighted arrow (${activePuzzle.bestMoveSan}).`);
            }}
          >
            <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hint</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setDisplayFen(null);
              setSolveState('playing');
              setSelectedSquare(null);
              setLastMove(null);
              setFeedback(null);
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </Button>
          <Button
            variant={solveState === 'solved' ? 'primary' : 'ghost'}
            size="sm"
            onClick={handleNext}
          >
            <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Next Puzzle</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={audioMuted ? 'Unmute move sounds' : 'Mute move sounds'}
            title={audioMuted ? 'Unmute move sounds' : 'Mute move sounds'}
            onClick={() => setAudioMuted(toggleAudioMuted())}
          >
            {audioMuted ? (
              <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      <SurfaceCard className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-ink-primary">
              Find the Best Move ({activePuzzle.sideToMove === 'w' ? 'White' : 'Black'} to play)
            </h3>
            <div className="text-[11px] text-ink-muted">
              {activePuzzle.openingName} · You played {activePuzzle.playedMoveSan}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canScan && (
              <Button
                variant="ghost"
                size="sm"
                disabled={isScanning}
                onClick={() => void handleScanGames()}
              >
                {isScanning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {isScanning && scanProgress
                    ? `Scanning ${scanProgress.done}/${scanProgress.total}`
                    : 'Scan Games for Puzzles'}
                </span>
              </Button>
            )}
            <span className="font-mono text-[11px] tabular-nums text-ink-muted">
              {dueCount}/{sortedPuzzles.length} due
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-ink-secondary">
          <span>Before {formatEvalLabel(activePuzzle.evalBeforeCp, null)}</span>
          <span className="text-rose-400">-{activePuzzle.winDropPct.toFixed(0)}% win</span>
          <span className="text-ink-muted">
            {formatFsrsStatusLabel(activePuzzle.fsrs, nowMs)}
          </span>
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

        <div className="pt-2 border-t border-subtle space-y-1.5">
          <div className="text-[11px] font-medium text-ink-muted">Personal Queue</div>
          <ul className="space-y-1 max-h-48 overflow-y-auto">
            {sortedPuzzles.map((p) => {
              const isCurrent = p.id === activePuzzle.id;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => resetPuzzleUi(p.id)}
                    className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left cursor-pointer ${
                      isCurrent
                        ? 'bg-surface-elevated text-ink-primary font-medium'
                        : 'text-ink-secondary hover:bg-surface-elevated/40'
                    }`}
                  >
                    <span className="truncate">
                      {p.sideToMove === 'w' ? 'W' : 'B'} · played {p.playedMoveSan}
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
                  <Button variant="ghost" size="sm" onClick={() => { void onResetPuzzles(); resetPuzzleUi(activePuzzle.id); }}>
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset All</span>
                  </Button>
                )}
                {onDeletePuzzle && (
                  <Button variant="ghost" size="sm" onClick={() => { const next = resolveNextPuzzleId(sortedPuzzles, activePuzzle.id); void onDeletePuzzle(activePuzzle.id); resetPuzzleUi(next === activePuzzle.id ? null : next); }}>
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </Button>
                )}
              </div>
              {onClearPuzzles && (confirmingClear ? (
                <div className="flex items-center gap-1.5">
                  <Button variant="ghost" size="sm" className="text-rose-400 hover:text-rose-300" onClick={() => { autoScannedKeyRef.current = `${scopedGames?.length ?? 0}:${scopedGames?.[0]?.id ?? ''}`; setConfirmingClear(false); resetPuzzleUi(null); void onClearPuzzles(); }}>
                    <span>Confirm Clear</span>
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmingClear(false)}><span>Cancel</span></Button>
                </div>
              ) : (
                <Button variant="ghost" size="sm" className="text-ink-muted hover:text-rose-400" onClick={() => setConfirmingClear(true)}>
                  <span>Clear Queue</span>
                </Button>
              ))}
            </div>
          )}
        </div>
      </SurfaceCard>
    </div>
  );
});
