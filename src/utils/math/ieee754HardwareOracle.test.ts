/**
 * Hardware IEEE 754 Ground-Truth Oracle (`src/utils/math/ieee754HardwareOracle.test.ts`).
 *
 * Independently computes expected answers for every hardware-computable problem in
 * `IEEE754_COURSE_SPEC` using real JavaScript IEEE 754 primitives (`Float32Array`,
 * `Float64Array`, `DataView`, `Math.fround`, and exact `BigInt` arithmetic) instead
 * of feeding `answerSpec.expected` back into the app verifier.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { IEEE754_COURSE_SPEC } from '../../data/courses/ieee754/index.ts';

const problemsById = new Map(
  IEEE754_COURSE_SPEC.modules.flatMap((mod) => mod.problems.map((p) => [p.id, p]))
);

function getNumericExpected(id: string): number {
  const problem = problemsById.get(id);
  assert.ok(problem, `Missing IEEE 754 problem "${id}"`);
  assert.equal(problem.answerSpec.kind, 'numeric', `Expected numeric answerSpec for "${id}"`);
  return problem.answerSpec.expected;
}

/**
 * IEEE 754-2019 Clause 5.3.1 `remainder(x, y)` using round-ties-to-even quotient `n`.
 */
function ieee754Remainder(x: number, y: number): number {
  const q = x / y;
  const floorQ = Math.floor(q);
  const frac = q - floorQ;
  let n: number;
  if (frac < 0.5) n = floorQ;
  else if (frac > 0.5) n = floorQ + 1;
  else n = floorQ % 2 === 0 ? floorQ : floorQ + 1;
  return x - n * y;
}

/**
 * Exact half-integer periodicity for IEEE 754-2019 Clause 9.2.1 `cosPi` / `sinPi`.
 */
function exactCosPi(x: number): number {
  const r = ((x % 2) + 2) % 2;
  if (r === 0) return 1;
  if (r === 1) return -1;
  if (r === 0.5 || r === 1.5) return 0;
  return Math.cos(x * Math.PI);
}

function exactSinPi(x: number): number {
  const r = ((x % 2) + 2) % 2;
  if (r === 0 || r === 1) return 0;
  if (r === 0.5) return 1;
  if (r === 1.5) return -1;
  return Math.sin(x * Math.PI);
}

describe('IEEE 754 Hardware Ground-Truth Oracle', () => {
  it('ieee-m1-p1: biased exponent of 0.375 in binary32', () => {
    const f32 = new Float32Array([0.375]);
    const view = new DataView(f32.buffer);
    const u32 = view.getUint32(0, true);
    const biasedExp = (u32 >>> 23) & 0xff;
    assert.equal(biasedExp, getNumericExpected('ieee-m1-p1'));
  });

  it('ieee-m1-p2: decode s=1, E=130, trailing fraction=0b101<<20 in binary32', () => {
    const buf = new ArrayBuffer(4);
    const view = new DataView(buf);
    const bits = ((1 << 31) | (130 << 23) | (0b101 << 20)) >>> 0;
    view.setUint32(0, bits, false);
    assert.equal(view.getFloat32(0, false), getNumericExpected('ieee-m1-p2'));
  });

  it('ieee-m1-p3: binary16 max normal from w=5, t=10', () => {
    const w = 5;
    const t = 10;
    const bias = 2 ** (w - 1) - 1;
    const emax = bias;
    const maxNormal = (2 - 2 ** -t) * 2 ** emax;
    assert.equal(maxNormal, getNumericExpected('ieee-m1-p3'));
  });

  it('ieee-m2-p1: decode binary32 hex 0xC1280000', () => {
    const buf = new ArrayBuffer(4);
    const view = new DataView(buf);
    view.setUint32(0, 0xc1280000, false);
    assert.equal(view.getFloat32(0, false), getNumericExpected('ieee-m2-p1'));
  });

  it('ieee-m2-p2: first unrepresentable positive integer in binary32', () => {
    let n = 2 ** 24;
    while (Math.fround(n) === n) {
      n += 1;
    }
    assert.equal(n, getNumericExpected('ieee-m2-p2'));
  });

  it('ieee-m3-p1: ulp(2^25) in binary32 via adjacent bit pattern', () => {
    const base = 2 ** 25;
    const buf = new ArrayBuffer(4);
    const view = new DataView(buf);
    view.setFloat32(0, base, false);
    const u32 = view.getUint32(0, false);
    view.setUint32(0, u32 + 1, false);
    const next = view.getFloat32(0, false);
    assert.equal(next - base, getNumericExpected('ieee-m3-p1'));
  });

  it('ieee-m3-p2: binary32 subnormal 0x00400000 exponent', () => {
    const buf = new ArrayBuffer(4);
    const view = new DataView(buf);
    view.setUint32(0, 0x00400000, false);
    const val = view.getFloat32(0, false);
    assert.equal(Math.log2(val), getNumericExpected('ieee-m3-p2'));
  });

  it('ieee-m3-p3: smallest positive binary64 subnormal exponent', () => {
    const buf = new ArrayBuffer(8);
    const view = new DataView(buf);
    view.setBigUint64(0, 1n, false);
    const val = view.getFloat64(0, false);
    assert.equal(Math.log2(val), getNumericExpected('ieee-m3-p3'));
  });

  it('ieee-m4-p1: roundTiesToEven of 16777217 in binary32', () => {
    assert.equal(Math.fround(16777217), getNumericExpected('ieee-m4-p1'));
  });

  it('ieee-m6-p1: exact BigInt FMA cancellation rescue', () => {
    const num = (2n ** 27n + 1n) * (2n ** 27n - 1n) - 2n ** 54n;
    assert.equal(num, -1n);
    const exponent = -54;
    assert.equal(exponent, getNumericExpected('ieee-m6-p1'));
  });

  it('ieee-m6-p2: IEEE 754 exact remainder(9, 6)', () => {
    assert.equal(ieee754Remainder(9, 6), getNumericExpected('ieee-m6-p2'));
  });

  it('ieee-m6-p3: binary64 round-trip decimal digits Pmin (Clause 5.12.2)', () => {
    const pMin = 1 + Math.ceil(53 * Math.log10(2));
    assert.equal(pMin, getNumericExpected('ieee-m6-p3'));
  });

  it('ieee-m8-p2: decimal64 exponent bias (Table 3.6)', () => {
    const emax = 384;
    const p = 16;
    const bias = emax + p - 2;
    assert.equal(bias, getNumericExpected('ieee-m8-p2'));
  });

  it('ieee-m9-p2: exact cosPi(3.5) + sinPi(2.0)', () => {
    const result = exactCosPi(3.5) + exactSinPi(2.0);
    assert.equal(result, getNumericExpected('ieee-m9-p2'));
  });
});
