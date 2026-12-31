import { Chess, type Square } from 'chess.js';
import {
  CheckCircle2,
  Compass,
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
import {
  applyExploreMove,
  branchExploreHistory,
  evaluatePuzzleAttempt,
  inspectTerminalBoardState,
  resolveExploreFenAtCursor,
  resolvePuzzleBoardArrows,
  stepNextPvMove,
  type PuzzleExploreFrame,
} from '../../utils/chess/chessPuzzleExplore';
import { classifyChessMoveSound, playChessMoveSound } from '../../utils/chess/chessSoundEffects';
import type { ChessPromotionPiece } from '../../utils/chess/chessSelectionReducer';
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
import { ChessPuzzleExploreControls, type ChessPuzzleExploreEval } from './ChessPuzzleExploreControls';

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
  const [wrongRefutationUci, setWrongRefutationUci] = useState<string | null>(null);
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
  const [exploreMode, setExploreMode] = useState(false);
  const [exploreHistory, setExploreHistory] = useState<PuzzleExploreFrame[]>([]);
  const [exploreCursor, setExploreCursor] = useState(0);
  const [exploreEval, setExploreEval] = useState<ChessPuzzleExploreEval | null>(null);
  const exploreEvalReqRef = useRef(0);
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
    setDisplayFen(null); setWrongRefutationUci(null); setSelectedSquare(null);
    setSolveState('playing'); setHintUsed(false); setFailedOnce(false); setFeedback(null); setLastMove(null);
    setExploreMode(false);
    setExploreHistory([]);
    setExploreCursor(0);
    setExploreEval(null);
    setNowMs(Date.now());
  }, []);

  const currentBoardFen = useMemo(() => {
    if (!activePuzzle) return '';
    return exploreMode ? resolveExploreFenAtCursor(activePuzzle.fen, exploreHistory, exploreCursor) : (displayFen ?? activePuzzle.fen);
  }, [activePuzzle, exploreMode, exploreHistory, exploreCursor, displayFen]);

  const currentLastMove = useMemo(() => {
    if (!exploreMode) return lastMove;
    const frame = exploreCursor > 0 ? exploreHistory[exploreCursor - 1] : null;
    return frame ? { from: frame.from, to: frame.to } : null;
  }, [exploreMode, exploreCursor, exploreHistory, lastMove]);

  useEffect(() => {
    if (!exploreMode || !getEngine || !currentBoardFen) {
      setExploreEval(null);
      return;
    }
    const terminal = inspectTerminalBoardState(currentBoardFen);
    if (terminal.isGameOver) {
      setExploreEval({ label: terminal.label ?? 'Game over', bestMoveUci: null, bestMoveSan: null });
      return;
    }
    const reqId = ++exploreEvalReqRef.current;
    void (async () => {
      try {
        const res = await getEngine().evaluatePosition(currentBoardFen, { depth: 8, movetimeMs: 120 });
        if (exploreEvalReqRef.current !== reqId) return;
        let bestMoveSan: string | null = null;
        if (res.bestMove) {
          const frame = applyExploreMove(
            currentBoardFen,
            res.bestMove.slice(0, 2),
            res.bestMove.slice(2, 4),
            res.bestMove[4]
          );
          bestMoveSan = frame?.san ?? null;
        }
        setExploreEval({ label: formatEvalLabel(res.cp, res.mate), bestMoveUci: res.bestMove, bestMoveSan });
      } catch {
        if (exploreEvalReqRef.current === reqId) setExploreEval(null);
      }
    })();
  }, [exploreMode, getEngine, currentBoardFen]);

  const canStepPv = useMemo(
    () => Boolean(activePuzzle && exploreMode && stepNextPvMove(activePuzzle.fen, activePuzzle.pv, exploreHistory.slice(0, exploreCursor)) !== null),
    [activePuzzle, exploreMode, exploreHistory, exploreCursor]
  );

  const legalTargets = useMemo(() => {
    if (!activePuzzle || !selectedSquare || (!exploreMode && solveState === 'solved')) return [];
    try {
      const fen = !exploreMode && solveState === 'wrong' ? activePuzzle.fen : currentBoardFen;
      return new Chess(fen).moves({ square: selectedSquare as Square, verbose: true }).map((m) => m.to);
    } catch {
      return [];
    }
  }, [activePuzzle, selectedSquare, exploreMode, solveState, currentBoardFen]);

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
    async (from: string, to: string, promotion: ChessPromotionPiece = 'q'): Promise<boolean> => {
      if (!activePuzzle) return false;
      if (exploreMode) {
        const frame = applyExploreMove(currentBoardFen, from, to, promotion);
        if (!frame) return false;
        const branched = branchExploreHistory(exploreHistory, exploreCursor, frame);
        setExploreHistory(branched.history);
        setExploreCursor(branched.cursor);
        setSelectedSquare(null);
        setLastMove({ from: frame.from, to: frame.to });
        playChessMoveSound(classifyChessMoveSound({ san: frame.san, captured: frame.captured }));
        return true;
      }
      if (solveState === 'solved') return false;
      const engine = new Chess(activePuzzle.fen);
      try {
        const move = engine.move({ from: from as Square, to: to as Square, promotion });
        if (!move) return false;
        const playedUci = `${move.from}${move.to}${move.promotion ?? ''}`;
        const outcome = await evaluatePuzzleAttempt({ puzzle: activePuzzle, moveSan: move.san, playedUci, afterFen: engine.fen(), isCheckmate: engine.isCheckmate(), failedOnce, hintUsed, getEngine });
        setSelectedSquare(null);
        setLastMove({ from: move.from, to: move.to });
        setActiveId(activePuzzle.id);
        setFeedback(outcome.feedback);
        if (outcome.accepted) {
          const rating: FsrsRating = failedOnce ? 1 : hintUsed ? 2 : 3;
          const winFrame: PuzzleExploreFrame = { fen: engine.fen(), san: move.san, from: move.from, to: move.to, captured: move.captured, promotion: move.promotion };
          setDisplayFen(engine.fen());
          setSolveState('solved');
          setExploreMode(true);
          setExploreHistory([winFrame]);
          setExploreCursor(1);
          if (engine.isCheckmate()) { playChessMoveSound('complete'); }
          else { playChessMoveSound(classifyChessMoveSound({ san: move.san, captured: move.captured })); playChessMoveSound('complete'); }
          await gradeAndSave(activePuzzle, rating);
        } else {
          setDisplayFen(outcome.refutationUci ? engine.fen() : null); setWrongRefutationUci(outcome.refutationUci ?? null);
          setSolveState('wrong');
          setFailedOnce(true);
          playChessMoveSound('offline');
          await gradeAndSave(activePuzzle, 1);
        }
        return true;
      } catch {
        return false;
      }
    },
    [activePuzzle, exploreMode, currentBoardFen, exploreHistory, exploreCursor, solveState, failedOnce, hintUsed, getEngine, gradeAndSave]
  );

  const handleClearSelection = useCallback(() => setSelectedSquare(null), []);
  const handlePieceDrop = useCallback((from: string, to: string, promotion: ChessPromotionPiece = 'q') => { if (!exploreMode && solveState === 'wrong' && displayFen !== null) { setDisplayFen(null); setWrongRefutationUci(null); } void attemptMove(from, to, promotion); }, [exploreMode, solveState, displayFen, attemptMove]);

  const handleSquareClick = useCallback(
    async (square: string) => {
      if (!activePuzzle || (!exploreMode && solveState === 'solved')) return;
      if (!exploreMode && solveState === 'wrong' && displayFen !== null) { setDisplayFen(null); setWrongRefutationUci(null); }
      if (selectedSquare && selectedSquare !== square) {
        if (await attemptMove(selectedSquare, square)) return;
      }
      const engine = new Chess(!exploreMode && solveState === 'wrong' ? activePuzzle.fen : currentBoardFen);
      const piece = engine.get(square as Square);
      const allowedColor = exploreMode ? engine.turn() : activePuzzle.sideToMove;
      setSelectedSquare(piece && piece.color === allowedColor ? square : null);
    },
    [activePuzzle, exploreMode, currentBoardFen, displayFen, selectedSquare, solveState, attemptMove]
  );

  const handleStepPv = useCallback(() => {
    if (!activePuzzle) return;
    const next = stepNextPvMove(activePuzzle.fen, activePuzzle.pv, exploreHistory.slice(0, exploreCursor));
    if (!next) return;
    const branched = branchExploreHistory(exploreHistory, exploreCursor, next);
    setExploreHistory(branched.history);
    setExploreCursor(branched.cursor);
    setSelectedSquare(null);
    playChessMoveSound(classifyChessMoveSound({ san: next.san, captured: next.captured }));
  }, [activePuzzle, exploreHistory, exploreCursor]);

  const handleStepBack = useCallback(() => {
    if (exploreCursor <= 0) return;
    setExploreCursor((c) => Math.max(0, c - 1));
    setSelectedSquare(null);
    playChessMoveSound('move');
  }, [exploreCursor]);

  const handleStepForward = useCallback(() => {
    const frame = exploreHistory[exploreCursor];
    if (!frame) return;
    setExploreCursor((c) => Math.min(exploreHistory.length, c + 1));
    setSelectedSquare(null);
    playChessMoveSound(classifyChessMoveSound({ san: frame.san, captured: frame.captured }));
  }, [exploreCursor, exploreHistory]);

  const handleExploreReset = useCallback(() => { setExploreHistory([]); setExploreCursor(0); setLastMove(null); setSelectedSquare(null); }, []);
  const handleBoardStepForward = useCallback(() => { if (!exploreMode) return; if (exploreCursor < exploreHistory.length) handleStepForward(); else if (canStepPv) handleStepPv(); }, [exploreMode, exploreCursor, exploreHistory.length, handleStepForward, canStepPv, handleStepPv]);

  const handleNext = useCallback(() => {
    const nextId = resolveNextPuzzleId(sortedPuzzles, activePuzzle?.id ?? null);
    if (nextId) resetPuzzleUi(nextId);
  }, [sortedPuzzles, activePuzzle, resetPuzzleUi]);

  const arrows: ChessBoardArrow[] = useMemo(() => {
    if (!activePuzzle) return [];
    return resolvePuzzleBoardArrows({
      currentBoardFen,
      puzzleFen: activePuzzle.fen,
      puzzleBestMoveUci: activePuzzle.bestMoveUci,
      exploreMode,
      exploreCursor,
      exploreBestMoveUci: exploreEval?.bestMoveUci,
      exploreBestMoveSan: exploreEval?.bestMoveSan,
      hintUsed, solveState, wrongRefutationUci,
    });
  }, [activePuzzle, currentBoardFen, exploreMode, exploreCursor, exploreEval, hintUsed, solveState, wrongRefutationUci]);

  if (!activePuzzle) {
    return (
      <SurfaceCard className="p-6 text-center space-y-3">
        {isScanning ? (
          <>
            <div className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-ink-primary">
              <Loader2 className="w-4 h-4 animate-spin text-sky-400" aria-hidden="true" />
              <span>Scanning your imported games with Lozza{scanProgress ? ` (${scanProgress.done}/${scanProgress.total})` : '...'}</span>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed max-w-md mx-auto">
              Verifying deterministic blunder candidates from your imported games to build personal FSRS-6 puzzles.
            </p>
          </>
        ) : (
          <>
            <h3 className="text-sm font-semibold text-ink-primary">No Blunder Puzzles Yet</h3>
            <p className="text-xs text-ink-muted leading-relaxed max-w-md mx-auto">
              {scanStatus ?? 'Analyze one of your imported games in Board & Replay, or scan your imported games with Lozza to turn blunders into personal FSRS-6 puzzles.'}
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
              {canScan && (
                <Button variant="primary" size="sm" onClick={() => void handleScanGames()}>
                  <Search className="w-3.5 h-3.5" aria-hidden="true" /><span>Scan Games for Puzzles</span>
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={onJumpToBoard}>Open Board &amp; Replay</Button>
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
          fen={currentBoardFen}
          flipped={activePuzzle.sideToMove === 'b'}
          lastMove={currentLastMove}
          selectedSquare={selectedSquare}
          legalTargets={legalTargets}
          arrows={arrows}
          interactiveColor={exploreMode ? undefined : activePuzzle.sideToMove}
          onSquareClick={handleSquareClick}
          onPieceDrop={handlePieceDrop}
          onClearSelection={handleClearSelection}
          onStepBack={handleStepBack}
          onStepForward={handleBoardStepForward}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" className={solveState === 'wrong' ? 'text-ink-primary' : 'text-ink-muted hover:text-ink-primary'} disabled={solveState === 'solved' || exploreMode} onClick={() => { setDisplayFen(null); setWrongRefutationUci(null); setHintUsed(true); setFeedback(`Hint: Look at the highlighted arrow (${activePuzzle.bestMoveSan}).`); }}><Lightbulb className="w-3.5 h-3.5" aria-hidden="true" /><span>Hint</span></Button>
          <Button variant="ghost" size="sm" className="text-ink-muted hover:text-ink-primary" onClick={() => resetPuzzleUi(activePuzzle.id)}><RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /><span>Retry</span></Button>
          <Button variant={exploreMode ? 'secondary' : 'ghost'} size="sm" className={exploreMode ? undefined : 'text-ink-muted hover:text-ink-primary'} onClick={() => setExploreMode((v) => !v)}><Compass className="w-3.5 h-3.5" aria-hidden="true" /><span>{exploreMode ? 'Exploring' : 'Explore'}</span></Button>
          <Button variant={solveState === 'solved' ? 'primary' : 'ghost'} size="sm" className={solveState === 'solved' ? undefined : 'text-ink-muted hover:text-ink-primary'} onClick={handleNext}><SkipForward className="w-3.5 h-3.5" aria-hidden="true" /><span>{solveState === 'solved' ? 'Next Puzzle →' : 'Next Puzzle'}</span></Button>
          <Button variant="ghost" size="sm" className="text-ink-muted hover:text-ink-primary" aria-label={audioMuted ? 'Unmute move sounds' : 'Mute move sounds'} title={audioMuted ? 'Unmute move sounds' : 'Mute move sounds'} onClick={() => setAudioMuted(toggleAudioMuted())}>{audioMuted ? <VolumeX className="w-3.5 h-3.5" aria-hidden="true" /> : <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />}</Button>
        </div>
        {exploreMode && (
          <ChessPuzzleExploreControls puzzleFen={activePuzzle.fen} exploreHistory={exploreHistory} cursor={exploreCursor} totalPlies={exploreHistory.length} exploreEval={exploreEval} canStepPv={canStepPv} onStepBack={handleStepBack} onStepForward={handleStepForward} onStepPv={handleStepPv} onResetPosition={handleExploreReset} />
        )}
      </div>

      <SurfaceCard className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs font-semibold text-ink-primary">Find the Best Move</h3>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-strong bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-ink-primary">
                <span className={`w-2 h-2 rounded-sm border border-strong ${activePuzzle.sideToMove === 'w' ? 'bg-ink-primary' : 'bg-surface-base'}`} aria-hidden="true" />
                {activePuzzle.sideToMove === 'w' ? 'White to play' : 'Black to play'}
              </span>
            </div>
            <div className="text-[11px] text-ink-muted">{activePuzzle.openingName} · You played {activePuzzle.playedMoveSan}</div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canScan && (
              <Button variant="ghost" size="sm" className="text-ink-muted hover:text-ink-primary" disabled={isScanning} onClick={() => void handleScanGames()}>
                {isScanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Search className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{isScanning && scanProgress ? `Scanning ${scanProgress.done}/${scanProgress.total}` : 'Scan Games for Puzzles'}</span>
              </Button>
            )}
            <span className="font-mono text-[11px] tabular-nums text-ink-muted">{dueCount}/{sortedPuzzles.length} due</span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-ink-secondary">
          <span>Before {formatEvalLabel(activePuzzle.evalBeforeCp, null)}</span>
          <span className="text-rose-400">-{activePuzzle.winDropPct.toFixed(0)}% win</span>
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
            {solveState === 'solved' && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />}
            <span>{feedback}</span>
          </div>
        )}

        <div className="pt-2 border-t border-subtle space-y-1.5">
          <div className="text-[11px] font-medium text-ink-muted">Personal Queue</div>
          <ul className="space-y-1 max-h-48 overflow-y-auto">
            {sortedPuzzles.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => resetPuzzleUi(p.id)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left cursor-pointer ${
                    p.id === activePuzzle.id ? 'bg-surface-elevated text-ink-primary font-medium' : 'text-ink-secondary hover:bg-surface-elevated/40'
                  }`}
                >
                  <span className="truncate">{p.sideToMove === 'w' ? 'W' : 'B'} · played {p.playedMoveSan}</span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">{formatFsrsStatusLabel(p.fsrs, nowMs)}</span>
                </button>
              </li>
            ))}
          </ul>
          {(onResetPuzzles || onDeletePuzzle || onClearPuzzles) && (
            <div className="pt-2 border-t border-subtle flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {onResetPuzzles && (
                  <Button variant="ghost" size="sm" className="text-ink-muted hover:text-ink-primary" onClick={() => { void onResetPuzzles(); resetPuzzleUi(activePuzzle.id); }}><RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /><span>Reset All</span></Button>
                )}
                {onDeletePuzzle && (
                  <Button variant="ghost" size="sm" className="text-ink-muted hover:text-tone-error" onClick={() => { const next = resolveNextPuzzleId(sortedPuzzles, activePuzzle.id); void onDeletePuzzle(activePuzzle.id); resetPuzzleUi(next === activePuzzle.id ? null : next); }}><Trash2 className="w-3.5 h-3.5" aria-hidden="true" /><span>Delete</span></Button>
                )}
              </div>
              {onClearPuzzles && (confirmingClear ? (
                <div className="flex items-center gap-1.5">
                  <Button variant="ghost" size="sm" className="text-tone-error hover:text-tone-error" onClick={() => { autoScannedKeyRef.current = `${scopedGames?.length ?? 0}:${scopedGames?.[0]?.id ?? ''}`; setConfirmingClear(false); resetPuzzleUi(null); void onClearPuzzles(); }}><span>Confirm Clear</span></Button>
                  <Button variant="ghost" size="sm" className="text-ink-muted hover:text-ink-primary" onClick={() => setConfirmingClear(false)}><span>Cancel</span></Button>
                </div>
              ) : (
                <Button variant="ghost" size="sm" className="text-ink-muted hover:text-tone-error" onClick={() => setConfirmingClear(true)}><span>Clear Queue</span></Button>
              ))}
            </div>
          )}
        </div>
      </SurfaceCard>
    </div>
  );
});
