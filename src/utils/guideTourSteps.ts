export type GuideHighlightTarget =
  | 'guide-bar'
  | 'lesson-pane'
  | 'editor-pane'
  | 'run-button'
  | 'output-pane'
  | 'mastery-tab'
  | 'plan-tab'
  | 'mentor-btn';

export type GuideActionKind =
  | 'load-task'
  | 'run-code'
  | 'explain-error'
  | 'check-code'
  | 'open-predict'
  | 'open-drill'
  | 'open-synthesis-sprint'
  | 'open-synthesis-drill'
  | 'review-missed'
  | 'next-lesson'
  | 'open-lesson-tab'
  | 'open-plan'
  | 'open-mentor'
  | 'focus-editor';

export interface GuideAction {
  kind: GuideActionKind;
  label: string;
  taskId?: string;
  lessonId?: number;
  errorCode?: string;
}

export interface GuideJourneyStage {
  id: 'guided' | 'predict' | 'drill' | 'unlock';
  label: string;
  detail: string;
  status: 'done' | 'active' | 'upcoming';
}

export type GuideTone =
  | 'welcome'
  | 'action'
  | 'running'
  | 'compiler-error'
  | 'check-fix'
  | 'celebrate'
  | 'mastery'
  | 'complete';

export interface LiveGuideDirective {
  id: string;
  tone: GuideTone;
  stageLabel: string;
  headline: string;
  detail: string;
  primaryAction: GuideAction;
  secondaryAction?: GuideAction;
  highlightTarget: GuideHighlightTarget;
  journey: GuideJourneyStage[];
}

export type GuideFocalPane = 'lesson' | 'editor' | 'output' | null;

export interface GuideSurfacePlacement {
  focalPane: GuideFocalPane;
  showInEditor: boolean;
  showInOutput: boolean;
}

export interface GuideSurfaceOptions {
  /** Whether the top ActiveGuideBar is currently visible (default true). */
  isTopGuideVisible?: boolean;
  /** Whether the layout is in desktop split-pane mode (default true). */
  isDesktop?: boolean;
}

/**
 * Routes each live coaching directive to the exact workbench pane where the
 * learner's gaze naturally sits right now — using in-flow focal guidance
 * without duplicating the top guide bar when both are visible on desktop.
 */
export function resolveGuideSurfaces(
  directive: LiveGuideDirective,
  options: GuideSurfaceOptions = {}
): GuideSurfacePlacement {
  const { isTopGuideVisible = true, isDesktop = true } = options;

  if (directive.tone === 'running') {
    return { focalPane: 'output', showInEditor: false, showInOutput: false };
  }

  // Editor focal moments: step loaded, edits ready to run, or compiled with a missing edit
  const isEditorMoment =
    directive.highlightTarget === 'editor-pane' ||
    directive.highlightTarget === 'run-button' ||
    directive.tone === 'check-fix';

  // Output focal moments: compiler error, drill grading, step passed, or Mastery Gate reached right after run
  const isOutputMoment =
    directive.highlightTarget === 'output-pane' ||
    directive.tone === 'compiler-error' ||
    directive.tone === 'celebrate' ||
    directive.tone === 'mastery';

  const focalPane: GuideFocalPane = isEditorMoment
    ? 'editor'
    : isOutputMoment && directive.highlightTarget === 'output-pane'
      ? 'output'
      : directive.highlightTarget === 'lesson-pane' ||
          directive.highlightTarget === 'mastery-tab' ||
          directive.highlightTarget === 'plan-tab'
        ? 'lesson'
        : isOutputMoment
          ? 'output'
          : null;

  // Single-source rule: when the top ActiveGuideBar is visible on desktop, it already
  // displays the live directive right above all panes (while focalPane + spatial ping
  // draw the eye to the target pane). Only render the in-pane fallback banner when the
  // user hides the top guide bar OR is viewing a single pane on mobile.
  const showFallbackInPanes = !isTopGuideVisible || !isDesktop;

  return {
    focalPane,
    showInEditor: showFallbackInPanes && isEditorMoment,
    showInOutput: showFallbackInPanes && isOutputMoment,
  };
}

