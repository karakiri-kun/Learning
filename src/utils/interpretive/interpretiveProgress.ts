import type {
  InterpretiveCourseProgressMap,
  InterpretiveTopicProgress,
  InterpretiveTopicSpec,
  OrganicUnderstandingState,
} from '../../types/interpretive.ts';

const SECOND_READING_DELAY_MS = 3 * 24 * 60 * 60 * 1000;
const VALID_STATES = new Set<OrganicUnderstandingState>(['unseen', 'foggy', 'unpacking', 'breakthrough']);
const MAX_TEXT = 8_000;
const MAX_GLOSSES = 128;

export const getInterpretiveStorageKey = (courseId: string): string => `rbw.interpretiveProgress.${courseId}.v1`;

export function createEmptyTopicProgress(): InterpretiveTopicProgress {
  return { beforeIntuition: '', reflectionNote: '', breakthroughSummary: '', state: 'unseen', openedGlossIds: [], updatedAtIso: '', revisitAfterIso: null };
}

function sanitizeTopicProgress(raw: unknown): InterpretiveTopicProgress | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const state = VALID_STATES.has(r.state as OrganicUnderstandingState)
    ? (r.state as OrganicUnderstandingState)
    : 'unseen';
  const openedGlossIds = Array.isArray(r.openedGlossIds)
    ? [...new Set(r.openedGlossIds.filter((id): id is string => typeof id === 'string' && id.length > 0))].slice(0, MAX_GLOSSES)
    : [];
  const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, MAX_TEXT) : '');
  return {
    beforeIntuition: text(r.beforeIntuition),
    reflectionNote: text(r.reflectionNote),
    breakthroughSummary: text(r.breakthroughSummary),
    state,
    openedGlossIds,
    updatedAtIso: typeof r.updatedAtIso === 'string' ? r.updatedAtIso : '',
    revisitAfterIso: typeof r.revisitAfterIso === 'string' ? r.revisitAfterIso : null,
  };
}

function sanitizeProgressMap(raw: unknown): InterpretiveCourseProgressMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: InterpretiveCourseProgressMap = {};
  for (const [topicId, entry] of Object.entries(raw as Record<string, unknown>)) {
    const clean = topicId ? sanitizeTopicProgress(entry) : null;
    if (clean) out[topicId] = clean;
  }
  return out;
}

export function loadInterpretiveProgress(courseId: string): InterpretiveCourseProgressMap {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(getInterpretiveStorageKey(courseId));
    return raw ? sanitizeProgressMap(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

export function saveInterpretiveProgress(
  courseId: string,
  map: InterpretiveCourseProgressMap
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(getInterpretiveStorageKey(courseId), JSON.stringify(map));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function updateInterpretiveTopicProgress(
  prev: InterpretiveCourseProgressMap,
  topicId: string,
  patch: Partial<InterpretiveTopicProgress>,
  nowMs: number = Date.now()
): InterpretiveCourseProgressMap {
  const cur = prev[topicId] ?? createEmptyTopicProgress();
  let revisitAfterIso = patch.revisitAfterIso !== undefined ? patch.revisitAfterIso : cur.revisitAfterIso;
  if (patch.state === 'foggy' && patch.revisitAfterIso === undefined) {
    revisitAfterIso = new Date(nowMs + SECOND_READING_DELAY_MS).toISOString();
  } else if (patch.state === 'breakthrough' && patch.revisitAfterIso === undefined) {
    revisitAfterIso = null;
  }
  return {
    ...prev,
    [topicId]: {
      beforeIntuition: patch.beforeIntuition ?? cur.beforeIntuition,
      reflectionNote: patch.reflectionNote ?? cur.reflectionNote,
      breakthroughSummary: patch.breakthroughSummary ?? cur.breakthroughSummary,
      state: patch.state ?? cur.state,
      openedGlossIds: patch.openedGlossIds ? [...new Set(patch.openedGlossIds)].slice(0, MAX_GLOSSES) : cur.openedGlossIds,
      updatedAtIso: new Date(nowMs).toISOString(),
      revisitAfterIso,
    },
  };
}

const isoMs = (iso: string): number => (iso && Number.isFinite(Date.parse(iso)) ? Date.parse(iso) : 0);

/**
 * Timestamp-based last-write-wins merge per topic, unioning openedGlossIds so
 * reading markers from offline devices are never discarded.
 */
export function mergeInterpretiveProgressMaps(
  local: InterpretiveCourseProgressMap,
  remote: InterpretiveCourseProgressMap
): InterpretiveCourseProgressMap {
  const merged: InterpretiveCourseProgressMap = {};
  for (const topicId of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const l = local[topicId];
    const r = remote[topicId];
    if (!l || !r) {
      const only = (l ?? r)!;
      merged[topicId] = { ...only, openedGlossIds: [...only.openedGlossIds] };
      continue;
    }
    const winner = isoMs(r.updatedAtIso) > isoMs(l.updatedAtIso) ? r : l;
    merged[topicId] = {
      ...winner,
      openedGlossIds: [...new Set([...l.openedGlossIds, ...r.openedGlossIds])].slice(0, MAX_GLOSSES),
    };
  }
  return merged;
}

export function sanitizeInterpretiveProgressBundle(
  raw: unknown
): Record<string, InterpretiveCourseProgressMap> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, InterpretiveCourseProgressMap> = {};
  for (const [courseId, courseMap] of Object.entries(raw as Record<string, unknown>)) {
    if (!courseId) continue;
    const clean = sanitizeProgressMap(courseMap);
    if (Object.keys(clean).length > 0) out[courseId] = clean;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function mergeInterpretiveProgressBundles(
  local?: Record<string, InterpretiveCourseProgressMap>,
  remote?: Record<string, InterpretiveCourseProgressMap>
): Record<string, InterpretiveCourseProgressMap> | undefined {
  if (!local && !remote) return undefined;
  const merged: Record<string, InterpretiveCourseProgressMap> = {};
  for (const id of new Set([...Object.keys(local ?? {}), ...Object.keys(remote ?? {})])) {
    merged[id] = mergeInterpretiveProgressMaps(local?.[id] ?? {}, remote?.[id] ?? {});
  }
  return Object.keys(merged).length > 0 ? merged : undefined;
}

export function buildSocraticMirrorPrompt(
  topic: InterpretiveTopicSpec,
  beforeIntuition: string,
  reflectionNote: string
): string {
  return [
    'You are a calm Socratic reading mirror.',
    "Never grade, correct, or lecture. Reflect the learner's own reasoning back with ONE concise probing question.",
    '',
    `Topic: ${topic.title}`,
    `Source: ${topic.passage.sourceCitation}`,
    `Initial intuition: ${beforeIntuition.trim() || '(none written yet)'}`,
    `Current reflection: ${reflectionNote.trim() || '(none written yet)'}`,
  ].join('\n');
}
