import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LOCAL_AI_CONFIG,
  requestLocalLlmWithTools,
} from './localLlmClient.ts';
import {
  buildToolMentorActions,
  buildToolVerificationBadges,
  executeMentorTool,
  inspectLearnerWeaknessesTool,
  MENTOR_TOOL_DEFINITIONS,
  scheduleReviewBlockTool,
  verifyMathExpressionTool,
} from './mentorTools.ts';
import {
  deleteMentorMemory,
  distillMentorInsight,
  fetchCloudMentorMemories,
  loadMentorMemories,
  MAX_MENTOR_MEMORIES,
  retrieveRelevantMemories,
  saveCloudMentorMemory,
  saveMentorMemory,
  togglePinMentorMemory,
} from '../mentor/mentorMemoryStore.ts';
import { FSRS_DECK_STORAGE_KEY } from '../fsrs/fsrsStorage.ts';
import { withMockLocalStorage } from '../../testUtils/mockStorage.ts';

test('verify_math_expression deterministically evaluates pass, fail, and invalid expressions', () => {
  const pass = verifyMathExpressionTool({
    expression: 'comb(5, 2) * 0.5^5',
    expected: 0.3125,
  });
  assert.equal(pass.ok, true);
  assert.equal(pass.matches, true);
  assert.equal(pass.formatted, '0.3125');

  const fail = verifyMathExpressionTool({
    expression: '2^10',
    expected: 1000,
  });
  assert.equal(fail.ok, true);
  assert.equal(fail.value, 1024);
  assert.equal(fail.matches, false);

  const invalid = verifyMathExpressionTool({ expression: '1 / 0' });
  assert.equal(invalid.ok, false);
  assert.match(invalid.error ?? '', /division by zero/i);
});

test('inspect_learner_weaknesses reads live FSRS due/fading cards and recent mistakes', async () => {
  await withMockLocalStorage(async (mem) => {
    const now = 1_700_000_000_000;
    const dayMs = 86_400_000;
    mem.setItem(
      FSRS_DECK_STORAGE_KEY,
      JSON.stringify({
        'probability:bayes-1': { s: 1.5, d: 6.2, due: now - dayMs, last: now - 3 * dayMs, r: 2, l: 2, st: 3 },
        'probability:solid-2': { s: 40, d: 3.0, due: now + 30 * dayMs, last: now - dayMs, r: 5, l: 0, st: 2 },
        'rust:lesson-4-borrow': { s: 2, d: 7.0, due: now - 1000, last: now - 2 * dayMs, r: 1, l: 1, st: 3 },
      })
    );
    mem.setItem(
      'rbw_recent_attempts_v1',
      JSON.stringify([
        { courseId: 'probability', problemId: 'bayes-1', passed: false, errorCode: 'complement-trap', createdAtMs: now - 5000 },
        { courseId: 'probability', problemId: 'solid-2', passed: true, createdAtMs: now - 4000 },
      ])
    );

    const probReport = inspectLearnerWeaknessesTool({ courseId: 'probability' }, now);
    assert.equal(probReport.courseId, 'probability');
    assert.equal(probReport.dueCount, 1);
    assert.equal(probReport.fadingCards.length, 1);
    assert.equal(probReport.fadingCards[0].key, 'probability:bayes-1');
    assert.equal(probReport.recentMistakes.length, 1);
    assert.equal(probReport.recentMistakes[0].errorCode, 'complement-trap');
  });
});

test('schedule_review_block returns structured action descriptor and clamps minutes cleanly', () => {
  const scheduled = scheduleReviewBlockTool({
    courseId: 'ieee754',
    topicTitle: 'Subnormal Underflow & ULP',
    minutes: 20,
  });
  assert.deepEqual(scheduled, {
    scheduled: true,
    courseId: 'ieee754',
    topicTitle: 'Subnormal Underflow & ULP',
    minutes: 20,
  });

  const clamped = scheduleReviewBlockTool({
    courseId: 'rust',
    topicTitle: 'Lifetimes',
    minutes: 999,
  });
  assert.equal(clamped.minutes, 120);

  const actions = buildToolMentorActions([
    { name: 'schedule_review_block', args: {}, result: scheduled },
  ]);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].kind, 'schedule-review-block');
  assert.match(actions[0].label, /Confirm 20m: Subnormal Underflow/);
});

