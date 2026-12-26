import type { CourseId } from '../../types/course.ts';
import type { CloudProblemAttemptRecord } from '../cloudSyncMerge.ts';

export type MistakePatternCategory =
  | 'type-and-borrow'
  | 'sign-and-direction'
  | 'bounds-and-precision'
  | 'syntax-and-case'
  | 'conceptual-gap';

export interface MistakePatternMeta {
  readonly label: string;
  readonly shortLabel: string;
  readonly remedy: string;
}

export const MISTAKE_PATTERN_ORDER: readonly MistakePatternCategory[] = [
  'type-and-borrow', 'sign-and-direction', 'bounds-and-precision', 'syntax-and-case', 'conceptual-gap',
];

export const MISTAKE_PATTERN_META: Readonly<Record<MistakePatternCategory, MistakePatternMeta>> = {
  'type-and-borrow': {
    label: 'Type & Borrow', shortLabel: 'Type & Borrow',
    remedy: 'Check explicit types, mutability (`mut`), and ownership/borrowing before compiling.',
  },
  'sign-and-direction': {
    label: 'Sign & Direction', shortLabel: 'Sign & Direction',
    remedy: 'Double-check minus signs, complement direction (1 - P), and vector/phase orientation.',
  },
  'bounds-and-precision': {
    label: 'Bounds & Precision', shortLabel: 'Bounds & Precision',
    remedy: 'Verify units, rounding modes, ULP/overflow limits, and variance vs. standard deviation.',
  },
  'syntax-and-case': {
    label: 'Syntax & Case', shortLabel: 'Syntax & Case',
    remedy: 'Check grammatical case (Nom/Akk/Dat/Gen), V2 verb placement, and subordinate clause order.',
  },
  'conceptual-gap': {
    label: 'Conceptual Gap', shortLabel: 'Conceptual',
    remedy: 'Re-read the governing definition or formula condition, then re-solve cold without hints.',
  },
};

export const MISTAKE_NOTES_STORAGE_KEY = 'rbw.mistakeNotebookNotes.v1';
const RUST_ERROR_COUNTS_STORAGE_KEY = 'rbw.errorCountsByLesson.v1';
const MAX_MISTAKE_NOTES = 200;
const MAX_MISTAKE_NOTE_CHARS = 240;

export interface ClassifyMistakeInput {
  courseId: CourseId;
  errorCode?: string;
  diagnosis?: string;
  topicLabel?: string;
}

export interface MistakeNotebookEntry {
  key: string;
  courseId: CourseId;
  problemId: string;
  title: string;
  errorCode?: string;
  category: MistakePatternCategory;
  missCount: number;
  lastMissedAtMs: number;
  note: string;
}

export interface MistakePatternRadarItem {
  category: MistakePatternCategory;
  label: string;
  remedy: string;
  missCount: number;
  entryCount: number;
  sharePct: number;
}

export interface MistakeNotebookSummary {
  totalMisses: number;
  entries: MistakeNotebookEntry[];
  patternRadar: MistakePatternRadarItem[];
}

const RUST_TYPE_BORROW_RE =
  /\bE0(?:308|384|277|604|054|382|502|503|505|596|597)\b|type\s*mismatch|borrow|immutable|mutab|lifetime|trait\s*bound|cannot\s+cast/i;
const BOUNDS_PRECISION_RE =
  /\bulp\b|overflow|underflow|rounding|round-to|precision|subnormal|denormal|mantissa|exponent|\bbounds?\b|unit-scale|var-vs-sd|ieee|saturat|clamp|\bnan\b/i;
const SYNTAX_CASE_RE =
  /accusative|akkusativ|dative|dativ|genitive|genitiv|nominative|nominativ|\bv2\b|word[- ]order|clause|nebensatz|hauptsatz|syntax|declension|konjunktiv|passiv|\bverb\b|\bcase\b/i;
const SIGN_DIRECTION_RE =
  /sign[- ]?flip|\bsign\b|negative|direction|orientation|invert|minus|polarity|complement|complex-part|\bphase\b|opposite/i;

export function classifyMistakePattern(input: ClassifyMistakeInput): MistakePatternCategory {
  const text = [input.errorCode, input.diagnosis, input.topicLabel].filter(Boolean).join(' ');
  if (RUST_TYPE_BORROW_RE.test(text)) return 'type-and-borrow';
  if (BOUNDS_PRECISION_RE.test(text)) return 'bounds-and-precision';
  if (SYNTAX_CASE_RE.test(text)) return 'syntax-and-case';
  if (SIGN_DIRECTION_RE.test(text)) return 'sign-and-direction';
  if (input.courseId === 'ieee754' && input.errorCode === 'numeric-miss') return 'bounds-and-precision';
  return 'conceptual-gap';
}

function formatProblemTitle(problemId: string, errorCode?: string): string {
  const base = problemId.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim() || problemId;
  return errorCode ? `${base} (${errorCode})` : base;
}

