import { Chess, type Square } from 'chess.js';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, RotateCcw, RefreshCw, Undo2 } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChessOpeningPracticeMode, ChessOpeningPracticeTarget } from '../../utils/chess/chessOpeningPractice';
import { applyAtomicPieceDrop, applySquareSelectionClick, type ChessPromotionPiece } from '../../utils/chess/chessSelectionReducer';
import { classifyChessMoveSound, playChessMoveSound } from '../../utils/chess/chessSoundEffects';
import type { UciEngineClient } from '../../utils/chess/uciEngineClient';
import { stepSequenceCursor } from '../../utils/sequenceHistory';
import { Button } from '../ui/Button';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ChessBoardSvg, type ChessBoardArrow } from './ChessBoardSvg';
import { ChessEvalBar } from './ChessEvalBar';
import { ChessOpeningCoachChat } from './ChessOpeningCoachChat';
import { ChessPracticeMoveTape } from './ChessPracticeMoveTape';

export interface ChessOpeningPracticePanelProps {
  target: ChessOpeningPracticeTarget;
  getEngine: () => UciEngineClient;
  onExit: () => void;
  onPracticeGoalMet?: (target: ChessOpeningPracticeTarget) => void;
}

const TARGET_REPS = 3;

function evalToWinChancePct(cp: number): number {
  return Math.round(50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1));
}

function resolveExpectedMoveArrow(
  fen: string,
  expectedSan: string | undefined
): ChessBoardArrow | null {
  if (!expectedSan) return null;
  try {
    const chess = new Chess(fen);
    const mv = chess.move(expectedSan);
    if (!mv) return null;
    return { from: mv.from, to: mv.to, color: 'rgba(56, 189, 248, 0.85)' };
  } catch {
    return null;
  }
}

