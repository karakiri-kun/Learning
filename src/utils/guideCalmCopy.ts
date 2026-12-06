import type { GuideAction, LiveGuideDirective } from './interactiveGuideEngine.ts';
import type { CourseId } from '../types/course.ts';
import type { LessonSpec, ScheduledStudyBlock } from '../types/workbench.ts';
import { getCourseDisplayLessonNumber } from '../hooks/progress/courseLessonScope.ts';

export interface GuidePlanSummaryLite {
  isConfigured: boolean;
  todayCompletedBlocks: number;
  todayTotalBlocks: number;
  nextTodayBlock: ScheduledStudyBlock | null;
}

export interface CalmGuidePresentation {
  contextLabel: string;
  headline: string;
  primaryAction: GuideAction;
  secondaryAction?: GuideAction;
  detailText: string;
  blockSummary: string | null;
  stageSummary: string;
}

/**
 * Converts internal global lesson numbers (11–14 for standalone IEEE 754)
 * into course-relative display numbers (Lesson 1–4 / L1–L4) at the presentation-model layer.
 */
export function normalizeCourseScopedLessonCopy(text: string, courseId?: CourseId): string {
  if (courseId !== 'ieee754') return text;
  return text
    .replace(
      /\bLesson\s+(1[1-4])\b/g,
      (_m, n) => `Lesson ${getCourseDisplayLessonNumber(Number(n), 'ieee754')}`
    )
    .replace(
      /\bL(1[1-4])\b/g,
      (_m, n) => `L${getCourseDisplayLessonNumber(Number(n), 'ieee754')}`
    );
}

/**
 * Strips raw internal engineering jargon (e.g. `(KC 1.2, 77% mastery, 1/2 sub-skills)` or
 * duplicated `Lesson 1 Mastery Gate:` prefixes) from the primary Guide bar headline so the
 * default workspace stays calm and scannable while detailed metrics live in the Details drawer.
 */
export function stripGuideHeadlineJargon(rawHeadline: string): string {
  const cleaned = rawHeadline
    // Remove verbose parenthetical telemetry such as "(KC 1.2, 77% mastery, 1/2 sub-skills)"
    .replace(/\s*\((?:[^)]*(?:KC\s*\d+\.\d+|mastery|sub-skills|KCs|proven)[^)]*)\)/gi, '')
    // Shorten verbose "Step N ("Long Title") is in your editor — press Run with rustc to test it"
    .replace(
      /^(Step\s+\d+)\s*\("[^"]+"\)\s*is in your editor\s*[—-]\s*press Run with rustc to test it\.?$/i,
      '$1 is ready in the editor — run with rustc'
    )
    // Remove leading redundant "Lesson N Mastery Gate: " prefix (already shown in contextLabel)
    .replace(/^Lesson\s+\d+\s+Mastery\s+Gate:\s*/i, '')
    // Remove inline "KC X.Y" noise from headlines
    .replace(/\bKC\s*\d+\.\d+\s*[:·-]?\s*/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,!?])/g, '$1')
    .trim();

  if (!cleaned) return rawHeadline.trim();
  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return capitalized.replace(/\.$/, '');
}

/**
 * Normalizes primary CTA labels to crisp 2–3 word actions that never squeeze headlines
 * in narrow split-pane widths.
 */
export function shortenGuideActionLabel(action: GuideAction, lessonId: number): string {
  switch (action.kind) {
    case 'run-code':
      return 'Run Code';
    case 'open-predict':
      return 'Start Predict';
    case 'open-drill':
    case 'open-synthesis-drill':
      return 'Start Drill';
    case 'open-synthesis-sprint':
      return 'Start Sprint';
    case 'open-plan':
      return 'Study Plan';
    case 'open-lesson-tab':
      return `Lesson ${lessonId}`;
    case 'launch-next-block':
      return 'Start Block';
    case 'next-lesson':
      return `Lesson ${lessonId + 1}`;
    case 'load-task':
      return /^Next/i.test(action.label) ? 'Next Step' : 'Load Step';
    case 'explain-error':
      return 'Explain Error';
    case 'open-mentor':
      return 'Ask Guide';
    default:
      return action.label.length > 22 ? `${action.label.slice(0, 20).trim()}…` : action.label;
  }
}

