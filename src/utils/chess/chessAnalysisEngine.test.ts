import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { scheduleFsrsCard } from '../fsrs/fsrsEngine.ts';
import {
  acplToAccuracyPct,
  analyzeGameWithEngine,
  classifyMoveQuality,
  extractBlunderPuzzlesFromAnalysis,
} from './chessAnalysisEngine.ts';
import type { ChessGameRecord } from './chessTypes.ts';
import { cpToWinChance, type UciEvalResult } from './uciEngineClient.ts';

const SAMPLE_PGN = `[Event "Test Game"]
[White "Hero"]
[Black "Villain"]
[Result "0-1"]

1. e4 e5 2. Qh5 Nc6 3. g4 Nf6 0-1`;

function makeGame(): ChessGameRecord {
  return {
    id: 'test-game-1',
    source: 'pgn',
    playedAt: 1700000000,
    dateLabel: '2026.01.01',
    userColor: 'white',
    whiteName: 'Hero',
    blackName: 'Villain',
    result: 'loss',
    pgnResult: '0-1',
    eco: 'C20',
    openingName: 'King Pawn Opening',
    terminationRaw: 'resignation',
    terminationKind: 'resignation',
    moveCount: 3,
    sans: ['e4', 'e5', 'Qh5', 'Nc6', 'g4', 'Nf6'],
    clocksSec: [],
    evalsCp: [],
    lowClockHit: false,
    pgn: SAMPLE_PGN,
  };
}

describe('classifyMoveQuality', () => {
  it('maps win-chance drops to quality bands', () => {
    assert.equal(classifyMoveQuality(0), 'best');
    assert.equal(classifyMoveQuality(2), 'good');
    assert.equal(classifyMoveQuality(6), 'inaccuracy');
    assert.equal(classifyMoveQuality(12), 'mistake');
    assert.equal(classifyMoveQuality(18), 'blunder');
    assert.equal(classifyMoveQuality(35), 'blunder');
  });
});

describe('acplToAccuracyPct', () => {
  it('returns high accuracy for low ACPL and lower accuracy for high ACPL', () => {
    assert.equal(acplToAccuracyPct(0), 100);
    assert.ok(acplToAccuracyPct(25) > acplToAccuracyPct(120));
    assert.ok(acplToAccuracyPct(500) >= 0);
  });
});

describe('analyzeGameWithEngine & extractBlunderPuzzlesFromAnalysis', () => {
  it('analyzes plies, computes ACPL/blunders, and extracts FSRS-6 blunder puzzles', async () => {
    let calls = 0;
    const mockEngine = {
      async evaluatePosition(): Promise<UciEvalResult> {
        calls += 1;
        // 6th evaluated FEN is immediately after White's 3. g4 (ply 5)
        const cp = calls >= 6 ? -320 : 20;
        const bestMove: string | null = calls >= 6 ? 'g8f6' : 'f1c4';
        return {
          depth: 6,
          cp,
          mate: null,
          winChancePct: cpToWinChance(cp),
          pv: bestMove ? [bestMove] : [],
          bestMove,
        };
      },
    };

    const progressEvents: number[] = [];
    const analysis = await analyzeGameWithEngine(SAMPLE_PGN, 'white', mockEngine, {
      gameId: 'test-game-1',
      depth: 6,
      onProgress: (ply) => progressEvents.push(ply),
    });

    assert.equal(analysis.plies.length, 6);
    assert.deepEqual(progressEvents, [1, 2, 3, 4, 5, 6]);
    assert.ok(analysis.blunders >= 1);
    assert.ok(analysis.playerAcpl > 0);

    const game = makeGame();
    const puzzles = extractBlunderPuzzlesFromAnalysis(game, analysis, 1000);
    assert.ok(puzzles.length >= 1);

    const p = puzzles[0];
    assert.equal(p.gameId, game.id);
    assert.equal(p.sideToMove, 'w');
    assert.equal(p.bestMoveUci, 'f1c4');
    assert.equal(p.fsrs.r, 0);
    assert.equal(p.fsrs.due, 1000);

    const reviewed = scheduleFsrsCard(p.fsrs, 3, 2000);
    assert.equal(reviewed.r, 1);
    assert.ok(reviewed.due > 2000);
  });
});
