import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOfflineCourseManifest,
  OFFLINE_COURSE_IDS,
  type AssetSizeEntry,
} from '../../../scripts/vitePwaPrecachePlugin.ts';
import {
  downloadAllOfflinePacks,
  downloadCourseOfflinePack,
  evictCourseOfflinePack,
  formatPackBytes,
  inspectCachedCoursePacks,
  type OfflineCourseManifest,
} from './offlineCoursePacks.ts';

class MockCache {
  readonly store = new Map<string, Response>();

  async match(request: RequestInfo | URL): Promise<Response | undefined> {
    const key = typeof request === 'string' ? request : request instanceof URL ? request.href : request.url;
    return this.store.get(key)?.clone();
  }

  async put(request: RequestInfo | URL, response: Response): Promise<void> {
    const key = typeof request === 'string' ? request : request instanceof URL ? request.href : request.url;
    this.store.set(key, response.clone());
  }

  async delete(request: RequestInfo | URL): Promise<boolean> {
    const key = typeof request === 'string' ? request : request instanceof URL ? request.href : request.url;
    return this.store.delete(key);
  }

  async keys(): Promise<readonly Request[]> {
    return Array.from(this.store.keys()).map((url) => ({ url }) as Request);
  }
}

class MockCacheStorage {
  readonly caches = new Map<string, MockCache>();

  async open(cacheName: string): Promise<Cache> {
    let cache = this.caches.get(cacheName);
    if (!cache) {
      cache = new MockCache();
      this.caches.set(cacheName, cache);
    }
    return cache as unknown as Cache;
  }
}

const SAMPLE_ASSETS: readonly AssetSizeEntry[] = [
  { name: 'KaTeX_Main-Regular-abc.woff2', bytes: 26000 },
  { name: 'katex-vendor-def.js', bytes: 250000 },
  { name: 'codemirror-core-ghi.js', bytes: 68000 },
  { name: 'math-engine-jkl.js', bytes: 105000 },
  { name: 'curriculum-lessons-1.js', bytes: 140000 },
  { name: 'RustWorkbenchRuntime-2.js', bytes: 90000 },
  { name: 'math-ieee754-data-3.js', bytes: 240000 },
  { name: 'Ieee754VisualizerBundle-4.js', bytes: 27000 },
  { name: 'math-probability-data-5.js', bytes: 198000 },
  { name: 'ProbabilityVisualizerBundle-6.js', bytes: 76000 },
  { name: 'math-linalg-data-7.js', bytes: 164000 },
  { name: 'LinearAlgebraVisualizerBundle-8.js', bytes: 30000 },
  { name: 'math-engmath-data-9.js', bytes: 235000 },
  { name: 'EngineeringMathVisualizerBundle-10.js', bytes: 30000 },
  { name: 'math-signals-data-11.js', bytes: 209000 },
  { name: 'SignalsVisualizerBundle-12.js', bytes: 82000 },
  { name: 'math-microprocessor-data-13.js', bytes: 269000 },
  { name: 'MicroprocessorVisualizerBundle-14.js', bytes: 33000 },
  { name: 'math-german-reading-data-15.js', bytes: 273000 },
  { name: 'GermanReadingVisualizerBundle-16.js', bytes: 10000 },
  { name: 'index-shell.js', bytes: 58000 },
];

test('buildOfflineCourseManifest groups all 8 courses and KaTeX/shared assets with exact byte sums', () => {
  const manifest = buildOfflineCourseManifest('mastery-workbench-test123456', SAMPLE_ASSETS);

  assert.equal(manifest.cacheName, 'mastery-workbench-test123456');
  assert.deepEqual(manifest.sharedAssets.urls, [
    '/assets/KaTeX_Main-Regular-abc.woff2',
    '/assets/codemirror-core-ghi.js',
    '/assets/katex-vendor-def.js',
    '/assets/math-engine-jkl.js',
  ]);
  assert.equal(manifest.sharedAssets.totalBytes, 26000 + 250000 + 68000 + 105000);

  for (const courseId of OFFLINE_COURSE_IDS) {
    assert.equal(manifest.courses[courseId].urls.length, 2, `Expected 2 chunks for ${courseId}`);
    assert.ok(manifest.courses[courseId].totalBytes > 0, `Expected >0 bytes for ${courseId}`);
  }
  assert.equal(manifest.courses.rust.totalBytes, 230000);
  assert.equal(manifest.courses.ieee754.totalBytes, 267000);
  assert.equal(manifest.courses.probability.totalBytes, 274000);
  assert.equal(manifest.courses['linear-algebra'].totalBytes, 194000);
  assert.equal(manifest.courses['engineering-math'].totalBytes, 265000);
  assert.equal(manifest.courses['signals-systems'].totalBytes, 291000);
  assert.equal(manifest.courses.microprocessor.totalBytes, 302000);
  assert.equal(manifest.courses['german-reading'].totalBytes, 283000);
});

