import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DiscordIntegrationPanel } from '../../components/social/DiscordIntegrationPanel.tsx';
import {
  buildDiscordStudyEmbed,
  DEFAULT_DISCORD_INTEGRATION_CONFIG,
  DISCORD_INTEGRATION_STORAGE_KEY,
  isValidDiscordInviteOrChannelUrl,
  isValidDiscordWebhookUrl,
  loadDiscordIntegrationConfig,
  saveDiscordIntegrationConfig,
  sendDiscordStudyWebhook,
  type DiscordStudyEventKind,
} from './discordIntegration.ts';

const VALID_WEBHOOK = 'https://discord.com/api/webhooks/123456789012345678/AbCdEfGhIjKlMnOpQrStUvWxYz';
const VALID_LEGACY_WEBHOOK =
  'https://discordapp.com/api/webhooks/987654321098765432/token_1234-5678.abc';

test('isValidDiscordWebhookUrl accepts only official HTTPS Discord webhook endpoints', () => {
  assert.equal(isValidDiscordWebhookUrl(VALID_WEBHOOK), true);
  assert.equal(isValidDiscordWebhookUrl(VALID_LEGACY_WEBHOOK), true);
  assert.equal(isValidDiscordWebhookUrl(`  ${VALID_WEBHOOK}  `), true);

  const rejected = [
    '',
    'http://discord.com/api/webhooks/123456789012345678/AbCdEfGhIjKl',
    'https://evil.com/api/webhooks/123456789012345678/AbCdEfGhIjKl',
    'https://discord.com.evil.com/api/webhooks/123456789012345678/AbCdEfGhIjKl',
    'javascript:alert(1)',
    `${VALID_WEBHOOK}?wait=true`,
    `${VALID_WEBHOOK}#frag`,
    'https://discord.com/api/webhooks/not-digits/AbCdEfGhIjKl',
    'https://discord.com/api/webhooks/123456789012345678/short',
    'https://discord.com/api/webhooks/123456789012345678/abc..defghij',
  ];
  for (const url of rejected) {
    assert.equal(isValidDiscordWebhookUrl(url), false, `Expected rejection for: ${url}`);
  }
});

test('isValidDiscordInviteOrChannelUrl accepts only official HTTPS Discord invite and channel URLs', () => {
  assert.equal(isValidDiscordInviteOrChannelUrl('https://discord.gg/study-crew-2026'), true);
  assert.equal(isValidDiscordInviteOrChannelUrl('https://discord.com/invite/rust-study'), true);
  assert.equal(
    isValidDiscordInviteOrChannelUrl('https://discord.com/channels/123456789012/987654321098'),
    true
  );

  const rejected = [
    '',
    'http://discord.gg/study-crew',
    'https://evil.com/study-crew',
    'javascript:void(0)',
    'https://discord.gg/study-crew?ref=evil',
    'https://discord.com/channels/abc/12345',
    'https://discord.com/channels/12345',
    'https://discordapp.com/channels/12345/67890',
  ];
  for (const url of rejected) {
    assert.equal(isValidDiscordInviteOrChannelUrl(url), false, `Expected rejection for: ${url}`);
  }
});

test('buildDiscordStudyEmbed formats all 5 event kinds with course color and Mastery Workbench footer', () => {
  const kinds: readonly DiscordStudyEventKind[] = [
    'test',
    'pomodoro',
    'exam',
    'milestone',
    'daily-checkin',
  ];

  for (const kind of kinds) {
    const payload = buildDiscordStudyEmbed({
      kind,
      courseId: 'rust',
      displayName: 'Ada',
      durationMinutes: 25,
      scorePct: 92,
      streakDays: 5,
      masteryPct: 84,
      timestampIso: '2026-12-26T21:00:00.000Z',
    });

    assert.equal(payload.username, 'Mastery Workbench');
    assert.equal(payload.embeds.length, 1);
    const [embed] = payload.embeds;
    assert.equal(embed.color, 0xe05a2b);
    assert.equal(embed.footer.text, 'Mastery Workbench');
    assert.equal(embed.timestamp, '2026-12-26T21:00:00.000Z');
    assert.ok(embed.title.length > 0);
    assert.ok(embed.description.includes('Ada'));
    const fieldNames = embed.fields.map((f) => f.name);
    assert.deepEqual(fieldNames, ['Course', 'Duration', 'Score', 'Streak', 'Mastery']);
  }
});

