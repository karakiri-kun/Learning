/**
 * Hybrid Cross-Session Long-Term Semantic Mentor Memory (`rbw.mentorMemories.v1`).
 * Offline BM25 local store (capped at 100) + optional Supabase `pgvector` sync via Ollama embeddings.
 */

import { loadLocalAiConfig } from '../ai/localLlmClient.ts';
import { readSupabaseSession, resolveSupabaseEnvConfig, supabaseRestFetch } from '../storage/supabaseRestPrimitives.ts';

export const MENTOR_MEMORIES_STORAGE_KEY = 'rbw.mentorMemories.v1';
export const MAX_MENTOR_MEMORIES = 100;

const EXPECTED_EMBEDDING_DIM = 768;
const EMBEDDING_TIMEOUT_MS = 2_500;
const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'have', 'when', 'what',
  'how', 'why', 'are', 'was', 'were', 'not', 'but', 'can', 'you', 'use', 'using', 'about',
]);

export interface MentorMemoryEntry {
  readonly id: string;
  readonly courseId: string;
  readonly topicTag: string;
  readonly summary: string;
  readonly createdAt: number;
  readonly pinned?: boolean;
}

function sanitizeMemoryEntry(raw: unknown): MentorMemoryEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 80) : '';
  const summary = typeof obj.summary === 'string' ? obj.summary.trim().slice(0, 240) : '';
  if (!id || summary.length < 4) return null;
  const courseId = typeof obj.courseId === 'string' && obj.courseId.trim() ? obj.courseId.trim().slice(0, 40) : 'general';
  const topicTag = typeof obj.topicTag === 'string' && obj.topicTag.trim() ? obj.topicTag.trim().slice(0, 48) : 'general';
  const createdAt = typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? Math.round(obj.createdAt) : Date.now();
  return { id, courseId, topicTag, summary, createdAt, ...(obj.pinned === true ? { pinned: true } : {}) };
}

function enforceMemoryCap(entries: MentorMemoryEntry[]): MentorMemoryEntry[] {
  if (entries.length <= MAX_MENTOR_MEMORIES) return entries;
  const pinned = entries.filter((e) => e.pinned);
  const unpinned = entries.filter((e) => !e.pinned).sort((a, b) => b.createdAt - a.createdAt);
  const keepUnpinned = Math.max(0, MAX_MENTOR_MEMORIES - pinned.length);
  return [...pinned.slice(0, MAX_MENTOR_MEMORIES), ...unpinned.slice(0, keepUnpinned)].sort(
    (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.createdAt - a.createdAt
  );
}

function writeMentorMemories(entries: readonly MentorMemoryEntry[]): MentorMemoryEntry[] {
  const capped = enforceMemoryCap([...entries]);
  if (typeof window !== 'undefined') {
    try { window.localStorage.setItem(MENTOR_MEMORIES_STORAGE_KEY, JSON.stringify(capped)); } catch { /* ignore quota */ }
  }
  return capped;
}

export function loadMentorMemories(): MentorMemoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MENTOR_MEMORIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return enforceMemoryCap(parsed.map(sanitizeMemoryEntry).filter((e): e is MentorMemoryEntry => e !== null));
  } catch {
    return [];
  }
}

export function distillMentorInsight(rawText: string, maxChars = 160): string {
  const cleaned = rawText.replace(/```[\s\S]*?```/g, ' ').replace(/[#>*`]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const match = cleaned.match(/^[^.!?]+[.!?]/);
  const candidate = (match ? match[0] : cleaned).trim();
  return candidate.length <= maxChars ? candidate : `${candidate.slice(0, maxChars - 1).trimEnd()}…`;
}

export function saveMentorMemory(input: {
  readonly courseId: string;
  readonly topicTag?: string;
  readonly summary: string;
  readonly pinned?: boolean;
  readonly nowMs?: number;
}): MentorMemoryEntry {
  const summary = input.summary.trim().slice(0, 240);
  const courseId = input.courseId.trim().slice(0, 40) || 'general';
  const topicTag = input.topicTag?.trim().slice(0, 48) || 'general';
  const createdAt = input.nowMs ?? Date.now();
  const existing = loadMentorMemories();
  const norm = summary.toLowerCase();
  const dup = existing.find((e) => e.courseId === courseId && e.summary.toLowerCase() === norm);
  if (dup) {
    const updated: MentorMemoryEntry = { ...dup, topicTag, createdAt, ...(input.pinned !== undefined ? { pinned: input.pinned } : {}) };
    writeMentorMemories([updated, ...existing.filter((e) => e.id !== dup.id)]);
    return updated;
  }
  const entry: MentorMemoryEntry = {
    id: `mem-${createdAt}-${Math.random().toString(36).slice(2, 7)}`,
    courseId,
    topicTag,
    summary,
    createdAt,
    ...(input.pinned ? { pinned: true } : {}),
  };
  writeMentorMemories([entry, ...existing]);
  return entry;
}

export function togglePinMentorMemory(id: string): MentorMemoryEntry[] {
  return writeMentorMemories(loadMentorMemories().map((e) => (e.id === id ? { ...e, pinned: !e.pinned } : e)));
}

export function deleteMentorMemory(id: string): MentorMemoryEntry[] {
  return writeMentorMemories(loadMentorMemories().filter((e) => e.id !== id));
}

function tokenize(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9_+-]+/g, ' ').split(/\s+/).filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

export function retrieveRelevantMemories(
  query: string,
  courseId?: string,
  limit = 4,
  memories?: readonly MentorMemoryEntry[]
): MentorMemoryEntry[] {
  const corpus = memories ?? loadMentorMemories();
  if (corpus.length === 0 || limit <= 0) return [];
  const qTokens = [...new Set(tokenize(query))];
  const normCourse = courseId?.trim().toLowerCase();

  if (qTokens.length === 0) {
    return [...corpus]
      .filter((m) => !normCourse || m.courseId.toLowerCase() === normCourse)
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.createdAt - a.createdAt)
      .slice(0, limit);
  }

  const docs = corpus.map((entry) => ({ entry, tokens: tokenize(`${entry.topicTag} ${entry.summary} ${entry.courseId}`) }));
  const avgDl = docs.reduce((s, d) => s + d.tokens.length, 0) / Math.max(1, docs.length);
  const k1 = 1.2;
  const b = 0.75;
  const n = docs.length;
  const df = new Map<string, number>();
  for (const tok of qTokens) df.set(tok, docs.filter((d) => d.tokens.includes(tok)).length);

  const scored: Array<{ entry: MentorMemoryEntry; score: number }> = [];
  for (const d of docs) {
    const dl = Math.max(1, d.tokens.length);
    let bm25 = 0;
    for (const tok of qTokens) {
      let tf = 0;
      for (const t of d.tokens) if (t === tok) tf += 1;
      if (tf === 0) continue;
      const docFreq = df.get(tok) ?? 0;
      const idf = Math.log(1 + (n - docFreq + 0.5) / (docFreq + 0.5));
      bm25 += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (dl / Math.max(1, avgDl)))));
    }
    if (bm25 <= 0) continue;
    const boost = (normCourse && d.entry.courseId.toLowerCase() === normCourse ? 0.35 : 0) + (d.entry.pinned ? 0.15 : 0);
    scored.push({ entry: d.entry, score: bm25 + boost });
  }

  scored.sort((a, b) => b.score - a.score || b.entry.createdAt - a.entry.createdAt);
  return scored.slice(0, limit).map((s) => s.entry);
}

