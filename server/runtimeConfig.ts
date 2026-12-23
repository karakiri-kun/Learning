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

export type RateLimitBucketName = 'rustExecute' | 'rustWarm';
export type LoadPressureLevel = 'nominal' | 'elevated' | 'protective';
export type AiProviderMode = 'local-only';

export interface DynamicRuntimePolicy {
  readonly maxCodeLength: number;
  readonly rateLimitWindowMs: number;
  readonly baseLimits: Readonly<Record<RateLimitBucketName, number>>;
}

export interface AdaptiveInfrastructureSignals {
  readonly playgroundCoolingDown: boolean;
  readonly playgroundActive: number;
  readonly playgroundQueued: number;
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
  readonly labMode: 'rustc' | 'math' | 'interpretive' | 'coming-soon';
  readonly unitCount: number;
  readonly curatedItemCount: number;
  readonly proceduralFamilyCount: number;
  readonly versionTag: string;
}

export interface RuntimeCapabilitiesSnapshot {
  readonly ok: true;
  readonly runtime: 'node-express';
  readonly aiProvider: AiProviderMode;
  readonly executionBackend: 'local-rustc' | 'rust-playground';
  readonly appVersion: string;
  readonly schemaVersion: number;
  readonly releaseDate: string;
  readonly timestamp: string;
  readonly uptimeMs: number;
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
    },
  };
}

/**
 * Evaluates real-time backend pressure from compiler circuit breakers and outbound queues
 * so rate budgets automatically adapt under stress.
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

  if (signals.playgroundQueued >= 4 && level === 'nominal') {
    level = 'elevated';
    reasons.push('elevated-upstream-queue');
  }

  const multiplier = level === 'protective' ? 0.5 : level === 'elevated' ? 0.75 : 1;
  return { level, multiplier, reasons };
}

/**
 * Computes the effective dynamic rate limit for a specific API bucket given live load signals.
 */
export function resolveDynamicRateBudget(
  bucket: RateLimitBucketName,
  signals: AdaptiveInfrastructureSignals,
  env: NodeJS.ProcessEnv = process.env
): DynamicRateBudget {
  const policy = resolveDynamicRuntimePolicy(env);
  const load = evaluateAdaptiveLoad(signals);
  const baseMax = policy.baseLimits[bucket];

  const bucketMultiplier =
    bucket === 'rustWarm' && signals.playgroundCoolingDown ? 0.25 : load.multiplier;
  const effectiveMax = Math.max(4, Math.floor(baseMax * bucketMultiplier));

  return {
    bucket,
    windowMs: policy.rateLimitWindowMs,
    baseMax,
    effectiveMax,
    loadLevel: load.level,
  };
}

/**
 * Builds a dynamic, zero-secret capabilities report derived live from COURSE_CATALOG,
 * procedural generator registries, compiler circuit breakers, and runtime policy.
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
  const load = evaluateAdaptiveLoad(params.signals);
  const executionBackend = isLocalRustcEnabled(env) ? 'local-rustc' : 'rust-playground';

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
      versionTag: manifest.versionTag,
    };
  });

  const totalProceduralFamilies = courses.reduce((sum, c) => sum + c.proceduralFamilyCount, 0);

  return {
    ok: true,
    runtime: 'node-express',
    aiProvider: 'local-only',
    executionBackend,
    appVersion: WORKBENCH_APP_VERSION,
    schemaVersion: WORKBENCH_SCHEMA_VERSION,
    releaseDate: WORKBENCH_RELEASE_DATE,
    timestamp: new Date(now).toISOString(),
    uptimeMs: Math.max(0, now - params.startedAtMs),
    compiler: {
      backend: executionBackend,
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
    },
    courses,
    totalProceduralFamilies,
  };
}
