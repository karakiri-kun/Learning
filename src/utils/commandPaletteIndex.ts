import {
  CATALOG_MATH_COURSE_IDS,
  COURSE_CATALOG,
} from '../data/courseSummaryCatalog.ts';
import { getMathPlannerModules } from '../data/courseModuleCatalog.ts';
import { LESSON_META_INDEX } from '../data/lessonMetaIndex.ts';
import type { CourseId } from '../types/course.ts';

export type CommandPaletteItemKind = 'course' | 'topic' | 'rust-error' | 'action';

export type CommandPaletteActionId =
  | 'home'
  | 'open-manage-courses'
  | 'open-chess-workbench'
  | 'open-planner'
  | 'open-knowledge-graph'
  | 'open-observatory'
  | 'toggle-audio'
  | 'open-rules'
  | 'open-shortcuts'
  | 'toggle-language';

export interface CommandPaletteItem {
  id: string;
  kind: CommandPaletteItemKind;
  title: string;
  subtitle: string;
  keywords: string;
  badge?: string;
  courseId?: CourseId;
  moduleId?: string;
  lessonId?: number;
  actionId?: CommandPaletteActionId;
}

const RUST_ERROR_ROWS: ReadonlyArray<readonly [string, string, string, string, number]> = [
  ['E0308', 'E0308 · Type Mismatch', 'Rust Lesson 2 · Mismatched types across bindings, literals, or expressions', 'e0308 type mismatch expected found integer float rust compiler error', 2],
  ['E0384', 'E0384 · Cannot Assign Twice to Immutable Variable', 'Rust Lesson 1 · Bindings are immutable by default unless marked mut', 'e0384 immutable variable mut assign twice let rust compiler error', 1],
  ['E0277', 'E0277 · Trait Bound, Operator, or Index Not Satisfied', 'Rust Lesson 5 & 8 · Indexing requires usize and operators require matching traits', 'e0277 trait bound operator index usize slice lesson 5 lesson 8 rust compiler error', 5],
  ['E0604', 'E0604 · Invalid `as char` Cast', 'Rust Lesson 3 & 6 · Only u8 can be cast directly to char with `as`', 'e0604 invalid as char cast u8 unicode lesson 3 lesson 6 rust compiler error', 3],
  ['E0054', 'E0054 · Forbidden `as bool` Cast', 'Rust Lesson 6 · Integers cannot be cast to bool; compare explicitly with != 0', 'e0054 forbidden as bool cast integer comparison rust compiler error', 6],
  ['E0369', 'E0369 · Float Bitwise Operation Requires `.to_bits()`', 'Rust Lesson 10 · Convert f32/f64 to u32/u64 via .to_bits() before masking or shifting', 'e0369 float bitwise to_bits shift mask binary operation rust compiler error', 10],
  ['BOUNDS', 'unconditional_panic · Compile-Time Array Bounds Overflow', 'Rust Lesson 5 · Constant array index exceeds fixed array length [T; N]', 'unconditional_panic compile-time bounds array index out of bounds lint rust', 5],
  ['CHAINED_CMP', 'CHAINED_CMP · Chained Comparison Operators', 'Rust Lesson 7 · Comparison operators cannot be chained; split with &&', 'chained_cmp chained comparison operators less than greater than && rust', 7],
];

const GLOBAL_ACTION_ROWS: ReadonlyArray<readonly [CommandPaletteActionId, string, string, string, string]> = [
  ['home', 'NAV', 'Go to Home Dashboard', 'Return to the all-courses overview and study queue', 'home dashboard overview courses start menu'],
  ['open-manage-courses', 'MANAGE', 'Manage My Courses', 'Enroll or remove courses across Home, Knowledge Graph, Observatory, and Planner', 'manage courses enroll remove add catalog my courses customize tracks'],
  ['open-chess-workbench', 'CHESS', 'Chess Mastery Workbench', 'Sync Chess.com or Lichess games, analyze openings, and replay on an interactive board', 'chess pgn lichess chess.com openings board replay analytics'],
  ['open-knowledge-graph', 'GRAPH', 'Open Knowledge Graph / Skill Tree', 'Visualize cross-course prerequisites, mastery status, and conceptual bridges', 'knowledge graph skill tree prerequisite dag map bridges cross course'],
  ['open-observatory', 'OBS', 'Open Mastery Observatory', 'View 30-day activity heatmap, circadian peak accuracy, exam readiness & focus drift', 'observatory analytics longitudinal heatmap circadian peak performance exam readiness focus drift'],
  ['open-planner', 'PLAN', 'Open Study Planner', 'View daily blocks, schedule sessions, and track focus time', 'planner schedule study plan timer blocks calendar'],
  ['toggle-audio', 'AUDIO', 'Toggle Focus Audio', 'Open or close ambient focus soundscape controls', 'audio sound music focus ambient noise dock'],
  ['open-rules', 'PREFS', 'Open Settings & Backup', 'Export/import progress backups, curriculum rules, and release notes', 'settings backup export import rules preferences reset'],
  ['open-shortcuts', 'KEYS', 'Keyboard Shortcuts (?)', 'View global navigation chords (G+H, G+K, G+A, G+P, G+M, G+,) and study hotkeys', 'keyboard shortcuts hotkeys cheat sheet keybindings chords help ?'],
  ['toggle-language', 'EN/ID', 'Switch UI Language (EN/ID)', 'Toggle interface language between English and Bahasa Indonesia', 'language bahasa indonesia english i18n locale switch toggle'],
];

