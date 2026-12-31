import { jsonResponse, type FetchLike } from './types.ts';

const CHESSCOM_USER_AGENT =
  'MasteryWorkbench/2.19 (https://github.com/karakiri-kun/Learning)';
const USERNAME_RE = /^[a-zA-Z0-9_-]{2,40}$/;

export interface ChessImportRequestBody {
  platform?: unknown;
  username?: unknown;
  maxMonths?: unknown;
  maxGames?: unknown;
  monthOffset?: unknown;
}

export interface ChessComRawPlayer {
  username?: string;
  rating?: number;
  result?: string;
}

export interface ChessComRawGame {
  url?: string;
  pgn?: string;
  time_control?: string;
  time_class?: string;
  end_time?: number;
  rated?: boolean;
  white?: ChessComRawPlayer;
  black?: ChessComRawPlayer;
}

function clampMaxMonths(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return 3;
  return Math.max(1, Math.min(24, Math.trunc(num)));
}

function clampMaxGames(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return 100;
  return Math.max(1, Math.min(500, Math.trunc(num)));
}

function clampMonthOffset(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(120, Math.trunc(num)));
}

function sanitizeGame(raw: ChessComRawGame): ChessComRawGame {
  return {
    url: typeof raw.url === 'string' ? raw.url : undefined,
    pgn: typeof raw.pgn === 'string' ? raw.pgn : undefined,
    time_control: typeof raw.time_control === 'string' ? raw.time_control : undefined,
    time_class: typeof raw.time_class === 'string' ? raw.time_class : undefined,
    end_time: typeof raw.end_time === 'number' ? raw.end_time : undefined,
    rated: typeof raw.rated === 'boolean' ? raw.rated : undefined,
    white: raw.white
      ? {
          username: typeof raw.white.username === 'string' ? raw.white.username : undefined,
          rating: typeof raw.white.rating === 'number' ? raw.white.rating : undefined,
          result: typeof raw.white.result === 'string' ? raw.white.result : undefined,
        }
      : undefined,
    black: raw.black
      ? {
          username: typeof raw.black.username === 'string' ? raw.black.username : undefined,
          rating: typeof raw.black.rating === 'number' ? raw.black.rating : undefined,
          result: typeof raw.black.result === 'string' ? raw.black.result : undefined,
        }
      : undefined,
  };
}

export async function handleChessImport(
  request: Request,
  fetchImpl: FetchLike = fetch
): Promise<Response> {
  let body: ChessImportRequestBody;
  try {
    body = (await request.json()) as ChessImportRequestBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  if (body.platform !== 'chesscom') {
    return jsonResponse(
      { error: 'Unsupported platform. Only "chesscom" is proxied by this endpoint.' },
      400
    );
  }

  const username = typeof body.username === 'string' ? body.username.trim() : '';
  if (!USERNAME_RE.test(username)) {
    return jsonResponse(
      { error: 'Invalid Chess.com username (expected 2-40 letters, digits, _ or -).' },
      400
    );
  }

  const maxMonths = clampMaxMonths(body.maxMonths);
  const maxGames = clampMaxGames(body.maxGames);
  const monthOffset = clampMonthOffset(body.monthOffset);
  const headers: Record<string, string> = {
    'User-Agent': CHESSCOM_USER_AGENT,
    Accept: 'application/json',
  };

  const archivesUrl = `https://api.chess.com/pub/player/${encodeURIComponent(
    username.toLowerCase()
  )}/games/archives`;

  let archivesRes: Response;
  try {
    archivesRes = await fetchImpl(archivesUrl, {
      method: 'GET',
      headers,
      signal:
        typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(15_000)
          : undefined,
    });
  } catch {
    return jsonResponse({ error: 'Unable to reach Chess.com API.' }, 502);
  }

  if (archivesRes.status === 404) {
    return jsonResponse({ error: `Chess.com player "${username}" not found.` }, 404);
  }
  if (archivesRes.status === 429) {
    return jsonResponse({ error: 'Chess.com rate limit reached. Please retry shortly.' }, 429);
  }
  if (!archivesRes.ok) {
    return jsonResponse({ error: `Chess.com API error (${archivesRes.status}).` }, 502);
  }

  let archivesPayload: { archives?: unknown };
  try {
    archivesPayload = (await archivesRes.json()) as { archives?: unknown };
  } catch {
    return jsonResponse({ error: 'Malformed archive response from Chess.com.' }, 502);
  }

  const allUrls = Array.isArray(archivesPayload.archives)
    ? archivesPayload.archives.filter(
        (u): u is string => typeof u === 'string' && u.startsWith('https://api.chess.com/pub/')
      )
    : [];

  const endIdx = Math.max(0, allUrls.length - monthOffset);
  const targetUrls = allUrls.slice(0, endIdx).slice(-maxMonths).reverse();
  const games: ChessComRawGame[] = [];
  let monthsFetched = 0;

  for (const archiveUrl of targetUrls) {
    if (games.length >= maxGames) break;
    let monthRes: Response;
    try {
      monthRes = await fetchImpl(archiveUrl, {
        method: 'GET',
        headers,
        signal:
          typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
            ? AbortSignal.timeout(15_000)
            : undefined,
      });
    } catch {
      return jsonResponse({ error: 'Upstream failure fetching Chess.com monthly archive.' }, 502);
    }
    monthsFetched += 1;

    if (monthRes.status === 429) {
      return jsonResponse({ error: 'Chess.com rate limit reached. Please retry shortly.' }, 429);
    }
    if (!monthRes.ok) {
      return jsonResponse({ error: `Chess.com archive error (${monthRes.status}).` }, 502);
    }

    const monthData = (await monthRes.json()) as { games?: unknown };
    if (Array.isArray(monthData.games)) {
      const monthGames: ChessComRawGame[] = [];
      for (const item of monthData.games) {
        if (item && typeof item === 'object') {
          monthGames.push(sanitizeGame(item as ChessComRawGame));
        }
      }
      monthGames.sort((a, b) => (b.end_time ?? 0) - (a.end_time ?? 0));
      games.push(...monthGames);
    }
  }

  return jsonResponse(
    {
      ok: true,
      platform: 'chesscom',
      username,
      monthsFetched,
      totalArchives: allUrls.length,
      hasMoreArchives: endIdx - targetUrls.length > 0,
      games: games.slice(0, maxGames),
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
}
