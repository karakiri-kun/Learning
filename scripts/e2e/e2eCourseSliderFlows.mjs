import assert from 'node:assert/strict';
import { pwEval } from './e2eHelpers.mjs';

const MATH_COURSES = [
  { id: 'ieee754', label: 'IEEE 754' },
  { id: 'linear-algebra', label: 'Linear Algebra' },
  { id: 'probability', label: 'Probability' },
  { id: 'signals-systems', label: 'Signals & Systems' },
  { id: 'engineering-math', label: 'Engineering Mathematics' },
  { id: 'microprocessor', label: 'Microprocessor Systems' },
];

export async function runCourseSliderE2eFlows() {
  const results = pwEval(`async () => {
    const waitFor = async (fn, timeoutMs = 8000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const value = fn();
        if (value) return value;
        await new Promise((resolve) => setTimeout(resolve, 60));
      }
      return null;
    };

    const returnToLobbyIfNeeded = async () => {
      for (let i = 0; i < 3; i++) {
        if (
          document.querySelector('[data-testid="math-course-pane"]') &&
          document.querySelector('[data-testid="course-switcher-btn"]')
        ) {
          return true;
        }
        const backBtn = document.querySelector('[data-testid="math-lab-back-to-cram"]') ||
          document.querySelector('[data-testid="lesson-back-to-topics-btn"]');
        if (backBtn) backBtn.click();
        const ready = await waitFor(() =>
          document.querySelector('[data-testid="math-course-pane"]') &&
          document.querySelector('[data-testid="course-switcher-btn"]')
        , 2500);
        if (ready) return true;
      }
      return false;
    };

    const isVisible = (el) => Boolean(el && !el.closest('.hidden') && el.getClientRects().length > 0);
    const getVisible = (selector) => Array.from(document.querySelectorAll(selector)).find(isVisible) || null;

    const findVisibleByTestId = (id) =>
      Array.from(document.querySelectorAll('[data-testid]')).find((el) => el.getAttribute('data-testid') === id && isVisible(el)) || null;

    const findByTestId = (id) =>
      Array.from(document.querySelectorAll('[data-testid]')).find((el) => el.getAttribute('data-testid') === id) || null;

    const switchCourse = async (courseId) => {
      await returnToLobbyIfNeeded();
      const switcher = await waitFor(() => document.querySelector('[data-testid="course-switcher-btn"]'));
      if (switcher) {
        switcher.click();
        const option = await waitFor(() =>
          findByTestId('course-option-' + courseId)
        );
        if (!option) return false;
        option.click();
      } else {
        const homeBtn = await waitFor(() => document.querySelector('[data-testid="topbar-home-btn"]'));
        if (homeBtn) homeBtn.click();
        const card = await waitFor(() =>
          findByTestId('home-course-card-' + courseId)
        );
        if (!card) return false;
        card.click();
      }
      return Boolean(await waitFor(() =>
        window.location.pathname.startsWith('/course/' + courseId) &&
        document.querySelector('[data-testid="math-course-pane"]') &&
        document.querySelector('[data-testid="math-module-continue-btn"]')
      ));
    };

    const openFirstTopic = async (courseId) => {
      if (!(await switchCourse(courseId))) return null;
      document.querySelector('[data-testid="math-module-continue-btn"]')?.click();
      const landed = await waitFor(() =>
        getVisible('[data-testid="math-topic-lesson-stage"]') ||
        getVisible('[data-testid="math-problem-lab"]')
      );
      if (!landed) return null;
      if (landed.getAttribute('data-testid') === 'math-problem-lab') {
        const lessonTab = await waitFor(() => getVisible('[data-testid="topic-mode-lesson-tab"]'));
        if (!lessonTab) return null;
        lessonTab.click();
        return waitFor(() => getVisible('[data-testid="math-topic-lesson-stage"]'));
      }
      return landed;
    };

    const moveToChapter = async (targetId) => {
      const directTab = findVisibleByTestId('lesson-chapter-' + targetId);
      if (directTab) {
        directTab.click();
        return waitFor(() => {
          const current = getVisible('[data-testid="math-topic-lesson-stage"]');
          return current && current.dataset.lessonChapter === targetId ? current : null;
        });
      }
      for (let count = 0; count < 16; count++) {
        const stage = getVisible('[data-testid="math-topic-lesson-stage"]');
        if (!stage) return null;
        if (stage.dataset.lessonChapter === targetId) return stage;
        const previousId = stage.dataset.lessonChapter;
        const next = stage.querySelector('[data-testid="lesson-next-chapter-btn"]');
        if (!next) return null;
        next.click();
        const advanced = await waitFor(() => {
          const current = getVisible('[data-testid="math-topic-lesson-stage"]');
          return current && current.dataset.lessonChapter !== previousId ? current : null;
        });
        if (!advanced) return null;
      }
      return null;
    };

    const equationText = (stage) =>
      stage.querySelector('[data-testid="sci2-binary-equation"]')?.textContent?.replace(/\\s+/g, ' ').trim() || '';

    const invariantText = (stage) =>
      stage.querySelector('[data-testid="sci2-invariant-value"]')?.textContent?.trim() || '';

    const testIeeePointSlide = async () => {
      const stage = await moveToChapter('found-sci2');
      if (!stage) return { ok: false, reason: 'could not navigate to the IEEE scientific notation chapter' };
      const initial = equationText(stage);
      const initialInv = invariantText(stage);
      stage.querySelector('[data-testid="sci2-slide-left"]')?.click();
      const first = await waitFor(() => /11\\.01/.test(equationText(stage)) ? equationText(stage) : null);
      const firstInv = invariantText(stage);
      stage.querySelector('[data-testid="sci2-slide-left"]')?.click();
      const normalized = await waitFor(() => /1\\.101/.test(equationText(stage)) ? equationText(stage) : null);
      const normalizedInv = invariantText(stage);
      const valueRemainsSixPointFive =
        initialInv === '6.5' && firstInv === '6.5' && normalizedInv === '6.5';
      return {
        ok: /110\\.1/.test(initial) && /11\\.01/.test(first || '') && /1\\.101/.test(normalized || '') && valueRemainsSixPointFive,
        initial,
        first,
        normalized,
        valueRemainsSixPointFive,
      };
    };

    const observableSnapshot = (stage) => {
      const copy = stage.cloneNode(true);
      copy.querySelectorAll('input[type="range"]').forEach((input) => input.remove());
      const canvases = Array.from(stage.querySelectorAll('canvas')).map((canvas) => {
        try {
          return canvas.toDataURL();
        } catch {
          return '';
        }
      });
      return copy.innerHTML.replace(/\\s+/g, ' ') + '|CANVAS:' + canvases.join('|');
    };

    const waitForLabReady = async (courseId) => {
      const stage = await moveToChapter('lab');
      if (!stage) return null;
      await waitFor(() => {
        const current = getVisible('[data-testid="math-topic-lesson-stage"]');
        if (!current) return null;
        if ((current.textContent || '').includes('Loading interactive visual lab')) return null;
        if (courseId === 'engineering-math') {
          return current.querySelector('[data-testid="em-rref-matrix-visualizer"]') ||
            current.querySelector('input[type="range"]');
        }
        return current.querySelector('input[type="range"]');
      }, 10000);
      return getVisible('[data-testid="math-topic-lesson-stage"]');
    };

    const exerciseEmRrefLab = async (stage) => {
      const lab = stage.querySelector('[data-testid="em-rref-matrix-visualizer"]');
      if (!lab) return { ok: false, reason: 'missing em-rref-matrix-visualizer' };
      const beforeToggle = observableSnapshot(lab);
      const rrefBtn = Array.from(lab.querySelectorAll('button')).find((b) => /Auto RREF/i.test(b.textContent || ''));
      if (!rrefBtn) return { ok: false, reason: 'missing Auto RREF toggle button' };
      rrefBtn.click();
      const toggled = Boolean(await waitFor(() => {
        const current = document.querySelector('[data-testid="em-rref-matrix-visualizer"]');
        return current && observableSnapshot(current) !== beforeToggle && /Show Step Matrix/i.test(current.textContent || '');
      }, 2500));
      const stepBtn = Array.from(lab.querySelectorAll('button')).find((b) => /Show Step Matrix/i.test(b.textContent || ''));
      stepBtn?.click();
      const cell = await waitFor(() => lab.querySelector('input[type="number"][aria-label="Row 1 Column 1"]'), 2500);
      if (!cell) return { ok: false, toggled, reason: 'missing Row 1 Column 1 number input' };
      const beforeEdit = observableSnapshot(lab);
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(cell, '9');
      cell.dispatchEvent(new Event('input', { bubbles: true }));
      cell.dispatchEvent(new Event('change', { bubbles: true }));
      const edited = Boolean(await waitFor(() => {
        const current = document.querySelector('[data-testid="em-rref-matrix-visualizer"]');
        return current && observableSnapshot(current) !== beforeEdit;
      }, 2500));
      return { ok: toggled && edited, toggled, edited };
    };

    const exerciseVisibleSliders = async (courseId) => {
      const stage = await waitForLabReady(courseId);
      if (!stage) return { courseId, count: 0, changed: 0, reason: 'could not open the course lab chapter' };
      const initialCount = stage.querySelectorAll('input[type="range"]').length;
      if (courseId === 'engineering-math' && initialCount === 0) {
        const matrixCheck = await exerciseEmRrefLab(stage);
        return { courseId, count: 0, changed: 0, interactiveMatrix: matrixCheck, failures: [] };
      }
      let changed = 0;
      const failures = [];
      for (let index = 0; index < initialCount; index++) {
        const currentStage = getVisible('[data-testid="math-topic-lesson-stage"]');
        const input = currentStage?.querySelectorAll('input[type="range"]')[index];
        if (!input || !currentStage) continue;
        const min = Number(input.min);
        const max = Number(input.max);
        const current = Number(input.value);
        const target = current < (min + max) / 2 ? max : min;
        const before = observableSnapshot(currentStage);
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        if (!setter) {
          failures.push('slider ' + index + ': native value setter unavailable');
          continue;
        }
        setter.call(input, String(target));
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        const updated = await waitFor(() => {
          const nextStage = getVisible('[data-testid="math-topic-lesson-stage"]');
          return nextStage && observableSnapshot(nextStage) !== before ? nextStage : null;
        }, 2500);
        if (updated) changed++;
        else failures.push('slider ' + index + ': changing it did not change the displayed result');
      }
      return { courseId, count: initialCount, changed, failures };
    };

    const courseResults = [];
    for (const course of [{"id":"ieee754","label":"IEEE 754"},{"id":"linear-algebra","label":"Linear Algebra"},{"id":"probability","label":"Probability"},{"id":"signals-systems","label":"Signals & Systems"},{"id":"engineering-math","label":"Engineering Mathematics"},{"id":"microprocessor","label":"Microprocessor Systems"}]) {
      const stage = await openFirstTopic(course.id);
      if (!stage) {
        courseResults.push({ courseId: course.id, error: 'could not open first topic' });
        continue;
      }
      if (course.id === 'ieee754') {
        const pointSlide = await testIeeePointSlide();
        courseResults.push({ courseId: course.id, pointSlide });
      } else {
        const sliderResult = await exerciseVisibleSliders(course.id);
        courseResults.push({ courseId: course.id, sliders: sliderResult });
      }
      getVisible('[data-testid="lesson-back-to-topics-btn"]')?.click();
      await waitFor(() => getVisible('[data-testid="math-course-pane"]'));
    }
    return courseResults;
  }`);

  assert.ok(Array.isArray(results), `Expected course slider results, got: ${JSON.stringify(results)}`);
  for (const result of results) {
    assert.equal(result.error, undefined, `${result.courseId}: ${result.error}`);
    if (result.pointSlide) {
      assert.equal(result.pointSlide.ok, true, `IEEE point slide did not update correctly: ${JSON.stringify(result.pointSlide)}`);
      continue;
    }
    if (result.sliders.interactiveMatrix) {
      assert.equal(
        result.sliders.interactiveMatrix.ok,
        true,
        `${result.courseId}: interactive matrix lab failed: ${JSON.stringify(result.sliders.interactiveMatrix)}`
      );
      continue;
    }
    assert.ok(result.sliders.count > 0, `${result.courseId}: expected at least one range slider in the first topic lab`);
    assert.equal(
      result.sliders.changed,
      result.sliders.count,
      `${result.courseId}: expected every visible slider to update its displayed result: ${JSON.stringify(result.sliders.failures)}`
    );
  }
}
