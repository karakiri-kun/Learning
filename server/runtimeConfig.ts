import {
  ALL_PROCEDURAL_CONCEPT_FAMILIES,
  COURSE_CATALOG,
  COURSE_RELEASE_MANIFEST,
  WORKBENCH_APP_VERSION,
  WORKBENCH_RELEASE_DATE,
  WORKBENCH_SCHEMA_VERSION,
  type CourseId,
} from '../shared/procedural.ts';
import { DEFAULT_LESSONS } from '../shared/curriculum.ts';
import { isLocalRustcEnabled, resolveRustEdition } from './localRustc.ts';
import { isServerLocalAiEnabled } from './ai/localOpenAiStream.ts';
import { getGeminiClient, resolveGeminiModels, type ModelCircuitBreakerSnapshot } from './ai/routing.ts';

export type RateLimitBucketName = 'rustExecute' | 'rustWarm' | 'tutor' | 'dynamicBank';
export type LoadPressureLevel = 'nominal' | 'elevated' | 'protective';
export type AiProviderMode = 'local-openai' | 'gemini' | 'procedural-offline';

export interface DynamicRuntimePolicy {
  readonly maxCodeLength: number;
  readonly rateLimitWindowMs: number;
  readonly baseLimits: Readonly<Record<RateLimitBucketName, number>>;
  readonly proceduralFallbackEnabled: boolean;
  readonly dynamicBankMaxCount: number;
}

export interface AdaptiveInfrastructureSignals {
  readonly activeSseStreams: number;
  readonly inFlightCoalescedTotal: number;
  readonly playgroundCoolingDown: boolean;
  readonly playgroundActive: number;
  readonly playgroundQueued: number;
  readonly aiCircuit: ModelCircuitBreakerSnapshot;
}

export interface AdaptiveLoadState {
  readonly level: LoadPressureLevel;
  readonly multiplier: number;
  readonly reasons: readonly string[];
}

export interface DynamicRateBudget {
  readonly bucket: RateLimitBucketName;
  readonly windowMs: number;
  readonly baseMax: number;
  readonly effectiveMax: number;
  readonly loadLevel: LoadPressureLevel;
}

export interface RuntimeCourseCapability {
  readonly courseId: CourseId;
  readonly title: string;
  readonly shortTitle: string;
  readonly courseCode: string;
  readonly labMode: 'rustc' | 'math' | 'coming-soon';
  readonly unitCount: number;
  readonly curatedItemCount: number;
  readonly proceduralFamilyCount: number;
  readonly supportsDynamicApi: boolean;
  readonly versionTag: string;
}

export interface RuntimeCapabilitiesSnapshot {
  readonly ok: true;
  readonly appVersion: string;
  readonly schemaVersion: number;
  readonly releaseDate: string;
  readonly timestamp: string;
  readonly uptimeMs: number;
  readonly ai: {
    readonly provider: AiProviderMode;
    readonly cloudConfigured: boolean;
    readonly localConfigured: boolean;
    readonly proceduralFallbackEnabled: boolean;
    readonly fastModel: string;
    readonly reasoningModel: string;
    readonly degradedModels: readonly string[];
  };
  readonly compiler: {
    readonly backend: 'local-rustc' | 'rust-playground';
    readonly edition: string;
    readonly circuitState: 'healthy' | 'cooling-down';
    readonly cooldownRemainingMs: number;
    readonly activeJobs: number;
    readonly queuedJobs: number;
  };
  readonly load: AdaptiveLoadState;
  readonly rateLimits: Readonly<Record<RateLimitBucketName, DynamicRateBudget>>;
  readonly courses: readonly RuntimeCourseCapability[];
  readonly totalProceduralFamilies: number;
}

function parseClampedInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  if (!raw || !raw.trim()) return fallback;
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(parsed)));
}

function parseBoolEnv(raw: string | undefined, fallback: boolean): boolean {
  if (!raw || !raw.trim()) return fallback;
  const norm = raw.trim().toLowerCase();
  if (norm === 'true' || norm === '1' || norm === 'yes') return true;
  if (norm === 'false' || norm === '0' || norm === 'no') return false;
  return fallback;
}

