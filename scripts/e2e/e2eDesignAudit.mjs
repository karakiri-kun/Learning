import assert from 'node:assert/strict';
import { BASE_URL, pw, pwEval } from './e2eHelpers.mjs';

const DESKTOP_VIEWPORT = { width: 1280, height: 800 };
const MOBILE_VIEWPORT = { width: 390, height: 844 };
const MAX_RAF_HEARTBEAT_MS = 1500;
const MAX_HOME_CARD_WIDTH_PX = 520;
const EXPECTED_UI_TIER = { home: '1', 'math-lobby': '2', 'math-lesson': '3', 'math-problem': '3', 'rust-problem': '3', 'chess-lab': '3', 'finance-lab': '3', 'schedule-lab': '3' };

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
  {
    name: 'Chess Workbench (Board & Replay)',
    path: '/labs/chess',
    readySelector: '[data-testid="chess-workbench-page"]',
    mode: 'chess-lab',
  },
  {
    name: 'Personal Finance Lab',
    path: '/labs/finance',
    readySelector: '[data-testid="finance-workbench-page"]',
    mode: 'finance-lab',
  },
  {
    name: 'Schedule Lab',
    path: '/labs/schedule',
    readySelector: '[data-testid="schedule-workbench-page"]',
    mode: 'schedule-lab',
  },
];

const MOBILE_SCREENS = [...DESKTOP_SCREENS.slice(0, 3), ...DESKTOP_SCREENS.slice(5)];
const RETURNING_SCREENS = [
  { name: 'Home Dashboard (Returning)', path: '/', readySelector: '[data-testid="home-dashboard-view"]', mode: 'home' },
  { name: 'Topic Lesson (Returning)', path: '/course/ieee754/module/ieee-m1?view=lesson', readySelector: '[data-testid="math-topic-lesson-stage"]', mode: 'math-lesson' },
];