test('requestLocalLlmWithTools executes bounded 2-turn tool loop, builds badges, and falls back gracefully', async () => {
  const origFetch = globalThis.fetch;
  try {
    // 1. Multi-round bounded tool loop (2 tool calls -> final answer, 3rd round omits tools)
    const sentPayloads: Array<Record<string, unknown>> = [];
    let callIdx = 0;
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      sentPayloads.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
      callIdx += 1;
      if (callIdx === 1) {
        return new Response(
          JSON.stringify({
            choices: [{
              message: {
                content: '',
                tool_calls: [{
                  id: 'tc_1',
                  type: 'function',
                  function: { name: 'verify_math_expression', arguments: JSON.stringify({ expression: '3*4+5', expected: 17 }) },
                }],
              },
            }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (callIdx === 2) {
        return new Response(
          JSON.stringify({
            choices: [{
              message: {
                content: '',
                tool_calls: [{
                  id: 'tc_2',
                  type: 'function',
                  function: { name: 'check_rust_snippet', arguments: JSON.stringify({ code: 'fn main() { println!("ok"); }' }) },
                }],
              },
            }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'Both your math ($17$) and Rust snippet compiled cleanly!' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const startedTools: string[] = [];
    const res = await requestLocalLlmWithTools({
      config: DEFAULT_LOCAL_AI_CONFIG,
      messages: [{ role: 'user', content: 'Check 3*4+5 and my Rust snippet.' }],
      tools: MENTOR_TOOL_DEFINITIONS,
      maxRounds: 2,
      onToolStart: (name) => startedTools.push(name),
      executeTool: (name, args) =>
        executeMentorTool(name, args, {
          executeRust: async () => ({ success: true, stdout: 'ok\n', stderr: '', durationMs: 4 }),
        }),
    });

    assert.equal(res.ok, true);
    if (res.ok) {
      assert.match(res.text, /compiled cleanly/);
      assert.equal(res.toolTraces.length, 2);
      assert.deepEqual(startedTools, ['verify_math_expression', 'check_rust_snippet']);
      assert.deepEqual(buildToolVerificationBadges(res.toolTraces), [
        'Verified with Math Engine',
        'Verified with rustc',
      ]);
    }
    assert.equal(sentPayloads.length, 3);
    assert.ok(Array.isArray(sentPayloads[0].tools));
    assert.equal(sentPayloads[2].tools, undefined, 'Final round after maxRounds must omit tools');

    // 2. Graceful completion when model emits no tool_calls
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: 'Direct Socratic hint without tools.' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;
    const direct = await requestLocalLlmWithTools({
      config: DEFAULT_LOCAL_AI_CONFIG,
      messages: [{ role: 'user', content: 'Explain Bayes rule.' }],
      tools: MENTOR_TOOL_DEFINITIONS,
      executeTool: async () => ({}),
    });
    assert.equal(direct.ok, true);
    if (direct.ok) {
      assert.equal(direct.toolTraces.length, 0);
      assert.equal(direct.text, 'Direct Socratic hint without tools.');
    }

    // 3. HTTP 400 for tools signals fallbackToStream: true
    globalThis.fetch = (async () => new Response('tools unsupported', { status: 400 })) as typeof fetch;
    const unsupported = await requestLocalLlmWithTools({
      config: DEFAULT_LOCAL_AI_CONFIG,
      messages: [{ role: 'user', content: 'Hi' }],
      tools: MENTOR_TOOL_DEFINITIONS,
      executeTool: async () => ({}),
    });
    assert.equal(unsupported.ok, false);
    if (!unsupported.ok) {
      assert.equal(unsupported.fallbackToStream, true);
    }
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('mentorMemoryStore handles save, 100-entry cap with pin protection, delete, BM25 ranking, and offline cloud no-op', async () => {
  await withMockLocalStorage(async () => {
    const pinnedMem = saveMentorMemory({
      courseId: 'rust',
      topicTag: 'borrowing',
      summary: 'Remember that &mut T grants exclusive mutable access while &T allows shared immutable borrows.',
      pinned: true,
      nowMs: 1_000,
    });
    assert.equal(pinnedMem.pinned, true);

    const bayesMem = saveMentorMemory({
      courseId: 'probability',
      topicTag: 'bayes',
      summary: 'Always normalize Bayes posterior by the law of total probability denominator P(B).',
      nowMs: 2_000,
    });
    const ieeeMem = saveMentorMemory({
      courseId: 'ieee754',
      topicTag: 'ulp',
      summary: 'IEEE 754 binary32 exponent bias is 127 and subnormals have implicit leading zero.',
      nowMs: 3_000,
    });

    // BM25 ranking puts the Bayes memory #1 for a Bayes/posterior query
    const ranked = retrieveRelevantMemories('How do I normalize Bayes posterior denominator?', 'probability', 3);
    assert.ok(ranked.length >= 1);
    assert.equal(ranked[0].id, bayesMem.id);

    // Pin toggle & delete
    const toggled = togglePinMentorMemory(ieeeMem.id);
    assert.equal(toggled.find((m) => m.id === ieeeMem.id)?.pinned, true);
    const afterDelete = deleteMentorMemory(ieeeMem.id);
    assert.equal(afterDelete.some((m) => m.id === ieeeMem.id), false);

    // Cap enforcement at MAX_MENTOR_MEMORIES (100) while preserving pinned memories
    for (let i = 0; i < 110; i += 1) {
      saveMentorMemory({
        courseId: 'rust',
        topicTag: `topic-${i}`,
        summary: `Synthetic learner insight number ${i} about integer overflow wrapping.`,
        nowMs: 10_000 + i,
      });
    }
    const all = loadMentorMemories();
    assert.equal(all.length, MAX_MENTOR_MEMORIES);
    assert.ok(all.some((m) => m.id === pinnedMem.id), 'Pinned memory must survive eviction cap');

    // Distill helper extracts crisp 1-sentence summary
    assert.equal(
      distillMentorInsight('### Tip\nUse `checked_add` to avoid silent overflow. Second sentence ignored.'),
      'Tip Use checked_add to avoid silent overflow.'
    );

    // Cloud pgvector hooks gracefully return empty / false when signed out (zero errors)
    const cloudList = await fetchCloudMentorMemories({ query: 'bayes', courseId: 'probability' });
    assert.deepEqual(cloudList, []);
    const cloudSaved = await saveCloudMentorMemory(bayesMem);
    assert.equal(cloudSaved, false);
  });
});
