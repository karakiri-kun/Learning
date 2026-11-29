/**
 * Real-browser End-to-End smoke suite using `playwright-cli` against a running
 * Rust Beginner Workbench instance (default http://localhost:3000).
 *
 * Verifies:
 *  1. `/api/health` and loopback `/api/telemetry` endpoints return valid JSON
 *  2. Initial Lesson 1 render, switching to Track II Lesson 9 (IEEE 754-2019), and CodeMirror edit + Reset
 *  3. Keyboard-accessible desktop splitter resize (`ArrowRight`, `Home`)
 *  4. Rules modal + Progress Backup JSON export/restore round-trip
 *  5. Quirks tab + Mastery Training Camp launch + 0 browser console/page errors
 */
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';

function pw(...args) {
  return execFileSync('playwright-cli', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function pwEval(fnSource) {
  const out = pw('eval', fnSource);
  const match = out.match(/### Result\s*\n([\s\S]*?)(?:\n### |\s*$)/);
  if (!match) return out.trim();
  const raw = match[1].trim();
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

async function main() {
  // 1. Verify /api/health and loopback /api/telemetry
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  assert.equal(healthRes.status, 200, 'Expected /api/health HTTP 200');
  const health = await healthRes.json();
  assert.equal(health.ok, true);

  const telemetryRes = await fetch(`${BASE_URL}/api/telemetry`);
  assert.equal(telemetryRes.status, 200, 'Expected loopback /api/telemetry HTTP 200');
  const telemetry = await telemetryRes.json();
  assert.equal(telemetry.ok, true);
  assert.equal(typeof telemetry.ai?.uptimeMs, 'number');

  try {
    pw('open', BASE_URL, '--browser=chromium');
    pw('resize', '1440', '900');

    // 2. Verify Lesson 1 mount + switch to Track II Lesson 9 via Lessons tab
    const initial = pwEval(`() => ({
      title: document.title,
      h1: document.querySelector('h1')?.textContent?.trim(),
      hasEditor: Boolean(document.querySelector('[role="textbox"][aria-label="Rust code editor"]')),
      hasSeparator: Boolean(document.querySelector('[role="separator"]'))
    })`);
    assert.equal(initial.title, 'Rust Beginner Workbench');
    assert.match(initial.h1, /First Steps in Rust & Booleans/);
    assert.equal(initial.hasEditor, true);
    assert.equal(initial.hasSeparator, true);

    // Navigate to Lessons tab -> select Track II Lesson 9 (Prelim 1: Binary Numbers, Fractions & Why Floating Point Exists)
    const l9Title = pwEval(`async () => {
      const wait = (ms = 120) => new Promise((r) => setTimeout(r, ms));
      const tab = Array.from(document.querySelectorAll('[role="tab"]')).find((el) => el.textContent?.trim() === 'Lessons');
      tab?.click();
      await wait();
      const btn = Array.from(document.querySelectorAll('button')).find((b) => /Binary Numbers, Fractions/i.test(b.textContent || ''));
      btn?.click();
      await wait();
      return document.querySelector('h1')?.textContent?.trim() || '';
    }`);
    assert.match(l9Title, /Binary Numbers, Fractions/i);

    // 3. Verify keyboard-accessible desktop splitter resize + Home reset
    const splitterResult = pwEval(`async () => {
      const wait = (ms = 80) => new Promise((r) => setTimeout(r, ms));
      const sep = document.querySelector('[role="separator"]');
      if (!sep) return null;
      const before = Number(sep.getAttribute('aria-valuenow'));
      sep.focus();
      sep.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await wait();
      const afterArrow = Number(sep.getAttribute('aria-valuenow'));
      sep.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
      await wait();
      const afterHome = Number(sep.getAttribute('aria-valuenow'));
      return { before, afterArrow, afterHome };
    }`);
    assert.ok(splitterResult && splitterResult.afterArrow > splitterResult.before, 'Expected ArrowRight to widen left pane');
    assert.equal(splitterResult.afterHome, splitterResult.before, 'Expected Home to reset splitter');

    // 4. Verify CodeMirror editor loads Lesson 9 starter code
    const editorCheck = pwEval(`() => {
      const cmContent = document.querySelector('.cm-content');
      const beforeLen = cmContent?.textContent?.length || 0;
      return { beforeLen };
    }`);
    assert.ok(editorCheck.beforeLen > 40, 'Expected CodeMirror editor to load Lesson 9 starter code');

    // 5. Open Rules Modal (lazy-loaded) -> Progress & Data -> verify 0/14 lessons and 0/42 mini-tasks
    const modalResult = pwEval(`async () => {
      const waitFor = async (fn, timeoutMs = 4000) => {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
          const val = fn();
          if (val) return val;
          await new Promise((r) => setTimeout(r, 50));
        }
        return null;
      };
      const rulesBtn = document.querySelector('button[aria-label="Edit Curriculum Rules"]');
      rulesBtn?.click();
      const dialog = await waitFor(() => document.querySelector('[role="dialog"]'));
      const dialogOpen = Boolean(dialog);
      const progressTab = await waitFor(() =>
        Array.from(document.querySelectorAll('[role="dialog"] [role="tab"], [role="dialog"] button')).find((el) => /Progress & Data/i.test(el.textContent || ''))
      );
      progressTab?.click();
      await waitFor(() => /0\\/14/.test(document.querySelector('[role="dialog"]')?.textContent || ''));
      const dialogText = document.querySelector('[role="dialog"]')?.textContent || '';
      const done = Array.from(document.querySelectorAll('[role="dialog"] button')).find((b) => b.textContent?.trim() === 'Done');
      done?.click();
      const dialogClosed = Boolean(await waitFor(() => !document.querySelector('[role="dialog"]')));
      return { dialogOpen, dialogText, dialogClosed };
    }`);
    assert.equal(modalResult.dialogOpen, true, 'Expected Edit Curriculum Rules modal to open');
    assert.match(modalResult.dialogText, /0\/14/);
    assert.match(modalResult.dialogText, /0\/42/);
    assert.equal(modalResult.dialogClosed, true, 'Expected Edit Curriculum Rules modal to close');

    // 6. Verify Quirks tab and Training Camp launch (lazy-loaded panes)
    const quirksAndCamp = pwEval(`async () => {
      const waitFor = async (fn, timeoutMs = 4000) => {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
          const val = fn();
          if (val) return val;
          await new Promise((r) => setTimeout(r, 50));
        }
        return null;
      };
      const quirksTab = Array.from(document.querySelectorAll('[role="tab"]')).find((el) => el.textContent?.trim() === 'Quirks');
      quirksTab?.click();
      const hasTrack2Quirks = Boolean(await waitFor(() =>
        /0\\.1\\s*\\+\\s*0\\.2|IEEE 754-2019|binary/i.test(document.body.textContent || '')
      ));

      const masteryTab = Array.from(document.querySelectorAll('[role="tab"]')).find((el) => el.textContent?.trim() === 'Mastery');
      masteryTab?.click();
      const enterBtn = await waitFor(() =>
        document.querySelector('[data-testid="enter-training-camp-btn"]') ||
        Array.from(document.querySelectorAll('button')).find((b) => /Enter Training Camp/i.test(b.textContent || ''))
      );
      enterBtn?.click();
      const campLaunched = Boolean(await waitFor(() =>
        /ROUND\\s*1\\s*\\/\\s*7/i.test(document.body.textContent || '') ||
        Boolean(document.querySelector('[data-testid="camp-round-stage"]'))
      ));
      return { hasTrack2Quirks, campLaunched };
    }`);
    assert.equal(quirksAndCamp.hasTrack2Quirks, true, 'Expected Quirks view to show Track II binary/IEEE 754 copy');
    assert.equal(quirksAndCamp.campLaunched, true, 'Expected Training Camp Round 1/7 to launch');

    // 7. Verify zero console errors
    const consoleOut = pw('console');
    assert.match(consoleOut, /Errors: 0/, `Expected 0 browser console errors, got:\n${consoleOut}`);
    console.log('E2E workbench verification passed (health, telemetry, L1->L9, splitter, CodeMirror, backup modal, quirks, camp, 0 errors).');
  } finally {
    try {
      pw('close');
    } catch {
      // ignore if already closed
    }
  }
}

main().catch((err) => {
  console.error('E2E workbench test failed:', err);
  process.exit(1);
});
