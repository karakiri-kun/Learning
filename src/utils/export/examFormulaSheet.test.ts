import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FormulaSheetModal } from '../../components/math/FormulaSheetModal.tsx';
import type { MathCourseProgress, MathCourseSpec } from '../../types/course.ts';
import {
  buildCourseFormulaSheetModel,
  printFormulaSheetViaIframe,
  renderFormulaSheetMarkdown,
  renderFormulaSheetPrintHtml,
} from './examFormulaSheet.ts';

const SAMPLE_COURSE: MathCourseSpec = {
  courseId: 'probability',
  title: 'Probability & <Random> "Processes"',
  courseCode: 'EL2002',
  textbook: 'Yates & Goodman',
  examFocusNote: 'Check conditioning events carefully.',
  modules: [
    {
      id: 'm1', number: 1, weekLabel: 'Week 1', title: 'Axioms & Bayes', shortTitle: 'Axioms & Bayes',
      summary: 'Probability axioms, conditioning, and Bayes posterior updates.',
      textbookRef: 'Ch. 1', bilingualTerms: [], visualizerKind: 'bayes-tree',
      formulas: [{ id: 'f1', label: 'Bayes Rule', expression: 'P(A|B) = P(B|A)P(A)/P(B)', condition: 'P(B) > 0' }],
      problems: [{
        id: 'm1-p1', moduleId: 'm1', stepNumber: 1, title: 'Posterior Update', category: 'guided',
        prompt: 'Compute P(A|B).', formulaHint: 'Use Bayes rule.', inputLabel: 'Answer', inputPlaceholder: '0.5',
        answerSpec: { kind: 'numeric', expected: 0.5, tolerance: 0.01, canonicalDisplay: '0.5' },
        derivationSteps: [], takeaway: 'Multiply likelihood by prior.',
      }],
      traps: [{
        id: 'm1-t1', moduleId: 'm1', title: 'Base-Rate <script>alert(1)</script>', statement: 'Ignore prior?',
        choices: [{ id: 'a', label: 'No' }], correctChoiceId: 'a', explanation: 'Never drop the prior.',
        examRule: 'Always multiply by prior P(A) & normalize.',
      }],
    },
    {
      id: 'm2', number: 2, weekLabel: 'Week 2', title: 'Expectation & Variance', shortTitle: 'Expectation',
      summary: 'Linearity of expectation and variance identities.',
      textbookRef: 'Ch. 2', bilingualTerms: [], visualizerKind: 'discrete-cdf-steps',
      formulas: [{ id: 'f2', label: 'Variance Identity', expression: 'Var(X) = E[X^2] - (E[X])^2' }],
      problems: [{
        id: 'm2-p1', moduleId: 'm2', stepNumber: 1, title: 'Variance Computation', category: 'guided',
        prompt: 'Compute Var(X).', formulaHint: 'Use E[X^2] - (E[X])^2.', inputLabel: 'Answer', inputPlaceholder: '1',
        answerSpec: { kind: 'numeric', expected: 1, tolerance: 0.01, canonicalDisplay: '1' },
        derivationSteps: [], takeaway: 'Square first, then subtract mean squared.',
      }],
      traps: [{
        id: 'm2-t1', moduleId: 'm2', title: 'Independence Trap', statement: 'Var(X+Y)=Var(X)+Var(Y) always?',
        choices: [{ id: 'a', label: 'No' }], correctChoiceId: 'a', explanation: 'Include 2Cov(X,Y).',
        examRule: 'Add 2Cov(X,Y) unless X and Y are uncorrelated.',
      }],
    },
  ],
};

const PARTIAL_PROGRESS: MathCourseProgress = {
  activeModuleId: 'm1',
  completedProblemIds: ['m1-p1', 'm2-p1'],
  passedTrapIds: ['m1-t1', 'm2-t1'],
  attemptsByItemId: { 'm1-p1': 1, 'm2-p1': 1 },
  confidenceByItemId: { 'm1-p1': 'solid', 'm2-p1': 'shaky' },
};

const MASTERED_PROGRESS: MathCourseProgress = {
  activeModuleId: 'm2',
  completedProblemIds: ['m1-p1', 'm2-p1'],
  passedTrapIds: ['m1-t1', 'm2-t1'],
  attemptsByItemId: { 'm1-p1': 1, 'm2-p1': 1 },
  confidenceByItemId: { 'm1-p1': 'solid', 'm2-p1': 'solid' },
};

