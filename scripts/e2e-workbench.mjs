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
 *  6. Mandatory Mastery Gate lockout check: Lesson 1 Mastery Gate card + Next Lesson locked CTA +
 *     Courses tab verifies Lessons 2, 9, and 11 are LOCKED (`data-locked="true"`) until mastery proven
 *  7. Keyboard splitter resize (`ArrowRight`, `Home`) + Rules modal -> Progress & Data (`0/14`, `1/42`)
 *  8. Quirks tab + Mastery Training Camp Round 1/7 launch
 *  9. Previous-version v3 learner migration: seeds `completedLessons: [1..11]`, `activeLessonId: 11`,
 *     and rich `masteryStats` (15/18 = 83%) -> reloads -> verifies completion bar retracts to `0/14 verified`,
 *     active lesson clamps to Lesson 1, retraction notice renders, Lessons 2–14 lock, AND Mastery tab retains `83% (15/18)`
 * 10. Zero browser console/page errors
 */
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import http from 'node:http';
import https from 'node:https';

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';

function fetchHeadersFresh(urlString) {
  const url = new URL(urlString);
  const mod = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const req = mod.request(url, { method: 'GET', agent: false }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.headers));
    });
    req.on('error', reject);
    req.end();
  });
}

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
  // 1. Verify /api/health, loopback /api/telemetry, and /api/problem-bank database API
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  assert.equal(healthRes.status, 200, 'Expected /api/health HTTP 200');
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.equal(typeof health.startedAt, 'string', 'Expected /api/health to expose startedAt timestamp');
  assert.equal(typeof health.startedAtMs, 'number', 'Expected /api/health to expose startedAtMs timestamp');

  const telemetryRes = await fetch(`${BASE_URL}/api/telemetry`);
  assert.equal(telemetryRes.status, 200, 'Expected loopback /api/telemetry HTTP 200');
  const telemetry = await telemetryRes.json();
  assert.equal(telemetry.ok, true);
  assert.equal(typeof telemetry.ai?.uptimeMs, 'number');

  const bankStatsRes = await fetch(`${BASE_URL}/api/problem-bank/stats`);
  assert.equal(bankStatsRes.status, 200, 'Expected /api/problem-bank/stats HTTP 200');
  assert.match(
    bankStatsRes.headers.get('cache-control') || '',
    /public,\s*max-age=300/,
    'Expected public Cache-Control on /api/problem-bank/stats'
  );
  const bankStatsEtag = bankStatsRes.headers.get('etag');
  assert.ok(bankStatsEtag && bankStatsEtag.startsWith('W/"pb-'), 'Expected weak ETag on /api/problem-bank/stats');
  const bankStatsPayload = await bankStatsRes.json();
  assert.equal(bankStatsPayload.ok, true);
  assert.equal(bankStatsPayload.stats?.totalMicroSkills, 42, 'Expected 42 atomic micro-skills');
  assert.equal(bankStatsPayload.stats?.totalProblems, 260, 'Expected 260 indexed problem bank records');
  assert.equal(bankStatsPayload.stats?.byModality?.['coding-drill'], 60, 'Expected 60 curated coding drills');

  const bankQueryRes = await fetch(`${BASE_URL}/api/problem-bank?lessonId=1&microSkillId=kc-l1-2`);
  assert.equal(bankQueryRes.status, 200, 'Expected /api/problem-bank query HTTP 200');
  const bankQueryEtag = bankQueryRes.headers.get('etag');
  assert.ok(bankQueryEtag && bankQueryEtag.startsWith('W/"pb-'), 'Expected weak ETag on /api/problem-bank');
  const bankQueryPayload = await bankQueryRes.json();
  assert.equal(bankQueryPayload.ok, true);
  assert.equal(bankQueryPayload.microSkills?.[0]?.code, 'KC 1.2');
  assert.equal('items' in bankQueryPayload, false, 'Expected duplicate items alias to be removed');
  assert.ok(bankQueryPayload.records?.length >= 2, 'Expected problem bank records for KC 1.2');

  const bankQuery304Res = await fetch(`${BASE_URL}/api/problem-bank?lessonId=1&microSkillId=kc-l1-2`, {
    headers: { 'If-None-Match': bankQueryEtag },
  });
  assert.equal(bankQuery304Res.status, 304, 'Expected HTTP 304 Not Modified for matching ETag');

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

    // 2. Verify Lesson 1 mount + 3 sub-lesson atomic micro-skills + load Step 3 + run broken starter with real rustc
    const initial = pwEval(`() => ({
      title: document.title,
      h1: document.querySelector('h1')?.textContent?.trim() || '',
      hasEditor: Boolean(document.querySelector('[role="textbox"][aria-label="Rust code editor"]')),
      hasSeparator: Boolean(document.querySelector('[role="separator"]')),
      atomicKcsText: document.querySelector('[data-testid="lesson-atomic-micro-skills"]')?.textContent || '',
      hasKc1Btn: Boolean(document.querySelector('[data-testid="drill-micro-skill-kc-l1-1"]')),
      hasKc2Btn: Boolean(document.querySelector('[data-testid="drill-micro-skill-kc-l1-2"]')),
      hasKc3Btn: Boolean(document.querySelector('[data-testid="drill-micro-skill-kc-l1-3"]'))
    })`);
    assert.equal(initial.title, 'Rust Beginner Workbench');
    assert.match(initial.h1, /First Steps in Rust, Bindings & Booleans/);
    assert.equal(initial.hasEditor, true);
    assert.equal(initial.hasSeparator, true);
    assert.match(initial.atomicKcsText, /KC 1\.1/);
    assert.match(initial.atomicKcsText, /KC 1\.2/);
    assert.match(initial.atomicKcsText, /KC 1\.3/);
    assert.equal(initial.hasKc1Btn, true);
    assert.equal(initial.hasKc2Btn, true);
    assert.equal(initial.hasKc3Btn, true);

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

      // Click the Step 3 load button via stable data-testid
      const step3Btn = document.querySelector('[data-testid="load-task-l1-t3"]');
      if (!step3Btn) {
        return { error: 'Could not find [data-testid="load-task-l1-t3"] button' };
      }
      step3Btn.click();

      const loadedStarter = Boolean(await waitFor(() =>
        (document.querySelector('.cm-content')?.textContent || '').includes('let is_active: bool = 1;')
      , 5000));
      if (!loadedStarter) {
        return { error: 'Step 3 starter code did not appear in CodeMirror' };
      }

      // Run broken starter code via real rustc
      const runBtn = document.querySelector('[data-testid="run-rustc-btn"]');
      if (!runBtn) return { error: 'Could not find [data-testid="run-rustc-btn"] button' };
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

      const runBtn = document.querySelector('[data-testid="run-rustc-btn"]');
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
      const masteryTab = await waitFor(() => document.querySelector('[data-testid="left-tab-mastery"]'));
      masteryTab?.click();
      const drillsSubTab = await waitFor(() =>
        Array.from(document.querySelectorAll('button, [role="tab"]')).find((el) =>
          /AI Drill Lab|Drills/i.test(el.textContent || '')
        )
      );
      drillsSubTab?.click();

      const checkBtn = await waitFor(() =>
        document.querySelector('[data-testid="check-code-btn"]')
      );
      if (!checkBtn) return { error: 'Could not find [data-testid="check-code-btn"] button' };
      checkBtn.click();

      const sawVerified = Boolean(await waitFor(() => {
        const text = document.body.textContent || '';
        return /Spec Passed|Step 3 Verified!/i.test(text);
      }, 15000));
      return { sawVerified };
    }`);
    assert.equal(sseCheck.error, undefined, `SSE check error: ${sseCheck.error}`);
    assert.equal(sseCheck.sawVerified, true, 'Expected /api/tutor/stream Check My Code SSE verdict to render in DOM');

    // 5b. Verify reloading a completed step into the editor ("Practice Fresh") resets CodeMirror cleanly to starterCode
    const freshReloadCheck = pwEval(`async () => {
      const waitFor = async (fn, timeoutMs = 4000) => {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
          const val = fn();
          if (val) return val;
          await new Promise((r) => setTimeout(r, 60));
        }
        return null;
      };
      const lessonTab = await waitFor(() => document.querySelector('[data-testid="left-tab-lesson"]'));
      lessonTab?.click();
      const practiceFreshBtn = await waitFor(() =>
        document.querySelector('[data-testid="load-task-l1-t3"]')
      );
      if (!practiceFreshBtn) return { error: 'Could not find [data-testid="load-task-l1-t3"] on completed Step 3' };
      const labelMatchesPracticeFresh = /Practice Fresh/i.test(practiceFreshBtn.textContent || '');
      practiceFreshBtn.click();
      const resetToStarter = Boolean(await waitFor(() =>
        (document.querySelector('.cm-content')?.textContent || '').includes('let is_active: bool = 1;')
      , 4000));
      return { resetToStarter, labelMatchesPracticeFresh };
    }`);
    assert.equal(freshReloadCheck.error, undefined, `Fresh reload check error: ${freshReloadCheck.error}`);
    assert.equal(
      freshReloadCheck.labelMatchesPracticeFresh,
      true,
      'Expected completed Step 3 load button to display "Practice Fresh"'
    );
    assert.equal(
      freshReloadCheck.resetToStarter,
      true,
      'Expected clicking Practice Fresh on completed Step 3 to reset CodeMirror to fresh starterCode'
    );

    // 6. Verify Mandatory Mastery Gate card & strict lockout of Lessons 2, 9, and 11
    const gateLockCheck = pwEval(`async () => {
      const waitFor = async (fn, timeoutMs = 4000) => {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
          const val = fn();
          if (val) return val;
          await new Promise((r) => setTimeout(r, 60));
        }
        return null;
      };
      const lessonTab = await waitFor(() => document.querySelector('[data-testid="left-tab-lesson"]'));
      lessonTab?.click();
      const gateCard = await waitFor(() => document.querySelector('[data-testid="lesson-mastery-gate"]'));
      const lockedNextBtn = document.querySelector('[data-testid="next-lesson-locked-cta"]');

      const lessonsTab = await waitFor(() => document.querySelector('[data-testid="left-tab-courses"]'));
      lessonsTab?.click();
      const card2 = await waitFor(() => document.querySelector('[data-testid="course-card-2"]'));
      const card9 = document.querySelector('[data-testid="course-card-9"]');
      const card11 = document.querySelector('[data-testid="course-card-11"]');

      const c2Btn = card2?.querySelector('button');
      c2Btn?.click();
      const h1AfterLockedClick = document.querySelector('h1')?.textContent?.trim() || '';

      return {
        hasGateCard: Boolean(gateCard),
        hasLockedNextBtn: Boolean(lockedNextBtn && lockedNextBtn.hasAttribute('disabled')),
        c2Locked: card2?.getAttribute('data-locked') === 'true' && Boolean(c2Btn?.disabled),
        c9Locked: card9?.getAttribute('data-locked') === 'true',
        c11Locked: card11?.getAttribute('data-locked') === 'true',
        h1AfterLockedClick,
      };
    }`);
    assert.equal(gateLockCheck.hasGateCard, true, 'Expected Lesson 1 Mastery Gate card to render');
    assert.equal(gateLockCheck.hasLockedNextBtn, true, 'Expected Next Lesson CTA to be locked/disabled');
    assert.equal(gateLockCheck.c2Locked, true, 'Expected Lesson 2 to be locked until Lesson 1 Deep Mastery is proven');
    assert.equal(gateLockCheck.c9Locked, true, 'Expected Track II Lesson 9 to be locked');
    assert.equal(gateLockCheck.c11Locked, true, 'Expected Track III Lesson 11 to be locked');
    assert.match(gateLockCheck.h1AfterLockedClick, /Rust Types, Operators|3-Track Curriculum|First Steps in Rust/i);
    assert.doesNotMatch(gateLockCheck.h1AfterLockedClick, /Numeric Types & Literals/i);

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
      const quirksTab = await waitFor(() => document.querySelector('[data-testid="left-tab-quirk"]'));
      quirksTab?.click();
      const hasIeeeQuirks = Boolean(await waitFor(() =>
        /0\\.1\\s*\\+\\s*0\\.2|IEEE 754-2019|binary/i.test(document.body.textContent || '')
      ));

      const masteryTab = await waitFor(() => document.querySelector('[data-testid="left-tab-mastery"]'));
      masteryTab?.click();
      const campSubTab = await waitFor(() => document.querySelector('[data-testid="mastery-tab-camp"]'));
      campSubTab?.click();
      const enterBtn = await waitFor(() =>
        document.querySelector('[data-testid="enter-training-camp-btn"]') ||
        Array.from(document.querySelectorAll('button')).find((b) => /Enter Training Camp/i.test(b.textContent || ''))
      );
      enterBtn?.click();
      const campLaunched = Boolean(await waitFor(() =>
        /ROUND\\s*1\\s*\\/\\s*7|Round\\s*1/i.test(document.body.textContent || '')
      ));
      return { hasIeeeQuirks, campLaunched };
    }`);
    assert.equal(quirksAndCamp.hasIeeeQuirks, true, 'Expected Quirks view to show IEEE 754 / binary copy');
    assert.equal(quirksAndCamp.campLaunched, true, 'Expected Training Camp Round 1/7 to launch');

    // 10. Previous-version v3 learner migration: completion bar retracts, downstream locks, prior mastery metrics preserved
    pwEval(`() => {
      localStorage.clear();
      localStorage.setItem('rbw.curriculumVersion.v1', '3');
      localStorage.setItem('rbw.activeLessonId.v1', '11');
      localStorage.setItem('rbw.completedLessons.v1', JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]));
      localStorage.setItem('rbw.completedTasks.v2', JSON.stringify(['l1-t1', 'l1-t2', 'l1-t3']));
      localStorage.setItem('rbw.staleTaskIds.v1', JSON.stringify([]));
      localStorage.setItem('rbw.mastery.v1', JSON.stringify({
        totalAnswered: 18,
        totalCorrect: 15,
        seenQuestionIds: ['p-bool-1', 'p-num-1'],
        passedQuestionIds: ['p-bool-1', 'p-num-1'],
        missedQuestionIds: [],
        bySkill: {
          'mutability-shadowing': { answered: 6, correct: 5, drillsPassed: 0, distinctPassedIds: ['p-bool-1'], recentSamples: [] },
          'numeric-overflow-casts': { answered: 12, correct: 10, drillsPassed: 1, distinctPassedIds: ['p-num-1'], recentSamples: [] },
        },
        bestSprintPct: 90,
        sprintsCompleted: 3,
        taskMastery: {
          'l1-t1': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: Date.now(), verifiedRevision: 1 },
          'l1-t2': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: Date.now(), verifiedRevision: 1 },
          'l1-t3': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: Date.now(), verifiedRevision: 2 },
        },
      }));
      return true;
    }`);
    pw('reload');

    const retractionCheck = pwEval(`async () => {
      const waitFor = async (fn, timeoutMs = 6000) => {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
          const val = fn();
          if (val) return val;
          await new Promise((r) => setTimeout(r, 60));
        }
        return null;
      };
      await waitFor(() => document.querySelector('[data-testid="curriculum-retraction-notice"]'));
      const headerText = document.querySelector('header')?.textContent || '';
      const h1 = document.querySelector('h1')?.textContent?.trim() || '';
      const hasRetractionNotice = Boolean(document.querySelector('[data-testid="curriculum-retraction-notice"]'));

      // Check Mastery tab still shows preserved 83% (15/18) and 90% best sprint + Guide's Prescribed Training banner
      const masteryTab = await waitFor(() => document.querySelector('[data-testid="left-tab-mastery"]'));
      masteryTab?.click();
      const sawPreservedMetrics = Boolean(await waitFor(() => {
        const text = document.body.textContent || '';
        return text.includes('83% (15/18)') && text.includes('90%');
      }, 4000));

      const prescriptionBanner = await waitFor(() => document.querySelector('[data-testid="mastery-guide-prescription"]'));
      const prescriptionNamesSkill = /Mutability & Shadowing/i.test(prescriptionBanner?.textContent || '');
      const launchPrescribedDrillBtn = document.querySelector('[data-testid="mastery-prescribed-drill-btn"]');
      launchPrescribedDrillBtn?.click();

      const drillBrief = await waitFor(() => document.querySelector('[data-testid="prescribed-drill-brief"]'));
      const focusToggleBtn = document.querySelector('[data-testid="toggle-drill-focus-config-btn"]');
      const drillOptionsCollapsedByDefault = focusToggleBtn?.getAttribute('aria-expanded') === 'false';
      const autoLoadedDrillIntoEditor = Boolean(await waitFor(() => {
        const bodyText = document.body.textContent || '';
        return bodyText.includes('Active in editor:') || Boolean(document.querySelector('[data-testid="load-drill-btn"]'));
      }, 15000));

      return {
        headerHasZeroVerified: /0\\s*\\/\\s*14\\s*verified/i.test(headerText),
        clampedToL1: /First Steps in Rust, Bindings & Booleans/.test(h1),
        hasRetractionNotice,
        sawPreservedMetrics,
        prescriptionNamesSkill,
        hasDrillBrief: Boolean(drillBrief),
        drillOptionsCollapsedByDefault,
        autoLoadedDrillIntoEditor,
      };
    }`);
    assert.equal(retractionCheck.headerHasZeroVerified, true, 'Expected v3 learner completion bar to retract to 0/14 verified');
    assert.equal(retractionCheck.clampedToL1, true, 'Expected active lesson to clamp from Lesson 11 back to unlocked Lesson 1');
    assert.equal(retractionCheck.hasRetractionNotice, true, 'Expected curriculum-retraction-notice banner to render');
    assert.equal(retractionCheck.sawPreservedMetrics, true, 'Expected prior mastery metrics 83% (15/18) & 90% sprint to remain intact');
    assert.equal(retractionCheck.prescriptionNamesSkill, true, 'Expected MasteryView prescription banner to explicitly name Mutability & Shadowing');
    assert.equal(retractionCheck.hasDrillBrief, true, 'Expected Guided Prescribed Drill Brief to render when launching prescribed drill');
    assert.equal(retractionCheck.drillOptionsCollapsedByDefault, true, 'Expected 14-lesson drill configuration options to be collapsed by default');
    assert.equal(retractionCheck.autoLoadedDrillIntoEditor, true, 'Expected clicking Launch Prescribed Drill to auto-generate and load drill into editor');

    // 11. Verify live HTTP CSP permits Firebase Auth & Google Calendar origins + Calm First Visit -> 1-Click Autopilot -> Timer/Calendar/Strict Lock-In/Notifications
    const rootHeaders = await fetchHeadersFresh(BASE_URL);
    const liveCsp = String(rootHeaders['content-security-policy'] || '');
    for (const origin of [
      'https://apis.google.com',
      'https://identitytoolkit.googleapis.com',
      'https://securetoken.googleapis.com',
      'https://www.googleapis.com',
      'https://gen-lang-client-0356877739.firebaseapp.com',
      'https://accounts.google.com',
    ]) {
      assert.ok(
        liveCsp.includes(origin),
        `Expected live CSP header to allow ${origin}, got: ${liveCsp}`
      );
    }

    const plannerCheck = pwEval(`async () => {
      const waitFor = async (fn, timeoutMs = 6000) => {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
          const val = fn();
          if (val) return val;
          await new Promise((r) => setTimeout(r, 60));
        }
        return null;
      };

      // First visit must be calm: 0 unread notifications before user opts into a plan
      const initialUnreadBadge = document.querySelector('[data-testid="notification-unread-count"]');
      const initialCalmNoUnread = !initialUnreadBadge;

      // Verify Pinned Proactive Session Conductor is visible & TopBar has no dead corner Guide / duplicate Plan dock
      const hasProactiveConductor = Boolean(document.querySelector('[data-testid="proactive-session-conductor"]'));
      const noDeadCornerGuideBtn = !document.querySelector('[data-testid="topbar-guide-mentor-btn"]');
      const noDuplicateTopBarPlanDock = !document.querySelector('[data-testid="topbar-study-dock"]');

      const tablist = document.querySelector('[aria-label="Workspace views"]');
      const tabBarHasNoHorizontalOverflow = Boolean(
        tablist && tablist.scrollWidth <= tablist.clientWidth + 1
      );
      const firstTabTestId = tablist?.firstElementChild?.getAttribute('data-testid');
      const todayIsFirstTab = firstTabTestId === 'left-tab-lesson';

      // Inline Guide chat drawer must expand right inside the Conductor
      const askGuideBtn = await waitFor(() => document.querySelector('[data-testid="conductor-ask-guide-btn"]'));
      askGuideBtn?.click();
      const inlineGuideOpenedOnPlan = Boolean(
        await waitFor(() => document.querySelector('[data-testid="conductor-inline-chat"]'))
      );
      askGuideBtn?.click();

      // Open the unified Study Plan drawer from TopBar
      const openPlannerDrawer = async () => {
        if (!document.querySelector('[data-testid="app-planner-drawer"]')) {
          document.querySelector('[data-testid="topbar-open-plan-btn"]')?.click();
          await waitFor(() => document.querySelector('[data-testid="app-planner-drawer"]'));
        }
      };
      await openPlannerDrawer();

      // Onboarding card with 1-click Maximum Mastery Autopilot must render on first visit
      const onboardingCard = await waitFor(() => document.querySelector('[data-testid="planner-onboarding-card"]'));
      const enableAutopilotBtn = await waitFor(() => document.querySelector('[data-testid="enable-max-autopilot-btn"]'));
      const hadCalmOnboarding = Boolean(onboardingCard && enableAutopilotBtn);

      // Verify Unscheduled text is not truncated before enabling Autopilot
      const unscheduledEl = document.querySelector('[data-testid="planner-projected-finish"]');
      const unscheduledNotTruncated = Boolean(
        unscheduledEl && unscheduledEl.scrollWidth <= unscheduledEl.clientWidth + 1
      );

      // Click 1-Click Maximum Mastery Autopilot to opt in
      enableAutopilotBtn?.click();

      const projectedFinishEl = await waitFor(() => {
        const el = document.querySelector('[data-testid="planner-projected-finish"]');
        return el && /\\d{4}-\\d{2}-\\d{2}/.test(el.textContent || '') ? el : null;
      });
      const projectedFinish = projectedFinishEl?.textContent?.trim() || '';
      const hasGoogleSignInOnToday = Boolean(await waitFor(() => document.querySelector('[data-testid="google-signin-calendar-btn"]')));
      const hasOpenFormatTodayExports = Boolean(
        document.querySelector('[data-testid="today-export-ics-btn"]') &&
        document.querySelector('[data-testid="today-export-md-btn"]') &&
        document.querySelector('[data-testid="today-export-json-btn"]')
      );

      // Start Focus Block immediately (Autopilot enables Strict Lock-In)
      const startTimerBtn = await waitFor(() => document.querySelector('[data-testid="start-focus-timer-btn"]'));
      startTimerBtn?.click();

      const liveTimerEl = await waitFor(() => document.querySelector('[data-testid="topbar-live-timer"]'));
      const titleHasCountdown = Boolean(await waitFor(() => /^\\[\\d{2}:\\d{2}/.test(document.title), 3000));

      // Verify Calendar subtab, Google Calendar sync card, & .ics/.md/.json export buttons
      await openPlannerDrawer();
      const calSubTab = await waitFor(() => document.querySelector('[data-testid="planner-subtab-calendar"]'));
      calSubTab?.click();
      const hasCalendarGrid = Boolean(await waitFor(() => document.querySelector('[data-testid="planner-calendar-grid"]')));
      const hasCalendarExports = Boolean(
        document.querySelector('[data-testid="export-ics-btn"]') &&
        document.querySelector('[data-testid="export-md-btn"]') &&
        document.querySelector('[data-testid="export-json-btn"]')
      );
      document.querySelector('[data-testid="close-app-planner-drawer-btn"]')?.click();
      await waitFor(() => !document.querySelector('[data-testid="app-planner-drawer"]'));

      // Verify Strict Lock-In blocks off-plan tab switch to Reference/Quirks and Escape dismisses cleanly
      document.querySelector('[data-testid="left-tab-quirk"]')?.click();
      const lockInModalShown = Boolean(await waitFor(() => document.querySelector('[data-testid="strict-lockin-modal"]')));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      const lockInDismissedByEsc = Boolean(await waitFor(() => !document.querySelector('[data-testid="strict-lockin-modal"]')));

      // Verify Notification Center opens with unread alerts
      document.querySelector('[data-testid="notification-center-btn"]')?.click();
      const notifPopoverEl = await waitFor(() => document.querySelector('[data-testid="notification-center-popover"]'));
      const notifPopoverOpened = Boolean(notifPopoverEl);
      const unreadBadge = document.querySelector('[data-testid="notification-unread-count"]')?.textContent?.trim() || '0';
      document.querySelector('[data-testid="notification-center-btn"]')?.click();

      // Complete focus block & confirm topbar timer clears
      await openPlannerDrawer();
      const todaySubTab = await waitFor(() => document.querySelector('[data-testid="planner-subtab-today"]'));
      todaySubTab?.click();
      const completeBtn = await waitFor(() => document.querySelector('[data-testid="complete-focus-block-btn"]'));
      completeBtn?.click();
      const timerClearedAfterComplete = Boolean(await waitFor(() => !document.querySelector('[data-testid="topbar-live-timer"]'), 3000));

      return {
        initialCalmNoUnread,
        hasProactiveConductor,
        noDeadCornerGuideBtn,
        noDuplicateTopBarPlanDock,
        inlineGuideOpenedOnPlan,
        tabBarHasNoHorizontalOverflow,
        todayIsFirstTab,
        unscheduledNotTruncated,
        hadCalmOnboarding,
        hasProjectedFinish: /\\d{4}-\\d{2}-\\d{2}/.test(projectedFinish),
        hasGoogleSignInOnToday,
        hasOpenFormatTodayExports,
        hasLiveTimer: Boolean(liveTimerEl),
        titleHasCountdown,
        hasCalendarGrid,
        hasCalendarExports,
        lockInModalShown,
        lockInDismissedByEsc,
        notifPopoverOpened,
        unreadCount: Number.parseInt(unreadBadge, 10) || 0,
        timerClearedAfterComplete,
      };
    }`);
    assert.equal(plannerCheck.initialCalmNoUnread, true, 'Expected calm first visit with 0 unread notifications before opt-in');
    assert.equal(plannerCheck.hasProactiveConductor, true, 'Expected pinned ProactiveSessionConductor to render at top of left rail');
    assert.equal(plannerCheck.noDeadCornerGuideBtn, true, 'Expected corner Guide button to be removed from TopBar');
    assert.equal(plannerCheck.noDuplicateTopBarPlanDock, true, 'Expected duplicate TopBar Study Plan button to be removed');
    assert.equal(plannerCheck.inlineGuideOpenedOnPlan, true, 'Expected inline Ask Guide drawer to open right inside Conductor on Study Plan');
    assert.equal(plannerCheck.tabBarHasNoHorizontalOverflow, true, 'Expected 3-column workspace switcher to have 0 horizontal overflow');
    assert.equal(plannerCheck.todayIsFirstTab, true, 'Expected Today to be the primary first workspace view');
    assert.equal(plannerCheck.unscheduledNotTruncated, true, 'Expected Projected Finish metric not to truncate with ellipsis');
    assert.equal(plannerCheck.hadCalmOnboarding, true, 'Expected calm onboarding card with 1-click Autopilot opt-in');
    assert.equal(plannerCheck.hasProjectedFinish, true, 'Expected 1-click Autopilot to compute projected YYYY-MM-DD finish date');
    assert.equal(plannerCheck.hasGoogleSignInOnToday, true, 'Expected official Sign in with Google button for Calendar sync on Today view');
    assert.equal(plannerCheck.hasOpenFormatTodayExports, true, 'Expected .ics, .md, and .json open-format exports on Today view');
    assert.equal(plannerCheck.hasLiveTimer, true, 'Expected live TopBar countdown timer when focus block starts');
    assert.equal(plannerCheck.titleHasCountdown, true, 'Expected browser document.title to include live focus countdown');
    assert.equal(plannerCheck.hasCalendarGrid, true, 'Expected monthly study calendar grid to render');
    assert.equal(plannerCheck.hasCalendarExports, true, 'Expected .ics, .md, and .json export buttons on Calendar view');
    assert.equal(plannerCheck.lockInModalShown, true, 'Expected Strict Lock-In modal to block off-plan tab switch');
    assert.equal(plannerCheck.lockInDismissedByEsc, true, 'Expected Escape key to dismiss Strict Lock-In modal back to focus');
    assert.equal(plannerCheck.notifPopoverOpened, true, 'Expected Notification Center popover to open');
    assert.ok(plannerCheck.unreadCount >= 1, `Expected unread notifications >= 1, got ${plannerCheck.unreadCount}`);
    assert.equal(plannerCheck.timerClearedAfterComplete, true, 'Expected TopBar timer to clear after completing focus block');

    // 11b. Multi-Course E2E Switcher: IEEE 754 (Lesson 1/4, KC 1.1) and Probability & Stochastics (KaTeX + math-verify-btn)
    const multiCourseCheck = pwEval(`async () => {
      const waitFor = async (fn, timeoutMs = 6000) => {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
          const val = fn();
          if (val) return val;
          await new Promise((r) => setTimeout(r, 60));
        }
        return null;
      };
      document.querySelector('[data-testid="close-app-planner-drawer-btn"]')?.click();
      await waitFor(() => !document.querySelector('[data-testid="app-planner-drawer"]'));

      document.querySelector('[data-testid="course-switcher-btn"]')?.click();
      const ieeeOption = await waitFor(() => document.querySelector('[data-testid="course-option-ieee754"]'));
      ieeeOption?.click();
      const ieeeLessonTab = await waitFor(() => document.querySelector('[data-testid="left-tab-lesson"]'));
      ieeeLessonTab?.click();

      const sawIeeeCourse = Boolean(await waitFor(() =>
        (document.body.textContent || '').includes('Lesson 1/4') &&
        (document.querySelector('[data-testid="lesson-atomic-micro-skills"]')?.textContent || '').includes('KC 1.1')
      ));

      document.querySelector('[data-testid="course-switcher-btn"]')?.click();
      const probOption = await waitFor(() => document.querySelector('[data-testid="course-option-probability"]'));
      probOption?.click();

      const sawProbabilityLab = Boolean(await waitFor(() =>
        document.querySelector('[data-testid="math-verify-btn"]') &&
        document.querySelector('.katex')
      ));

      return { sawIeeeCourse, sawProbabilityLab };
    }`);
    assert.equal(multiCourseCheck.sawIeeeCourse, true, 'Expected IEEE 754 course switch to render Lesson 1/4 and course-scoped KC 1.1');
    assert.equal(multiCourseCheck.sawProbabilityLab, true, 'Expected Probability course switch to render KaTeX formulas and math-verify-btn');

    // 12. Verify zero application browser console errors (ignore disabled-HMR @vite/client websocket noise)
    const consoleOut = pw('console');
    const appErrorLines = consoleOut
      .split('\n')
      .filter(
        (line) =>
          (/^\[ERROR\]|^TypeError:|^ReferenceError:|^SyntaxError:|^Error:/.test(line.trim())) &&
          !/@vite\/client|WebSocket closed without opened|ws:\/\/localhost:24678/.test(line)
      );
    assert.deepEqual(
      appErrorLines,
      [],
      `Expected 0 browser console errors, got:\n${appErrorLines.join('\n')}\nFull console:\n${consoleOut}`
    );
    console.log(
      'Full-loop E2E verification passed (health, telemetry, CodeMirror -> rustc E0308 fail -> fix -> pass -> reload persistence -> SSE check-code -> v4 Mastery Gate lockout -> splitter -> backup 1/42 -> quirks -> camp -> v3 retraction -> CSP/calm-onboarding/1-click-autopilot/google-calendar/open-exports/timer/strict-lockin/notifications -> 0 errors).'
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
