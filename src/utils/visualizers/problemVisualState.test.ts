import test from 'node:test';
import assert from 'node:assert/strict';
import { getMathCourseSpec } from '../../data/courses/mathCourses.ts';
import {
  buildGeneralVisualBridgeSummary,
  buildIeeeDraftPreview,
  extractSendValueFromIeeeDecoded,
  getIeeeProblemProfile,
  parseLiveAnswerCandidate,
} from './problemVisualState.ts';

test('parseLiveAnswerCandidate evaluates decimals, fractions, expressions, and hex literals safely', () => {
  assert.equal(parseLiveAnswerCandidate('125').value, 125);
  assert.equal(parseLiveAnswerCandidate('0xC1280000').value, 0xc1280000);
  assert.equal(parseLiveAnswerCandidate('0xC1280000').isHex, true);
  assert.ok(Math.abs((parseLiveAnswerCandidate('11/16').value ?? 0) - 0.6875) < 1e-9);
  assert.equal(parseLiveAnswerCandidate('').ok, false);
  assert.equal(parseLiveAnswerCandidate('not math!').ok, false);
});

test('getIeeeProblemProfile highlights relevant fields and provides non-spoiler setup presets', () => {
  const ieee = getMathCourseSpec('ieee754');
  const p1 = ieee.modules[0].problems[0]; // ieee-m1-p1 (asks for 125)
  const prof1 = getIeeeProblemProfile(p1);
  assert.equal(prof1.focusField, 'exponent');
  assert.equal(prof1.sendMetric, 'exponent');
  // Setup starts on 1.5 * 2^0 (E=127), NOT pre-solved on E=125
  assert.equal(extractSendValueFromIeeeDecoded(prof1.sendMetric, prof1.setupBits32, 'f32'), '127');

  const pSub = ieee.modules[2].problems[1]; // ieee-m3-p2 (subnormal)
  const profSub = getIeeeProblemProfile(pSub);
  assert.equal(profSub.focusField, 'subnormal');
  assert.equal(profSub.sendMetric, 'unbiased-exp');
});

test('buildIeeeDraftPreview gives live real-time equation feedback for learner drafts without spoiling', () => {
  const ieee = getMathCourseSpec('ieee754');
  const p1 = ieee.modules[0].problems[0];
  const prof1 = getIeeeProblemProfile(p1);

  const previewWrong = buildIeeeDraftPreview(p1, parseLiveAnswerCandidate('129'), 'f32', prof1.setupBits32);
  assert.ok(previewWrong);
  assert.match(previewWrong, /e = 129 − 127 = 2/);
  assert.match(previewWrong, /= 6/);

  const previewRight = buildIeeeDraftPreview(p1, parseLiveAnswerCandidate('125'), 'f32', prof1.setupBits32);
  assert.ok(previewRight);
  assert.match(previewRight, /e = 125 − 127 = -2/);
  assert.match(previewRight, /= 0\.375/);
});

test('buildGeneralVisualBridgeSummary generates live probability, signals, and linear-algebra probes', () => {
  const prob = getMathCourseSpec('probability').modules[0].problems[0];
  const probProbe = buildGeneralVisualBridgeSummary(prob, '3/8', null);
  assert.equal(probProbe.courseId, 'probability');
  assert.equal(probProbe.statusTone, 'probing');
  assert.match(probProbe.headline, /37\.5%/);

  const la = getMathCourseSpec('linear-algebra').modules[0].problems[0];
  const laProbe = buildGeneralVisualBridgeSummary(la, '-1.1', null);
  assert.equal(laProbe.courseId, 'linear-algebra');
  assert.equal(laProbe.statusTone, 'probing');
  assert.match(laProbe.headline, /-1\.1/);
});
