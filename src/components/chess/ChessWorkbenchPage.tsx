import { Chess, type Square } from 'chess.js';
import { ArrowLeft, Trash2, Upload } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { importFromChessCom, importFromLichess } from '../../utils/chess/chessImportClient';
import { computeGameReplayFrames, parseRawPgnBatch } from '../../utils/chess/chessPgnParser';
import { applyAtomicPieceDrop, applySquareSelectionClick } from '../../utils/chess/chessSelectionReducer';
import { computeChessStats } from '../../utils/chess/chessStatsEngine';
import {
  clearChessGames,
  loadChessGames,
  loadChessPrefs,
  loadChessPuzzles,
  saveChessPrefs,
  upsertChessGames,
  upsertChessPuzzles,
} from '../../utils/chess/chessStorageDb';
import type { ChessBlunderPuzzle, ChessGameRecord } from '../../utils/chess/chessTypes';
import { UciEngineClient } from '../../utils/chess/uciEngineClient';
import { readPendingChessRoom } from '../../utils/labRegistry';
import { parseWorkbenchUrl } from '../../utils/urlRouter';
import { Button } from '../ui/Button';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ChessAnalyticsPanel } from './ChessAnalyticsPanel';
import { ChessBlunderPuzzlesPanel } from './ChessBlunderPuzzlesPanel';
import { ChessBoardReplayPanel } from './ChessBoardReplayPanel';
import { ChessPvpPanel } from './ChessPvpPanel';

type WorkbenchTab = 'import' | 'analytics' | 'board' | 'puzzles' | 'pvp';

export interface ChessWorkbenchPageProps {
  initialRoomCode?: string | null;
  onBackHome: () => void;
}

const INITIAL_FEN = new Chess().fen();

