import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { buildMathCourseMentorFallback } from './mathMentorFallback.ts';
import { TOTAL_LESSONS, TOTAL_MINI_TASKS, VALID_LESSON_IDS, VALID_TASK_IDS } from '../../data/lessonRegistry.ts';
import { DIFFICULTY_META, SKILL_FOCUS_META } from '../../data/mastery/metadata.ts';
import { formatRustCode } from '../rustFormatter.ts';
import { detectForbiddenRustConcepts, hasBalancedRustDelimiters } from '../specGuard.ts';
import type { DrillDifficulty, DrillSkillFocus } from '../../types/workbench.ts';
import type { MentorAction, MentorLearnerSnapshot, MentorMessage, ParsedMentorResponse } from './mentorSnapshot.ts';

const VALID_SKILL_KEYS = new Set<string>(Object.keys(SKILL_FOCUS_META));
const VALID_DIFFICULTIES = new Set<DrillDifficulty>(
  Object.keys(DIFFICULTY_META) as DrillDifficulty[]
);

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

/**
 * Generates a deterministic, telemetry-aware Mentor coaching response when Gemini is offline
 * or experiences an upstream outage so the learner always receives actionable guidance.
 */
export function buildDeterministicMentorFallback(
  snapshot: Partial<MentorLearnerSnapshot>,
  userMessage = ''
): ParsedMentorResponse {
  const mathFallback = buildMathCourseMentorFallback(userMessage);
  if (mathFallback) return mathFallback;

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
      reason: 'Benchmark your speed across Rust Reference & IEEE 754',
    });
  }

  const completedTasks = snapshot.completedTaskCount ?? 0;
  const totalTasks = snapshot.totalTaskCount ?? TOTAL_MINI_TASKS;
  const independentTasks = snapshot.independentTaskCount ?? 0;
  const promptHint = userMessage ? ` for "${userMessage.slice(0, 60)}"` : '';

  return {
    title: `Mastery Plan · Lesson ${lesson.id} (${lesson.shortLabel})`,
    content: `Here is your live mastery readout${promptHint}: you have completed ${completedTasks}/${totalTasks} guided tasks (${independentTasks} independent) and ${snapshot.completedLessonIds?.length ?? 0}/${snapshot.totalLessons ?? TOTAL_LESSONS} lessons. Pick one of the targeted workbench actions below to keep pushing your Rust Reference & IEEE 754 fluency.`,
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
      sanitized.push({ id, role: 'user', content, createdAt });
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
