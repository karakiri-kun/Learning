/**
 * Deterministic Runtime LLM Capability Telemetry (`src/utils/ai/aiCapabilityMetrics.ts`).
 * Passively measures completion reliability, latency (`ttftMs`, `totalMs`),
 * structural compliance, and deterministic grounding fidelity locally in `<5ms`
 * with zero extra LLM calls.
 */

import {
  evaluateBudgetCalibration,
  type DrillTimeEstimate,
} from '../chess/chessTimeEstimate.ts';

export const AI_CAPABILITY_METRICS_KEY = 'rbw_ai_capability_metrics_v1';
export const MAX_CAPABILITY_SAMPLES = 30;

export interface AiCapabilitySample {
  readonly id: string;
  readonly recordedAtIso: string;
  readonly modelLabel: string;
  readonly ok: boolean;
  readonly truncated: boolean;
  readonly ttftMs: number | null;
  readonly totalMs: number;
  readonly outputChars: number;
  readonly structureScorePct?: number;
  readonly groundingFlags?: readonly string[];
}

export interface AiModelCapabilitySummary {
  readonly modelLabel: string;
  readonly samples: number;
  readonly successRatePct: number;
  readonly truncationRatePct: number;
  readonly avgTtftMs: number | null;
  readonly avgTotalMs: number;
  readonly avgStructureScorePct: number | null;
  readonly groundingPassRatePct: number | null;
}

export interface DossierQualityAudit {
  readonly structureScorePct: number;
  readonly groundingFlags: readonly string[];
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return (globalThis as { localStorage?: Storage }).localStorage ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Deterministically audits generated dossier markdown and parsed drills for
 * required section structure and known grounding/budget issues.
 */
export function auditDossierOutputQuality(
  markdown: string,
  weeklyHours: number,
  drills: readonly { readonly timeEstimate?: DrillTimeEstimate | null }[]
): DossierQualityAudit {
  const lower = markdown.toLowerCase();
  let passed = 0;
  if (lower.includes('executive diagnosis')) passed += 1;
  if (lower.includes('priority training drill')) passed += 1;
  if (lower.includes('opening')) passed += 1;
  if (lower.includes('in-game checklist')) passed += 1;
  if (drills.length >= 3) passed += 1;
  const structureScorePct = Math.round((passed / 5) * 100);

  const groundingFlags: string[] = [];
  if (/post-move|after\s+i\s+move,\s*did\s+i/i.test(markdown)) {
    groundingFlags.push('post-move-blunder-check');
  }
  if (drills.length > 0 && drills.every((d) => !d.timeEstimate)) {
    groundingFlags.push('missing-drill-cadence');
  }
  const calibration = evaluateBudgetCalibration(drills, weeklyHours);
  if (calibration.status === 'over-budget') {
    groundingFlags.push('over-weekly-budget');
  } else if (calibration.status === 'under-calibrated') {
    groundingFlags.push('under-calibrated-budget');
  }

  return { structureScorePct, groundingFlags };
}

export function loadAiCapabilitySamples(): AiCapabilitySample[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(AI_CAPABILITY_METRICS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_CAPABILITY_SAMPLES) as AiCapabilitySample[];
  } catch {
    return [];
  }
}

export function recordAiCapabilitySample(
  sample: Omit<AiCapabilitySample, 'id' | 'recordedAtIso'> & {
    readonly id?: string;
    readonly recordedAtIso?: string;
  }
): AiCapabilitySample[] {
  const nextSample: AiCapabilitySample = {
    ...sample,
    id: sample.id ?? `cap-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    recordedAtIso: sample.recordedAtIso ?? new Date().toISOString(),
  };
  const existing = loadAiCapabilitySamples();
  const next = [nextSample, ...existing].slice(0, MAX_CAPABILITY_SAMPLES);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(AI_CAPABILITY_METRICS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota or restricted storage errors.
    }
  }
  return next;
}

export function recordDossierGenerationTelemetry(
  result: {
    readonly text: string;
    readonly modelLabel: string;
    readonly metrics?: {
      readonly ttftMs: number | null;
      readonly totalMs: number;
      readonly outputChars: number;
    };
  },
  weeklyHours: number,
  drills: readonly { readonly timeEstimate?: DrillTimeEstimate | null }[]
): DossierQualityAudit {
  const quality = auditDossierOutputQuality(result.text, weeklyHours, drills);
  recordAiCapabilitySample({
    modelLabel: result.modelLabel,
    ok: true,
    truncated: false,
    ttftMs: result.metrics?.ttftMs ?? null,
    totalMs: result.metrics?.totalMs ?? 0,
    outputChars: result.metrics?.outputChars ?? result.text.length,
    structureScorePct: quality.structureScorePct,
    groundingFlags: quality.groundingFlags,
  });
  return quality;
}

export function summarizeAiCapabilities(
  samples?: readonly AiCapabilitySample[]
): AiModelCapabilitySummary[] {
  const list = samples ?? loadAiCapabilitySamples();
  const grouped = new Map<string, AiCapabilitySample[]>();
  for (const s of list) {
    const key = s.modelLabel || 'unknown';
    const bucket = grouped.get(key);
    if (bucket) {
      bucket.push(s);
    } else {
      grouped.set(key, [s]);
    }
  }

  const summaries: AiModelCapabilitySummary[] = [];
  for (const [modelLabel, items] of grouped.entries()) {
    const count = items.length;
    const okCount = items.filter((i) => i.ok).length;
    const truncCount = items.filter((i) => i.truncated).length;
    const ttfts = items
      .map((i) => i.ttftMs)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const avgTtftMs =
      ttfts.length > 0 ? Math.round(ttfts.reduce((a, b) => a + b, 0) / ttfts.length) : null;
    const avgTotalMs = Math.round(
      items.reduce((sum, i) => sum + (Number.isFinite(i.totalMs) ? i.totalMs : 0), 0) / count
    );
    const structScores = items
      .map((i) => i.structureScorePct)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const avgStructureScorePct =
      structScores.length > 0
        ? Math.round(structScores.reduce((a, b) => a + b, 0) / structScores.length)
        : null;
    const groundingItems = items.filter((i) => Array.isArray(i.groundingFlags));
    const groundingPassRatePct =
      groundingItems.length > 0
        ? Math.round(
            (groundingItems.filter((i) => (i.groundingFlags?.length ?? 0) === 0).length /
              groundingItems.length) *
              100
          )
        : null;

    summaries.push({
      modelLabel,
      samples: count,
      successRatePct: Math.round((okCount / count) * 100),
      truncationRatePct: Math.round((truncCount / count) * 100),
      avgTtftMs,
      avgTotalMs,
      avgStructureScorePct,
      groundingPassRatePct,
    });
  }
  return summaries;
}

export function clearAiCapabilitySamples(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(AI_CAPABILITY_METRICS_KEY);
  } catch {
    // Ignore storage access errors.
  }
}
