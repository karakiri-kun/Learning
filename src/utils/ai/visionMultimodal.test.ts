import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LOCAL_AI_CONFIG,
  requestLocalLlmJson,
  streamLocalLlmChat,
  type LocalChatContentPart,
  type LocalChatMessage,
} from './localLlmClient.ts';
import {
  ALLOWED_VISION_IMAGE_TYPES,
  computeScaledDimensions,
  MAX_VISION_IMAGE_BYTES,
  validateVisionImageFile,
} from './imageResizeClient.ts';
import {
  sanitizeStoredMentorMessages,
  stripTransientMentorAttachments,
} from '../mentorHistorySanitizer.ts';
import {
  loadStoredMentorMessages,
  persistMentorMessages,
} from '../../hooks/useMasteryMentor.ts';
import type { MentorMessage } from '../mentor/mentorSnapshot.ts';
import { withMockLocalStorage } from '../../testUtils/mockStorage.ts';

function makeSseStream(chunks: readonly string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

test('streamLocalLlmChat forwards multimodal LocalChatContentPart[] (text + image_url) cleanly to localhost', async () => {
  const origFetch = globalThis.fetch;
  const capturedUrls: string[] = [];
  const capturedBodies: Array<Record<string, unknown>> = [];

  globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
    capturedUrls.push(String(url));
    capturedBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
    return new Response(
      makeSseStream([
        'data: {"choices":[{"delta":{"content":"Line 2 drops the minus sign. "}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"Check the chain rule factor."}}]}\n\ndata: [DONE]\n\n',
      ]),
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
    );
  }) as typeof fetch;

  try {
    const sampleDataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
    const parts: readonly LocalChatContentPart[] = [
      { type: 'text', text: 'Where does my derivation go wrong?' },
      { type: 'image_url', image_url: { url: sampleDataUrl } },
    ];
    const messages: LocalChatMessage[] = [
      {
        role: 'system',
        content: 'Inspect the attached image step-by-step; pinpoint the exact line where reasoning drifts.',
      },
      { role: 'user', content: parts },
    ];

    const streamedChunks: string[] = [];
    const res = await streamLocalLlmChat({
      config: { ...DEFAULT_LOCAL_AI_CONFIG, mode: 'local' },
      messages,
      onToken: (visible) => streamedChunks.push(visible),
    });

    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.text, 'Line 2 drops the minus sign. Check the chain rule factor.');
    }
    assert.ok(streamedChunks.length >= 1);
    assert.equal(capturedUrls[0], 'http://localhost:11434/v1/chat/completions');

    const sentMessages = capturedBodies[0]?.messages as Array<{
      role: string;
      content: unknown;
    }>;
    assert.equal(sentMessages.length, 2);
    assert.equal(typeof sentMessages[0].content, 'string');
    assert.deepEqual(sentMessages[1], {
      role: 'user',
      content: [
        { type: 'text', text: 'Where does my derivation go wrong?' },
        { type: 'image_url', image_url: { url: sampleDataUrl } },
      ],
    });
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('multimodal image_url requests are blocked for non-localhost endpoints (zero external uploads)', async () => {
  const origFetch = globalThis.fetch;
  let fetchCalled = false;
  globalThis.fetch = (async () => {
    fetchCalled = true;
    return new Response('', { status: 200 });
  }) as typeof fetch;

  try {
    const remoteConfig = {
      ...DEFAULT_LOCAL_AI_CONFIG,
      mode: 'local' as const,
      baseUrl: 'https://api.example.com/v1',
    };
    const multimodalMessages: LocalChatMessage[] = [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Check this circuit' },
          { type: 'image_url', image_url: { url: 'data:image/png;base64,iVBORw0KGgo=' } },
        ],
      },
    ];

    const streamRes = await streamLocalLlmChat({
      config: remoteConfig,
      messages: multimodalMessages,
      onToken: () => {},
    });
    assert.equal(streamRes.ok, false);
    if (!streamRes.ok) assert.match(streamRes.error, /localhost/i);

    const jsonRes = await requestLocalLlmJson({
      config: remoteConfig,
      messages: multimodalMessages,
    });
    assert.equal(jsonRes.ok, false);
    if (!jsonRes.ok) assert.match(jsonRes.error, /localhost/i);

    assert.equal(fetchCalled, false, 'fetch must never be called for remote multimodal image uploads');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('validateVisionImageFile enforces allowed MIME types and 15 MB limit, and computeScaledDimensions preserves aspect ratio', () => {
  for (const mime of ALLOWED_VISION_IMAGE_TYPES) {
    assert.deepEqual(validateVisionImageFile({ type: mime, size: 1024 * 500 }), { ok: true });
  }

  const badMime = validateVisionImageFile({ type: 'application/pdf', size: 2048 });
  assert.equal(badMime.ok, false);
  if (!badMime.ok) assert.match(badMime.error, /PNG, JPEG, or WebP/i);

  const svgMime = validateVisionImageFile({ type: 'image/svg+xml', size: 2048 });
  assert.equal(svgMime.ok, false);

  const tooLarge = validateVisionImageFile({
    type: 'image/jpeg',
    size: MAX_VISION_IMAGE_BYTES + 1,
  });
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) assert.match(tooLarge.error, /15 MB/i);

  const emptyFile = validateVisionImageFile({ type: 'image/png', size: 0 });
  assert.equal(emptyFile.ok, false);

  assert.deepEqual(computeScaledDimensions(2048, 1024, 1024), { width: 1024, height: 512 });
  assert.deepEqual(computeScaledDimensions(1500, 3000, 1024), { width: 512, height: 1024 });
  assert.deepEqual(computeScaledDimensions(640, 480, 1024), { width: 640, height: 480 });
});

