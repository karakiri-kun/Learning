import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSupabaseGoogleOAuthUrl,
  resolveSupabaseEnvConfig,
  SUPABASE_GOOGLE_CALENDAR_SCOPE,
} from './supabaseRestPrimitives.ts';
import { buildCramBktRows, buildFsrsCardRows } from './supabaseCloudAdapter.ts';
import {
  FSRS_DECK_STORAGE_KEY,
  saveFsrsDeckToStorage,
} from '../fsrs/fsrsStorage.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import {
  acknowledgeOutboxKeys,
  listDirtyOutboxKeys,
  loadLocalFirstRecord,
  makeDirtyKey,
  mirrorLocalFirstRecord,
  resetLocalFirstOutboxForTest,
} from './localFirstOutboxDb.ts';

test('Supabase OAuth URL uses least-privilege scopes by default and delta builders emit normalized Postgres rows', () => {
  assert.equal(resolveSupabaseEnvConfig({ url: '', anonKey: '' }), null);
  const cfg = resolveSupabaseEnvConfig({ url: 'https://demo.supabase.co/', anonKey: 'anon-123' });
  assert.deepEqual(cfg, { url: 'https://demo.supabase.co', anonKey: 'anon-123' });

  const oauthUrl = buildSupabaseGoogleOAuthUrl({
    supabaseUrl: 'https://demo.supabase.co/',
    redirectTo: 'https://gen-lang-client-0356877739.web.app/',
  });
  assert.ok(oauthUrl.includes('provider=google'));
  assert.equal(oauthUrl.includes(encodeURIComponent(SUPABASE_GOOGLE_CALENDAR_SCOPE)), false);

  const calendarOauthUrl = buildSupabaseGoogleOAuthUrl({
    supabaseUrl: 'https://demo.supabase.co/',
    redirectTo: 'https://gen-lang-client-0356877739.web.app/',
    includeCalendarScope: true,
  });
  assert.ok(calendarOauthUrl.includes(encodeURIComponent(SUPABASE_GOOGLE_CALENDAR_SCOPE)));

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

test('saveFsrsDeckToStorage cloud source hydrates localStorage without dirtying outbox or echoing dirty event', () => {
  resetLocalFirstOutboxForTest();

  const store = new Map<string, string>();
  const dispatchedEvents: string[] = [];
  const originalWindow = (globalThis as { window?: unknown }).window;

  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
    dispatchEvent: (event: Event) => {
      dispatchedEvents.push(event.type);
      return true;
    },
  };

  try {
    const sampleDeck: FsrsDeck = {
      'microprocessor:mp-m3-p1': {
        s: 4.5,
        d: 5.2,
        due: 2000,
        last: 1000,
        r: 2,
        l: 0,
        st: 2,
      },
    };

    // Local save enqueues fsrsDeck:deck and dispatches rbw:cloud-state-dirty
    saveFsrsDeckToStorage(sampleDeck, 'local');
    assert.ok(store.has(FSRS_DECK_STORAGE_KEY));
    assert.deepEqual(
      listDirtyOutboxKeys().map((e) => e.dirtyKey),
      ['fsrsDeck:deck']
    );
    assert.deepEqual(dispatchedEvents, ['rbw:cloud-state-dirty']);

    // Cloud hydration writes to localStorage, clears fsrsDeck:deck from outbox, and does NOT dispatch dirty event
    const hydratedDeck: FsrsDeck = {
      ...sampleDeck,
      'signals-systems:ss-m1-p1': {
        s: 6.0,
        d: 4.8,
        due: 5000,
        last: 3000,
        r: 3,
        l: 0,
        st: 2,
      },
    };
    saveFsrsDeckToStorage(hydratedDeck, 'cloud');
    const persisted = JSON.parse(store.get(FSRS_DECK_STORAGE_KEY) ?? '{}') as FsrsDeck;
    assert.ok(persisted['signals-systems:ss-m1-p1']);
    assert.deepEqual(listDirtyOutboxKeys(), []);
    assert.deepEqual(dispatchedEvents, ['rbw:cloud-state-dirty']);
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
    resetLocalFirstOutboxForTest();
  }
});
