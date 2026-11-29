import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { NextFunction, Request, Response } from 'express';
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
  MODEL_FAST,
  MODEL_REASONING,
  ModelCircuitBreaker,
  scoreQuirkComplexity,
  selectSmartModelRoute,
} from '../../server/ai/routing';
import {
  formatAiTelemetrySummary,
  getAiTelemetryReport,
  recordAiUsage,
  recordCacheHit,
  recordCacheMiss,
  recordDeterministicShortCircuit,
  recordRouteSelection,
  recordToolOutcome,
  resetAiTelemetry,
} from '../../server/ai/telemetry';
import { parseStreamedCoachOutput } from '../../server/prompts/streamParsers';
import { assertSafeServerBindConfig } from '../../server/middleware/security';
import { containsUnsafeLocalHostOps } from '../../server/localRustc';
import { createRateLimiter, type RateLimitStore } from '../../server/rateLimit';
import {
  normalizeCurriculumRulesFields,
  validateCurriculumImport,
} from './specGuard';
import { sanitizeDrillConfig, sanitizeRules } from '../../server/prompts/sanitizers';
import { DEFAULT_CURRICULUM_RULES, DEFAULT_LESSONS } from '../data/curriculum';
import { TOTAL_LESSONS, TOTAL_MINI_TASKS } from '../data/lessonRegistry';
import { DIFFICULTY_META, SKILL_FOCUS_META } from '../data/mastery/metadata';
import { MASTERY_PREDICT_BANK } from '../data/masteryBank';
import {
  CURATED_EXACT_RECALL,
  CURATED_EXPLAIN_WHY,
  CURATED_SPOT_FAULT,
  CURATED_VERDICT_BLITZ,
} from '../data/mastery/campChallengeBank';
import { auditCurriculumIntegrity } from './curriculumIntegrity';
import { CAMP_CONCEPT_AXES } from './mastery/camp/campRoundPlanner';
import {
  DIFFICULTY_TIER_KEYS,
  LESSON_TO_PRIMARY_SKILL,
  NON_AUTO_SKILL_KEYS,
} from './mastery/masteryModel';
import {
  getRegisteredMiniTaskVerifierIds,
  hasMiniTaskVerifier,
  verifyMiniTask,
} from './taskVerifier';
import type { RustExecuteResult } from '../types/workbench';

function okExec(stdout: string): RustExecuteResult {
  return {
    success: true,
    stdout,
    stderr: '',
    durationMs: 1,
  };
}

