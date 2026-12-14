import { supabaseRestFetch } from './supabaseRestPrimitives.ts';

export interface ItemIrtDifficultyRecord {
  readonly courseId: string;
  readonly problemId: string;
  readonly totalAttempts: number;
  readonly passCount: number;
  readonly passRate: number;
  readonly avgDurationMs: number;
  readonly irtDifficultyLogit: number;
}

export interface UserFsrsProfileRecord {
  readonly userId: string;
  readonly targetRetention: number;
  readonly empiricalPassRate: number;
  readonly fittedStabilityScale: number;
  readonly reviewCount: number;
}

export interface StudyGroupScoreRecord {
  readonly groupId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly courseId: string;
  readonly passed7d: number;
  readonly avgMasteryPct: number;
}

export interface MentorMemoryMatch {
  readonly id: string;
  readonly courseId: string;
  readonly topicTag: string;
  readonly summary: string;
  readonly similarity: number;
}

/** Pure 1PL IRT logit difficulty helper (mirrors SQL trigger formula). */
export function computeIrtDifficultyLogit(passCount: number, totalAttempts: number): number {
  const p = Math.max(0.02, Math.min(0.98, (passCount + 1) / (totalAttempts + 2)));
  return Math.max(-4, Math.min(4, Math.log((1 - p) / p)));
}

/** Pure FSRS-6 stability scale helper (mirrors `compute_my_fsrs_profile` RPC). */
export function computeFittedStabilityScale(
  empiricalPassRate: number,
  targetRetention = 0.9
): number {
  return Math.max(0.75, Math.min(1.35, 1 + (empiricalPassRate - targetRetention) * 1.2));
}

/** Fetches cross-user empirical IRT item difficulty stats for a course (public, zero PII). */
export async function fetchCourseIrtDifficulty(
  courseId: string
): Promise<ItemIrtDifficultyRecord[]> {
  const rows = await supabaseRestFetch<Record<string, unknown>[]>({
    path: `item_irt_stats?course_id=eq.${encodeURIComponent(courseId)}&order=irt_difficulty_logit.desc`,
    requireAuth: false,
  });
  return (rows ?? []).map((r) => ({
    courseId: String(r.course_id),
    problemId: String(r.problem_id),
    totalAttempts: Number(r.total_attempts ?? 0),
    passCount: Number(r.pass_count ?? 0),
    passRate: Number(r.pass_rate ?? 0.5),
    avgDurationMs: Number(r.avg_duration_ms ?? 0),
    irtDifficultyLogit: Number(r.irt_difficulty_logit ?? 0),
  }));
}

/** Runs Postgres `compute_my_fsrs_profile` RPC over the caller's full attempt_logs history. */
export async function fitMyFsrsProfile(
  targetRetention = 0.9
): Promise<UserFsrsProfileRecord | null> {
  const row = await supabaseRestFetch<Record<string, unknown>>({
    path: 'rpc/compute_my_fsrs_profile',
    method: 'POST',
    body: { p_target_retention: targetRetention },
  });
  if (!row) return null;
  return {
    userId: String(row.user_id),
    targetRetention: Number(row.target_retention ?? targetRetention),
    empiricalPassRate: Number(row.empirical_pass_rate ?? 0.85),
    fittedStabilityScale: Number(row.fitted_stability_scale ?? 1),
    reviewCount: Number(row.review_count ?? 0),
  };
}

/** Fetches the RLS-protected friend leaderboard for a study group. */
export async function fetchGroupLeaderboard(
  groupId: string
): Promise<StudyGroupScoreRecord[]> {
  const rows = await supabaseRestFetch<Record<string, unknown>[]>({
    path: `study_group_scores?group_id=eq.${encodeURIComponent(groupId)}&order=passed_7d.desc,avg_mastery_pct.desc`,
  });
  return (rows ?? []).map((r) => ({
    groupId: String(r.group_id),
    userId: String(r.user_id),
    displayName: String(r.display_name ?? 'Learner'),
    courseId: String(r.course_id ?? 'microprocessor'),
    passed7d: Number(r.passed_7d ?? 0),
    avgMasteryPct: Number(r.avg_mastery_pct ?? 0),
  }));
}

/** Stores a summarized AI Mentor memory (with optional 768-d pgvector embedding). */
export async function saveMentorMemory(params: {
  readonly userId: string;
  readonly courseId: string;
  readonly topicTag: string;
  readonly summary: string;
  readonly embedding?: readonly number[];
}): Promise<void> {
  await supabaseRestFetch({
    path: 'mentor_memories',
    method: 'POST',
    body: {
      user_id: params.userId,
      course_id: params.courseId,
      topic_tag: params.topicTag,
      summary: params.summary.slice(0, 1200),
      ...(params.embedding && params.embedding.length === 768
        ? { embedding: `[${params.embedding.join(',')}]` }
        : {}),
    },
  });
}

/** Queries pgvector `match_mentor_memories` RPC for top-K relevant past misconceptions. */
export async function searchMentorMemories(
  queryEmbedding: readonly number[],
  courseId?: string,
  matchCount = 5
): Promise<MentorMemoryMatch[]> {
  if (queryEmbedding.length !== 768) return [];
  const rows = await supabaseRestFetch<Record<string, unknown>[]>({
    path: 'rpc/match_mentor_memories',
    method: 'POST',
    body: {
      query_embedding: `[${queryEmbedding.join(',')}]`,
      match_course_id: courseId ?? null,
      match_count: matchCount,
    },
  });
  return (rows ?? []).map((r) => ({
    id: String(r.id),
    courseId: String(r.course_id),
    topicTag: String(r.topic_tag),
    summary: String(r.summary),
    similarity: Number(r.similarity ?? 0),
  }));
}
