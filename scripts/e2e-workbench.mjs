/**
 * Full-Loop Real-Browser End-to-End Suite using `playwright-cli` against a running
 * Mastery Workbench instance (default http://localhost:3000).
 */
import assert from 'node:assert/strict';
import { BASE_URL, PLAYWRIGHT_BROWSER, pw, pwEval, runSmokeApiChecks } from './e2e/e2eHelpers.mjs';
import { runRustCoreE2eFlows } from './e2e/e2eRustFlows.mjs';
import { runPlannerAndMultiCourseE2eFlows } from './e2e/e2ePlannerAndMultiCourse.mjs';
import { runCourseSliderE2eFlows } from './e2e/e2eCourseSliderFlows.mjs';
import { runInteractiveLabE2eFlows } from './e2e/e2eInteractiveLabFlows.mjs';
import { runLiveViewportDesignAudit } from './e2e/e2eDesignAudit.mjs';

async function main() {
  await runSmokeApiChecks();

  try {
    pw('open', BASE_URL, `--browser=${PLAYWRIGHT_BROWSER}`);
    pw('resize', '1440', '900');

    pwEval(`() => {
      localStorage.clear();
      sessionStorage.clear();
      return true;
    }`);
    pw('reload');

    await runLiveViewportDesignAudit();
    pwEval(`() => { localStorage.clear(); sessionStorage.clear(); return true; }`);
    pw('goto', BASE_URL);
    pw('resize', '1440', '900');

    runRustCoreE2eFlows();
    await runPlannerAndMultiCourseE2eFlows();
    await runCourseSliderE2eFlows();
    await runInteractiveLabE2eFlows();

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
      'Full-loop E2E verification passed (health, capabilities, JSON 404, CodeMirror -> rustc, local check-code, v4 gates, planner, multi-course IEEE 754 + Linear Algebra + Probability, live course sliders, 0 errors).'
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
