import { MATH_SCRATCH_STORAGE_KEY, type MathScratchDocument } from '../math/scratch/scratchStorage.ts';
import {
  MOCK_EXAM_HISTORY_STORAGE_KEY,
  type MockExamRunRecord,
} from '../diagnostics/mockExamHistory.ts';
import { mirrorLocalFirstRecord } from './localFirstOutboxDb.ts';
import { supabaseRestFetch } from './supabaseRestPrimitives.ts';

const CRAM_SCHEDULE_KEYS = [
  'rbw_prob_cram_schedule_v1',
  'rbw_sns_cram_schedule_v1',
  'rbw_la_cram_schedule_v1',
  'rbw_ieee_cram_schedule_v1',
  'rbw_mp_cram_schedule_v1',
  'rbw_em_cram_schedule_v1',
] as const;

/**
 * Auto-migrates previously local-only stores (Scratchpad, Mock History, 6× Cram schedules)
 * into the dirty-key outbox on first Supabase sign-in so nothing is left behind on cutover.
 */
export function backfillLegacyLocalStoresToOutbox(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;

  try {
    const rawScratch = window.localStorage.getItem(MATH_SCRATCH_STORAGE_KEY);
    if (rawScratch) {
      const map = JSON.parse(rawScratch) as Record<string, MathScratchDocument>;
      for (const [key, doc] of Object.entries(map)) {
        if (doc && typeof doc.calcText === 'string') {
          mirrorLocalFirstRecord('scratch', key, doc, doc.updatedAt || Date.now());
        }
      }
    }
  } catch {
    // Ignore malformed local scratch
  }

  try {
    const rawMocks = window.localStorage.getItem(MOCK_EXAM_HISTORY_STORAGE_KEY);
    if (rawMocks) {
      const runs = JSON.parse(rawMocks) as MockExamRunRecord[];
      if (Array.isArray(runs)) {
        for (const run of runs) {
          if (run && typeof run.id === 'string') {
            mirrorLocalFirstRecord('mockHistory', run.id, run, run.finishedAt || Date.now());
          }
        }
      }
    }
  } catch {
    // Ignore malformed mock history
  }

  for (const key of CRAM_SCHEDULE_KEYS) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        mirrorLocalFirstRecord('cramSchedules', key, JSON.parse(raw));
      }
    } catch {
      // Ignore malformed schedule
    }
  }
}

/**
 * Hydrates previously local-only stores from Supabase Postgres into `localStorage`
 * when signing in on a new device, merging cleanly with any local items.
 */
export async function hydrateLocalStoresFromSupabase(uid: string): Promise<void> {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const [scratchRows, mockRows, schedRows] = await Promise.all([
      supabaseRestFetch<Record<string, unknown>[]>({
        path: `scratch_sheets?user_id=eq.${encodeURIComponent(uid)}&limit=60`,
      }),
      supabaseRestFetch<Record<string, unknown>[]>({
        path: `mock_exam_runs?user_id=eq.${encodeURIComponent(uid)}&order=finished_at.desc&limit=20`,
      }),
      supabaseRestFetch<Record<string, unknown>[]>({
        path: `cram_schedules?user_id=eq.${encodeURIComponent(uid)}&limit=10`,
      }),
    ]);

    if (scratchRows && scratchRows.length > 0) {
      const existingRaw = window.localStorage.getItem(MATH_SCRATCH_STORAGE_KEY);
      const merged: Record<string, MathScratchDocument> = existingRaw
        ? (JSON.parse(existingRaw) as Record<string, MathScratchDocument>)
        : {};
      for (const r of scratchRows) {
        const key = String(r.sheet_key);
        const remoteTs = Date.parse(String(r.updated_at ?? '')) || 0;
        if (!merged[key] || remoteTs > (merged[key].updatedAt ?? 0)) {
          merged[key] = {
            calcText: String(r.calc_text ?? ''),
            notesText: typeof r.notes_text === 'string' && r.notes_text ? r.notes_text : undefined,
            updatedAt: remoteTs || Date.now(),
          };
        }
      }
      window.localStorage.setItem(MATH_SCRATCH_STORAGE_KEY, JSON.stringify(merged));
    }

    if (mockRows && mockRows.length > 0) {
      const existingRaw = window.localStorage.getItem(MOCK_EXAM_HISTORY_STORAGE_KEY);
      const localRuns: MockExamRunRecord[] = existingRaw
        ? (JSON.parse(existingRaw) as MockExamRunRecord[])
        : [];
      const byId = new Map<string, MockExamRunRecord>(localRuns.map((r) => [r.id, r]));
      for (const r of mockRows) {
        const id = String(r.id);
        if (!byId.has(id)) {
          byId.set(id, {
            id,
            courseId: String(r.course_id) as MockExamRunRecord['courseId'],
            finishedAt: Date.parse(String(r.finished_at ?? '')) || Date.now(),
            examSize: (Number(r.exam_size) === 10 ? 10 : 6) as 6 | 10,
            passed: Number(r.passed ?? 0),
            total: Number(r.total ?? 0),
            scorePct: Number(r.score_pct ?? 0),
            weakModuleIds: Array.isArray(r.weak_module_ids) ? (r.weak_module_ids as string[]) : [],
            missedItemIds: Array.isArray(r.missed_item_ids) ? (r.missed_item_ids as string[]) : [],
            skippedItemIds: Array.isArray(r.skipped_item_ids) ? (r.skipped_item_ids as string[]) : [],
          });
        }
      }
      const combined = Array.from(byId.values())
        .sort((a, b) => a.finishedAt - b.finishedAt)
        .slice(-20);
      window.localStorage.setItem(MOCK_EXAM_HISTORY_STORAGE_KEY, JSON.stringify(combined));
    }

    if (schedRows && schedRows.length > 0) {
      for (const r of schedRows) {
        const key = String(r.schedule_key);
        if (!window.localStorage.getItem(key) && r.schedule_json) {
          window.localStorage.setItem(key, JSON.stringify(r.schedule_json));
        }
      }
    }
  } catch {
    // Non-fatal: keep local copies intact
  }
}