function resolveOllamaEmbeddingsUrl(baseUrl?: string): string | null {
  try {
    const parsed = new URL((baseUrl ?? loadLocalAiConfig().baseUrl).trim().replace(/\/+$/, ''));
    const h = parsed.hostname.toLowerCase();
    return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]' ? `${parsed.origin}/api/embeddings` : null;
  } catch {
    return null;
  }
}

export async function requestLocalOllamaEmbedding(
  text: string,
  options?: { baseUrl?: string; model?: string; fetchImpl?: typeof fetch }
): Promise<number[] | null> {
  const endpoint = resolveOllamaEmbeddingsUrl(options?.baseUrl);
  if (!endpoint || !text.trim()) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EMBEDDING_TIMEOUT_MS);
  try {
    const res = await (options?.fetchImpl ?? fetch)(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ model: options?.model ?? 'nomic-embed-text', prompt: text.slice(0, 1000) }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { embedding?: unknown };
    if (!Array.isArray(data?.embedding) || data.embedding.length !== EXPECTED_EMBEDDING_DIM) return null;
    return data.embedding.every((v) => typeof v === 'number' && Number.isFinite(v)) ? (data.embedding as number[]) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCloudMentorMemories(params: {
  readonly query: string;
  readonly courseId?: string;
  readonly limit?: number;
  readonly fetchImpl?: typeof fetch;
}): Promise<MentorMemoryEntry[]> {
  if (!resolveSupabaseEnvConfig() || !readSupabaseSession()?.accessToken) return [];
  const embedding = await requestLocalOllamaEmbedding(params.query, { fetchImpl: params.fetchImpl });
  if (!embedding) return [];
  try {
    const rows = await supabaseRestFetch<Array<{ id: string; course_id: string; topic_tag: string; summary: string }>>({
      path: 'rpc/match_mentor_memories',
      method: 'POST',
      body: { query_embedding: embedding, match_course_id: params.courseId ?? null, match_count: params.limit ?? 4 },
      fetchImpl: params.fetchImpl,
    });
    if (!Array.isArray(rows)) return [];
    const now = Date.now();
    return rows
      .filter((r) => typeof r?.summary === 'string' && r.summary.trim().length >= 4)
      .map((r) => ({ id: r.id, courseId: r.course_id || params.courseId || 'general', topicTag: r.topic_tag || 'general', summary: r.summary.trim().slice(0, 240), createdAt: now }));
  } catch { return []; }
}

export async function saveCloudMentorMemory(entry: MentorMemoryEntry, fetchImpl?: typeof fetch): Promise<boolean> {
  const session = readSupabaseSession();
  if (!resolveSupabaseEnvConfig() || !session?.accessToken) return false;
  const embedding = await requestLocalOllamaEmbedding(`${entry.topicTag}: ${entry.summary}`, { fetchImpl });
  if (!embedding) return false;
  try {
    await supabaseRestFetch({
      path: 'mentor_memories',
      method: 'POST',
      prefer: 'return=minimal',
      body: { user_id: session.user.uid, course_id: entry.courseId, topic_tag: entry.topicTag, summary: entry.summary, embedding },
      fetchImpl,
    });
    return true;
  } catch { return false; }
}

export async function retrieveHybridMentorMemories(query: string, courseId?: string, limit = 3): Promise<MentorMemoryEntry[]> {
  const local = retrieveRelevantMemories(query, courseId, limit);
  const cloud = await fetchCloudMentorMemories({ query, courseId, limit }).catch(() => []);
  if (cloud.length === 0) return local;
  const seen = new Set<string>();
  return [...cloud, ...local].filter((item) => {
    const key = item.summary.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, limit);
}
