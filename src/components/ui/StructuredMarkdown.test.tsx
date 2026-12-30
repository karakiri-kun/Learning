import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { StructuredMarkdown } from './StructuredMarkdown.tsx';

test('StructuredMarkdown renders headings, bullets, numbered lists, bold, and code without raw markdown leakage', () => {
  const sample = [
    '### Executive Diagnosis',
    'Strong tactical vision with clock trouble in `B27` lines.',
    '',
    '### 3 Priority Training Drills',
    '1. **Endgame Conversion:** Practice rook endgames.',
    '2. **Clock Discipline:** Play 10+0 rapid.',
    '',
    '### Opening & Repertoire Plan',
    '* **Sicilian Defense:** Review `B27` moves.',
    '- **Italian Game:** Study `C50` pins.',
  ].join('\n');

  const html = renderToStaticMarkup(<StructuredMarkdown content={sample} />);

  assert.match(html, /<h4[^>]*>.*Executive Diagnosis.*<\/h4>/);
  assert.match(html, /<ol[^>]*>.*Endgame Conversion.*Clock Discipline.*<\/ol>/);
  assert.match(html, /<ul[^>]*>.*Sicilian Defense.*Italian Game.*<\/ul>/);
  assert.match(html, /<strong[^>]*>Endgame Conversion:<\/strong>/);
  assert.match(html, /<code[^>]*>B27<\/code>/);
  assert.doesNotMatch(html, /\*\*/);
  assert.doesNotMatch(html, /###/);
  assert.doesNotMatch(html, />\* /);
});

test('StructuredMarkdown handles empty and partial streaming lines gracefully', () => {
  assert.equal(renderToStaticMarkup(<StructuredMarkdown content="" />), '');
  assert.equal(renderToStaticMarkup(<StructuredMarkdown content={'   \n  '} />), '');
  const partial = renderToStaticMarkup(<StructuredMarkdown content="### In Progress" />);
  assert.match(partial, /<h4[^>]*>.*In Progress.*<\/h4>/);
});

test('StructuredMarkdown renders single-asterisk italics while preserving bold and spaced multiplication', () => {
  const sample = '**Bold** and *Tip: Prioritize rapid castling.* with 2 * 3 = 6.';
  const html = renderToStaticMarkup(<StructuredMarkdown content={sample} />);

  assert.match(html, /<strong[^>]*>Bold<\/strong>/);
  assert.match(html, /<em[^>]*>Tip: Prioritize rapid castling\.<\/em>/);
  assert.match(html, /2 \* 3 = 6/);
  assert.doesNotMatch(html, /\*Tip:/);
  assert.doesNotMatch(html, /castling\.\*/);
});
