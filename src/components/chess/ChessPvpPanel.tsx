import { Chess, type Square } from 'chess.js';
import { Check, Copy, LogOut, RefreshCw, Sparkles, Swords, Users } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildChessInviteLink, ChessRealtimeChannel, convertMatchToChessGameRecord, createSparringMatch, extractChessRoomCodeFromInput, fetchSparringMatch, joinSparringMatch, listMySparringMatches, submitSparringMove, type ChessMatchResult, type ChessMatchRow, type ChessTimeControlId } from '../../utils/chess/chessPvpClient';
export { buildChessInviteLink };
import type { ChessGameRecord } from '../../utils/chess/chessTypes';
import { classifyChessMoveSound, playChessMoveSound } from '../../utils/chess/chessSoundEffects';
import { computeGameReplayFrames } from '../../utils/chess/chessPgnParser';
import { stepSequenceCursor } from '../../utils/sequenceHistory';
import type { ChessPromotionPiece } from '../../utils/chess/chessSelectionReducer';
import { useCloudAccountState } from '../../context/WorkbenchContext';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { savePendingChessRoom } from '../../utils/labRegistry';
import { readSupabaseSession } from '../../utils/storage/supabaseRestPrimitives';
import { ActionInputRow } from '../ui/ActionInputRow';
import { Button } from '../ui/Button';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ChessBoardSvg } from './ChessBoardSvg';

export interface ChessPvpPanelProps {
  initialRoomCode?: string | null;
  onAnalyzeCompletedMatch: (game: ChessGameRecord) => Promise<void> | void;
}

const TIME_CONTROLS: readonly { id: ChessTimeControlId; label: string }[] = [
  { id: 'rapid-10', label: 'Rapid 10m' },
  { id: 'classical-30', label: 'Classical 30m' },
  { id: 'correspondence', label: 'Correspondence' },
];

