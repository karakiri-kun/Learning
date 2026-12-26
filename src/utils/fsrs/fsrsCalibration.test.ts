import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  clampStabilityScale,
  estimateLocalFsrsProfile,
  fetchCloudFsrsProfile,
  FSRS_CALIBRATION_STORAGE_KEY,
  loadFsrsCalibrationProfile,
  MAX_STABILITY_SCALE,
  MIN_STABILITY_SCALE,
  saveFsrsCalibrationProfile,
} from './fsrsCalibration.ts';
import { MS_PER_DAY, scheduleFsrsCard } from './fsrsEngine.ts';
import { FsrsCalibrationCard } from '../../components/retention/FsrsCalibrationCard.tsx';
import { SUPABASE_SESSION_KEY } from '../storage/supabaseRestPrimitives.ts';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

test('estimateLocalFsrsProfile handles high-retention (>95%), low-retention (<75%), and cold-start (<8 reviews)', () => {
  // Cold-start (< 8 reviews) -> scale 1.0, isCalibrated: false
  const cold = estimateLocalFsrsProfile([
    { reps: 4, lapses: 0, stability: 5 },
    { reps: 3, lapses: 2, stability: 1.5 },
  ]);
  assert.equal(cold.reviewCount, 7);
  assert.equal(cold.isCalibrated, false);
  assert.equal(cold.fittedStabilityScale, 1.0);
  assert.equal(cold.source, 'local');

  // High-retention (>95%) -> scale > 1.0
  const high = estimateLocalFsrsProfile(
    [
      { s: 12, d: 4, due: 0, last: 0, r: 20, l: 0, st: 2 },
      { s: 10, d: 4.5, due: 0, last: 0, r: 20, l: 1, st: 2 },
    ],
    0.9
  );
  assert.equal(high.reviewCount, 40);
  assert.equal(high.isCalibrated, true);
  assert.ok(high.empiricalPassRate > 0.95, `Expected >0.95, got ${high.empiricalPassRate}`);
  assert.ok(high.fittedStabilityScale > 1.0, `Expected scale > 1.0, got ${high.fittedStabilityScale}`);
  assert.ok(high.fittedStabilityScale <= MAX_STABILITY_SCALE);

  // Low-retention (<75%) -> scale < 1.0
  const low = estimateLocalFsrsProfile(
    [
      { reps: 15, lapses: 5, stability: 2 },
      { reps: 15, lapses: 4, stability: 2.5 },
    ],
    0.9
  );
  assert.equal(low.reviewCount, 30);
  assert.equal(low.isCalibrated, true);
  assert.ok(low.empiricalPassRate < 0.75, `Expected <0.75, got ${low.empiricalPassRate}`);
  assert.ok(low.fittedStabilityScale < 1.0, `Expected scale < 1.0, got ${low.fittedStabilityScale}`);
  assert.ok(low.fittedStabilityScale >= MIN_STABILITY_SCALE);
});

test('clampStabilityScale and estimateLocalFsrsProfile strictly enforce [0.65, 1.50] bounds', () => {
  assert.equal(clampStabilityScale(0.1), 0.65);
  assert.equal(clampStabilityScale(0.65), 0.65);
  assert.equal(clampStabilityScale(1.14), 1.14);
  assert.equal(clampStabilityScale(1.5), 1.5);
  assert.equal(clampStabilityScale(4.2), 1.5);
  assert.equal(clampStabilityScale(Number.NaN), 1.0);

  // Extreme 0% pass rate clamps to 0.65
  const floorProfile = estimateLocalFsrsProfile([{ reps: 20, lapses: 20, stability: 0.5 }], 0.95);
  assert.equal(floorProfile.fittedStabilityScale, 0.65);

  // Extreme 100% pass rate with low target + high stability clamps to 1.50
  const ceilProfile = estimateLocalFsrsProfile([{ reps: 30, lapses: 0, stability: 120 }], 0.75);
  assert.equal(ceilProfile.fittedStabilityScale, 1.5);
});

test('scheduleFsrsCard applies stabilityScale proportionally to scheduled interval and preserves default 1.0', () => {
  const t0 = 1_750_000_000_000;
  const existing = { s: 4.0, d: 5.0, due: t0, last: t0 - 4 * MS_PER_DAY, r: 2, l: 0, st: 2 as const };

  const baselineDefault = scheduleFsrsCard(existing, 3, t0, 0.9);
  const baselineExplicit = scheduleFsrsCard(existing, 3, t0, 0.9, 1.0);
  assert.deepEqual(baselineDefault, baselineExplicit);

  const boosted = scheduleFsrsCard(existing, 3, t0, 0.9, 1.25);
  const tightened = scheduleFsrsCard(existing, 3, t0, 0.9, 0.75);

  const baseInterval = baselineDefault.due - t0;
  const boostedInterval = boosted.due - t0;
  const tightenedInterval = tightened.due - t0;

  assert.ok(Math.abs(boostedInterval / baseInterval - 1.25) < 0.02);
  assert.ok(Math.abs(tightenedInterval / baseInterval - 0.75) < 0.02);

  // Out-of-bounds scale is clamped to [0.65, 1.50]
  const clampedHigh = scheduleFsrsCard(existing, 3, t0, 0.9, 5.0);
  const exactHigh = scheduleFsrsCard(existing, 3, t0, 0.9, 1.5);
  assert.deepEqual(clampedHigh, exactHigh);

  const clampedLow = scheduleFsrsCard(existing, 3, t0, 0.9, 0.1);
  const exactLow = scheduleFsrsCard(existing, 3, t0, 0.9, 0.65);
  assert.deepEqual(clampedLow, exactLow);
});

