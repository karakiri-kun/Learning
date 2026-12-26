import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { SKILL_FOCUS_META } from '../../data/mastery/metadata.ts';
import { PREDICT_BANK_INDEX } from '../../data/mastery/problemBankIndex.ts';
import { computeSkillMasteryScore, getWeakMasterySkills } from '../mastery/masteryModel.ts';
import { evaluateCurriculumGates } from '../mastery/masteryGate.ts';
import { computeNextBestAction, type NextBestAction } from '../guideMasteryDirective.ts';
import { parseRustcStderr } from '../rustcParser.ts';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  DrillDifficulty,
  DrillSkillFocus,
  LessonSpec,
  MasteryStats,
  QuirkQAItem,
  RustExecuteResult,
} from '../../types/workbench.ts';

export type MentorActionKind =
  | 'load-task'
  | 'open-predict'
  | 'generate-drill'
  | 'start-sprint'
  | 'open-lesson'
  | 'load-code'
  | 'schedule-review-block';

export interface MentorAction {
  kind: MentorActionKind;
  label: string;
  reason?: string;
  lessonId?: number;
  lessonIds?: number[];
  taskId?: string;
  skillFocus?: DrillSkillFocus;
  difficulty?: DrillDifficulty;
  drillMode?: 'scratch-challenge' | 'fix-bug';
  missedOnly?: boolean;
  code?: string;
  codeTitle?: string;
  compilerVerified?: boolean;
  courseId?: string;
  topicTitle?: string;
  minutes?: number;
}

export interface MentorImageAttachmentMeta {
  readonly label: string;
  readonly width?: number;
  readonly height?: number;
  readonly byteSize?: number;
}

export interface MentorMessage {
  id: string;
  role: 'user' | 'mentor';
  content: string;
  title?: string;
  specCitations?: string[];
  toolBadges?: string[];
  actions?: MentorAction[];
  followUpPrompts?: string[];
  fallback?: boolean;
  /** Lightweight metadata persisted in localStorage (never stores raw base64). */
  attachment?: MentorImageAttachmentMeta;
  /** Session-only preview data URL; stripped before localStorage persistence. */
  transientImageDataUrl?: string;
  createdAt: number;
}

export interface MentorSkillSnapshot {
  skill: Exclude<DrillSkillFocus, 'auto'>;
  label: string;
  answered: number;
  correct: number;
  effectivePct: number;
  drillsPassed: number;
  independentTasksPassed?: number;
  distinctItemsPassed?: number;
  halfLifeDays?: number;
  cappedByMcOnly?: boolean;
  isStale: boolean;
}

export interface MentorLearnerSnapshot {
  activeLessonId: number;
  activeLessonTitle: string;
  activeLessonSections: string[];
  activeTask: {
    id: string;
    stepNumber: number;
    title: string;
    goal: string;
    attempts: number;
    usedSyntaxHint: boolean;
    completed: boolean;
  } | null;
  activeDrill: {
    mode: 'scratch-challenge' | 'fix-bug';
    title: string;
    difficulty?: DrillDifficulty;
    skillFocus?: DrillSkillFocus;
  } | null;
  completedLessonIds: number[];
  totalLessons: number;
  maxUnlockedLessonId?: number;
  lockedLessonCount?: number;
  completedTaskCount: number;
  totalTaskCount: number;
  independentTaskCount: number;
  hintAssistedTaskCount: number;
  unverifiedCompletedLessons: number[];
  staleTaskIds?: string[];
  predictTotalAnswered: number;
  predictAccuracyPct: number | null;
  dueMissedCount: number;
  pendingMissedCount: number;
  solvedDrillCount: number;
  bestSprintPct: number | null;
  sprintsCompleted: number;
  skills: MentorSkillSnapshot[];
  weakSkills: Array<Exclude<DrillSkillFocus, 'auto'>>;
  staleSkills: Array<Exclude<DrillSkillFocus, 'auto'>>;
  topCompilerErrors: Array<{ code: string; count: number }>;
  latestRunSummary: {
    status: 'none' | 'compiled' | 'error' | 'stale';
    errorCodes: string[];
    stdoutPreview?: string;
    stderrPreview?: string;
  };
  nextBestAction: NextBestAction | null;
  recentQuirkQuestions?: Array<{
    lessonId: number;
    question: string;
    title: string;
  }>;
}

