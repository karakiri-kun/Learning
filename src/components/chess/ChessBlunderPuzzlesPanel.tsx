import { Chess, type Square } from 'chess.js';
import {
  Compass,
  Lightbulb,
  Loader2,
  RotateCcw,
  Search,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FsrsRating } from '../../types/fsrs';
import { isAudioMuted, subscribeAudioMute, toggleAudioMuted } from '../../utils/audioChime';
import { buildTargetedConceptPuzzles } from '../../utils/chess/chessConceptRecommender';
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
import type { ChessPromotionPiece } from '../../utils/chess/chessSelectionReducer';
import { classifyChessMoveSound, playChessMoveSound } from '../../utils/chess/chessSoundEffects';
import {
  extractTelemetryBlunderPuzzles,
  resolveNextPuzzleId,
  resolvePinnedActivePuzzleId,
} from '../../utils/chess/chessTelemetryPuzzles';
import type { ChessBlunderPuzzle, ChessGameRecord } from '../../utils/chess/chessTypes';
import { formatEvalLabel, type UciEngineClient } from '../../utils/chess/uciEngineClient';
import { scheduleFsrsCard } from '../../utils/fsrs/fsrsEngine';
import { Button } from '../ui/Button';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ChessBoardSvg, type ChessBoardArrow } from './ChessBoardSvg';
import { ChessPuzzleExploreControls, type ChessPuzzleExploreEval } from './ChessPuzzleExploreControls';
import { ChessPuzzleQueueCard, type ChessPuzzleSourceFilter } from './ChessPuzzleQueueCard';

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
  const [sourceFilter, setSourceFilter] = useState<ChessPuzzleSourceFilter>('concept');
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
  const autoConceptKeyRef = useRef<string | null>(null);

  const canScan = Boolean(scopedGames && scopedGames.length > 0 && getEngine && onPuzzlesExtracted);

  const hasConceptPuzzles = useMemo(
    () => puzzles.some((p) => p.source === 'concept'),
    [puzzles]
  );

  const handleRefreshConcepts = useCallback(() => {
    if (!onPuzzlesExtracted) return;
    const existingIds = new Set(puzzles.map((p) => p.id));
    const drills = buildTargetedConceptPuzzles({
      games: scopedGames ?? [],
      existingIds,
      nowMs: Date.now(),
      limit: 9,
    });
    if (drills.length > 0) {
      void onPuzzlesExtracted(drills);
      setSourceFilter('concept');
    }
  }, [onPuzzlesExtracted, puzzles, scopedGames]);

  useEffect(() => {
    if (!onPuzzlesExtracted || hasConceptPuzzles) return;
    const key = `${scopedGames?.length ?? 0}:${scopedGames?.[0]?.id ?? ''}`;
    if (autoConceptKeyRef.current === key) return;
    autoConceptKeyRef.current = key;
    handleRefreshConcepts();
  }, [onPuzzlesExtracted, hasConceptPuzzles, scopedGames, handleRefreshConcepts]);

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

  const sortedPuzzles = useMemo(
    () => [...puzzles].sort((a, b) => a.fsrs.due - b.fsrs.due),
    [puzzles]
  );

  const effectiveFilter: ChessPuzzleSourceFilter =
    sourceFilter === 'concept' && !hasConceptPuzzles ? 'all' : sourceFilter;

  const filteredPuzzles = useMemo(() => {
    if (effectiveFilter === 'all') return sortedPuzzles;
    if (effectiveFilter === 'concept') return sortedPuzzles.filter((p) => p.source === 'concept');
    return sortedPuzzles.filter((p) => p.source !== 'concept');
  }, [sortedPuzzles, effectiveFilter]);

  useEffect(() => subscribeAudioMute(() => setAudioMuted(isAudioMuted())), []);

  useEffect(() => {
    if (filteredPuzzles.length === 0) return;
    const resolved = resolvePinnedActivePuzzleId(filteredPuzzles, activeId);
    if (resolved !== activeId) {
      setActiveId(resolved);
    }
  }, [filteredPuzzles, activeId]);

  const dueCount = useMemo(
    () => filteredPuzzles.filter((p) => p.fsrs.due <= nowMs).length,
    [filteredPuzzles, nowMs]
  );

  const activePuzzle = useMemo(() => {
    if (filteredPuzzles.length === 0) return null;
    if (activeId) {
      const found = filteredPuzzles.find((p) => p.id === activeId);
      if (found) return found;
    }
    return filteredPuzzles[0];
  }, [filteredPuzzles, activeId]);

  const resetPuzzleUi = useCallback((nextId: string | null) => {
    setActiveId(nextId); setDisplayFen(null); setWrongRefutationUci(null); setSelectedSquare(null);
    setSolveState('playing'); setHintUsed(false); setFailedOnce(false); setFeedback(null); setLastMove(null);
    setExploreMode(false); setExploreHistory([]); setExploreCursor(0); setExploreEval(null); setNowMs(Date.now());
  }, []);

  const currentBoardFen = useMemo(() => {
    if (!activePuzzle) return '';
    return exploreMode
      ? resolveExploreFenAtCursor(activePuzzle.fen, exploreHistory, exploreCursor)
      : (displayFen ?? activePuzzle.fen);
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
    () =>
      Boolean(
        activePuzzle &&
          exploreMode &&
          stepNextPvMove(activePuzzle.fen, activePuzzle.pv, exploreHistory.slice(0, exploreCursor)) !== null
      ),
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
        setSelectedSquare(null); setLastMove({ from: move.from, to: move.to }); setActiveId(activePuzzle.id); setFeedback(outcome.feedback);
        if (outcome.accepted) {
          const rating: FsrsRating = failedOnce ? 1 : hintUsed ? 2 : 3;
          const winFrame: PuzzleExploreFrame = { fen: engine.fen(), san: move.san, from: move.from, to: move.to, captured: move.captured, promotion: move.promotion };
          setDisplayFen(engine.fen()); setSolveState('solved'); setExploreMode(true); setExploreHistory([winFrame]); setExploreCursor(1);
          if (engine.isCheckmate()) playChessMoveSound('complete');
          else { playChessMoveSound(classifyChessMoveSound({ san: move.san, captured: move.captured })); playChessMoveSound('complete'); }
          await gradeAndSave(activePuzzle, rating);
        } else {
          setDisplayFen(outcome.refutationUci ? engine.fen() : null); setWrongRefutationUci(outcome.refutationUci ?? null);
          setSolveState('wrong'); setFailedOnce(true); playChessMoveSound('offline');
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
  const handlePieceDrop = useCallback(
    (from: string, to: string, promotion: ChessPromotionPiece = 'q') => {
      if (!exploreMode && solveState === 'wrong' && displayFen !== null) {
        setDisplayFen(null);
        setWrongRefutationUci(null);
      }
      void attemptMove(from, to, promotion);
    },
    [exploreMode, solveState, displayFen, attemptMove]
  );

  const handleSquareClick = useCallback(
    async (square: string) => {
      if (!activePuzzle || (!exploreMode && solveState === 'solved')) return;
      if (!exploreMode && solveState === 'wrong' && displayFen !== null) {
        setDisplayFen(null);
        setWrongRefutationUci(null);
      }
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

  const handleExploreReset = useCallback(() => {
    setExploreHistory([]);
    setExploreCursor(0);
    setLastMove(null);
    setSelectedSquare(null);
  }, []);

  const handleBoardStepForward = useCallback(() => {
    if (!exploreMode) return;
    if (exploreCursor < exploreHistory.length) handleStepForward();
    else if (canStepPv) handleStepPv();
  }, [exploreMode, exploreCursor, exploreHistory.length, handleStepForward, canStepPv, handleStepPv]);

  const handleNext = useCallback(() => {
    const nextId = resolveNextPuzzleId(filteredPuzzles, activePuzzle?.id ?? null);
    if (nextId) resetPuzzleUi(nextId);
  }, [filteredPuzzles, activePuzzle, resetPuzzleUi]);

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
      hintUsed,
      solveState,
      wrongRefutationUci,
    });
  }, [activePuzzle, currentBoardFen, exploreMode, exploreCursor, exploreEval, hintUsed, solveState, wrongRefutationUci]);

  if (!activePuzzle) {
    return (
      <SurfaceCard className="p-6 text-center space-y-3">
        {isScanning ? (
          <div className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-ink-primary">
            <Loader2 className="w-4 h-4 animate-spin text-sky-400" aria-hidden="true" />
            <span>Scanning your imported games with Lozza{scanProgress ? ` (${scanProgress.done}/${scanProgress.total})` : '...'}</span>
          </div>
        ) : (
          <>
            <h3 className="text-sm font-semibold text-ink-primary">No Puzzles in This View</h3>
            <p className="text-xs text-ink-muted leading-relaxed max-w-md mx-auto">
              {scanStatus ?? 'Refresh concept drills for instant telemetry-matched tactics, or scan your imported games for blunders.'}
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
              {onPuzzlesExtracted && (
                <Button variant="primary" size="sm" onClick={handleRefreshConcepts}>
                  <span>Load Concept Drills</span>
                </Button>
              )}
              {canScan && (
                <Button variant="secondary" size="sm" onClick={() => void handleScanGames()}>
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Scan Games for Blunders</span>
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={onJumpToBoard}>Open Board &amp; Replay</Button>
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

      <ChessPuzzleQueueCard
        activePuzzle={activePuzzle}
        filteredPuzzles={filteredPuzzles}
        sourceFilter={effectiveFilter}
        onSourceFilterChange={setSourceFilter}
        dueCount={dueCount}
        nowMs={nowMs}
        solveState={solveState}
        feedback={feedback}
        canScan={canScan}
        isScanning={isScanning}
        scanProgress={scanProgress}
        onScanGames={() => void handleScanGames()}
        onRefreshConcepts={handleRefreshConcepts}
        onSelectPuzzle={resetPuzzleUi}
        confirmingClear={confirmingClear}
        onSetConfirmingClear={setConfirmingClear}
        onResetPuzzles={onResetPuzzles ? () => { void onResetPuzzles(); resetPuzzleUi(activePuzzle.id); } : undefined}
        onDeletePuzzle={onDeletePuzzle ? () => { const next = resolveNextPuzzleId(filteredPuzzles, activePuzzle.id); void onDeletePuzzle(activePuzzle.id); resetPuzzleUi(next === activePuzzle.id ? null : next); } : undefined}
        onClearPuzzles={onClearPuzzles ? () => { autoConceptKeyRef.current = `${scopedGames?.length ?? 0}:${scopedGames?.[0]?.id ?? ''}`; setConfirmingClear(false); resetPuzzleUi(null); void onClearPuzzles(); } : undefined}
      />
    </div>
  );
});
