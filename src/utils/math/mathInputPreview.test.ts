import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderHtml } from '../../testUtils/ssrRender.ts';
import {
  formatInputToPreviewLatex,
  lintMathInputSyntax,
} from './mathInputPreview.ts';
import { MathExpressionInput } from '../../components/math/MathExpressionInput.tsx';

test('formatInputToPreviewLatex formats fractions, roots, pi, and exponents into clean KaTeX LaTeX', () => {
  assert.equal(
    formatInputToPreviewLatex('sqrt(x^2 + 1) / (2*pi)'),
    String.raw`\frac{\sqrt{x^2 + 1}}{2\pi}`
  );
  assert.equal(formatInputToPreviewLatex('e^(-2*t)'), 'e^{-2t}');
  assert.equal(formatInputToPreviewLatex('cbrt(8)'), String.raw`\sqrt[3]{8}`);
  assert.equal(formatInputToPreviewLatex('1/3'), String.raw`\frac{1}{3}`);
  assert.equal(formatInputToPreviewLatex('2^-3'), '2^{-3}');
  assert.equal(formatInputToPreviewLatex('pi/4'), String.raw`\frac{\pi}{4}`);
  assert.equal(formatInputToPreviewLatex('exp(-2*t)'), 'e^{-2t}');
  assert.equal(formatInputToPreviewLatex('2 * 3'), String.raw`2 \cdot 3`);
});

test('formatInputToPreviewLatex returns null for empty, trivial numbers/words, and hex/binary literals', () => {
  assert.equal(formatInputToPreviewLatex(''), null);
  assert.equal(formatInputToPreviewLatex('   '), null);
  assert.equal(formatInputToPreviewLatex('42'), null);
  assert.equal(formatInputToPreviewLatex('-3.14'), null);
  assert.equal(formatInputToPreviewLatex('yes'), null);
  assert.equal(formatInputToPreviewLatex('0xFF'), null);
  assert.equal(formatInputToPreviewLatex('0b1010'), null);
  assert.equal(formatInputToPreviewLatex('0x1A << 2'), null);
});

test('lintMathInputSyntax detects unbalanced parentheses and brackets', () => {
  const unclosedParen = lintMathInputSyntax('sqrt(x + 1');
  assert.equal(unclosedParen.length, 1);
  assert.equal(unclosedParen[0].kind, 'unbalanced-delimiter');
  assert.match(unclosedParen[0].message, /Unclosed '\('/);

  const unclosedBracket = lintMathInputSyntax('[[1, 0]');
  assert.equal(unclosedBracket.length, 1);
  assert.equal(unclosedBracket[0].kind, 'unbalanced-delimiter');
  assert.match(unclosedBracket[0].message, /Unclosed '\['/);

  const extraClose = lintMathInputSyntax('x + 1)');
  assert.equal(extraClose.length, 1);
  assert.equal(extraClose[0].kind, 'unbalanced-delimiter');
  assert.match(extraClose[0].message, /Extra '\)'/);
});

test('lintMathInputSyntax flags ambiguous implicit denominators without false positives on constants or functions', () => {
  const w1 = lintMathInputSyntax('1/2x');
  assert.equal(w1.length, 1);
  assert.equal(w1[0].kind, 'ambiguous-denominator');
  assert.match(w1[0].message, /1\/2x/);
  assert.match(w1[0].message, /1\/\(2\*x\)/);

  const w2 = lintMathInputSyntax('1/2pi');
  assert.equal(w2.length, 1);
  assert.equal(w2[0].kind, 'ambiguous-denominator');
  assert.match(w2[0].message, /1\/\(2\*pi\)/);

  const w3 = lintMathInputSyntax('a/bc');
  assert.equal(w3.length, 1);
  assert.equal(w3[0].kind, 'ambiguous-denominator');
  assert.match(w3[0].message, /a\/\(b\*c\)/);

  assert.deepEqual(lintMathInputSyntax('1/pi'), []);
  assert.deepEqual(lintMathInputSyntax('1/sqrt(2)'), []);
  assert.deepEqual(lintMathInputSyntax('1/(2*x)'), []);
  assert.deepEqual(lintMathInputSyntax('(1/2)*x'), []);
});

test('lintMathInputSyntax flags ambiguous negative/compound exponents and trailing operators', () => {
  const expWarn1 = lintMathInputSyntax('e^-2t');
  assert.equal(expWarn1.length, 1);
  assert.equal(expWarn1[0].kind, 'ambiguous-exponent');
  assert.match(expWarn1[0].message, /e\^\(-2\*t\)/);

  const expWarn2 = lintMathInputSyntax('2^-3x');
  assert.equal(expWarn2.length, 1);
  assert.equal(expWarn2[0].kind, 'ambiguous-exponent');

  const trail1 = lintMathInputSyntax('3 +');
  assert.equal(trail1.length, 1);
  assert.equal(trail1[0].kind, 'trailing-operator');
  assert.match(trail1[0].message, /incomplete operator/i);

  const trail2 = lintMathInputSyntax('2 *');
  assert.equal(trail2.length, 1);
  assert.equal(trail2[0].kind, 'trailing-operator');
});

test('lintMathInputSyntax returns 0 warnings for clean valid expressions', () => {
  const validExpressions = [
    '',
    '42',
    '0xFF',
    '1/3',
    'pi/4',
    '2^-3',
    'e^(-2*t)',
    'cbrt(8)',
    'sqrt(x^2 + 1) / (2*pi)',
    '[[1, 0], [0, 1]]',
  ];
  for (const expr of validExpressions) {
    assert.deepEqual(lintMathInputSyntax(expr), [], `Expected 0 warnings for "${expr}"`);
  }
});

test('MathExpressionInput SSR renders live KaTeX preview and non-blocking syntax warning pill', () => {
  const previewHtml = renderHtml(
    React.createElement(MathExpressionInput, {
      value: 'sqrt(x^2 + 1) / (2*pi)',
      onChange: () => {},
    })
  );
  assert.match(previewHtml, /data-testid="math-input-live-preview"/);
  assert.match(previewHtml, /class="katex"/);
  assert.doesNotMatch(previewHtml, /data-testid="math-input-syntax-warning"/);

  const warnHtml = renderHtml(
    React.createElement(MathExpressionInput, {
      value: '1/2x +',
      onChange: () => {},
    })
  );
  assert.match(warnHtml, /data-testid="math-input-live-preview"/);
  assert.match(warnHtml, /data-testid="math-input-syntax-warning"/);
  assert.match(warnHtml, /Ambiguous fraction/);
  assert.match(warnHtml, /incomplete operator/i);

  const trivialHtml = renderHtml(
    React.createElement(MathExpressionInput, {
      value: '42',
      onChange: () => {},
    })
  );
  assert.doesNotMatch(trivialHtml, /data-testid="math-input-live-preview"/);
  assert.doesNotMatch(trivialHtml, /data-testid="math-input-syntax-warning"/);
});
