import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  NumericDraftInput,
  formatNumericDraftDisplay,
  normalizeNumericDraftString,
  parseAndClampNumericDraft,
} from './NumericDraftInput.tsx';

test('parseAndClampNumericDraft returns fallback for empty or non-finite input', () => {
  assert.equal(parseAndClampNumericDraft('', { fallback: 7 }), 7);
  assert.equal(parseAndClampNumericDraft('   ', { fallback: 7 }), 7);
  assert.equal(parseAndClampNumericDraft('abc', { fallback: 7 }), 7);
  assert.equal(parseAndClampNumericDraft('Infinity', { fallback: 7 }), 7);
  assert.equal(parseAndClampNumericDraft('NaN', { fallback: 7 }), 7);
});

test('parseAndClampNumericDraft clamps bounds and rounds integers', () => {
  assert.equal(parseAndClampNumericDraft('50', { min: 1, max: 32, fallback: 1 }), 32);
  assert.equal(parseAndClampNumericDraft('0', { min: 1, max: 32, fallback: 5 }), 1);
  assert.equal(
    parseAndClampNumericDraft('4.6', { min: 1, max: 10, integer: true, fallback: 1 }),
    5
  );
  assert.equal(
    parseAndClampNumericDraft('4.4', { min: 1, max: 10, integer: true, fallback: 1 }),
    4
  );
});

test('parseAndClampNumericDraft supports negative decimals', () => {
  assert.equal(parseAndClampNumericDraft('-3.25', { fallback: 0 }), -3.25);
  assert.equal(parseAndClampNumericDraft('-10.5', { min: -5, max: 5, fallback: 0 }), -5);
});

test('parseAndClampNumericDraft commits emptyFallback 0 on empty clear for zero-floored fields', () => {
  assert.equal(
    parseAndClampNumericDraft('', { min: 0, integer: true, fallback: 5000000, emptyFallback: 0 }),
    0
  );
  assert.equal(
    parseAndClampNumericDraft('   ', { min: 0, integer: true, fallback: 5000000, emptyFallback: 0 }),
    0
  );
  assert.equal(
    parseAndClampNumericDraft('', { min: 1, integer: true, fallback: 5, emptyFallback: 5 }),
    5
  );
});

test('parseAndClampNumericDraft tolerates grouped thousand separators and locale decimals', () => {
  assert.equal(normalizeNumericDraftString('10.000.000', true), '10000000');
  assert.equal(parseAndClampNumericDraft('10.000.000', { min: 0, integer: true, fallback: 0 }), 10000000);
  assert.equal(parseAndClampNumericDraft('10,000,000', { min: 0, integer: true, fallback: 0 }), 10000000);
  assert.equal(parseAndClampNumericDraft('10 000 000', { min: 0, integer: true, fallback: 0 }), 10000000);
  assert.equal(parseAndClampNumericDraft('500.000', { min: 0, integer: true, fallback: 0 }), 500000);
  assert.equal(parseAndClampNumericDraft('1.234,50', { min: 0, integer: false, fallback: 0 }), 1234.5);
  assert.equal(parseAndClampNumericDraft('3.5', { min: 0, integer: false, fallback: 0 }), 3.5);
  assert.equal(parseAndClampNumericDraft('0.25', { min: 0, integer: false, fallback: 0 }), 0.25);
});

test('NumericDraftInput renders type="text" with numeric/decimal inputMode', () => {
  const intHtml = renderToStaticMarkup(
    <NumericDraftInput
      value={12}
      onCommit={() => {}}
      integer
      ariaLabel="Count"
      data-testid="count-input"
    />
  );
  assert.match(intHtml, /type="text"/);
  assert.match(intHtml, /inputMode="numeric"/);
  assert.doesNotMatch(intHtml, /type="number"/);
  assert.match(intHtml, /aria-label="Count"/);
  assert.match(intHtml, /data-testid="count-input"/);

  const decHtml = renderToStaticMarkup(
    <NumericDraftInput value={1.5} onCommit={() => {}} />
  );
  assert.match(decHtml, /type="text"/);
  assert.match(decHtml, /inputMode="decimal"/);
  assert.doesNotMatch(decHtml, /type="number"/);
});

test('formatNumericDraftDisplay implements zero-placeholder ergonomics', () => {
  assert.equal(formatNumericDraftDisplay(0, { min: 0 }), '');
  assert.equal(formatNumericDraftDisplay(0, { min: 0, showZero: true }), '0');
  assert.equal(formatNumericDraftDisplay(25000, { min: 0 }), '25000');
  assert.equal(formatNumericDraftDisplay(0, { min: -10 }), '0');
  assert.equal(formatNumericDraftDisplay(0, {}), '0');
});

test('NumericDraftInput renders empty draft with muted placeholder for min={0} value={0}', () => {
  const zeroHtml = renderToStaticMarkup(
    <NumericDraftInput value={0} onCommit={() => {}} min={0} integer />
  );
  assert.match(zeroHtml, /value=""/);
  assert.match(zeroHtml, /placeholder="0"/);
  assert.match(zeroHtml, /placeholder:text-ink-muted\/50/);

  const showZeroHtml = renderToStaticMarkup(
    <NumericDraftInput value={0} onCommit={() => {}} min={0} showZero integer />
  );
  assert.match(showZeroHtml, /value="0"/);
  assert.doesNotMatch(showZeroHtml, /placeholder="0"/);

  const customPlaceholderHtml = renderToStaticMarkup(
    <NumericDraftInput value={0} onCommit={() => {}} min={0} placeholder="Auto" integer />
  );
  assert.match(customPlaceholderHtml, /value=""/);
  assert.match(customPlaceholderHtml, /placeholder="Auto"/);
});
