import type { CloudPersistenceAdapter } from './cloudPersistenceAdapter.ts';
import {
  acknowledgeOutboxKeys,
  listDirtyOutboxKeys,
  loadLocalFirstRecord,
} from './localFirstOutboxDb.ts';
import {
  consumeSupabaseOAuthHash,
  prepareSupabaseGoogleOAuthPkceUrl,
  readRawSupabaseSession,
  readSupabaseSession,
  refreshSupabaseSession,
  resolveSupabaseEnvConfig,
  supabaseRestFetch,
  writeSupabaseSession,
} from './supabaseRestPrimitives.ts';
import {
  sanitizeWorkbenchCloudPayload,
  type CloudCodeDraftRecord,
  type CloudCourseProgressRecord,
  type CloudCustomProblemRecord,
  type CloudProblemAttemptInput,
  type CloudProblemAttemptRecord,
  type CloudUserInfo,
  type CloudWorkbenchPayload,
} from '../cloudSyncMerge.ts';
import type { CompactFsrsCard, FsrsDeck } from '../../types/fsrs.ts';
import type { ConceptBktRecord, CramBktStore } from '../math/cramBktMastery.ts';
import { sanitizeFocusAudioPresets } from '../focusAudioYoutube.ts';
import { isGovernanceCloudWritesPaused } from '../governance/governanceFlagRuntime.ts';
import {
  backfillLegacyLocalStoresToOutbox,
  hydrateLocalStoresFromSupabase,
} from './supabaseLocalBackfill.ts';

const authListeners = new Set<(user: CloudUserInfo | null) => void>();

function notifyAuthListeners(user: CloudUserInfo | null): void {
  for (const cb of authListeners) cb(user);
}

/** Pure helper: converts an FSRS deck into normalized `fsrs_cards` upsert rows. */
export function buildFsrsCardRows(uid: string, deck?: FsrsDeck): Record<string, unknown>[] {
  if (!deck) return [];
  return Object.entries(deck).map(([cardKey, card]: [string, CompactFsrsCard]) => ({
    user_id: uid,
    card_key: cardKey,
    course_id: cardKey.split(':')[0] || 'rust',
    stability: card.s,
    difficulty: card.d,
    due_ms: card.due,
    last_review_ms: card.last,
    reps: card.r,
    lapses: card.l,
    state: card.st,
    updated_at: new Date().toISOString(),
  }));
}

/** Pure helper: converts a Cram BKT store into normalized `cram_bkt_concepts` upsert rows. */
export function buildCramBktRows(uid: string, store?: CramBktStore): Record<string, unknown>[] {
  if (!store?.byConceptId) return [];
  return Object.entries(store.byConceptId).map(([conceptId, rec]: [string, ConceptBktRecord]) => ({
    user_id: uid,
    concept_id: conceptId,
    stage_id: rec.stageId,
    p_mastery: rec.pMastery,
    attempts: rec.attempts,
    consecutive_correct: rec.streak,
    tier: rec.pMastery >= 0.78 ? 3 : rec.pMastery >= 0.55 ? 2 : 1,
    taught: rec.taught,
    last_practiced_ms: rec.lastPracticedAt,
    calibration_json: {
      correctCount: rec.correctCount,
      consecutiveMisses: rec.consecutiveMisses,
      needsReTeach: rec.needsReTeach,
      nextSeedCounter: rec.nextSeedCounter,
    },
    updated_at: new Date().toISOString(),
  }));
}

async function flushDirtyLocalFirstOutbox(uid: string): Promise<void> {
  const dirty = listDirtyOutboxKeys();
  if (dirty.length === 0) return;

  const acked: string[] = [];
  for (const entry of dirty) {
    const payload = await loadLocalFirstRecord<Record<string, unknown>>(
      entry.namespace,
      entry.recordKey
    );
    if (!payload) {
      acked.push(entry.dirtyKey);
      continue;
    }
    if (entry.namespace === 'scratch') {
      await supabaseRestFetch({
        path: 'scratch_sheets?on_conflict=user_id,sheet_key',
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          user_id: uid,
          sheet_key: entry.recordKey,
          calc_text: String(payload.calcText ?? ''),
          notes_text: String(payload.notesText ?? ''),
          updated_at: new Date(entry.updatedAt).toISOString(),
        },
      });
      acked.push(entry.dirtyKey);
    } else if (entry.namespace === 'cramSchedules') {
      await supabaseRestFetch({
        path: 'cram_schedules?on_conflict=user_id,schedule_key',
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          user_id: uid,
          schedule_key: entry.recordKey,
          schedule_json: payload,
          updated_at: new Date(entry.updatedAt).toISOString(),
        },
      });
      acked.push(entry.dirtyKey);
    } else if (entry.namespace === 'mockHistory') {
      await supabaseRestFetch({
        path: 'mock_exam_runs?on_conflict=id',
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          id: String(payload.id ?? entry.recordKey),
          user_id: uid,
          course_id: String(payload.courseId ?? 'probability'),
          exam_size: Number(payload.examSize ?? 6),
          passed: Number(payload.passed ?? 0),
          total: Number(payload.total ?? 0),
          score_pct: Number(payload.scorePct ?? 0),
          weak_module_ids: Array.isArray(payload.weakModuleIds) ? payload.weakModuleIds : [],
          missed_item_ids: Array.isArray(payload.missedItemIds) ? payload.missedItemIds : [],
          skipped_item_ids: Array.isArray(payload.skippedItemIds) ? payload.skippedItemIds : [],
          finished_at: new Date(Number(payload.finishedAt ?? entry.updatedAt)).toISOString(),
        },
      });
      acked.push(entry.dirtyKey);
    } else if (entry.namespace === 'fsrsDeck') {
      acked.push(entry.dirtyKey);
    }
  }
  acknowledgeOutboxKeys(acked);
}

