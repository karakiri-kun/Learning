import assert from 'node:assert/strict';
import { pw, pwEval } from './e2eHelpers.mjs';

export function runRustCoreE2eFlows() {
  // 1. Verify root '/' boots into Home Dashboard, then navigate via UI into Rust Lobby -> Lesson 1
  const home = pwEval(`async () => {
    const waitFor = async (fn, timeoutMs = 6000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const val = fn();
        if (val) return val;
        await new Promise((r) => setTimeout(r, 60));
      }
      return null;
    };
    const homeView = await waitFor(() => document.querySelector('[data-testid="home-dashboard-view"]'));
    const title = document.title;
    const rustCard = await waitFor(() => document.querySelector('[data-testid="home-course-card-rust"]'));
    if (!rustCard) return { hasHome: Boolean(homeView), title, error: 'Missing [data-testid="home-course-card-rust"]' };
    rustCard.click();

    const rustLobby = await waitFor(() => document.querySelector('[data-testid="rust-course-lobby"]'));
    const continueBtn = await waitFor(() => document.querySelector('[data-testid="rust-lesson-continue-btn"]'));
    if (!continueBtn) return { hasHome: Boolean(homeView), hasRustLobby: Boolean(rustLobby), title, error: 'Missing [data-testid="rust-lesson-continue-btn"]' };
    continueBtn.click();

    const lessonStage = await waitFor(() => document.querySelector('[data-testid="rust-lesson-stage"]'));
    const lessonTabSelected =
      document.querySelector('[data-testid="topic-mode-lesson-tab"]')?.getAttribute('aria-selected') === 'true';
    const noStepOverlapInLesson =
      !document.querySelector('[data-testid="load-task-l1-t3"]') &&
      !document.querySelector('[data-testid="lesson-mastery-gate"]');
    const startPracticeBtn = await waitFor(() => document.querySelector('[data-testid="rust-start-practice-btn"]'));
    if (!startPracticeBtn) {
      return { hasHome: Boolean(homeView), hasRustLobby: Boolean(rustLobby), title, error: 'Missing [data-testid="rust-start-practice-btn"]' };
    }
    startPracticeBtn.click();

    const editorMounted = Boolean(await waitFor(() => document.querySelector('[role="textbox"][aria-label="Rust code editor"]')));
    const practiceTabSelected =
      document.querySelector('[data-testid="topic-mode-practice-tab"]')?.getAttribute('aria-selected') === 'true';
    const noLessonOverlapInPractice = Boolean(
      await waitFor(() => !document.querySelector('[data-testid="rust-lesson-stage"]'), 3000)
    );
    await waitFor(() => document.title === 'Mastery Workbench', 3000);
    return {
      hasHome: Boolean(homeView),
      hasRustLobby: Boolean(rustLobby),
      title,
      hasLessonStage: Boolean(lessonStage),
      lessonTabSelected,
      noStepOverlapInLesson,
      practiceTabSelected,
      noLessonOverlapInPractice,
      editorMounted,
    };
  }`);
  assert.equal(home.error, undefined, `Home -> Rust navigation error: ${home.error}`);
  assert.equal(home.hasHome, true, 'Expected root / to render Home Dashboard');
  assert.equal(home.title, 'Home | Mastery Workbench', 'Expected root / document.title to be Home | Mastery Workbench');
  assert.equal(home.hasRustLobby, true, 'Expected Rust card click to open Rust Course Lobby');
  assert.equal(home.hasLessonStage, true, 'Expected fresh Lesson 1 to open in Lesson state');
  assert.equal(home.lessonTabSelected, true, 'Expected topic-mode-lesson-tab to be selected initially');
  assert.equal(home.noStepOverlapInLesson, true, 'Expected zero Practice step / Mastery Gate overlap in Lesson state');
  assert.equal(home.practiceTabSelected, true, 'Expected topic-mode-practice-tab to be selected after Start Practice');
  assert.equal(home.noLessonOverlapInPractice, true, 'Expected zero rust-lesson-stage overlap in Practice state');
  assert.equal(home.editorMounted, true, 'Expected Lesson 1 Rust code editor to mount');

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
  assert.equal(initial.title, 'Mastery Workbench');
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
    const waitFor = async (fn, timeoutMs = 30000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const val = fn();
        if (val) return val;
        await new Promise((r) => setTimeout(r, 80));
      }
      return null;
    };

    const step3Btn = document.querySelector('[data-testid="load-task-l1-t3"]');
    if (!step3Btn) return { error: 'Could not find [data-testid="load-task-l1-t3"] button' };
    step3Btn.click();

    const loadedStarter = Boolean(await waitFor(() =>
      (document.querySelector('.cm-content')?.textContent || '').includes('let is_active: bool = 1;')
    , 5000));
    if (!loadedStarter) return { error: 'Step 3 starter code did not appear in CodeMirror' };

    const runBtn = document.querySelector('[data-testid="run-rustc-btn"]');
    if (!runBtn) return { error: 'Could not find [data-testid="run-rustc-btn"] button' };
    runBtn.click();

    const sawError = Boolean(await waitFor(() => {
      const text = document.body.textContent || '';
      return text.includes('E0308') && text.includes('Compilation / Runtime Failed');
    }, 30000));

    const completedRaw = localStorage.getItem('rbw.completedTasks.v2') || '[]';
    return { sawError, completedRaw };
  }`);
  assert.equal(step3Fail.error, undefined, `Step 3 fail check error: ${step3Fail.error}`);
  assert.equal(step3Fail.sawError, true, 'Expected real rustc to report E0308 on unmodified Step 3 starter');
  assert.equal(step3Fail.completedRaw.includes('l1-t3'), false, 'Broken Step 3 must not be marked complete');

  // 3. Edit CodeMirror live with valid shadowing fix + run with real rustc -> assert pass & persistence
  const step3Pass = pwEval(`async () => {
    const waitFor = async (fn, timeoutMs = 30000) => {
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

    const cmContent = document.querySelector('.cm-content');
    if (!cmContent) return { error: 'Missing .cm-content' };
    const cmView = cmContent.cmView?.view;
    if (cmView && typeof cmView.dispatch === 'function') {
      cmView.dispatch({ changes: { from: 0, to: cmView.state.doc.length, insert: fixedCode } });
    } else {
      cmContent.focus();
      document.execCommand('selectAll', false);
      const inserted = document.execCommand('insertText', false, fixedCode);
      if (!inserted) return { error: 'execCommand insertText failed on CodeMirror' };
    }

    await waitFor(() =>
      (document.querySelector('.cm-content')?.textContent || '').includes('let is_active: bool = true;')
    , 5000);

    document.querySelector('[data-testid="run-rustc-btn"]')?.click();

    const sawPass = Boolean(await waitFor(() => {
      const text = document.body.textContent || '';
      return text.includes('is_active = true, allowed = true') && /Step 3 passed!/i.test(text);
    }, 30000));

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
  assert.equal(step3Pass.sawPass, true, `Expected real rustc run of fixed Step 3 to pass. Editor=${step3Pass.editorText}`);
  assert.ok(step3Pass.completedTasks.includes('l1-t3'), 'Expected l1-t3 persisted in rbw.completedTasks.v2');
  assert.ok(step3Pass.l1t3Evidence && step3Pass.l1t3Evidence.verifiedRevision >= 2, 'Expected verifiedRevision >= 2');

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
    return {
      hasOneOfThree: /1\\s*\\/\\s*3/.test(document.body.textContent || ''),
      editorKeptFix: (document.querySelector('.cm-content')?.textContent || '').includes('let is_active: bool = true;'),
    };
  }`);
  assert.equal(afterReload.hasOneOfThree, true, 'Expected 1/3 progress on Lesson 1 to persist after reload');
  assert.equal(afterReload.editorKeptFix, true, 'Expected edited shadowing fix to persist in CodeMirror after reload');

  // 5. Verify local deterministic Check My Code verdict (Drills tab)
  const sseCheck = pwEval(`async () => {
    const waitFor = async (fn, timeoutMs = 30000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const val = fn();
        if (val) return val;
        await new Promise((r) => setTimeout(r, 80));
      }
      return null;
    };
    const masteryTab = await waitFor(() => document.querySelector('[data-testid="left-tab-mastery"]'));
    masteryTab?.click();
    const drillsSubTab = await waitFor(() =>
      Array.from(document.querySelectorAll('button, [role="tab"]')).find((el) =>
        /AI Drill Lab|Drills/i.test(el.textContent || '')
      )
    );
    drillsSubTab?.click();
    const checkBtn = await waitFor(() => document.querySelector('[data-testid="check-code-btn"]'));
    if (!checkBtn) return { error: 'Could not find [data-testid="check-code-btn"] button' };
    checkBtn.click();
    const sawVerified = Boolean(await waitFor(() => /Spec Passed|Step 3 Verified!/i.test(document.body.textContent || ''), 30000));
    return { sawVerified };
  }`);
  assert.equal(sseCheck.error, undefined, `Check My Code error: ${sseCheck.error}`);
  assert.equal(sseCheck.sawVerified, true, 'Expected Check My Code local verification verdict to render in DOM');

  // 5b. Verify "Retry Step" resets CodeMirror cleanly to starterCode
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
    document.querySelector('[data-testid="left-tab-lesson"]')?.click();
    const retryStepBtn = await waitFor(() => document.querySelector('[data-testid="load-task-l1-t3"]'));
    if (!retryStepBtn) return { error: 'Could not find [data-testid="load-task-l1-t3"] on completed Step 3' };
    const labelMatchesRetryStep = /Retry Step/i.test(retryStepBtn.textContent || '');
    retryStepBtn.click();
    const resetToStarter = Boolean(await waitFor(() =>
      (document.querySelector('.cm-content')?.textContent || '').includes('let is_active: bool = 1;')
    , 4000));
    return { resetToStarter, labelMatchesRetryStep };
  }`);
  assert.equal(freshReloadCheck.error, undefined, `Fresh reload check error: ${freshReloadCheck.error}`);
  assert.equal(freshReloadCheck.labelMatchesRetryStep, true, 'Expected completed Step 3 load button to display "Retry Step"');
  assert.equal(freshReloadCheck.resetToStarter, true, 'Expected clicking Retry Step on completed Step 3 to reset CodeMirror');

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
    document.querySelector('[data-testid="left-tab-lesson"]')?.click();
    const gateCard = await waitFor(() => document.querySelector('[data-testid="lesson-mastery-gate"]'));
    const lockedNextBtn = document.querySelector('[data-testid="next-lesson-locked-cta"]');
    const unlockedNextBtn = document.querySelector('[data-testid="next-lesson-cta"]');
    const lockedNextText = lockedNextBtn?.textContent?.trim() || '';
    const lockedNextAria = lockedNextBtn?.getAttribute('aria-label') || '';
    const lockedNextExpanded = lockedNextBtn?.getAttribute('aria-expanded');
    document.querySelector('[data-testid="left-tab-courses"]')?.click();
    const card2 = await waitFor(() => document.querySelector('[data-testid="course-card-2"]'));
    const card9 = document.querySelector('[data-testid="course-card-9"]');
    const card11 = document.querySelector('[data-testid="course-card-11"]');
    const c2Btn = card2?.querySelector('button');
    c2Btn?.click();
    return {
      hasGateCard: Boolean(gateCard),
      hasLockedNextBtn: Boolean(lockedNextBtn && !unlockedNextBtn && /^Locked:/i.test(lockedNextAria) && /Locked/i.test(lockedNextText) && lockedNextExpanded !== null),
      c2Locked: card2?.getAttribute('data-locked') === 'true' && Boolean(c2Btn?.disabled),
      c9Locked: card9?.getAttribute('data-locked') === 'true',
      c11Locked: card11?.getAttribute('data-locked') === 'true',
      h1AfterLockedClick: document.querySelector('h1')?.textContent?.trim() || '',
    };
  }`);
  assert.equal(gateLockCheck.hasGateCard, true, 'Expected Lesson 1 Mastery Gate card to render');
  assert.equal(gateLockCheck.hasLockedNextBtn, true, 'Expected Next Lesson CTA to render as locked inspect trigger (not unlocked)');
  assert.equal(gateLockCheck.c2Locked, true, 'Expected Lesson 2 to be locked');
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

  // 8. Open Preferences Modal -> Backup & Snapshots -> verify 0/14 lessons and 1/42 mini-tasks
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
    document.querySelector('[data-testid="topbar-preferences-btn"]')?.click();
    const dialog = await waitFor(() => document.querySelector('[role="dialog"]'));
    const progressTab = await waitFor(() =>
      Array.from(document.querySelectorAll('[role="dialog"] [role="tab"], [role="dialog"] button')).find((el) => /Backup & Snapshots|Progress & Backup/i.test(el.textContent || ''))
    );
    progressTab?.click();
    await waitFor(() => /0\\/14/.test(document.querySelector('[role="dialog"]')?.textContent || ''));
    const dialogText = document.querySelector('[role="dialog"]')?.textContent || '';
    const done = Array.from(document.querySelectorAll('[role="dialog"] button')).find((b) => b.textContent?.trim() === 'Done');
    done?.click();
    const dialogClosed = Boolean(await waitFor(() => !document.querySelector('[role="dialog"]')));
    return { dialogOpen: Boolean(dialog), dialogText, dialogClosed };
  }`);
  assert.equal(modalResult.dialogOpen, true, 'Expected Preferences modal to open');
  assert.match(modalResult.dialogText, /0\/14/);
  assert.match(modalResult.dialogText, /1\/42/);
  assert.equal(modalResult.dialogClosed, true, 'Expected Preferences modal to close');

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
    document.querySelector('[data-testid="left-tab-quirk"]')?.click();
    const hasIeeeQuirks = Boolean(await waitFor(() =>
      /0\\.1\\s*\\+\\s*0\\.2|IEEE 754-2019|binary/i.test(document.body.textContent || '')
    ));
    document.querySelector('[data-testid="left-tab-mastery"]')?.click();
    const campTab = await waitFor(() => document.querySelector('[data-testid="mastery-tab-camp"]'));
    campTab?.click();
    const enterBtn = await waitFor(() =>
      document.querySelector('[data-testid="enter-training-camp-btn"]') ||
      Array.from(document.querySelectorAll('button')).find((b) => /Enter Training Camp/i.test(b.textContent || ''))
    );
    enterBtn?.click();
    const campLaunched = Boolean(await waitFor(() => {
      const active = document.querySelector('[data-testid="training-camp-active"]');
      return active && /Round\\s*1\\s*\\/\\s*7/i.test(active.textContent || '');
    }, 6000));
    return { hasIeeeQuirks, campLaunched, sawCampTab: Boolean(campTab), sawEnterBtn: Boolean(enterBtn) };
  }`);
  assert.equal(quirksAndCamp.hasIeeeQuirks, true, 'Expected Quirks view to show IEEE 754 / binary copy');
  assert.equal(quirksAndCamp.sawCampTab, true, 'Expected mastery-tab-camp button to mount');
  assert.equal(quirksAndCamp.sawEnterBtn, true, 'Expected enter-training-camp-btn button to mount');
  assert.equal(quirksAndCamp.campLaunched, true, 'Expected Training Camp Round 1/7 to launch');

  // 10. Previous-version v3 learner migration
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
    const h1 = document.querySelector('h1')?.textContent?.trim() || '';
    const hasRetractionNotice = Boolean(document.querySelector('[data-testid="curriculum-retraction-notice"]'));
    document.querySelector('[data-testid="left-tab-mastery"]')?.click();
    const sawPreservedMetrics = Boolean(await waitFor(() => {
      const text = document.body.textContent || '';
      return text.includes('83% (15/18)') && text.includes('90%');
    }, 4000));
    const tabBarText = document.querySelector('[role="tablist"][aria-label="Workspace views"]')?.parentElement?.textContent || '';
    const prescriptionBanner = await waitFor(() => document.querySelector('[data-testid="mastery-guide-prescription"]'));
    const prescriptionNamesSkill = /Mutability & Shadowing/i.test(prescriptionBanner?.textContent || '');
    const prescribedDrillBtn = document.querySelector('[data-testid="mastery-prescribed-drill-btn"]');
    if (prescribedDrillBtn) {
      prescribedDrillBtn.click();
    } else {
      const drillsTab = await waitFor(() => document.querySelector('[data-testid="mastery-tab-focused"]'));
      drillsTab?.click();
    }
    const drillBrief = await waitFor(() => {
      const el = document.querySelector('[data-testid="prescribed-drill-brief"]');
      return el && !el.closest('[hidden]') ? el : null;
    });
    const focusToggleBtn = document.querySelector('[data-testid="toggle-drill-focus-config-btn"]');
    const drillOptionsCollapsedByDefault = focusToggleBtn?.getAttribute('aria-expanded') === 'false';
    const instantDrillBtn = await waitFor(() => document.querySelector('[data-testid="rust-instant-procedural-drill-btn"]'));
    if (!prescribedDrillBtn && instantDrillBtn) {
      instantDrillBtn.click();
    }
    const autoLoadedDrillIntoEditor = Boolean(await waitFor(() => {
      const bodyText = document.body.textContent || '';
      return bodyText.includes('Active in editor:') || Boolean(document.querySelector('[data-testid="load-drill-btn"]'));
    }, 30000));
    return {
      headerHasZeroVerified: /0\\s*\\/\\s*14/i.test(tabBarText),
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
  assert.equal(retractionCheck.prescriptionNamesSkill, true, 'Expected MasteryView prescription banner to name Mutability & Shadowing');
  assert.equal(retractionCheck.hasDrillBrief, true, 'Expected Guided Prescribed Drill Brief to render');
  assert.equal(retractionCheck.drillOptionsCollapsedByDefault, true, 'Expected 14-lesson drill configuration options collapsed by default');
  assert.equal(retractionCheck.autoLoadedDrillIntoEditor, true, 'Expected auto-load drill into editor');
}
