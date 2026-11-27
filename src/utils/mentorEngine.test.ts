import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { DEFAULT_CURRICULUM_RULES, DEFAULT_LESSONS } from '../data/curriculum.ts';
import { MASTERY_PREDICT_BANK } from '../data/masteryBank.ts';
import { DEFAULT_MASTERY_STATS, recordMasteryOutcome } from './masteryEngine.ts';
import {
  buildMentorLearnerSnapshot,
  buildMentorQuickPrompts,
  cleanMentorStreamingPreview,
  computeMentorNudge,
  parseMentorStreamOutput,
  validateMentorActions,
} from './mentorEngine.ts';
import { createMentorRouter } from '../../server/routes/mentorRoute.ts';
import { createRateLimiter } from '../../server/rateLimit.ts';
import type { GoogleGenAI } from '@google/genai';

test('buildMentorLearnerSnapshot aggregates progress, independence, unverified lessons, weak skills, and compiler errors accurately', () => {
  const now = 1_750_000_000_000;
  const lesson1 = DEFAULT_LESSONS[0];
  const lesson1Tasks = lesson1.miniTasks.map((t) => t.id);

  let stats = recordMasteryOutcome(
    DEFAULT_MASTERY_STATS,
    MASTERY_PREDICT_BANK.find((q) => q.lessons.includes(2))!,
    false,
    now - 20 * 60 * 1000
  );
  stats = {
    ...stats,
    solvedDrillIds: ['fix-bug:Overflow Fix'],
    taskMastery: {
      [lesson1Tasks[0]]: { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: now },
      [lesson1Tasks[1]]: { independence: 'hint-assisted', attempts: 3, hintsUsed: 1, completedAt: now },
      [lesson1Tasks[2]]: { independence: 'independent', attempts: 2, hintsUsed: 0, completedAt: now },
    },
  };

  const snap = buildMentorLearnerSnapshot({
    lessons: DEFAULT_LESSONS,
    activeLesson: lesson1,
    completedLessons: [1],
    completedTaskIds: lesson1Tasks,
    activeTaskSpec: null,
    activeDrill: null,
    taskAttemptsById: { [lesson1Tasks[1]]: 3 },
    syntaxHintUsedTaskIds: [lesson1Tasks[1]],
    errorCountsByLesson: { 1: { E0308: 2 }, 2: { E0308: 1, E0384: 4 } },
    masteryStats: stats,
    executeResult: {
      success: false,
      stdout: '',
      stderr: 'error[E0308]: mismatched types\n  --> src/main.rs:2:18',
      durationMs: 42,
    },
    isOutputStale: false,
    now,
  });

  assert.equal(snap.completedTaskCount, 3);
  assert.equal(snap.independentTaskCount, 2);
  assert.equal(snap.hintAssistedTaskCount, 1);
  assert.deepEqual(snap.unverifiedCompletedLessons, [1]);
  assert.equal(snap.dueMissedCount, 1);
  assert.equal(snap.solvedDrillCount, 1);
  assert.equal(snap.topCompilerErrors[0].code, 'E0384');
  assert.equal(snap.topCompilerErrors[0].count, 4);
  assert.equal(snap.latestRunSummary.status, 'error');
  assert.deepEqual(snap.latestRunSummary.errorCodes, ['E0308']);

  const quickPrompts = buildMentorQuickPrompts(snap);
  assert.equal(quickPrompts.length, 3);
  assert.ok(quickPrompts[0].label.includes('E0308'));
});

test('computeMentorNudge prioritizes active-task struggle, due misses, unverified lesson milestones, and weak skills', () => {
  const lesson1 = DEFAULT_LESSONS[0];
  const step2 = lesson1.miniTasks[1];

  // 1. Stuck on active task (>= 2 attempts, incomplete)
  const stuckSnap = buildMentorLearnerSnapshot({
    lessons: DEFAULT_LESSONS,
    activeLesson: lesson1,
    completedLessons: [],
    completedTaskIds: [],
    activeTaskSpec: {
      id: step2.id,
      stepNumber: step2.stepNumber,
      title: step2.title,
      goal: step2.goal,
      expectedCue: step2.expectedCue,
    },
    activeDrill: null,
    taskAttemptsById: { [step2.id]: 3 },
    syntaxHintUsedTaskIds: [],
    errorCountsByLesson: {},
    masteryStats: DEFAULT_MASTERY_STATS,
    executeResult: null,
    isOutputStale: false,
  });
  const stuckNudge = computeMentorNudge(stuckSnap);
  assert.ok(stuckNudge);
  assert.equal(stuckNudge.tone, 'focus');
  assert.ok(stuckNudge.headline.includes('Step 2'));

  // 2. Lesson tasks done, unverified in Predict -> milestone push
  const milestoneSnap = buildMentorLearnerSnapshot({
    lessons: DEFAULT_LESSONS,
    activeLesson: lesson1,
    completedLessons: [1],
    completedTaskIds: lesson1.miniTasks.map((t) => t.id),
    activeTaskSpec: null,
    activeDrill: null,
    taskAttemptsById: {},
    syntaxHintUsedTaskIds: [],
    errorCountsByLesson: {},
    masteryStats: DEFAULT_MASTERY_STATS,
    executeResult: null,
    isOutputStale: false,
  });
  const milestoneNudge = computeMentorNudge(milestoneSnap);
  assert.ok(milestoneNudge);
  assert.equal(milestoneNudge.tone, 'milestone');
  assert.ok(milestoneNudge.headline.includes('Lesson 1'));
});

