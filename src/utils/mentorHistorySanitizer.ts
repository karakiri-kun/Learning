import {
  LESSON_META_INDEX,
  VALID_LESSON_META_ID_SET as VALID_LESSON_IDS,
  VALID_TASK_ID_SET as VALID_TASK_IDS,
} from '../data/lessonMetaIndex.ts';
import { DIFFICULTY_META, SKILL_FOCUS_META } from '../data/mastery/metadata.ts';
import { formatRustCode } from './rustFormatter.ts';
import { detectForbiddenRustConcepts, hasBalancedRustDelimiters } from './specGuard.ts';
import type { DrillDifficulty, DrillSkillFocus } from '../types/workbench.ts';
import type {
  MentorAction,
  MentorImageAttachmentMeta,
  MentorMessage,
} from './mentor/mentorSnapshot.ts';

const VALID_SKILL_KEYS = new Set<string>(Object.keys(SKILL_FOCUS_META));
const VALID_DIFFICULTIES = new Set<DrillDifficulty>(
  Object.keys(DIFFICULTY_META) as DrillDifficulty[]
);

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
      const owningLesson = LESSON_META_INDEX.find((l) => l.tasks.some((t) => t.id === taskId));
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
    } else if (kind === 'schedule-review-block') {
      const courseId =
        typeof obj.courseId === 'string' && obj.courseId.trim().length > 0
          ? obj.courseId.trim().slice(0, 40)
          : 'rust';
      const topicTitle =
        typeof obj.topicTitle === 'string' && obj.topicTitle.trim().length > 0
          ? obj.topicTitle.trim().slice(0, 80)
          : 'Focused Review';
      const rawMinutes = Number(obj.minutes);
      const minutes = Number.isFinite(rawMinutes)
        ? Math.min(120, Math.max(5, Math.round(rawMinutes)))
        : 25;
      valid.push({
        kind: 'schedule-review-block',
        label,
        reason,
        courseId,
        topicTitle,
        minutes,
      });
    }

    if (valid.length >= 3) break;
  }

  return valid;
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

function sanitizeAttachmentMeta(raw: unknown): MentorImageAttachmentMeta | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const rawLabel = typeof obj.label === 'string' ? obj.label.trim() : '';
  if (!rawLabel || rawLabel.startsWith('data:image/')) return undefined;
  const label = rawLabel.slice(0, 80);
  const width =
    typeof obj.width === 'number' && Number.isFinite(obj.width) && obj.width > 0
      ? Math.round(obj.width)
      : undefined;
  const height =
    typeof obj.height === 'number' && Number.isFinite(obj.height) && obj.height > 0
      ? Math.round(obj.height)
      : undefined;
  const byteSize =
    typeof obj.byteSize === 'number' && Number.isFinite(obj.byteSize) && obj.byteSize > 0
      ? Math.round(obj.byteSize)
      : undefined;
  return {
    label,
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(byteSize !== undefined ? { byteSize } : {}),
  };
}

/**
 * Strips session-only base64 image data URLs before persisting mentor history
 * to localStorage so storage quota is never exhausted.
 */
export function stripTransientMentorAttachments(
  messages: readonly MentorMessage[]
): MentorMessage[] {
  return messages.map((msg) => {
    const cleanAttachment = sanitizeAttachmentMeta(msg.attachment);
    if (!msg.transientImageDataUrl && msg.attachment === cleanAttachment) {
      return msg;
    }
    const { transientImageDataUrl: _stripped, attachment: _rawAtt, ...rest } = msg;
    return cleanAttachment ? { ...rest, attachment: cleanAttachment } : rest;
  });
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
      const attachment = sanitizeAttachmentMeta(obj.attachment);
      sanitized.push({
        id,
        role: 'user',
        content,
        ...(attachment ? { attachment } : {}),
        createdAt,
      });
      continue;
    }

    const title =
      typeof obj.title === 'string' && obj.title.trim().length > 0
        ? obj.title.trim().slice(0, 90)
        : 'Mastery Guidance';
    const specCitations = normalizeMentorCitations(obj.specCitations);
    const toolBadges = Array.isArray(obj.toolBadges)
      ? obj.toolBadges
          .filter((b): b is string => typeof b === 'string')
          .map((b) => b.trim().slice(0, 48))
          .filter((b) => b.length >= 2)
          .slice(0, 4)
      : [];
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
      ...(toolBadges.length > 0 ? { toolBadges } : {}),
      ...(actions.length > 0 ? { actions } : {}),
      ...(followUpPrompts.length > 0 ? { followUpPrompts } : {}),
      ...(obj.fallback === true ? { fallback: true } : {}),
      createdAt,
    });
  }

  return sanitized.slice(-maxMessages);
}
