import { Chess, type Square } from 'chess.js';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  FlipVertical2,
  RotateCcw,
  Sparkles,
  Square as StopIcon,
} from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  analyzeGameWithEngine,
  extractBlunderPuzzlesFromAnalysis,
} from '../../utils/chess/chessAnalysisEngine';
import { applyAtomicPieceDrop, applySquareSelectionClick, type ChessPromotionPiece } from '../../utils/chess/chessSelectionReducer';
import { classifyChessMoveSound, playChessMoveSound } from '../../utils/chess/chessSoundEffects';
import { loadChessAnalysis, saveChessAnalysis } from '../../utils/chess/chessStorageDb';
import {
  ENGINE_DIFFICULTY_PRESETS,
  type ChessBlunderPuzzle,
  type ChessColor,
  type ChessGameAnalysis,
  type ChessGameRecord,
  type ChessMoveQuality,
  type ChessReplayFrame,
  type EngineDifficultyId,
} from '../../utils/chess/chessTypes';
import { cpToWinChance, type UciEngineClient } from '../../utils/chess/uciEngineClient';
import { stepSequenceCursor } from '../../utils/sequenceHistory';
import { Button } from '../ui/Button';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ChessBoardSvg, type ChessBoardArrow } from './ChessBoardSvg';
import { ChessEvalBar } from './ChessEvalBar';
import { ChessMoveCoachSection } from './ChessMoveCoachSection';

