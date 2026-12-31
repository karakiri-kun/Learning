import { Chess } from 'chess.js';
import { applyCanonicalOpeningTokens } from './chessOpeningCanonicalMap.ts';
import type {
  ChessColor,
  ChessGameRecord,
  ChessImportSource,
  ChessReplayFrame,
  ChessResult,
  ChessTerminationKind,
} from './chessTypes.ts';

export interface ChessComRawGame {
  url?: string;
  pgn?: string;
  time_control?: string;
  time_class?: string;
  end_time?: number;
  rated?: boolean;
  white?: { username?: string; rating?: number; result?: string };
  black?: { username?: string; rating?: number; result?: string };
}

interface LichessRawGame {
  id?: string;
  rated?: boolean;
  speed?: string;
  perf?: string;
  lastMoveAt?: number;
  createdAt?: number;
  status?: string;
  winner?: 'white' | 'black';
  players?: {
    white?: { user?: { name?: string }; rating?: number };
    black?: { user?: { name?: string }; rating?: number };
  };
  opening?: { eco?: string; name?: string };
  clock?: { initial?: number; increment?: number };
  pgn?: string;
}

const CLK_RE = /\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/;
const EVAL_RE = /\[%eval\s+(#?[+-]?\d+(?:\.\d+)?)\]/;

export function parseClockToSeconds(comment: string): number | undefined {
  const match = CLK_RE.exec(comment);
  if (!match) return undefined;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds)) {
    return undefined;
  }
  return Math.round(hours * 3600 + minutes * 60 + seconds);
}

export function parseEvalToCp(comment: string): number | null {
  const match = EVAL_RE.exec(comment);
  if (!match) return null;
  const raw = match[1];
  if (raw.startsWith('#')) {
    const mateIn = Number(raw.slice(1));
    if (!Number.isFinite(mateIn)) return null;
    return mateIn >= 0 ? 10000 - Math.min(999, Math.abs(mateIn)) : -10000 + Math.min(999, Math.abs(mateIn));
  }
  const pawns = Number(raw);
  return Number.isFinite(pawns) ? Math.round(pawns * 100) : null;
}

export function classifyTermination(raw: string): ChessTerminationKind {
  const lower = raw.toLowerCase();
  if (lower.includes('checkmate') || lower.includes('mate')) return 'checkmate';
  if (lower.includes('resign') || lower.includes('abandoned')) return 'resignation';
  if (lower.includes('time') || lower.includes('outoftime') || lower.includes('flag')) return 'timeout';
  if (
    lower.includes('draw') ||
    lower.includes('stalemate') ||
    lower.includes('repetition') ||
    lower.includes('insufficient') ||
    lower.includes('agreement') ||
    lower.includes('50-move')
  ) {
    return 'draw';
  }
  return 'other';
}

function resolveResultForColor(
  pgnResult: '1-0' | '0-1' | '1/2-1/2' | '*',
  userColor: ChessColor
): ChessResult {
  if (pgnResult === '1/2-1/2' || pgnResult === '*') return 'draw';
  const whiteWon = pgnResult === '1-0';
  if (userColor === 'white') return whiteWon ? 'win' : 'loss';
  return whiteWon ? 'loss' : 'win';
}

function normalizePgnResult(value: string | undefined): '1-0' | '0-1' | '1/2-1/2' | '*' {
  if (value === '1-0' || value === '0-1' || value === '1/2-1/2') return value;
  return '*';
}

