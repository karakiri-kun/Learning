import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChessBoardSvg, coordsToSquare } from './ChessBoardSvg';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('ChessBoardSvg cursor honesty', () => {
  it('renders cursor-default on all 64 squares when onSquareClick is omitted (replay mode)', () => {
    const html = renderToStaticMarkup(<ChessBoardSvg fen={START_FEN} />);
    assert.equal((html.match(/class="cursor-pointer"/g) ?? []).length, 0);
    assert.equal((html.match(/class="cursor-default"/g) ?? []).length, 64);
  });

  it('only renders cursor-pointer on active-turn pieces when interactive', () => {
    const html = renderToStaticMarkup(
      <ChessBoardSvg fen={START_FEN} onSquareClick={() => {}} />
    );
    // White has 16 pieces on the starting board; Black's 16 pieces and 32 empty squares stay cursor-default
    assert.equal((html.match(/class="cursor-pointer"/g) ?? []).length, 16);
    assert.equal((html.match(/class="cursor-default"/g) ?? []).length, 48);
  });

  it('respects interactiveColor when explicitly provided', () => {
    const html = renderToStaticMarkup(
      <ChessBoardSvg fen={START_FEN} interactiveColor="b" onSquareClick={() => {}} />
    );
    assert.equal((html.match(/class="cursor-pointer"/g) ?? []).length, 16);
    assert.equal((html.match(/class="cursor-default"/g) ?? []).length, 48);
    // e2 is a white pawn -> should be cursor-default when interactiveColor is 'b'
    assert.ok(html.includes('data-square="e2" class="cursor-default"'));
    // e7 is a black pawn -> should be cursor-pointer when interactiveColor is 'b'
    assert.ok(html.includes('data-square="e7" class="cursor-pointer"'));
  });

  it('marks selectedSquare and legalTargets as cursor-pointer', () => {
    const html = renderToStaticMarkup(
      <ChessBoardSvg
        fen={START_FEN}
        selectedSquare="e2"
        legalTargets={['e3', 'e4']}
        onSquareClick={() => {}}
      />
    );
    // 16 white pieces + 2 legal empty targets (e3, e4)
    assert.equal((html.match(/class="cursor-pointer"/g) ?? []).length, 18);
    assert.ok(html.includes('data-square="e3" class="cursor-pointer"'));
    assert.ok(html.includes('data-square="e4" class="cursor-pointer"'));
  });

  it('adds touch-none class when interactive and omits it in replay mode', () => {
    const replayHtml = renderToStaticMarkup(<ChessBoardSvg fen={START_FEN} />);
    const interactiveHtml = renderToStaticMarkup(
      <ChessBoardSvg fen={START_FEN} onSquareClick={() => {}} />
    );
    assert.ok(!replayHtml.includes('touch-none'));
    assert.ok(interactiveHtml.includes('touch-none'));
  });
});

describe('coordsToSquare', () => {
  it('maps SVG coordinates to algebraic squares when unflipped', () => {
    assert.equal(coordsToSquare(50, 50, false), 'a8');
    assert.equal(coordsToSquare(750, 50, false), 'h8');
    assert.equal(coordsToSquare(50, 750, false), 'a1');
    assert.equal(coordsToSquare(450, 650, false), 'e2');
  });

  it('maps SVG coordinates to algebraic squares when flipped', () => {
    assert.equal(coordsToSquare(50, 50, true), 'h1');
    assert.equal(coordsToSquare(750, 750, true), 'a8');
    assert.equal(coordsToSquare(350, 150, true), 'e2');
  });

  it('returns null for out-of-bounds coordinates', () => {
    assert.equal(coordsToSquare(-1, 50, false), null);
    assert.equal(coordsToSquare(50, -0.1, false), null);
    assert.equal(coordsToSquare(800, 50, false), null);
    assert.equal(coordsToSquare(50, 800, false), null);
  });
});

describe('ChessBoardSvg king threat visual cues', () => {
  it('renders no data-king-threat on the starting position', () => {
    const html = renderToStaticMarkup(<ChessBoardSvg fen={START_FEN} />);
    assert.ok(!html.includes('data-king-threat='));
  });

  it('renders data-king-threat="check" on a check position', () => {
    const checkFen = 'rnbqkbnr/ppppp1pp/8/5p1Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2';
    const html = renderToStaticMarkup(<ChessBoardSvg fen={checkFen} />);
    assert.ok(html.includes('data-king-threat="check"'));
    assert.ok(!html.includes('data-king-threat="checkmate"'));
  });

  it('renders data-king-threat="checkmate" and the # badge on Fool\'s Mate', () => {
    const foolsMateFen = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    const html = renderToStaticMarkup(<ChessBoardSvg fen={foolsMateFen} />);
    assert.ok(html.includes('data-king-threat="checkmate"'));
    assert.ok(html.includes('>#</text>'));
  });
});
