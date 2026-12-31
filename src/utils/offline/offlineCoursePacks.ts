import type { CourseId } from '../../types/course.ts';

export interface OfflineAssetPack { urls: string[]; totalBytes: number; }
export interface OfflineCourseManifest {
  cacheName: string;
  sharedAssets: OfflineAssetPack;
  courses: Record<CourseId, OfflineAssetPack>;
}
export type CourseOfflineStatus = 'cached' | 'partial' | 'not-cached';
export interface CoursePackInspection {
  courseId: CourseId;
  status: CourseOfflineStatus;
  cachedCount: number;
  totalCount: number;
  packBytes: number;
  cachedBytes: number;
}
export interface OfflinePacksInspectionResult {
  sharedReady: boolean;
  sharedCachedCount: number;
  sharedTotalCount: number;
  courses: Record<CourseId, CoursePackInspection>;
  totalCachedBytes: number;
}
export interface OfflineDownloadProgress {
  completed: number;
  total: number;
  currentUrl: string;
  courseId?: CourseId;
}
export interface OfflineDownloadResult { downloaded: number; skipped: number; failed: string[]; }
export interface OfflinePackDeps { cacheStorage?: CacheStorage; fetchImpl?: typeof fetch; }

const ALL_COURSE_IDS: readonly CourseId[] = [
  'rust', 'ieee754', 'probability', 'linear-algebra',
  'engineering-math', 'signals-systems', 'microprocessor', 'german-reading',
];
const MANIFEST_STORAGE_KEY = 'mastery_offline_manifest_v1';
const DOWNLOAD_BATCH_SIZE = 4;

const resolveCaches = (override?: CacheStorage): CacheStorage | null =>
  override ?? (typeof window !== 'undefined' && 'caches' in window ? window.caches : null);