export function normalizeOpeningText(raw: string): string {
  if (!raw) return '';
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  let base = decoded
    .replace(/&#39;|&#x27;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();

  // Normalize space-separated `with <N> <SAN>` (e.g. from Chess.com ECOUrl slugs)
  // into `with <N>.<SAN>` so it can be preserved as a variation name.
  base = base.replace(/\bwith\s+(\d+)\s+([A-Za-z0-9+#=O-]+)/i, 'with $1.$2');

  // Preserve a single `with <N>.<SAN>` / `with <N>...<SAN>` variation specifier
  // while stripping any extra trailing move sequence after it.
  const WITH_MOVE_RE = /^(.*?\bwith\s+\d+\.{1,3}[A-Za-z0-9+#=O-]+)(?:\s+.*)?$/i;
  const withMoveMatch = WITH_MOVE_RE.exec(base);
  if (withMoveMatch) {
    base = withMoveMatch[1].trim();
  } else {
    // Strip trailing unintroduced move-number clauses (dotted like `1.e4`, `3...g6`
    // or space-separated) and any trailing dangling connectors/prepositions or
    // punctuation left behind.
    const TRAILING_MOVE_CLAUSE_RE =
      /\s+\d+(?:\.{1,3}|\s+)[A-Za-z0-9+#=O-]+(?:\s+.*)?$/;
    const TRAILING_CONNECTOR_RE =
      /\s+(?:with|against|vs\.?|and|or|in|on|of|for|to|by|from|after|before)\s*$/i;
    const TRAILING_PUNCT_RE = /[\s:–—/-]+$/;

    let prev = '';
    while (base !== prev) {
      prev = base;
      base = base
        .replace(TRAILING_MOVE_CLAUSE_RE, '')
        .replace(TRAILING_CONNECTOR_RE, '')
        .replace(TRAILING_PUNCT_RE, '')
        .trim();
    }
  }

  return applyCanonicalOpeningTokens(base).replace(/\s+/g, ' ').trim();
}

function extractOpeningFromEcoUrl(ecoUrl: string | undefined): string {
  if (!ecoUrl) return '';
  const tail = ecoUrl.split('/').pop() ?? '';
  return normalizeOpeningText(tail.replace(/-/g, ' '));
}

const ECO_URL_HEADER_RE = /\[ECOUrl\s+"([^"]+)"\]/i;

export function resolveChessGameOpeningName(
  game: Pick<ChessGameRecord, 'openingName' | 'pgn'>
): string {
  const ecoUrlMatch = game.pgn ? ECO_URL_HEADER_RE.exec(game.pgn) : null;
  if (ecoUrlMatch) {
    const fromEcoUrl = extractOpeningFromEcoUrl(ecoUrlMatch[1]);
    if (fromEcoUrl) return fromEcoUrl;
  }
  return normalizeOpeningText(game.openingName);
}

function buildGameId(source: ChessImportSource, url: string | undefined, white: string, black: string, date: string, moveCount: number): string {
  if (url) return `${source}:${url}`;
  return `${source}:${date}:${white.toLowerCase()}-vs-${black.toLowerCase()}:${moveCount}`;
}

function extractSinglePgnRecord(
  pgnText: string,
  source: ChessImportSource,
  username?: string,
  overrides?: Partial<ChessGameRecord>
): ChessGameRecord | null {
  const trimmed = pgnText.trim();
  if (!trimmed) return null;

  const chess = new Chess();
  try {
    chess.loadPgn(trimmed);
  } catch {
    return null;
  }

  const headers = chess.getHeaders();
  const history = chess.history();
  const commentsByFen = new Map<string, string>();
  for (const entry of chess.getComments()) {
    commentsByFen.set(entry.fen, entry.comment);
  }

  const replay = new Chess();
  const clocksSec: number[] = [];
  const evalsCp: (number | null)[] = [];
  for (const san of history) {
    try {
      replay.move(san);
      const comment = commentsByFen.get(replay.fen()) ?? '';
      const clk = parseClockToSeconds(comment);
      if (clk !== undefined) clocksSec.push(clk);
      evalsCp.push(parseEvalToCp(comment));
    } catch {
      break;
    }
  }

  const whiteName = overrides?.whiteName || headers.White || 'White';
  const blackName = overrides?.blackName || headers.Black || 'Black';
  const lowerUser = username?.trim().toLowerCase();
  const userColor: ChessColor =
    overrides?.userColor ??
    (lowerUser && blackName.toLowerCase() === lowerUser ? 'black' : 'white');

  const pgnResult = overrides?.pgnResult ?? normalizePgnResult(headers.Result);
  const terminationRaw = overrides?.terminationRaw || headers.Termination || '';
  const dateLabel = overrides?.dateLabel || headers.Date || 'Unknown';
  const eco = overrides?.eco || headers.ECO || '—';
  const openingName =
    overrides?.openingName ||
    headers.Opening ||
    extractOpeningFromEcoUrl(headers.ECOUrl) ||
    'Unknown Opening';

  const whiteRatingRaw = overrides?.whiteRating ?? (headers.WhiteElo ? Number(headers.WhiteElo) : undefined);
  const blackRatingRaw = overrides?.blackRating ?? (headers.BlackElo ? Number(headers.BlackElo) : undefined);
  const lowClockHit = clocksSec.some((c) => c < 30);

  return {
    id:
      overrides?.id ||
      buildGameId(source, overrides?.url || headers.Link, whiteName, blackName, dateLabel, history.length),
    source,
    url: overrides?.url || headers.Link,
    playedAt: overrides?.playedAt ?? Math.floor(Date.now() / 1000),
    dateLabel,
    timeControl: overrides?.timeControl || headers.TimeControl,
    timeClass: overrides?.timeClass,
    rated: overrides?.rated,
    userColor,
    whiteName,
    whiteRating: Number.isFinite(whiteRatingRaw) ? whiteRatingRaw : undefined,
    blackName,
    blackRating: Number.isFinite(blackRatingRaw) ? blackRatingRaw : undefined,
    result: overrides?.result ?? resolveResultForColor(pgnResult, userColor),
    pgnResult,
    eco,
    openingName,
    terminationRaw,
    terminationKind: overrides?.terminationKind ?? classifyTermination(terminationRaw),
    moveCount: Math.ceil(history.length / 2),
    sans: history,
    clocksSec,
    evalsCp,
    lowClockHit,
    pgn: trimmed,
  };
}

export function parseChessComGames(
  rawGames: readonly ChessComRawGame[],
  username: string
): ChessGameRecord[] {
  const lowerUser = username.trim().toLowerCase();
  const records: ChessGameRecord[] = [];

  for (const raw of rawGames) {
    if (!raw.pgn) continue;
    const whiteName = raw.white?.username ?? 'White';
    const blackName = raw.black?.username ?? 'Black';
    const userColor: ChessColor =
      blackName.toLowerCase() === lowerUser ? 'black' : 'white';
    const userResultRaw = (userColor === 'white' ? raw.white?.result : raw.black?.result) ?? '';

    let result: ChessResult | undefined;
    if (userResultRaw === 'win') result = 'win';
    else if (
      ['checkmated', 'timeout', 'resigned', 'abandoned', 'lose', 'kingofthehill', 'threecheck', 'bughousepartnerlose'].includes(
        userResultRaw
      )
    ) {
      result = 'loss';
    } else if (
      ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(
        userResultRaw
      )
    ) {
      result = 'draw';
    }

    const playedAt = typeof raw.end_time === 'number' ? raw.end_time : Math.floor(Date.now() / 1000);
    const dateObj = new Date(playedAt * 1000);
    const dateLabel = `${dateObj.getUTCFullYear()}.${String(dateObj.getUTCMonth() + 1).padStart(2, '0')}.${String(dateObj.getUTCDate()).padStart(2, '0')}`;

    const parsed = extractSinglePgnRecord(raw.pgn, 'chesscom', username, {
      id: raw.url ? `chesscom:${raw.url}` : undefined,
      url: raw.url,
      playedAt,
      dateLabel,
      timeControl: raw.time_control,
      timeClass: raw.time_class,
      rated: raw.rated,
      userColor,
      whiteName,
      whiteRating: raw.white?.rating,
      blackName,
      blackRating: raw.black?.rating,
      result,
      terminationRaw: userResultRaw,
      terminationKind: userResultRaw ? classifyTermination(userResultRaw) : undefined,
    });
    if (parsed) records.push(parsed);
  }

  return records;
}

export function parseLichessNdjson(
  ndjsonText: string,
  username: string
): ChessGameRecord[] {
  const lowerUser = username.trim().toLowerCase();
  const records: ChessGameRecord[] = [];

  for (const line of ndjsonText.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let raw: LichessRawGame;
    try {
      raw = JSON.parse(trimmed) as LichessRawGame;
    } catch {
      continue;
    }
    if (!raw.pgn) continue;

    const whiteName = raw.players?.white?.user?.name ?? 'White';
    const blackName = raw.players?.black?.user?.name ?? 'Black';
    const userColor: ChessColor =
      blackName.toLowerCase() === lowerUser ? 'black' : 'white';
    const playedAtMs = raw.lastMoveAt ?? raw.createdAt ?? Date.now();
    const playedAt = Math.floor(playedAtMs / 1000);
    const dateObj = new Date(playedAtMs);
    const dateLabel = `${dateObj.getUTCFullYear()}.${String(dateObj.getUTCMonth() + 1).padStart(2, '0')}.${String(dateObj.getUTCDate()).padStart(2, '0')}`;

    let result: ChessResult | undefined;
    if (!raw.winner) result = 'draw';
    else result = raw.winner === userColor ? 'win' : 'loss';

    const url = raw.id ? `https://lichess.org/${raw.id}` : undefined;
    const parsed = extractSinglePgnRecord(raw.pgn, 'lichess', username, {
      id: raw.id ? `lichess:${raw.id}` : undefined,
      url,
      playedAt,
      dateLabel,
      timeControl: raw.clock ? `${raw.clock.initial ?? 0}+${raw.clock.increment ?? 0}` : undefined,
      timeClass: raw.speed ?? raw.perf,
      rated: raw.rated,
      userColor,
      whiteName,
      whiteRating: raw.players?.white?.rating,
      blackName,
      blackRating: raw.players?.black?.rating,
      result,
      eco: raw.opening?.eco,
      openingName: raw.opening?.name,
      terminationRaw: raw.status ?? '',
      terminationKind: raw.status ? classifyTermination(raw.status) : undefined,
    });
    if (parsed) records.push(parsed);
  }

  return records;
}

export function splitMultiGamePgn(pgnText: string): string[] {
  const normalized = pgnText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  return normalized
    .split(/\n{2,}(?=\[Event\s+")/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
}

export function parseRawPgnBatch(
  pgnText: string,
  username?: string
): ChessGameRecord[] {
  const chunks = splitMultiGamePgn(pgnText);
  const records: ChessGameRecord[] = [];
  for (const chunk of chunks) {
    const parsed = extractSinglePgnRecord(chunk, 'pgn', username);
    if (parsed) records.push(parsed);
  }
  return records;
}

export function computeGameReplayFrames(pgnText: string): ChessReplayFrame[] {
  const chess = new Chess();
  const initialFen = chess.fen();
  const frames: ChessReplayFrame[] = [
    { fen: initialFen, san: null, from: null, to: null, moveNumber: 0, color: null },
  ];

  const source = new Chess();
  try {
    source.loadPgn(pgnText.trim());
  } catch {
    return frames;
  }

  const commentsByFen = new Map<string, string>();
  for (const entry of source.getComments()) {
    commentsByFen.set(entry.fen, entry.comment);
  }

  const verboseMoves = source.history({ verbose: true });
  for (let i = 0; i < verboseMoves.length; i += 1) {
    const move = verboseMoves[i];
    chess.move(move);
    const fen = chess.fen();
    const comment = commentsByFen.get(fen) ?? '';
    frames.push({
      fen,
      san: move.san,
      from: move.from,
      to: move.to,
      moveNumber: Math.floor(i / 2) + 1,
      color: move.color,
      clockSec: parseClockToSeconds(comment),
    });
  }

  return frames;
}
