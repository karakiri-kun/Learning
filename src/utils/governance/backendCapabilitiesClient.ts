import type { CourseId } from '../../types/course';
import { gatewayFetch } from '../apiGateway';

export interface BackendRateBudgetInfo {
  readonly bucket: string;
  readonly windowMs: number;
  readonly baseMax: number;
  readonly effectiveMax: number;
  readonly loadLevel: 'nominal' | 'elevated' | 'protective';
}

export interface BackendCourseCapabilityInfo {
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

export interface BackendCapabilitiesPayload {
  readonly ok: true;
  readonly appVersion: string;
  readonly schemaVersion: number;
  readonly releaseDate: string;
  readonly timestamp: string;
  readonly uptimeMs: number;
  readonly ai: {
    readonly provider: 'local-openai' | 'gemini' | 'procedural-offline';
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
  readonly load: {
    readonly level: 'nominal' | 'elevated' | 'protective';
    readonly multiplier: number;
    readonly reasons: readonly string[];
  };
  readonly rateLimits: Readonly<Record<string, BackendRateBudgetInfo>>;
  readonly courses: readonly BackendCourseCapabilityInfo[];
  readonly totalProceduralFamilies: number;
}

export interface DynamicProblemPreviewItem {
  readonly id: string;
  readonly courseId: string;
  readonly modality: string;
  readonly seed: number;
  readonly title: string;
  readonly prompt?: string;
  readonly scenario?: string;
  readonly formula?: string;
  readonly code?: string;
  readonly starterCode?: string;
  readonly predictedOutput?: string;
}

export interface DynamicProblemPreviewResponse {
  readonly ok: true;
  readonly dynamic: true;
  readonly courseId: string;
  readonly seed: number;
  readonly nextSeed: number;
  readonly count: number;
  readonly items: readonly DynamicProblemPreviewItem[];
}

export type BackendCapabilitiesFetchResult =
  | { readonly status: 'live'; readonly data: BackendCapabilitiesPayload }
  | { readonly status: 'static-host' };

/**
 * Fetches live backend runtime capabilities (`/api/runtime/capabilities`), degrading
 * cleanly to `'static-host'` when deployed on static hosting (Cloudflare Workers Static Assets) without Express.
 */
export async function fetchBackendCapabilities(
  signal?: AbortSignal
): Promise<BackendCapabilitiesFetchResult> {
  try {
    const res = await gatewayFetch(
      '/api/runtime/capabilities',
      { method: 'GET', signal },
      {
        expectedContentType: 'application/json',
        retryDelaysMs: [],
        timeoutMs: 4_000,
      }
    );
    if (!res.ok) return { status: 'static-host' };
    const ct = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!ct.includes('application/json')) return { status: 'static-host' };
    const data = (await res.json()) as BackendCapabilitiesPayload;
    if (!data || data.ok !== true) return { status: 'static-host' };
    return { status: 'live', data };
  } catch {
    return { status: 'static-host' };
  }
}

/**
 * Probes `/api/problem-bank/dynamic` for a freshly generated procedural problem sample.
 */
export async function probeDynamicProblemBank(
  courseId: CourseId,
  seed?: number,
  signal?: AbortSignal
): Promise<DynamicProblemPreviewResponse | null> {
  try {
    const params = new URLSearchParams({ courseId, count: '1' });
    if (typeof seed === 'number' && Number.isInteger(seed) && seed >= 1) {
      params.set('seed', String(seed));
    }
    const res = await gatewayFetch(
      `/api/problem-bank/dynamic?${params.toString()}`,
      { method: 'GET', signal },
      {
        expectedContentType: 'application/json',
        retryDelaysMs: [],
        timeoutMs: 4_000,
      }
    );
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!ct.includes('application/json')) return null;
    const data = (await res.json()) as DynamicProblemPreviewResponse;
    return data?.ok ? data : null;
  } catch {
    return null;
  }
}
