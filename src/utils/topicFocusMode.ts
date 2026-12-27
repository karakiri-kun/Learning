export type ActiveTopicMode = 'lesson' | 'problem';

export interface TopicSessionMemory {
  readonly visitedLessonKeys: readonly string[];
  readonly lastLessonChapterByKey: Readonly<Record<string, string>>;
  readonly seenLessonRevisionByKey: Readonly<Record<string, number>>;
}

export const TOPIC_SESSION_MEMORY_KEY = 'rbw.topicSessionMemory.v1';

const MAX_TRACKED_TOPICS = 200;

export function buildTopicMemoryKey(courseId: string, topicId: string | number): string {
  return `${courseId}:${topicId}`;
}

export function createEmptyTopicSessionMemory(): TopicSessionMemory {
  return {
    visitedLessonKeys: [],
    lastLessonChapterByKey: {},
    seenLessonRevisionByKey: {},
  };
}

function sanitizeVisitedKeys(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.length > 0 && !seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }
  return result.length > MAX_TRACKED_TOPICS
    ? result.slice(result.length - MAX_TRACKED_TOPICS)
    : result;
}

function sanitizeChapterMap(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (key.length > 0 && typeof value === 'string' && value.length > 0) {
      entries.push([key, value]);
    }
  }
  const capped =
    entries.length > MAX_TRACKED_TOPICS
      ? entries.slice(entries.length - MAX_TRACKED_TOPICS)
      : entries;
  return Object.fromEntries(capped);
}

function sanitizeRevisionMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries: Array<[string, number]> = [];
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (key.length > 0 && typeof value === 'number' && Number.isInteger(value) && value > 0) {
      entries.push([key, value]);
    }
  }
  const capped =
    entries.length > MAX_TRACKED_TOPICS
      ? entries.slice(entries.length - MAX_TRACKED_TOPICS)
      : entries;
  return Object.fromEntries(capped);
}

export function loadTopicSessionMemory(): TopicSessionMemory {
  if (typeof window === 'undefined') {
    return createEmptyTopicSessionMemory();
  }
  try {
    const raw = window.localStorage.getItem(TOPIC_SESSION_MEMORY_KEY);
    if (!raw) return createEmptyTopicSessionMemory();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return createEmptyTopicSessionMemory();
    }
    const record = parsed as Record<string, unknown>;
    return {
      visitedLessonKeys: sanitizeVisitedKeys(record.visitedLessonKeys),
      lastLessonChapterByKey: sanitizeChapterMap(record.lastLessonChapterByKey),
      seenLessonRevisionByKey: sanitizeRevisionMap(record.seenLessonRevisionByKey),
    };
  } catch {
    return createEmptyTopicSessionMemory();
  }
}

export function saveTopicSessionMemory(memory: TopicSessionMemory): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOPIC_SESSION_MEMORY_KEY, JSON.stringify(memory));
  } catch {
    // Ignore storage quota or security errors.
  }
}

export function markTopicLessonVisited(
  memory: TopicSessionMemory,
  topicKey: string,
): TopicSessionMemory {
  if (!topicKey || memory.visitedLessonKeys.includes(topicKey)) {
    return memory;
  }
  const nextKeys = [...memory.visitedLessonKeys, topicKey];
  const cappedKeys =
    nextKeys.length > MAX_TRACKED_TOPICS
      ? nextKeys.slice(nextKeys.length - MAX_TRACKED_TOPICS)
      : nextKeys;
  return {
    visitedLessonKeys: cappedKeys,
    lastLessonChapterByKey: memory.lastLessonChapterByKey,
    seenLessonRevisionByKey: memory.seenLessonRevisionByKey,
  };
}

export function markTopicLessonSeenRevision(
  memory: TopicSessionMemory,
  topicKey: string,
  revision: number,
): TopicSessionMemory {
  if (!topicKey) return memory;
  const visitedMemory = markTopicLessonVisited(memory, topicKey);
  if (!Number.isInteger(revision) || revision <= 0) {
    return visitedMemory;
  }
  if (visitedMemory.seenLessonRevisionByKey[topicKey] === revision) {
    return visitedMemory;
  }
  const entries = Object.entries(visitedMemory.seenLessonRevisionByKey).filter(
    ([key]) => key !== topicKey,
  );
  entries.push([topicKey, revision]);
  const cappedEntries =
    entries.length > MAX_TRACKED_TOPICS
      ? entries.slice(entries.length - MAX_TRACKED_TOPICS)
      : entries;
  return {
    visitedLessonKeys: visitedMemory.visitedLessonKeys,
    lastLessonChapterByKey: visitedMemory.lastLessonChapterByKey,
    seenLessonRevisionByKey: Object.fromEntries(cappedEntries),
  };
}

export function isTopicLessonUpdated(args: {
  topicKey: string;
  completedCount: number;
  currentRevision: number;
  memory: TopicSessionMemory;
}): boolean {
  if (args.currentRevision <= 0) return false;
  const isReturningLearner =
    args.completedCount > 0 || args.memory.visitedLessonKeys.includes(args.topicKey);
  if (!isReturningLearner) return false;
  return (args.memory.seenLessonRevisionByKey[args.topicKey] ?? 0) < args.currentRevision;
}

export function setTopicLessonChapter(
  memory: TopicSessionMemory,
  topicKey: string,
  chapterId: string,
): TopicSessionMemory {
  if (!topicKey || !chapterId) return memory;
  if (memory.lastLessonChapterByKey[topicKey] === chapterId) {
    return memory;
  }
  const entries = Object.entries(memory.lastLessonChapterByKey).filter(
    ([key]) => key !== topicKey,
  );
  entries.push([topicKey, chapterId]);
  const cappedEntries =
    entries.length > MAX_TRACKED_TOPICS
      ? entries.slice(entries.length - MAX_TRACKED_TOPICS)
      : entries;
  return {
    visitedLessonKeys: memory.visitedLessonKeys,
    lastLessonChapterByKey: Object.fromEntries(cappedEntries),
    seenLessonRevisionByKey: memory.seenLessonRevisionByKey,
  };
}

export function resolveDefaultTopicEntryMode(args: {
  topicKey: string;
  completedCount: number;
  memory: TopicSessionMemory;
}): ActiveTopicMode {
  if (args.completedCount > 0 || args.memory.visitedLessonKeys.includes(args.topicKey)) {
    return 'problem';
  }
  return 'lesson';
}
