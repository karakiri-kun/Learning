import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { StudyGroupsModal } from '../../components/social/StudyGroupsModal.tsx';
import { withMockLocalStorage } from '../../testUtils/mockStorage.ts';
import { noop, renderHtml } from '../../testUtils/ssrRender.ts';
import {
  clearCourseIrtStatsCache,
  createStudyGroup,
  fetchCourseIrtStats,
  formatIrtDifficultyBadge,
  joinStudyGroup,
} from './supabaseCommunityClient.ts';
import { SUPABASE_SESSION_KEY } from './supabaseRestPrimitives.ts';

function seedValidSession(localStorage: Storage): void {
  localStorage.setItem(
    SUPABASE_SESSION_KEY,
    JSON.stringify({
      accessToken: 'valid-jwt-token',
      refreshToken: 'refresh-tok',
      expiresAtMs: Date.now() + 600_000,
      user: { uid: 'user-123', email: 'ada@example.com', displayName: 'Ada Lovelace', photoUrl: '' },
    })
  );
}

test('formatIrtDifficultyBadge suppresses small samples (<10) and classifies pass rates accurately', () => {
  assert.equal(formatIrtDifficultyBadge(undefined), null);
  assert.equal(
    formatIrtDifficultyBadge({
      courseId: 'probability',
      problemId: 'p1',
      totalAttempts: 9,
      passCount: 4,
      passRate: 0.44,
      irtDifficultyLogit: 0.2,
    }),
    null
  );

  assert.deepEqual(
    formatIrtDifficultyBadge({
      courseId: 'probability',
      problemId: 'p2',
      totalAttempts: 18,
      passCount: 15,
      passRate: 0.83,
      irtDifficultyLogit: -1.5,
    }),
    { label: 'Accessible', tone: 'emerald', detail: '83% first-try pass · 18 learners' }
  );

  assert.deepEqual(
    formatIrtDifficultyBadge({
      courseId: 'probability',
      problemId: 'p3',
      totalAttempts: 14,
      passCount: 8,
      passRate: 0.57,
      irtDifficultyLogit: -0.28,
    }),
    { label: 'Moderate', tone: 'amber', detail: '57% first-try pass · 14 learners' }
  );

  assert.deepEqual(
    formatIrtDifficultyBadge({
      courseId: 'probability',
      problemId: 'p4',
      totalAttempts: 24,
      passCount: 10,
      passRate: 0.42,
      irtDifficultyLogit: 0.32,
    }),
    { label: 'Challenging', tone: 'rose', detail: '42% first-try pass · 24 learners' }
  );
});

test('createStudyGroup and joinStudyGroup call locked-down RPC endpoints with auth headers', async () => {
  await withMockLocalStorage(async (localStorage) => {
    seedValidSession(localStorage);
    const calls: Array<{ url: string; method?: string; headers: Record<string, string>; body: unknown }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ url, method: init?.method, headers, body });

      if (url.endsWith('/rest/v1/rpc/create_study_group')) {
        return new Response(
          JSON.stringify({
            id: 'grp-1',
            name: 'EE Study Crew',
            invite_code: 'abc123def456',
            course_id: 'microprocessor',
            created_by: 'user-123',
            created_at: '2026-12-25T00:00:00Z',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/rest/v1/rpc/join_study_group')) {
        return new Response(JSON.stringify('grp-1'), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('Not found', { status: 404 });
    };

    const created = await createStudyGroup(
      { name: 'EE Study Crew', courseId: 'microprocessor', displayName: 'Ada Lovelace' },
      mockFetch
    );
    assert.equal(created.id, 'grp-1');
    assert.equal(created.inviteCode, 'abc123def456');

    const joinedId = await joinStudyGroup({ inviteCode: 'abc123def456', displayName: 'Ada Lovelace' }, mockFetch);
    assert.equal(joinedId, 'grp-1');

    assert.equal(calls.length, 2);
    assert.match(calls[0].url, /\/rest\/v1\/rpc\/create_study_group$/);
    assert.match(calls[1].url, /\/rest\/v1\/rpc\/join_study_group$/);
    for (const call of calls) {
      assert.equal(call.method, 'POST');
      assert.equal(call.url.includes('/rest/v1/study_group_members'), false);
      assert.ok(call.headers.apikey.length > 0);
      assert.equal(call.headers.Authorization, 'Bearer valid-jwt-token');
    }
    assert.deepEqual(calls[0].body, {
      p_name: 'EE Study Crew',
      p_course_id: 'microprocessor',
      p_display_name: 'Ada Lovelace',
    });
    assert.deepEqual(calls[1].body, { p_invite_code: 'abc123def456', p_display_name: 'Ada Lovelace' });
  });
});

test('fetchCourseIrtStats caches per courseId, omits Authorization for publishable key, and degrades gracefully on network error', async () => {
  clearCourseIrtStatsCache();
  let fetchCount = 0;
  let capturedHeaders: Record<string, string> = {};
  const okFetch: typeof fetch = async (_input, init) => {
    fetchCount += 1;
    capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
    return new Response(
      JSON.stringify([
        { course_id: 'probability', problem_id: 'prob-1', total_attempts: 24, pass_count: 10, pass_rate: 0.42, irt_difficulty_logit: 0.32 },
      ]),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const first = await fetchCourseIrtStats('probability', okFetch);
  const second = await fetchCourseIrtStats('probability', okFetch);
  assert.equal(fetchCount, 1);
  assert.ok(typeof capturedHeaders.apikey === 'string' && capturedHeaders.apikey.length > 0);
  assert.equal(capturedHeaders.Accept, 'application/json');
  assert.equal('Authorization' in capturedHeaders, false);
  assert.equal('authorization' in capturedHeaders, false);
  assert.equal(first['prob-1']?.totalAttempts, 24);
  assert.equal(second['prob-1']?.passRate, 0.42);

  const offlineResult = await fetchCourseIrtStats('linear-algebra', async () => {
    throw new Error('Offline');
  });
  assert.deepEqual(offlineResult, {});
});

test('StudyGroupsModal SSR renders signed-out, signed-in, and closed states cleanly', () => {
  assert.equal(
    renderHtml(createElement(StudyGroupsModal, { isOpen: false, onClose: noop, user: null, onSignIn: noop })),
    ''
  );

  const signedOutHtml = renderHtml(
    createElement(StudyGroupsModal, { isOpen: true, onClose: noop, user: null, onSignIn: noop })
  );
  assert.match(signedOutHtml, /data-testid="study-groups-modal"/);
  assert.match(signedOutHtml, /data-testid="study-groups-signed-out"/);
  assert.match(signedOutHtml, /Sign in with Cloud Sync/);

  const signedInHtml = renderHtml(
    createElement(StudyGroupsModal, {
      isOpen: true,
      onClose: noop,
      user: { uid: 'u-1', email: 'ada@example.com', displayName: 'Ada', photoUrl: '' },
      onSignIn: noop,
      defaultCourseId: 'probability',
    })
  );
  assert.match(signedInHtml, /data-testid="study-groups-signed-in"/);
  assert.match(signedInHtml, /My Groups/);
  assert.match(signedInHtml, /Create Group/);
  assert.match(signedInHtml, /Join Group/);
});