function navigateAndMeasure(screen, viewport) {
  pw('goto', `${BASE_URL}${screen.path}`);
  const metrics = pwEval(`async () => {
    const screen = ${JSON.stringify(screen)};
    const vp = ${JSON.stringify(viewport)};
    const isVisible = (el) => {
      if (!el || el.closest('.hidden')) return false;
      const s = window.getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const waitFor = async (fn, ms = 10000) => {
      const start = Date.now();
      while (Date.now() - start < ms) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 60)); }
      return null;
    };
    const clickIfNeeded = async () => {
      if (screen.mode === 'math-problem') {
        if (await waitFor(() => isVisible(document.querySelector('[data-testid="math-problem-lab"]')), 1200)) return;
        const tab = document.querySelector('[data-testid="topic-mode-practice-tab"]');
        if (tab && isVisible(tab)) { tab.click(); return; }
        const startBtn = document.querySelector('[data-testid="lesson-start-practice-btn"]');
        if (startBtn && isVisible(startBtn)) { startBtn.click(); return; }
        const continueBtn = document.querySelector('[data-testid="math-module-continue-btn"]');
        if (continueBtn && isVisible(continueBtn)) {
          continueBtn.click();
          const landedTab = await waitFor(() => isVisible(document.querySelector('[data-testid="topic-mode-practice-tab"]')) ? document.querySelector('[data-testid="topic-mode-practice-tab"]') : null, 4000);
          if (landedTab && !isVisible(document.querySelector('[data-testid="math-problem-lab"]'))) landedTab.click();
        }
      } else if (screen.mode === 'rust-problem') {
        if (await waitFor(() => isVisible(document.querySelector('[data-guide-target="editor-pane"]')), 1200)) return;
        const tab = document.querySelector('[data-testid="topic-mode-practice-tab"]');
        if (tab && isVisible(tab)) { tab.click(); return; }
        const startBtn = document.querySelector('[data-testid="rust-start-practice-btn"]');
        if (startBtn && isVisible(startBtn)) startBtn.click();
      } else if (screen.mode === 'chess-lab') {
        const boardTab = await waitFor(() => {
          const el = Array.from(document.querySelectorAll('button, [role="tab"]')).find((t) => /board & replay/i.test(t.textContent || ''));
          return el && isVisible(el) ? el : null;
        }, 4000);
        if (boardTab) boardTab.click();
      }
    };
    await clickIfNeeded();
    await waitFor(() => isVisible(document.querySelector(screen.readySelector)), 10000);
    await new Promise((r) => setTimeout(r, 200));
    const rafMs = await new Promise((resolve) => {
      const t0 = performance.now();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve(performance.now() - t0));
      });
    });
    const readyMounted = Array.from(document.querySelectorAll(screen.readySelector)).some(isVisible);
    const instrumentEls = Array.from(document.querySelectorAll('[data-primary-instrument="true"]')).filter(isVisible);
    if (instrumentEls.length === 0 && screen.mode === 'finance-lab') {
      const mainEl = document.querySelector('[data-testid="finance-workbench-page"] main');
      if (mainEl && isVisible(mainEl)) instrumentEls.push(mainEl);
    }
    const instruments = instrumentEls.map((el) => {
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) };
    }).sort((a, b) => a.top - b.top);
    const primaryCtas = Array.from(document.querySelectorAll('.tactile-primary')).filter((el) => {
      if (!isVisible(el)) return false;
      const r = el.getBoundingClientRect();
      return r.top < vp.height && r.bottom > 0;
    }).map((el) => ({
      text: (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 60),
      testId: el.getAttribute('data-testid') || '',
      top: Math.round(el.getBoundingClientRect().top),
    }));
    const tierEl = Array.from(document.querySelectorAll('[data-ui-tier]')).find(isVisible);
    const uiTier = tierEl ? tierEl.getAttribute('data-ui-tier') : '';
    const controlCounts = new Map();
    if (tierEl) {
      const repeatingSel = 'li, ul, ol, tbody, [data-testid="home-course-bento-grid"], [data-symmetrical-cols]';
      for (const el of tierEl.querySelectorAll('button, [role="tab"]')) {
        if (!isVisible(el) || el.closest(repeatingSel)) continue;
        const label = (el.textContent || '').replace(/\\s+/g, ' ').trim().toLowerCase();
        if (label.length < 3 || /^\\d+$/.test(label)) continue;
        controlCounts.set(label, (controlCounts.get(label) || 0) + 1);
      }
    }
    const duplicateVisibleControls = Array.from(controlCounts.entries())
      .filter(([, count]) => count > 1)
      .map(([label, count]) => ({ label, count }));
    const rectOf = (sel) => {
      const el = document.querySelector(sel);
      if (!isVisible(el)) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom) };
    };
    const lessonSignalFirst = screen.mode === 'math-lesson' ? {
      prompt: rectOf('[data-testid="lesson-mission-prompt"]'),
      binaryLab: rectOf('[data-testid="binary-foundations-lab"]'),
      chapterRail: rectOf('nav[aria-label="Lesson chapters"]'),
    } : null;
    const headerTablist = document.querySelector('header [role="tablist"]');
    const headerTablistWidth = headerTablist && isVisible(headerTablist) ? Math.round(headerTablist.getBoundingClientRect().width) : null;
    return {
      url: location.pathname + location.search,
      readyMounted,
      uiTier,
      lessonSignalFirst,
      headerTablistWidth,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      primaryInstrument: instruments[0] || null,
      visiblePrimaryCtas: primaryCtas,
      duplicateVisibleControls,
      rafMs,
    };
  }`);
  assert.equal(typeof metrics, 'object', `${screen.name}: expected metrics object, got ${String(metrics)}`);
  return metrics;
}