test('buildCourseFormulaSheetModel filters full vs weak-only and handles mastered fallback', () => {
  const full = buildCourseFormulaSheetModel({
    course: SAMPLE_COURSE, progress: PARTIAL_PROGRESS, fsrsDueOrFadingIds: ['probability:m2-t1'],
    mode: 'full', generatedAtIso: '2026-06-01T00:00:00.000Z',
  });
  assert.equal(full.totalModules, 2);
  assert.equal(full.totalFormulas, 2);
  assert.equal(full.totalTraps, 2);
  assert.equal(full.sections[0]?.isWeakOrFading, false);
  assert.equal(full.sections[1]?.isWeakOrFading, true);

  const weakOnly = buildCourseFormulaSheetModel({
    course: SAMPLE_COURSE, progress: PARTIAL_PROGRESS, fsrsDueOrFadingIds: ['probability:m2-t1'],
    mode: 'weak-only', generatedAtIso: '2026-06-01T00:00:00.000Z',
  });
  assert.equal(weakOnly.totalModules, 1);
  assert.equal(weakOnly.sections[0]?.moduleId, 'm2');
  assert.equal(weakOnly.totalTraps, 1);
  assert.equal(weakOnly.fallbackNote, null);

  const masteredWeak = buildCourseFormulaSheetModel({
    course: SAMPLE_COURSE, progress: MASTERED_PROGRESS, mode: 'weak-only', generatedAtIso: '2026-06-01T00:00:00.000Z',
  });
  assert.equal(masteredWeak.totalModules, 0);
  assert.ok(masteredWeak.fallbackNote && masteredWeak.fallbackNote.includes('mastered'));
});

test('renderFormulaSheetPrintHtml escapes XSS payloads, includes 2-column @page CSS, and has zero external links', () => {
  const model = buildCourseFormulaSheetModel({
    course: SAMPLE_COURSE, progress: PARTIAL_PROGRESS, mode: 'full', generatedAtIso: '2026-06-01T00:00:00.000Z',
  });
  const html = renderFormulaSheetPrintHtml(model);
  assert.match(html, /@page\s*\{\s*size:\s*letter;\s*margin:\s*0\.5in;\s*\}/);
  assert.match(html, /column-count:\s*2/);
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;Random&gt; &quot;Processes&quot;'));
  assert.equal(/https?:\/\//i.test(html), false, 'Must have zero external CDN links');
});

test('renderFormulaSheetMarkdown formats YAML frontmatter, formulas, and traps', () => {
  const model = buildCourseFormulaSheetModel({
    course: SAMPLE_COURSE, progress: PARTIAL_PROGRESS, fsrsDueOrFadingIds: ['m2-t1'],
    mode: 'weak-only', generatedAtIso: '2026-06-01T00:00:00.000Z',
  });
  const md = renderFormulaSheetMarkdown(model);
  assert.ok(md.startsWith('---\n'));
  assert.ok(md.includes('mode: "weak-only"'));
  assert.ok(md.includes('## M2: Expectation & Variance'));
  assert.ok(md.includes('**Variance Identity:**'));
  assert.ok(md.includes('**Independence Trap** _[FSRS due/fading]_:'));
});

test('printFormulaSheetViaIframe returns false in SSR and uses hidden iframe without window.open in DOM', () => {
  assert.equal(printFormulaSheetViaIframe('<html></html>'), false);
  const g = globalThis as { window?: unknown; document?: unknown };
  const [prevWin, prevDoc] = [g.window, g.document];
  let [windowOpenCalled, printCalled, removed] = [false, false, false];
  let afterPrint: (() => void) | null = null;
  const iframe = {
    attrs: {} as Record<string, string>, style: {} as Record<string, string>, srcdoc: '', onload: null as (() => void) | null,
    contentWindow: {
      focus: () => {},
      print: () => { printCalled = true; },
      addEventListener: (ev: string, cb: () => void) => { if (ev === 'afterprint') afterPrint = cb; },
    },
    setAttribute(k: string, v: string) { this.attrs[k] = v; },
    remove() { removed = true; },
  };
  g.window = { open: () => { windowOpenCalled = true; return null; }, setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
  g.document = { body: { appendChild: () => {} }, createElement: () => iframe };
  try {
    assert.equal(printFormulaSheetViaIframe('<!doctype html><p>ok</p>'), true);
    assert.equal(windowOpenCalled, false);
    assert.equal(iframe.attrs['data-testid'], 'formula-sheet-print-frame');
    iframe.onload?.();
    assert.equal(printCalled, true);
    assert.equal(removed, false);
    (afterPrint as (() => void) | null)?.();
    assert.equal(removed, true);
  } finally {
    if (prevWin === undefined) delete g.window; else g.window = prevWin;
    if (prevDoc === undefined) delete g.document; else g.document = prevDoc;
  }
});

test('FormulaSheetModal SSR smoke render includes toggles, counts, and action buttons', () => {
  const markup = renderToStaticMarkup(
    createElement(FormulaSheetModal, {
      isOpen: true, course: SAMPLE_COURSE, progress: PARTIAL_PROGRESS, fsrsDueOrFadingIds: ['m2-t1'], onClose: () => {},
    }),
  );
  assert.ok(markup.includes('Full Course Reference'));
  assert.ok(markup.includes('My Weak &amp; Fading Only'));
  assert.ok(markup.includes('Print / Save PDF'));
  assert.ok(markup.includes('Download Markdown (.md)'));
  assert.ok(markup.includes('2 modules'));
});
