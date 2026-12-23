import assert from 'node:assert/strict';
import { BASE_URL, pw, pwEval } from './e2eHelpers.mjs';

const DESKTOP_VIEWPORT = { width: 1280, height: 800 };
const MOBILE_VIEWPORT = { width: 390, height: 844 };

const DESKTOP_SCREENS = [
  {
    name: 'Home Dashboard',
    path: '/',
    readySelector: '[data-testid="home-dashboard-view"]',
    mode: 'home',
  },
  {
    name: 'Course Lobby (IEEE 754)',
    path: '/course/ieee754',
    readySelector: '[data-testid="math-course-pane"]',
    mode: 'math-lobby',
  },
  {
    name: 'Topic Lesson (Bits & Binary)',
    path: '/course/ieee754/module/ieee-m1?view=lesson',
    readySelector: '[data-testid="math-topic-lesson-stage"]',
    mode: 'math-lesson',
  },
  {
    name: 'Math Practice (IEEE 754)',
    path: '/course/ieee754/module/ieee-m1?view=problem',
    readySelector: '[data-testid="math-problem-lab"]',
    mode: 'math-problem',
  },
  {
    name: 'Rust Code Lab (Lesson 1)',
    path: '/course/rust/lesson/1?view=problem',
    readySelector: '[data-guide-target="editor-pane"]',
    mode: 'rust-problem',
  },
];

const MOBILE_SCREENS = DESKTOP_SCREENS.slice(0, 3);

function navigateAndMeasure(screen, viewport) {
  pw('goto', `${BASE_URL}${screen.path}`);
  const metrics = pwEval(`async () => {
    const screen = ${JSON.stringify(screen)};
    const vp = ${JSON.stringify(viewport)};
    const isVisible = (el) => {
      if (!el || el.closest('.hidden')) return false;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const waitFor = async (fn, timeoutMs = 10000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const val = fn();
        if (val) return val;
        await new Promise((r) => setTimeout(r, 60));
      }
      return null;
    };

    const clickIfNeeded = async () => {
      if (screen.mode === 'math-problem') {
        const lab = await waitFor(() =>
          document.querySelector('[data-testid="math-problem-lab"]') &&
          isVisible(document.querySelector('[data-testid="math-problem-lab"]'))
            ? document.querySelector('[data-testid="math-problem-lab"]')
            : null,
          1200
        );
        if (lab) return;
        const tab = document.querySelector('[data-testid="topic-mode-practice-tab"]');
        if (tab && isVisible(tab)) { tab.click(); return; }
        const startBtn = document.querySelector('[data-testid="lesson-start-practice-btn"]');
        if (startBtn && isVisible(startBtn)) { startBtn.click(); return; }
        const continueBtn = document.querySelector('[data-testid="math-module-continue-btn"]');
        if (continueBtn && isVisible(continueBtn)) {
          continueBtn.click();
          const landedTab = await waitFor(() => {
            const t = document.querySelector('[data-testid="topic-mode-practice-tab"]');
            return t && isVisible(t) ? t : null;
          }, 4000);
          if (landedTab && !isVisible(document.querySelector('[data-testid="math-problem-lab"]'))) {
            landedTab.click();
          }
        }
      } else if (screen.mode === 'rust-problem') {
        const ed = await waitFor(() => {
          const el = document.querySelector('[data-guide-target="editor-pane"]');
          return el && isVisible(el) ? el : null;
        }, 1200);
        if (ed) return;
        const tab = document.querySelector('[data-testid="topic-mode-practice-tab"]');
        if (tab && isVisible(tab)) { tab.click(); return; }
        const startBtn = document.querySelector('[data-testid="rust-start-practice-btn"]');
        if (startBtn && isVisible(startBtn)) { startBtn.click(); }
      }
    };

    await clickIfNeeded();
    await waitFor(() => {
      const target = document.querySelector(screen.readySelector);
      return target && isVisible(target);
    }, 10000);
    await new Promise((r) => setTimeout(r, 200));

    const readyMounted = Boolean(
      Array.from(document.querySelectorAll(screen.readySelector)).some(isVisible)
    );
    const instruments = Array.from(document.querySelectorAll('[data-primary-instrument="true"]'))
      .filter(isVisible)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) };
      });
    instruments.sort((a, b) => a.top - b.top);
    const primary = instruments[0] || null;

    const primaryCtas = Array.from(document.querySelectorAll('.tactile-primary'))
      .filter((el) => {
        if (!isVisible(el)) return false;
        const r = el.getBoundingClientRect();
        return r.top < vp.height && r.bottom > 0;
      })
      .map((el) => ({
        text: (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 60),
        testId: el.getAttribute('data-testid') || '',
        top: Math.round(el.getBoundingClientRect().top),
      }));

    return {
      url: window.location.pathname + window.location.search,
      readyMounted,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      instrumentCount: instruments.length,
      primaryInstrument: primary,
      visiblePrimaryCtas: primaryCtas,
    };
  }`);

  assert.equal(typeof metrics, 'object', `${screen.name}: expected metrics object, got ${String(metrics)}`);
  return metrics;
}