export interface WorkbenchTourStep {
  id: string;
  title: string;
  eyebrow: string;
  body: string;
  tip: string;
  target: GuideHighlightTarget;
  tryAction?: GuideAction;
}

export const WORKBENCH_TOUR_STEPS: readonly WorkbenchTourStep[] = [
  {
    id: 'tour-guide-bar',
    eyebrow: 'Step 1 of 6 · Active Coach',
    title: 'This guide bar watches your progress in real time',
    body: 'Instead of making you hunt through docs to figure out what to click next, the Live Guide always tells you your exact next step—whether that is loading a task, running rustc, fixing a compiler error, or clearing a Mastery Gate.',
    tip: 'Click its orange button anytime to jump straight to your next action, or hide it and reopen it from the top bar.',
    target: 'guide-bar',
  },
  {
    id: 'tour-lesson-pane',
    eyebrow: 'Step 2 of 6 · Guided Lesson',
    title: 'Learn by running 3 hands-on steps per lesson',
    body: 'Each lesson breaks one Rust topic into 3 short interactive steps: a working starter, a focused edit, and a real compiler-error challenge. Loading a step drops starter code straight into your editor.',
    tip: 'You do not have to memorize everything up front—load Step 1 and learn from real compiler output.',
    target: 'lesson-pane',
    tryAction: {
      kind: 'open-lesson-tab',
      label: 'Show Lesson Pane',
    },
  },
  {
    id: 'tour-editor',
    eyebrow: 'Step 3 of 6 · Rust Code Editor',
    title: 'Write and edit real Rust 2021 code',
    body: 'This editor highlights Rust syntax, flags out-of-scope features before you even compile, and saves your draft per lesson automatically in your browser.',
    tip: 'Press Ctrl+Enter (or Cmd+Enter) inside the editor to run rustc without touching your mouse.',
    target: 'editor-pane',
    tryAction: {
      kind: 'focus-editor',
      label: 'Focus Editor',
    },
  },
  {
    id: 'tour-rustc-output',
    eyebrow: 'Step 4 of 6 · Real rustc & Verifier',
    title: 'Compile with real rustc and get instant proof',
    body: 'Clicking Run with rustc executes your code against a real Rust compiler. When your program compiles and matches the step checks, the workbench marks it verified automatically—and if rustc finds an error, you get a plain-English diagnosis.',
    tip: 'Hitting a compiler error like E0308 is part of learning Rust—click Explain Error to decode the exact rule.',
    target: 'output-pane',
    tryAction: {
      kind: 'run-code',
      label: 'Run Current Code',
    },
  },
  {
    id: 'tour-mastery-plan',
    eyebrow: 'Step 5 of 6 · Mastery Gate & Study Plan',
    title: 'Unlock the next lesson by proving recall—and pace yourself',
    body: 'After all 3 guided steps pass, you prove understanding in the Mastery tab (quick Predict checks + 1 short Coding Drill) to unlock the next lesson. Use the Plan tab to set up a daily study schedule and focus timer.',
    tip: 'You can study at your own pace or turn on Fast-Track Autopilot in the Plan tab whenever you want structure.',
    target: 'plan-tab',
    tryAction: {
      kind: 'open-plan',
      label: 'Peek at Study Plan',
    },
  },
  {
    id: 'tour-mentor',
    eyebrow: 'Step 6 of 6 · Unified Guide & AI Mentor',
    title: 'One unified Guide & AI Mentor — step-by-step mission + live Q&A',
    body: 'Click "Guide & Mentor" (or "Ask Mentor" on the top guide bar) anytime to dock your full Guide & AI Mentor panel. It shows your live 4-stage lesson journey and 1-click next action at the top, and lets you ask deeper "why does Rust require this?" questions right below.',
    tip: 'Press Ctrl+Shift+M to toggle the Guide & AI Mentor drawer anytime.',
    target: 'mentor-btn',
    tryAction: {
      kind: 'open-mentor',
      label: 'Open Guide & Mentor',
    },
  },
];