test('mentor history persistence strips raw base64 dataUrl while keeping lightweight attachment metadata', async () => {
  const bigBase64 = `data:image/jpeg;base64,${'A'.repeat(25_000)}`;
  const liveMessages: MentorMessage[] = [
    {
      id: 'user-1',
      role: 'user',
      content: 'Check my integration by parts step 3',
      attachment: {
        label: 'homework-page.jpg',
        width: 1024,
        height: 768,
        byteSize: 48_200,
      },
      transientImageDataUrl: bigBase64,
      createdAt: 1_700_000_000_000,
    },
    {
      id: 'mentor-1',
      role: 'mentor',
      title: 'Local Coach (gemma4:e4b)',
      content: 'Look closely at the sign of $dv$ on line 3.',
      createdAt: 1_700_000_001_000,
    },
  ];

  const stripped = stripTransientMentorAttachments(liveMessages);
  assert.equal(stripped[0].transientImageDataUrl, undefined);
  assert.deepEqual(stripped[0].attachment, {
    label: 'homework-page.jpg',
    width: 1024,
    height: 768,
    byteSize: 48_200,
  });

  await withMockLocalStorage(async (memStorage) => {
    persistMentorMessages(liveMessages);
    const rawStored = memStorage.getItem('rbw.mentorHistory.v1') ?? '';
    assert.ok(rawStored.length > 0);
    assert.ok(!rawStored.includes('data:image/'), 'localStorage must never contain raw image dataUrl');
    assert.ok(!rawStored.includes('transientImageDataUrl'));
    assert.ok(rawStored.includes('homework-page.jpg'));

    const reloaded = loadStoredMentorMessages();
    assert.equal(reloaded.length, 2);
    assert.equal(reloaded[0].transientImageDataUrl, undefined);
    assert.deepEqual(reloaded[0].attachment, {
      label: 'homework-page.jpg',
      width: 1024,
      height: 768,
      byteSize: 48_200,
    });
  });

  // Also ensure sanitizer rejects data:image/ smuggled into attachment.label
  const sanitized = sanitizeStoredMentorMessages([
    {
      id: 'user-2',
      role: 'user',
      content: 'Check this',
      attachment: { label: 'data:image/png;base64,AAAA' },
      transientImageDataUrl: bigBase64,
      createdAt: 1_700_000_002_000,
    },
  ]);
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].attachment, undefined);
  assert.equal(sanitized[0].transientImageDataUrl, undefined);
});
