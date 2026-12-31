import { ensureFreshSupabaseSession, resolveSupabaseEnvConfig } from './supabaseRestPrimitives.ts';

export interface ItemIrtStat {
  readonly courseId: string;
  readonly problemId: string;
  readonly totalAttempts: number;
  readonly passCount: number;
  readonly passRate: number;
  readonly irtDifficultyLogit: number;
}
export interface IrtDifficultyBadge {
  readonly label: 'Accessible' | 'Moderate' | 'Challenging';
  readonly tone: 'emerald' | 'amber' | 'rose';
  readonly detail: string;
}
export interface StudyGroupRecord {
  readonly id: string;
  readonly name: string;
  readonly inviteCode: string;
  readonly courseId: string;
  readonly createdBy: string;
  readonly createdAt: string;
}
export interface StudyGroupMemberRecord {
  readonly groupId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly role: 'owner' | 'member';
  readonly joinedAt: string;
}
export interface StudyGroupScoreRecord {
  readonly groupId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly courseId: string;
  readonly passed7d: number;
  readonly avgMasteryPct: number;
  readonly updatedAt: string;
}
export interface StudyGroupLeaderboard {
  readonly members: readonly StudyGroupMemberRecord[];
  readonly scores: readonly StudyGroupScoreRecord[];
}

const IRT_CACHE_TTL_MS = 5 * 60 * 1000;
const MIN_IRT_SAMPLE_SIZE = 10;
const courseIrtCache = new Map<string, { expiresAtMs: number; stats: Record<string, ItemIrtStat> }>();

export function clearCourseIrtStatsCache(): void {
  courseIrtCache.clear();
}

export function formatIrtDifficultyBadge(stat: ItemIrtStat | undefined): IrtDifficultyBadge | null {
  if (!stat || !Number.isFinite(stat.totalAttempts) || stat.totalAttempts < MIN_IRT_SAMPLE_SIZE) {
    return null;
  }
  const rate = Math.max(0, Math.min(1, Number.isFinite(stat.passRate) ? stat.passRate : 0));
  const detail = `${Math.round(rate * 100)}% first-try pass · ${Math.round(stat.totalAttempts)} learners`;
  if (rate >= 0.75) return { label: 'Accessible', tone: 'emerald', detail };
  if (rate >= 0.45) return { label: 'Moderate', tone: 'amber', detail };
  return { label: 'Challenging', tone: 'rose', detail };
}