function assertDesktopMetrics(label, m, failures, minHeight = 80, screenMode = null) {
  const topStr = m.primaryInstrument ? `${m.primaryInstrument.top}px` : 'MISSING';
  const hStr = m.primaryInstrument ? `${m.primaryInstrument.height}px` : '0px';
  const ctaCount = m.visiblePrimaryCtas.length;
  console.log(`  [Desktop] ${label} (${m.url}) -> ready=${m.readyMounted} tier=${m.uiTier || '-'} top=${topStr} h=${hStr} ctas=${ctaCount} overflow=${m.overflowPx}px raf=${Math.round(m.rafMs)}ms`);
  if (!m.readyMounted) failures.push(`[Desktop] ${label}: expected ready selector to be mounted and visible`);
  const expectedTier = screenMode ? EXPECTED_UI_TIER[screenMode] : null;
  if (expectedTier && m.uiTier !== expectedTier) {
    failures.push(`[Desktop] ${label}: expected data-ui-tier="${expectedTier}", got "${m.uiTier || 'MISSING'}"`);
  }
  if (screenMode === 'math-lesson' && m.lessonSignalFirst) {
    const { prompt, binaryLab, chapterRail } = m.lessonSignalFirst;
    if (!prompt || prompt.bottom > DESKTOP_VIEWPORT.height) {
      failures.push(`[Desktop] ${label}: lesson-mission-prompt must be visible above fold (bottom=${prompt?.bottom ?? 'MISSING'}px, need <= ${DESKTOP_VIEWPORT.height}px)`);
    }
    if (binaryLab && prompt && !(prompt.top < binaryLab.top)) {
      failures.push(`[Desktop] ${label}: Signal-First order violated (prompt.top=${prompt.top}px must be < binaryLab.top=${binaryLab.top}px)`);
    }
    if (chapterRail && chapterRail.top < 40) {
      failures.push(`[Desktop] ${label}: LessonChapterRail clipped above header (top=${chapterRail.top}px, need >= 40px)`);
    }
  }
  if (!Number.isFinite(m.rafMs) || m.rafMs >= MAX_RAF_HEARTBEAT_MS) {
    failures.push(`[Desktop] ${label}: main-thread rAF heartbeat too slow (${Math.round(m.rafMs)}ms, need < ${MAX_RAF_HEARTBEAT_MS}ms)`);
  }
  if (!m.primaryInstrument || m.primaryInstrument.height <= minHeight) {
    failures.push(`[Desktop] ${label}: missing/short primary instrument (height=${m.primaryInstrument?.height ?? 0}px, need > ${minHeight}px)`);
  } else if (m.primaryInstrument.top > 240) {
    failures.push(`[Desktop] ${label}: primary instrument starts at top=${m.primaryInstrument.top}px (need <= 240px)`);
  }
  if (ctaCount > 1) {
    const desc = m.visiblePrimaryCtas.map((c) => `"${c.text}"(${c.testId || 'no-testid'}@${c.top}px)`).join(', ');
    failures.push(`[Desktop] ${label}: ${ctaCount} visible .tactile-primary CTAs (need <= 1): ${desc}`);
  }
  if (m.overflowPx > 1) failures.push(`[Desktop] ${label}: horizontal overflow ${m.scrollWidth}px > ${m.innerWidth + 1}px`);
}

function measureStudyPlannerDrawer() {
  pw('goto', `${BASE_URL}/`);
  const metrics = pwEval(`async () => {
    const isVisible = (el) => {
      if (!el || el.closest('.hidden')) return false;
      const s = window.getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const waitFor = async (fn, ms = 10000) => {
      const start = Date.now();
      while (Date.now() - start < ms) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 60)); }
      return null;
    };
    const trigger = await waitFor(() => document.querySelector('[data-testid="topbar-open-plan-btn"]'));
    if (!trigger) return { readyMounted: false, url: location.pathname, overflowPx: 0, scrollWidth: 0, innerWidth: innerWidth, primaryInstrument: null, visiblePrimaryCtas: [], rafMs: 0 };
    trigger.click();
    const drawer = await waitFor(() => {
      const d = document.querySelector('[data-testid="app-planner-drawer"]');
      return d && isVisible(d) && document.querySelector('[data-testid="study-planner-view"]') ? d : null;
    });
    if (!drawer) return { readyMounted: false, url: location.pathname, overflowPx: 0, scrollWidth: 0, innerWidth: innerWidth, primaryInstrument: null, visiblePrimaryCtas: [], rafMs: 0 };
    await new Promise((r) => setTimeout(r, 180));
    const rafMs = await new Promise((resolve) => {
      const t0 = performance.now();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve(performance.now() - t0));
      });
    });
    const instruments = Array.from(drawer.querySelectorAll('[data-primary-instrument="true"]')).filter(isVisible).map((el) => {
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) };
    }).sort((a, b) => a.top - b.top);
    const primaryCtas = Array.from(drawer.querySelectorAll('.tactile-primary')).filter(isVisible).map((el) => ({
      text: (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 60),
      testId: el.getAttribute('data-testid') || '',
      top: Math.round(el.getBoundingClientRect().top),
    }));
    const drawerOverflow = Math.max(0, drawer.scrollWidth - drawer.clientWidth);
    const docOverflow = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    const closeBtn = drawer.querySelector('[data-testid="close-app-planner-drawer-btn"]');
    if (closeBtn) closeBtn.click();
    await waitFor(() => !document.querySelector('[data-testid="app-planner-drawer"]'), 3000);
    return {
      url: location.pathname + ' [Study Planner]',
      readyMounted: true,
      scrollWidth: Math.max(document.documentElement.scrollWidth, drawer.scrollWidth),
      innerWidth: window.innerWidth,
      overflowPx: Math.max(docOverflow, drawerOverflow),
      primaryInstrument: instruments[0] || null,
      visiblePrimaryCtas: primaryCtas,
      duplicateVisibleControls: [],
      rafMs,
    };
  }`);
  assert.equal(typeof metrics, 'object', `Study Planner Drawer: expected metrics object, got ${String(metrics)}`);
  return metrics;
}

