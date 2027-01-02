import assert from 'node:assert/strict';
import { BASE_URL, fetchHeadersFresh, pwEval } from './e2eHelpers.mjs';

export async function runPlannerAndMultiCourseE2eFlows() {
  // 11. Verify live HTTP CSP permits Supabase & Google Calendar origins + Calm First Visit -> 1-Click Autopilot -> Timer/Calendar/Strict Lock-In/Notifications
  const rootHeaders = await fetchHeadersFresh(BASE_URL);
  const liveCsp = String(rootHeaders['content-security-policy'] || '');
  for (const origin of [
    'https://barlmjebqylivgtqsury.supabase.co',
    'https://play.rust-lang.org',
    'https://www.googleapis.com',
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

    const initialUnreadBadge = document.querySelector('[data-testid="notification-unread-count"]');
    const initialCalmNoUnread = !initialUnreadBadge;

    const hasProactiveConductor = Boolean(document.querySelector('[data-testid="proactive-session-conductor"]'));
    const noDeadCornerGuideBtn = !document.querySelector('[data-testid="topbar-guide-mentor-btn"]');
    const noDuplicateTopBarPlanDock = !document.querySelector('[data-testid="topbar-study-dock"]');

    const tablist = document.querySelector('[aria-label="Workspace views"]');
    const tabBarHasNoHorizontalOverflow = Boolean(
      tablist && tablist.scrollWidth <= tablist.clientWidth + 1
    );
    const firstTabTestId = tablist?.firstElementChild?.getAttribute('data-testid');
    const todayIsFirstTab = firstTabTestId === 'left-tab-lesson';

    const askGuideBtn = await waitFor(() => document.querySelector('[data-testid="conductor-ask-guide-btn"]'));
    askGuideBtn?.click();
    const inlineGuideOpenedOnPlan = Boolean(
      await waitFor(() => document.querySelector('[data-testid="conductor-inline-chat"]'))
    );
    askGuideBtn?.click();

    const openPlannerDrawer = async () => {
      if (!document.querySelector('[data-testid="schedule-workbench-page"]')) {
        window.history.pushState(null, '', '/labs/schedule');
        window.dispatchEvent(new PopStateEvent('popstate'));
        await waitFor(() => document.querySelector('[data-testid="schedule-workbench-page"]'));
      }
    };
    await openPlannerDrawer();

    const onboardingCard = await waitFor(() => document.querySelector('[data-testid="planner-onboarding-card"]'));
    const enableAutopilotBtn = await waitFor(() => document.querySelector('[data-testid="enable-max-autopilot-btn"]'));
    const hadCalmOnboarding = Boolean(onboardingCard && enableAutopilotBtn);

    const unscheduledEl = document.querySelector('[data-testid="planner-projected-finish"]');
    const unscheduledNotTruncated = Boolean(
      unscheduledEl && unscheduledEl.scrollWidth <= unscheduledEl.clientWidth + 1
    );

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

    document.querySelector('[data-testid="start-focus-timer-btn"]')?.click();
    const liveTimerEl = await waitFor(() => document.querySelector('[data-testid="topbar-live-timer"]'));
    const titleHasCountdown = Boolean(await waitFor(() => /^\\[\\d{2}:\\d{2}/.test(document.title), 3000));

    await openPlannerDrawer();
    document.querySelector('[data-testid="schedule-tab-calendar"]')?.click();
    const hasCalendarGrid = Boolean(await waitFor(() => document.querySelector('[data-testid="planner-calendar-grid"]')));
    const hasCalendarExports = Boolean(
      document.querySelector('[data-testid="export-ics-btn"]') &&
      document.querySelector('[data-testid="export-md-btn"]') &&
      document.querySelector('[data-testid="export-json-btn"]')
    );
    window.history.pushState(null, '', '/course/rust/lesson/1');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await waitFor(() => document.querySelector('[data-testid="left-tab-quirk"]'));

    document.querySelector('[data-testid="left-tab-quirk"]')?.click();
    const lockInModalShown = Boolean(await waitFor(() => document.querySelector('[data-testid="strict-lockin-modal"]')));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const lockInDismissedByEsc = Boolean(await waitFor(() => !document.querySelector('[data-testid="strict-lockin-modal"]')));

    document.querySelector('[data-testid="notification-center-btn"]')?.click();
    const notifPopoverOpened = Boolean(await waitFor(() => document.querySelector('[data-testid="notification-center-popover"]')));
    const unreadBadge = document.querySelector('[data-testid="notification-unread-count"]')?.textContent?.trim() || '0';
    document.querySelector('[data-testid="notification-center-btn"]')?.click();

    await openPlannerDrawer();
    document.querySelector('[data-testid="schedule-tab-today"]')?.click();
    document.querySelector('[data-testid="complete-focus-block-btn"]')?.click();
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

  // 11b. Multi-Course E2E Switcher: IEEE 754 (pure mathematical concepts + KaTeX) & Probability & Linear Algebra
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
    window.history.pushState(null, '', '/course/rust/lesson/1');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await waitFor(() => !document.querySelector('[data-testid="schedule-workbench-page"]'));

    const returnToTopics = async () => {
      for (let i = 0; i < 3; i++) {
        if (
          document.querySelector('[data-testid="math-course-pane"]') &&
          document.querySelector('[data-testid="course-switcher-btn"]')
        ) {
          return true;
        }
        const backBtn = document.querySelector('[data-testid="math-lab-back-to-cram"]') ||
          document.querySelector('[data-testid="lesson-back-to-topics-btn"]');
        if (backBtn) {
          backBtn.click();
        }
        const ready = await waitFor(() =>
          document.querySelector('[data-testid="math-course-pane"]') &&
          document.querySelector('[data-testid="course-switcher-btn"]')
        , 2500);
        if (ready) return true;
      }
      return Boolean(document.querySelector('[data-testid="course-switcher-btn"]'));
    };

    const findByTestId = (id) =>
      Array.from(document.querySelectorAll('[data-testid]')).find((el) => el.getAttribute('data-testid') === id) || null;

    const switchCourse = async (courseId) => {
      const optionTestId = 'course-option-' + courseId;
      await returnToTopics();
      const switcher = await waitFor(() => document.querySelector('[data-testid="course-switcher-btn"]'));
      if (switcher) {
        switcher.click();
        const option = await waitFor(() => findByTestId(optionTestId));
        if (!option) return { ok: false, reason: 'missing option ' + optionTestId, path: window.location.pathname, hasMenu: Boolean(document.querySelector('[data-testid="course-switcher-menu"]')) };
        option.click();
      } else {
        const homeBtn = await waitFor(() => document.querySelector('[data-testid="topbar-home-btn"]'));
        homeBtn?.click();
        const card = await waitFor(() => findByTestId('home-course-card-' + courseId));
        if (!card) return { ok: false, reason: 'missing home card', path: window.location.pathname };
        card.click();
      }
      const landed = await waitFor(() =>
        window.location.pathname.startsWith('/course/' + courseId) &&
        document.querySelector('[data-testid="math-module-continue-btn"]')
      );
      if (!landed) {
        return {
          ok: false,
          reason: 'timeout waiting for course route',
          path: window.location.pathname,
          hasLockIn: Boolean(document.querySelector('[data-testid="strict-lockin-modal"]')),
          hasCoursePane: Boolean(document.querySelector('[data-testid="math-course-pane"]')),
          hasContinueBtn: Boolean(document.querySelector('[data-testid="math-module-continue-btn"]')),
        };
      }
      return { ok: true };
    };

    const isVisible = (el) => Boolean(el && el.offsetParent !== null);
    const visibleVerifyBtn = () => {
      const el = document.querySelector('[data-testid="math-verify-btn"]');
      return isVisible(el) ? el : null;
    };
    const visibleKatex = () =>
      Array.from(document.querySelectorAll('.katex')).find((el) => isVisible(el)) || null;

    const enterProblemLabFromLobby = async () => {
      const continueBtn = await waitFor(() => document.querySelector('[data-testid="math-module-continue-btn"]'));
      if (!continueBtn) return { ok: false, reason: 'missing math-module-continue-btn' };
      continueBtn.click();

      const entered = await waitFor(() =>
        visibleVerifyBtn() ||
        document.querySelector('[data-testid="math-topic-lesson-stage"]')
      );
      if (!entered) return { ok: false, reason: 'neither lesson stage nor problem lab mounted' };

      if (!visibleVerifyBtn()) {
        const practiceTab = document.querySelector('[data-testid="topic-mode-practice-tab"]');
        if (practiceTab) {
          practiceTab.click();
        } else {
          for (let step = 0; step < 16; step++) {
            const startPractice = document.querySelector('[data-testid="lesson-start-practice-btn"]');
            if (startPractice) {
              startPractice.click();
              break;
            }
            const stage = document.querySelector('[data-testid="math-topic-lesson-stage"]');
            const prevChapter = stage?.dataset.lessonChapter;
            const nextBtn = document.querySelector('[data-testid="lesson-next-chapter-btn"]');
            if (!nextBtn) break;
            nextBtn.click();
            await waitFor(() => {
              const current = document.querySelector('[data-testid="math-topic-lesson-stage"]');
              return (
                document.querySelector('[data-testid="lesson-start-practice-btn"]') ||
                (current && current.dataset.lessonChapter !== prevChapter)
              );
            });
          }
        }
      }

      const ok = Boolean(await waitFor(() => visibleVerifyBtn() && isVisible(document.querySelector('[data-testid="math-problem-prompt"]'))));
      return {
        ok,
        hasVerifyBtn: Boolean(visibleVerifyBtn()),
        hasKatex: Boolean(visibleKatex()),
        hasStage: Boolean(document.querySelector('[data-testid="math-topic-lesson-stage"]')),
        chapter: document.querySelector('[data-testid="math-topic-lesson-stage"]')?.dataset.lessonChapter || null,
        path: window.location.pathname,
      };
    };

    const ieeeSwitched = await switchCourse('ieee754');
    const ieeeLab = ieeeSwitched.ok ? await enterProblemLabFromLobby() : ieeeSwitched;
    await returnToTopics();

    const linalgSwitched = await switchCourse('linear-algebra');
    const linalgLab = linalgSwitched.ok ? await enterProblemLabFromLobby() : linalgSwitched;
    await returnToTopics();

    const probSwitched = await switchCourse('probability');
    const probLab = probSwitched.ok ? await enterProblemLabFromLobby() : probSwitched;
    await returnToTopics();

    return {
      sawIeeeMathCourse: ieeeLab.ok,
      sawLinearAlgebraLab: linalgLab.ok,
      sawProbabilityLab: probLab.ok,
      ieeeLab,
      linalgLab,
      probLab,
    };
  }`);
  assert.equal(multiCourseCheck.sawIeeeMathCourse, true, `Expected IEEE 754 course switch to open the visible Practice lab (prompt + math-verify-btn): ${JSON.stringify(multiCourseCheck.ieeeLab)}`);
  assert.equal(multiCourseCheck.sawLinearAlgebraLab, true, `Expected Linear Algebra course switch to open the visible Practice lab (prompt + math-verify-btn): ${JSON.stringify(multiCourseCheck.linalgLab)}`);
  assert.equal(multiCourseCheck.sawProbabilityLab, true, `Expected Probability course switch to open the visible Practice lab (prompt + math-verify-btn): ${JSON.stringify(multiCourseCheck.probLab)}`);
}
