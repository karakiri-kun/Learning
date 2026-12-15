import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BinarySciFoundationsLab } from '../../components/math/BinarySciFoundationsLab.tsx';
import { SCI2_FOUNDATION_MISSIONS } from './foundationsEngine.ts';

test('binary scientific notation shows each point position while clearly keeping the value invariant', () => {
  const expected = [
    { step: 0, binary: '110', fraction: '1', exponent: '0' },
    { step: 1, binary: '11', fraction: '01', exponent: '1' },
    { step: 2, binary: '1', fraction: '101', exponent: '2' },
  ];

  for (const state of expected) {
    const html = renderToStaticMarkup(
      React.createElement(BinarySciFoundationsLab, {
        value: { fracMask: 0, exp: 0, slideStep: state.step },
        progressiveStage: 0,
        onChange: () => {},
      })
    );

    assert.match(html, new RegExp(`>${state.binary}<`));
    assert.match(html, new RegExp(`>${state.fraction}<`));
    assert.match(html, new RegExp(`<sup>${state.exponent}</sup>`));
    assert.match(html, /data-testid="sci2-invariant-value"[^>]*>6\.5<\/span>/);
    assert.match(html, /decimal value stays 6\.5/);
  }
});

test('binary scientific notation mission only accepts the normalized point position', () => {
  const mission = SCI2_FOUNDATION_MISSIONS[0];
  assert.equal(mission.check({ fracMask: 0, exp: 0, slideStep: 0 }), false);
  assert.equal(mission.check({ fracMask: 0, exp: 0, slideStep: 1 }), false);
  assert.equal(mission.check({ fracMask: 0, exp: 0, slideStep: 2 }), true);
});
