import {
  parseChessComGames,
  parseLichessNdjson,
  type ChessComRawGame,
} from './chessPgnParser.ts';
import type { ChessGameRecord } from './chessTypes.ts';

export async function importFromChessCom(
  username: string,
  maxMonths = 2
): Promise<ChessGameRecord[]> {
  const cleanUser = username.trim();
  if (!cleanUser) {
    throw new Error('Enter a Chess.com username.');
  }

  const response = await fetch('/api/chess/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      platform: 'chesscom',
      username: cleanUser,
      maxMonths,
    }),
  });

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
  maxGames = 50
): Promise<ChessGameRecord[]> {
  const cleanUser = username.trim();
  if (!cleanUser) {
    throw new Error('Enter a Lichess username.');
  }

  const clamped = Math.max(1, Math.min(200, Math.trunc(maxGames)));
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(
    cleanUser
  )}?max=${clamped}&pgnInJson=true&clocks=true&evals=true&opening=true`;

  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/x-ndjson' },
  });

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
