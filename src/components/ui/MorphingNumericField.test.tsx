import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { MorphingNumericField } from './MorphingNumericField.tsx';

test('MorphingNumericField renders crisp span in display mode', () => {
  const html = renderToStaticMarkup(
    <MorphingNumericField
      mode="display"
      value={132574}
      formatDisplay={(v) => `Rp ${v.toLocaleString('id-ID')}`}
      data-testid="display-field"
    />
  );
  assert.match(html, /^<span/);
  assert.match(html, /Rp 132\.574/);
  assert.match(html, /font-mono tabular-nums/);
  assert.match(html, /data-testid="display-field"/);
  assert.doesNotMatch(html, /<input/);
  assert.doesNotMatch(html, /<button/);
});

test('MorphingNumericField renders NumericDraftInput directly in input mode', () => {
  const html = renderToStaticMarkup(
    <MorphingNumericField
      mode="input"
      value={42}
      integer
      min={0}
      formatDisplay={(v) => `${v} units`}
      onCommit={() => {}}
      ariaLabel="Quantity"
      data-testid="input-field"
    />
  );
  assert.match(html, /<input/);
  assert.match(html, /type="text"/);
  assert.match(html, /inputMode="numeric"/);
  assert.match(html, /aria-label="Quantity"/);
  assert.match(html, /data-testid="input-field"/);
});

test('MorphingNumericField renders formatted readout button at rest in morph mode', () => {
  const html = renderToStaticMarkup(
    <MorphingNumericField
      mode="morph"
      value={120251}
      integer
      min={0}
      formatDisplay={(v) => `Rp ${v.toLocaleString('id-ID')}`}
      onCommit={() => {}}
      ariaLabel="Balance"
      data-testid="morph-field"
    />
  );
  assert.match(html, /^<button/);
  assert.match(html, /type="button"/);
  assert.match(html, /Rp 120\.251/);
  assert.match(html, /font-mono tabular-nums/);
  assert.match(html, /data-testid="morph-field"/);
  assert.match(html, /Edit Balance: Rp 120\.251/);
  assert.doesNotMatch(html, /<input/);
});
