import {
  isValidLessonId,
  TOTAL_LESSONS,
  TOTAL_MINI_TASKS,
} from '../../shared/curriculum.ts';
import type { MentorLearnerSnapshot } from '../../shared/mastery.ts';
import { sanitizeCodeForPromptFence } from '../../shared/verifiers.ts';
import { sanitizeStringList } from '../routes/routeHelpers.ts';

export function fenceUntrusted(label: string, text: string, maxLen = 3_500): string {
  const cleaned = sanitizeCodeForPromptFence(text, maxLen).trim();
  return `<${label}>\n${cleaned}\n</${label}>`;
}

export function sanitizeMentorSnapshot(raw: unknown): Partial<MentorLearnerSnapshot> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  const safeNum = (v: unknown, fallback = 0) =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  const safeLessonId = (v: unknown, fallback = 1) => {
    const n = typeof v === 'number' && Number.isInteger(v) ? v : Number(v);
    return Number.isInteger(n) && isValidLessonId(n) ? n : fallback;
  };
  const safeLessonIdArray = (v: unknown) =>
    Array.isArray(v)
      ? Array.from(
          new Set(
            v.map(Number).filter((n) => Number.isInteger(n) && isValidLessonId(n))
          )
        ).slice(0, TOTAL_LESSONS)
      : [];
  const safeStrArray = (v: unknown, max = 10) =>
    sanitizeStringList(v, { maxItems: max, maxLength: 60 });

  return {
    activeLessonId: safeLessonId(obj.activeLessonId, 1),
    activeLessonTitle:
      typeof obj.activeLessonTitle === 'string' ? obj.activeLessonTitle.slice(0, 120) : '',
    activeLessonSections: safeStrArray(obj.activeLessonSections, 6),
    activeTask:
      obj.activeTask && typeof obj.activeTask === 'object'
        ? {
            id:
              typeof (obj.activeTask as Record<string, unknown>).id === 'string'
                ? String((obj.activeTask as Record<string, unknown>).id).slice(0, 32)
                : '',
            stepNumber: safeNum((obj.activeTask as Record<string, unknown>).stepNumber, 1),
            title: String((obj.activeTask as Record<string, unknown>).title ?? '').slice(0, 120),
            goal: String((obj.activeTask as Record<string, unknown>).goal ?? '').slice(0, 260),
            attempts: safeNum((obj.activeTask as Record<string, unknown>).attempts, 0),
            usedSyntaxHint: Boolean(
              (obj.activeTask as Record<string, unknown>).usedSyntaxHint
            ),
            completed: Boolean((obj.activeTask as Record<string, unknown>).completed),
          }
        : null,
    activeDrill:
      obj.activeDrill && typeof obj.activeDrill === 'object'
        ? {
            mode:
              (obj.activeDrill as Record<string, unknown>).mode === 'fix-bug'
                ? 'fix-bug'
                : 'scratch-challenge',
            title: String((obj.activeDrill as Record<string, unknown>).title ?? '').slice(0, 120),
            difficulty:
              typeof (obj.activeDrill as Record<string, unknown>).difficulty === 'string'
                ? ((obj.activeDrill as Record<string, unknown>).difficulty as NonNullable<
                    MentorLearnerSnapshot['activeDrill']
                  >['difficulty'])
                : undefined,
            skillFocus:
              typeof (obj.activeDrill as Record<string, unknown>).skillFocus === 'string'
                ? ((obj.activeDrill as Record<string, unknown>).skillFocus as NonNullable<
                    MentorLearnerSnapshot['activeDrill']
                  >['skillFocus'])
                : undefined,
          }
        : null,
    completedLessonIds: safeLessonIdArray(obj.completedLessonIds),
    totalLessons: safeNum(obj.totalLessons, TOTAL_LESSONS),
    completedTaskCount: safeNum(obj.completedTaskCount, 0),
    totalTaskCount: safeNum(obj.totalTaskCount, TOTAL_MINI_TASKS),
    independentTaskCount: safeNum(obj.independentTaskCount, 0),
    hintAssistedTaskCount: safeNum(obj.hintAssistedTaskCount, 0),
    unverifiedCompletedLessons: safeLessonIdArray(obj.unverifiedCompletedLessons),
    staleTaskIds: safeStrArray(obj.staleTaskIds, 12),
    predictTotalAnswered: safeNum(obj.predictTotalAnswered, 0),
    predictAccuracyPct:
      typeof obj.predictAccuracyPct === 'number' && Number.isFinite(obj.predictAccuracyPct)
        ? Math.max(0, Math.min(100, Math.round(obj.predictAccuracyPct)))
        : null,
    dueMissedCount: safeNum(obj.dueMissedCount, 0),
    pendingMissedCount: safeNum(obj.pendingMissedCount, 0),
    solvedDrillCount: safeNum(obj.solvedDrillCount, 0),
    bestSprintPct:
      typeof obj.bestSprintPct === 'number' && Number.isFinite(obj.bestSprintPct)
        ? Math.max(0, Math.min(100, Math.round(obj.bestSprintPct)))
        : null,
    sprintsCompleted: safeNum(obj.sprintsCompleted, 0),
    skills: Array.isArray(obj.skills)
      ? obj.skills
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
          .slice(0, 10)
          .map((s) => ({
            skill: String(s.skill ?? '') as MentorLearnerSnapshot['skills'][number]['skill'],
            label: String(s.label ?? '').slice(0, 40),
            answered: safeNum(s.answered, 0),
            correct: safeNum(s.correct, 0),
            effectivePct: safeNum(s.effectivePct, 0),
            drillsPassed: safeNum(s.drillsPassed, 0),
            independentTasksPassed: safeNum(s.independentTasksPassed, 0),
            distinctItemsPassed: safeNum(s.distinctItemsPassed, 0),
            halfLifeDays: safeNum(s.halfLifeDays, 7),
            cappedByMcOnly: Boolean(s.cappedByMcOnly),
            isStale: Boolean(s.isStale),
          }))
      : [],
    weakSkills: safeStrArray(obj.weakSkills, 5) as MentorLearnerSnapshot['weakSkills'],
    staleSkills: safeStrArray(obj.staleSkills, 5) as MentorLearnerSnapshot['staleSkills'],
    topCompilerErrors: Array.isArray(obj.topCompilerErrors)
      ? obj.topCompilerErrors
          .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
          .slice(0, 5)
          .map((e) => ({
            code: String(e.code ?? '').slice(0, 16),
            count: safeNum(e.count, 0),
          }))
      : [],
    latestRunSummary:
      obj.latestRunSummary && typeof obj.latestRunSummary === 'object'
        ? {
            status: (['none', 'compiled', 'error', 'stale'].includes(
              String((obj.latestRunSummary as Record<string, unknown>).status)
            )
              ? String((obj.latestRunSummary as Record<string, unknown>).status)
              : 'none') as MentorLearnerSnapshot['latestRunSummary']['status'],
            errorCodes: safeStrArray(
              (obj.latestRunSummary as Record<string, unknown>).errorCodes,
              5
            ),
            stdoutPreview:
              typeof (obj.latestRunSummary as Record<string, unknown>).stdoutPreview === 'string'
                ? String((obj.latestRunSummary as Record<string, unknown>).stdoutPreview).slice(
                    0,
                    260
                  )
                : undefined,
            stderrPreview:
              typeof (obj.latestRunSummary as Record<string, unknown>).stderrPreview === 'string'
                ? String((obj.latestRunSummary as Record<string, unknown>).stderrPreview).slice(
                    0,
                    400
                  )
                : undefined,
          }
        : { status: 'none', errorCodes: [] },
    nextBestAction:
      obj.nextBestAction && typeof obj.nextBestAction === 'object'
        ? {
            kind: String(
              (obj.nextBestAction as Record<string, unknown>).kind ?? 'continue-task'
            ) as NonNullable<MentorLearnerSnapshot['nextBestAction']>['kind'],
            label: String((obj.nextBestAction as Record<string, unknown>).label ?? '').slice(
              0,
              120
            ),
            detail: String((obj.nextBestAction as Record<string, unknown>).detail ?? '').slice(
              0,
              200
            ),
            ctaLabel: String(
              (obj.nextBestAction as Record<string, unknown>).ctaLabel ?? ''
            ).slice(0, 40),
            lessonId: safeLessonId(
              (obj.nextBestAction as Record<string, unknown>).lessonId,
              1
            ),
          }
        : null,
    recentQuirkQuestions: Array.isArray(obj.recentQuirkQuestions)
      ? obj.recentQuirkQuestions
          .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
          .slice(-4)
          .map((q) => ({
            lessonId: safeLessonId(q.lessonId, 1),
            question: String(q.question ?? '').trim().slice(0, 180),
            title: String(q.title ?? '').trim().slice(0, 120),
          }))
          .filter((q) => q.question.length > 0)
      : [],
  };
}
