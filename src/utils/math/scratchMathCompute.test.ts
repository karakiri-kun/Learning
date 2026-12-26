import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {
  approximateFraction,
  evaluateScratchText,
  formatF32Bits,
  formatSmartNumber,
  fromF32Bits,
} from './scratchMathCompute.ts';
import { renderHtml } from '../../testUtils/ssrRender.ts';

test('scratchMathCompute: arithmetic, precedence, constants, and multi-line variables', () => {
  const res = evaluateScratchText([
    '# Setup variables',
    'a = 3.5',
    'b = 2 * a + 1',
    'b^2 - 10 % 3 =',
    '= -2^2 + (-2)^2 + 5!',
    'tau / pi =',
  ].join('\n'));

  assert.equal(res.length, 5);
  assert.equal(res[0].variable, 'a');
  assert.equal(res[0].display, '3.5');
  assert.equal(res[0].hint, '7/2');
  assert.equal(res[1].variable, 'b');
  assert.equal(res[1].display, '8');
  assert.equal(res[2].display, '63');
  assert.equal(res[3].display, '120');
  assert.equal(res[4].display, '2');
});

test('scratchMathCompute: scientific functions', () => {
  const res = evaluateScratchText([
    'sin(pi / 2) =',
    'cos(0) =',
    'tan(0) =',
    'asin(1) / pi =',
    'acos(0) / pi =',
    'atan(1) / pi =',
    'sqrt(81) + abs(-4) =',
    'ln(e^3) + log(e^2) =',
    'log2(32) + log10(1000) =',
    'exp(0) + floor(2.9) + ceil(2.1) + round(2.5) =',
    'pow(2, 5) + min(9, 3, 7) + max(1, 8, 4) =',
    'fact(6) - factorial(5) =',
  ].join('\n'));

  assert.equal(res.every((r) => r.status === 'ok'), true);
  assert.equal(res[0].display, '1');
  assert.equal(res[1].display, '1');
  assert.equal(res[2].display, '0');
  assert.equal(res[3].display, '0.5');
  assert.equal(res[3].hint, '1/2');
  assert.equal(res[4].display, '0.5');
  assert.equal(res[5].display, '0.25');
  assert.equal(res[5].hint, '1/4');
  assert.equal(res[6].display, '13');
  assert.equal(res[7].display, '5');
  assert.equal(res[8].display, '8');
  assert.equal(res[9].display, '9');
  assert.equal(res[10].display, '43');
  assert.equal(res[11].display, '600');
});

test('scratchMathCompute: vector and 2x2 / 3x3 matrix helpers (dot, norm, det, trace)', () => {
  const res = evaluateScratchText([
    'u = [3, 4]',
    'v = [1, 2]',
    'dot(u, v) =',
    'norm(u) =',
    'A = [[1, 2], [3, 4]]',
    'det(A) =',
    'trace(A) =',
    'det([[2, 1, 3], [0, -1, 4], [5, 2, 0]]) =',
    'trace([[2, 1, 3], [0, -1, 4], [5, 2, 0]]) =',
  ].join('\n'));

  assert.equal(res[2].display, '11');
  assert.equal(res[3].display, '5');
  assert.equal(res[5].display, '-2');
  assert.equal(res[6].display, '5');
  // 2*(0 - 8) - 1*(0 - 20) + 3*(0 - (-5)) = -16 + 20 + 15 = 19
  assert.equal(res[7].display, '19');
  assert.equal(res[8].display, '1');
});

