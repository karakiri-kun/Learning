import assert from 'node:assert/strict';
import test from 'node:test';
import { openPrintableCribSheet, type PersonalizedCribSheet } from './fsrsCribSheet.ts';

const SAMPLE_SHEET: PersonalizedCribSheet = {
  generatedAtIso: '2026-05-01T00:00:00.000Z',
  totalWeakItems: 2,
  totalFormulas: 1,
  totalTrapRules: 0,
  sections: [
    {
      courseId: 'probability',
      courseLabel: 'Probability',
      moduleId: 'prob-m1',
      moduleLabel: 'Foundations',
      weakItems: [
        {
          itemId: 'prob-m1-p1',
          title: 'Bayes Rule',
          retrievabilityPct: 62,
          difficulty: 7.4,
          trigger: 'R 62%',
        },
      ],
      formulas: [
        {
          id: 'bayes-theorem',
          label: 'Bayes Theorem',
          expression: 'P(A|B) = P(B|A)P(A)/P(B)',
          condition: 'P(B) > 0',
        },
      ],
      trapRules: [],
    },
  ],
};

test('openPrintableCribSheet returns false in non-DOM SSR environments', () => {
  assert.equal(openPrintableCribSheet(SAMPLE_SHEET), false);
});

test('openPrintableCribSheet uses hidden iframe print flow without calling window.open', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDocument = (globalThis as { document?: unknown }).document;

  let windowOpenCalled = false;
  let focusCalled = false;
  let printCalled = false;
  let removed = false;
  let afterPrintHandler: (() => void) | null = null;
  const appended: unknown[] = [];

  const mockIframe = {
    attrs: {} as Record<string, string>,
    style: {} as Record<string, string>,
    srcdoc: '',
    onload: null as (() => void) | null,
    contentWindow: {
      focus: () => {
        focusCalled = true;
      },
      print: () => {
        printCalled = true;
      },
      addEventListener: (event: string, cb: () => void) => {
        if (event === 'afterprint') afterPrintHandler = cb;
      },
    },
    setAttribute(name: string, value: string) {
      this.attrs[name] = value;
    },
    remove() {
      removed = true;
    },
  };

  (globalThis as { window?: unknown }).window = {
    open: () => {
      windowOpenCalled = true;
      return null;
    },
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
  };
  (globalThis as { document?: unknown }).document = {
    body: {
      appendChild: (node: unknown) => {
        appended.push(node);
      },
    },
    querySelectorAll: () => [{ href: 'http://localhost:3000/assets/katex.css' }],
    createElement: (tag: string) => {
      assert.equal(tag, 'iframe');
      return mockIframe;
    },
  };

  try {
    const ok = openPrintableCribSheet(SAMPLE_SHEET);
    assert.equal(ok, true);
    assert.equal(windowOpenCalled, false, 'Must never call window.open(..., noopener)');
    assert.equal(appended.length, 1);
    assert.equal(mockIframe.attrs['data-testid'], 'crib-sheet-print-frame');
    assert.equal(mockIframe.style.width, '0');
    assert.equal(mockIframe.style.height, '0');
    assert.match(mockIframe.srcdoc, /Personalized Exam Crib Sheet/);
    assert.match(mockIframe.srcdoc, /katex\.css/);

    assert.ok(typeof mockIframe.onload === 'function');
    mockIframe.onload();
    assert.equal(focusCalled, true);
    assert.equal(printCalled, true);
    assert.equal(removed, false);

    assert.ok(typeof afterPrintHandler === 'function');
    (afterPrintHandler as () => void)();
    assert.equal(removed, true);
  } finally {
    if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prevWindow;
    if (prevDocument === undefined) delete (globalThis as { document?: unknown }).document;
    else (globalThis as { document?: unknown }).document = prevDocument;
  }
});
