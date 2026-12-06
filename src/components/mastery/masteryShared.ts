export const SPRINT_PRESETS = [
  { id: 'quick', label: 'Quick 3 · 3m', count: 3, durationSec: 180 },
  { id: 'standard', label: 'Standard 5 · 5m', count: 5, durationSec: 300 },
  { id: 'deep', label: 'Deep Dive 8 · 8m', count: 8, durationSec: 480 },
] as const;

export type SprintPresetId = (typeof SPRINT_PRESETS)[number]['id'];

export function formatSkillLessonBadge(
  lessonIds: readonly number[],
  totalLessons: number
): string {
  if (lessonIds.length >= totalLessons) return 'All lessons';
  return lessonIds.map((id) => `L${id}`).join(' · ');
}

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== 'function') return false;
  const tag = el.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable ||
    Boolean(el.closest('.monaco-editor, .cm-editor, [role="dialog"]'))
  );
}
