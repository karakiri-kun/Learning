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
  | 'start-autopilot'
  | 'launch-next-block'
  | 'open-mentor'
  | 'focus-editor';

export interface GuideAction {
  kind: GuideActionKind;
  label: string;
  taskId?: string;
  lessonId?: number;
  microSkillId?: string;
  blockId?: string;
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
  _options: GuideSurfaceOptions = {}
): GuideSurfacePlacement {
  if (directive.tone === 'running') {
    return { focalPane: 'output', showInEditor: false, showInOutput: false };
  }

  // Editor focal moments: step loaded, edits ready to run, or compiled with a missing edit
  const isEditorMoment =
    directive.highlightTarget === 'editor-pane' ||
    directive.highlightTarget === 'run-button' ||
    directive.tone === 'check-fix';

  // Output focal moments: fresh compiler error, drill ready to grade, or fresh step pass in output
  const isOutputMoment =
    !isEditorMoment &&
    (directive.highlightTarget === 'output-pane' ||
      directive.tone === 'compiler-error');

  const focalPane: GuideFocalPane = isEditorMoment
    ? 'editor'
    : isOutputMoment
      ? 'output'
      : directive.highlightTarget === 'lesson-pane' ||
          directive.highlightTarget === 'mastery-tab' ||
          directive.highlightTarget === 'plan-tab'
        ? 'lesson'
        : null;

  return {
    focalPane,
    showInEditor: focalPane === 'editor',
    showInOutput: focalPane === 'output',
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
    eyebrow: 'Step 6 of 6 · Your Rust Guide',
    title: 'Your docked Guide walks with you step-by-step and answers questions live',
    body: 'The docked Guide panel on the right tracks your 4-stage lesson journey in real time, gives you a 1-click button for your exact next action, and lets you ask "why does Rust require this?" or request a custom challenge right below.',
    tip: 'Press Ctrl+Shift+M anytime to minimize or reopen the docked Guide drawer.',
    target: 'mentor-btn',
    tryAction: {
      kind: 'open-mentor',
      label: 'Focus Guide Panel',
    },
  },
];