export const ChessOpeningPracticePanel = memo(function ChessOpeningPracticePanel({
  target,
  getEngine,
  onExit,
  onPracticeGoalMet,
}: ChessOpeningPracticePanelProps) {
  const userTurnChar: 'w' | 'b' = target.userColor === 'white' ? 'w' : 'b';
  const [mode, setMode] = useState<ChessOpeningPracticeMode>('guided-line');
  const [flipped, setFlipped] = useState(target.userColor === 'black');
  const [showHint, setShowHint] = useState(true);
  const [reps, setReps] = useState(0);
  const [fen, setFen] = useState(() => new Chess().fen());
  const [playedSans, setPlayedSans] = useState<string[]>([]);
  const [playedFrames, setPlayedFrames] = useState<Array<{ fen: string; from: string; to: string }>>(() => [{ fen: new Chess().fen(), from: '', to: '' }]);
  const [viewCursor, setViewCursor] = useState<number | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string>('Make your first move.');
  const [isOffLine, setIsOffLine] = useState(false);
  const [repClean, setRepClean] = useState(true);
  const [lineCompleted, setLineCompleted] = useState(false);
  const [repCompleted, setRepCompleted] = useState(false);
  const [evalCp, setEvalCp] = useState<number>(0);
  const [evalMate, setEvalMate] = useState<number | null>(null);
  const [engineThinking, setEngineThinking] = useState(false);

  const chessRef = useRef<Chess>(new Chess());
  const oppTimerRef = useRef<number | null>(null);
  const goalMetFiredRef = useRef(false);

  useEffect(() => {
    goalMetFiredRef.current = false;
  }, [target.eco, target.openingName, target.userColor]);

  useEffect(() => {
    if (reps >= TARGET_REPS && !goalMetFiredRef.current) {
      goalMetFiredRef.current = true;
      onPracticeGoalMet?.(target);
    }
  }, [onPracticeGoalMet, reps, target]);

  const clearOppTimer = useCallback(() => {
    if (oppTimerRef.current !== null) {
      window.clearTimeout(oppTimerRef.current);
      oppTimerRef.current = null;
    }
  }, []);

  const refreshEval = useCallback(
    (nextFen: string) => {
      try {
        const engine = getEngine();
        void engine
          .evaluatePosition(nextFen, { depth: 8 })
          .then((res) => {
            if (!res) return;
            setEvalCp(res.cp);
            setEvalMate(res.mate);
          })
          .catch(() => {});
      } catch {
        // Ignore engine errors during background eval refresh
      }
    },
    [getEngine]
  );

  const playEngineReply = useCallback(
    (nextFen: string) => {
      setEngineThinking(true);
      try {
        const engine = getEngine();
        void engine
          .evaluatePosition(nextFen, { depth: 9 })
          .then((res) => {
            if (!res?.bestMove || res.bestMove.length < 4) return;
            if (chessRef.current.fen() !== nextFen) return;
            const from = res.bestMove.slice(0, 2) as Square;
            const to = res.bestMove.slice(2, 4) as Square;
            const promo = res.bestMove.length > 4 ? res.bestMove[4] : undefined;
            const mv = chessRef.current.move(promo ? { from, to, promotion: promo } : { from, to });
            if (!mv) return;
            playChessMoveSound(classifyChessMoveSound(mv));
            const updatedFen = chessRef.current.fen();
            setFen(updatedFen);
            setPlayedSans((prev) => [...prev, mv.san]);
            setPlayedFrames((prev) => [...prev, { fen: updatedFen, from: mv.from, to: mv.to }]);
            setViewCursor(null);
            setLastMove({ from: mv.from, to: mv.to });
            setEvalCp(res.cp);
            setEvalMate(res.mate);
            setStatusText(`Engine played ${mv.san}. Your turn.`);
          })
          .catch(() => {})
          .finally(() => setEngineThinking(false));
      } catch {
        setEngineThinking(false);
      }
    },
    [getEngine]
  );

  const resetPosition = useCallback(
    (nextMode: ChessOpeningPracticeMode = mode) => {
      clearOppTimer();
      const next = new Chess();
      const sans: string[] = [];
      let mvLast: { from: string; to: string } | null = null;
      if (nextMode === 'spar-tabiya') {
        for (const san of target.targetLineSans) {
          const mv = next.move(san);
          if (!mv) break;
          sans.push(mv.san);
          mvLast = { from: mv.from, to: mv.to };
        }
      }
      chessRef.current = next;
      const nextFen = next.fen();
      setFen(nextFen);
      setPlayedSans(sans);
      const frames: Array<{ fen: string; from: string; to: string }> = [{ fen: new Chess().fen(), from: '', to: '' }];
      const walk = new Chess();
      for (const s of sans) { const m = walk.move(s); if (m) frames.push({ fen: walk.fen(), from: m.from, to: m.to }); }
      setPlayedFrames(frames); setViewCursor(null);
      setLastMove(mvLast);
      setSelectedSquare(null);
      setIsOffLine(false);
      setRepClean(true);
      setLineCompleted(nextMode === 'spar-tabiya');
      setRepCompleted(false);
      setStatusText(
        nextMode === 'spar-tabiya'
          ? 'Tabiya ready. Spar against Lozza from here.'
          : 'Make your move along the target line.'
      );
      refreshEval(nextFen);
      if (next.turn() !== userTurnChar) {
        oppTimerRef.current = window.setTimeout(() => playEngineReply(nextFen), 450);
      }
    },
    [clearOppTimer, mode, playEngineReply, refreshEval, target.targetLineSans, userTurnChar]
  );

  useEffect(() => {
    setFlipped(target.userColor === 'black');
    setReps(0);
    resetPosition(mode);
    return () => clearOppTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.eco, target.openingName, target.userColor]);

  // Auto-play opponent's book move in Guided Line mode
  useEffect(() => {
    if (mode !== 'guided-line' || isOffLine || lineCompleted) return;
    const chess = chessRef.current;
    if (chess.turn() === userTurnChar) return;
    const nextIdx = playedSans.length;
    const expectedOppSan = target.targetLineSans[nextIdx];
    if (!expectedOppSan) {
      setLineCompleted(true);
      if (repClean) {
        setReps((r) => r + 1);
        setRepCompleted(true);
        playChessMoveSound('complete');
        setStatusText('Clean rep complete! Sparring mode active.');
      } else {
        setStatusText('Target line reached. Sparring mode active.');
      }
      return;
    }
    clearOppTimer();
    oppTimerRef.current = window.setTimeout(() => {
      const mv = chessRef.current.move(expectedOppSan);
      if (!mv) return;
      playChessMoveSound(classifyChessMoveSound(mv));
      const updatedFen = chessRef.current.fen();
    setFen(updatedFen); setPlayedSans((prev) => [...prev, mv.san]); setPlayedFrames((prev) => [...prev, { fen: updatedFen, from: mv.from, to: mv.to }]); setViewCursor(null); setLastMove({ from: mv.from, to: mv.to });
      refreshEval(updatedFen);
      if (playedSans.length + 1 >= target.targetLineSans.length) {
        setLineCompleted(true);
        if (repClean) {
          setReps((r) => r + 1);
          setRepCompleted(true);
          playChessMoveSound('complete');
          setStatusText('Clean rep complete! Continue sparring or reset.');
        } else {
          setStatusText('Line complete. Continue sparring against Lozza.');
        }
      } else {
        setStatusText(`Opponent played ${mv.san}. Your turn.`);
      }
    }, 500);
    return () => clearOppTimer();
  }, [
    clearOppTimer,
    isOffLine,
    lineCompleted,
    mode,
    playedSans.length,
    refreshEval,
    repClean,
    target.targetLineSans,
    userTurnChar,
  ]);

  const handleCommittedMove = useCallback(
    (moved: { from: string; to: string; fen: string }) => {
      const prevLen = playedSans.length;
      const history = chessRef.current.history({ verbose: true });
      const lastMv = history[history.length - 1];
      const san = lastMv?.san ?? `${moved.from}${moved.to}`;
      const updatedFen = moved.fen;
      setFen(updatedFen); setPlayedSans((prev) => [...prev, san]); setPlayedFrames((prev) => [...prev, { fen: updatedFen, from: moved.from, to: moved.to }]); setViewCursor(null); setLastMove({ from: moved.from, to: moved.to });
      setSelectedSquare(null);
      refreshEval(updatedFen);

      if (mode === 'guided-line' && !isOffLine && !lineCompleted) {
        const expected = target.targetLineSans[prevLen];
        if (expected && san === expected) {
          playChessMoveSound(classifyChessMoveSound(lastMv ?? { san }));
          if (prevLen + 1 >= target.targetLineSans.length) {
            setLineCompleted(true);
            if (repClean) {
              setReps((r) => r + 1);
              setRepCompleted(true);
              playChessMoveSound('complete');
              setStatusText(`✓ ${san} — Clean rep complete!`);
            } else {
              setStatusText(`✓ ${san} — Target line complete!`);
            }
          } else {
            setStatusText(`✓ Book move (${san})`);
          }
        } else if (expected) {
          playChessMoveSound('offline');
          setIsOffLine(true);
          setRepClean(false);
          setStatusText(`Off-line — expected ${expected}. Undo or keep sparring.`);
          oppTimerRef.current = window.setTimeout(() => playEngineReply(updatedFen), 450);
        }
      } else {
        playChessMoveSound(classifyChessMoveSound(lastMv ?? { san }));
        setStatusText(`Played ${san}. Lozza is thinking…`);
        oppTimerRef.current = window.setTimeout(() => playEngineReply(updatedFen), 350);
      }
    },
    [
      isOffLine,
      lineCompleted,
      mode,
      playEngineReply,
      playedSans.length,
      refreshEval,
      repClean,
      target.targetLineSans,
    ]
  );

  const handleUndoMove = useCallback(() => {
    clearOppTimer();
    const chess = chessRef.current;
    const undone = chess.undo();
    if (!undone) return;
    setFen(chess.fen());
    setPlayedSans((prev) => prev.slice(0, -1));
    setPlayedFrames((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
    setViewCursor(null);
    setIsOffLine(false);
    setSelectedSquare(null);
    setStatusText('Move undone. Try the book move.');
  }, [clearOppTimer]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare) return [];
    const moves = chessRef.current.moves({ square: selectedSquare as Square, verbose: true });
    return moves.map((m) => m.to);
  }, [selectedSquare, fen]);

  const handleSquareClick = useCallback((square: string) => {
    if (engineThinking) return;
    const result = applySquareSelectionClick(chessRef.current, selectedSquare, square, userTurnChar);
    if (result.moved) handleCommittedMove(result.moved); else setSelectedSquare(result.nextSelected);
  }, [engineThinking, handleCommittedMove, selectedSquare, userTurnChar]);

  const handlePieceDrop = useCallback((from: string, to: string, promotion: ChessPromotionPiece = 'q') => {
    if (engineThinking) return;
    const result = applyAtomicPieceDrop(chessRef.current, from, to, userTurnChar, promotion);
    if (result.moved) handleCommittedMove(result.moved); else setSelectedSquare(result.nextSelected);
  }, [engineThinking, handleCommittedMove, userTurnChar]);

  const hintArrows = useMemo<ChessBoardArrow[]>(() => {
    if (!showHint || mode !== 'guided-line' || isOffLine || lineCompleted) return [];
    if (chessRef.current.turn() !== userTurnChar) return [];
    const arrow = resolveExpectedMoveArrow(fen, target.targetLineSans[playedSans.length]);
    return arrow ? [arrow] : [];
  }, [fen, isOffLine, lineCompleted, mode, playedSans.length, showHint, target.targetLineSans, userTurnChar]);

  const handleContinueVsEngine = useCallback(() => {
    setRepCompleted(false);
    setStatusText('Sparring mode active against Lozza.');
    if (chessRef.current.turn() !== userTurnChar) {
      oppTimerRef.current = window.setTimeout(() => playEngineReply(chessRef.current.fen()), 250);
    }
  }, [playEngineReply, userTurnChar]);

  const isReviewing = viewCursor !== null && viewCursor < playedFrames.length - 1;
  const viewFrame = isReviewing ? playedFrames[viewCursor] : null;
  const handleStepBack = useCallback(() => { if (playedFrames.length <= 1) return; setViewCursor((c) => stepSequenceCursor(c ?? playedFrames.length - 1, -1, playedFrames.length)); }, [playedFrames.length]);
  const handleStepForward = useCallback(() => { if (viewCursor === null) return; const next = stepSequenceCursor(viewCursor, 1, playedFrames.length); setViewCursor(next >= playedFrames.length - 1 ? null : next); }, [viewCursor, playedFrames.length]);
  const goalMet = reps >= TARGET_REPS;
  const repPct = Math.min(100, Math.round((reps / TARGET_REPS) * 100));

  return (
    <div className="space-y-4">
      <SurfaceCard className="p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="rounded-md border border-accent/40 bg-accent/10 px-2 py-0.5 font-mono text-xs font-semibold text-accent">
            {target.eco}
          </span>
          <h2 className="text-sm font-semibold text-ink-primary truncate">
            {target.openingName}
          </h2>
          <span className="rounded-full border border-subtle px-2 py-0.5 text-xs text-ink-secondary">
            Playing as {target.userColor === 'white' ? 'White' : 'Black'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-subtle bg-surface-canvas p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode('guided-line');
                resetPosition('guided-line');
              }}
              className={`rounded-md px-2.5 py-1 transition ${
                mode === 'guided-line'
                  ? 'bg-accent text-white font-medium'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              Guided Line
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('spar-tabiya');
                resetPosition('spar-tabiya');
              }}
              className={`rounded-md px-2.5 py-1 transition ${
                mode === 'spar-tabiya'
                  ? 'bg-accent text-white font-medium'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              Spar from Tabiya
            </button>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-subtle bg-surface-canvas px-3 py-1 text-xs">
            {goalMet && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
            <span className="font-mono tabular-nums text-ink-primary">
              Reps: {reps}/{TARGET_REPS}
            </span>
            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-surface-elevated">
              <div
                className="h-full bg-emerald-400 transition-[width] duration-300"
                style={{ width: `${repPct}%` }}
              />
            </div>
            {goalMet && <span className="text-emerald-400 font-medium">Goal met!</span>}
          </div>

          <Button variant="secondary" size="sm" onClick={onExit}>
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Exit Practice</span>
          </Button>
        </div>
      </SurfaceCard>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <SurfaceCard className="lg:col-span-6 p-3 space-y-3">
          <div className="flex items-stretch gap-2">
            <ChessEvalBar
              cp={evalCp}
              mate={evalMate}
              winChancePct={evalToWinChancePct(evalCp)}
              flipped={flipped}
            />
            <div className="flex-1">
              <ChessBoardSvg
                fen={viewFrame ? viewFrame.fen : fen} flipped={flipped}
                lastMove={viewFrame ? (viewFrame.from && viewFrame.to ? { from: viewFrame.from, to: viewFrame.to } : null) : lastMove}
                selectedSquare={isReviewing ? null : selectedSquare} legalTargets={isReviewing ? [] : legalTargets} arrows={isReviewing ? [] : hintArrows}
                interactiveColor={userTurnChar} onSquareClick={isReviewing ? undefined : handleSquareClick} onPieceDrop={isReviewing ? undefined : handlePieceDrop}
                onClearSelection={() => setSelectedSquare(null)} onStepBack={handleStepBack} onStepForward={handleStepForward}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className={isOffLine ? 'text-amber-300 font-medium' : 'text-ink-secondary'}>
              {statusText}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {isOffLine && (
                <Button variant="secondary" size="sm" onClick={handleUndoMove}>
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>Undo</span>
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setShowHint((h) => !h)}>
                {showHint ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>Hint</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setFlipped((f) => !f)}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Flip</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => resetPosition(mode)}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Line</span>
              </Button>
            </div>
          </div>
          <ChessPracticeMoveTape eco={target.eco} openingName={target.openingName} userColor={target.userColor} sans={playedSans} reps={reps} targetReps={TARGET_REPS} repCompleted={repCompleted} onNextRep={() => resetPosition('guided-line')} onContinueVsEngine={handleContinueVsEngine} onExit={onExit} />
        </SurfaceCard>

        <div className="lg:col-span-6">
          <ChessOpeningCoachChat
            target={target}
            currentFen={fen}
            playedSans={playedSans}
            evalCp={evalCp}
            repCount={reps}
            targetReps={TARGET_REPS}
          />
        </div>
      </div>
    </div>
  );
});
