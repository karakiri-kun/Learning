import assert from 'node:assert/strict';
import test from 'node:test';
import { handleChessImport } from './chessHandler.ts';

function makeRequest(body: unknown): Request {
  return new Request('https://example.com/api/chess/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('handleChessImport rejects invalid platform and username', async () => {
  const badPlatform = await handleChessImport(
    makeRequest({ platform: 'lichess', username: 'alice' })
  );
  assert.equal(badPlatform.status, 400);

  const badUser = await handleChessImport(
    makeRequest({ platform: 'chesscom', username: 'a' })
  );
  assert.equal(badUser.status, 400);
});

test('handleChessImport sends compliant User-Agent and fetches archives sequentially', async () => {
  const calls: Array<{ url: string; userAgent: string | null }> = [];
  const fakeFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    calls.push({ url, userAgent: headers.get('User-Agent') });
    if (url.endsWith('/games/archives')) {
      return new Response(
        JSON.stringify({
          archives: [
            'https://api.chess.com/pub/player/alice/games/2026/01',
            'https://api.chess.com/pub/player/alice/games/2026/02',
          ],
        }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({
        games: [{ url: `${url}/1`, pgn: '1. e4 e5 *', white: { username: 'alice' } }],
      }),
      { status: 200 }
    );
  };

  const res = await handleChessImport(
    makeRequest({ platform: 'chesscom', username: 'Alice', maxMonths: 1 }),
    fakeFetch
  );
  assert.equal(res.status, 200);
  const json = (await res.json()) as { ok: boolean; monthsFetched: number; games: unknown[] };
  assert.equal(json.ok, true);
  assert.equal(json.monthsFetched, 1);
  assert.equal(json.games.length, 1);
  assert.equal(calls.length, 2);
  assert.match(calls[0].userAgent ?? '', /^MasteryWorkbench\//);
  assert.equal(calls[1].url, 'https://api.chess.com/pub/player/alice/games/2026/02');
});

test('handleChessImport maps 404 and 429 cleanly', async () => {
  const res404 = await handleChessImport(
    makeRequest({ platform: 'chesscom', username: 'nobody_here' }),
    async () => new Response('', { status: 404 })
  );
  assert.equal(res404.status, 404);

  const res429 = await handleChessImport(
    makeRequest({ platform: 'chesscom', username: 'rate_limited' }),
    async () => new Response('', { status: 429 })
  );
  assert.equal(res429.status, 429);
});

test('handleChessImport caps results to maxGames newest-first and stops fetching older archives', async () => {
  const fetchedUrls: string[] = [];
  const fakeFetch = async (input: RequestInfo | URL) => {
    const url = String(input);
    fetchedUrls.push(url);
    if (url.endsWith('/games/archives')) {
      return new Response(
        JSON.stringify({
          archives: [
            'https://api.chess.com/pub/player/hikaru/games/2026/01',
            'https://api.chess.com/pub/player/hikaru/games/2026/02',
          ],
        }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({
        games: [
          { url: `${url}/1`, end_time: 100, white: { username: 'hikaru' } },
          { url: `${url}/2`, end_time: 300, white: { username: 'hikaru' } },
          { url: `${url}/3`, end_time: 200, white: { username: 'hikaru' } },
        ],
      }),
      { status: 200 }
    );
  };

  const res = await handleChessImport(
    makeRequest({ platform: 'chesscom', username: 'hikaru', maxMonths: 2, maxGames: 2 }),
    fakeFetch
  );
  assert.equal(res.status, 200);
  const json = (await res.json()) as {
    monthsFetched: number;
    games: Array<{ url?: string; end_time?: number }>;
  };
  assert.equal(json.monthsFetched, 1);
  assert.equal(fetchedUrls.length, 2);
  assert.equal(json.games.length, 2);
  assert.deepEqual(
    json.games.map((g) => g.end_time),
    [300, 200]
  );
});
