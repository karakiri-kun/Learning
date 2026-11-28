import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { Response } from 'express';
import {
  createShallowSelectorSnapshot,
  createWorkbenchStore,
  shallowEqualRecord,
} from '../context/workbenchStore';
import {
  createRequestAbortSignal,
  requireGeminiClient,
  sanitizeStringList,
} from '../../server/routes/routeHelpers';
import {
  buildMentorUserPrompt,
  sanitizeMentorSnapshot,
} from '../../server/routes/mentorRoute';
import {
  normalizeCurriculumRulesFields,
  validateCurriculumImport,
} from './specGuard';
import { sanitizeDrillConfig, sanitizeRules } from '../../server/prompts/sanitizers';
import { TOTAL_LESSONS, TOTAL_MINI_TASKS } from '../data/lessonRegistry';
import { DIFFICULTY_META, SKILL_FOCUS_META } from '../data/mastery/metadata';
import {
  DIFFICULTY_TIER_KEYS,
  NON_AUTO_SKILL_KEYS,
} from './mastery/masteryModel';
import { verifyMiniTask } from './taskVerifier';
import type { RustExecuteResult } from '../types/workbench';

function okExec(stdout: string): RustExecuteResult {
  return {
    success: true,
    stdout,
    stderr: '',
    durationMs: 1,
  };
}

test('workbenchStore shallowEqualRecord and createShallowSelectorSnapshot isolate unrelated slice updates', () => {
  assert.equal(shallowEqualRecord({ a: 1, b: 'x' }, { a: 1, b: 'x' }), true);
  assert.equal(shallowEqualRecord({ a: 1, b: 'x' }, { a: 1, b: 'y' }), false);
  assert.equal(shallowEqualRecord({ a: 1 }, { a: 1, b: undefined } as { a: number }), false);
  assert.equal(shallowEqualRecord({ n: Number.NaN }, { n: Number.NaN }), true);

  interface Root {
    lessonId: number;
    code: string;
    drawerOpen: boolean;
  }

  const store = createWorkbenchStore<Root>({
    lessonId: 1,
    code: 'fn main() {}',
    drawerOpen: false,
  });

  let notifications = 0;
  const unsub = store.subscribe(() => {
    notifications += 1;
  });

  const getLessonSlice = createShallowSelectorSnapshot(store, (s) => ({
    lessonId: s.lessonId,
  }));
  const getDrawerSlice = createShallowSelectorSnapshot(store, (s) => ({
    drawerOpen: s.drawerOpen,
  }));

  const initialLesson = getLessonSlice();
  const initialDrawer = getDrawerSlice();

  // Updating code should notify subscribers, but neither lesson nor drawer slice references should change
  store.setState({ lessonId: 1, code: 'fn main() { println!("hi"); }', drawerOpen: false });
  assert.equal(notifications, 1);
  assert.strictEqual(getLessonSlice(), initialLesson);
  assert.strictEqual(getDrawerSlice(), initialDrawer);

  // Updating drawerOpen should change only drawerSlice reference
  store.setState({ lessonId: 1, code: 'fn main() { println!("hi"); }', drawerOpen: true });
  assert.equal(notifications, 2);
  assert.strictEqual(getLessonSlice(), initialLesson);
  const nextDrawer = getDrawerSlice();
  assert.notStrictEqual(nextDrawer, initialDrawer);
  assert.equal(nextDrawer.drawerOpen, true);

  unsub();
  store.setState({ lessonId: 2, code: '', drawerOpen: false });
  assert.equal(notifications, 2);
});

test('routeHelpers createRequestAbortSignal, requireGeminiClient, and sanitizeStringList behave safely', () => {
  // Abort when closed before writableEnded
  const resPremature = new EventEmitter() as unknown as Response & EventEmitter & { writableEnded: boolean };
  resPremature.writableEnded = false;
  const sigPremature = createRequestAbortSignal(resPremature);
  assert.equal(sigPremature.aborted, false);
  resPremature.emit('close');
  assert.equal(sigPremature.aborted, true);

  // Do not abort when closed normally after writableEnded
  const resEnded = new EventEmitter() as unknown as Response & EventEmitter & { writableEnded: boolean };
  resEnded.writableEnded = true;
  const sigEnded = createRequestAbortSignal(resEnded);
  resEnded.emit('close');
  assert.equal(sigEnded.aborted, false);

  // requireGeminiClient returns 503 when no client is available
  const savedKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    let statusCode = 0;
    let body: unknown = null;
    const mockRes = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: unknown) {
        body = payload;
        return this;
      },
    } as unknown as Response;

    const client = requireGeminiClient(mockRes, undefined, 'AI coaching');
    assert.equal(client, null);
    assert.equal(statusCode, 503);
    assert.match(String((body as { error?: string })?.error ?? ''), /AI coaching/);
  } finally {
    if (savedKey !== undefined) {
      process.env.GEMINI_API_KEY = savedKey;
    }
  }

  // sanitizeStringList bounds, trims, and supports sliceFromEnd
  assert.deepEqual(
    sanitizeStringList(['  alpha  ', '', 123, 'beta-very-long', 'gamma'], {
      maxItems: 2,
      maxLength: 6,
      sliceFromEnd: true,
    }),
    ['beta-v', 'gamma']
  );
  assert.deepEqual(
    sanitizeStringList(['a', 'b', 'c'], { maxItems: 2, maxLength: 10 }),
    ['a', 'b']
  );
  assert.deepEqual(sanitizeStringList('not-an-array', { maxItems: 5, maxLength: 10 }), []);
});