/**
 * Resolves live runtime backend tuning from environment variables with strict safety bounds.
 * Re-read dynamically so tests and runtime environments can adjust without hardcoded constants.
 */
export function resolveDynamicRuntimePolicy(
  env: NodeJS.ProcessEnv = process.env
): DynamicRuntimePolicy {
  return {
    maxCodeLength: parseClampedInt(env.MAX_CODE_LENGTH, 32_768, 4_096, 65_536),
    rateLimitWindowMs: parseClampedInt(env.RATE_LIMIT_WINDOW_MS, 60_000, 5_000, 300_000),
    baseLimits: {
      rustExecute: parseClampedInt(env.RATE_LIMIT_RUST_EXECUTE_MAX, 45, 5, 300),
      rustWarm: parseClampedInt(env.RATE_LIMIT_RUST_WARM_MAX, 30, 5, 200),
      tutor: parseClampedInt(env.RATE_LIMIT_TUTOR_MAX, 30, 5, 200),
      dynamicBank: parseClampedInt(env.RATE_LIMIT_DYNAMIC_BANK_MAX, 90, 10, 500),
    },
    proceduralFallbackEnabled: parseBoolEnv(env.ENABLE_PROCEDURAL_FALLBACK, true),
    dynamicBankMaxCount: parseClampedInt(env.DYNAMIC_BANK_MAX_COUNT, 20, 1, 50),
  };
}

/**
 * Evaluates real-time backend pressure from live circuit breakers, active SSE streams,
 * and outbound compiler queues so rate budgets automatically adapt under stress.
 */
export function evaluateAdaptiveLoad(
  signals: AdaptiveInfrastructureSignals
): AdaptiveLoadState {
  const reasons: string[] = [];
  let level: LoadPressureLevel = 'nominal';

  if (signals.playgroundCoolingDown) {
    level = 'protective';
    reasons.push('rust-playground-circuit-open');
  }
  if (signals.aiCircuit.degradedModels.length >= 2) {
    level = 'protective';
    reasons.push('all-ai-models-cooling-down');
  } else if (signals.aiCircuit.degradedModels.length === 1) {
    if (level === 'nominal') level = 'elevated';
    reasons.push('single-ai-model-cooling-down');
  }

  if (signals.activeSseStreams >= 20 || signals.inFlightCoalescedTotal >= 12) {
    level = 'protective';
    reasons.push('high-stream-concurrency');
  } else if (
    signals.activeSseStreams >= 10 ||
    signals.inFlightCoalescedTotal >= 6 ||
    signals.playgroundQueued >= 4
  ) {
    if (level === 'nominal') level = 'elevated';
    reasons.push('elevated-upstream-queue');
  }

  const multiplier = level === 'protective' ? 0.5 : level === 'elevated' ? 0.75 : 1;
  return { level, multiplier, reasons };
}

/**
 * Computes the effective dynamic rate limit for a specific API bucket given live load signals.
 * Background warmers throttle harder under pressure while interactive endpoints preserve headroom.
 */
export function resolveDynamicRateBudget(
  bucket: RateLimitBucketName,
  signals: AdaptiveInfrastructureSignals,
  env: NodeJS.ProcessEnv = process.env
): DynamicRateBudget {
  const policy = resolveDynamicRuntimePolicy(env);
  const load = evaluateAdaptiveLoad(signals);
  const baseMax = policy.baseLimits[bucket];

  let bucketMultiplier = load.multiplier;
  if (bucket === 'rustWarm' && signals.playgroundCoolingDown) {
    bucketMultiplier = 0.25;
  } else if (bucket === 'dynamicBank') {
    // Pure local CPU procedural generation does not depend on upstream AI/Playground circuits
    bucketMultiplier = load.level === 'protective' ? 0.85 : 1;
  }

  const minFloor = bucket === 'dynamicBank' ? 10 : 4;
  const effectiveMax = Math.max(minFloor, Math.floor(baseMax * bucketMultiplier));

  return {
    bucket,
    windowMs: policy.rateLimitWindowMs,
    baseMax,
    effectiveMax,
    loadLevel: load.level,
  };
}

