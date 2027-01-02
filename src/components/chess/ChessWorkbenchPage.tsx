import { Chess, type Square } from 'chess.js';
import { ArrowLeft, Trash2, Upload } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { extractSavedSyncUsernames, importFromChessCom, importFromLichess, type ChessImportDepth } from '../../utils/chess/chessImportClient';
import { computeGameReplayFrames, parseRawPgnBatch } from '../../utils/chess/chessPgnParser';
import { applyAtomicPieceDrop, applySquareSelectionClick, type ChessPromotionPiece } from '../../utils/chess/chessSelectionReducer';
import { computeChessStats, extractDistinctChessPlayers, filterGamesByPlayer, resolveDefaultChessPlayerFilter } from '../../utils/chess/chessStatsEngine';
import { completeChessDossierDrillByOpening } from '../../utils/chess/chessDossierStore';
import { filterPuzzlesByGames } from '../../utils/chess/chessMoveTelemetry';
import { clearChessGames, clearChessPuzzles, deleteChessPuzzle, loadChessGames, loadChessGamesResult, loadChessPrefs, loadChessPuzzles, resetChessPuzzlesProgress, saveChessPrefs, upsertChessGames, upsertChessPuzzles } from '../../utils/chess/chessStorageDb';
import type { ChessOpeningPracticeTarget } from '../../utils/chess/chessOpeningPractice';
import type { ChessBlunderPuzzle, ChessGameRecord } from '../../utils/chess/chessTypes';
import { UciEngineClient } from '../../utils/chess/uciEngineClient';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { branchSequence, stepSequenceCursor } from '../../utils/sequenceHistory';
import { readPendingChessRoom } from '../../utils/labRegistry';
import { buildWorkbenchUrl, parseWorkbenchUrl, syncBrowserUrl, type RoutableChessTab } from '../../utils/urlRouter';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/SegmentedControl';
import { StatusNotice } from '../ui/StatusNotice';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ChessAnalyticsPanel } from './ChessAnalyticsPanel';
import { ChessBlunderPuzzlesPanel } from './ChessBlunderPuzzlesPanel';
import { ChessBoardReplayPanel } from './ChessBoardReplayPanel';
import { ChessImportSyncSection } from './ChessImportSyncSection';
import { ChessOpeningPracticePanel } from './ChessOpeningPracticePanel';
import { ChessPlayerFilterBar } from './ChessPlayerFilterBar';
import { ChessPvpPanel } from './ChessPvpPanel';
import { ChessSavedGamesCard } from './ChessSavedGamesCard';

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
  const parsedUrl = useMemo(() => (typeof window === 'undefined' ? {} : parseWorkbenchUrl(window.location.pathname, window.location.search)), []);
  const initialRoomCode = useMemo(() => initialRoomCodeProp ?? parsedUrl.chessRoomCode ?? readPendingChessRoom(), [initialRoomCodeProp, parsedUrl.chessRoomCode]);
  const [tab, setTab] = useState<RoutableChessTab>(initialRoomCode ? 'pvp' : (parsedUrl.chessTab ?? 'import'));
  useEffect(() => { const cur = parseWorkbenchUrl(window.location.pathname, window.location.search); syncBrowserUrl(buildWorkbenchUrl({ labId: 'chess-workbench', chessTab: tab, chessSubTab: tab === 'analytics' ? cur.chessSubTab : undefined, chessRoomCode: tab === 'pvp' ? cur.chessRoomCode : undefined }), 'replace'); }, [tab]);
  const [games, setGames] = useState<ChessGameRecord[]>([]);
  const [isHydratingGames, setIsHydratingGames] = useState(true);
  const [confirmingClearGames, setConfirmingClearGames] = useState(false);
  const [activePlayerFilter, setActivePlayerFilter] = useState<string | null>(null);
  const [primaryPlayer, setPrimaryPlayer] = useState<string | null>(initialPrefs.primaryPlayer ?? null);
  const hasUserSelectedFilterRef = useRef(false);
  const [puzzles, setPuzzles] = useState<ChessBlunderPuzzle[]>([]);
  const [practiceTarget, setPracticeTarget] = useState<ChessOpeningPracticeTarget | null>(null);
  const engineRef = useRef<UciEngineClient | null>(null);
  const getEngine = useCallback(() => {
    if (!engineRef.current) engineRef.current = new UciEngineClient();
    return engineRef.current;
  }, []);
  useEffect(() => () => { engineRef.current?.dispose(); engineRef.current = null; }, []);
  const [chessComUser, setChessComUser] = useState('');
  const [lichessUser, setLichessUser] = useState('');
  const [importDepth, setImportDepth] = useState<ChessImportDepth>(100);
  const [flipped, setFlipped] = useState(initialPrefs.flipped);
  const [pgnPaste, setPgnPaste] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const { isOffline } = useNetworkStatus();

  // Board & Replay state
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [freeMode, setFreeMode] = useState(true);
  const freeChessRef = useRef<Chess>(new Chess());
  const [freeHist, setFreeHist] = useState<Array<{ fen: string; from: string; to: string }>>([{ fen: INITIAL_FEN, from: '', to: '' }]);
  const [freeCursor, setFreeCursor] = useState(0);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadChessGamesResult().then((res) => { if (!active) return; setGames(res.games); if (res.error) setErrorMsg(res.error); }).finally(() => { if (active) setIsHydratingGames(false); });
    loadChessPuzzles().then((loaded) => { if (active) setPuzzles(loaded); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    saveChessPrefs({ chessComUsername: chessComUser, lichessUsername: lichessUser, flipped, primaryPlayer });
  }, [chessComUser, lichessUser, flipped, primaryPlayer]);

  const distinctPlayers = useMemo(() => extractDistinctChessPlayers(games), [games]);
  const savedChessComUsers = useMemo(() => extractSavedSyncUsernames(games, 'chesscom'), [games]);
  const savedLichessUsers = useMemo(() => extractSavedSyncUsernames(games, 'lichess'), [games]);
  useEffect(() => {
    if (hasUserSelectedFilterRef.current || distinctPlayers.length === 0) return;
    const resolved = resolveDefaultChessPlayerFilter(distinctPlayers, primaryPlayer);
    if (resolved !== null) setActivePlayerFilter(resolved);
  }, [distinctPlayers, primaryPlayer]);

  const handleSelectPlayer = useCallback((player: string | null) => {
    hasUserSelectedFilterRef.current = true;
    setActivePlayerFilter(player);
  }, []);
  const handleSetPrimaryPlayer = useCallback((player: string | null) => {
    setPrimaryPlayer(player);
    if (player !== null) {
      hasUserSelectedFilterRef.current = false;
      setActivePlayerFilter(player);
    }
  }, []);
  const effectivePlayerFilter = useMemo(() => {
    if (!activePlayerFilter) return null;
    const key = activePlayerFilter.toLowerCase();
    return distinctPlayers.some((p) => p.toLowerCase() === key) ? activePlayerFilter : null;
  }, [activePlayerFilter, distinctPlayers]);
  const scopedGames = useMemo(
    () => filterGamesByPlayer(games, effectivePlayerFilter),
    [games, effectivePlayerFilter]
  );
  const stats = useMemo(() => computeChessStats(scopedGames), [scopedGames]);
  const scopedPuzzles = useMemo(() => filterPuzzlesByGames(puzzles, scopedGames), [puzzles, scopedGames]);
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

  const mergeAndPersist = useCallback(async (incoming: ChessGameRecord[], label: string) => {
    if (incoming.length === 0) { setStatusMsg(`No valid games found from ${label}.`); return; }
    const beforeIds = new Set(games.map((g) => g.id));
    const addedCount = incoming.filter((g) => !beforeIds.has(g.id)).length;
    try {
      await upsertChessGames(incoming);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown storage error';
      setErrorMsg(`Failed to save imported games to local storage (${msg}). Check browser storage quota or permissions.`);
      return;
    }
    const updated = await loadChessGames();
    setGames(updated);
    setStatusMsg(addedCount > 0
      ? `Added ${addedCount} new game${addedCount === 1 ? '' : 's'} from ${label} (${updated.length} total saved).`
      : `Synced ${incoming.length} game${incoming.length === 1 ? '' : 's'} from ${label} (0 new — all already saved; ${updated.length} total).`);
  }, [games]);

  const handleChessComSync = useCallback(async (usernameOverride?: string) => {
    const targetUser = (usernameOverride ?? chessComUser).trim();
    setErrorMsg(null);
    setStatusMsg(null);
    setIsBusy(true);
    try {
      const imported = await importFromChessCom(targetUser, { maxGames: importDepth });
      await mergeAndPersist(imported, 'Chess.com');
      if (imported.length > 0 && !usernameOverride) setChessComUser('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Chess.com sync failed.');
    } finally {
      setIsBusy(false);
    }
  }, [chessComUser, importDepth, mergeAndPersist]);

  const handleLichessSync = useCallback(async (usernameOverride?: string) => {
    const targetUser = (usernameOverride ?? lichessUser).trim();
    setErrorMsg(null);
    setStatusMsg(null);
    setIsBusy(true);
    try {
      const imported = await importFromLichess(targetUser, importDepth);
      await mergeAndPersist(imported, 'Lichess');
      if (imported.length > 0 && !usernameOverride) setLichessUser('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lichess sync failed.');
    } finally {
      setIsBusy(false);
    }
  }, [lichessUser, importDepth, mergeAndPersist]);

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
    setActivePlayerFilter(null);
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
      return freeChessRef.current.moves({ square: selectedSquare as Square, verbose: true }).map((m) => m.to);
    } catch { return []; }
  }, [freeMode, selectedSquare]);

  const handleClearFreeSelection = useCallback(() => setSelectedSquare(null), []);

  const commitFreeMove = useCallback((m: { fen: string; from: string; to: string }) => {
    const b = branchSequence(freeHist, freeCursor, m);
    setFreeHist(b.items); setFreeCursor(b.cursor);
  }, [freeHist, freeCursor]);
  const stepFreeTo = useCallback((nextIdx: number) => {
    const target = freeHist[nextIdx]; if (!target) return;
    try { freeChessRef.current.load(target.fen); } catch { /* ignore */ }
    setFreeCursor(nextIdx); setSelectedSquare(null);
  }, [freeHist]);
  const handleFreePieceDrop = useCallback((from: string, to: string, promotion: ChessPromotionPiece = 'q') => {
    if (!freeMode) return;
    const res = applyAtomicPieceDrop(freeChessRef.current, from, to, undefined, promotion);
    setSelectedSquare(res.nextSelected);
    if (res.moved) commitFreeMove(res.moved);
  }, [freeMode, commitFreeMove]);
  const handleSquareClick = useCallback((square: string) => {
    if (!freeMode) return;
    const res = applySquareSelectionClick(freeChessRef.current, selectedSquare, square);
    setSelectedSquare(res.nextSelected);
    if (res.moved) commitFreeMove(res.moved);
  }, [freeMode, selectedSquare, commitFreeMove]);
  const handleResetFreeBoard = useCallback(() => {
    const fen = new Chess().fen(); freeChessRef.current = new Chess();
    setFreeHist([{ fen, from: '', to: '' }]); setFreeCursor(0); setSelectedSquare(null);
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

  const freeFrame = freeHist[freeCursor] ?? freeHist[0];
  const displayFen = freeMode ? freeFrame.fen : currentFrame?.fen ?? INITIAL_FEN;
  const displayLastMove = freeMode ? (freeFrame.from && freeFrame.to ? { from: freeFrame.from, to: freeFrame.to } : null) : currentFrame?.from && currentFrame?.to ? { from: currentFrame.from, to: currentFrame.to } : null;

  return (
    <section
      data-testid="chess-workbench-page"
      data-object-kind="interactive-lab"
      data-ui-tier="3"
      className="h-full flex flex-col bg-surface-canvas min-h-0 overflow-hidden"
    >
      <header className="shrink-0 border-b border-subtle bg-surface-panel/60 px-3 sm:px-6 py-2 lg:py-0 lg:h-12 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-4">
        <div className="flex items-center justify-between gap-2 min-w-0 lg:contents">
          <div className="flex items-center gap-3 min-w-0 lg:order-1">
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

          <span className="hidden sm:inline font-mono text-xs tabular-nums text-ink-muted shrink-0 lg:order-3">
            {games.length} saved
          </span>
        </div>

        <div className="w-full lg:w-auto lg:order-2 min-w-0">
          <SegmentedControl
            options={([
              ['import', 'Import & Games'],
              ['analytics', 'Analytics'],
              ['board', 'Board & Replay'],
              ['puzzles', 'Puzzles'],
              ['pvp', 'Spar (PvP)'],
            ] as const).map(([id, label]) => ({
              value: id,
              label,
              testId: `chess-tab-${id}`,
              badge:
                id === 'puzzles' && duePuzzleCount > 0 ? (
                  <span className="rounded-full bg-sky-500/20 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-sky-300">
                    {duePuzzleCount}
                  </span>
                ) : undefined,
            }))}
            value={tab}
            onChange={setTab}
            ariaLabel="Chess Workbench Sections"
            size="md"
            className="w-full lg:w-auto overflow-x-auto max-w-full"
          />
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-5 sm:py-6">
        <div className="max-w-6xl w-full mx-auto space-y-5">
          {statusMsg && (
            <StatusNotice
              tone="ok"
              message={statusMsg}
              onDismiss={() => setStatusMsg(null)}
            />
          )}
          {errorMsg && (
            <StatusNotice
              tone="error"
              message={errorMsg}
              onDismiss={() => setErrorMsg(null)}
            />
          )}

          {tab === 'import' && (
            <div className="space-y-4">
              {isOffline && <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">Offline — reconnect to sync Chess.com or Lichess. Local PGN paste, Analytics, Board, and Lozza work offline.</div>}
              <ChessImportSyncSection
                importDepth={importDepth}
                onChangeDepth={setImportDepth}
                chessComUser={chessComUser}
                onChangeChessComUser={setChessComUser}
                onSyncChessCom={handleChessComSync}
                savedChessComUsers={savedChessComUsers}
                lichessUser={lichessUser}
                onChangeLichessUser={setLichessUser}
                onSyncLichess={handleLichessSync}
                savedLichessUsers={savedLichessUsers}
                isBusy={isBusy}
                isOffline={isOffline}
              />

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
                  className="w-full rounded-lg border border-subtle bg-surface-canvas px-2.5 py-2 text-xs font-mono text-ink-primary"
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
                  {games.length > 0 && (confirmingClearGames ? (
                    <div className="flex items-center gap-1.5">
                      <Button variant="ghost" size="sm" className="text-tone-error" onClick={() => { setConfirmingClearGames(false); void handleClearGames(); }}>
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /><span>Confirm Clear ({games.length})</span>
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setConfirmingClearGames(false)}>Cancel</Button>
                    </div>
                  ) : (
                    <Button variant="ghost" size="sm" onClick={() => setConfirmingClearGames(true)}>
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /><span>Clear Saved</span>
                    </Button>
                  ))}
                </div>
              </SurfaceCard>

              <ChessSavedGamesCard
                games={games}
                scopedGames={scopedGames}
                players={distinctPlayers}
                activePlayer={effectivePlayerFilter}
                primaryPlayer={primaryPlayer}
                onSelectPlayer={handleSelectPlayer}
                onSetPrimaryPlayer={handleSetPrimaryPlayer}
                onOpenGame={handleOpenGame}
              />
            </div>
          )}

          {tab === 'analytics' && (isHydratingGames && games.length === 0 ? (
            <SurfaceCard className="p-6 text-center text-xs text-ink-muted">Loading saved games from local storage...</SurfaceCard>
          ) : (
            <div className="space-y-4">
              <ChessPlayerFilterBar players={distinctPlayers} totalGames={games.length} activePlayer={effectivePlayerFilter} primaryPlayer={primaryPlayer} onSelectPlayer={handleSelectPlayer} onSetPrimaryPlayer={handleSetPrimaryPlayer} />
              <ChessAnalyticsPanel stats={stats} puzzles={scopedPuzzles} scopedGames={scopedGames} allGames={games} distinctPlayers={distinctPlayers} primaryPlayer={primaryPlayer} getEngine={getEngine} onPracticeOpening={(t) => { setPracticeTarget(t); setTab('board'); }} onOpenPuzzles={() => setTab('puzzles')} />
            </div>
          ))}

          {tab === 'board' && practiceTarget ? (
            <ChessOpeningPracticePanel
              target={practiceTarget}
              getEngine={getEngine}
              onExit={() => setPracticeTarget(null)}
              onPracticeGoalMet={(t) => {
                completeChessDossierDrillByOpening((primaryPlayer || 'all').toLowerCase(), t.eco, t.openingName);
              }}
            />
          ) : tab === 'board' && (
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
              onPrevFrame={() => (freeMode ? stepFreeTo(stepSequenceCursor(freeCursor, -1, freeHist.length)) : setFrameIdx((i) => Math.max(0, i - 1)))}
              onNextFrame={() => (freeMode ? stepFreeTo(stepSequenceCursor(freeCursor, 1, freeHist.length)) : setFrameIdx((i) => Math.min(Math.max(0, replayFrames.length - 1), i + 1)))}
              onToggleFlip={() => setFlipped((f) => !f)}
              onToggleFreeMode={() => { setFreeMode((m) => (activeGame ? !m : true)); setSelectedSquare(null); }}
              onResetFreeBoard={handleResetFreeBoard}
              onSquareClick={handleSquareClick}
              onClearSelection={handleClearFreeSelection}
              onFreePieceDrop={handleFreePieceDrop}
            />
          )}

          {tab === 'puzzles' && (
            <ChessBlunderPuzzlesPanel
              puzzles={scopedPuzzles} scopedGames={scopedGames} getEngine={getEngine} onPuzzlesExtracted={handlePuzzlesExtracted}
              onUpdatePuzzle={handleUpdatePuzzle} onJumpToBoard={() => setTab('board')}
              onDeletePuzzle={async (id) => { await deleteChessPuzzle(id); setPuzzles(await loadChessPuzzles()); }}
              onResetPuzzles={async () => { await resetChessPuzzlesProgress(scopedPuzzles.map((p) => p.id)); setPuzzles(await loadChessPuzzles()); setStatusMsg('Reset puzzle progress back to Due now.'); }}
              onClearPuzzles={async () => { await clearChessPuzzles(); setPuzzles([]); setStatusMsg('Cleared all saved blunder puzzles.'); }}
            />
          )}

          {tab === 'pvp' && <ChessPvpPanel initialRoomCode={initialRoomCode} onAnalyzeCompletedMatch={handleAnalyzePvpMatch} />}
        </div>
      </div>
    </section>
  );
});

export default ChessWorkbenchPage;
