import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeGameReplayFrames,
  normalizeOpeningText,
  parseChessComGames,
  parseLichessNdjson,
  parseRawPgnBatch,
  resolveChessGameOpeningName,
} from './chessPgnParser.ts';

const SAMPLE_PGN = `[Event "Live Chess"]
[Site "Chess.com"]
[Date "2026.01.10"]
[White "alice"]
[Black "bob"]
[Result "1-0"]
[ECO "B01"]
[Opening "Scandinavian Defense"]
[Termination "alice won by checkmate"]

1. e4 {[%clk 0:05:00]} 1... d5 {[%clk 0:04:58]} 2. exd5 {[%clk 0:04:55]} 2... Qxd5 {[%clk 0:04:50]} 1-0`;

test('parseChessComGames normalizes Chess.com archive games', () => {
  const games = parseChessComGames(
    [
      {
        url: 'https://www.chess.com/game/live/123',
        pgn: SAMPLE_PGN,
        time_control: '300',
        time_class: 'blitz',
        end_time: 1768000000,
        rated: true,
        white: { username: 'alice', rating: 1500, result: 'win' },
        black: { username: 'bob', rating: 1480, result: 'checkmated' },
      },
    ],
    'alice'
  );
  assert.equal(games.length, 1);
  assert.equal(games[0].userColor, 'white');
  assert.equal(games[0].result, 'win');
  assert.equal(games[0].eco, 'B01');
  assert.equal(games[0].openingName, 'Scandinavian Defense');
  assert.equal(games[0].moveCount, 2);
  assert.ok(games[0].clocksSec.includes(300));
});

test('parseLichessNdjson parses NDJSON lines', () => {
  const line = JSON.stringify({
    id: 'abc12345',
    rated: true,
    speed: 'rapid',
    lastMoveAt: 1768000000000,
    status: 'resign',
    winner: 'black',
    players: {
      white: { user: { name: 'other' }, rating: 1600 },
      black: { user: { name: 'alice' }, rating: 1620 },
    },
    opening: { eco: 'C50', name: 'Italian Game' },
    clock: { initial: 600, increment: 0 },
    pgn: SAMPLE_PGN,
  });
  const games = parseLichessNdjson(line + '\n\n', 'alice');
  assert.equal(games.length, 1);
  assert.equal(games[0].source, 'lichess');
  assert.equal(games[0].userColor, 'black');
  assert.equal(games[0].result, 'win');
  assert.equal(games[0].eco, 'C50');
  assert.equal(games[0].openingName, 'Italian Game');
});

test('parseRawPgnBatch handles multi-game PGN and computeGameReplayFrames builds frames', () => {
  const batch = `${SAMPLE_PGN}\n\n${SAMPLE_PGN.replace('alice', 'carol')}`;
  const games = parseRawPgnBatch(batch, 'alice');
  assert.equal(games.length, 2);

  const frames = computeGameReplayFrames(SAMPLE_PGN);
  assert.equal(frames.length, 5); // initial + 4 plies
  assert.equal(frames[0].san, null);
  assert.equal(frames[1].san, 'e4');
  assert.equal(frames[1].from, 'e2');
  assert.equal(frames[1].to, 'e4');
  assert.equal(frames[1].clockSec, 300);
});

test('normalizeOpeningText decodes URL escapes and HTML entities while preserving hyphens', () => {
  assert.equal(normalizeOpeningText('Queen%27s Gambit'), "Queen's Gambit");
  assert.equal(normalizeOpeningText('King&#39;s Indian'), "King's Indian");
  assert.equal(normalizeOpeningText('Caro-Kann Defense'), 'Caro-Kann Defense');
  assert.equal(normalizeOpeningText('%E0%A4%A'), '%E0%A4%A');
});

