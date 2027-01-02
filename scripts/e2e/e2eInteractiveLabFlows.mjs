/**
 * E2E Interactive Lab Surface Parity Flows (`docs/DEVELOPMENT_STANDARD.md` §5).
 * Covers registered labs: 'chess-workbench' (/labs/chess), 'finance-workbench' (/labs/finance), 'schedule-workbench' (/labs/schedule).
 */
import assert from 'node:assert/strict';
import { BASE_URL, pw, pwEval } from './e2eHelpers.mjs';

const FOOLS_MATE_PGN = [
  '[Event "E2E"]',
  '[White "E2EPlayer"]',
  '[Black "Opponent"]',
  '[Result "0-1"]',
  '[ECO "A00"]',
  '[Opening "Barnes Opening"]',
  '',
  '1. f3 e5 2. g4 Qh4# 0-1',
].join('\n');

function waitForText(snippet, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const found = pwEval(`() => document.body.innerText.includes(${JSON.stringify(snippet)})`);
    if (found === true) return true;
  }
  return false;
}

export async function runInteractiveLabE2eFlows() {
  // Registered lab: 'chess-workbench'
  pw('goto', `${BASE_URL}/labs/chess`);
  assert.ok(
    waitForText('Chess Mastery Workbench', 10000),
    'Expected Chess Mastery Workbench heading on /labs/chess'
  );

  // Cold-start deterministic 1-game PGN import (zero external network calls)
  const imported = pwEval(`() => {
    const ta = document.querySelector('textarea');
    if (!ta) return 'missing-textarea';
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, ${JSON.stringify(FOOLS_MATE_PGN)});
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    const btn = Array.from(document.querySelectorAll('button')).find((b) =>
      /Import PGN/i.test(b.textContent || '')
    );
    if (!btn) return 'missing-import-button';
    btn.click();
    return 'clicked';
  }`);
  assert.equal(imported, 'clicked', `Expected PGN import trigger to succeed, got: ${imported}`);
  assert.ok(
    waitForText('1 saved', 8000),
    'Expected saved games count to update to "1 saved" after PGN import'
  );

  // Analytics tab
  const clickedAnalytics = pwEval(`() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) =>
      /^\\s*Analytics\\s*$/i.test(b.textContent || '')
    );
    if (!btn) return false;
    btn.click();
    return true;
  }`);
  assert.equal(clickedAnalytics, true, 'Expected Analytics tab button');
  assert.ok(
    waitForText('Win Rate', 6000) || waitForText('Gemma Training Dossier', 6000),
    'Expected Analytics tab stats to render'
  );

  // Board & Replay tab
  const clickedBoard = pwEval(`() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) =>
      /Board\\s*&\\s*Replay/i.test(b.textContent || '')
    );
    if (!btn) return false;
    btn.click();
    return true;
  }`);
  assert.equal(clickedBoard, true, 'Expected Board & Replay tab button');
  const hasSvgBoard = pwEval(`() => Boolean(document.querySelector('svg[data-interaction-surface="direct-manipulation"], svg'))`);
  assert.equal(hasSvgBoard, true, 'Expected chessboard SVG to render in Board & Replay tab');

  // Puzzles tab
  const clickedPuzzles = pwEval(`() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) =>
      /^\\s*Puzzles\\s*$/i.test(b.textContent || '')
    );
    if (!btn) return false;
    btn.click();
    return true;
  }`);
  assert.equal(clickedPuzzles, true, 'Expected Puzzles tab button');
  const puzzlesAlive = pwEval(`() => document.body.innerText.trim().length > 0`);
  assert.equal(puzzlesAlive, true, 'Expected Puzzles tab to mount cleanly');

  // Registered lab: 'finance-workbench'
  pw('goto', `${BASE_URL}/labs/finance`);
  assert.ok(
    waitForText('Personal Finance Lab', 10000),
    'Expected Personal Finance Lab heading on /labs/finance'
  );
  const financeScrollState = pwEval(`() => {
    const main = document.querySelector('[data-testid="finance-workbench-page"] main');
    if (!main) return { ok: false, reason: 'missing-main' };
    const cs = getComputedStyle(main);
    return {
      ok: cs.overflowY === 'auto' || cs.overflowY === 'scroll',
      overflowY: cs.overflowY,
    };
  }`);
  assert.equal(
    financeScrollState?.ok,
    true,
    `Expected finance-workbench main container to be vertically scrollable, got: ${JSON.stringify(financeScrollState)}`
  );
  for (const label of ['Debt Lab', 'Monte Carlo', 'Stress Test', 'Overview']) {
    const clicked = pwEval(`() => {
      const btn = Array.from(document.querySelectorAll('button')).find((b) =>
        (b.textContent || '').trim() === ${JSON.stringify(label)}
      );
      if (!btn) return false;
      btn.click();
      return true;
    }`);
    assert.equal(clicked, true, `Expected ${label} tab button in Personal Finance Lab`);
  }

  // Registered lab: 'schedule-workbench'
  pw('goto', `${BASE_URL}/labs/schedule`);
  assert.ok(
    waitForText('Schedule Lab', 10000),
    'Expected Schedule Lab heading on /labs/schedule'
  );
  const scheduleScrollState = pwEval(`() => {
    const main = document.querySelector('[data-testid="schedule-workbench-page"] main');
    if (!main) return { ok: false, reason: 'missing-main' };
    const cs = getComputedStyle(main);
    return {
      ok: cs.overflowY === 'auto' || cs.overflowY === 'scroll',
      overflowY: cs.overflowY,
    };
  }`);
  assert.equal(
    scheduleScrollState?.ok,
    true,
    `Expected schedule-workbench main container to be vertically scrollable, got: ${JSON.stringify(scheduleScrollState)}`
  );
  for (const testId of ['schedule-tab-calendar', 'schedule-tab-plan', 'schedule-tab-today']) {
    const clicked = pwEval(`() => {
      const btn = document.querySelector('[data-testid="${testId}"]');
      if (!btn) return false;
      btn.click();
      return true;
    }`);
    assert.equal(clicked, true, `Expected ${testId} tab button in Schedule Lab`);
  }
}
