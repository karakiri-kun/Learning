import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import { VALID_LESSON_IDS, VALID_TASK_IDS } from '../data/lessonRegistry.ts';
import { MASTERY_PREDICT_BANK, SKILL_FOCUS_META } from '../data/masteryBank.ts';
import { computeSkillMasteryScore, getWeakMasterySkills } from './masteryEngine.ts';
import { computeNextBestAction, type NextBestAction } from './learningCompass.ts';
import { formatRustCode } from './rustFormatter.ts';
import { detectForbiddenRustConcepts, hasBalancedRustDelimiters } from './specGuard.ts';
import { parseRustcStderr } from './rustcParser.ts';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  DrillDifficulty,
  DrillSkillFocus,
  LessonSpec,
  MasteryStats,
  QuirkQAItem,
  RustExecuteResult,
} from '../types/workbench.ts';

export type MentorActionKind =
  | 'load-task'
  | 'open-predict'
  | 'generate-drill'
  | 'start-sprint'
  | 'open-lesson'
  | 'load-code';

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
}

export interface MentorMessage {
  id: string;
  role: 'user' | 'mentor';
  content: string;
  title?: string;
  specCitations?: string[];
  actions?: MentorAction[];
  followUpPrompts?: string[];
  fallback?: boolean;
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
  completedTaskCount: number;
  totalTaskCount: number;
  independentTaskCount: number;
  hintAssistedTaskCount: number;
  unverifiedCompletedLessons: number[];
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

const VALID_SKILL_KEYS = new Set<string>(Object.keys(SKILL_FOCUS_META));
const VALID_DIFFICULTIES = new Set<DrillDifficulty>(['standard', 'edge-case', 'spec-deep-dive']);

export function buildMentorLearnerSnapshot(params: {
  lessons?: readonly LessonSpec[];
  activeLesson: LessonSpec;
  completedLessons: readonly number[];
  completedTaskIds: readonly string[];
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
    const lessonQuestions = MASTERY_PREDICT_BANK.filter((q) => q.lessons.includes(lesson.id));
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

  const nextBestAction = computeNextBestAction({
    lessons,
    activeLessonId: activeLesson.id,
    completedLessons,
    completedTaskIds,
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
    completedTaskCount: completedTaskSet.size,
    totalTaskCount,
    independentTaskCount,
    hintAssistedTaskCount,
    unverifiedCompletedLessons,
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
    snapshot.completedLessonIds.length >= snapshot.totalLessons &&
    (snapshot.bestSprintPct === null || snapshot.bestSprintPct < 90)
  ) {
    return {
      id: `sprint-push:${snapshot.sprintsCompleted}`,
      tone: 'push',
      headline: `All ${snapshot.totalLessons} lessons complete — push for spec fluency`,
      detail: 'Time to combine Rust Reference Chapters 8 & 10 and IEEE 754 Clause 3 under clock pressure and edge-case drills.',
      prompt: `I completed all ${snapshot.totalLessons} lessons across Track I (Rust Reference) and Track II (IEEE 754-2019). Challenge me with cross-lesson edge cases and a plan to hit 90%+ on Timed Sprint.`,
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

/**
 * Strips partial or complete structured marker sections during live SSE token streaming
 * so the learner only sees clean prose as it arrives.
 */
export function cleanMentorStreamingPreview(raw: string): string {
  if (!raw) return '';
  const withoutTitle = raw.replace(/^\s*TITLE:[^\n]*\n?/i, '');
  const cutPatterns = [
    /\n?---ACTIONS---[\s\S]*$/i,
    /\n?---CITATIONS---[\s\S]*$/i,
    /\n?---FOLLOWUPS---[\s\S]*$/i,
    /\n?---[A-Z]*$/i,
  ];
  let out = withoutTitle;
  for (const pattern of cutPatterns) {
    out = out.replace(pattern, '');
  }
  return out.trim();
}

/**
 * Validates AI-proposed workbench actions against real curriculum IDs, skills, and specGuard
 * so the Mentor can never dispatch broken navigation or forbidden Rust concepts.
 */
export function validateMentorActions(rawActions: unknown): MentorAction[] {
  if (!Array.isArray(rawActions)) return [];
  const valid: MentorAction[] = [];

  for (const item of rawActions) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const kind = typeof obj.kind === 'string' ? obj.kind.trim() : '';
    const label =
      typeof obj.label === 'string' && obj.label.trim().length > 0
        ? obj.label.trim().slice(0, 48)
        : '';
    if (!label) continue;

    const reason =
      typeof obj.reason === 'string' && obj.reason.trim().length > 0
        ? obj.reason.trim().slice(0, 140)
        : undefined;

    if (kind === 'load-task') {
      const taskId = typeof obj.taskId === 'string' ? obj.taskId.trim() : '';
      if (!VALID_TASK_IDS.has(taskId)) continue;
      const owningLesson = DEFAULT_LESSONS.find((l) => l.miniTasks.some((t) => t.id === taskId));
      if (!owningLesson) continue;
      valid.push({ kind: 'load-task', label, reason, lessonId: owningLesson.id, taskId });
    } else if (kind === 'open-lesson') {
      const lessonId = Number(obj.lessonId);
      if (!VALID_LESSON_IDS.has(lessonId)) continue;
      valid.push({ kind: 'open-lesson', label, reason, lessonId });
    } else if (kind === 'open-predict') {
      const lessonId = Number(obj.lessonId);
      const missedOnly = Boolean(obj.missedOnly);
      const skillRaw = typeof obj.skillFocus === 'string' ? obj.skillFocus.trim() : '';
      const skillFocus: DrillSkillFocus | undefined =
        skillRaw === 'auto' || VALID_SKILL_KEYS.has(skillRaw)
          ? (skillRaw as DrillSkillFocus)
          : undefined;
      valid.push({
        kind: 'open-predict',
        label,
        reason,
        lessonId: VALID_LESSON_IDS.has(lessonId) ? lessonId : undefined,
        missedOnly,
        skillFocus,
      });
    } else if (kind === 'generate-drill') {
      const drillMode = obj.drillMode === 'fix-bug' ? 'fix-bug' : 'scratch-challenge';
      const rawLessonIds = Array.isArray(obj.lessonIds)
        ? obj.lessonIds.map(Number).filter((id) => VALID_LESSON_IDS.has(id))
        : VALID_LESSON_IDS.has(Number(obj.lessonId))
          ? [Number(obj.lessonId)]
          : [];
      const skillRaw = typeof obj.skillFocus === 'string' ? obj.skillFocus.trim() : 'auto';
      const skillFocus: DrillSkillFocus =
        skillRaw === 'auto' || VALID_SKILL_KEYS.has(skillRaw)
          ? (skillRaw as DrillSkillFocus)
          : 'auto';
      const diffRaw = typeof obj.difficulty === 'string' ? obj.difficulty.trim() : 'edge-case';
      const difficulty: DrillDifficulty = VALID_DIFFICULTIES.has(diffRaw as DrillDifficulty)
        ? (diffRaw as DrillDifficulty)
        : 'edge-case';

      const dedupedLessons = [...new Set(rawLessonIds)];
      const fallbackLessons =
        skillFocus !== 'auto'
          ? [...SKILL_FOCUS_META[skillFocus].lessons]
          : dedupedLessons.length > 0
            ? dedupedLessons
            : [1];

      valid.push({
        kind: 'generate-drill',
        label,
        reason,
        drillMode,
        lessonIds: dedupedLessons.length > 0 ? dedupedLessons : fallbackLessons,
        skillFocus,
        difficulty,
      });
    } else if (kind === 'start-sprint') {
      valid.push({ kind: 'start-sprint', label, reason });
    } else if (kind === 'load-code') {
      const rawCode = typeof obj.code === 'string' ? obj.code.trim() : '';
      if (!rawCode || rawCode.length > 1500 || !/\bfn\s+main\s*\(\s*\)/.test(rawCode)) continue;
      const formatted = formatRustCode(rawCode);
      if (!hasBalancedRustDelimiters(formatted)) continue;
      // Enforce Chapters 8 & 10 spec guard: never let Mentor load forbidden Rust concepts
      if (detectForbiddenRustConcepts(formatted).length > 0) continue;
      const codeTitle =
        typeof obj.codeTitle === 'string' && obj.codeTitle.trim().length > 0
          ? obj.codeTitle.trim().slice(0, 60)
          : 'Mentor Experiment';
      const compilerVerified = obj.compilerVerified === true ? true : undefined;
      valid.push({
        kind: 'load-code',
        label,
        reason,
        code: formatted,
        codeTitle,
        ...(compilerVerified ? { compilerVerified: true } : {}),
      });
    }

    if (valid.length >= 3) break;
  }

  return valid;
}

export interface ParsedMentorResponse {
  title: string;
  content: string;
  specCitations: string[];
  actions: MentorAction[];
  followUpPrompts: string[];
  fallback?: boolean;
}

/**
 * Generates a deterministic, telemetry-aware Mentor coaching response when Gemini is offline
 * or experiences an upstream outage so the learner always receives actionable guidance.
 */
export function buildDeterministicMentorFallback(
  snapshot: Partial<MentorLearnerSnapshot>,
  userMessage = ''
): ParsedMentorResponse {
  const activeLessonId =
    typeof snapshot.activeLessonId === 'number' && VALID_LESSON_IDS.has(snapshot.activeLessonId)
      ? snapshot.activeLessonId
      : 1;
  const lesson = DEFAULT_LESSONS.find((l) => l.id === activeLessonId) ?? DEFAULT_LESSONS[0];
  const actions: MentorAction[] = [];
  const citations = [...lesson.sections].slice(0, 3);

  // 1. Active compiler error in latest run
  if (
    snapshot.latestRunSummary?.status === 'error' &&
    snapshot.latestRunSummary.errorCodes &&
    snapshot.latestRunSummary.errorCodes.length > 0
  ) {
    const errCode = snapshot.latestRunSummary.errorCodes[0];
    if (snapshot.activeTask && VALID_TASK_IDS.has(snapshot.activeTask.id)) {
      actions.push({
        kind: 'load-task',
        label: `Focus Step ${snapshot.activeTask.stepNumber}`,
        reason: `Resolve ${errCode} on ${snapshot.activeTask.title}`,
        lessonId: activeLessonId,
        taskId: snapshot.activeTask.id,
      });
    }
    actions.push({
      kind: 'open-predict',
      label: `Predict Lesson ${activeLessonId}`,
      reason: `Reinforce ${lesson.shortLabel} type & syntax rules`,
      lessonId: activeLessonId,
      missedOnly: false,
    });
    return {
      title: `Diagnose ${errCode} in Lesson ${activeLessonId}`,
      content: `Your latest \`rustc\` run triggered \`${errCode}\` in Lesson ${lesson.id} (${lesson.title}). Compare the exact types and mutability bindings on the highlighted line against ${lesson.sections.join(', ')}. Fix the binding or operator rule directly in the editor and re-run \`rustc\` to verify.`,
      specCitations: citations,
      actions: validateMentorActions(actions),
      followUpPrompts: [
        `What rule in ${lesson.sections[0] ?? 'the spec'} governs ${errCode}?`,
        `Give me a cold Predict check on Lesson ${activeLessonId}`,
      ],
      fallback: true,
    };
  }

  // 2. Due spaced-repetition missed questions
  if ((snapshot.dueMissedCount ?? 0) > 0) {
    actions.push({
      kind: 'open-predict',
      label: `Review ${snapshot.dueMissedCount} Due Miss${snapshot.dueMissedCount === 1 ? '' : 'es'}`,
      reason: 'Lock in spaced-repetition recall',
      missedOnly: true,
    });
  }

  // 3. Active incomplete guided task
  if (snapshot.activeTask && !snapshot.activeTask.completed && VALID_TASK_IDS.has(snapshot.activeTask.id)) {
    actions.push({
      kind: 'load-task',
      label: `Continue Step ${snapshot.activeTask.stepNumber}`,
      reason: snapshot.activeTask.title,
      lessonId: activeLessonId,
      taskId: snapshot.activeTask.id,
    });
    actions.push({
      kind: 'open-predict',
      label: `Predict Lesson ${activeLessonId}`,
      reason: 'Warm up with a cold mental-model check',
      lessonId: activeLessonId,
      missedOnly: false,
    });
    return {
      title: `Coach for Lesson ${activeLessonId} · Step ${snapshot.activeTask.stepNumber}`,
      content: `You are working on Step ${snapshot.activeTask.stepNumber} ("${snapshot.activeTask.title}") in Lesson ${lesson.id}. Focus on the goal: ${snapshot.activeTask.goal} Try solving it without unlocking the Stage 2 syntax pattern so it counts toward independent mastery.`,
      specCitations: citations,
      actions: validateMentorActions(actions),
      followUpPrompts: [
        `Test my Lesson ${activeLessonId} recall in Predict rustc`,
        'Audit my overall mastery profile',
      ],
      fallback: true,
    };
  }

  // 4. Completed lesson still unverified in Predict rustc
  if (snapshot.unverifiedCompletedLessons && snapshot.unverifiedCompletedLessons.length > 0) {
    const unverifiedId = snapshot.unverifiedCompletedLessons[0];
    actions.push({
      kind: 'open-predict',
      label: `Verify Lesson ${unverifiedId} Cold`,
      reason: 'Pass 1 cold Predict check to verify recall',
      lessonId: unverifiedId,
      missedOnly: false,
    });
  }

  // 5. Weak skill drill recommendation
  if (snapshot.weakSkills && snapshot.weakSkills.length > 0) {
    const topWeak = snapshot.weakSkills[0];
    const meta = SKILL_FOCUS_META[topWeak];
    if (meta) {
      actions.push({
        kind: 'generate-drill',
        label: `Drill ${meta.shortLabel}`,
        reason: 'Turn your lowest skill score into fluency',
        drillMode: 'scratch-challenge',
        lessonIds: [...meta.lessons],
        skillFocus: topWeak,
        difficulty: 'edge-case',
      });
    }
  }

  // 6. Default next task or timed sprint push
  if (actions.length === 0) {
    const firstTask = lesson.miniTasks[0];
    if (firstTask) {
      actions.push({
        kind: 'load-task',
        label: `Start Lesson ${lesson.id} Step 1`,
        reason: firstTask.title,
        lessonId: lesson.id,
        taskId: firstTask.id,
      });
    }
    actions.push({
      kind: 'start-sprint',
      label: 'Run Timed Sprint',
      reason: 'Benchmark your speed across Chapters 8 & 10',
    });
  }

  const completedTasks = snapshot.completedTaskCount ?? 0;
  const totalTasks = snapshot.totalTaskCount ?? 24;
  const independentTasks = snapshot.independentTaskCount ?? 0;
  const promptHint = userMessage ? ` for "${userMessage.slice(0, 60)}"` : '';

  return {
    title: `Mastery Plan · Lesson ${lesson.id} (${lesson.shortLabel})`,
    content: `Here is your live mastery readout${promptHint}: you have completed ${completedTasks}/${totalTasks} guided tasks (${independentTasks} independent) and ${snapshot.completedLessonIds?.length ?? 0}/${snapshot.totalLessons ?? DEFAULT_LESSONS.length} lessons. Pick one of the targeted workbench actions below to keep pushing your Rust Reference fluency.`,
    specCitations: citations,
    actions: validateMentorActions(actions),
    followUpPrompts: [
      `Challenge me on Lesson ${lesson.id} edge cases`,
      'What should I practice next to reach 90%+ mastery?',
    ],
    fallback: true,
  };
}

export function normalizeMentorCitations(raw: unknown): string[] {
  const tokens: string[] = [];
  if (typeof raw === 'string') {
    tokens.push(...raw.split(/[\n,·]/));
  } else if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string') {
        tokens.push(...item.split(/[\n,·]/));
      }
    }
  }

  const normalized: string[] = [];
  for (const token of tokens) {
    const cleaned = token.replace(/^[-*•\s]+/, '').trim();
    if (!cleaned) continue;

    // Extract canonical Rust Reference section identifiers (e.g. "§8.2.4 Logical Operators" -> "§8.2.4")
    const sectionMatches = [...cleaned.matchAll(/(?:§|sec(?:tion)?\s*)?(\d+(?:\.\d+)+)/gi)];
    if (sectionMatches.length > 0) {
      for (const match of sectionMatches) {
        const ref = `§${match[1]}`;
        if (!normalized.includes(ref)) {
          normalized.push(ref);
        }
      }
      continue;
    }

    // Fallback for non-numeric short citations (capped tightly so they never overflow card headers)
    if (cleaned.length >= 2) {
      const compact = cleaned.length > 18 ? `${cleaned.slice(0, 17).trimEnd()}…` : cleaned;
      if (!normalized.includes(compact)) {
        normalized.push(compact);
      }
    }
  }

  return normalized.slice(0, 4);
}

export function parseMentorStreamOutput(rawText: string): ParsedMentorResponse {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();

  let title = 'Mastery Guidance';
  let body = normalized;

  const titleMatch = body.match(/^\s*TITLE:\s*([^\n]+)\n?/i);
  if (titleMatch) {
    title = titleMatch[1].trim().slice(0, 90) || title;
    body = body.slice(titleMatch[0].length);
  }

  // Extract delimited sections in any order safely
  const extractSection = (marker: string): string => {
    const regex = new RegExp(
      `---${marker}---\\s*([\\s\\S]*?)(?=---(?:CITATIONS|ACTIONS|FOLLOWUPS)---|$)`,
      'i'
    );
    const match = body.match(regex);
    return match ? match[1].trim() : '';
  };

  const citationsRaw = extractSection('CITATIONS');
  const actionsRaw = extractSection('ACTIONS');
  const followupsRaw = extractSection('FOLLOWUPS');

  const prose = body
    .replace(/---(?:CITATIONS|ACTIONS|FOLLOWUPS)---[\s\S]*$/i, '')
    .trim();

  const specCitations = citationsRaw ? normalizeMentorCitations(citationsRaw) : [];

  let actions: MentorAction[] = [];
  if (actionsRaw) {
    const jsonCleaned = actionsRaw
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    try {
      const parsed = JSON.parse(jsonCleaned);
      actions = validateMentorActions(parsed);
    } catch {
      // If model emitted trailing text around array, try isolating [...]
      const arrMatch = jsonCleaned.match(/\[[\s\S]*\]/);
      if (arrMatch) {
        try {
          actions = validateMentorActions(JSON.parse(arrMatch[0]));
        } catch {
          actions = [];
        }
      }
    }
  }

  const followUpPrompts = followupsRaw
    ? followupsRaw
        .split('\n')
        .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
        .filter((line) => line.length >= 4 && line.length <= 120)
        .slice(0, 3)
    : [];

  return {
    title,
    content: prose || 'Keep building momentum—pick your next practice step below.',
    specCitations,
    actions,
    followUpPrompts,
  };
}

export function sanitizeStoredMentorMessages(
  raw: unknown,
  maxMessages = 30
): MentorMessage[] {
  if (!Array.isArray(raw)) return [];
  const sanitized: MentorMessage[] = [];

  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const role = obj.role === 'user' || obj.role === 'mentor' ? obj.role : null;
    const content =
      typeof obj.content === 'string' ? obj.content.trim().slice(0, 6000) : '';
    if (!role || !content) continue;

    const id =
      typeof obj.id === 'string' && obj.id.trim().length > 0
        ? obj.id.trim().slice(0, 80)
        : `${role}-${i}-${Date.now()}`;
    const createdAt =
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : Date.now();

    if (role === 'user') {
      sanitized.push({
        id,
        role: 'user',
        content,
        createdAt,
      });
      continue;
    }

    const title =
      typeof obj.title === 'string' && obj.title.trim().length > 0
        ? obj.title.trim().slice(0, 90)
        : 'Mastery Guidance';
    const specCitations = normalizeMentorCitations(obj.specCitations);
    const actions = Array.isArray(obj.actions) ? validateMentorActions(obj.actions) : [];
    const followUpPrompts = Array.isArray(obj.followUpPrompts)
      ? obj.followUpPrompts
          .filter((p): p is string => typeof p === 'string')
          .map((p) => p.trim())
          .filter((p) => p.length >= 4 && p.length <= 120)
          .slice(0, 3)
      : [];

    sanitized.push({
      id,
      role: 'mentor',
      title,
      content,
      ...(specCitations.length > 0 ? { specCitations } : {}),
      ...(actions.length > 0 ? { actions } : {}),
      ...(followUpPrompts.length > 0 ? { followUpPrompts } : {}),
      ...(obj.fallback === true ? { fallback: true } : {}),
      createdAt,
    });
  }

  return sanitized.slice(-maxMessages);
}

export function sanitizeMentorHistory(
  raw: unknown
): Array<{ role: 'user' | 'mentor'; content: string }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ role: 'user' | 'mentor'; content: string }> = [];
  for (const item of raw.slice(-10)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const role = obj.role === 'user' || obj.role === 'mentor' ? obj.role : null;
    const content = typeof obj.content === 'string' ? obj.content.trim().slice(0, 1200) : '';
    if (role && content) {
      out.push({ role, content });
    }
  }
  return out;
}