function normalizePath(rawUrl: string): string {
  if (rawUrl.startsWith('/')) return rawUrl.split(/[?#]/)[0];
  try { return new URL(rawUrl).pathname; } catch { return rawUrl; }
}

function isValidManifest(value: unknown): value is OfflineCourseManifest {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  const shared = obj.sharedAssets as Record<string, unknown> | undefined;
  return (
    typeof obj.cacheName === 'string' &&
    obj.cacheName.startsWith('mastery-workbench-') &&
    Boolean(shared && Array.isArray(shared.urls) && typeof shared.totalBytes === 'number') &&
    Boolean(obj.courses && typeof obj.courses === 'object')
  );
}

export function formatPackBytes(bytes: number): string {
  const safe = Math.max(0, bytes);
  if (safe < 1024) return `${Math.round(safe)} B`;
  const kb = safe / 1024;
  return kb < 1024 ? `${Math.round(kb)} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

export async function fetchOfflineManifest(
  fetchImpl: typeof fetch = globalThis.fetch
): Promise<OfflineCourseManifest | null> {
  try {
    const res = await fetchImpl('/offline-manifest.json', { cache: 'no-cache', signal: AbortSignal.timeout(15_000) });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (res.ok && !ct.includes('text/html')) {
      const data: unknown = await res.json();
      if (isValidManifest(data)) {
        try { globalThis.localStorage?.setItem(MANIFEST_STORAGE_KEY, JSON.stringify(data)); } catch { /* ignore */ }
        return data;
      }
    }
  } catch { /* fall through to cached manifest */ }
  try {
    const cached = globalThis.localStorage?.getItem(MANIFEST_STORAGE_KEY);
    if (cached) {
      const parsed: unknown = JSON.parse(cached);
      if (isValidManifest(parsed)) return parsed;
    }
  } catch { /* ignore */ }
  return null;
}

export async function inspectCachedCoursePacks(
  manifest: OfflineCourseManifest,
  cacheStorage?: CacheStorage
): Promise<OfflinePacksInspectionResult> {
  const cachesApi = resolveCaches(cacheStorage);
  const cachedPaths = new Set<string>();
  if (cachesApi) {
    try {
      const cache = await cachesApi.open(manifest.cacheName);
      for (const req of await cache.keys()) cachedPaths.add(normalizePath(req.url));
    } catch { /* ignore */ }
  }

  const sharedUrls = manifest.sharedAssets.urls;
  const sharedCachedCount = sharedUrls.filter((u) => cachedPaths.has(normalizePath(u))).length;
  const sharedReady = sharedUrls.length === 0 || sharedCachedCount === sharedUrls.length;
  let totalCachedBytes = sharedUrls.length > 0
    ? Math.round(manifest.sharedAssets.totalBytes * (sharedCachedCount / sharedUrls.length))
    : 0;

  const courses = {} as Record<CourseId, CoursePackInspection>;
  for (const courseId of ALL_COURSE_IDS) {
    const pack = manifest.courses[courseId] ?? { urls: [], totalBytes: 0 };
    const ownCachedCount = pack.urls.filter((u) => cachedPaths.has(normalizePath(u))).length;
    const combinedUrls = Array.from(new Set([...sharedUrls, ...pack.urls]));
    const combinedCachedCount = combinedUrls.filter((u) => cachedPaths.has(normalizePath(u))).length;
    const cachedBytes = pack.urls.length > 0 ? Math.round(pack.totalBytes * (ownCachedCount / pack.urls.length)) : 0;
    totalCachedBytes += cachedBytes;

    const status: CourseOfflineStatus =
      combinedUrls.length > 0 && combinedCachedCount === combinedUrls.length
        ? 'cached'
        : ownCachedCount > 0 ? 'partial' : 'not-cached';

    courses[courseId] = {
      courseId, status, cachedCount: combinedCachedCount,
      totalCount: combinedUrls.length, packBytes: pack.totalBytes, cachedBytes,
    };
  }
  return { sharedReady, sharedCachedCount, sharedTotalCount: sharedUrls.length, courses, totalCachedBytes };
}

async function cacheUrlList(
  manifest: OfflineCourseManifest,
  urls: readonly string[],
  onProgress?: (progress: OfflineDownloadProgress) => void,
  deps?: OfflinePackDeps,
  courseId?: CourseId
): Promise<OfflineDownloadResult> {
  const cachesApi = resolveCaches(deps?.cacheStorage);
  const fetchImpl = deps?.fetchImpl ?? globalThis.fetch;
  const uniqueUrls = Array.from(new Set(urls));
  if (!cachesApi) return { downloaded: 0, skipped: 0, failed: [...uniqueUrls] };

  const cache = await cachesApi.open(manifest.cacheName);
  let downloaded = 0;
  let skipped = 0;
  let completed = 0;
  const failed: string[] = [];

  for (let i = 0; i < uniqueUrls.length; i += DOWNLOAD_BATCH_SIZE) {
    await Promise.all(
      uniqueUrls.slice(i, i + DOWNLOAD_BATCH_SIZE).map(async (url) => {
        try {
          const existing = await cache.match(url);
          const existingCt = (existing?.headers.get('content-type') || '').toLowerCase();
          if (existing && !existingCt.includes('text/html')) { skipped += 1; return; }
          const res = await fetchImpl(url, { signal: AbortSignal.timeout(15_000) });
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (!res.ok || ct.includes('text/html')) { failed.push(url); return; }
          await cache.put(url, res.clone());
          downloaded += 1;
        } catch {
          failed.push(url);
        } finally {
          completed += 1;
          onProgress?.({ completed, total: uniqueUrls.length, currentUrl: url, courseId });
        }
      })
    );
  }
  return { downloaded, skipped, failed };
}

export async function downloadCourseOfflinePack(
  manifest: OfflineCourseManifest,
  courseId: CourseId,
  onProgress?: (progress: OfflineDownloadProgress) => void,
  deps?: OfflinePackDeps
): Promise<OfflineDownloadResult> {
  const coursePack = manifest.courses[courseId] ?? { urls: [], totalBytes: 0 };
  return cacheUrlList(manifest, [...manifest.sharedAssets.urls, ...coursePack.urls], onProgress, deps, courseId);
}

export async function downloadAllOfflinePacks(
  manifest: OfflineCourseManifest,
  onProgress?: (progress: OfflineDownloadProgress) => void,
  deps?: OfflinePackDeps
): Promise<OfflineDownloadResult> {
  const allUrls = [...manifest.sharedAssets.urls, ...ALL_COURSE_IDS.flatMap((id) => manifest.courses[id]?.urls ?? [])];
  return cacheUrlList(manifest, allUrls, onProgress, deps);
}

export async function evictCourseOfflinePack(
  manifest: OfflineCourseManifest,
  courseId: CourseId,
  cacheStorage?: CacheStorage
): Promise<number> {
  const cachesApi = resolveCaches(cacheStorage);
  if (!cachesApi) return 0;
  const protectedPaths = new Set<string>([
    ...manifest.sharedAssets.urls.map(normalizePath),
    ...ALL_COURSE_IDS.filter((id) => id !== courseId).flatMap((id) =>
      (manifest.courses[id]?.urls ?? []).map(normalizePath)
    ),
  ]);
  const cache = await cachesApi.open(manifest.cacheName);
  let evicted = 0;
  for (const url of manifest.courses[courseId]?.urls ?? []) {
    if (!protectedPaths.has(normalizePath(url)) && (await cache.delete(url))) evicted += 1;
  }
  return evicted;
}
