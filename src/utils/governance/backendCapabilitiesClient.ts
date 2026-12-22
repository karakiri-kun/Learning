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
  readonly versionTag: string;
}

export interface BackendCapabilitiesPayload {
  readonly ok: true;
  readonly runtime?: 'node-express' | 'cloudflare-worker';
  readonly aiProvider: 'local-only';
  readonly executionBackend: 'local-rustc' | 'rust-playground';
  readonly appVersion?: string;
  readonly schemaVersion?: number;
  readonly releaseDate?: string;
  readonly timestamp?: string;
  readonly uptimeMs?: number;
  readonly compiler?: {
    readonly backend: 'local-rustc' | 'rust-playground';
    readonly edition: string;
    readonly circuitState: 'healthy' | 'cooling-down';
    readonly cooldownRemainingMs: number;
    readonly activeJobs: number;
    readonly queuedJobs: number;
  };
  readonly load?: {
    readonly level: 'nominal' | 'elevated' | 'protective';
    readonly multiplier: number;
    readonly reasons: readonly string[];
  };
  readonly rateLimits?: Readonly<Record<string, BackendRateBudgetInfo>>;
  readonly courses?: readonly BackendCourseCapabilityInfo[];
  readonly totalProceduralFamilies?: number;
}

export type BackendCapabilitiesFetchResult =
  | { readonly status: 'live'; readonly data: BackendCapabilitiesPayload }
  | { readonly status: 'static-host' };

/**
 * Fetches live backend runtime capabilities (`/api/runtime/capabilities`), degrading
 * cleanly to `'static-host'` when deployed on static hosting without a JSON API.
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