test('downloadCourseOfflinePack caches valid assets, rejects text/html poisoning, and updates inspection', async () => {
  const manifest: OfflineCourseManifest = buildOfflineCourseManifest(
    'mastery-workbench-abc1234567',
    SAMPLE_ASSETS
  );
  const mockStorage = new MockCacheStorage();
  const cacheStorage = mockStorage as unknown as CacheStorage;

  const poisonedFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes('Ieee754VisualizerBundle')) {
      return new Response('<!doctype html><html>SPA fallback</html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }
    return new Response('console.log("ok")', {
      status: 200,
      headers: { 'content-type': 'application/javascript' },
    });
  };

  const progressEvents: number[] = [];
  const firstRun = await downloadCourseOfflinePack(
    manifest,
    'ieee754',
    (p) => progressEvents.push(p.completed),
    { cacheStorage, fetchImpl: poisonedFetch }
  );

  assert.equal(firstRun.downloaded, 5);
  assert.equal(firstRun.skipped, 0);
  assert.deepEqual(firstRun.failed, ['/assets/Ieee754VisualizerBundle-4.js']);
  assert.equal(progressEvents.length, 6);

  const partialInspect = await inspectCachedCoursePacks(manifest, cacheStorage);
  assert.equal(partialInspect.courses.ieee754.status, 'partial');
  assert.equal(partialInspect.sharedReady, true);

  const cleanFetch: typeof fetch = async () =>
    new Response('export default 1;', {
      status: 200,
      headers: { 'content-type': 'application/javascript' },
    });

  const retryRun = await downloadCourseOfflinePack(manifest, 'ieee754', undefined, {
    cacheStorage,
    fetchImpl: cleanFetch,
  });
  assert.equal(retryRun.downloaded, 1);
  assert.equal(retryRun.skipped, 5);
  assert.deepEqual(retryRun.failed, []);

  const cachedInspect = await inspectCachedCoursePacks(manifest, cacheStorage);
  assert.equal(cachedInspect.courses.ieee754.status, 'cached');
  assert.equal(cachedInspect.courses.probability.status, 'not-cached');
  assert.equal(
    cachedInspect.totalCachedBytes,
    manifest.sharedAssets.totalBytes + manifest.courses.ieee754.totalBytes
  );
});

test('evictCourseOfflinePack removes only course-specific URLs while preserving core shell & shared assets', async () => {
  const manifest = buildOfflineCourseManifest('mastery-workbench-evict12345', SAMPLE_ASSETS);
  const mockStorage = new MockCacheStorage();
  const cacheStorage = mockStorage as unknown as CacheStorage;
  const cache = await mockStorage.open(manifest.cacheName);
  await cache.put('/assets/index-shell.js', new Response('shell', { headers: { 'content-type': 'application/javascript' } }));

  const cleanFetch: typeof fetch = async () =>
    new Response('ok', { status: 200, headers: { 'content-type': 'application/javascript' } });

  await downloadAllOfflinePacks(manifest, undefined, { cacheStorage, fetchImpl: cleanFetch });
  const before = await inspectCachedCoursePacks(manifest, cacheStorage);
  assert.equal(before.courses.probability.status, 'cached');
  assert.equal(before.courses.rust.status, 'cached');

  const evictedCount = await evictCourseOfflinePack(manifest, 'probability', cacheStorage);
  assert.equal(evictedCount, 2);

  const after = await inspectCachedCoursePacks(manifest, cacheStorage);
  assert.equal(after.courses.probability.status, 'not-cached');
  assert.equal(after.courses.rust.status, 'cached');
  assert.equal(after.sharedReady, true);
  assert.ok(await cache.match('/assets/index-shell.js'), 'Core app shell must remain cached');
  assert.equal(formatPackBytes(188416), '184 KB');
});