test('sendDiscordStudyWebhook handles 204/200 success, 429 rate-limit, 4xx errors, and invalid URLs', async () => {
  let called = 0;
  const invalidRes = await sendDiscordStudyWebhook(
    { webhookUrl: 'https://evil.com/api/webhooks/1/abcdefghijkl', displayName: 'Ada' },
    { kind: 'test' },
    (async () => {
      called += 1;
      return new Response(null, { status: 204 });
    }) as typeof fetch
  );
  assert.equal(invalidRes.ok, false);
  assert.equal(called, 0);

  let capturedBody = '';
  const ok204 = await sendDiscordStudyWebhook(
    { webhookUrl: VALID_WEBHOOK, displayName: 'Ada' },
    { kind: 'pomodoro', courseId: 'microprocessor', durationMinutes: 50 },
    (async (_input, init) => {
      assert.equal(init?.method, 'POST');
      assert.equal((init?.headers as Record<string, string>)['Content-Type'], 'application/json');
      capturedBody = String(init?.body ?? '');
      return new Response(null, { status: 204 });
    }) as typeof fetch
  );
  assert.deepEqual(ok204, { ok: true, status: 204 });
  assert.ok(capturedBody.includes('Microprocessor Systems'));

  const rateLimited = await sendDiscordStudyWebhook(
    { webhookUrl: VALID_WEBHOOK, displayName: '' },
    { kind: 'exam', scorePct: 88 },
    (async () => new Response(null, { status: 429, headers: { 'Retry-After': '12' } })) as typeof fetch
  );
  assert.equal(rateLimited.ok, false);
  assert.equal(rateLimited.status, 429);
  assert.ok(!rateLimited.ok && rateLimited.error.includes('12s'));

  const notFound = await sendDiscordStudyWebhook(
    { webhookUrl: VALID_WEBHOOK, displayName: '' },
    { kind: 'milestone' },
    (async () => new Response(null, { status: 404 })) as typeof fetch
  );
  assert.equal(notFound.ok, false);
  assert.equal(notFound.status, 404);
});

test('saveDiscordIntegrationConfig and loadDiscordIntegrationConfig persist with strict opt-in defaults', () => {
  const backing = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => backing.get(key) ?? null,
    setItem: (key: string, value: string) => {
      backing.set(key, value);
    },
  };

  const initial = loadDiscordIntegrationConfig(mockStorage);
  assert.deepEqual(initial, DEFAULT_DISCORD_INTEGRATION_CONFIG);
  assert.equal(initial.autoPostPomodoro, false);
  assert.equal(initial.autoPostExams, false);

  saveDiscordIntegrationConfig(
    { webhookUrl: ` ${VALID_WEBHOOK} `, voiceChannelUrl: ' https://discord.gg/study-room ', displayName: ' Ada ', autoPostPomodoro: true, autoPostExams: false },
    mockStorage
  );
  assert.ok(backing.has(DISCORD_INTEGRATION_STORAGE_KEY));

  const reloaded = loadDiscordIntegrationConfig(mockStorage);
  assert.deepEqual(reloaded, {
    webhookUrl: VALID_WEBHOOK,
    voiceChannelUrl: 'https://discord.gg/study-room',
    displayName: 'Ada',
    autoPostPomodoro: true,
    autoPostExams: false,
  });
});

test('DiscordIntegrationPanel renders cleanly via SSR smoke test', () => {
  const html = renderToStaticMarkup(
    createElement(DiscordIntegrationPanel, {
      defaultCourseId: 'microprocessor',
      defaultDisplayName: 'Ada',
      progressSnapshot: { completedLessons: 4, totalLessons: 10, completedTasks: 12, totalTasks: 30 },
    })
  );
  assert.ok(html.includes('discord-integration-panel'));
  assert.ok(html.includes('Send Test Check-In'));
  assert.ok(html.includes('Share Current Progress Card to Discord'));
});
