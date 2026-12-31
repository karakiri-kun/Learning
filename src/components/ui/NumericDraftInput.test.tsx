import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  NumericDraftInput,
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