test('normalizeOpeningText restores Chess.com possessives, hyphens, and strips move-sequence suffixes', () => {
  assert.equal(
    normalizeOpeningText('Queens Gambit Accepted Central Variation'),
    "Queen's Gambit Accepted Central Variation"
  );
  assert.equal(
    normalizeOpeningText('Kings Indian Defense Smyslov Variation 4...O O 5.e3 d6'),
    "King's Indian Defense Smyslov Variation"
  );
  assert.equal(
    normalizeOpeningText('Birds Opening 1...g6 2.Nf3 Bg7 3.e3'),
    "Bird's Opening"
  );
  assert.equal(
    normalizeOpeningText('Dutch Defense Queens Knight Variation 3...d6 4.Bg5'),
    "Dutch Defense Queen's Knight Variation"
  );
  assert.equal(
    normalizeOpeningText('Modern Defense Pterodactyl Semi Averbakh Variation'),
    'Modern Defense Pterodactyl Semi-Averbakh Variation'
  );
  assert.equal(
    normalizeOpeningText('Modern Defense Three Pawns Pterodactyl Defense 4.Nf3'),
    'Modern Defense Three Pawns Pterodactyl Defense'
  );
  assert.equal(
    normalizeOpeningText('Modern Defense with 1 d4'),
    'Modern Defense with 1.d4'
  );
  assert.equal(
    normalizeOpeningText('Modern Defense with 1.e4'),
    'Modern Defense with 1.e4'
  );
  assert.equal(
    normalizeOpeningText('Modern Defense with 1.e4 2.d4'),
    'Modern Defense with 1.e4'
  );
  assert.equal(
    normalizeOpeningText('Modern Defense with 1 e4'),
    'Modern Defense with 1.e4'
  );
  assert.equal(
    normalizeOpeningText('Modern Defense with'),
    'Modern Defense'
  );
  assert.equal(
    normalizeOpeningText('Closed Sicilian Defense 3.Nf3 g6 4.Bc4 Bg7'),
    'Closed Sicilian Defense'
  );
  assert.equal(
    resolveChessGameOpeningName({
      openingName: 'Modern Defense with',
      pgn: '[ECOUrl "https://www.chess.com/openings/Modern-Defense-with-1-e4"]\n\n1. e4 g6 *',
    }),
    'Modern Defense with 1.e4'
  );
  assert.equal(
    normalizeOpeningText('Sicilian Defense against 2.c3'),
    'Sicilian Defense'
  );
  assert.equal(
    normalizeOpeningText('Sicilian Defense:'),
    'Sicilian Defense'
  );
  assert.equal(
    normalizeOpeningText('Queens Gambit Declined O O O'),
    "Queen's Gambit Declined O-O-O"
  );
  assert.equal(
    normalizeOpeningText('Van t Kruijs Opening'),
    "Van 't Kruijs Opening"
  );
  assert.equal(
    normalizeOpeningText('Sicilian Defense O Kelly Variation'),
    "Sicilian Defense O'Kelly Variation"
  );
  assert.equal(
    normalizeOpeningText('St George Defense'),
    'St. George Defense'
  );
  assert.equal(
    normalizeOpeningText('Sicilian Defense OKelly Variation'),
    "Sicilian Defense O'Kelly Variation"
  );
  assert.equal(
    normalizeOpeningText('OSullivan Gambit'),
    "O'Sullivan Gambit"
  );
  assert.equal(
    normalizeOpeningText('lHermet Variation'),
    "l'Hermet Variation"
  );
  assert.equal(
    normalizeOpeningText('Four Knights Game'),
    'Four Knights Game'
  );
  assert.equal(
    normalizeOpeningText('Two Bishops Opening'),
    'Two Bishops Opening'
  );
  assert.equal(
    normalizeOpeningText('Bishops Opening'),
    "Bishop's Opening"
  );
  assert.equal(
    normalizeOpeningText('Blackmar Diemer Gambit'),
    'Blackmar-Diemer Gambit'
  );
  assert.equal(
    normalizeOpeningText('Richter Rauzer'),
    'Richter-Rauzer'
  );
  assert.equal(
    normalizeOpeningText('Bogo Indian Defense'),
    'Bogo-Indian Defense'
  );

  const pgnWithEcoUrl = `[Event "Live Chess"]
[Site "Chess.com"]
[Date "2026.01.10"]
[White "alice"]
[Black "bob"]
[Result "1-0"]
[ECO "D20"]
[ECOUrl "https://www.chess.com/openings/Queens-Gambit-Accepted-Central-Variation"]

1. d4 d5 2. c4 dxc4 1-0`;
  const [game] = parseChessComGames(
    [
      {
        url: 'https://www.chess.com/game/live/456',
        pgn: pgnWithEcoUrl,
        time_control: '300',
        time_class: 'blitz',
        end_time: 1768000000,
        rated: true,
        white: { username: 'alice', rating: 1500, result: 'win' },
        black: { username: 'bob', rating: 1480, result: 'resigned' },
      },
    ],
    'alice'
  );
  assert.equal(game.openingName, "Queen's Gambit Accepted Central Variation");
});