export function buildMistakeNotebookSummary(params: {
  recentAttempts: readonly CloudProblemAttemptRecord[];
  errorCountsByLesson: Readonly<Record<number, Record<string, number>>>;
  notesByKey: Readonly<Record<string, string>>;
}): MistakeNotebookSummary {
  const { recentAttempts, errorCountsByLesson, notesByKey } = params;
  const byKey = new Map<string, MistakeNotebookEntry>();

  for (const att of recentAttempts) {
    if (att.passed) continue;
    const courseId: CourseId = att.courseId ?? 'rust';
    const key = `${courseId}:${att.problemId}`;
    const existing = byKey.get(key);
    const category = classifyMistakePattern({ courseId, errorCode: att.errorCode, topicLabel: att.microSkillId });
    if (existing) {
      existing.missCount += 1;
      if (att.createdAtMs >= existing.lastMissedAtMs) {
        existing.lastMissedAtMs = att.createdAtMs;
        if (att.errorCode) {
          existing.errorCode = att.errorCode;
          existing.category = category;
          existing.title = formatProblemTitle(att.problemId, att.errorCode);
        }
      }
    } else {
      byKey.set(key, {
        key, courseId, problemId: att.problemId, title: formatProblemTitle(att.problemId, att.errorCode),
        errorCode: att.errorCode, category, missCount: 1, lastMissedAtMs: att.createdAtMs, note: notesByKey[key] ?? '',
      });
    }
  }

  for (const [lessonKey, counts] of Object.entries(errorCountsByLesson)) {
    const lessonId = Number(lessonKey);
    if (!Number.isFinite(lessonId) || !counts || typeof counts !== 'object') continue;
    for (const [errorCode, rawCount] of Object.entries(counts)) {
      const count = Math.floor(Number(rawCount));
      if (!Number.isFinite(count) || count <= 0) continue;
      const key = `rust:lesson-${lessonId}:${errorCode}`;
      const existing = byKey.get(key);
      if (existing) existing.missCount += count;
      else byKey.set(key, {
        key, courseId: 'rust', problemId: `lesson-${lessonId}-${errorCode}`, title: `Lesson ${lessonId} · ${errorCode}`,
        errorCode, category: classifyMistakePattern({ courseId: 'rust', errorCode }), missCount: count, lastMissedAtMs: 0, note: notesByKey[key] ?? '',
      });
    }
  }

  const entries = Array.from(byKey.values()).sort(
    (a, b) => b.missCount - a.missCount || b.lastMissedAtMs - a.lastMissedAtMs || a.key.localeCompare(b.key)
  );
  const totalMisses = entries.reduce((sum, e) => sum + e.missCount, 0);
  const buckets = new Map<MistakePatternCategory, { missCount: number; entryCount: number }>();
  for (const e of entries) {
    const b = buckets.get(e.category) ?? { missCount: 0, entryCount: 0 };
    b.missCount += e.missCount;
    b.entryCount += 1;
    buckets.set(e.category, b);
  }
  const patternRadar: MistakePatternRadarItem[] = Array.from(buckets.entries())
    .sort((a, b) => b[1].missCount - a[1].missCount || b[1].entryCount - a[1].entryCount)
    .map(([category, stats]) => ({
      category, label: MISTAKE_PATTERN_META[category].label, remedy: MISTAKE_PATTERN_META[category].remedy,
      missCount: stats.missCount, entryCount: stats.entryCount,
      sharePct: totalMisses > 0 ? Math.round((stats.missCount / totalMisses) * 100) : 0,
    }));
  return { totalMisses, entries, patternRadar };
}

function readJsonRecord(storageKey: string): Record<string, unknown> | null {
  if (typeof window === 'undefined') return null;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKey) ?? '');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch { return null; }
}

export function loadMistakeNotes(): Record<string, string> {
  const parsed = readJsonRecord(MISTAKE_NOTES_STORAGE_KEY);
  if (!parsed) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof v !== 'string') continue;
    const trimmed = v.trim().slice(0, MAX_MISTAKE_NOTE_CHARS);
    if (trimmed) out[k] = trimmed;
    if (Object.keys(out).length >= MAX_MISTAKE_NOTES) break;
  }
  return out;
}

export function saveMistakeNote(key: string, note: string): Record<string, string> {
  const current = loadMistakeNotes();
  const normalizedKey = key.trim();
  if (!normalizedKey) return current;
  const cleaned = note.trim().slice(0, MAX_MISTAKE_NOTE_CHARS);
  delete current[normalizedKey];
  if (cleaned) current[normalizedKey] = cleaned;
  const keys = Object.keys(current);
  while (keys.length > MAX_MISTAKE_NOTES) {
    const oldest = keys.shift();
    if (oldest) delete current[oldest];
  }
  if (typeof window !== 'undefined') {
    try { window.localStorage.setItem(MISTAKE_NOTES_STORAGE_KEY, JSON.stringify(current)); } catch { /* ignore */ }
  }
  return current;
}

export function loadStoredRustErrorCounts(): Record<number, Record<string, number>> {
  return (readJsonRecord(RUST_ERROR_COUNTS_STORAGE_KEY) as Record<number, Record<string, number>> | null) ?? {};
}