export async function fetchCourseIrtStats(
  courseId: string,
  fetchImpl: typeof fetch = fetch
): Promise<Record<string, ItemIrtStat>> {
  const normalizedCourse = courseId.trim();
  if (!normalizedCourse) return {};
  const cached = courseIrtCache.get(normalizedCourse);
  if (cached && cached.expiresAtMs > Date.now()) return cached.stats;
  const cfg = resolveSupabaseEnvConfig();
  if (!cfg) return {};

  try {
    const query = `course_id=eq.${encodeURIComponent(normalizedCourse)}&select=course_id,problem_id,total_attempts,pass_count,pass_rate,irt_difficulty_logit`;
    const res = await fetchImpl(`${cfg.url}/rest/v1/item_irt_stats?${query}`, {
      method: 'GET',
      headers: { apikey: cfg.anonKey, Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return {};
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(rows)) return {};
    const stats: Record<string, ItemIrtStat> = {};
    for (const row of rows) {
      const problemId = typeof row?.problem_id === 'string' ? row.problem_id : '';
      if (!problemId) continue;
      stats[problemId] = {
        courseId: typeof row.course_id === 'string' ? row.course_id : normalizedCourse,
        problemId,
        totalAttempts: Number(row.total_attempts ?? 0),
        passCount: Number(row.pass_count ?? 0),
        passRate: Number(row.pass_rate ?? 0),
        irtDifficultyLogit: Number(row.irt_difficulty_logit ?? 0),
      };
    }
    courseIrtCache.set(normalizedCourse, { expiresAtMs: Date.now() + IRT_CACHE_TTL_MS, stats });
    return stats;
  } catch {
    return {};
  }
}

async function authedSupabaseJson<T>(
  path: string,
  method: 'GET' | 'POST' = 'GET',
  body?: unknown,
  fetchImpl: typeof fetch = fetch
): Promise<T> {
  const cfg = resolveSupabaseEnvConfig();
  if (!cfg) throw new Error('Cloud sync is not configured.');
  const session = await ensureFreshSupabaseSession(120_000, fetchImpl);
  if (!session?.accessToken) throw new Error('Please sign in to use Study Groups.');

  const headers: Record<string, string> = {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${session.accessToken}`,
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
  };
  const res = await fetchImpl(`${cfg.url}/rest/v1/${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { message?: string };
      if (errBody?.message) detail = errBody.message;
    } catch {
      // Keep status detail
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

type RawGroup = { id: string; name: string; invite_code: string; course_id: string; created_by: string; created_at: string };
const mapGroup = (r: RawGroup): StudyGroupRecord => ({
  id: r.id,
  name: r.name,
  inviteCode: r.invite_code,
  courseId: r.course_id,
  createdBy: r.created_by,
  createdAt: r.created_at,
});

export async function listMyStudyGroups(fetchImpl: typeof fetch = fetch): Promise<readonly StudyGroupRecord[]> {
  const rows = await authedSupabaseJson<RawGroup[]>(
    'study_groups?select=id,name,invite_code,course_id,created_by,created_at&order=created_at.desc',
    'GET',
    undefined,
    fetchImpl
  );
  return Array.isArray(rows) ? rows.map(mapGroup) : [];
}

export async function createStudyGroup(
  params: { readonly name: string; readonly courseId: string; readonly displayName?: string },
  fetchImpl: typeof fetch = fetch
): Promise<StudyGroupRecord> {
  const raw = await authedSupabaseJson<RawGroup | RawGroup[]>(
    'rpc/create_study_group',
    'POST',
    {
      p_name: params.name.trim(),
      p_course_id: params.courseId.trim() || 'microprocessor',
      p_display_name: params.displayName?.trim() || 'Learner',
    },
    fetchImpl
  );
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (!row?.id) throw new Error('Could not create study group.');
  return mapGroup(row);
}

export async function joinStudyGroup(
  params: { readonly inviteCode: string; readonly displayName?: string },
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  const groupId = await authedSupabaseJson<string>(
    'rpc/join_study_group',
    'POST',
    { p_invite_code: params.inviteCode.trim(), p_display_name: params.displayName?.trim() || 'Learner' },
    fetchImpl
  );
  if (typeof groupId !== 'string' || !groupId) throw new Error('Invalid study group invite code.');
  return groupId;
}

export async function fetchStudyGroupLeaderboard(
  groupId: string,
  fetchImpl: typeof fetch = fetch
): Promise<StudyGroupLeaderboard> {
  const encodedId = encodeURIComponent(groupId);
  const [memberRows, scoreRows] = await Promise.all([
    authedSupabaseJson<Array<Record<string, unknown>>>(`study_group_members?group_id=eq.${encodedId}&select=group_id,user_id,display_name,role,joined_at&order=joined_at.asc`, 'GET', undefined, fetchImpl),
    authedSupabaseJson<Array<Record<string, unknown>>>(`study_group_scores?group_id=eq.${encodedId}&select=group_id,user_id,display_name,course_id,passed_7d,avg_mastery_pct,updated_at&order=avg_mastery_pct.desc,passed_7d.desc`, 'GET', undefined, fetchImpl),
  ]);
  const mapMember = (m: Record<string, unknown>): StudyGroupMemberRecord => ({
    groupId: String(m.group_id ?? groupId), userId: String(m.user_id ?? ''),
    displayName: String(m.display_name ?? 'Learner'), role: m.role === 'owner' ? 'owner' : 'member',
    joinedAt: String(m.joined_at ?? ''),
  });
  const mapScore = (s: Record<string, unknown>): StudyGroupScoreRecord => ({
    groupId: String(s.group_id ?? groupId), userId: String(s.user_id ?? ''),
    displayName: String(s.display_name ?? 'Learner'), courseId: String(s.course_id ?? ''),
    passed7d: Number(s.passed_7d ?? 0), avgMasteryPct: Number(s.avg_mastery_pct ?? 0),
    updatedAt: String(s.updated_at ?? ''),
  });
  return {
    members: Array.isArray(memberRows) ? memberRows.map(mapMember) : [],
    scores: Array.isArray(scoreRows) ? scoreRows.map(mapScore) : [],
  };
}