test('workbenchStore shallowEqualRecord, setState short-circuit, and createShallowSelectorSnapshot isolate updates', () => {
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

  // Publishing a fresh object with shallow-identical fields must skip subscriber wakeups completely
  store.setState({ lessonId: 1, code: 'fn main() {}', drawerOpen: false });
  assert.equal(notifications, 0);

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

test('mentorRoute uses TOTAL_MINI_TASKS (42) and isValidLessonId instead of stale 24 / 20 constants', () => {
  const sanitized = sanitizeMentorSnapshot({
    activeLessonId: 19, // invalid (only 1..14 exist)
    completedLessonIds: [1, 14, 15, 99, 0, -1, 14],
    unverifiedCompletedLessons: [9, 15, 20],
  });

  assert.equal(sanitized.activeLessonId, 1);
  assert.deepEqual(sanitized.completedLessonIds, [1, 14]);
  assert.deepEqual(sanitized.unverifiedCompletedLessons, [9]);
  assert.equal(sanitized.totalLessons, TOTAL_LESSONS);
  assert.equal(sanitized.totalTaskCount, TOTAL_MINI_TASKS);
  assert.equal(TOTAL_MINI_TASKS, 42);

  const prompt = buildMentorUserPrompt({
    message: 'What should I study next?',
    snapshot: sanitized,
    code: 'fn main() {}',
    history: [],
  });
  assert.match(prompt, new RegExp(`Guided Tasks Completed: 0/${TOTAL_MINI_TASKS}`));
  assert.match(prompt, new RegExp(`Lessons Completed: 2/${TOTAL_LESSONS} \\[1, 14\\]`));
});

test('curriculum rules normalization, derived primarySkill map, and deep curriculum integrity audit', () => {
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

  // LESSON_TO_PRIMARY_SKILL is derived directly from DEFAULT_LESSONS.primarySkill
  for (const lesson of DEFAULT_LESSONS) {
    assert.equal(LESSON_TO_PRIMARY_SKILL[lesson.id], lesson.primarySkill);
  }

  // Full cross-module audit including Training Camp banks & primarySkill sync passes cleanly
  const allCampChallenges = [
    ...CURATED_VERDICT_BLITZ,
    ...CURATED_EXACT_RECALL,
    ...CURATED_SPOT_FAULT,
    ...CURATED_EXPLAIN_WHY,
  ];
  const liveIssues = auditCurriculumIntegrity({
    lessons: DEFAULT_LESSONS,
    rules: DEFAULT_CURRICULUM_RULES,
    masteryQuestions: MASTERY_PREDICT_BANK,
    hasTaskVerifier: hasMiniTaskVerifier,
    registeredTaskVerifierIds: getRegisteredMiniTaskVerifierIds(),
    campChallenges: allCampChallenges,
    lessonPrimarySkills: LESSON_TO_PRIMARY_SKILL,
    campConceptAxisLessonIds: CAMP_CONCEPT_AXES.map((axis) => axis.lessonId),
  });
  assert.deepEqual(liveIssues, []);

  // Audit catches a synthetic Lesson 13 missing primarySkill attribution, missing Camp axis, or stale Camp challenge ID
  const brokenIssues = auditCurriculumIntegrity({
    lessons: [
      ...DEFAULT_LESSONS,
      { ...DEFAULT_LESSONS[0], id: 13, primarySkill: '' as unknown as typeof DEFAULT_LESSONS[0]['primarySkill'] },
    ],
    rules: DEFAULT_CURRICULUM_RULES,
    masteryQuestions: MASTERY_PREDICT_BANK,
    hasTaskVerifier: hasMiniTaskVerifier,
    registeredTaskVerifierIds: getRegisteredMiniTaskVerifierIds(),
    campChallenges: [
      { id: 'bad-camp', lessons: [999], skillFocus: 'mutability-shadowing' },
    ],
    lessonPrimarySkills: LESSON_TO_PRIMARY_SKILL,
    campConceptAxisLessonIds: CAMP_CONCEPT_AXES.filter((a) => a.lessonId <= 8).map((a) => a.lessonId),
  });
  assert.ok(brokenIssues.some((i) => i.message.includes('Lesson 13 is missing a valid primarySkill')));
  assert.ok(brokenIssues.some((i) => i.message.includes('Training Camp challenge "bad-camp" references unknown lesson ID 999')));
  assert.ok(brokenIssues.some((i) => i.message.includes('CAMP_CONCEPT_AXES is missing Lesson 9')));

  // Server drill sanitizer accepts every skill & difficulty from metadata
  for (const skill of expectedSkills) {
    const cfg = sanitizeDrillConfig({ skillFocus: skill, difficulty: 'core', lessonIds: [12] }, 1);
    assert.equal(cfg.skillFocus, skill);
    assert.deepEqual(cfg.lessonIds, [12]);
  }
});

test('multi-signal scoreQuirkComplexity avoids over-escalating simple why/cast questions while catching subtle questions', () => {
  const breaker = new ModelCircuitBreaker(60_000, 2);

  // Simple surface "why" or "cast" questions stay on MODEL_FAST (score = 1 < 2)
  const simpleWhy = scoreQuirkComplexity('Why do I need a semicolon here?');
  assert.equal(simpleWhy.escalate, false);
  assert.equal(
    selectSmartModelRoute({
      mode: 'ask-quirk',
      userQuestion: 'Why do I need a semicolon here?',
      isContextDependent: false,
      breaker,
    })[0].model,
    MODEL_FAST
  );

  const simpleCast = scoreQuirkComplexity('How do I cast a number?');
  assert.equal(simpleCast.escalate, false);
  assert.equal(
    selectSmartModelRoute({
      mode: 'ask-quirk',
      userQuestion: 'How do I cast a number?',
      isContextDependent: false,
      breaker,
    })[0].model,
    MODEL_FAST
  );

  // Subtle technical question WITHOUT "why" escalates to MODEL_REASONING
  const subtleBitPattern = scoreQuirkComplexity('What happens to 300_u16 as u8 bit pattern?');
  assert.equal(subtleBitPattern.escalate, true);
  assert.equal(
    selectSmartModelRoute({
      mode: 'ask-quirk',
      userQuestion: 'What happens to 300_u16 as u8 bit pattern?',
      isContextDependent: false,
      breaker,
    })[0].model,
    MODEL_REASONING
  );

  // Deep conceptual "Why is char 4 bytes?" escalates to MODEL_REASONING
  assert.equal(scoreQuirkComplexity('Why is char 4 bytes?').escalate, true);
});

test('AI telemetry report computes hit/routing percentages and formatAiTelemetrySummary stays concise', () => {
  resetAiTelemetry();
  recordCacheHit('explain');
  recordCacheMiss('explain');
  recordCacheHit('quirk');
  recordRouteSelection(MODEL_FAST);
  recordRouteSelection(MODEL_REASONING);
  recordToolOutcome('turn1Pass');
  recordDeterministicShortCircuit();
  recordAiUsage({ promptTokenCount: 1200, candidatesTokenCount: 300 });

  const report = getAiTelemetryReport();
  assert.equal(report.derived.totalCacheLookups, 3);
  assert.equal(report.derived.cacheHitRatePct, 66.7);
  assert.equal(report.derived.totalRoutedRequests, 2);
  assert.equal(report.derived.reasoningRoutePct, 50);
  assert.equal(report.derived.totalTokens, 1500);

  const line = formatAiTelemetrySummary(report);
  assert.match(line, /hitRate=66\.7%/);
  assert.match(line, /reasoningPct=50%/);
  assert.match(line, /tokens\(in=1200, out=300\)/);
  resetAiTelemetry();
});

test('parseStreamedCoachOutput handles markdown-decorated headers, outer fences, and accidental JSON fallback', () => {
  const decorated = [
    '```text',
    '**TITLE:** Understanding Binary32 Subnormals',
    '**VERDICT:** pass',
    '### CITATIONS: IEEE 754 §3.4(d), §10.1.2',
    '',
    'When the biased exponent E is 0 and T != 0, the implicit leading bit flips from 1 to 0.',
    '',
    '### CHECKS:',
    '- **[PASS]** Unpacks exponent E = 0',
    '- **[PASS]** Prints smallest subnormal',
    '',
    '**HINTS:**',
    '- Compare f32::from_bits(1) with f32::MIN_POSITIVE.',
    '```',
  ].join('\n');

  const parsed = parseStreamedCoachOutput(decorated, 'check-code', ['IEEE 754 §3.4']);
  assert.equal(parsed.title, 'Understanding Binary32 Subnormals');
  assert.equal(parsed.verdict, 'pass');
  assert.deepEqual(parsed.specCitations, ['IEEE 754 §3.4(d)', '§10.1.2']);
  assert.equal(parsed.checks?.length, 2);
  assert.equal(parsed.hints.length, 1);

  const jsonFallback = parseStreamedCoachOutput(
    JSON.stringify({
      title: 'Signed Zero Bit Difference',
      verdict: 'info',
      specCitations: ['IEEE 754 §3.4(e)'],
      explanation: '-0.0 and +0.0 compare equal under == but differ in sign bit.',
      hints: ['Inspect (-0.0_f32).to_bits() vs (0.0_f32).to_bits().'],
      followUpSuggestions: ['What does 1.0 / -0.0 produce?'],
    }),
    'ask-quirk',
    ['IEEE 754 §3.4']
  );
  assert.equal(jsonFallback.title, 'Signed Zero Bit Difference');
  assert.match(jsonFallback.explanation, /sign bit/);
  assert.deepEqual(jsonFallback.followUpSuggestions, ['What does 1.0 / -0.0 produce?']);
});

test('fail-closed local-rustc bind guard, hardened static filter, and pluggable RateLimitStore work cleanly', async () => {
  // 1. Fail-closed non-loopback bind guard
  assert.deepEqual(
    assertSafeServerBindConfig({ host: '127.0.0.1', explicit: false, localRustc: true }, {}),
    { allowed: true, unsafeOverrideUsed: false }
  );
  assert.deepEqual(
    assertSafeServerBindConfig({ host: '0.0.0.0', explicit: false, localRustc: false }, {}),
    { allowed: true, unsafeOverrideUsed: false }
  );
  assert.throws(
    () => assertSafeServerBindConfig({ host: '0.0.0.0', explicit: true, localRustc: true }, {}),
    /Refusing to bind non-loopback host/
  );
  assert.deepEqual(
    assertSafeServerBindConfig(
      { host: '0.0.0.0', explicit: true, localRustc: true },
      { ALLOW_UNSAFE_LOCAL_RUSTC_NON_LOOPBACK: 'true' }
    ),
    { allowed: true, unsafeOverrideUsed: true }
  );

  // 2. Hardened localRustc static safety filter blocks macro bombs, concat!, recursion limits, and std::mem
  assert.equal(containsUnsafeLocalHostOps('macro_rules! bomb { () => {}; } fn main() {}'), true);
  assert.equal(containsUnsafeLocalHostOps('fn main() { let s = concat!("a", "b"); println!("{s}"); }'), true);
  assert.equal(containsUnsafeLocalHostOps('#![recursion_limit = "999999"] fn main() {}'), true);
  assert.equal(containsUnsafeLocalHostOps('fn main() { let _ = std::mem::size_of::<u8>(); }'), true);
  assert.equal(containsUnsafeLocalHostOps('fn main() { let x: f32 = 1.5; println!("{:08x}", x.to_bits()); }'), false);

  // 3. Pluggable async RateLimitStore boundary
  let calls = 0;
  const asyncStore: RateLimitStore = {
    async consume() {
      calls += 1;
      return calls <= 1 ? { allowed: true } : { allowed: false, retryAfterSec: 9 };
    },
  };
  const limiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 1,
    message: 'Too fast',
    store: asyncStore,
  });

  const runReq = () =>
    new Promise<{ status: number; retryAfter?: string }>((resolve) => {
      let retryAfter: string | undefined;
      const req = { ip: '127.0.0.1', socket: { remoteAddress: '127.0.0.1' } } as Request;
      const res = {
        setHeader(name: string, value: string) {
          if (name === 'Retry-After') retryAfter = value;
        },
        status(code: number) {
          return {
            json() {
              resolve({ status: code, retryAfter });
            },
          };
        },
      } as unknown as Response;
      const next: NextFunction = () => resolve({ status: 200 });
      limiter(req, res, next);
    });

  assert.deepEqual(await runReq(), { status: 200 });
  assert.deepEqual(await runReq(), { status: 429, retryAfter: '9' });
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