export const ChessWorkbenchPage = memo(function ChessWorkbenchPage({
  initialRoomCode: initialRoomCodeProp = null,
  onBackHome,
}: ChessWorkbenchPageProps) {
  const initialPrefs = useMemo(() => loadChessPrefs(), []);
  const initialRoomCode = useMemo(() => initialRoomCodeProp ?? (typeof window === 'undefined' ? null : parseWorkbenchUrl(window.location.pathname, window.location.search).chessRoomCode ?? readPendingChessRoom()), [initialRoomCodeProp]);
  const [tab, setTab] = useState<WorkbenchTab>(initialRoomCode ? 'pvp' : 'import');
  const [games, setGames] = useState<ChessGameRecord[]>([]);
  const [puzzles, setPuzzles] = useState<ChessBlunderPuzzle[]>([]);
  const engineRef = useRef<UciEngineClient | null>(null);
  const getEngine = useCallback(() => {
    if (!engineRef.current) engineRef.current = new UciEngineClient();
    return engineRef.current;
  }, []);
  useEffect(() => () => { engineRef.current?.dispose(); engineRef.current = null; }, []);
  const [chessComUser, setChessComUser] = useState(initialPrefs.chessComUsername);
  const [lichessUser, setLichessUser] = useState(initialPrefs.lichessUsername);
  const [flipped, setFlipped] = useState(initialPrefs.flipped);
  const [pgnPaste, setPgnPaste] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // Board & Replay state
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [freeMode, setFreeMode] = useState(true);
  const freeChessRef = useRef<Chess>(new Chess());
  const [freeFen, setFreeFen] = useState(INITIAL_FEN);
  const [freeLastMove, setFreeLastMove] = useState<{ from: string; to: string } | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadChessGames().then((loaded) => { if (active) setGames(loaded); });
    loadChessPuzzles().then((loaded) => { if (active) setPuzzles(loaded); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    saveChessPrefs({ chessComUsername: chessComUser, lichessUsername: lichessUser, flipped });
  }, [chessComUser, lichessUser, flipped]);

  const stats = useMemo(() => computeChessStats(games), [games]);
  const duePuzzleCount = useMemo(() => puzzles.filter((p) => p.fsrs.due <= Date.now()).length, [puzzles]);
  const handlePuzzlesExtracted = useCallback(async (extracted: ChessBlunderPuzzle[]) => {
    await upsertChessPuzzles(extracted);
    setPuzzles(await loadChessPuzzles());
    setStatusMsg(`Saved ${extracted.length} personal FSRS blunder puzzle${extracted.length === 1 ? '' : 's'}.`);
  }, []);
  const handleUpdatePuzzle = useCallback(async (updated: ChessBlunderPuzzle) => {
    await upsertChessPuzzles([updated]);
    setPuzzles(await loadChessPuzzles());
  }, []);

  const activeGame = useMemo(() => games.find((g) => g.id === selectedGameId) ?? null, [games, selectedGameId]);
  const replayFrames = useMemo(() => (activeGame ? computeGameReplayFrames(activeGame.pgn) : []), [activeGame]);

  const safeFrameIdx = Math.min(frameIdx, Math.max(0, replayFrames.length - 1));
  const currentFrame = replayFrames[safeFrameIdx] ?? null;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (tab === 'board' && !freeMode && replayFrames.length > 0) {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          setFrameIdx((idx) => Math.max(0, idx - 1));
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          setFrameIdx((idx) => Math.min(replayFrames.length - 1, idx + 1));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tab, freeMode, replayFrames.length]);

  const mergeAndPersist = useCallback(async (incoming: ChessGameRecord[], label: string) => {
    if (incoming.length === 0) {
      setStatusMsg(`No valid games found from ${label}.`);
      return;
    }
    await upsertChessGames(incoming);
    const updated = await loadChessGames();
    setGames(updated);
    setStatusMsg(`Imported ${incoming.length} games from ${label}.`);
  }, []);

  const handleChessComSync = useCallback(async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsBusy(true);
    try {
      const imported = await importFromChessCom(chessComUser, 2);
      await mergeAndPersist(imported, 'Chess.com');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Chess.com sync failed.');
    } finally {
      setIsBusy(false);
    }
  }, [chessComUser, mergeAndPersist]);

  const handleLichessSync = useCallback(async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsBusy(true);
    try {
      const imported = await importFromLichess(lichessUser, 50);
      await mergeAndPersist(imported, 'Lichess');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lichess sync failed.');
    } finally {
      setIsBusy(false);
    }
  }, [lichessUser, mergeAndPersist]);

  const handleParsePaste = useCallback(async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    const parsed = parseRawPgnBatch(pgnPaste, chessComUser || lichessUser || undefined);
    await mergeAndPersist(parsed, 'PGN');
    if (parsed.length > 0) setPgnPaste('');
  }, [pgnPaste, chessComUser, lichessUser, mergeAndPersist]);

  const handleFileUpload = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;
      setErrorMsg(null);
      setStatusMsg(null);
      const text = await file.text();
      const parsed = parseRawPgnBatch(text, chessComUser || lichessUser || undefined);
      await mergeAndPersist(parsed, file.name);
      event.target.value = '';
    },
    [chessComUser, lichessUser, mergeAndPersist]
  );

  const handleClearGames = useCallback(async () => {
    await clearChessGames();
    setGames([]);
    setSelectedGameId(null);
    setFrameIdx(0);
    setFreeMode(true);
    setSelectedSquare(null);
    setStatusMsg('Cleared all saved chess games.');
  }, []);

  const handleOpenGame = useCallback((game: ChessGameRecord) => {
    setSelectedGameId(game.id);
    setFrameIdx(0);
    setFreeMode(false);
    setSelectedSquare(null);
    setFlipped(game.userColor === 'black');
    setTab('board');
  }, []);

  const legalTargets = useMemo(() => {
    if (!freeMode || !selectedSquare) return [];
    try {
      const moves = freeChessRef.current.moves({
        square: selectedSquare as Square,
        verbose: true,
      });
      return moves.map((m) => m.to);
    } catch {
      return [];
    }
  }, [freeMode, selectedSquare]);

  const handleClearFreeSelection = useCallback(() => setSelectedSquare(null), []);

  const handleFreePieceDrop = useCallback(
    (from: string, to: string) => {
      if (!freeMode) return;
      const res = applyAtomicPieceDrop(freeChessRef.current, from, to);
      setSelectedSquare(res.nextSelected);
      if (res.moved) {
        setFreeFen(res.moved.fen);
        setFreeLastMove({ from: res.moved.from, to: res.moved.to });
      }
    },
    [freeMode]
  );

  const handleSquareClick = useCallback(
    (square: string) => {
      if (!freeMode) return;
      const res = applySquareSelectionClick(freeChessRef.current, selectedSquare, square);
      setSelectedSquare(res.nextSelected);
      if (res.moved) {
        setFreeFen(res.moved.fen);
        setFreeLastMove({ from: res.moved.from, to: res.moved.to });
      }
    },
    [freeMode, selectedSquare]
  );

  const handleResetFreeBoard = useCallback(() => {
    freeChessRef.current = new Chess();
    setFreeFen(freeChessRef.current.fen());
    setFreeLastMove(null);
    setSelectedSquare(null);
  }, []);

  const handleAnalyzePvpMatch = useCallback(async (game: ChessGameRecord) => {
    await upsertChessGames([game]);
    setGames(await loadChessGames());
    setSelectedGameId(game.id);
    setFrameIdx(0);
    setFreeMode(false);
    setSelectedSquare(null);
    setFlipped(game.userColor === 'black');
    setStatusMsg('Saved sparring match. Ready for Lozza + Gemma analysis.');
    setTab('board');
  }, []);

  const displayFen = freeMode ? freeFen : currentFrame?.fen ?? INITIAL_FEN;
  const displayLastMove = freeMode ? freeLastMove : currentFrame?.from && currentFrame?.to ? { from: currentFrame.from, to: currentFrame.to } : null;

  return (
    <section
      data-testid="chess-workbench-page"
      data-ui-tier="3"
      className="h-full flex flex-col bg-surface-canvas min-h-0 overflow-hidden"
    >
      <header className="border-b border-subtle bg-surface-panel/60 px-4 sm:px-6 h-12 shrink-0 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackHome}
            data-testid="chess-back-home"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink-primary transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Home</span>
          </button>
          <span className="h-4 w-px bg-subtle shrink-0" aria-hidden="true" />
          <h1 className="text-sm sm:text-base font-semibold text-ink-primary truncate">
            Chess Mastery Workbench
          </h1>
        </div>

        <nav className="flex items-center gap-1.5 overflow-x-auto" aria-label="Chess Workbench Sections">
          {([
            ['import', 'Import & Games'],
            ['analytics', 'Analytics'],
            ['board', 'Board & Replay'],
            ['puzzles', 'Puzzles'],
            ['pvp', 'Spar (PvP)'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`chess-tab-${id}`}
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-surface-elevated text-ink-primary'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              {label}
              {id === 'puzzles' && duePuzzleCount > 0 && (
                <span className="ml-1.5 rounded-full bg-sky-500/20 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-sky-300">
                  {duePuzzleCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        <span className="hidden sm:inline font-mono text-xs tabular-nums text-ink-muted shrink-0">
          {games.length} saved
        </span>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-5 sm:py-6">
        <div className="max-w-6xl w-full mx-auto space-y-5">
          {statusMsg && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}

          {tab === 'import' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <SurfaceCard className="p-4 space-y-2">
                  <h3 className="text-xs font-semibold text-ink-primary">Chess.com Sync</h3>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={chessComUser}
                      onChange={(e) => setChessComUser(e.target.value)}
                      placeholder="Username (e.g. hikaru)"
                      className="flex-1 rounded-lg border border-subtle bg-surface-base px-2.5 py-1.5 text-xs text-ink-primary"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isBusy || !chessComUser.trim()}
                      onClick={handleChessComSync}
                    >
                      Sync
                    </Button>
                  </div>
                </SurfaceCard>

                <SurfaceCard className="p-4 space-y-2">
                  <h3 className="text-xs font-semibold text-ink-primary">Lichess Sync</h3>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={lichessUser}
                      onChange={(e) => setLichessUser(e.target.value)}
                      placeholder="Username (e.g. drnykterstein)"
                      className="flex-1 rounded-lg border border-subtle bg-surface-base px-2.5 py-1.5 text-xs text-ink-primary"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isBusy || !lichessUser.trim()}
                      onClick={handleLichessSync}
                    >
                      Sync
                    </Button>
                  </div>
                </SurfaceCard>
              </div>

              <SurfaceCard className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-ink-primary">Paste or Upload PGN</h3>
                  <label className="inline-flex items-center gap-1.5 text-xs text-ink-secondary hover:text-ink-primary cursor-pointer">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Upload .pgn</span>
                    <input
                      type="file"
                      accept=".pgn,text/plain"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <textarea
                  rows={4}
                  value={pgnPaste}
                  onChange={(e) => setPgnPaste(e.target.value)}
                  placeholder='[Event "Casual Game"] ... 1. e4 e5 2. Nf3 Nc6 *'
                  className="w-full rounded-lg border border-subtle bg-surface-base px-2.5 py-2 text-xs font-mono text-ink-primary"
                />
                <div className="flex items-center justify-between">
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!pgnPaste.trim()}
                    onClick={handleParsePaste}
                  >
                    Import PGN
                  </Button>
                  {games.length > 0 && (
                    <Button variant="ghost" size="sm" onClick={handleClearGames}>
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Clear Saved</span>
                    </Button>
                  )}
                </div>
              </SurfaceCard>

              {games.length > 0 && (
                <SurfaceCard className="overflow-hidden">
                  <div className="border-b border-subtle px-4 py-2 text-xs font-semibold text-ink-muted">
                    Saved Games ({games.length})
                  </div>
                  <ul className="divide-y divide-subtle max-h-80 overflow-y-auto">
                    {games.slice(0, 50).map((game) => (
                      <li
                        key={game.id}
                        onClick={() => handleOpenGame(game)}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-surface-elevated/40 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-ink-primary truncate">
                            {game.whiteName} vs. {game.blackName}
                          </div>
                          <div className="text-ink-muted truncate">
                            {game.dateLabel} · {game.eco} {game.openingName}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 font-mono uppercase text-[11px] px-2 py-0.5 rounded ${
                            game.result === 'win'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : game.result === 'loss'
                                ? 'bg-rose-500/15 text-rose-400'
                                : 'bg-surface-elevated text-ink-secondary'
                          }`}
                        >
                          {game.result}
                        </span>
                      </li>
                    ))}
                  </ul>
                </SurfaceCard>
              )}
            </div>
          )}

          {tab === 'analytics' && <ChessAnalyticsPanel stats={stats} puzzles={puzzles} />}

          {tab === 'board' && (
            <ChessBoardReplayPanel
              activeGame={activeGame}
              replayFrames={replayFrames}
              safeFrameIdx={safeFrameIdx}
              displayFen={displayFen}
              displayLastMove={displayLastMove}
              flipped={flipped}
              freeMode={freeMode}
              selectedSquare={selectedSquare}
              legalTargets={legalTargets}
              getEngine={getEngine}
              onPuzzlesExtracted={handlePuzzlesExtracted}
              onSetFrameIdx={setFrameIdx}
              onPrevFrame={() => setFrameIdx((i) => Math.max(0, i - 1))}
              onNextFrame={() =>
                setFrameIdx((i) => Math.min(Math.max(0, replayFrames.length - 1), i + 1))
              }
              onToggleFlip={() => setFlipped((f) => !f)}
              onToggleFreeMode={() => {
                setFreeMode((m) => (activeGame ? !m : true));
                setSelectedSquare(null);
              }}
              onResetFreeBoard={handleResetFreeBoard}
              onSquareClick={handleSquareClick}
              onClearSelection={handleClearFreeSelection}
              onFreePieceDrop={handleFreePieceDrop}
            />
          )}

          {tab === 'puzzles' && (
            <ChessBlunderPuzzlesPanel
              puzzles={puzzles}
              onUpdatePuzzle={handleUpdatePuzzle}
              onJumpToBoard={() => setTab('board')}
            />
          )}

          {tab === 'pvp' && <ChessPvpPanel initialRoomCode={initialRoomCode} onAnalyzeCompletedMatch={handleAnalyzePvpMatch} />}
        </div>
      </div>
    </section>
  );
});

export default ChessWorkbenchPage;
