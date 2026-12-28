import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChessBoardSvg } from './ChessBoardSvg';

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
});