test('fetchCloudFsrsProfile uses session Bearer token when signed in and falls back locally when signed out', async () => {
  const prevWindow = (globalThis as unknown as { window?: unknown }).window;
  const storage = createMemoryStorage();
  (globalThis as unknown as { window: unknown }).window = { localStorage: storage };

  try {
    // Signed out -> must NOT call fetch and must fall back to local estimate
    let fetchCalls = 0;
    const offlineProfile = await fetchCloudFsrsProfile({
      targetRetention: 0.9,
      localCards: [{ reps: 20, lapses: 1, stability: 10 }],
      fetchImpl: (async () => {
        fetchCalls += 1;
        return new Response('{}', { status: 200 });
      }) as typeof fetch,
    });
    assert.equal(fetchCalls, 0);
    assert.equal(offlineProfile.source, 'local');
    assert.equal(offlineProfile.isCalibrated, true);
    assert.ok(storage.getItem(FSRS_CALIBRATION_STORAGE_KEY));

    // Signed in -> calls POST /rest/v1/rpc/compute_my_fsrs_profile with user JWT (never anonKey as Bearer)
    storage.setItem(
      SUPABASE_SESSION_KEY,
      JSON.stringify({
        accessToken: 'user-jwt-token-123',
        expiresAtMs: Date.now() + 600_000,
        user: { uid: 'u-1', email: 'learner@example.com', displayName: 'Learner', photoUrl: '' },
      })
    );

    let capturedUrl = '';
    let capturedAuth = '';
    let capturedBody = '';
    const cloudProfile = await fetchCloudFsrsProfile({
      targetRetention: 0.95,
      fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
        capturedUrl = String(url);
        const headers = init?.headers as Record<string, string>;
        capturedAuth = headers?.Authorization ?? '';
        capturedBody = String(init?.body ?? '');
        return new Response(
          JSON.stringify({
            target_retention: 0.95,
            empirical_pass_rate: 0.97,
            fitted_stability_scale: 1.18,
            review_count: 42,
            updated_at: '2026-12-26T00:00:00Z',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch,
    });

    assert.match(capturedUrl, /\/rest\/v1\/rpc\/compute_my_fsrs_profile$/);
    assert.equal(capturedAuth, 'Bearer user-jwt-token-123');
    assert.deepEqual(JSON.parse(capturedBody), { p_target_retention: 0.95 });
    assert.equal(cloudProfile.source, 'cloud');
    assert.equal(cloudProfile.fittedStabilityScale, 1.18);
    assert.equal(cloudProfile.reviewCount, 42);

    // Persisted profile reloads cleanly
    const reloaded = loadFsrsCalibrationProfile();
    assert.equal(reloaded.source, 'cloud');
    assert.equal(reloaded.fittedStabilityScale, 1.18);

    // saveFsrsCalibrationProfile clamps out-of-range persisted values
    const clamped = saveFsrsCalibrationProfile({ ...reloaded, fittedStabilityScale: 9.9 });
    assert.equal(clamped.fittedStabilityScale, 1.5);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as unknown as { window?: unknown }).window;
    } else {
      (globalThis as unknown as { window: unknown }).window = prevWindow;
    }
  }
});

test('FsrsCalibrationCard SSR-renders metrics, SVG forgetting curve, target retention selector, and Recalibrate Now', () => {
  const html = renderToStaticMarkup(
    React.createElement(FsrsCalibrationCard, {
      deck: {},
      initialProfile: {
        targetRetention: 0.9,
        empiricalPassRate: 0.94,
        fittedStabilityScale: 1.14,
        reviewCount: 25,
        isCalibrated: true,
        source: 'cloud',
        updatedAt: Date.now(),
      },
    })
  );
  assert.match(html, /data-testid="fsrs-calibration-card"/);
  assert.match(html, /Cloud Fitted/);
  assert.match(html, /1\.14×/);
  assert.match(html, /data-testid="fsrs-calibration-curve-svg"/);
  assert.match(html, /data-testid="fsrs-target-retention-85"/);
  assert.match(html, /data-testid="fsrs-target-retention-90"/);
  assert.match(html, /data-testid="fsrs-target-retention-95"/);
  assert.match(html, /Recalibrate Now/);
});
