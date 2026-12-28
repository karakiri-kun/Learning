import { Chess } from 'chess.js';
import {
  resolveSupabaseEnvConfig,
  supabaseRestFetch,
} from '../storage/supabaseRestPrimitives.ts';
import type { ChessGameRecord, ChessResult, ChessTerminationKind } from './chessTypes.ts';

export type ChessTimeControlId = 'rapid-10' | 'classical-30' | 'correspondence';
export type ChessMatchStatus = 'waiting' | 'active' | 'completed' | 'aborted';
export type ChessMatchResult = '1-0' | '0-1' | '1/2-1/2';

export interface ChessMatchRow {
  readonly id: string;
  readonly room_code: string;
  readonly white_uid: string;
  readonly black_uid: string | null;
  readonly white_name: string;
  readonly black_name: string | null;
  readonly time_control: ChessTimeControlId;
  readonly fen: string;
  readonly pgn: string;
  readonly move_count: number;
  readonly status: ChessMatchStatus;
  readonly result: ChessMatchResult | null;
  readonly termination: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface ChessMatchMovePatch {
  readonly fen: string;
  readonly pgn: string;
  readonly move_count: number;
  readonly status: ChessMatchStatus;
  readonly result?: ChessMatchResult | null;
  readonly termination?: string | null;
}

export interface PhoenixFrame {
  readonly topic: string;
  readonly event: string;
  readonly payload: Record<string, unknown>;
  readonly ref: string;
}

export function buildChessInviteLink(origin: string, roomCode: string): string {
  return `${origin.replace(/\/+$/, '')}/labs/chess?room=${encodeURIComponent(roomCode.trim().toUpperCase())}`;
}

export function extractChessRoomCodeFromInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/room=/i.test(trimmed)) {
    const match = /[?&]room=([A-Za-z0-9]{4,12})(?:$|[&#])/i.exec(trimmed);
    return match?.[1] ? match[1].toUpperCase() : null;
  }
  if (/^[A-Za-z0-9]{4,12}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return null;
}

export function buildPhoenixJoinMessage(roomCode: string, ref = '1'): PhoenixFrame {
  return {
    topic: `realtime:chess-room:${roomCode.trim().toUpperCase()}`,
    event: 'phx_join',
    payload: {
      config: {
        broadcast: { self: false },
      },
    },
    ref,
  };
}

export function buildPhoenixBroadcastMessage(
  roomCode: string,
  payload: ChessMatchRow,
  ref = '2'
): PhoenixFrame {
  return {
    topic: `realtime:chess-room:${roomCode.trim().toUpperCase()}`,
    event: 'broadcast',
    payload: {
      type: 'broadcast',
      event: 'match_update',
      payload,
    },
    ref,
  };
}

export function parsePhoenixBroadcastPayload(raw: string): ChessMatchRow | null {
  try {
    const frame = JSON.parse(raw) as Partial<PhoenixFrame>;
    if (frame?.event !== 'broadcast' || !frame.payload || typeof frame.payload !== 'object') {
      return null;
    }
    const inner = frame.payload as { event?: unknown; payload?: unknown };
    if (inner.event !== 'match_update' || !inner.payload || typeof inner.payload !== 'object') {
      return null;
    }
    const candidate = inner.payload as Partial<ChessMatchRow>;
    if (
      typeof candidate.id !== 'string' ||
      typeof candidate.room_code !== 'string' ||
      typeof candidate.fen !== 'string' ||
      typeof candidate.move_count !== 'number'
    ) {
      return null;
    }
    return candidate as ChessMatchRow;
  } catch {
    return null;
  }
}

export async function createSparringMatch(
  displayName: string,
  timeControl: ChessTimeControlId
): Promise<ChessMatchRow> {
  const row = await supabaseRestFetch<ChessMatchRow>({
    path: 'rpc/create_chess_match',
    method: 'POST',
    body: {
      p_display_name: displayName.trim() || 'White',
      p_time_control: timeControl,
    },
    requireAuth: true,
  });
  if (!row?.id) throw new Error('Failed to create sparring room.');
  return row;
}

export async function joinSparringMatch(
  roomCode: string,
  displayName: string
): Promise<ChessMatchRow> {
  const normalized = roomCode.trim().toUpperCase();
  const row = await supabaseRestFetch<ChessMatchRow>({
    path: 'rpc/join_chess_match',
    method: 'POST',
    body: {
      p_room_code: normalized,
      p_display_name: displayName.trim() || 'Black',
    },
    requireAuth: true,
  });
  if (!row?.id) throw new Error('Room not found or already full.');
  return row;
}

export async function fetchSparringMatch(matchId: string): Promise<ChessMatchRow | null> {
  const rows = await supabaseRestFetch<ChessMatchRow[]>({
    path: `chess_matches?id=eq.${encodeURIComponent(matchId)}&select=*`,
    method: 'GET',
    requireAuth: true,
  });
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

export async function listMySparringMatches(limit = 10): Promise<ChessMatchRow[]> {
  const rows = await supabaseRestFetch<ChessMatchRow[]>({
    path: `chess_matches?status=neq.aborted&select=*&order=updated_at.desc&limit=${Math.max(1, Math.min(50, limit))}`,
    method: 'GET',
    requireAuth: true,
  });
  return Array.isArray(rows)
    ? rows.filter((m) => m.status !== 'aborted' && !(m.status === 'completed' && m.move_count === 0))
    : [];
}

export async function submitSparringMove(
  matchId: string,
  expectedPrevMoveCount: number,
  patch: ChessMatchMovePatch
): Promise<ChessMatchRow> {
  const rows = await supabaseRestFetch<ChessMatchRow[]>({
    path: `chess_matches?id=eq.${encodeURIComponent(matchId)}&move_count=eq.${expectedPrevMoveCount}&select=*`,
    method: 'PATCH',
    prefer: 'return=representation',
    body: {
      fen: patch.fen,
      pgn: patch.pgn,
      move_count: patch.move_count,
      status: patch.status,
      result: patch.result ?? null,
      termination: patch.termination ?? null,
      updated_at: new Date().toISOString(),
    },
    requireAuth: true,
  });
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Board changed on server. Syncing latest position…');
  }
  return rows[0];
}

export class ChessRealtimeChannel {
  private ws: WebSocket | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private refCounter = 1;
  private readonly roomCode: string;
  private readonly onRemoteUpdate: (match: ChessMatchRow) => void;
  private readonly onConnectionChange?: (connected: boolean) => void;

  constructor(options: {
    readonly roomCode: string;
    readonly onRemoteUpdate: (match: ChessMatchRow) => void;
    readonly onConnectionChange?: (connected: boolean) => void;
  }) {
    this.roomCode = options.roomCode.trim().toUpperCase();
    this.onRemoteUpdate = options.onRemoteUpdate;
    this.onConnectionChange = options.onConnectionChange;
  }

  connect(): void {
    this.disconnect();
    const cfg = resolveSupabaseEnvConfig();
    if (!cfg || typeof WebSocket === 'undefined') return;
    const wsBase = cfg.url.replace(/^http/i, 'ws');
    const url = `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(cfg.anonKey)}&vsn=1.0.0`;
    try {
      const socket = new WebSocket(url);
      this.ws = socket;
      socket.onopen = () => {
        if (this.ws !== socket) return;
        this.onConnectionChange?.(true);
        const joinFrame = buildPhoenixJoinMessage(this.roomCode, String(this.refCounter++));
        socket.send(JSON.stringify(joinFrame));
        this.heartbeatTimer = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(
              JSON.stringify({
                topic: 'phoenix',
                event: 'heartbeat',
                payload: {},
                ref: String(this.refCounter++),
              })
            );
          }
        }, 30_000);
      };
      socket.onmessage = (event) => {
        if (typeof event.data !== 'string') return;
        const match = parsePhoenixBroadcastPayload(event.data);
        if (match) this.onRemoteUpdate(match);
      };
      socket.onclose = () => {
        if (this.ws === socket) this.onConnectionChange?.(false);
      };
      socket.onerror = () => {
        if (this.ws === socket) this.onConnectionChange?.(false);
      };
    } catch {
      this.onConnectionChange?.(false);
    }
  }

  broadcastMatchUpdate(match: ChessMatchRow): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const frame = buildPhoenixBroadcastMessage(this.roomCode, match, String(this.refCounter++));
    try {
      this.ws.send(JSON.stringify(frame));
    } catch {
      // Fallback 3s poll guarantees consistency
    }
  }

  disconnect(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      try {
        socket.close();
      } catch {
        // Ignore close errors
      }
    }
    this.onConnectionChange?.(false);
  }
}