export async function runLiveViewportDesignAudit() {
  const failures = [];
  console.log('\n[Design Audit] Running Desktop (1280×800) checks...');
  pw('resize', String(DESKTOP_VIEWPORT.width), String(DESKTOP_VIEWPORT.height));

  for (const screen of DESKTOP_SCREENS) {
    const m = navigateAndMeasure(screen, DESKTOP_VIEWPORT);
    const topStr = m.primaryInstrument ? `${m.primaryInstrument.top}px` : 'MISSING';
    const hStr = m.primaryInstrument ? `${m.primaryInstrument.height}px` : '0px';
    const ctaCount = m.visiblePrimaryCtas.length;
    console.log(
      `  [Desktop] ${screen.name} (${m.url}) -> ready=${m.readyMounted} top=${topStr} h=${hStr} ctas=${ctaCount} overflow=${m.overflowPx}px`
    );

    if (!m.readyMounted) {
      failures.push(`[Desktop] ${screen.name}: expected ${screen.readySelector} to be mounted and visible`);
    }
    if (!m.primaryInstrument || m.primaryInstrument.height <= 80) {
      failures.push(`[Desktop] ${screen.name}: missing/short primary instrument (height=${m.primaryInstrument?.height ?? 0}px, need > 80px)`);
    } else if (m.primaryInstrument.top > 240) {
      failures.push(`[Desktop] ${screen.name}: primary instrument starts at top=${m.primaryInstrument.top}px (need <= 240px)`);
    }
    if (ctaCount > 1) {
      const desc = m.visiblePrimaryCtas.map((c) => `"${c.text}"(${c.testId || 'no-testid'}@${c.top}px)`).join(', ');
      failures.push(`[Desktop] ${screen.name}: ${ctaCount} visible .tactile-primary CTAs (need <= 1): ${desc}`);
    }
    if (m.scrollWidth > m.innerWidth + 1) {
      failures.push(`[Desktop] ${screen.name}: horizontal overflow ${m.scrollWidth}px > ${m.innerWidth + 1}px`);
    }
  }

  console.log('\n[Design Audit] Running Mobile (390×844) checks...');
  pw('resize', String(MOBILE_VIEWPORT.width), String(MOBILE_VIEWPORT.height));

  for (const screen of MOBILE_SCREENS) {
    const m = navigateAndMeasure(screen, MOBILE_VIEWPORT);
    const hStr = m.primaryInstrument ? `${m.primaryInstrument.height}px` : '0px';
    console.log(
      `  [Mobile] ${screen.name} (${m.url}) -> ready=${m.readyMounted} h=${hStr} overflow=${m.overflowPx}px`
    );

    if (!m.readyMounted) {
      failures.push(`[Mobile] ${screen.name}: expected ${screen.readySelector} to be mounted and visible`);
    }
    if (!m.primaryInstrument || m.primaryInstrument.height <= 60) {
      failures.push(`[Mobile] ${screen.name}: missing/short primary instrument (height=${m.primaryInstrument?.height ?? 0}px, need > 60px)`);
    }
    if (m.scrollWidth > m.innerWidth + 1) {
      failures.push(`[Mobile] ${screen.name}: horizontal overflow ${m.scrollWidth}px > ${m.innerWidth + 1}px`);
    }
  }

  // Always reset viewport cleanly to Desktop 1280×800 for any subsequent E2E steps
  pw('resize', String(DESKTOP_VIEWPORT.width), String(DESKTOP_VIEWPORT.height));

  assert.equal(
    failures.length,
    0,
    `Live viewport design audit failed (${failures.length} issue(s)):\n  - ${failures.join('\n  - ')}`
  );
  console.log('[Design Audit] All Desktop (1280×800) & Mobile (390×844) viewport gates PASSED.\n');
}
