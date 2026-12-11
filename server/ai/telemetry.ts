import { resolveGeminiModels } from './routing.ts';

export type ProceduralSynthesisKind = 'bank' | 'drill' | 'predict' | 'camp' | 'mentorFallback';

export interface AiTelemetrySnapshot {
  cacheHits: { explain: number; quirk: number; checkCode: number };
  cacheMisses: { explain: number; quirk: number; checkCode: number };
  routes: { fast: number; reasoning: number };
  toolOutcomes: { turn1Pass: number; turn2Pass: number; fallback: number };
  shortCircuits: { deterministicCheck: number };
  proceduralSynthesis: {
    bank: number;
    drill: number;
    predict: number;
    camp: number;
    mentorFallback: number;
  };
  tokens: { prompt: number; candidates: number };
}

export interface AiTelemetryReport extends AiTelemetrySnapshot {
  startedAt: string;
  uptimeMs: number;
  derived: {
    totalCacheLookups: number;
    cacheHitRatePct: number | null;
    totalRoutedRequests: number;
    reasoningRoutePct: number | null;
    totalTokens: number;
    totalProceduralSyntheses: number;
  };
}

function createEmptyTelemetry(): AiTelemetrySnapshot {
  return {
    cacheHits: { explain: 0, quirk: 0, checkCode: 0 },
    cacheMisses: { explain: 0, quirk: 0, checkCode: 0 },
    routes: { fast: 0, reasoning: 0 },
    toolOutcomes: { turn1Pass: 0, turn2Pass: 0, fallback: 0 },
    shortCircuits: { deterministicCheck: 0 },
    proceduralSynthesis: { bank: 0, drill: 0, predict: 0, camp: 0, mentorFallback: 0 },
    tokens: { prompt: 0, candidates: 0 },
  };
}

let telemetry: AiTelemetrySnapshot = createEmptyTelemetry();
let startedAtMs = Date.now();

export function recordCacheHit(kind: 'explain' | 'quirk' | 'checkCode'): void {
  telemetry.cacheHits[kind]++;
}

export function recordCacheMiss(kind: 'explain' | 'quirk' | 'checkCode'): void {
  telemetry.cacheMisses[kind]++;
}

export function recordRouteSelection(model: string, env: NodeJS.ProcessEnv = process.env): void {
  const { reasoning } = resolveGeminiModels(env);
  if (model === reasoning) telemetry.routes.reasoning++;
  else telemetry.routes.fast++;
}

export function recordToolOutcome(outcome: 'turn1Pass' | 'turn2Pass' | 'fallback'): void {
  telemetry.toolOutcomes[outcome]++;
}

export function recordDeterministicShortCircuit(): void {
  telemetry.shortCircuits.deterministicCheck++;
}

export function recordProceduralSynthesis(kind: ProceduralSynthesisKind): void {
  telemetry.proceduralSynthesis[kind]++;
}

export function recordAiUsage(usage?: {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
}): void {
  if (!usage) return;
  if (typeof usage.promptTokenCount === 'number' && Number.isFinite(usage.promptTokenCount)) {
    telemetry.tokens.prompt += usage.promptTokenCount;
  }
  if (
    typeof usage.candidatesTokenCount === 'number' &&
    Number.isFinite(usage.candidatesTokenCount)
  ) {
    telemetry.tokens.candidates += usage.candidatesTokenCount;
  }
}

export function getAiTelemetrySnapshot(): AiTelemetrySnapshot {
  return structuredClone(telemetry);
}

/**
 * Returns the full aggregate telemetry snapshot enriched with uptime and derived ratios.
 * Contains strictly aggregate numeric counters (no prompts, user code, or credentials).
 */
export function getAiTelemetryReport(now = Date.now()): AiTelemetryReport {
  const snap = structuredClone(telemetry);
  const totalHits = snap.cacheHits.explain + snap.cacheHits.quirk + snap.cacheHits.checkCode;
  const totalMisses = snap.cacheMisses.explain + snap.cacheMisses.quirk + snap.cacheMisses.checkCode;
  const totalCacheLookups = totalHits + totalMisses;
  const totalRoutedRequests = snap.routes.fast + snap.routes.reasoning;
  const totalProceduralSyntheses =
    snap.proceduralSynthesis.bank +
    snap.proceduralSynthesis.drill +
    snap.proceduralSynthesis.predict +
    snap.proceduralSynthesis.camp +
    snap.proceduralSynthesis.mentorFallback;

  return {
    ...snap,
    startedAt: new Date(startedAtMs).toISOString(),
    uptimeMs: Math.max(0, now - startedAtMs),
    derived: {
      totalCacheLookups,
      cacheHitRatePct:
        totalCacheLookups > 0 ? Math.round((totalHits / totalCacheLookups) * 1000) / 10 : null,
      totalRoutedRequests,
      reasoningRoutePct:
        totalRoutedRequests > 0
          ? Math.round((snap.routes.reasoning / totalRoutedRequests) * 1000) / 10
          : null,
      totalTokens: snap.tokens.prompt + snap.tokens.candidates,
      totalProceduralSyntheses,
    },
  };
}

export function formatAiTelemetrySummary(report: AiTelemetryReport = getAiTelemetryReport()): string {
  const hitRate = report.derived.cacheHitRatePct === null ? 'n/a' : `${report.derived.cacheHitRatePct}%`;
  const reasonPct =
    report.derived.reasoningRoutePct === null ? 'n/a' : `${report.derived.reasoningRoutePct}%`;
  return (
    `[ai-telemetry] routes(fast=${report.routes.fast}, reasoning=${report.routes.reasoning}, reasoningPct=${reasonPct}) ` +
    `cache(lookups=${report.derived.totalCacheLookups}, hitRate=${hitRate}) ` +
    `tools(t1=${report.toolOutcomes.turn1Pass}, t2=${report.toolOutcomes.turn2Pass}, fb=${report.toolOutcomes.fallback}) ` +
    `shortCircuits=${report.shortCircuits.deterministicCheck} ` +
    `procedural=${report.derived.totalProceduralSyntheses} ` +
    `tokens(in=${report.tokens.prompt}, out=${report.tokens.candidates})`
  );
}

/**
 * Starts an optional `.unref()`'d periodic telemetry logger when `AI_TELEMETRY_LOG_INTERVAL_MS` >= 10000.
 */
export function startAiTelemetryLogger(
  env: NodeJS.ProcessEnv = process.env,
  logger: (line: string) => void = (line) => console.log(line)
): (() => void) | null {
  const intervalMs = Number(env.AI_TELEMETRY_LOG_INTERVAL_MS);
  if (!Number.isFinite(intervalMs) || intervalMs < 10_000) return null;

  const timer = setInterval(() => {
    const report = getAiTelemetryReport();
    if (
      report.derived.totalRoutedRequests > 0 ||
      report.derived.totalCacheLookups > 0 ||
      report.shortCircuits.deterministicCheck > 0
    ) {
      logger(formatAiTelemetrySummary(report));
    }
  }, intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}

export function resetAiTelemetry(): void {
  telemetry = createEmptyTelemetry();
  startedAtMs = Date.now();
}
