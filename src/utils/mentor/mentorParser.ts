import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { TOTAL_LESSONS, TOTAL_MINI_TASKS, VALID_LESSON_IDS, VALID_TASK_IDS } from '../../data/lessonRegistry.ts';
import { SKILL_FOCUS_META } from '../../data/mastery/metadata.ts';
import {
  normalizeMentorCitations,
  sanitizeStoredMentorMessages,
  validateMentorActions,
} from '../mentorHistorySanitizer.ts';
import type { MentorAction, MentorLearnerSnapshot, ParsedMentorResponse } from './mentorSnapshot.ts';

export { normalizeMentorCitations, sanitizeStoredMentorMessages, validateMentorActions };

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
 * Generates a deterministic, telemetry-aware Mentor coaching response when Gemini is offline
 * or experiences an upstream outage so the learner always receives actionable guidance.
 */
export function buildDeterministicMentorFallback(
  snapshot: Partial<MentorLearnerSnapshot>,
  userMessage = '',
  precomputedMathFallback?: ParsedMentorResponse | null
): ParsedMentorResponse {
  if (precomputedMathFallback) return precomputedMathFallback;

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
