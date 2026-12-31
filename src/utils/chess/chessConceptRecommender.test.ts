import assert from 'node:assert/strict';
import test from 'node:test';
import { Chess, type Square } from 'chess.js';
import { CHESS_CONCEPT_PUZZLES } from '../../data/chess/chessConceptPuzzles.ts';
import { buildTargetedConceptPuzzles } from './chessConceptRecommender.ts';
import { filterPuzzlesByGames } from './chessMoveTelemetry.ts';
import type { ChessGameRecord } from './chessTypes.ts';

function makeGame(overrides: Partial<ChessGameRecord> & { id: string }): ChessGameRecord {
  return {
    source: 'pgn',
    playedAt: 1700000000,
    dateLabel: '2026.01.01',
    userColor: 'white',
    whiteName: 'Hero',
    blackName: 'Villain',
    result: 'loss',
    pgnResult: '0-1',
    eco: 'B70',
    openingName: 'Sicilian Dragon',
    terminationRaw: 'Checkmate',
    terminationKind: 'checkmate',
    moveCount: 10,
    sans: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'],
    clocksSec: [],
    evalsCp: [],
    lowClockHit: false,
    pgn: '',
    ...overrides,
  };
}

test('all 21 curated concept puzzles are valid legal chess positions with exact SAN and PV', () => {
  assert.equal(CHESS_CONCEPT_PUZZLES.length, 21, 'Expected exactly 21 curated concept puzzles');

  const themes = new Set<string>();
  for (const p of CHESS_CONCEPT_PUZZLES) {
    themes.add(p.theme);
    const board = new Chess(p.fen);
    assert.equal(board.turn(), p.sideToMove, `${p.id}: turn mismatch`);

    const from = p.bestMoveUci.slice(0, 2) as Square;
    const to = p.bestMoveUci.slice(2, 4) as Square;
    const promotion = p.bestMoveUci[4];
    const move = board.move({ from, to, promotion });
    assert.ok(move, `${p.id}: bestMoveUci ${p.bestMoveUci} is illegal`);
    assert.equal(move.san, p.bestMoveSan, `${p.id}: expected SAN ${p.bestMoveSan}, got ${move.san}`);

    const pvBoard = new Chess(p.fen);
    for (let i = 0; i < p.pv.length; i += 1) {
      const uci = p.pv[i];
      const pvMove = pvBoard.move({
        from: uci.slice(0, 2) as Square,
        to: uci.slice(2, 4) as Square,
        promotion: uci[4],
      });
      assert.ok(pvMove, `${p.id}: pv[${i}] ${uci} is illegal`);
    }
  }

  assert.equal(themes.size, 7, 'Expected all 7 concept themes to be represented');
});

test('cold-start returns foundational concept drills', () => {
  const drills = buildTargetedConceptPuzzles({ games: [], limit: 6 });
  assert.equal(drills.length, 6);
  for (const d of drills) {
    assert.equal(d.source, 'concept');
    assert.ok(d.gameId.startsWith('concept:'));
    assert.ok(d.conceptTitle);
    assert.ok(d.conceptTip);
    assert.match(d.whyForYou ?? '', /Foundational tactical pattern/i);
  }
});

test('telemetry-driven recommender prioritizes mate-in-one and populates grounded whyForYou', () => {
  const mateLoss = makeGame({
    id: 'g-mate',
    sans: ['f3', 'e5', 'g4', 'Qh4#'],
    moveCount: 2,
    result: 'loss',
  });
  const drills = buildTargetedConceptPuzzles({ games: [mateLoss], limit: 9 });
  assert.ok(drills.length > 0);
  const mateDrill = drills.find((d) => d.conceptKey === 'mate-in-one');
  assert.ok(mateDrill, 'Expected a mate-in-one drill');
  assert.match(mateDrill.whyForYou ?? '', /missed mate-in-1/i);
});

test('filterPuzzlesByGames always preserves source=concept puzzles', () => {
  const drills = buildTargetedConceptPuzzles({ games: [], limit: 3 });
  const scoped = [makeGame({ id: 'other-game' })];
  const filtered = filterPuzzlesByGames(drills, scoped);
  assert.equal(filtered.length, 3);
});
