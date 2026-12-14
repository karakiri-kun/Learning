import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCloudBackendProvider } from './cloudPersistenceAdapter.ts';
import {
  buildSupabaseGoogleOAuthUrl,
  resolveSupabaseEnvConfig,
  SUPABASE_GOOGLE_CALENDAR_SCOPE,
} from './supabaseRestPrimitives.ts';
import { buildCramBktRows, buildFsrsCardRows } from './supabaseCloudAdapter.ts';
import {
  computeFittedStabilityScale,
  computeIrtDifficultyLogit,
} from './supabaseRelationalFeatures.ts';
import {
  acknowledgeOutboxKeys,
  listDirtyOutboxKeys,
  loadLocalFirstRecord,
  makeDirtyKey,
  mirrorLocalFirstRecord,
  resetLocalFirstOutboxForTest,
} from './localFirstOutboxDb.ts';

test('resolveCloudBackendProvider defaults to supabase and supports 1-flag rollback to firebase', () => {
  assert.equal(resolveCloudBackendProvider(''), 'supabase');
  assert.equal(resolveCloudBackendProvider('firebase'), 'firebase');
  assert.equal(resolveCloudBackendProvider('supabase'), 'supabase');
  assert.equal(resolveCloudBackendProvider('  SUPABASE '), 'supabase');
});

test('Supabase OAuth URL requests calendar.events scope and delta builders emit normalized Postgres rows', () => {
  assert.equal(resolveSupabaseEnvConfig({ url: '', anonKey: '' }), null);
  const cfg = resolveSupabaseEnvConfig({ url: 'https://demo.supabase.co/', anonKey: 'anon-123' });
  assert.deepEqual(cfg, { url: 'https://demo.supabase.co', anonKey: 'anon-123' });

  const oauthUrl = buildSupabaseGoogleOAuthUrl({
    supabaseUrl: 'https://demo.supabase.co/',
    redirectTo: 'https://gen-lang-client-0356877739.web.app/',
  });
  assert.ok(oauthUrl.includes('provider=google'));
  assert.ok(oauthUrl.includes(encodeURIComponent(SUPABASE_GOOGLE_CALENDAR_SCOPE)));

  const fsrsRows = buildFsrsCardRows('uid-1', {
    'microprocessor:mp-m3-p1': { s: 4.5, d: 5.2, due: 2000, last: 1000, r: 2, l: 0, st: 2 },
  });
  assert.equal(fsrsRows.length, 1);
  assert.equal(fsrsRows[0].course_id, 'microprocessor');
  assert.equal(fsrsRows[0].card_key, 'microprocessor:mp-m3-p1');

  const bktRows = buildCramBktRows('uid-1', {
    version: 1,
    byConceptId: {
      'mp-m4-flash-comp': {
        conceptId: 'mp-m4-flash-comp',
        stageId: 'mp-cram-s5',
        pMastery: 0.92,
        attempts: 4,
        correctCount: 4,
        consecutiveMisses: 0,
        streak: 3,
        taught: true,
        needsReTeach: false,
        nextSeedCounter: 5,
        lastPracticedAt: 5000,
      },
    },
  });
  assert.equal(bktRows.length, 1);
  assert.equal(bktRows[0].concept_id, 'mp-m4-flash-comp');
  assert.equal(bktRows[0].p_mastery, 0.92);

  // Phase 4 relational math parity (IRT logit + FSRS-6 stability scale)
  assert.ok(computeIrtDifficultyLogit(2, 10) > 0, 'Low pass rate yields positive IRT difficulty');
  assert.ok(computeIrtDifficultyLogit(9, 10) < 0, 'High pass rate yields negative (easier) IRT difficulty');
  assert.ok(computeFittedStabilityScale(0.95, 0.9) > 1.0, 'Exceeding target retention scales stability up');
  assert.ok(computeFittedStabilityScale(0.7, 0.9) < 1.0, 'Frequent lapses scale stability down');
});

test('localFirstOutboxDb mirrors heavy local stores, deduplicates dirty keys, and drains on acknowledge', async () => {
  resetLocalFirstOutboxForTest();

  mirrorLocalFirstRecord('scratch', 'microprocessor:mp-m3-p1', { calcText: '100', updatedAt: 10 }, 10);
  mirrorLocalFirstRecord('scratch', 'microprocessor:mp-m3-p1', { calcText: '120', updatedAt: 20 }, 20);
  mirrorLocalFirstRecord('mockHistory', 'run-1', { scorePct: 85 }, 15);
  mirrorLocalFirstRecord('cramSchedules', 'rbw_mp_cram_schedule_v1', { paceMode: 'balanced' }, 25);
  mirrorLocalFirstRecord('fsrsDeck', 'deck', { 'mp:m1': { s: 4 } }, 30);

  const allDirty = listDirtyOutboxKeys();
  assert.equal(allDirty.length, 4, 'Duplicate scratch key writes must collapse into 1 dirty entry');
  assert.equal(allDirty[0].dirtyKey, makeDirtyKey('mockHistory', 'run-1'));
  assert.equal(allDirty[1].dirtyKey, makeDirtyKey('scratch', 'microprocessor:mp-m3-p1'));

  const loadedScratch = await loadLocalFirstRecord<{ calcText: string }>('scratch', 'microprocessor:mp-m3-p1');
  assert.equal(loadedScratch?.calcText, '120');

  acknowledgeOutboxKeys([
    makeDirtyKey('scratch', 'microprocessor:mp-m3-p1'),
    makeDirtyKey('mockHistory', 'run-1'),
  ]);

  const remaining = listDirtyOutboxKeys();
  assert.equal(remaining.length, 2);
  assert.deepEqual(
    remaining.map((r) => r.namespace),
    ['cramSchedules', 'fsrsDeck']
  );

  resetLocalFirstOutboxForTest();
});