function formatClock(seconds: number | undefined): string {
  if (seconds === undefined) return '';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function qualityBadge(quality: ChessMoveQuality | undefined): { text: string; cls: string } | null {
  if (quality === 'blunder') return { text: '??', cls: 'text-rose-400' };
  if (quality === 'mistake') return { text: '?', cls: 'text-amber-400' };
  if (quality === 'inaccuracy') return { text: '?!', cls: 'text-sky-300' };
  return null;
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
  getEngine: () => UciEngineClient;
  onPuzzlesExtracted: (puzzles: ChessBlunderPuzzle[]) => Promise<void> | void;
  onSetFrameIdx: (idx: number) => void;
  onPrevFrame: () => void;
  onNextFrame: () => void;
  onToggleFlip: () => void;
  onToggleFreeMode: () => void;
  onResetFreeBoard: () => void;
  onSquareClick: (square: string) => void;
  onClearSelection: () => void;
  onFreePieceDrop: (from: string, to: string, promotion?: ChessPromotionPiece) => void;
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
  getEngine,
  onPuzzlesExtracted,
  onSetFrameIdx,
  onPrevFrame,
  onNextFrame,
  onToggleFlip,
  onToggleFreeMode,
  onResetFreeBoard,
  onSquareClick,
  onClearSelection,
  onFreePieceDrop,
}: ChessBoardReplayPanelProps) {
  const [analysis, setAnalysis] = useState<ChessGameAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState<{ ply: number; total: number } | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Play vs Engine state
  const [vsEngine, setVsEngine] = useState(false);
  const [userSide, setUserSide] = useState<ChessColor>('white');
  const [difficulty, setDifficulty] = useState<EngineDifficultyId>('intermediate');
  const [engineThinking, setEngineThinking] = useState(false);
  const engineGameRef = useRef<Chess>(new Chess());
  const [engineHist, setEngineHist] = useState<Array<{ fen: string; from: string; to: string }>>(() => [{ fen: new Chess().fen(), from: '', to: '' }]);
  const [engineCursor, setEngineCursor] = useState(0);
  const [engineSelected, setEngineSelected] = useState<string | null>(null);
  const [engineEval, setEngineEval] = useState<{ cp: number; mate: number | null; win: number }>({
    cp: 0,
    mate: null,
    win: 50,
  });

  useEffect(() => {
    let active = true;
    abortRef.current?.abort();
    setIsAnalyzing(false);
    setProgress(null);
    setAnalysisError(null);
    if (!activeGame) {
      setAnalysis(null);
      return;
    }
    loadChessAnalysis(activeGame.id).then((saved) => {
      if (active) setAnalysis(saved);
    });
    return () => {
      active = false;
    };
  }, [activeGame]);

  const handleAnalyze = useCallback(async () => {
    if (!activeGame || isAnalyzing) return;
    setAnalysisError(null);
    setIsAnalyzing(true);
    setProgress({ ply: 0, total: Math.max(1, replayFrames.length - 1) });
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const engine = getEngine();
      const result = await analyzeGameWithEngine(activeGame.pgn, activeGame.userColor, engine, {
        gameId: activeGame.id,
        depth: 6,
        movetimeMs: 180,
        signal: controller.signal,
        onProgress: (ply, total) => setProgress({ ply, total }),
      });
      await saveChessAnalysis(result);
      setAnalysis(result);
      const puzzles = extractBlunderPuzzlesFromAnalysis(activeGame, result);
      if (puzzles.length > 0) {
        await onPuzzlesExtracted(puzzles);
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setAnalysisError(err instanceof Error ? err.message : 'Engine analysis failed.');
      }
    } finally {
      setIsAnalyzing(false);
      setProgress(null);
      abortRef.current = null;
    }
  }, [activeGame, isAnalyzing, replayFrames.length, getEngine, onPuzzlesExtracted]);

  const requestEngineReply = useCallback(async () => {
    const chess = engineGameRef.current;
    if (chess.isGameOver()) return;
    const preset =
      ENGINE_DIFFICULTY_PRESETS.find((p) => p.id === difficulty) ?? ENGINE_DIFFICULTY_PRESETS[1];
    setEngineThinking(true);
    try {
      const res = await getEngine().evaluatePosition(chess.fen(), {
        depth: preset.depth,
        movetimeMs: preset.movetimeMs,
      });
      setEngineEval({ cp: res.cp, mate: res.mate, win: res.winChancePct });
      if (res.bestMove) {
        const moved = chess.move({
          from: res.bestMove.slice(0, 2) as Square,
          to: res.bestMove.slice(2, 4) as Square,
          promotion: res.bestMove.length > 4 ? (res.bestMove[4] as 'q' | 'r' | 'b' | 'n') : 'q',
        });
        if (moved) {
          playChessMoveSound(classifyChessMoveSound(moved));
          setEngineHist((h) => { const next = [...h, { fen: chess.fen(), from: moved.from, to: moved.to }]; setEngineCursor(next.length - 1); return next; });
        }
      }
    } catch {
      // Ignore cancelled/disposed engine errors
    } finally {
      setEngineThinking(false);
    }
  }, [difficulty, getEngine]);

  const startVsEngineGame = useCallback(
    (side: ChessColor) => {
      const chess = new Chess();
      engineGameRef.current = chess;
      setUserSide(side);
      setEngineHist([{ fen: chess.fen(), from: '', to: '' }]);
      setEngineCursor(0);
      setEngineSelected(null);
      setEngineEval({ cp: 0, mate: null, win: 50 });
      setVsEngine(true);
      if (side === 'black') {
        void requestEngineReply();
      }
    },
    [requestEngineReply]
  );

  const handleEngineSquareClick = useCallback(
    (square: string) => {
      const chess = engineGameRef.current;
      const myTurn = userSide === 'white' ? 'w' : 'b';
      if (engineThinking || chess.isGameOver() || chess.turn() !== myTurn) return;
      const res = applySquareSelectionClick(chess, engineSelected, square, myTurn);
      setEngineSelected(res.nextSelected);
      if (res.moved) {
        const last = chess.history({ verbose: true }).pop();
        playChessMoveSound(classifyChessMoveSound(last ?? {}));
        setEngineHist((h) => { const next = [...h, { fen: res.moved!.fen, from: res.moved!.from, to: res.moved!.to }]; setEngineCursor(next.length - 1); return next; });
        void requestEngineReply();
      }
    },
    [engineSelected, engineThinking, userSide, requestEngineReply]
  );

  const engineLegalTargets = useMemo(() => {
    if (!vsEngine || !engineSelected) return [];
    try {
      return engineGameRef.current
        .moves({ square: engineSelected as Square, verbose: true })
        .map((m) => m.to);
    } catch {
      return [];
    }
  }, [vsEngine, engineSelected]);

  const currentPlyAnalysis = useMemo(() => {
    if (!analysis || safeFrameIdx <= 0) return null;
    return analysis.plies[safeFrameIdx - 1] ?? null;
  }, [analysis, safeFrameIdx]);

  const handleClearSelection = useCallback(() => { if (vsEngine) setEngineSelected(null); else onClearSelection(); }, [vsEngine, onClearSelection]);

  const handlePieceDrop = useCallback((from: string, to: string, promotion: ChessPromotionPiece = 'q') => {
    if (vsEngine) {
      const chess = engineGameRef.current;
      const myTurn = userSide === 'white' ? 'w' : 'b';
      if (engineThinking || chess.isGameOver() || chess.turn() !== myTurn) return;
      const res = applyAtomicPieceDrop(chess, from, to, myTurn, promotion);
      setEngineSelected(res.nextSelected);
      if (res.moved) { const last = chess.history({ verbose: true }).pop(); playChessMoveSound(classifyChessMoveSound(last ?? {})); setEngineHist((h) => { const next = [...h, { fen: res.moved!.fen, from: res.moved!.from, to: res.moved!.to }]; setEngineCursor(next.length - 1); return next; }); void requestEngineReply(); }
      return;
    }
    onFreePieceDrop(from, to, promotion);
  }, [vsEngine, userSide, engineThinking, requestEngineReply, onFreePieceDrop]);

  const effectiveFreeMode = !vsEngine && (freeMode || !activeGame);
  const currentMode: 'free' | 'engine' | 'replay' = vsEngine ? 'engine' : effectiveFreeMode ? 'free' : 'replay';

  const arrows: ChessBoardArrow[] = useMemo(() => {
    if (vsEngine || effectiveFreeMode || !currentPlyAnalysis?.bestMoveUci) return [];
    const q = currentPlyAnalysis.quality;
    if (q === 'blunder' || q === 'mistake' || q === 'inaccuracy') {
      return [{ from: currentPlyAnalysis.bestMoveUci.slice(0, 2), to: currentPlyAnalysis.bestMoveUci.slice(2, 4), color: 'rgba(52, 211, 153, 0.85)' }];
    }
    return [];
  }, [vsEngine, effectiveFreeMode, currentPlyAnalysis]);

  const evalDisplay = vsEngine
    ? { cp: engineEval.cp, mate: engineEval.mate, win: engineEval.win }
    : currentPlyAnalysis
      ? { cp: currentPlyAnalysis.evalAfterCp, mate: currentPlyAnalysis.evalAfterMate, win: cpToWinChance(currentPlyAnalysis.evalAfterCp) }
      : { cp: 0, mate: null, win: 50 };

  const engineTip = engineCursor === engineHist.length - 1;
  const engineFrame = engineHist[engineCursor] ?? engineHist[0];
  const activeFen = vsEngine ? engineFrame.fen : displayFen;
  const activeLastMove = vsEngine ? (engineFrame.from && engineFrame.to ? { from: engineFrame.from, to: engineFrame.to } : null) : displayLastMove;
  const handleStepBack = useCallback(() => { if (vsEngine) setEngineCursor((c) => stepSequenceCursor(c, -1, engineHist.length)); else onPrevFrame(); }, [vsEngine, engineHist.length, onPrevFrame]);
  const handleStepForward = useCallback(() => { if (vsEngine) setEngineCursor((c) => stepSequenceCursor(c, 1, engineHist.length)); else onNextFrame(); }, [vsEngine, engineHist.length, onNextFrame]);
  const handleStepStart = useCallback(() => { if (vsEngine) setEngineCursor(0); else onSetFrameIdx(0); }, [vsEngine, onSetFrameIdx]);
  const handleStepEnd = useCallback(() => { if (vsEngine) setEngineCursor(Math.max(0, engineHist.length - 1)); else onSetFrameIdx(Math.max(0, replayFrames.length - 1)); }, [vsEngine, engineHist.length, onSetFrameIdx, replayFrames.length]);
  const activeFlipped = vsEngine ? userSide === 'black' : flipped;
  const activeTurnLabel = useMemo(() => {
    try { return new Chess(activeFen).turn() === 'w' ? 'White to move' : 'Black to move'; } catch { return 'White to move'; }
  }, [activeFen]);
  const switchMode = (mode: 'free' | 'engine' | 'replay') => {
    if (mode === 'engine') { if (!vsEngine) startVsEngineGame(userSide); return; }
    setVsEngine(false);
    if (mode === 'free' && !freeMode) onToggleFreeMode();
    if (mode === 'replay' && activeGame && freeMode) onToggleFreeMode();
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
      <div className="space-y-3">
        <div className="flex items-stretch gap-2" data-primary-instrument="true">
          <ChessEvalBar cp={evalDisplay.cp} mate={evalDisplay.mate} winChancePct={evalDisplay.win} flipped={activeFlipped} />
          <ChessBoardSvg fen={activeFen} flipped={activeFlipped} lastMove={activeLastMove} selectedSquare={vsEngine ? engineSelected : selectedSquare} legalTargets={vsEngine ? engineLegalTargets : legalTargets} arrows={arrows} interactiveColor={vsEngine ? (userSide === 'white' ? 'w' : 'b') : undefined} onSquareClick={vsEngine ? (engineThinking || !engineTip ? undefined : handleEngineSquareClick) : effectiveFreeMode ? onSquareClick : undefined} onPieceDrop={effectiveFreeMode || (vsEngine && !engineThinking && engineTip) ? handlePieceDrop : undefined} onClearSelection={handleClearSelection} onStepBack={handleStepBack} onStepForward={handleStepForward} onStepStart={handleStepStart} onStepEnd={handleStepEnd} className="flex-1 min-w-0" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {currentMode === 'replay' && (
            <>
              <Button variant="secondary" size="sm" onClick={() => onSetFrameIdx(0)}><ChevronsLeft className="w-3.5 h-3.5" aria-hidden="true" /></Button>
              <Button variant="secondary" size="sm" onClick={onPrevFrame}><ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" /></Button>
              <Button variant="secondary" size="sm" onClick={onNextFrame}><ChevronRight className="w-3.5 h-3.5" aria-hidden="true" /></Button>
              <Button variant="secondary" size="sm" onClick={() => onSetFrameIdx(Math.max(0, replayFrames.length - 1))}><ChevronsRight className="w-3.5 h-3.5" aria-hidden="true" /></Button>
            </>
          )}
          <Button variant="ghost" size="sm" onClick={onToggleFlip}><FlipVertical2 className="w-3.5 h-3.5" aria-hidden="true" /><span>Flip</span></Button>
          {effectiveFreeMode && <Button variant="ghost" size="sm" onClick={onResetFreeBoard}><RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /><span>Reset</span></Button>}
        </div>
      </div>

      <SurfaceCard className="p-3.5 space-y-3 max-h-[28rem] overflow-y-auto">
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-subtle bg-surface-canvas p-1" role="tablist" aria-label="Board Mode">
          {([['free', 'Free Board', false], ['engine', 'Play vs Engine', false], ['replay', 'Game Replay', !activeGame]] as const).map(([mode, label, disabled]) => (
            <button key={mode} type="button" role="tab" aria-selected={currentMode === mode} disabled={disabled} onClick={() => switchMode(mode)} className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${disabled ? 'text-ink-muted/50 cursor-not-allowed' : currentMode === mode ? 'bg-surface-elevated text-ink-primary cursor-pointer' : 'text-ink-muted hover:text-ink-primary cursor-pointer'}`}>{label}</button>
          ))}
        </div>

        {vsEngine ? (
          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-ink-primary">Practice vs. Lozza v12.0</h3>
              <p className="text-xs text-ink-muted leading-relaxed">
                {engineThinking
                  ? 'Lozza is thinking...'
                  : engineGameRef.current.isGameOver()
                    ? 'Game over. Start a new game below.'
                    : `Your turn as ${userSide === 'white' ? 'White' : 'Black'}.`}
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-ink-muted">Side</div>
              <div className="flex gap-2">
                {(['white', 'black'] as const).map((side) => (
                  <Button
                    key={side}
                    variant={userSide === side ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => startVsEngineGame(side)}
                  >
                    {side === 'white' ? 'White' : 'Black'}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-ink-muted">Calibrated Strength</div>
              <div className="grid grid-cols-2 gap-1.5">
                {ENGINE_DIFFICULTY_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setDifficulty(preset.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-left text-xs cursor-pointer ${
                      difficulty === preset.id
                        ? 'border-sky-500/40 bg-sky-500/15 text-ink-primary'
                        : 'border-subtle text-ink-secondary hover:bg-surface-elevated/40'
                    }`}
                  >
                    <div className="font-medium">{preset.label}</div>
                    <div className="text-[11px] font-mono text-ink-muted">{preset.ratingHint}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : effectiveFreeMode ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-ink-primary">Free Practice Board</h3>
              <span className="rounded-full bg-surface-canvas border border-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary">{activeTurnLabel}</span>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">Drag or click any piece to test lines, or switch to Play vs Engine to spar with Lozza.</p>
          </div>
        ) : activeGame ? (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-ink-primary truncate">
                  {activeGame.whiteName} vs. {activeGame.blackName}
                </div>
                <div className="text-[11px] text-ink-muted truncate">
                  {activeGame.eco} · {activeGame.openingName}
                </div>
              </div>
              {isAnalyzing ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => abortRef.current?.abort()}
                >
                  <StopIcon className="w-3 h-3" aria-hidden="true" />
                  <span>Cancel</span>
                </Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={handleAnalyze}>
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Analyze Game</span>
                </Button>
              )}
            </div>

            {progress && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono tabular-nums text-ink-muted">
                  <span>Analyzing with Lozza v12.0...</span>
                  <span>
                    {progress.ply}/{progress.total}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-surface-canvas overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-[width] duration-150"
                    style={{
                      width: `${Math.round((progress.ply / Math.max(1, progress.total)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {analysisError && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-300">
                {analysisError}
              </div>
            )}

            {analysis && (
              <div className="grid grid-cols-4 gap-1.5 rounded-lg border border-subtle bg-surface-canvas/60 p-2 text-center">
                <div><div className="text-[11px] text-ink-muted">Accuracy</div><div className="font-mono text-xs font-semibold tabular-nums text-ink-primary">{analysis.playerAccuracyPct.toFixed(0)}%</div></div>
                <div><div className="text-[11px] text-ink-muted">ACPL</div><div className="font-mono text-xs font-semibold tabular-nums text-ink-primary">{analysis.playerAcpl}</div></div>
                <div><div className="text-[11px] text-ink-muted">Blunders</div><div className="font-mono text-xs font-semibold tabular-nums text-rose-400">{analysis.blunders}</div></div>
                <div><div className="text-[11px] text-ink-muted">Mistakes</div><div className="font-mono text-xs font-semibold tabular-nums text-amber-400">{analysis.mistakes}</div></div>
              </div>
            )}

            <div className="flex flex-wrap gap-1 font-mono text-xs">
              {replayFrames.slice(1).map((frame, i) => {
                const idx = i + 1;
                const isCurrent = idx === safeFrameIdx;
                const badge = qualityBadge(analysis?.plies[i]?.quality);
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
                    {badge && <span className={`ml-0.5 font-semibold ${badge.cls}`}>{badge.text}</span>}
                    {frame.clockSec !== undefined && (
                      <span className="ml-1 text-[11px] text-ink-muted">
                        {formatClock(frame.clockSec)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {currentPlyAnalysis && replayFrames[safeFrameIdx - 1] && replayFrames[safeFrameIdx] && (
              <ChessMoveCoachSection activeGame={activeGame} plyAnalysis={currentPlyAnalysis} fenBefore={replayFrames[safeFrameIdx - 1].fen} frame={replayFrames[safeFrameIdx]} plyIndex={safeFrameIdx} />
            )}
          </>
        ) : (
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-ink-primary">No game selected</h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Pick a game from Import &amp; Games to step through its moves, analyze with Lozza, or
              switch to Play vs Engine.
            </p>
          </div>
        )}
      </SurfaceCard>
    </div>
  );
});