test('parseMentorStreamOutput, cleanMentorStreamingPreview, and validateMentorActions enforce strict IDs and Ch. 8 & 10 spec guard', () => {
  const raw = [
    'TITLE: Lock In Lesson 2 Overflow Rules',
    'You passed Step 1 independently—nice work. Before moving on, test debug overflow vs saturating casts.',
    '---CITATIONS---',
    '§10.1.2',
    '§8.2.9',
    '---ACTIONS---',
    JSON.stringify([
      { kind: 'load-task', label: 'Load L2 Step 2', taskId: 'l2-t2', reason: 'Practice numeric bounds' },
      { kind: 'load-task', label: 'Hallucinated Task', taskId: 'l99-t9' },
      {
        kind: 'load-code',
        label: 'Forbidden Vec Snippet',
        code: 'fn main() { let v = vec![1, 2, 3]; println!("{:?}", v); }',
      },
      {
        kind: 'load-code',
        label: 'Test Saturating Cast',
        codeTitle: 'Float to u8 Cast',
        code: 'fn main() {\n    let n: u8 = 300.0_f64 as u8;\n    println!("{:?}", n);\n}',
      },
      {
        kind: 'generate-drill',
        label: 'Edge-Case Cast Drill',
        drillMode: 'scratch-challenge',
        lessonIds: [6],
        skillFocus: 'numeric-overflow-casts',
        difficulty: 'edge-case',
      },
    ]),
    '---FOLLOWUPS---',
    '- Why does 300.0 as u8 saturate instead of wrap?',
    '- Give me a harder tuple challenge',
  ].join('\n');

  const parsed = parseMentorStreamOutput(raw);
  assert.equal(parsed.title, 'Lock In Lesson 2 Overflow Rules');
  assert.ok(parsed.content.includes('You passed Step 1 independently'));
  assert.deepEqual(parsed.specCitations, ['§10.1.2', '§8.2.9']);
  // Invalid taskId l99-t9 and forbidden vec! snippet must be stripped; 3 valid actions remain
  assert.equal(parsed.actions.length, 3);
  assert.equal(parsed.actions[0].kind, 'load-task');
  assert.equal(parsed.actions[0].lessonId, 2);
  assert.equal(parsed.actions[1].kind, 'load-code');
  assert.equal(parsed.actions[2].kind, 'generate-drill');
  assert.equal(parsed.followUpPrompts.length, 2);

  // Streaming preview hides partial delimiter markers
  const partialStream = 'TITLE: Heading\nGreat work on `bool`.\n---ACT';
  assert.equal(cleanMentorStreamingPreview(partialStream), 'Great work on `bool`.');

  // validateMentorActions rejects code without fn main()
  assert.deepEqual(
    validateMentorActions([{ kind: 'load-code', label: 'No main', code: 'let x = 1;' }]),
    []
  );
});

test('POST /api/mentor/stream streams validated coaching response and rejects short input with 400', async () => {
  const fakeAi = {
    models: {
      generateContentStream: async () => ({
        async *[Symbol.asyncIterator]() {
          yield { text: 'TITLE: Push Into Lesson 2\n' };
          yield { text: 'You are ready to test `u8` overflow rules.\n---CITATIONS---\n§10.1.2\n' };
          yield {
            text:
              '---ACTIONS---\n[{"kind":"open-predict","label":"Predict L2","lessonId":2}]\n---FOLLOWUPS---\n- Quiz me on u8 vs i8\n',
          };
        },
      }),
    },
  } as unknown as GoogleGenAI;

  const app = express();
  app.use(express.json());
  app.use(
    createMentorRouter({
      maxCodeLength: 32_768,
      tutorLimiter: createRateLimiter({ windowMs: 60_000, maxRequests: 100, message: 'limit' }),
      aiClient: fakeAi,
    })
  );

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    // 1. Short message -> 400
    const badRes = await fetch(`${baseUrl}/api/mentor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'a' }),
    });
    assert.equal(badRes.status, 400);

    // 2. Valid request -> streams chunks and validated done payload
    const okRes = await fetch(`${baseUrl}/api/mentor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'What should I master next?',
        rules: DEFAULT_CURRICULUM_RULES,
        code: 'fn main() { let ok: bool = true; println!("{:?}", ok); }',
        snapshot: { activeLessonId: 1, completedLessonIds: [1], completedTaskCount: 3 },
      }),
    });
    assert.equal(okRes.status, 200);
    const bodyText = await okRes.text();
    const events = bodyText
      .split('\n\n')
      .filter((chunk) => chunk.startsWith('data: '))
      .map((chunk) => JSON.parse(chunk.slice(6)) as Record<string, unknown>);

    const doneEvent = events.find((e) => e.type === 'done');
    assert.ok(doneEvent, 'Expected a done SSE event');
    const resp = doneEvent.response as {
      title: string;
      content: string;
      actions: Array<{ kind: string; lessonId?: number }>;
      followUpPrompts: string[];
    };
    assert.equal(resp.title, 'Push Into Lesson 2');
    assert.equal(resp.actions.length, 1);
    assert.equal(resp.actions[0].kind, 'open-predict');
    assert.equal(resp.actions[0].lessonId, 2);
    assert.deepEqual(resp.followUpPrompts, ['Quiz me on u8 vs i8']);
  } finally {
    server.close();
  }
});