export function buildCommandPaletteItems(): CommandPaletteItem[] {
  const courseById = new Map(COURSE_CATALOG.map((course) => [course.id, course]));

  const courseItems: CommandPaletteItem[] = COURSE_CATALOG.map((course) => ({
    id: `course-${course.id}`,
    kind: 'course',
    title: course.title,
    subtitle: `${course.courseCode} · ${course.sourceReference}`,
    keywords: `${course.id} ${course.shortTitle} ${course.courseCode} ${course.tagline}`.toLowerCase(),
    badge: course.courseCode,
    courseId: course.id,
  }));

  const rustTopicItems: CommandPaletteItem[] = LESSON_META_INDEX.map((lesson) => ({
    id: `topic-rust-${lesson.id}`,
    kind: 'topic',
    title: lesson.title,
    subtitle: `Rust Language · Lesson ${lesson.id}`,
    keywords: `rust lesson ${lesson.id} rust-101 ${lesson.slug} ${lesson.shortLabel} ${lesson.sectionRef} ${lesson.primarySkill} ${lesson.tasks.map((t) => t.title).join(' ')}`.toLowerCase(),
    badge: 'RUST-101',
    courseId: 'rust',
    lessonId: lesson.id,
  }));

  const mathTopicItems: CommandPaletteItem[] = CATALOG_MATH_COURSE_IDS.flatMap((courseId) => {
    const course = courseById.get(courseId);
    const courseTitle = course?.shortTitle ?? courseId;
    const courseCode = course?.courseCode ?? courseId.toUpperCase();
    return getMathPlannerModules(courseId).map((mod) => ({
      id: `topic-${courseId}-${mod.id}`,
      kind: 'topic' as const,
      title: mod.title,
      subtitle: `${courseTitle} · ${mod.weekLabel} · ${mod.shortTitle}`,
      keywords: `${courseId} ${courseTitle} ${courseCode} ${mod.id} ${mod.weekLabel} ${mod.shortTitle}`.toLowerCase(),
      badge: courseCode,
      courseId,
      moduleId: mod.id,
    }));
  });

  const rustErrorItems: CommandPaletteItem[] = RUST_ERROR_ROWS.map(
    ([badge, title, subtitle, keywords, lessonId]) => ({
      id: `rust-err-${badge.toLowerCase()}`,
      kind: 'rust-error',
      title,
      subtitle,
      keywords,
      badge,
      courseId: 'rust',
      lessonId,
    })
  );

  const actionItems: CommandPaletteItem[] = GLOBAL_ACTION_ROWS.map(
    ([actionId, badge, title, subtitle, keywords]) => ({
      id: `action-${actionId}`,
      kind: 'action',
      title,
      subtitle,
      keywords,
      badge,
      actionId,
    })
  );

  return [...courseItems, ...rustTopicItems, ...mathTopicItems, ...rustErrorItems, ...actionItems];
}

function scoreItem(item: CommandPaletteItem, normalizedQuery: string, tokens: readonly string[]): number {
  const titleLower = item.title.toLowerCase();
  const subtitleLower = item.subtitle.toLowerCase();
  const badgeLower = (item.badge ?? '').toLowerCase();
  const haystack = `${titleLower} ${subtitleLower} ${item.keywords.toLowerCase()} ${badgeLower}`;

  for (const token of tokens) {
    if (!haystack.includes(token)) return -1;
  }

  let score = 0;
  if (badgeLower === normalizedQuery || titleLower === normalizedQuery) score += 220;
  if (badgeLower.startsWith(normalizedQuery)) score += 140;
  if (titleLower.startsWith(normalizedQuery)) score += 120;
  else if (titleLower.includes(normalizedQuery)) score += 70;

  for (const token of tokens) {
    if (badgeLower === token) score += 90;
    else if (titleLower.startsWith(token) || titleLower.includes(` ${token}`)) score += 45;
    else if (titleLower.includes(token)) score += 28;
    else if (subtitleLower.includes(token)) score += 14;
    else score += 8;
  }

  if (item.kind === 'course') score += 6;
  else if (item.kind === 'rust-error') score += 5;
  else if (item.kind === 'action') score += 4;
  return score;
}

export function filterCommandPaletteItems(
  items: readonly CommandPaletteItem[],
  query: string,
  limit = 14
): CommandPaletteItem[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    const courses = items.filter((item) => item.kind === 'course');
    const actions = items.filter((item) => item.kind === 'action');
    const rest = items.filter((item) => item.kind !== 'course' && item.kind !== 'action');
    return [...courses, ...actions, ...rest].slice(0, limit);
  }

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const scored: Array<{ item: CommandPaletteItem; score: number; index: number }> = [];
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    const score = scoreItem(item, trimmed, tokens);
    if (score >= 0) scored.push({ item, score, index });
  }
  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.index - b.index));
  return scored.slice(0, limit).map((entry) => entry.item);
}
