import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearChessPuzzles,
  deleteChessPuzzle,
  loadChessPuzzles,
  resetChessPuzzlesProgress,
  upsertChessPuzzles,
} from './chessStorageDb.ts';
import type { ChessBlunderPuzzle } from './chessTypes.ts';

function makePuzzle(id: string, dueOffsetMs: number, reps: number): ChessBlunderPuzzle {
  const now = Date.now();
  return {
    id,
    gameId: `game-${id}`,
    fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    sideToMove: 'b',
    openingName: 'Test Opening',
    playedMoveSan: 'd5',
    bestMoveUci: 'e7e5',
    bestMoveSan: 'e5',
    evalBeforeCp: 30,
    evalAfterCp: -200,
    winDropPct: 25,
    pv: ['e7e5'],
    createdAt: 1700000000000,
    fsrs: { s: 4, d: 5, due: now + dueOffsetMs, last: now - 1000, r: reps, l: 0, st: reps > 0 ? 2 : 0 },
  };
}

test('chessStorageDb puzzle lifecycle: upsert, reset progress, delete, and clear', async () => {
  await clearChessPuzzles();
  assert.deepEqual(await loadChessPuzzles(), []);

  await upsertChessPuzzles([
    makePuzzle('p-1', 86_400_000, 3),
    makePuzzle('p-2', 172_800_000, 2),
  ]);
  const initial = await loadChessPuzzles();
  assert.equal(initial.length, 2);

  // Reset only p-1
  const afterPartialReset = await resetChessPuzzlesProgress(['p-1']);
  const p1 = afterPartialReset.find((p) => p.id === 'p-1');
  const p2 = afterPartialReset.find((p) => p.id === 'p-2');
  assert.equal(p1?.fsrs.r, 0);
  assert.equal(p1?.fsrs.st, 0);
  assert.equal(p2?.fsrs.r, 2);

  // Reset all
  const afterAllReset = await resetChessPuzzlesProgress();
  assert.ok(afterAllReset.every((p) => p.fsrs.r === 0 && p.fsrs.st === 0));

  // Delete single puzzle
  await deleteChessPuzzle('p-1');
  const afterDelete = await loadChessPuzzles();
  assert.deepEqual(afterDelete.map((p) => p.id), ['p-2']);

  // Clear all
  await clearChessPuzzles();
  assert.deepEqual(await loadChessPuzzles(), []);
});