export const ChessPvpPanel = memo(function ChessPvpPanel({
  initialRoomCode = null,
  onAnalyzeCompletedMatch,
}: ChessPvpPanelProps) {
  const session = useMemo(() => readSupabaseSession(), []);
  const { signIn } = useCloudAccountState();
  const { isOffline } = useNetworkStatus();
  const myUid = session?.user.uid ?? null;
  const myDisplayName = session?.user.displayName || 'Learner';
  const [timeControl, setTimeControl] = useState<ChessTimeControlId>('rapid-10');
  const [joinCode, setJoinCode] = useState(() => initialRoomCode?.trim().toUpperCase() ?? '');
  const [matches, setMatches] = useState<ChessMatchRow[]>([]);
  const [activeMatch, setActiveMatch] = useState<ChessMatchRow | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [viewCursor, setViewCursor] = useState<number | null>(null);
  const [copiedState, setCopiedState] = useState<'none' | 'link' | 'code'>('none');
  const [isLive, setIsLive] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const channelRef = useRef<ChessRealtimeChannel | null>(null);
  const autoJoinedRef = useRef<string | null>(null);

  const refreshList = useCallback(async () => {
    if (!myUid) return;
    try { setMatches(await listMySparringMatches(10)); } catch { /* Non-fatal */ }
  }, [myUid]);

  useEffect(() => {
    if (!myUid) return;
    void refreshList();
  }, [myUid, refreshList]);

  useEffect(() => {
    const matchId = activeMatch?.id;
    const roomCode = activeMatch?.room_code;
    if (!myUid || !matchId || !roomCode) {
      channelRef.current?.disconnect();
      channelRef.current = null;
      return;
    }

    const channel = new ChessRealtimeChannel({
      roomCode,
      onConnectionChange: setIsLive,
      onRemoteUpdate: (remote) => {
        setActiveMatch((prev) => {
          if (!prev || prev.id !== remote.id) return prev;
          if (remote.move_count > prev.move_count || remote.status !== prev.status) {
            setSelectedSquare(null);
            return remote;
          }
          return prev;
        });
      },
    });
    channel.connect();
    channelRef.current = channel;

    const pollTimer = setInterval(async () => {
      try {
        const fresh = await fetchSparringMatch(matchId);
        if (fresh) {
          setActiveMatch((prev) => {
            if (!prev || prev.id !== fresh.id) return prev;
            if (fresh.move_count !== prev.move_count || fresh.status !== prev.status) {
              setSelectedSquare(null);
              return fresh;
            }
            return prev;
          });
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 3000);

    return () => {
      clearInterval(pollTimer);
      channel.disconnect();
      if (channelRef.current === channel) channelRef.current = null;
    };
  }, [myUid, activeMatch?.id, activeMatch?.room_code]);

  const chessInstance = useMemo(() => {
    const game = new Chess();
    if (activeMatch?.fen) { try { game.load(activeMatch.fen); } catch { /* Fallback */ } }
    return game;
  }, [activeMatch?.fen]);

  const myColor: 'w' | 'b' = activeMatch && myUid === activeMatch.black_uid ? 'b' : 'w';
  const isMyTurn = activeMatch?.status === 'active' && chessInstance.turn() === myColor;
  const matchFrames = useMemo(() => (activeMatch?.pgn ? computeGameReplayFrames(activeMatch.pgn) : []), [activeMatch?.pgn]);
  useEffect(() => { setViewCursor(null); }, [activeMatch?.id, activeMatch?.move_count]);
  const isReviewing = viewCursor !== null && viewCursor < matchFrames.length - 1;
  const viewFrame = isReviewing ? matchFrames[viewCursor] : null;
  const handleStepBack = useCallback(() => { if (matchFrames.length <= 1) return; setViewCursor((c) => stepSequenceCursor(c ?? matchFrames.length - 1, -1, matchFrames.length)); }, [matchFrames.length]);
  const handleStepForward = useCallback(() => { if (viewCursor === null) return; const next = stepSequenceCursor(viewCursor, 1, matchFrames.length); setViewCursor(next >= matchFrames.length - 1 ? null : next); }, [viewCursor, matchFrames.length]);

  const legalTargets = useMemo(() => {
    if (!isMyTurn || !selectedSquare) return [];
    try { return chessInstance.moves({ square: selectedSquare as Square, verbose: true }).map((m) => m.to); } catch { return []; }
  }, [chessInstance, isMyTurn, selectedSquare]);

  const handleCreateRoom = useCallback(async () => {
    setErrorMsg(null);
    setIsBusy(true);
    try {
      const created = await createSparringMatch(myDisplayName, timeControl);
      setActiveMatch(created);
      setSelectedSquare(null);
      void refreshList();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create sparring room.');
    } finally {
      setIsBusy(false);
    }
  }, [myDisplayName, timeControl, refreshList]);

  const handleJoinRoom = useCallback(async () => {
    const code = extractChessRoomCodeFromInput(joinCode);
    if (!code) {
      setErrorMsg('Enter a valid invite link or room code (4-12 letters/numbers).');
      return;
    }
    setErrorMsg(null);
    setIsBusy(true);
    try {
      const joined = await joinSparringMatch(code, myDisplayName);
      savePendingChessRoom(null);
      setActiveMatch(joined);
      setJoinCode('');
      setSelectedSquare(null);
      channelRef.current?.broadcastMatchUpdate(joined);
      void refreshList();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Room not found or already full.');
    } finally {
      setIsBusy(false);
    }
  }, [joinCode, myDisplayName, refreshList]);

  const executeMove = useCallback(
    async (from: string, to: string, promotion: ChessPromotionPiece = 'q'): Promise<boolean> => {
      if (!activeMatch || !isMyTurn) return false;
      const nextGame = new Chess(activeMatch.fen);
      if (activeMatch.pgn.trim()) {
        try {
          nextGame.loadPgn(activeMatch.pgn);
        } catch {
          // Keep FEN-loaded position
        }
      }
      try {
        const move = nextGame.move({ from: from as Square, to: to as Square, promotion });
        if (!move) return false;
        playChessMoveSound(classifyChessMoveSound({ san: move.san, captured: move.captured }));
        let status: ChessMatchRow['status'] = 'active';
        let result: ChessMatchResult | null = null;
        let termination: string | null = null;
        if (nextGame.isCheckmate()) {
          status = 'completed';
          result = myColor === 'w' ? '1-0' : '0-1';
          termination = 'checkmate';
        } else if (nextGame.isDraw()) {
          status = 'completed';
          result = '1/2-1/2';
          termination = nextGame.isStalemate() ? 'stalemate' : 'draw';
        }
        const optimistic: ChessMatchRow = {
          ...activeMatch,
          fen: nextGame.fen(),
          pgn: nextGame.pgn(),
          move_count: activeMatch.move_count + 1,
          status,
          result,
          termination,
        };
        const prev = activeMatch;
        setActiveMatch(optimistic);
        setSelectedSquare(null);
        try {
          const saved = await submitSparringMove(prev.id, prev.move_count, {
            fen: optimistic.fen,
            pgn: optimistic.pgn,
            move_count: optimistic.move_count,
            status: optimistic.status,
            result: optimistic.result,
            termination: optimistic.termination,
          });
          setActiveMatch(saved);
          channelRef.current?.broadcastMatchUpdate(saved);
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to save move.');
          const latest = await fetchSparringMatch(prev.id).catch(() => null);
          if (latest) setActiveMatch(latest);
        }
        return true;
      } catch {
        return false;
      }
    },
    [activeMatch, isMyTurn, myColor]
  );

  const handleClearSelection = useCallback(() => setSelectedSquare(null), []);
  const handlePieceDrop = useCallback((from: string, to: string, promotion: ChessPromotionPiece = 'q') => { void executeMove(from, to, promotion); }, [executeMove]);

  const handleSquareClick = useCallback(async (square: string) => {
    if (!activeMatch || !isMyTurn) return;
    if (selectedSquare && selectedSquare !== square && (await executeMove(selectedSquare, square))) return;
    const piece = chessInstance.get(square as Square);
    setSelectedSquare(piece && piece.color === myColor ? square : null);
  }, [activeMatch, chessInstance, isMyTurn, myColor, selectedSquare, executeMove]);

  const handleResignOrAbort = useCallback(async () => {
    if (!activeMatch) return;
    setErrorMsg(null);
    const isAbort = activeMatch.move_count === 0;
    const result: ChessMatchResult | null = isAbort ? null : myColor === 'w' ? '0-1' : '1-0';
    try {
      const updated = await submitSparringMove(activeMatch.id, activeMatch.move_count, { fen: activeMatch.fen, pgn: activeMatch.pgn, move_count: activeMatch.move_count, status: isAbort ? 'aborted' : 'completed', result, termination: isAbort ? 'aborted' : 'resignation' });
      setActiveMatch(updated);
      channelRef.current?.broadcastMatchUpdate(updated);
      void refreshList();
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : 'Could not update match.'); }
  }, [activeMatch, myColor, refreshList]);

  useEffect(() => {
    const code = initialRoomCode?.trim().toUpperCase();
    if (!myUid || !code || activeMatch?.room_code === code || autoJoinedRef.current === code) return;
    autoJoinedRef.current = code;
    setIsBusy(true);
    setErrorMsg(null);
    joinSparringMatch(code, myDisplayName)
      .then((joined) => { savePendingChessRoom(null); setActiveMatch(joined); setJoinCode(''); setSelectedSquare(null); channelRef.current?.broadcastMatchUpdate(joined); void refreshList(); })
      .catch((err) => setErrorMsg(err instanceof Error ? err.message : 'Room not found or already full.'))
      .finally(() => setIsBusy(false));
  }, [myUid, initialRoomCode, activeMatch?.room_code, myDisplayName, refreshList]);

  const handleCopyInvite = useCallback(async (kind: 'link' | 'code') => {
    if (!activeMatch) return;
    const text = kind === 'link' ? buildChessInviteLink(window.location.origin, activeMatch.room_code) : activeMatch.room_code;
    try { await navigator.clipboard.writeText(text); setCopiedState(kind); setTimeout(() => setCopiedState('none'), 1800); } catch { /* ignore */ }
  }, [activeMatch]);

  if (!myUid) {
    return (
      <SurfaceCard data-network-dependent="true" className="p-6 text-center space-y-2">
        <Users className="w-7 h-7 mx-auto text-ink-muted" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-ink-primary">Sign in to Spar with Friends</h3>
        {initialRoomCode ? (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-emerald-300 max-w-md mx-auto">
              You&apos;ve been invited to Chess Sparring Room{' '}
              <span className="font-mono font-semibold text-ink-primary">{initialRoomCode}</span>. Sign in to join immediately.
            </p>
            <Button variant="primary" size="sm" onClick={() => void signIn()}>Sign in to Join Room</Button>
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-ink-muted max-w-md mx-auto">
            Friend & study-group sparring rooms use your existing Cloud Sync account for private invite links and live Realtime sync—no separate chess login required.
          </p>
        )}
      </SurfaceCard>
    );
  }

  if (activeMatch) {
    const isCompleted = activeMatch.status === 'completed' || activeMatch.status === 'aborted';
    const opponentName = myColor === 'w' ? activeMatch.black_name ?? 'Waiting for opponent…' : activeMatch.white_name;

    return (
      <div data-network-dependent="true" className="grid grid-cols-1 md:grid-cols-[minmax(0,360px)_1fr] gap-4 items-start">
        <div className="space-y-2">
          <ChessBoardSvg
            fen={viewFrame ? viewFrame.fen : activeMatch.fen}
            flipped={myColor === 'b'}
            lastMove={viewFrame && viewFrame.from && viewFrame.to ? { from: viewFrame.from, to: viewFrame.to } : null}
            selectedSquare={isReviewing ? null : selectedSquare}
            legalTargets={isReviewing ? [] : legalTargets}
            interactiveColor={myColor}
            onSquareClick={!isReviewing && isMyTurn && activeMatch.status === 'active' ? handleSquareClick : undefined}
            onPieceDrop={!isReviewing && isMyTurn && activeMatch.status === 'active' ? handlePieceDrop : undefined}
            onClearSelection={handleClearSelection}
            onStepBack={handleStepBack}
            onStepForward={handleStepForward}
          />
          <div className="flex items-center justify-between text-xs text-ink-muted px-1">
            <span>
              Room <span className="font-mono text-ink-primary">{activeMatch.room_code}</span>
            </span>
            <span className={isLive ? 'text-emerald-400' : 'text-ink-muted'}>
              {isLive ? '● Live sync' : '○ Polling (3s)'}
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <SurfaceCard className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs text-ink-muted">Opponent</div>
                <div className="text-sm font-semibold text-ink-primary truncate">
                  {opponentName}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button variant="primary" size="sm" onClick={() => void handleCopyInvite('link')}>
                  {copiedState === 'link' ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{copiedState === 'link' ? 'Invite link copied!' : 'Copy Invite Link'}</span>
                </Button>
                <Button variant="secondary" size="sm" onClick={() => void handleCopyInvite('code')}>
                  {copiedState === 'code' ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{copiedState === 'code' ? 'Copied' : 'Copy Code'}</span>
                </Button>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {errorMsg}
              </div>
            )}

            {activeMatch.status === 'waiting' && (
              <div className="rounded-lg border border-subtle bg-surface-canvas px-3 py-2.5 text-xs text-ink-secondary leading-relaxed">
                Share invite code{' '}
                <span className="font-mono font-semibold text-ink-primary">
                  {activeMatch.room_code}
                </span>{' '}
                with a friend or study-group member to start the match.
              </div>
            )}

            {activeMatch.status === 'active' && (
              <div className="rounded-lg border border-subtle bg-surface-canvas px-3 py-2 text-xs text-ink-primary">
                {isMyTurn ? 'Your turn to move.' : `Waiting for ${opponentName}…`}
              </div>
            )}

            {isCompleted && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 space-y-2">
                <div className="text-xs font-semibold text-emerald-300">
                  Match finished: {activeMatch.result ?? 'Aborted'} ({activeMatch.termination ?? activeMatch.status})
                </div>
                <Button variant="primary" size="sm" onClick={() => void onAnalyzeCompletedMatch(convertMatchToChessGameRecord(activeMatch, myUid))}>
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Analyze with Lozza + Gemma</span>
                </Button>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {!isCompleted && (
                <Button variant="ghost" size="sm" onClick={handleResignOrAbort}>
                  {activeMatch.move_count === 0 ? 'Abort Room' : 'Resign'}
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setActiveMatch(null);
                  setSelectedSquare(null);
                  void refreshList();
                }}
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to Lobby</span>
              </Button>
            </div>
          </SurfaceCard>
        </div>
      </div>
    );
  }

  return (
    <div data-network-dependent="true" className="space-y-4">
      {isOffline && <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">Offline — Spar (PvP) requires an internet connection.</div>}
      {isBusy && initialRoomCode && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-300">
          Joining room <span className="font-mono font-semibold">{initialRoomCode}</span>...
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <SurfaceCard className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
            <h3 className="text-xs font-semibold text-ink-primary">Create Sparring Room</h3>
          </div>
          <select
            value={timeControl}
            onChange={(e) => setTimeControl(e.target.value as ChessTimeControlId)}
            className="w-full rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-xs text-ink-primary"
          >
            {TIME_CONTROLS.map((tc) => (
              <option key={tc.id} value={tc.id}>
                {tc.label}
              </option>
            ))}
          </select>
          <Button variant="primary" size="sm" disabled={isBusy || isOffline} onClick={handleCreateRoom}>
            Create Room
          </Button>
        </SurfaceCard>

        <SurfaceCard className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
            <h3 className="text-xs font-semibold text-ink-primary">Join by Invite Link</h3>
          </div>
          <ActionInputRow
            value={joinCode}
            onChange={setJoinCode}
            onSubmit={handleJoinRoom}
            placeholder="Paste invite link or room code"
            submitLabel="Join Room"
            disabled={isBusy || isOffline}
            inputAriaLabel="Invite link or room code"
          />
        </SurfaceCard>
      </div>

      {matches.length > 0 && (
        <SurfaceCard className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-subtle px-4 py-2">
            <span className="text-xs font-semibold text-ink-muted">Recent Sparring Matches</span>
            <Button variant="ghost" size="sm" onClick={refreshList}>
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
          </div>
          <ul className="divide-y divide-subtle max-h-56 overflow-y-auto">
            {matches.map((m) => (
              <li
                key={m.id}
                onClick={() => setActiveMatch(m)}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-surface-elevated/40 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-medium text-ink-primary truncate">
                    {m.white_name} vs. {m.black_name ?? 'Waiting…'}
                  </div>
                  <div className="text-ink-muted font-mono">
                    {m.room_code} · {m.move_count} plies · {m.time_control}
                  </div>
                </div>
                <span className="shrink-0 rounded bg-surface-elevated px-2 py-0.5 text-[11px] uppercase text-ink-secondary">
                  {m.result ?? m.status}
                </span>
              </li>
            ))}
          </ul>
        </SurfaceCard>
      )}
    </div>
  );
});