export interface MentorNudge {
  id: string;
  tone: 'milestone' | 'focus' | 'push';
  headline: string;
  detail: string;
  prompt: string;
}

export interface MentorQuickPrompt {
  label: string;
  prompt: string;
}

export interface ParsedMentorResponse {
  title: string;
  content: string;
  specCitations: string[];
  toolBadges?: string[];
  actions: MentorAction[];
  followUpPrompts: string[];
  fallback?: boolean;
}

const VALID_SKILL_KEYS = new Set<string>(Object.keys(SKILL_FOCUS_META));

export function buildMentorLearnerSnapshot(params: {
  lessons?: readonly LessonSpec[];
  activeLesson: LessonSpec;
  completedLessons: readonly number[];
  completedTaskIds: readonly string[];
  staleTaskIds?: readonly string[];
  activeTaskSpec: ActiveTaskSpecContext | null;
  activeDrill: ActiveDrillContext | null;
  taskAttemptsById: Record<string, number>;
  syntaxHintUsedTaskIds: readonly string[];
  errorCountsByLesson: Record<number, Record<string, number>>;
  masteryStats: MasteryStats;
  executeResult: RustExecuteResult | null;
  isOutputStale: boolean;
  allQuirkHistory?: readonly QuirkQAItem[];
  now?: number;
}): MentorLearnerSnapshot {
  const {
    lessons = DEFAULT_LESSONS,
    activeLesson,
    completedLessons,
    completedTaskIds,
    staleTaskIds = [],
    activeTaskSpec,
    activeDrill,
    taskAttemptsById,
    syntaxHintUsedTaskIds,
    errorCountsByLesson,
    masteryStats,
    executeResult,
    isOutputStale,
    allQuirkHistory = [],
    now = Date.now(),
  } = params;

  const completedTaskSet = new Set(completedTaskIds);
  const syntaxHintSet = new Set(syntaxHintUsedTaskIds);
  const totalTaskCount = lessons.reduce((sum, l) => sum + l.miniTasks.length, 0);

  let independentTaskCount = 0;
  let hintAssistedTaskCount = 0;
  for (const tid of completedTaskSet) {
    const ev = masteryStats.taskMastery?.[tid];
    if (ev?.independence === 'independent') independentTaskCount += 1;
    else if (ev?.independence === 'hint-assisted') hintAssistedTaskCount += 1;
  }

  const passedSet = new Set(masteryStats.passedQuestionIds ?? []);
  const missedSet = new Set(masteryStats.missedQuestionIds ?? []);
  const unverifiedCompletedLessons: number[] = [];
  for (const lesson of lessons) {
    const allLessonTasksDone =
      lesson.miniTasks.length > 0 && lesson.miniTasks.every((t) => completedTaskSet.has(t.id));
    if (!allLessonTasksDone && !completedLessons.includes(lesson.id)) continue;
    const lessonQuestions = PREDICT_BANK_INDEX.filter((q) => q.lessons.includes(lesson.id));
    if (
      lessonQuestions.length > 0 &&
      !lessonQuestions.some((q) => passedSet.has(q.id) && !missedSet.has(q.id))
    ) {
      unverifiedCompletedLessons.push(lesson.id);
    }
  }

  const missedProgress = masteryStats.missedProgress ?? {};
  let dueMissedCount = 0;
  for (const qid of masteryStats.missedQuestionIds ?? []) {
    const prog = missedProgress[qid];
    if (!prog || prog.nextReviewAt <= now) {
      dueMissedCount += 1;
    }
  }

  const skills: MentorSkillSnapshot[] = [];
  const staleSkills: Array<Exclude<DrillSkillFocus, 'auto'>> = [];
  for (const [key, entry] of Object.entries(masteryStats.bySkill ?? {})) {
    if (!VALID_SKILL_KEYS.has(key) || !entry || entry.answered <= 0) continue;
    const skill = key as Exclude<DrillSkillFocus, 'auto'>;
    const scored = computeSkillMasteryScore(entry, now);
    skills.push({
      skill,
      label: SKILL_FOCUS_META[skill].shortLabel,
      answered: entry.answered,
      correct: entry.correct,
      effectivePct: scored.effectivePct,
      drillsPassed: entry.drillsPassed ?? 0,
      independentTasksPassed: scored.independentTasksPassed,
      distinctItemsPassed: scored.distinctItemsPassed,
      halfLifeDays: scored.halfLifeDays,
      cappedByMcOnly: scored.cappedByMcOnly,
      isStale: scored.isStaleReviewDue,
    });
    if (scored.isStaleReviewDue) {
      staleSkills.push(skill);
    }
  }
  skills.sort((a, b) => a.effectivePct - b.effectivePct);

  const weakSkills = getWeakMasterySkills(masteryStats, 3, now);

  const aggregatedErrors: Record<string, number> = {};
  for (const map of Object.values(errorCountsByLesson ?? {})) {
    for (const [code, count] of Object.entries(map ?? {})) {
      if (count > 0) {
        aggregatedErrors[code] = (aggregatedErrors[code] ?? 0) + count;
      }
    }
  }
  const topCompilerErrors = Object.entries(aggregatedErrors)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([code, count]) => ({ code, count }));

  let latestRunSummary: MentorLearnerSnapshot['latestRunSummary'] = {
    status: 'none',
    errorCodes: [],
  };
  if (executeResult) {
    const parsedErrors = executeResult.stderr
      ? parseRustcStderr(executeResult.stderr)
          .filter((d) => d.severity === 'error' && d.code)
          .map((d) => d.code as string)
      : [];
    const uniqueErrors = [...new Set(parsedErrors)].slice(0, 4);
    latestRunSummary = {
      status: isOutputStale ? 'stale' : executeResult.success ? 'compiled' : 'error',
      errorCodes: uniqueErrors,
      stdoutPreview: executeResult.stdout ? executeResult.stdout.trim().slice(0, 220) : undefined,
      stderrPreview:
        !executeResult.success && executeResult.stderr
          ? executeResult.stderr.trim().slice(0, 320)
          : undefined,
    };
  }

  const gateSnapshot = evaluateCurriculumGates({
    lessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats,
    now,
  });

  const nextBestAction = computeNextBestAction({
    lessons,
    activeLessonId: activeLesson.id,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    errorCountsByLesson,
    masteryStats,
    now,
  });

  const predictAccuracyPct =
    masteryStats.totalAnswered > 0
      ? Math.round((masteryStats.totalCorrect / masteryStats.totalAnswered) * 100)
      : null;

  return {
    activeLessonId: activeLesson.id,
    activeLessonTitle: activeLesson.title,
    activeLessonSections: [...activeLesson.sections],
    activeTask: activeTaskSpec
      ? {
          id: activeTaskSpec.id,
          stepNumber: activeTaskSpec.stepNumber,
          title: activeTaskSpec.title,
          goal: activeTaskSpec.goal,
          attempts: taskAttemptsById[activeTaskSpec.id] ?? 0,
          usedSyntaxHint: syntaxHintSet.has(activeTaskSpec.id),
          completed: completedTaskSet.has(activeTaskSpec.id),
        }
      : null,
    activeDrill: activeDrill
      ? {
          mode: activeDrill.mode,
          title: activeDrill.title,
          difficulty: activeDrill.difficulty,
          skillFocus: activeDrill.skillFocus,
        }
      : null,
    completedLessonIds: [...completedLessons].sort((a, b) => a - b),
    totalLessons: lessons.length,
    maxUnlockedLessonId: gateSnapshot.maxUnlockedLessonId,
    lockedLessonCount: gateSnapshot.lockedLessonIds.length,
    completedTaskCount: completedTaskSet.size,
    totalTaskCount,
    independentTaskCount,
    hintAssistedTaskCount,
    unverifiedCompletedLessons,
    ...(staleTaskIds.length > 0 ? { staleTaskIds: [...staleTaskIds] } : {}),
    predictTotalAnswered: masteryStats.totalAnswered,
    predictAccuracyPct,
    dueMissedCount,
    pendingMissedCount: masteryStats.missedQuestionIds?.length ?? 0,
    solvedDrillCount: masteryStats.solvedDrillIds?.length ?? 0,
    bestSprintPct: masteryStats.bestSprintPct,
    sprintsCompleted: masteryStats.sprintsCompleted,
    skills,
    weakSkills,
    staleSkills,
    topCompilerErrors,
    latestRunSummary,
    nextBestAction,
    recentQuirkQuestions: allQuirkHistory.slice(-4).map((q) => ({
      lessonId: q.lessonId ?? activeLesson.id,
      question: (q.question ?? '').slice(0, 180),
      title: (q.title ?? '').slice(0, 120),
    })),
  };
}