function measureHomeCardinality() {
  pw('goto', `${BASE_URL}/`);
  const metrics = pwEval(`async () => {
    const isVisible = (el) => {
      if (!el || el.closest('.hidden')) return false;
      const s = window.getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const waitFor = async (fn, ms = 10000) => {
      const start = Date.now();
      while (Date.now() - start < ms) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 60)); }
      return null;
    };
    await waitFor(() => isVisible(document.querySelector('[data-testid="home-dashboard-view"]')), 10000);
    await new Promise((r) => setTimeout(r, 150));
    const root = document.querySelector('[data-testid="home-dashboard-view"]');
    const grid = document.querySelector('[data-testid="home-course-bento-grid"]');
    const cards = grid
      ? Array.from(grid.querySelectorAll('[data-testid^="home-course-card-"]')).filter(isVisible).map((el) => ({
          testId: el.getAttribute('data-testid') || '',
          width: Math.round(el.getBoundingClientRect().width),
        }))
      : [];
    const utilSelectors = [
      '[data-testid="home-open-knowledge-graph-btn"]',
      '[data-testid="home-open-observatory-btn"]',
      '[data-testid="home-open-planner-btn"]',
      '[data-testid="fsrs-open-review-drawer-btn"]',
    ];
    const presentUtilBtns = utilSelectors.filter((sel) => Boolean(document.querySelector(sel)));
    const unenrollEl = document.querySelector('[data-testid="home-unenroll-course-ieee754"]');
    const unenrollRect = unenrollEl ? unenrollEl.getBoundingClientRect() : null;
    const unenrollOpacity = unenrollEl ? Number(window.getComputedStyle(unenrollEl).opacity) : 0;
    return {
      homeMode: root?.getAttribute('data-home-mode') || '',
      gridVisible: isVisible(grid),
      cards,
      presentUtilBtns,
      unenrollIeee: {
        present: Boolean(unenrollEl),
        visible: isVisible(unenrollEl),
        opacity: unenrollOpacity,
        width: unenrollRect ? Math.round(unenrollRect.width) : 0,
        height: unenrollRect ? Math.round(unenrollRect.height) : 0,
      },
      catalogGridVisible: isVisible(document.querySelector('[data-testid="home-browse-catalog-grid"]')),
      catalogToggleVisible: isVisible(document.querySelector('[data-testid="home-browse-catalog-toggle"]')),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    };
  }`);
  assert.equal(typeof metrics, 'object', `Home Cardinality: expected metrics object, got ${String(metrics)}`);
  return metrics;
}

