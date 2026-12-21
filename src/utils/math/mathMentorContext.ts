import type {
  CourseId,
  MathCourseProgress,
  MathCourseSpec,
  MathModuleSpec,
  MathProblem,
  MathTrapCheck,
} from '../../types/course.ts';

export interface MathAttemptLike {
  courseId?: string;
  problemId?: string;
  itemId?: string;
  passed: boolean;
  errorCode?: string;
}
import { getCramScheduleStorageKey } from '../../data/courses/mathCourseMeta.ts';
import { getUiLanguage } from '../i18n.ts';
import { computeRetrievability } from '../fsrs/fsrsEngine.ts';
import { loadFsrsDeckFromStorage } from '../fsrs/fsrsStorage.ts';

export type ActiveMathContextItem =
  | { kind: 'problem'; problem: MathProblem }
  | { kind: 'trap'; trap: MathTrapCheck };

export interface BuildMathMentorContextParams {
  courseId: CourseId;
  courseSpec: MathCourseSpec;
  activeModule: MathModuleSpec;
  activeItem?: ActiveMathContextItem | null;
  progress: MathCourseProgress;
  recentAttempts?: readonly MathAttemptLike[];
  isCramMode?: boolean;
  nowMs?: number;
}

function sanitizeSegment(raw: string, maxLen: number): string {
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/\[/g, '(')
    .replace(/\]/g, ')')
    .trim();
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1)}…` : cleaned;
}

function readCramPaceHint(courseId: CourseId): string | null {
  if (typeof window === 'undefined') return null;
  const key = getCramScheduleStorageKey(courseId);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      paceMode?: string;
      fastTrackEnabled?: boolean;
    };
    if (!parsed.paceMode) return null;
    return parsed.fastTrackEnabled
      ? `1-Day Cram (${parsed.paceMode}, FastTrack)`
      : `1-Day Cram (${parsed.paceMode})`;
  } catch {
    return null;
  }
}

/**
 * Builds a compact, token-budgeted MathMentorSnapshot context string injected into
 * the `[Course: ...]` header for both Local AI and Cloud AI. Strips `[`/`]` internally
 * so the user's chat bubble cleanly hides the metadata header.
 */
export function buildMathMentorContext({
  courseId,
  courseSpec,
  activeModule,
  activeItem,
  progress,
  recentAttempts = [],
  isCramMode = false,
  nowMs = Date.now(),
}: BuildMathMentorContextParams): string {
  const parts: string[] = [
    `${courseSpec.title} (${courseSpec.courseCode}), Module ${activeModule.number}: ${activeModule.title}`,
  ];

  if (isCramMode) {
    const pace = readCramPaceHint(courseId) ?? '1-Day Cram';
    parts.push(`Mode: ${pace}`);
  }

  if (activeItem?.kind === 'problem') {
    const p = activeItem.problem;
    const given = p.givenBullets?.slice(0, 2).join('; ');
    const snippet = [
      `Active Problem "${p.title}": ${sanitizeSegment(p.prompt, 180)}`,
      given ? `Given: ${sanitizeSegment(given, 100)}` : '',
      p.formulaHint ? `FormulaHint: ${sanitizeSegment(p.formulaHint, 70)}` : '',
      '(DO NOT spoil final numeric value)',
    ]
      .filter(Boolean)
      .join(' ');
    parts.push(snippet);
  } else if (activeItem?.kind === 'trap') {
    const t = activeItem.trap;
    parts.push(`Active Trap "${t.title}": ${sanitizeSegment(t.statement, 160)}`);
  }

  // Top recurring MathErrorCodes for this course
  const errorCounts = new Map<string, number>();
  for (const att of recentAttempts) {
    if (att.courseId !== courseId || att.passed || !att.errorCode) continue;
    errorCounts.set(att.errorCode, (errorCounts.get(att.errorCode) ?? 0) + 1);
  }
  const topErrors = [...errorCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([code, count]) => `${code}×${count}`);
  if (topErrors.length > 0) {
    parts.push(`TopErrors: ${topErrors.join(', ')}`);
  }

  // Confidence calibration summary
  const confEntries = Object.entries(progress.confidenceByItemId ?? {});
  const shakyCount = confEntries.filter(([, r]) => r === 'guessed' || r === 'shaky').length;
  const solidMissed = recentAttempts.filter((a) => {
    const key = a.problemId ?? a.itemId;
    return Boolean(key) && a.courseId === courseId && !a.passed && progress.confidenceByItemId?.[key!] === 'solid';
  }).length;
  if (solidMissed > 0 || shakyCount > 0) {
    const calParts: string[] = [];
    if (solidMissed > 0) calParts.push(`overconfident-misses=${solidMissed}`);
    if (shakyCount > 0) calParts.push(`shaky/guessed=${shakyCount}`);
    parts.push(`Calibration: ${calParts.join(', ')}`);
  }

  // FSRS-6 weakest 3 items in this course
  const deck = loadFsrsDeckFromStorage();
  const keyPrefix = `${courseId}:`;
  const weakestFsrs = Object.entries(deck)
    .filter(([key, card]) => key.startsWith(keyPrefix) && card.r > 0)
    .map(([key, card]) => {
      const elapsedDays = Math.max(0, (nowMs - card.last) / 86_400_000);
      return {
        id: key.slice(keyPrefix.length),
        rPct: Math.round(computeRetrievability(elapsedDays, card.s) * 100),
      };
    })
    .sort((a, b) => a.rPct - b.rPct)
    .slice(0, 3);
  if (weakestFsrs.length > 0) {
    parts.push(`FSRS-Weak: ${weakestFsrs.map((w) => `${w.id}(${w.rPct}%)`).join(', ')}`);
  }

  if (getUiLanguage() === 'id') {
    parts.push('Language: Respond in clear Bahasa Indonesia (keep math/LaTeX notation standard)');
  }

  return sanitizeSegment(parts.join(' | '), 720);
}
