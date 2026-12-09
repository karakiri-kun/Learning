import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  computeBitwise8,
  computeSignExtendI8ToI16,
  decodeIeee754Bits,
  encodeFloatToBits,
  toggleBitAt,
} from './ieee754Bits.ts';
import { Ieee754BitLab } from '../../components/visualizers/Ieee754BitLab.tsx';
import { RustBitwiseLab } from '../../components/visualizers/RustBitwiseLab.tsx';

test('ieee754Bits decodes f32/f64 Normal, Subnormal, -0.0, +Inf, qNaN, sNaN and bit flips accurately', () => {
  const one32 = decodeIeee754Bits(0x3f80_0000n, 'f32');
  assert.equal(one32.classification, 'Normal');
  assert.equal(one32.sign, 0);
  assert.equal(one32.exponentRaw, 127);
  assert.equal(one32.unbiasedExponent, 0);
  assert.equal(one32.decimalDisplay, '1');
  assert.match(one32.rustSnippet, /f32::from_bits\(0x3F800000_u32\)/);

  // Flip sign bit -> -1.0
  const negOne = decodeIeee754Bits(toggleBitAt(0x3f80_0000n, 31), 'f32');
  assert.equal(negOne.sign, 1);
  assert.equal(negOne.decimalDisplay, '-1');

  // Signed zero, Subnormal, +Inf, qNaN, sNaN
  assert.equal(decodeIeee754Bits(0x8000_0000n, 'f32').classification, '-0.0');
  assert.equal(decodeIeee754Bits(0x0000_0001n, 'f32').classification, 'Subnormal');
  assert.equal(decodeIeee754Bits(0x7f80_0000n, 'f32').classification, '+Infinity');
  assert.equal(decodeIeee754Bits(0x7fc0_0000n, 'f32').classification, 'qNaN');
  assert.equal(decodeIeee754Bits(0x7f80_0001n, 'f32').classification, 'sNaN');

  // binary64 round-trip
  const piBits = encodeFloatToBits(Math.PI, 'f64');
  const piDecoded = decodeIeee754Bits(piBits, 'f64');
  assert.equal(piDecoded.classification, 'Normal');
  assert.equal(piDecoded.bias, 1023);
  assert.match(piDecoded.rustSnippet, /f64::from_bits/);
});

test('Rust bitwise ops and i8->i16 sign extension match two-complement semantics', () => {
  // 0xA5 = 165u8 = -91i8
  const logical = computeBitwise8(0xa5, 'shr-logical', 2);
  assert.equal(logical.resultU8, 0x29);

  const arith = computeBitwise8(0xa5, 'shr-arith', 2);
  assert.equal(arith.resultU8, 0xe9); // sign bit 1 shifted in
  assert.equal(arith.resultI8, -23);

  const masked = computeBitwise8(0xa5, 'and', 0x0f);
  assert.equal(masked.resultU8, 0x05);

  const extNeg = computeSignExtendI8ToI16(0xa5);
  assert.equal(extNeg.signBit, 1);
  assert.equal(extNeg.i8Value, -91);
  assert.equal(extNeg.hex16, '0xFFA5');

  const extPos = computeSignExtendI8ToI16(0x25);
  assert.equal(extPos.signBit, 0);
  assert.equal(extPos.hex16, '0x0025');
});

test('Ieee754BitLab and RustBitwiseLab SSR-render cleanly', () => {
  const ieeeHtml = renderToStaticMarkup(
    React.createElement(Ieee754BitLab, { initialFormat: 'f32', initialPresetId: 'point-one' })
  );
  assert.match(ieeeHtml, /IEEE 754-2019 Bit-Flipper/);
  assert.match(ieeeHtml, /0x3DCCCCCD/);
  assert.match(ieeeHtml, /f32::from_bits/);

  const rustHtml = renderToStaticMarkup(
    React.createElement(RustBitwiseLab, { initialMode: 'cast' })
  );
  assert.match(rustHtml, /Rust Bitwise/);
  assert.match(rustHtml, /Truncation: u16 as u8/);
  assert.match(rustHtml, /Sign-Extension: i8 as i16/);
});

