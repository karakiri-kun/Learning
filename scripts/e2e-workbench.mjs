/**
 * Full-Loop Real-Browser End-to-End Suite using `playwright-cli` against a running
 * Rust Beginner Workbench instance (default http://localhost:3000).
 *
 * Verifies the complete learner loop end-to-end:
 *  1. `/api/health` and loopback `/api/telemetry` endpoints return valid JSON
 *  2. Lesson 1 mount + load Step 3 ("Fix the Error") into CodeMirror + click `Run with rustc`
 *     -> verifies real `rustc` compile error (`E0308`) renders and `l1-t3` is NOT marked complete
 *  3. Edit CodeMirror live with a valid shadowing fix + click `Run with rustc`
 *     -> verifies real `rustc` stdout (`is_active = true, allowed = true`), green `"Step 3 passed!"`
 *        banner, and `localStorage` persistence (`rbw.completedTasks.v2` + `verifiedRevision`)
 *  4. Full page reload -> verifies `1/3 done` and edited code persist across reload
 *  5. Trigger `Check My Code` -> verifies live `/api/tutor/stream` SSE completes and renders
 *     `"Step 3 Verified!"` in the UI
 *  6. Track II (Lesson 9) & Track III (Lesson 11) navigation + keyboard splitter resize (`ArrowRight`, `Home`)
 *  7. Rules modal -> Progress & Data -> verifies `0/14` lessons and `1/42` mini-tasks
 *  8. Quirks tab + Mastery Training Camp Round 1/7 launch + 0 browser console/page errors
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

    // Clear storage so the E2E run always starts from a clean learner state
    pwEval(`() => {
      localStorage.clear();
      sessionStorage.clear();
      return true;
    }`);
    pw('reload');

    // 2. Verify Lesson 1 mount + load Step 3 + run broken starter with real rustc
    const initial = pwEval(`() => ({
      title: document.title,
      h1: document.querySelector('h1')?.textContent?.trim() || '',
      hasEditor: Boolean(document.querySelector('[role="textbox"][aria-label="Rust code editor"]')),
      hasSeparator: Boolean(document.querySelector('[role="separator"]'))
    })`);
    assert.equal(initial.title, 'Rust Beginner Workbench');
    assert.match(initial.h1, /First Steps in Rust, Bindings & Booleans/);
    assert.equal(initial.hasEditor, true);
    assert.equal(initial.hasSeparator, true);

    const step3Fail = pwEval(`async () => {
      const waitFor = async (fn, timeoutMs = 15000) => {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
          const val = fn();
          if (val) return val;
          await new Promise((r) => setTimeout(r, 80));
        }
        return null;
      };

      // Click the Step 3 "Load into Editor" button (3rd task card in Lesson 1 Practice Steps)
      const loadBtns = Array.from(document.querySelectorAll('button')).filter((b) =>
        /Load into Editor/i.test(b.textContent || '')
      );
      const step3Btn = loadBtns[2];
      if (!step3Btn) {
        return { error: 'Could not find Step 3 Load into Editor button (found ' + loadBtns.length + ')' };
      }
      step3Btn.click();

      const loadedStarter = Boolean(await waitFor(() =>
        (document.querySelector('.cm-content')?.textContent || '').includes('let is_active: bool = 1;')
      , 5000));
      if (!loadedStarter) {
        return { error: 'Step 3 starter code did not appear in CodeMirror' };
      }

      // Run broken starter code via real rustc
      const runBtn = Array.from(document.querySelectorAll('button')).find((b) =>
        /Run with rustc/i.test(b.textContent || '')
      );
      if (!runBtn) return { error: 'Could not find Run with rustc button' };
      runBtn.click();

      const sawError = Boolean(await waitFor(() => {
        const text = document.body.textContent || '';
        return text.includes('E0308') && text.includes('Compilation / Runtime Failed');
      }, 18000));

      const completedRaw = localStorage.getItem('rbw.completedTasks.v2') || '[]';
      return { sawError, completedRaw };
    }`);
    assert.equal(step3Fail.error, undefined, `Step 3 fail check error: ${step3Fail.error}`);
    assert.equal(step3Fail.sawError, true, 'Expected real rustc to report E0308 on unmodified Step 3 starter');
    assert.equal(step3Fail.completedRaw.includes('l1-t3'), false, 'Broken Step 3 must not be marked complete');

    // 3. Edit CodeMirror live with valid shadowing fix + run with real rustc -> assert pass & persistence
    const step3Pass = pwEval(`async () => {
      const waitFor = async (fn, timeoutMs = 15000) => {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
          const val = fn();
          if (val) return val;
          await new Promise((r) => setTimeout(r, 80));
        }
        return null;
      };

      const fixedCode = [
        'fn main() {',
        '    let is_active = 1;',
        '    let is_active: bool = true;',
        '    let allowed: bool = is_active;',
        '    println!("is_active = {}, allowed = {}", is_active, allowed);',
        '}',
      ].join('\\n');

      // Drive CodeMirror 6 cleanly (via EditorView dispatch if exposed, else selectAll + insertText)
      const cmContent = document.querySelector('.cm-content');
      if (!cmContent) return { error: 'Missing .cm-content' };
      const cmView = cmContent.cmView?.view;
      if (cmView && typeof cmView.dispatch === 'function') {
        cmView.dispatch({
          changes: { from: 0, to: cmView.state.doc.length, insert: fixedCode },
        });
      } else {
        cmContent.focus();
        document.execCommand('selectAll', false);
        const inserted = document.execCommand('insertText', false, fixedCode);
        if (!inserted) {
          return { error: 'execCommand insertText failed on CodeMirror' };
        }
      }

      await waitFor(() =>
        (document.querySelector('.cm-content')?.textContent || '').includes('let is_active: bool = true;')
      , 5000);

      const runBtn = Array.from(document.querySelectorAll('button')).find((b) =>
        /Run with rustc/i.test(b.textContent || '')
      );
      runBtn?.click();

      const sawPass = Boolean(await waitFor(() => {
        const text = document.body.textContent || '';
        return text.includes('is_active = true, allowed = true') && /Step 3 passed!/i.test(text);
      }, 18000));

      await waitFor(() => {
        try {
          const parsed = JSON.parse(localStorage.getItem('rbw.mastery.v1') || '{}');
          return Boolean(parsed?.taskMastery?.['l1-t3']);
        } catch {
          return false;
        }
      }, 3000);

      const completedTasks = JSON.parse(localStorage.getItem('rbw.completedTasks.v2') || '[]');
      const masteryStats = JSON.parse(localStorage.getItem('rbw.mastery.v1') || '{}');
      return {
        sawPass,
        editorText: (document.querySelector('.cm-content')?.textContent || '').slice(0, 300),
        outputText: (document.body.textContent || '').slice(-500),
        completedTasks,
        l1t3Evidence: masteryStats?.taskMastery?.['l1-t3'] || null,
      };
    }`);
    assert.equal(step3Pass.error, undefined, `Step 3 pass edit error: ${step3Pass.error}`);
    assert.equal(
      step3Pass.sawPass,
      true,
      `Expected real rustc run of fixed Step 3 to pass. Editor=${step3Pass.editorText}\nOutput=${step3Pass.outputText}`
    );
    assert.ok(step3Pass.completedTasks.includes('l1-t3'), 'Expected l1-t3 persisted in rbw.completedTasks.v2');
    assert.ok(
      step3Pass.l1t3Evidence && step3Pass.l1t3Evidence.verifiedRevision >= 2,
      `Expected verifiedRevision >= 2 on l1-t3 evidence, got: ${JSON.stringify(step3Pass.l1t3Evidence)}`
    );

    // 4. Reload browser and verify persistence of completion count & saved CodeMirror code
    pw('reload');
    const afterReload = pwEval(`async () => {
      const waitFor = async (fn, timeoutMs = 6000) => {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
          const val = fn();
          if (val) return val;
          await new Promise((r) => setTimeout(r, 80));
        }
        return null;
      };
      await waitFor(() => (document.querySelector('.cm-content')?.textContent || '').length > 10);
      const bodyText = document.body.textContent || '';
      const editorText = document.querySelector('.cm-content')?.textContent || '';
      return {
        hasOneOfThree: /1\\s*\\/\\s*3/.test(bodyText),
        editorKeptFix: editorText.includes('let is_active: bool = true;'),
      };
    }`);
    assert.equal(afterReload.hasOneOfThree, true, 'Expected 1/3 progress on Lesson 1 to persist after reload');
    assert.equal(afterReload.editorKeptFix, true, 'Expected edited shadowing fix to persist in CodeMirror after reload');

    // 5. Verify live /api/tutor/stream SSE response via Check My Code (Drills tab)
    const sseCheck = pwEval(`async () => {
      const waitFor = async (fn, timeoutMs = 15000) => {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
          const val = fn();
          if (val) return val;
          await new Promise((r) => setTimeout(r, 80));
        }
        return null;
      };
      // Switch to Mastery -> Drill Lab -> click Check My Code & Give Feedback
      const masteryTab = Array.from(document.querySelectorAll('[role="tab"]')).find(
        (el) => el.textContent?.trim() === 'Mastery'
      );
      masteryTab?.click();
      const drillsSubTab = await waitFor(() =>
        Array.from(document.querySelectorAll('button, [role="tab"]')).find((el) =>
          /AI Drill Lab|Drills/i.test(el.textContent || '')
        )
      );
      drillsSubTab?.click();

      const checkBtn = await waitFor(() =>
        Array.from(document.querySelectorAll('button')).find((b) =>
          /Check My Code/i.test(b.textContent || '')
        )
      );
      if (!checkBtn) return { error: 'Could not find Check My Code button' };
      checkBtn.click();

      const sawVerified = Boolean(await waitFor(() => {
        const text = document.body.textContent || '';
        return /Spec Passed|Step 3 Verified!/i.test(text);
      }, 15000));
      return { sawVerified };
    }`);
    assert.equal(sseCheck.error, undefined, `SSE check error: ${sseCheck.error}`);
    assert.equal(sseCheck.sawVerified, true, 'Expected /api/tutor/stream Check My Code SSE verdict to render in DOM');

    // 6. Navigate to Track II Lesson 9 & Track III Lesson 11
    const multiTrack = pwEval(`async () => {
      const waitFor = async (fn, timeoutMs = 4000) => {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
          const val = fn();
          if (val) return val;
          await new Promise((r) => setTimeout(r, 60));
        }
        return null;
      };
      const lessonsTab = Array.from(document.querySelectorAll('[role="tab"]')).find((el) => el.textContent?.trim() === 'Lessons');
      lessonsTab?.click();
      const l9Btn = await waitFor(() =>
        Array.from(document.querySelectorAll('button')).find((b) => /Nibble-to-Hex Grouping/i.test(b.textContent || ''))
      );
      l9Btn?.click();
      const l9H1 = await waitFor(() => {
        const h1 = document.querySelector('h1')?.textContent?.trim() || '';
        return /Nibble-to-Hex Grouping/i.test(h1) ? h1 : null;
      });

      lessonsTab?.click();
      const l11Btn = await waitFor(() =>
        Array.from(document.querySelectorAll('button')).find((b) => /IEEE 754-2019 Levels/i.test(b.textContent || ''))
      );
      l11Btn?.click();
      const l11H1 = await waitFor(() => {
        const h1 = document.querySelector('h1')?.textContent?.trim() || '';
        return /IEEE 754-2019 Levels/i.test(h1) ? h1 : null;
      });
      const editorLen = (document.querySelector('.cm-content')?.textContent || '').length;
      return { l9H1: l9H1 || '', l11H1: l11H1 || '', editorLen };
    }`);
    assert.match(multiTrack.l9H1, /Nibble-to-Hex Grouping/i);
    assert.match(multiTrack.l11H1, /IEEE 754-2019 Levels/i);
    assert.ok(multiTrack.editorLen > 40, 'Expected Lesson 11 starter code to load in CodeMirror');

    // 7. Verify keyboard-accessible desktop splitter resize + Home reset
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

    // 8. Open Rules Modal -> Progress & Data -> verify 0/14 lessons and 1/42 mini-tasks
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
    assert.match(modalResult.dialogText, /1\/42/);
    assert.equal(modalResult.dialogClosed, true, 'Expected Edit Curriculum Rules modal to close');

    // 9. Verify Quirks tab and Training Camp Round 1/7 launch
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
      const hasIeeeQuirks = Boolean(await waitFor(() =>
        /0\\.1\\s*\\+\\s*0\\.2|IEEE 754-2019|binary/i.test(document.body.textContent || '')
      ));

      const masteryTab = Array.from(document.querySelectorAll('[role="tab"]')).find((el) => el.textContent?.trim() === 'Mastery');
      masteryTab?.click();
      const campSubTab = await waitFor(() =>
        Array.from(document.querySelectorAll('button, [role="tab"]')).find((el) =>
          /Training Camp/i.test(el.textContent || '')
        )
      );
      campSubTab?.click();
      const enterBtn = await waitFor(() =>
        document.querySelector('[data-testid="enter-training-camp-btn"]') ||
        Array.from(document.querySelectorAll('button')).find((b) => /Enter Training Camp/i.test(b.textContent || ''))
      );
      enterBtn?.click();
      const campLaunched = Boolean(await waitFor(() =>
        /ROUND\\s*1\\s*\\/\\s*7/i.test(document.body.textContent || '') ||
        Boolean(document.querySelector('[data-testid="camp-round-stage"]'))
      ));
      return { hasIeeeQuirks, campLaunched };
    }`);
    assert.equal(quirksAndCamp.hasIeeeQuirks, true, 'Expected Quirks view to show IEEE 754 / binary copy');
    assert.equal(quirksAndCamp.campLaunched, true, 'Expected Training Camp Round 1/7 to launch');

    // 10. Verify zero browser console errors
    const consoleOut = pw('console');
    assert.match(consoleOut, /Errors: 0/, `Expected 0 browser console errors, got:\n${consoleOut}`);
    console.log(
      'Full-loop E2E verification passed (health, telemetry, CodeMirror -> rustc E0308 fail -> fix -> pass -> reload persistence -> SSE check-code -> Track II/III -> splitter -> backup 1/42 -> quirks -> camp -> 0 errors).'
    );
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