export function resolveActiveAiProvider(env: NodeJS.ProcessEnv = process.env): AiProviderMode {
  if (isServerLocalAiEnabled(env)) return 'local-openai';
  if (Boolean(getGeminiClient(env))) return 'gemini';
  return 'procedural-offline';
}

/**
 * Builds a dynamic, zero-secret capabilities report derived live from COURSE_CATALOG,
 * procedural generator registries, circuit breakers, and runtime policy.
 */
export function buildRuntimeCapabilitiesSnapshot(params: {
  startedAtMs: number;
  signals: AdaptiveInfrastructureSignals;
  playgroundCooldownRemainingMs: number;
  env?: NodeJS.ProcessEnv;
  now?: number;
}): RuntimeCapabilitiesSnapshot {
  const env = params.env ?? process.env;
  const now = params.now ?? Date.now();
  const policy = resolveDynamicRuntimePolicy(env);
  const load = evaluateAdaptiveLoad(params.signals);
  const models = resolveGeminiModels(env);
  const provider = resolveActiveAiProvider(env);

  const mathFamilyCountByCourse = new Map<string, number>();
  for (const fam of ALL_PROCEDURAL_CONCEPT_FAMILIES) {
    mathFamilyCountByCourse.set(fam.courseId, (mathFamilyCountByCourse.get(fam.courseId) ?? 0) + 1);
  }

  const courses: RuntimeCourseCapability[] = COURSE_CATALOG.map((course) => {
    const manifest = COURSE_RELEASE_MANIFEST[course.id];
    const proceduralFamilyCount =
      course.id === 'rust'
        ? DEFAULT_LESSONS.length
        : (mathFamilyCountByCourse.get(course.id) ?? 0);
    return {
      courseId: course.id,
      title: course.title,
      shortTitle: course.shortTitle,
      courseCode: course.courseCode,
      labMode: course.labMode,
      unitCount: manifest.unitCount,
      curatedItemCount: manifest.curatedItemCount,
      proceduralFamilyCount,
      supportsDynamicApi: proceduralFamilyCount > 0,
      versionTag: manifest.versionTag,
    };
  });

  const totalProceduralFamilies = courses.reduce((sum, c) => sum + c.proceduralFamilyCount, 0);

  return {
    ok: true,
    appVersion: WORKBENCH_APP_VERSION,
    schemaVersion: WORKBENCH_SCHEMA_VERSION,
    releaseDate: WORKBENCH_RELEASE_DATE,
    timestamp: new Date(now).toISOString(),
    uptimeMs: Math.max(0, now - params.startedAtMs),
    ai: {
      provider,
      cloudConfigured: Boolean(getGeminiClient(env)),
      localConfigured: isServerLocalAiEnabled(env),
      proceduralFallbackEnabled: policy.proceduralFallbackEnabled,
      fastModel: models.fast,
      reasoningModel: models.reasoning,
      degradedModels: params.signals.aiCircuit.degradedModels,
    },
    compiler: {
      backend: isLocalRustcEnabled(env) ? 'local-rustc' : 'rust-playground',
      edition: resolveRustEdition(env),
      circuitState: params.signals.playgroundCoolingDown ? 'cooling-down' : 'healthy',
      cooldownRemainingMs: Math.max(0, params.playgroundCooldownRemainingMs),
      activeJobs: params.signals.playgroundActive,
      queuedJobs: params.signals.playgroundQueued,
    },
    load,
    rateLimits: {
      rustExecute: resolveDynamicRateBudget('rustExecute', params.signals, env),
      rustWarm: resolveDynamicRateBudget('rustWarm', params.signals, env),
      tutor: resolveDynamicRateBudget('tutor', params.signals, env),
      dynamicBank: resolveDynamicRateBudget('dynamicBank', params.signals, env),
    },
    courses,
    totalProceduralFamilies,
  };
}