function mapTerminationKind(raw: string | null): ChessTerminationKind {
  const lower = (raw ?? '').toLowerCase();
  if (lower.includes('checkmate') || lower.includes('mate')) return 'checkmate';
  if (lower.includes('resign')) return 'resignation';
  if (lower.includes('time')) return 'timeout';
  if (lower.includes('draw') || lower.includes('stalemate')) return 'draw';
  return 'other';
}

export function convertMatchToChessGameRecord(
  match: ChessMatchRow,
  myUid: string
): ChessGameRecord {
  const userColor = match.white_uid === myUid ? 'white' : 'black';
  const pgnResult = match.result ?? '*';
  let result: ChessResult = 'draw';
  if (pgnResult === '1-0') result = userColor === 'white' ? 'win' : 'loss';
  else if (pgnResult === '0-1') result = userColor === 'black' ? 'win' : 'loss';

  let sans: string[] = [];
  if (match.pgn.trim()) {
    try {
      const chess = new Chess();
      chess.loadPgn(match.pgn);
      sans = chess.history();
    } catch {
      sans = [];
    }
  }

  const playedAtMs = Date.parse(match.updated_at || match.created_at) || Date.now();
  const dateObj = new Date(playedAtMs);
  const dateLabel = `${dateObj.getUTCFullYear()}.${String(dateObj.getUTCMonth() + 1).padStart(2, '0')}.${String(dateObj.getUTCDate()).padStart(2, '0')}`;
  const terminationRaw = match.termination ?? (match.status === 'aborted' ? 'aborted' : 'sparring');

  return {
    id: `pvp:${match.id}`,
    source: 'pgn',
    playedAt: Math.floor(playedAtMs / 1000),
    dateLabel,
    timeControl: match.time_control,
    timeClass: match.time_control,
    rated: false,
    userColor,
    whiteName: match.white_name || 'White',
    blackName: match.black_name || 'Black',
    result,
    pgnResult,
    eco: 'PVP',
    openingName: `Sparring Room ${match.room_code}`,
    terminationRaw,
    terminationKind: mapTerminationKind(terminationRaw),
    moveCount: match.move_count || sans.length,
    sans,
    clocksSec: [],
    evalsCp: [],
    lowClockHit: false,
    pgn: match.pgn,
  };
}
