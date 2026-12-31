import {
  parseChessComGames,
  parseLichessNdjson,
  type ChessComRawGame,
} from './chessPgnParser.ts';
import type { ChessGameRecord } from './chessTypes.ts';

export const CHESS_IMPORT_DEPTH_OPTIONS = [50, 100, 250, 500] as const;
export type ChessImportDepth = (typeof CHESS_IMPORT_DEPTH_OPTIONS)[number];

export interface ChessComImportOptions {
  maxGames?: number;
  maxMonths?: number;
  monthOffset?: number;
}

export function resolveChessComMaxMonths(maxGames: number): number {
  if (maxGames <= 50) return 3;
  if (maxGames <= 100) return 6;
  if (maxGames <= 250) return 12;
  return 24;
}

export function extractSavedSyncUsernames(
  games: readonly ChessGameRecord[],
  source: 'chesscom' | 'lichess',
  maxCount = 6
): string[] {
  if (maxCount <= 0) return [];
  const buckets = new Map<string, { display: string; count: number; latestPlayedAt: number }>();

  for (const game of games) {
    if (game.source !== source) continue;
    const rawName = (game.userColor === 'white' ? game.whiteName : game.blackName).trim();
    if (!rawName) continue;
    const key = rawName.toLowerCase();
    const playedAt = typeof game.playedAt === 'number' && Number.isFinite(game.playedAt) ? game.playedAt : 0;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      if (playedAt > existing.latestPlayedAt) {
        existing.latestPlayedAt = playedAt;
      }
    } else {
      buckets.set(key, { display: rawName, count: 1, latestPlayedAt: playedAt });
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => b.count - a.count || b.latestPlayedAt - a.latestPlayedAt)
    .slice(0, maxCount)
    .map((entry) => entry.display);
}

export async function importFromChessCom(
  username: string,
  optionsOrMaxMonths: number | ChessComImportOptions = 2
): Promise<ChessGameRecord[]> {
  const cleanUser = username.trim();
  if (!cleanUser) {
    throw new Error('Enter a Chess.com username.');
  }

  const body =
    typeof optionsOrMaxMonths === 'number'
      ? {
          platform: 'chesscom',
          username: cleanUser,
          maxMonths: optionsOrMaxMonths,
        }
      : {
          platform: 'chesscom',
          username: cleanUser,
          maxGames: optionsOrMaxMonths.maxGames ?? 100,
          maxMonths:
            optionsOrMaxMonths.maxMonths ??
            resolveChessComMaxMonths(optionsOrMaxMonths.maxGames ?? 100),
          monthOffset: optionsOrMaxMonths.monthOffset ?? 0,
        };

  let response: Response;
  try {
    response = await fetch('/api/chess/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25_000),
    });
  } catch (err) {
    if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      throw new Error('Chess.com import timed out. Try a smaller fetch depth or retry.');
    }
    throw err;
  }

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    games?: ChessComRawGame[];
  };

  if (!response.ok) {
    throw new Error(payload.error || `Chess.com import failed (${response.status}).`);
  }

  return parseChessComGames(payload.games ?? [], cleanUser);
}

export async function importFromLichess(
  username: string,
  maxGames = 100,
  untilMs?: number
): Promise<ChessGameRecord[]> {
  const cleanUser = username.trim();
  if (!cleanUser) {
    throw new Error('Enter a Lichess username.');
  }

  const clamped = Math.max(1, Math.min(500, Math.trunc(maxGames)));
  const untilParam =
    typeof untilMs === 'number' && Number.isFinite(untilMs) && untilMs > 0
      ? `&until=${Math.trunc(untilMs)}`
      : '';
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(
    cleanUser
  )}?max=${clamped}&pgnInJson=true&clocks=true&evals=true&opening=true${untilParam}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/x-ndjson' },
      signal: AbortSignal.timeout(25_000),
    });
  } catch (err) {
    if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      throw new Error('Lichess import timed out. Try a smaller fetch depth or retry.');
    }
    throw err;
  }

  if (response.status === 404) {
    throw new Error(`Lichess user "${cleanUser}" not found.`);
  }
  if (response.status === 429) {
    throw new Error('Lichess rate limit reached. Please retry shortly.');
  }
  if (!response.ok) {
    throw new Error(`Lichess import failed (${response.status}).`);
  }

  const text = await response.text();
  return parseLichessNdjson(text, cleanUser);
}
