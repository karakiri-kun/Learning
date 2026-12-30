import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyChessMoveSound, playChessMoveSound } from './chessSoundEffects.ts';

test('classifyChessMoveSound prioritizes check over capture and move', () => {
  assert.equal(classifyChessMoveSound({ san: 'Qxf7#' }), 'check');
  assert.equal(classifyChessMoveSound({ san: 'Bb5+' }), 'check');
  assert.equal(classifyChessMoveSound({ san: 'Bxc6+', captured: 'n' }), 'check');
});

test('classifyChessMoveSound classifies captures and quiet moves', () => {
  assert.equal(classifyChessMoveSound({ san: 'dxc4', captured: 'p' }), 'capture');
  assert.equal(classifyChessMoveSound({ san: 'Nxf3', captured: 'n' }), 'capture');
  assert.equal(classifyChessMoveSound({ san: 'e4' }), 'move');
  assert.equal(classifyChessMoveSound({}), 'move');
});

test('playChessMoveSound is a safe no-op in Node/SSR without window', () => {
  assert.equal(typeof window, 'undefined');
  assert.doesNotThrow(() => playChessMoveSound('move'));
  assert.doesNotThrow(() => playChessMoveSound('capture'));
  assert.doesNotThrow(() => playChessMoveSound('check'));
  assert.doesNotThrow(() => playChessMoveSound('offline'));
  assert.doesNotThrow(() => playChessMoveSound('complete'));
});
