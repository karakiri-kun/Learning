import { resolveGeminiModels } from './routing.ts';

export interface AiTelemetrySnapshot {
  cacheHits: { explain: number; quirk: number; checkCode: number };
  cacheMisses: { explain: number; quirk: number; checkCode: number };
  routes: { fast: number; reasoning: number };
  toolOutcomes: { turn1Pass: number; turn2Pass: number; fallback: number };
  shortCircuits: { deterministicCheck: number };
  tokens: { prompt: number; candidates: number };
}

function createEmptyTelemetry(): AiTelemetrySnapshot {
  return {
    cacheHits: { explain: 0, quirk: 0, checkCode: 0 },
    cacheMisses: { explain: 0, quirk: 0, checkCode: 0 },
    routes: { fast: 0, reasoning: 0 },
    toolOutcomes: { turn1Pass: 0, turn2Pass: 0, fallback: 0 },
    shortCircuits: { deterministicCheck: 0 },
    tokens: { prompt: 0, candidates: 0 },
  };
}

let telemetry: AiTelemetrySnapshot = createEmptyTelemetry();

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

export function resetAiTelemetry(): void {
  telemetry = createEmptyTelemetry();
}