test('Signals DSP math computes z/s-plane Bode peaks, BIBO stability, CT/DT convolution, and SSR-renders labs', async () => {
  const {
    evaluateCtConvolution,
    evaluateDtConvolution,
    evaluateSPlaneSystem,
    evaluateZPlaneSystem,
  } = await import('./signalsDspMath.ts');
  const { DraggablePoleZeroBode } = await import('../../components/visualizers/DraggablePoleZeroBode.tsx');
  const { AnimatedConvolutionLab } = await import('../../components/visualizers/AnimatedConvolutionLab.tsx');

  // z-plane: moving pole closer to unit circle increases Bode resonance peak
  const damped = evaluateZPlaneSystem({ radius: 0.5, angleDeg: 60, causal: true, zeroMode: 'none' });
  const resonant = evaluateZPlaneSystem({ radius: 0.94, angleDeg: 60, causal: true, zeroMode: 'none' });
  const unstable = evaluateZPlaneSystem({ radius: 1.1, angleDeg: 60, causal: true, zeroMode: 'none' });
  assert.equal(damped.isBiboStable, true);
  assert.equal(unstable.isBiboStable, false);
  assert.ok(resonant.peakDb > damped.peakDb + 8);

  // s-plane: LHP stable vs RHP unstable
  const sStable = evaluateSPlaneSystem({ sigma0: -0.5, omega0: 3.0, rocMode: 'causal' });
  const sUnstable = evaluateSPlaneSystem({ sigma0: 0.4, omega0: 3.0, rocMode: 'causal' });
  assert.equal(sStable.isBiboStable, true);
  assert.equal(sUnstable.isBiboStable, false);
  assert.ok((sStable.zeta ?? 0) > 0);

  // CT Exp convolution analytical identity: y(ln(2)) = 0.5 - 0.25 = 0.25 (peak!)
  const ctExp = evaluateCtConvolution('exp', Math.LN2);
  assert.ok(Math.abs(ctExp.currentY - 0.25) < 1e-4);
  assert.ok(ctExp.samples.some((s) => s.overlap > 0.1));

  // DT Box*Box at n=2 has exact overlap 3
  const dtBox = evaluateDtConvolution('box', 2);
  assert.equal(dtBox.currentY, 3);

  const zHtml = renderToStaticMarkup(React.createElement(DraggablePoleZeroBode, { domain: 'z' }));
  assert.match(zHtml, /Draggable z-Plane Poles/);
  assert.match(zHtml, /Bode \|H\| \(dB\)/);

  const convHtml = renderToStaticMarkup(React.createElement(AnimatedConvolutionLab));
  assert.match(convHtml, /Flip &amp; Slide/);
  assert.match(convHtml, /Play/);
});

test('Upgrade C: BayesAreaVisualizer, CorrelationEllipseVisualizer, and MarkovTransitionGraph SSR-render cleanly', async () => {
  const { BayesAreaVisualizer } = await import('../../components/visualizers/BayesAreaVisualizer.tsx');
  const { CorrelationEllipseVisualizer } = await import('../../components/visualizers/CorrelationEllipseVisualizer.tsx');
  const { MarkovTransitionGraph } = await import('../../components/visualizers/MarkovTransitionGraph.tsx');

  const bayesHtml = renderToStaticMarkup(React.createElement(BayesAreaVisualizer));
  assert.match(bayesHtml, /2D Bayes Area Square/);
  assert.match(bayesHtml, /Sensitivity P\(\+\|D\)/);
  assert.match(bayesHtml, /Posterior P\(D \| \+\)/);

  const corrHtml = renderToStaticMarkup(React.createElement(CorrelationEllipseVisualizer));
  assert.match(corrHtml, /2D Correlation Ellipse/);
  assert.match(corrHtml, /<ellipse/);

  const markovHtml = renderToStaticMarkup(
    React.createElement(MarkovTransitionGraph, {
      matrix: [
        [0.7, 0.3],
        [0.4, 0.6],
      ],
      stateProbs: [0.58, 0.42],
      labels: ['Up', 'Down'],
      stepN: 3,
    })
  );
  assert.match(markovHtml, /State-Transition Graph/);
  assert.match(markovHtml, /58%/);
  assert.match(markovHtml, /42%/);
});