test('mentorRoute uses TOTAL_MINI_TASKS (36) and isValidLessonId instead of stale 24 / 20 constants', () => {
  const sanitized = sanitizeMentorSnapshot({
    activeLessonId: 19, // invalid (only 1..12 exist)
    completedLessonIds: [1, 12, 15, 99, 0, -1, 12],
    unverifiedCompletedLessons: [9, 14, 20],
  });

  assert.equal(sanitized.activeLessonId, 1);
  assert.deepEqual(sanitized.completedLessonIds, [1, 12]);
  assert.deepEqual(sanitized.unverifiedCompletedLessons, [9]);
  assert.equal(sanitized.totalLessons, TOTAL_LESSONS);
  assert.equal(sanitized.totalTaskCount, TOTAL_MINI_TASKS);
  assert.equal(TOTAL_MINI_TASKS, 36);

  const prompt = buildMentorUserPrompt({
    message: 'What should I study next?',
    snapshot: sanitized,
    code: 'fn main() {}',
    history: [],
  });
  assert.match(prompt, new RegExp(`Guided Tasks Completed: 0/${TOTAL_MINI_TASKS}`));
  assert.match(prompt, new RegExp(`Lessons Completed: 2/${TOTAL_LESSONS} \\[1, 12\\]`));
});

test('curriculum rules normalization and skill/difficulty allowlists derive from single sources of truth', () => {
  const rawRules = {
    allowedSyntax: ['let', '  println!  ', '<< / >>'],
    forbiddenConcepts: ['if', 'while'],
    lessonNotes: {
      1: 'Focus on binding immutability',
      12: 'Check binary32 NaN payload encoding',
    },
  };

  const normalized = normalizeCurriculumRulesFields(rawRules);
  const serverSanitized = sanitizeRules(rawRules);
  assert.deepEqual(serverSanitized, { version: 1, ...normalized });

  const imported = validateCurriculumImport(JSON.stringify(rawRules));
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.deepEqual(imported.rules, serverSanitized);
  }

  // Derived mastery keys stay in lockstep with metadata tables
  const expectedSkills = Object.keys(SKILL_FOCUS_META).filter((k) => k !== 'auto');
  assert.deepEqual([...NON_AUTO_SKILL_KEYS].sort(), expectedSkills.sort());

  const expectedDifficulties = Object.keys(DIFFICULTY_META);
  assert.deepEqual([...DIFFICULTY_TIER_KEYS].sort(), expectedDifficulties.sort());

  // Server drill sanitizer accepts every skill & difficulty from metadata
  for (const skill of expectedSkills) {
    const cfg = sanitizeDrillConfig({ skillFocus: skill, difficulty: 'core', lessonIds: [12] }, 1);
    assert.equal(cfg.skillFocus, skill);
    assert.deepEqual(cfg.lessonIds, [12]);
  }
});

test('compoundVerifiers accept flexible valid Rust solutions with suffixed literals and variable indirection', () => {
  // l4-t1: tuple field printed via intermediate let binding
  const l4t1 = verifyMiniTask(
    'l4-t1',
    `fn main() {
      let status = (200_i32, 3.14_f64, true);
      let (code, _, _) = status;
      let ok = status.2;
      println!("slot 0 = {}, code = {}, ok = {ok}", status.0, code);
    }`,
    okExec('slot 0 = 200, code = 200, ok = true\n')
  );
  assert.equal(l4t1?.status, 'pass', l4t1?.message);

  // l4-t2: mutable tuple update & destructuring
  const l4t2 = verifyMiniTask(
    'l4-t2',
    `fn main() {
      let mut coordinate: (i32, i32) = (10, -25);
      coordinate.1 = -12;
      let (x, y) = coordinate;
      println!("x = {x}, y = {y}");
    }`,
    okExec('x = 10, y = -12\n')
  );
  assert.equal(l4t2?.status, 'pass', l4t2?.message);

  // l4-t3: single-element tuple with suffixed literal
  const l4t3 = verifyMiniTask(
    'l4-t3',
    `fn main() {
      let wrapped: (i32,) = (99_i32,);
      let val = wrapped.0;
      println!("wrapped.0 = {val}");
    }`,
    okExec('wrapped.0 = 99\n')
  );
  assert.equal(l4t3?.status, 'pass', l4t3?.message);

  // l5-t1: array indexing with usize suffix and intermediate binding
  const l5t1 = verifyMiniTask(
    'l5-t1',
    `fn main() {
      let scores: [i32; 3] = [90, 85, 100];
      let picked = scores[2_usize];
      println!("{scores:?} picked = {picked}");
    }`,
    okExec('[90, 85, 100] picked = 100\n')
  );
  assert.equal(l5t1?.status, 'pass', l5t1?.message);

  // l5-t2: repeat syntax with suffixed value/length
  const l5t2 = verifyMiniTask(
    'l5-t2',
    `fn main() {
      let mut grid: [i32; 4] = [7_i32; 4_usize];
      grid[2] = 42;
      println!("grid = {grid:?}");
    }`,
    okExec('grid = [7, 7, 42, 7]\n')
  );
  assert.equal(l5t2?.status, 'pass', l5t2?.message);

  // l5-t3: valid bounds check with suffixed usize index
  const l5t3 = verifyMiniTask(
    'l5-t3',
    `fn main() {
      let channels: [i32; 3] = [10, 20, 30];
      let picked = channels[1_usize];
      println!("picked = {picked}");
    }`,
    okExec('picked = 20\n')
  );
  assert.equal(l5t3?.status, 'pass', l5t3?.message);
});
