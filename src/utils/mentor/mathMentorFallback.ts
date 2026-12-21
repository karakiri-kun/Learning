import {
  buildDeterministicMathMentorFallback,
  inferMathMentorCourseId,
} from '../../../shared/mathMentorFallback.ts';
import type { ParsedMentorResponse } from './mentorSnapshot.ts';

/**
 * Course-aware deterministic offline fallback for all 4 active mathematical courses
 * (`probability`, `signals-systems`, `linear-algebra`, `ieee754`).
 * Returns null for Rust prompts so the Rust fallback handles them.
 */
export function buildMathCourseMentorFallback(userMessage: string): ParsedMentorResponse | null {
  const courseId = inferMathMentorCourseId(userMessage);
  if (!courseId) return null;

  const shared = buildDeterministicMathMentorFallback(courseId, userMessage);
  const mod = shared.module;

  return {
    title: `M${mod.number} · ${mod.shortTitle} (Offline Guide)`,
    content: [
      `**Offline Course Reference · ${shared.courseLabel} — M${mod.number}: ${mod.title}**`,
      '',
      shared.content,
      '',
      '_Tip: Connect a free local Ollama / LM Studio model in **Preferences → Local AI** for live interactive Socratic dialogue at $0._',
    ].join('\n'),
    specCitations: [`${shared.courseLabel} · M${mod.number} (${mod.weekLabel})`],
    actions: [],
    followUpPrompts: shared.followUps,
    fallback: true,
  };
}