test('scratchMathCompute: 0x/0b literals, bitwise ops, hex(), and bin()', () => {
  const res = evaluateScratchText([
    '0xFF =',
    '0b1010 + 0x05 =',
    'band(0xFF, 0x0F) =',
    'bor(0b1010, 0b0101) =',
    'bxor(0xFF, 0x0F) =',
    'shl(1, 4) =',
    'shr(0b1010, 1) =',
    'hex(255) =',
    'bin(10) =',
  ].join('\n'));

  assert.equal(res[0].display, '255');
  assert.equal(res[0].hint, '0xFF · 0b11111111');
  assert.equal(res[1].display, '15');
  assert.equal(res[2].display, '15');
  assert.equal(res[3].display, '15');
  assert.equal(res[4].display, '240');
  assert.equal(res[5].display, '16');
  assert.equal(res[6].display, '5');
  assert.equal(res[7].display, '0xFF');
  assert.equal(res[7].copyValue, '0xFF');
  assert.equal(res[8].display, '0b1010');
  assert.equal(res[8].copyValue, '0b1010');
});

test('scratchMathCompute: IEEE-754 f32bits and fromf32bits', () => {
  const direct = formatF32Bits(1.5);
  assert.equal(direct.hex, '0x3FC00000');
  assert.equal(direct.u32, 0x3fc00000);
  assert.match(direct.breakdown, /S=0 \| E=01111111 \(127\) \| T=10000000000000000000000/);
  assert.equal(fromF32Bits(0x3fc00000), 1.5);

  const res = evaluateScratchText([
    'bits = f32bits(1.5)',
    'fromf32bits(0x3FC00000) =',
    'fromf32bits(bits) =',
  ].join('\n'));

  assert.equal(res[0].display, '0x3FC00000');
  assert.match(res[0].hint ?? '', /S=0 \| E=01111111/);
  assert.equal(res[1].display, '1.5');
  assert.equal(res[1].hint, '3/2');
  assert.equal(res[2].display, '1.5');
});

test('scratchMathCompute: smart display and rational fraction hints', () => {
  assert.equal(approximateFraction(0.375), '3/8');
  assert.equal(approximateFraction(-0.625), '-5/8');
  assert.equal(approximateFraction(Math.PI), null);
  assert.equal(approximateFraction(5), null);

  const f = formatSmartNumber(0.1 + 0.2);
  assert.equal(f.display, '0.3');
  assert.equal(f.fractionHint, '3/10');

  const res = evaluateScratchText('0.375 =');
  assert.equal(res[0].display, '0.375');
  assert.equal(res[0].hint, '3/8');
});

test('scratchMathCompute: graceful error handling and skipping prose/LaTeX lines', () => {
  const res = evaluateScratchText([
    'Step 1: $\\frac{1}{2}$',
    'Plain English derivation note',
    '= 2 +',
    '1 / 0 =',
    'det([[1, 2]]) =',
    'a = 10',
    'a + 5 =',
  ].join('\n'));

  assert.equal(res.length, 5);
  assert.equal(res[0].status, 'error');
  assert.equal(res[1].status, 'error');
  assert.match(res[1].error ?? '', /Division by zero/);
  assert.equal(res[2].status, 'error');
  assert.match(res[2].error ?? '', /square matrix/);
  assert.equal(res[3].status, 'ok');
  assert.equal(res[3].display, '10');
  assert.equal(res[4].status, 'ok');
  assert.equal(res[4].display, '15');
});

test('ScratchLatexNotepad SSR renders Live Compute strip, compute chips, and preserves LaTeX preview', async () => {
  const { ScratchLatexNotepad } = await import('../../components/math/scratch/ScratchLatexNotepad.tsx');
  const html = renderHtml(
    React.createElement(ScratchLatexNotepad, {
      courseId: 'ieee754',
      notesText: 'f32bits(1.5) =\n0.375 =\n\\frac{3}{8}',
      noHintsMode: false,
      onChangeNotes: () => {},
    })
  );
  assert.match(html, /scratch-live-compute/);
  assert.match(html, /0x3FC00000/);
  assert.match(html, /3\/8/);
  assert.match(html, /scratch-compute-copy-0/);
  assert.match(html, /det\(\.\.\.\) =/);
  assert.match(html, /f32bits\(\.\.\.\) =/);
  assert.match(html, /scratch-notepad-preview/);
});
