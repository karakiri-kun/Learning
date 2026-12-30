import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractTelemetryBlunderPuzzles,
  resolveNextPuzzleId,
  resolvePinnedActivePuzzleId,
} from './chessTelemetryPuzzles.ts';
import type { ChessGameRecord } from './chessTypes.ts';
import type { UciEngineClient, UciEvalResult } from './uciEngineClient.ts';

function makeGame(
  overrides: Partial<ChessGameRecord> & { id: string; sans: string[] }
): ChessGameRecord {
  return {
    source: 'chesscom',
    playedAt: 1700000000,
    dateLabel: '2026.12.01',
    timeClass: 'rapid',
    userColor: 'white',
    whiteName: 'Alice',
    blackName: 'Bob',
    result: 'loss',
    pgnResult: '0-1',
    eco: 'C20',
    openingName: 'Wayward Queen',
    terminationRaw: 'Bob won by resignation',
    terminationKind: 'resignation',
    moveCount: Math.ceil(overrides.sans.length / 2),
    clocksSec: [],
    evalsCp: [],
    lowClockHit: false,
    pgn: '',
    ...overrides,
  };
}

function makeMockEngine(result: UciEvalResult): () => UciEngineClient {
  return () =>
    ({
      evaluatePosition: async () => result,
    }) as unknown as UciEngineClient;
}

test('extractTelemetryBlunderPuzzles returns a valid ChessBlunderPuzzle for a hanging queen', async () => {
  const game = makeGame({
    id: 'g-hang-q',
    sans: ['e4', 'e5', 'Qh5', 'Nc6', 'Qxe5+', 'Nxe5'],
  });
  const puzzles = await extractTelemetryBlunderPuzzles({
    games: [game],
    getEngine: makeMockEngine({
      depth: 8,
      cp: 40,
      mate: null,
      winChancePct: 54,
      pv: ['h5e2', 'g8f6'],
      bestMove: 'h5e2',
    }),
  });

  assert.equal(puzzles.length, 1);
  const p = puzzles[0];
  assert.equal(p.id, 'telemetry-g-hang-q-3');
  assert.equal(p.gameId, 'g-hang-q');
  assert.equal(p.sideToMove, 'w');
  assert.equal(p.bestMoveUci, 'h5e2');
  assert.equal(p.bestMoveSan, 'Qe2');
  assert.equal(p.playedMoveSan, 'Qxe5+');
  assert.ok(p.fen.length > 10);
  assert.deepEqual(p.pv, ['h5e2', 'g8f6']);
  assert.equal(p.fsrs.r, 0);
  assert.equal(p.fsrs.st, 0);
});

test('extractTelemetryBlunderPuzzles deduplicates against existingPuzzleIds', async () => {
  const game = makeGame({
    id: 'g-fools',
    eco: 'A00',
    openingName: "Fool's Mate",
    sans: ['f3', 'e5', 'g4', 'Qh4#'],
  });
  const puzzles = await extractTelemetryBlunderPuzzles({
    games: [game],
    existingPuzzleIds: new Set(['telemetry-g-fools-2']),
    getEngine: makeMockEngine({
      depth: 8,
      cp: -100,
      mate: null,
      winChancePct: 40,
      pv: ['e2e4'],
      bestMove: 'e2e4',
    }),
  });

  assert.equal(puzzles.length, 0);
});

test('resolvePinnedActivePuzzleId stays locked after FSRS re-sorting', () => {
  const initialQueue = [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }];
  assert.equal(resolvePinnedActivePuzzleId(initialQueue, null), 'p1');

  const reorderedAfterFsrs = [{ id: 'p2' }, { id: 'p3' }, { id: 'p1' }];
  assert.equal(resolvePinnedActivePuzzleId(reorderedAfterFsrs, 'p1'), 'p1');
  assert.equal(resolvePinnedActivePuzzleId(reorderedAfterFsrs, 'removed'), 'p2');
  assert.equal(resolvePinnedActivePuzzleId([], 'p1'), null);
});

test('resolveNextPuzzleId advances cleanly and wraps around', () => {
  const queue = [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }];
  assert.equal(resolveNextPuzzleId(queue, 'p1'), 'p2');
  assert.equal(resolveNextPuzzleId(queue, 'p3'), 'p1');
  assert.equal(resolveNextPuzzleId(queue, null), 'p1');
  assert.equal(resolveNextPuzzleId([], 'p1'), null);
});

test('extractTelemetryBlunderPuzzles skips positions where Lozza bestMoveSan matches playedMoveSan', async () => {
  const game = makeGame({
    id: 'g-same-move',
    eco: 'A00',
    openingName: "Fool's Mate",
    sans: ['f3', 'e5', 'g4', 'Qh4#'],
  });
  const puzzles = await extractTelemetryBlunderPuzzles({
    games: [game],
    getEngine: makeMockEngine({
      depth: 8,
      cp: -1000,
      mate: -1,
      winChancePct: 0,
      pv: ['g2g4'],
      bestMove: 'g2g4',
    }),
  });

  assert.equal(puzzles.length, 0);
});

test('resolvePinnedActivePuzzleId stays locked after FSRS re-sorting', () => {
  const initialQueue = [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }];
  assert.equal(resolvePinnedActivePuzzleId(initialQueue, null), 'p1');

  const reorderedAfterFsrs = [{ id: 'p2' }, { id: 'p3' }, { id: 'p1' }];
  assert.equal(resolvePinnedActivePuzzleId(reorderedAfterFsrs, 'p1'), 'p1');
  assert.equal(resolvePinnedActivePuzzleId(reorderedAfterFsrs, 'removed'), 'p2');
  assert.equal(resolvePinnedActivePuzzleId([], 'p1'), null);
});

test('resolveNextPuzzleId advances cleanly and wraps around', () => {
  const queue = [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }];
  assert.equal(resolveNextPuzzleId(queue, 'p1'), 'p2');
  assert.equal(resolveNextPuzzleId(queue, 'p3'), 'p1');
  assert.equal(resolveNextPuzzleId(queue, null), 'p1');
  assert.equal(resolveNextPuzzleId([], 'p1'), null);
});
