import assert from 'node:assert/strict';
import test from 'node:test';
import { escapeHtml, printHtmlViaHiddenIframe } from '../export/iframePrintPipeline.ts';
import {
  FACTORIAL_MAX_INPUT,
  MATH_CONSTANTS,
  evalScientificBinary,
  evalScientificUnary,
  formatSimpleRationalHint,
  safeFactorial,
} from './mathComputePrimitives.ts';
import { evaluateMathExpression } from './safeMathEvaluator.ts';
import { evaluateScratchText } from './scratchMathCompute.ts';

test('MATH_CONSTANTS exposes deterministic pi, e, tau, and inf', () => {
  assert.equal(MATH_CONSTANTS.pi, Math.PI);
  assert.equal(MATH_CONSTANTS.e, Math.E);
  assert.equal(MATH_CONSTANTS.tau, Math.PI * 2);
  assert.equal(MATH_CONSTANTS.inf, Number.POSITIVE_INFINITY);
});

test('evalScientificUnary & evalScientificBinary cover shared scientific catalog', () => {
  assert.ok(Math.abs((evalScientificUnary('SIN', Math.PI / 2) ?? 0) - 1) < 1e-12);
  assert.equal(evalScientificUnary('cos', 0), 1);
  assert.equal(evalScientificUnary('tan', 0), 0);
  assert.ok(Math.abs((evalScientificUnary('asin', 1) ?? 0) - Math.PI / 2) < 1e-12);
  assert.ok(Math.abs((evalScientificUnary('acos', 0) ?? 0) - Math.PI / 2) < 1e-12);
  assert.ok(Math.abs((evalScientificUnary('atan', 1) ?? 0) - Math.PI / 4) < 1e-12);
  assert.equal(evalScientificUnary('sqrt', 81), 9);
  assert.equal(evalScientificUnary('cbrt', 27), 3);
  assert.equal(evalScientificUnary('abs', -7), 7);
  assert.ok(Math.abs((evalScientificUnary('ln', Math.E) ?? 0) - 1) < 1e-12);
  assert.ok(Math.abs((evalScientificUnary('log', Math.E) ?? 0) - 1) < 1e-12);
  assert.equal(evalScientificUnary('log2', 32), 5);
  assert.equal(evalScientificUnary('log10', 1000), 3);
  assert.equal(evalScientificUnary('exp', 0), 1);
  assert.equal(evalScientificUnary('floor', 2.9), 2);
  assert.equal(evalScientificUnary('ceil', 2.1), 3);
  assert.equal(evalScientificUnary('round', 2.5), 3);
  assert.equal(evalScientificUnary('fact', 5), 120);
  assert.equal(evalScientificUnary('factorial', 6), 720);
  assert.equal(evalScientificUnary('unknown_fn', 1), undefined);

  assert.equal(evalScientificBinary('POW', 2, 10), 1024);
  assert.equal(evalScientificBinary('min', 9, 3), 3);
  assert.equal(evalScientificBinary('max', 9, 3), 9);
  assert.equal(evalScientificBinary('unknown_bin', 1, 2), undefined);
});

test('safeFactorial enforces [0, 170] safety bounds without throwing', () => {
  assert.equal(FACTORIAL_MAX_INPUT, 170);
  assert.equal(safeFactorial(0), 1);
  assert.equal(safeFactorial(5), 120);
  assert.ok(Number.isFinite(safeFactorial(170)));
  assert.equal(safeFactorial(171), Number.POSITIVE_INFINITY);
  assert.ok(Number.isNaN(safeFactorial(-1)));
  assert.ok(Number.isNaN(safeFactorial(2.5)));
  assert.ok(Number.isNaN(safeFactorial(Number.NaN)));
});

test('formatSimpleRationalHint formats clean fractions and rejects integers/irrationals', () => {
  assert.equal(formatSimpleRationalHint(0.375), '3/8');
  assert.equal(formatSimpleRationalHint(-0.625), '-5/8');
  assert.equal(formatSimpleRationalHint(4), null);
  assert.equal(formatSimpleRationalHint(Math.PI), null);
  assert.equal(formatSimpleRationalHint(Number.POSITIVE_INFINITY), null);
  assert.equal(formatSimpleRationalHint(2e6 + 0.5), null);
});

test('safeMathEvaluator and scratchMathCompute stay aligned on shared primitives', () => {
  for (const expr of ['tau / pi', 'cbrt(27) + pow(2, 4)', 'min(9, 4) + max(2, 7)', 'fact(5)']) {
    const evalRes = evaluateMathExpression(expr);
    const scratchRes = evaluateScratchText(`${expr} =`);
    assert.equal(evalRes.ok, true);
    assert.equal(scratchRes[0]?.status, 'ok');
    if (evalRes.ok) assert.ok(Math.abs(evalRes.value - (scratchRes[0]?.value ?? 0)) < 1e-12);
  }
});

test('escapeHtml escapes all five HTML special characters', () => {
  assert.equal(
    escapeHtml(`<script>alert("x" & 'y')</script>`),
    '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;',
  );
});

test('printHtmlViaHiddenIframe handles SSR guard, zero window.open, and 60s fallback cleanup', () => {
  assert.equal(printHtmlViaHiddenIframe('<p>ssr</p>'), false);
  const g = globalThis as { window?: unknown; document?: unknown };
  const [prevWin, prevDoc] = [g.window, g.document];
  let [windowOpenCalled, printCount, removedCount, scheduledMs] = [false, 0, 0, 0];
  let scheduledCb: (() => void) | null = null;
  const iframe = {
    attrs: {} as Record<string, string>, style: {} as Record<string, string>, srcdoc: '',
    onload: null as (() => void) | null,
    contentWindow: { focus: () => {}, print: () => { printCount += 1; }, addEventListener: () => {} },
    setAttribute(k: string, v: string) { this.attrs[k] = v; },
    remove() { removedCount += 1; },
  };
  g.window = {
    open: () => { windowOpenCalled = true; return null; },
    setTimeout: (cb: () => void, ms: number) => { scheduledCb = cb; scheduledMs = ms; return 42; },
    clearTimeout: () => {},
  };
  g.document = { body: { appendChild: () => {} }, createElement: () => iframe };
  try {
    assert.equal(printHtmlViaHiddenIframe('<!doctype html><p>ok</p>', { testId: 'unit-frame' }), true);
    assert.equal(windowOpenCalled, false);
    assert.equal(iframe.attrs['data-testid'], 'unit-frame');
    iframe.onload?.();
    assert.equal(printCount, 1);
    assert.equal(scheduledMs, 60_000);
    assert.equal(removedCount, 0);
    (scheduledCb as (() => void) | null)?.();
    assert.equal(removedCount, 1);
  } finally {
    if (prevWin === undefined) delete g.window; else g.window = prevWin;
    if (prevDoc === undefined) delete g.document; else g.document = prevDoc;
  }
});