export function buildCalmGuidePresentation(params: {
  directive: LiveGuideDirective;
  leftPaneTab: 'lesson' | 'courses' | 'mastery' | 'quirk' | 'plan';
  lesson: LessonSpec;
  planSummary: GuidePlanSummaryLite;
  courseId?: CourseId;
}): CalmGuidePresentation {
  const { directive, leftPaneTab, lesson, planSummary, courseId } = params;
  const stepsStage = directive.journey.find((s) => s.id === 'guided');
  const predictStage = directive.journey.find((s) => s.id === 'predict');
  const drillStage = directive.journey.find((s) => s.id === 'drill');

  const stageSummary = `Steps ${stepsStage?.detail ?? '0/3'} · Predict ${predictStage?.detail ?? '0/2'} · Drill ${drillStage?.detail ?? '0/1'}`;
  const blockSummary = planSummary.nextTodayBlock
    ? `${planSummary.nextTodayBlock.title} (${planSummary.nextTodayBlock.durationMinutes}m) — ${planSummary.nextTodayBlock.subtitle}`
    : null;

  let contextLabel = `Lesson ${lesson.id}`;
  if (stepsStage?.status === 'active') {
    contextLabel = `Lesson ${lesson.id} · Steps ${stepsStage.detail ?? ''}`.trim();
  } else if (predictStage?.status === 'active' || drillStage?.status === 'active') {
    contextLabel = `Lesson ${lesson.id} · Mastery Gate`;
  } else if (directive.tone === 'complete') {
    contextLabel = `Lesson ${lesson.id} · Verified`;
  }

  let headline = stripGuideHeadlineJargon(directive.headline);
  let detailText = directive.detail;
  let primaryAction: GuideAction = {
    ...directive.primaryAction,
    label: shortenGuideActionLabel(directive.primaryAction, lesson.id),
  };
  let secondaryAction: GuideAction | undefined = directive.secondaryAction
    ? {
        ...directive.secondaryAction,
        label: shortenGuideActionLabel(directive.secondaryAction, lesson.id),
      }
    : undefined;

  if (leftPaneTab === 'plan') {
    if (!planSummary.isConfigured) {
      contextLabel = 'Study Plan · Setup';
      headline = 'Pick Fast-Track or customize your daily study pace below';
      detailText =
        'Your plan schedules all 14 lessons into focus blocks that check off automatically once verified.';
      primaryAction = { kind: 'open-lesson-tab', label: `Lesson ${lesson.id}` };
      secondaryAction = undefined;
    } else if (planSummary.nextTodayBlock) {
      contextLabel = `Today's Plan · ${planSummary.todayCompletedBlocks}/${planSummary.todayTotalBlocks} done`;
      headline = stripGuideHeadlineJargon(directive.headline);
      detailText = blockSummary ?? directive.detail;
      primaryAction = {
        ...directive.primaryAction,
        label: shortenGuideActionLabel(directive.primaryAction, lesson.id),
      };
      secondaryAction = { kind: 'open-lesson-tab', label: `Lesson ${lesson.id}` };
    }
  } else if (leftPaneTab === 'courses') {
    contextLabel = `Roadmap · Lesson ${lesson.id}`;
    headline = `Active: ${lesson.title}`;
    detailText = `Complete Lesson ${lesson.id}'s steps and mastery checks (${stageSummary}) to unlock Lesson ${lesson.id + 1}.`;
    primaryAction = { kind: 'open-lesson-tab', label: `Resume L${lesson.id}` };
    secondaryAction = { kind: 'open-predict', label: 'Mastery', lessonId: lesson.id };
  } else if (leftPaneTab === 'mastery') {
    contextLabel = `Lesson ${lesson.id} · Mastery`;
    headline = `Pass 2 Predict checks & 1 Drill to unlock Lesson ${lesson.id + 1}`;
    detailText = `${stageSummary}. Use Predict or Drills below to prove each micro-skill.`;
    primaryAction = { kind: 'open-lesson-tab', label: `Lesson ${lesson.id}` };
    secondaryAction = undefined;
  }

  return {
    contextLabel: normalizeCourseScopedLessonCopy(contextLabel, courseId),
    headline: normalizeCourseScopedLessonCopy(headline, courseId),
    primaryAction: {
      ...primaryAction,
      label: normalizeCourseScopedLessonCopy(primaryAction.label, courseId),
    },
    secondaryAction: secondaryAction
      ? {
          ...secondaryAction,
          label: normalizeCourseScopedLessonCopy(secondaryAction.label, courseId),
        }
      : undefined,
    detailText: normalizeCourseScopedLessonCopy(detailText, courseId),
    blockSummary: blockSummary ? normalizeCourseScopedLessonCopy(blockSummary, courseId) : null,
    stageSummary,
  };
}