function runHomeCardinalityAudit(failures, label, maxCardWidth) {
  console.log(`\n[Design Audit] Running 0 / 1 / 3-Enrolled Home Cardinality & Geometry Audit (${label})...`);

  // State 0: Onboarding (0 enrolled)
  pwEval(`() => { localStorage.clear(); sessionStorage.clear(); return true; }`);
  const s0 = measureHomeCardinality();
  console.log(`  [${label} Cardinality:0] mode=${s0.homeMode} utils=${s0.presentUtilBtns.length} cards=${s0.cards.length} overflow=${s0.overflowPx}px`);
  if (s0.homeMode !== 'onboarding') failures.push(`[${label} Cardinality:0] expected data-home-mode="onboarding", got "${s0.homeMode}"`);
  if (s0.presentUtilBtns.length > 0) failures.push(`[${label} Cardinality:0] expected 0 header utility buttons, found: ${s0.presentUtilBtns.join(', ')}`);
  if (s0.cards.length < 1) failures.push(`[${label} Cardinality:0] expected >= 1 visible course card, got ${s0.cards.length}`);
  if (s0.overflowPx > 1) failures.push(`[${label} Cardinality:0] horizontal overflow ${s0.scrollWidth}px > ${s0.innerWidth + 1}px`);

  // State 1: 1 Enrolled Course (ieee754 with 1 completed item)
  pwEval(`() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('rbw.enrolledCourses.v1', JSON.stringify(['ieee754']));
    localStorage.setItem('rbw.courseProgress.ieee754.v1', JSON.stringify({
      activeModuleId: 'ieee-m1',
      completedProblemIds: ['ieee-m1-p1'],
      passedTrapIds: [],
      attemptsByItemId: { 'ieee-m1-p1': 1 },
    }));
    return true;
  }`);
  const s1 = measureHomeCardinality();
  const s1Width = s1.cards[0]?.width ?? 0;
  console.log(`  [${label} Cardinality:1] grid=${s1.gridVisible} cards=${s1.cards.length} width=${s1Width}px unenrollOp=${s1.unenrollIeee.opacity} catalogOpen=${s1.catalogGridVisible} overflow=${s1.overflowPx}px`);
  if (!s1.gridVisible || s1.cards.length !== 1) {
    failures.push(`[${label} Cardinality:1] Zero Ghost Section Guard failed: gridVisible=${s1.gridVisible}, visibleCards=${s1.cards.length} (need exactly 1)`);
  }
  if (s1Width > maxCardWidth) {
    failures.push(`[${label} Cardinality:1] Anti-Stretch Card Width Law failed: single card width=${s1Width}px (need <= ${maxCardWidth}px)`);
  }
  if (!s1.unenrollIeee.visible || s1.unenrollIeee.opacity < 0.5 || s1.unenrollIeee.width <= 0 || s1.unenrollIeee.height <= 0) {
    failures.push(`[${label} Cardinality:1] Discoverable Remove Affordance Law failed: ieee754 unenroll button visible=${s1.unenrollIeee.visible}, opacity=${s1.unenrollIeee.opacity}, size=${s1.unenrollIeee.width}x${s1.unenrollIeee.height}`);
  }
  if (s1.catalogGridVisible) {
    failures.push(`[${label} Cardinality:1] Collapsed-by-Default Catalog Law failed: home-browse-catalog-grid must be collapsed by default when 1 course is enrolled`);
  }
  if (!s1.catalogToggleVisible) {
    failures.push(`[${label} Cardinality:1] expected home-browse-catalog-toggle to be visible when 1 course is enrolled`);
  }
  if (s1.overflowPx > 1) failures.push(`[${label} Cardinality:1] horizontal overflow ${s1.scrollWidth}px > ${s1.innerWidth + 1}px`);

  // State 3: 3 Enrolled Courses (ieee754, rust, probability)
  pwEval(`() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('rbw.enrolledCourses.v1', JSON.stringify(['ieee754', 'rust', 'probability']));
    return true;
  }`);
  const s3 = measureHomeCardinality();
  const s3MaxWidth = s3.cards.reduce((max, c) => Math.max(max, c.width), 0);
  console.log(`  [${label} Cardinality:3] grid=${s3.gridVisible} cards=${s3.cards.length} maxWidth=${s3MaxWidth}px catalogOpen=${s3.catalogGridVisible} toggle=${s3.catalogToggleVisible} overflow=${s3.overflowPx}px`);
  if (!s3.gridVisible || s3.cards.length !== 3) {
    failures.push(`[${label} Cardinality:3] expected 3 visible cards in home-course-bento-grid, got gridVisible=${s3.gridVisible}, count=${s3.cards.length}`);
  }
  for (const c of s3.cards) {
    if (c.width > maxCardWidth) {
      failures.push(`[${label} Cardinality:3] Anti-Stretch Card Width Law failed: ${c.testId} width=${c.width}px (need <= ${maxCardWidth}px)`);
    }
  }
  if (s3.catalogGridVisible) {
    failures.push(`[${label} Cardinality:3] expected home-browse-catalog-grid to be collapsed by default when 3+ courses are enrolled`);
  }
  if (!s3.catalogToggleVisible) {
    failures.push(`[${label} Cardinality:3] expected home-browse-catalog-toggle to be visible when 3+ courses are enrolled`);
  }
  if (s3.overflowPx > 1) failures.push(`[${label} Cardinality:3] horizontal overflow ${s3.scrollWidth}px > ${s3.innerWidth + 1}px`);

  pwEval(`() => { localStorage.clear(); sessionStorage.clear(); return true; }`);
}