/**
 * Computes a single high-signal proactive coaching cue when the learner hits a meaningful
 * struggle, milestone, or mastery plateau — never noisy spam.
 */
export function computeMentorNudge(snapshot: MentorLearnerSnapshot): MentorNudge | null {
  if (snapshot.activeTask && !snapshot.activeTask.completed && snapshot.activeTask.attempts >= 2) {
    return {
      id: `struggle:${snapshot.activeTask.id}:${snapshot.activeTask.attempts}`,
      tone: 'focus',
      headline: `Stuck on Step ${snapshot.activeTask.stepNumber}?`,
      detail: `You've run ${snapshot.activeTask.attempts} attempts on "${snapshot.activeTask.title}". Let's diagnose the exact rule without spoiling the answer.`,
      prompt: `I've tried Step ${snapshot.activeTask.stepNumber} ("${snapshot.activeTask.title}") ${snapshot.activeTask.attempts} times. Coach me through the mental model without giving away the final code.`,
    };
  }

  if (snapshot.staleTaskIds && snapshot.staleTaskIds.length > 0) {
    const count = snapshot.staleTaskIds.length;
    return {
      id: `reverify-v3:${snapshot.staleTaskIds.join(',')}`,
      tone: 'focus',
      headline: `${count} upgraded v3 ${count === 1 ? 'step needs' : 'steps need'} rustc proof`,
      detail: `Re-verify ${snapshot.staleTaskIds.join(', ')} with rustc to confirm you truly understand the new curriculum concepts.`,
      prompt: `Walk me through what changed in the upgraded v3 task${count === 1 ? '' : 's'} (${snapshot.staleTaskIds.join(', ')}) and test my mental model before I compile.`,
    };
  }

  if (snapshot.dueMissedCount > 0) {
    return {
      id: `due-missed:${snapshot.dueMissedCount}`,
      tone: 'focus',
      headline: `${snapshot.dueMissedCount} spaced review ${snapshot.dueMissedCount === 1 ? 'item is' : 'items are'} due`,
      detail: 'Locking in missed predictions right after cooldown builds durable rustc intuition.',
      prompt: 'Walk me through my weak spots and set up a focused plan to clear my due missed items.',
    };
  }

  if (snapshot.unverifiedCompletedLessons.includes(snapshot.activeLessonId)) {
    return {
      id: `verify-lesson:${snapshot.activeLessonId}`,
      tone: 'milestone',
      headline: `Lesson ${snapshot.activeLessonId} tasks done — ready to prove recall`,
      detail: 'Test your Lesson ' + snapshot.activeLessonId + ' mental model cold before advancing.',
      prompt: `I finished Lesson ${snapshot.activeLessonId}'s guided tasks. Quiz my understanding and push me into a real mastery check before Lesson ${Math.min(snapshot.totalLessons, snapshot.activeLessonId + 1)}.`,
    };
  }

  if (snapshot.weakSkills.length > 0) {
    const topSkill = snapshot.weakSkills[0];
    const meta = SKILL_FOCUS_META[topSkill];
    return {
      id: `weak-skill:${topSkill}`,
      tone: 'push',
      headline: `Opportunity to sharpen ${meta.shortLabel}`,
      detail: 'A targeted edge-case drill or prediction check will turn this weakness into fluency.',
      prompt: `Analyze my progress on ${meta.shortLabel} and push me with a focused next drill or experiment.`,
    };
  }

  if (
    (!snapshot.staleTaskIds || snapshot.staleTaskIds.length === 0) &&
    snapshot.completedLessonIds.length >= snapshot.totalLessons &&
    (snapshot.bestSprintPct === null || snapshot.bestSprintPct < 90)
  ) {
    return {
      id: `sprint-push:${snapshot.sprintsCompleted}`,
      tone: 'push',
      headline: `All ${snapshot.totalLessons} lessons complete — push for spec fluency`,
      detail: 'Time to combine Rust Reference Chapters 8 & 10 and IEEE 754 Clause 3 under clock pressure and edge-case drills.',
      prompt: `I completed all ${snapshot.totalLessons} lessons across all 3 tracks (Core Types, Ops & Bits, and IEEE 754-2019). Challenge me with cross-lesson edge cases and a plan to hit 90%+ on Timed Sprint.`,
    };
  }

  return null;
}

