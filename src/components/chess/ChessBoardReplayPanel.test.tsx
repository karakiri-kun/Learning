import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import type { UciEngineClient } from '../../utils/chess/uciEngineClient';
import { ChessBoardReplayPanel } from './ChessBoardReplayPanel';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('ChessBoardReplayPanel default playable state', () => {
  it('starts in Free Practice Board mode with playable White pieces when no game is selected', () => {
    const html = renderToStaticMarkup(
      <ChessBoardReplayPanel
        activeGame={null}
        replayFrames={[]}
        safeFrameIdx={0}
        displayFen={START_FEN}
        displayLastMove={null}
        flipped={false}
        freeMode={false}
        selectedSquare={null}
        legalTargets={[]}
        getEngine={() => ({}) as UciEngineClient}
        onPuzzlesExtracted={() => {}}
        onSetFrameIdx={() => {}}
        onPrevFrame={() => {}}
        onNextFrame={() => {}}
        onToggleFlip={() => {}}
        onToggleFreeMode={() => {}}
        onResetFreeBoard={() => {}}
        onSquareClick={() => {}}
        onClearSelection={() => {}}
        onFreePieceDrop={() => {}}
      />
    );

    assert.ok(html.includes('Free Practice Board'));
    assert.ok(html.includes('White to move'));
    assert.ok(!html.includes('No game selected'));
    assert.ok(html.includes('aria-selected="true"'));
    // White has 16 pieces on ranks 1-2 with cursor-pointer
    assert.equal((html.match(/data-square="[a-h][12]" class="cursor-pointer"/g) ?? []).length, 16);
    // One Action, One Control: Flip, Reset, and Play vs Engine each appear at most once in controls
    const controlTexts = [...html.matchAll(/<(?:button)[^>]*>([\s\S]*?)<\/button>/g)].map((m) =>
      m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
    );
    for (const label of ['flip', 'reset', 'play vs engine']) {
      const count = controlTexts.filter((t) => t === label).length;
      assert.ok(count <= 1, `Expected "${label}" to appear at most once, found ${count}`);
    }
  });
});