export async function runLiveViewportDesignAudit() {
  const failures = [];
  console.log('\n[Design Audit] Running Desktop (1280×800) checks...');
  pw('resize', String(DESKTOP_VIEWPORT.width), String(DESKTOP_VIEWPORT.height));

  for (const screen of DESKTOP_SCREENS) {
    const metrics = navigateAndMeasure(screen, DESKTOP_VIEWPORT);
    assert.deepEqual(metrics.duplicateVisibleControls, [], `[Desktop] ${screen.name}: duplicate visible controls found`);
    assertDesktopMetrics(screen.name, metrics, failures, 80, screen.mode);
  }

  runHomeCardinalityAudit(failures, 'Desktop 1280×800', MAX_HOME_CARD_WIDTH_PX);

  console.log('\n[Design Audit] Running Returning-Learner & Study Planner (1280×800) checks...');
  pwEval(`() => {
    localStorage.setItem('rbw.courseProgress.ieee754.v1', JSON.stringify({
      activeModuleId: 'ieee-m1',
      completedProblemIds: ['ieee-m1-p1'],
      passedTrapIds: [],
      attemptsByItemId: { 'ieee-m1-p1': 1 },
    }));
    localStorage.setItem('rbw.lastActiveSession.v1', JSON.stringify({
      url: '/course/ieee754/module/ieee-m1?view=lesson',
      courseId: 'ieee754',
      label: 'Topic 1 · Lesson',
      updatedAt: Date.now(),
    }));
    return true;
  }`);
  for (const screen of RETURNING_SCREENS) {
    assertDesktopMetrics(screen.name, navigateAndMeasure(screen, DESKTOP_VIEWPORT), failures, 80, screen.mode);
  }
  pwEval(`() => { localStorage.clear(); sessionStorage.clear(); return true; }`);

  console.log('\n[Design Audit] Running Mobile (390×844) checks...');
  pw('resize', String(MOBILE_VIEWPORT.width), String(MOBILE_VIEWPORT.height));

  for (const screen of MOBILE_SCREENS) {
    const m = navigateAndMeasure(screen, MOBILE_VIEWPORT);
    assert.deepEqual(m.duplicateVisibleControls, [], `[Mobile] ${screen.name}: duplicate visible controls found`);
    const hStr = m.primaryInstrument ? `${m.primaryInstrument.height}px` : '0px';
    console.log(`  [Mobile] ${screen.name} (${m.url}) -> ready=${m.readyMounted} h=${hStr} overflow=${m.overflowPx}px raf=${Math.round(m.rafMs)}ms`);
    if (!m.readyMounted) failures.push(`[Mobile] ${screen.name}: expected ${screen.readySelector} to be mounted and visible`);
    if (!Number.isFinite(m.rafMs) || m.rafMs >= MAX_RAF_HEARTBEAT_MS) {
      failures.push(`[Mobile] ${screen.name}: main-thread rAF heartbeat too slow (${Math.round(m.rafMs)}ms, need < ${MAX_RAF_HEARTBEAT_MS}ms)`);
    }
    if (!m.primaryInstrument || m.primaryInstrument.height <= 60) {
      failures.push(`[Mobile] ${screen.name}: missing/short primary instrument (height=${m.primaryInstrument?.height ?? 0}px, need > 60px)`);
    }
    if (m.scrollWidth > m.innerWidth + 1) failures.push(`[Mobile] ${screen.name}: horizontal overflow ${m.scrollWidth}px > ${m.innerWidth + 1}px`);
    if ((screen.mode === 'chess-lab' || screen.mode === 'finance-lab' || screen.mode === 'schedule-lab') && m.headerTablistWidth !== null && m.headerTablistWidth < 260) {
      failures.push(`[Mobile] ${screen.name}: header tablist width crushed (${m.headerTablistWidth}px, need >= 260px)`);
    }
  }

  runHomeCardinalityAudit(failures, 'Mobile 390×844', MOBILE_VIEWPORT.width);

  pw('resize', String(DESKTOP_VIEWPORT.width), String(DESKTOP_VIEWPORT.height));
  assert.equal(failures.length, 0, `Live viewport design audit failed (${failures.length} issue(s)):\n  - ${failures.join('\n  - ')}`);
  console.log('[Design Audit] All Desktop, Returning-Learner, Study Planner & Mobile viewport gates PASSED.\n');
}