/**
 * Generates 3 dynamic, progress-aware quick prompts tailored to the learner's exact moment.
 */
export function buildMentorQuickPrompts(snapshot: MentorLearnerSnapshot): MentorQuickPrompt[] {
  const prompts: MentorQuickPrompt[] = [];

  if (snapshot.latestRunSummary.status === 'error' && snapshot.latestRunSummary.errorCodes.length > 0) {
    prompts.push({
      label: `Coach me on ${snapshot.latestRunSummary.errorCodes[0]}`,
      prompt: `Look at my current code and ${snapshot.latestRunSummary.errorCodes[0]} error. Guide me to fix it myself using the Rust Reference rule.`,
    });
  } else if (snapshot.activeTask && !snapshot.activeTask.completed) {
    prompts.push({
      label: `Guide Step ${snapshot.activeTask.stepNumber}`,
      prompt: `Coach me through Lesson ${snapshot.activeLessonId} Step ${snapshot.activeTask.stepNumber} ("${snapshot.activeTask.title}") without spoiling the exact code.`,
    });
  } else {
    prompts.push({
      label: 'What should I push next?',
      prompt: 'Review my full progress so far and give me the highest-leverage next step to push my Rust mastery forward.',
    });
  }

  if (snapshot.weakSkills.length > 0) {
    const weakLabel = SKILL_FOCUS_META[snapshot.weakSkills[0]].shortLabel;
    prompts.push({
      label: `Drill ${weakLabel}`,
      prompt: `My weakest skill right now is ${weakLabel}. Diagnose why learners trip on it and set up a targeted challenge for me.`,
    });
  } else if (snapshot.unverifiedCompletedLessons.length > 0) {
    const lid = snapshot.unverifiedCompletedLessons[0];
    prompts.push({
      label: `Test Lesson ${lid} cold`,
      prompt: `Give me a quick mental-model check on Lesson ${lid} and tell me what edge case I should watch out for before moving on.`,
    });
  } else {
    prompts.push({
      label: `Edge-case challenge (L${snapshot.activeLessonId})`,
      prompt: `Push me harder on Lesson ${snapshot.activeLessonId} (${snapshot.activeLessonTitle}) with a tricky edge-case concept and an experiment I can run in rustc.`,
    });
  }

  prompts.push({
    label: 'Audit my mastery profile',
    prompt: 'Give me an honest progress audit: what have I truly mastered independently, where am I relying on hints or missing subtleties, and how do I level up next?',
  });

  return prompts.slice(0, 3);
}