export const supabaseCloudAdapter: CloudPersistenceAdapter = {
  provider: 'supabase',

  subscribeToCloudAuth(callback) {
    authListeners.add(callback);
    const active = readSupabaseSession();
    if (active) {
      callback(active.user);
      if (active.expiresAtMs <= Date.now() + 120_000) {
        void refreshSupabaseSession().then((r) => {
          if (r) notifyAuthListeners(r.user);
        });
      }
    } else {
      const raw = readRawSupabaseSession();
      if (raw?.refreshToken) {
        void refreshSupabaseSession().then((refreshed) =>
          notifyAuthListeners(refreshed?.user ?? null)
        );
      } else {
        callback(null);
      }
    }
    void consumeSupabaseOAuthHash().then((session) => {
      if (session) notifyAuthListeners(session.user);
    });
    return () => {
      authListeners.delete(callback);
    };
  },

  async signInWithGoogleAccount() {
    const cfg = resolveSupabaseEnvConfig();
    if (!cfg || typeof window === 'undefined') {
      throw new Error('Supabase Google OAuth requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    }
    const authUrl = await prepareSupabaseGoogleOAuthPkceUrl({
      supabaseUrl: cfg.url,
      redirectTo: window.location.origin + window.location.pathname,
      includeCalendarScope: false,
    });
    window.location.assign(authUrl);
    return new Promise<CloudUserInfo>(() => {});
  },

  async signOutCloudAccount() {
    writeSupabaseSession(null);
    notifyAuthListeners(null);
  },

  async ensureUserProfileDoc(user) {
    if (isGovernanceCloudWritesPaused()) return;
    await supabaseRestFetch({
      path: 'user_profiles?on_conflict=id',
      method: 'POST',
      prefer: 'resolution=merge-duplicates',
      body: {
        id: user.uid,
        email: user.email,
        display_name: user.displayName,
        photo_url: user.photoUrl,
        updated_at: new Date().toISOString(),
      },
    });
  },

  async loadCloudWorkbenchState(uid) {
    const [snapshots, fsrsRows, bktRows] = await Promise.all([
      supabaseRestFetch<Record<string, unknown>[]>({
        path: `workbench_snapshots?user_id=eq.${encodeURIComponent(uid)}&limit=1`,
      }),
      supabaseRestFetch<Record<string, unknown>[]>({
        path: `fsrs_cards?user_id=eq.${encodeURIComponent(uid)}`,
      }),
      supabaseRestFetch<Record<string, unknown>[]>({
        path: `cram_bkt_concepts?user_id=eq.${encodeURIComponent(uid)}`,
      }),
    ]);
    const snap = snapshots?.[0];
    await hydrateLocalStoresFromSupabase(uid);
    if (!snap) {
      backfillLegacyLocalStoresToOutbox();
      return null;
    }

    const fsrsDeck: FsrsDeck = {};
    for (const r of fsrsRows ?? []) {
      fsrsDeck[String(r.card_key)] = {
        s: Number(r.stability),
        d: Number(r.difficulty),
        due: Number(r.due_ms),
        last: Number(r.last_review_ms),
        r: Number(r.reps),
        l: Number(r.lapses),
        st: Number(r.state) as CompactFsrsCard['st'],
      };
    }

    const byConceptId: Record<string, ConceptBktRecord> = {};
    for (const r of bktRows ?? []) {
      const meta = (r.calibration_json as Record<string, unknown> | null) ?? {};
      byConceptId[String(r.concept_id)] = {
        conceptId: String(r.concept_id),
        stageId: String(r.stage_id),
        pMastery: Number(r.p_mastery),
        attempts: Number(r.attempts),
        correctCount: Number(meta.correctCount ?? r.consecutive_correct ?? 0),
        consecutiveMisses: Number(meta.consecutiveMisses ?? 0),
        streak: Number(r.consecutive_correct ?? 0),
        taught: Boolean(r.taught),
        needsReTeach: Boolean(meta.needsReTeach ?? false),
        nextSeedCounter: Number(meta.nextSeedCounter ?? Number(r.attempts ?? 0)),
        lastPracticedAt: Number(r.last_practiced_ms),
      };
    }

    return {
      schemaVersion: Number(snap.schema_version ?? 3),
      activeCourseId: snap.active_course_id as CloudWorkbenchPayload['activeCourseId'],
      activeLessonId: Number(snap.active_lesson_id ?? 1),
      completedLessons: (snap.completed_lessons as number[]) ?? [],
      completedTaskIds: (snap.completed_task_ids as string[]) ?? [],
      staleTaskIds: (snap.stale_task_ids as string[]) ?? [],
      deletedCustomProblemIds: (snap.deleted_custom_problem_ids as string[]) ?? [],
      masteryStats: snap.mastery_stats as CloudWorkbenchPayload['masteryStats'],
      campFrontier: snap.camp_frontier as CloudWorkbenchPayload['campFrontier'],
      plannerState: snap.planner_state as CloudWorkbenchPayload['plannerState'],
      mathProgress: snap.math_progress as CloudWorkbenchPayload['mathProgress'],
      fsrsDeck: Object.keys(fsrsDeck).length > 0 ? fsrsDeck : undefined,
      cramBkt: Object.keys(byConceptId).length > 0 ? { version: 1, byConceptId } : undefined,
      focusAudioPresets: sanitizeFocusAudioPresets(snap.focus_audio_presets),
    };
  },

  async saveCloudWorkbenchState(user, payload) {
    if (isGovernanceCloudWritesPaused()) return;
    const clean = sanitizeWorkbenchCloudPayload(payload);
    const nowIso = new Date().toISOString();

    await supabaseRestFetch({
      path: 'workbench_snapshots?on_conflict=user_id',
      method: 'POST',
      prefer: 'resolution=merge-duplicates',
      body: {
        user_id: user.uid,
        schema_version: clean.schemaVersion,
        active_course_id: clean.activeCourseId ?? 'rust',
        active_lesson_id: clean.activeLessonId,
        completed_lessons: clean.completedLessons,
        completed_task_ids: clean.completedTaskIds,
        stale_task_ids: clean.staleTaskIds,
        deleted_custom_problem_ids: clean.deletedCustomProblemIds ?? [],
        mastery_stats: clean.masteryStats,
        camp_frontier: clean.campFrontier ?? null,
        planner_state: clean.plannerState ?? null,
        math_progress: clean.mathProgress ?? {},
        focus_audio_presets: clean.focusAudioPresets ?? [],
        updated_at: nowIso,
      },
    });

    const fsrsRows = buildFsrsCardRows(user.uid, clean.fsrsDeck);
    if (fsrsRows.length > 0) {
      await supabaseRestFetch({
        path: 'fsrs_cards?on_conflict=user_id,card_key',
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: fsrsRows,
      });
    }

    const bktRows = buildCramBktRows(user.uid, clean.cramBkt);
    if (bktRows.length > 0) {
      await supabaseRestFetch({
        path: 'cram_bkt_concepts?on_conflict=user_id,concept_id',
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: bktRows,
      });
    }

    await flushDirtyLocalFirstOutbox(user.uid);
  },

  async saveCourseProgressToCloud(uid, record: CloudCourseProgressRecord) {
    if (isGovernanceCloudWritesPaused()) return;
    await supabaseRestFetch({
      path: 'course_progress?on_conflict=user_id,course_id',
      method: 'POST',
      prefer: 'resolution=merge-duplicates',
      body: {
        user_id: uid,
        course_id: record.courseId,
        active_unit_id: record.activeUnitId,
        completed_item_ids: record.completedItemIds,
        passed_secondary_ids: record.passedSecondaryIds,
        attempts_by_item: record.attemptsByItemId ?? {},
        updated_at: new Date().toISOString(),
      },
    });
  },

  async saveCodeDraftToCloud(uid, draft: CloudCodeDraftRecord) {
    if (isGovernanceCloudWritesPaused()) return;
    await supabaseRestFetch({
      path: 'code_drafts?on_conflict=user_id,draft_key',
      method: 'POST',
      prefer: 'resolution=merge-duplicates',
      body: {
        user_id: uid,
        draft_key: draft.draftKey,
        course_id: draft.courseId ?? 'rust',
        lesson_id: draft.lessonId,
        task_id: draft.taskId ?? null,
        code: draft.code.slice(0, 24000),
        passed: draft.passed,
        updated_at: new Date().toISOString(),
      },
    });
  },

  async loadCodeDraftsFromCloud(uid) {
    const rows = await supabaseRestFetch<Record<string, unknown>[]>({
      path: `code_drafts?user_id=eq.${encodeURIComponent(uid)}&order=updated_at.desc&limit=40`,
    });
    return (rows ?? []).map((r) => ({
      draftKey: String(r.draft_key),
      courseId: (r.course_id as CloudCodeDraftRecord['courseId']) ?? 'rust',
      lessonId: Number(r.lesson_id ?? 1),
      taskId: typeof r.task_id === 'string' ? r.task_id : undefined,
      code: String(r.code ?? ''),
      passed: Boolean(r.passed),
      updatedAtMs: Date.parse(String(r.updated_at ?? '')) || Date.now(),
    }));
  },

  async logAttemptToCloud(uid, input: CloudProblemAttemptInput) {
    if (isGovernanceCloudWritesPaused()) return;
    const id = `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await supabaseRestFetch({
      path: 'attempt_logs',
      method: 'POST',
      body: {
        id,
        user_id: uid,
        course_id: input.courseId ?? 'rust',
        unit_id: input.unitId ?? null,
        problem_id: input.problemId,
        micro_skill_id: input.microSkillId,
        modality: input.modality,
        lesson_id: input.lessonId,
        passed: input.passed,
        duration_ms: input.durationMs,
        error_code: input.errorCode ?? null,
      },
    });
  },

  async loadRecentAttemptsFromCloud(uid) {
    const rows = await supabaseRestFetch<Record<string, unknown>[]>({
      path: `attempt_logs?user_id=eq.${encodeURIComponent(uid)}&order=created_at.desc&limit=40`,
    });
    return (rows ?? []).map((r) => ({
      id: String(r.id),
      courseId: (r.course_id as CloudProblemAttemptRecord['courseId']) ?? 'rust',
      unitId: typeof r.unit_id === 'string' ? r.unit_id : undefined,
      problemId: String(r.problem_id),
      microSkillId: String(r.micro_skill_id),
      modality: r.modality as CloudProblemAttemptRecord['modality'],
      lessonId: Number(r.lesson_id ?? 1),
      passed: Boolean(r.passed),
      durationMs: Number(r.duration_ms ?? 0),
      errorCode: typeof r.error_code === 'string' ? r.error_code : undefined,
      createdAtMs: Date.parse(String(r.created_at ?? '')) || Date.now(),
    }));
  },

  async saveVerifiedCustomProblemToCloud(uid, record: CloudCustomProblemRecord) {
    if (isGovernanceCloudWritesPaused()) return;
    await supabaseRestFetch({
      path: 'custom_problems?on_conflict=user_id,problem_id',
      method: 'POST',
      prefer: 'resolution=merge-duplicates',
      body: {
        user_id: uid,
        problem_id: record.problemId,
        course_id: record.courseId ?? 'rust',
        unit_id: record.unitId ?? null,
        modality: record.modality,
        lesson_id: record.lessonId,
        micro_skill_id: record.microSkillId,
        title: record.title,
        difficulty: record.difficulty,
        payload: record.payload,
        updated_at: new Date().toISOString(),
      },
    });
  },

  async deleteVerifiedCustomProblemFromCloud(uid, problemId) {
    if (isGovernanceCloudWritesPaused()) return;
    await supabaseRestFetch({
      path: `custom_problems?user_id=eq.${encodeURIComponent(uid)}&problem_id=eq.${encodeURIComponent(problemId)}`,
      method: 'DELETE',
    });
  },

  async loadVerifiedCustomProblemsFromCloud(uid) {
    const rows = await supabaseRestFetch<Record<string, unknown>[]>({
      path: `custom_problems?user_id=eq.${encodeURIComponent(uid)}&order=created_at.desc&limit=60`,
    });
    return (rows ?? []).map((r) => ({
      problemId: String(r.problem_id),
      courseId: (r.course_id as CloudCustomProblemRecord['courseId']) ?? 'rust',
      unitId: typeof r.unit_id === 'string' ? r.unit_id : undefined,
      modality: r.modality as CloudCustomProblemRecord['modality'],
      lessonId: Number(r.lesson_id ?? 1),
      microSkillId: String(r.micro_skill_id),
      title: String(r.title),
      difficulty: r.difficulty as CloudCustomProblemRecord['difficulty'],
      payload: (r.payload as Record<string, unknown>) ?? {},
      updatedAtMs: Date.parse(String(r.updated_at ?? '')) || Date.now(),
    }));
  },
};
