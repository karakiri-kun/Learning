import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { FunctionCallingConfigMode, type GoogleGenAI } from '@google/genai';
import { DEFAULT_LESSONS } from '../src/data/curriculum.ts';
import { generateStructuredTutorResponse } from './aiRouter.ts';
import {
  coalesceTutorJob,
  getCoalescedInFlightCounts,
  runCoalescedStreamJob,
  type StreamFanoutEvent,
} from './ai/coalesce.ts';
import {
  generatePredictQuizResponse,
  runQuirkSnippetVerification,
  shouldVerifyQuirkWithRustc,
} from './ai/predictGenerator.ts';
import {
  acquireGeminiSlot,
  MODEL_FAST,
  MODEL_REASONING,
  ModelCircuitBreaker,
  runWithAttemptSignal,
  selectSmartModelRoute,
} from './ai/routing.ts';
import {
  validateLessonTopicRelevance,
  validateScratchStarterTemplate,
  type RustExecVerifier,
} from './ai/rustCandidateVerifier.ts';
import {
  getAiTelemetrySnapshot,
  recordRouteSelection,
  resetAiTelemetry,
} from './ai/telemetry.ts';
import { createTutorStreamRouter } from './routes/tutorStreamRoute.ts';
import { runGeminiStreamWithFailover } from './ai/streamFailover.ts';
import { sanitizeDrillConfig } from './prompts/sanitizers.ts';
import { buildTutorUserPrompt } from './prompts/templates.ts';
import { buildDeterministicCheckCodeFallback } from '../shared/offlineFallbacks.ts';
import { drainSseRemainder, extractSseEvents } from '../src/utils/sseParser.ts';
import { validateProgressBackup } from '../src/utils/progressBackup.ts';

type RecordedCall = {
  model: string;
  config?: Record<string, unknown>;
  contents?: unknown;
};

function createFakeAi(
  handler: (req: RecordedCall, callIndex: number) => Promise<Record<string, unknown>>
): { ai: GoogleGenAI; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fake = {
    models: {
      generateContent: async (req: RecordedCall) => {
        const idx = calls.length;
        calls.push(req);
        return handler(req, idx);
      },
    },
  };
  return { ai: fake as unknown as GoogleGenAI, calls };
}

test('fix-bug 2-turn tool loop: enforces ANY mode + maxOutputTokens, rejects forbidden String, verifies clean E0308 with abortSignal, and records telemetry', async () => {
  resetAiTelemetry();
  const lesson = DEFAULT_LESSONS[0];
  const abortController = new AbortController();
  const execCalls: Array<{ code: string; hasSignal: boolean }> = [];

  const verifyExec: RustExecVerifier = async (code, _timeoutMs, _priority, signal) => {
    execCalls.push({ code, hasSignal: signal === abortController.signal });
    return {
      ok: true,
      success: false,
      stdout: '',
      stderr:
        'error[E0308]: mismatched types\n --> src/main.rs:2:23\n  |\n2 |     let ready: bool = 1;\n  |                ----   ^ expected `bool`, found integer',
      cached: false,
    };
  };

  const { ai, calls } = createFakeAi(async (_req, idx) => {
    if (idx === 0) {
      // Turn 1: model proposes forbidden String::new() -> specGuard should block before calling rustc
      return {
        functionCalls: [
          {
            id: 'call-1',
            name: 'verify_rust_bug_candidate',
            args: { code: 'fn main() {\n    let s = String::new();\n    println!("{}", s);\n}' },
          },
        ],
        candidates: [
          {
            content: {
              role: 'model',
              parts: [
                {
                  functionCall: {
                    id: 'call-1',
                    name: 'verify_rust_bug_candidate',
                    args: {
                      code: 'fn main() {\n    let s = String::new();\n    println!("{}", s);\n}',
                    },
                  },
                },
              ],
            },
          },
        ],
        usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 40 },
      };
    }

    if (idx === 1) {
      // Turn 2: model self-corrects to a clean beginner bool type mismatch
      return {
        functionCalls: [
          {
            id: 'call-2',
            name: 'verify_rust_bug_candidate',
            args: { code: 'fn main() {\nlet ready: bool = 1;\nprintln!("{}", ready);\n}' },
          },
        ],
        candidates: [
          {
            content: {
              role: 'model',
              parts: [
                {
                  functionCall: {
                    id: 'call-2',
                    name: 'verify_rust_bug_candidate',
                    args: {
                      code: 'fn main() {\nlet ready: bool = 1;\nprintln!("{}", ready);\n}',
                    },
                  },
                },
              ],
            },
          },
        ],
        usageMetadata: { promptTokenCount: 180, candidatesTokenCount: 45 },
      };
    }

    // Turn 3: final DRILL_FINAL_SCHEMA JSON synthesis
    return {
      text: JSON.stringify({
        title: 'Bool Type Mismatch',
        explanation: 'Fix the bool variable assignment so rustc compiles cleanly.',
        requirements: ['Assign a valid bool literal to ready', 'Print ready cleanly'],
        specCitations: ['§10.1.1'],
        hints: ['Rust does not convert 1 to true automatically.'],
        verdict: 'info',
      }),
      usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 95 },
    };
  });

  const breaker = new ModelCircuitBreaker(60_000, 2);
  const res = await generateStructuredTutorResponse({
    ai,
    mode: 'fix-bug',
    lesson,
    systemInstruction: 'Spec-locked Rust tutor',
    promptText: 'Create a Lesson 1 fix-bug drill.',
    abortSignal: abortController.signal,
    verifyExec,
    breaker,
  });

  // Verify forced tool-calling config + token ceiling on Turn 1
  assert.equal(calls.length, 3);
  const turn1Cfg = calls[0].config as {
    maxOutputTokens?: number;
    toolConfig?: { functionCallingConfig?: { mode?: string; allowedFunctionNames?: string[] } };
  };
  assert.equal(turn1Cfg.maxOutputTokens, 768);
  assert.equal(turn1Cfg.toolConfig?.functionCallingConfig?.mode, FunctionCallingConfigMode.ANY);
  assert.deepEqual(turn1Cfg.toolConfig?.functionCallingConfig?.allowedFunctionNames, [
    'verify_rust_bug_candidate',
  ]);

  // Turn 1 was blocked by specGuard, so verifyExec ran ONLY once (Turn 2) with abortSignal forwarded
  assert.equal(execCalls.length, 1);
  assert.equal(execCalls[0].hasSignal, true);

  // Final drill is compiler-verified with formatted starterCode
  assert.equal(res.compilerVerified, true);
  assert.equal(res.title, 'Bool Type Mismatch');
  assert.ok(res.starterCode?.includes('    let ready: bool = 1;'));

  const telemetry = getAiTelemetrySnapshot();
  assert.equal(telemetry.toolOutcomes.turn2Pass, 1);
  assert.equal(telemetry.tokens.prompt, 500);
  assert.equal(telemetry.tokens.candidates, 180);
});

test('scratch-challenge 2-turn tool loop: blocks spoiled starter via validateScratchStarterTemplate before rustc, then passes clean // TODO template', async () => {
  resetAiTelemetry();
  const lesson = DEFAULT_LESSONS[0];
  let execCount = 0;

  const verifyExec: RustExecVerifier = async () => {
    execCount++;
    return {
      ok: true,
      success: true,
      stdout: '',
      stderr: '',
      cached: false,
    };
  };

  const { ai, calls } = createFakeAi(async (_req, idx) => {
    if (idx === 0) {
      // Turn 1: spoiled solution containing println!
      return {
        functionCalls: [
          {
            id: 'scratch-1',
            name: 'verify_rust_scratch_starter',
            args: {
              code: 'fn main() {\n    let is_ok: bool = true;\n    println!("{}", is_ok);\n}',
            },
          },
        ],
        candidates: [
          {
            content: {
              role: 'model',
              parts: [
                {
                  functionCall: {
                    id: 'scratch-1',
                    name: 'verify_rust_scratch_starter',
                    args: {
                      code: 'fn main() {\n    let is_ok: bool = true;\n    println!("{}", is_ok);\n}',
                    },
                  },
                },
              ],
            },
          },
        ],
        usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 35 },
      };
    }

    if (idx === 1) {
      // Turn 2: clean // TODO template
      return {
        functionCalls: [
          {
            id: 'scratch-2',
            name: 'verify_rust_scratch_starter',
            args: {
              code: 'fn main() {\n    // TODO: declare two bool flags and print their && result\n}',
            },
          },
        ],
        candidates: [
          {
            content: {
              role: 'model',
              parts: [
                {
                  functionCall: {
                    id: 'scratch-2',
                    name: 'verify_rust_scratch_starter',
                    args: {
                      code: 'fn main() {\n    // TODO: declare two bool flags and print their && result\n}',
                    },
                  },
                },
              ],
            },
          },
        ],
        usageMetadata: { promptTokenCount: 150, candidatesTokenCount: 30 },
      };
    }

    return {
      text: JSON.stringify({
        title: 'Boolean Gate from Scratch',
        explanation: 'Write a short program combining two bool flags with &&.',
        requirements: ['Declare two bool bindings', 'Combine with &&', 'Print the result'],
        specCitations: ['§10.1.1'],
        hints: ['Use true or false literals.'],
        verdict: 'info',
      }),
      usageMetadata: { promptTokenCount: 170, candidatesTokenCount: 80 },
    };
  });

  const breaker = new ModelCircuitBreaker(60_000, 2);
  const res = await generateStructuredTutorResponse({
    ai,
    mode: 'scratch-challenge',
    lesson,
    systemInstruction: 'Spec-locked Rust tutor',
    promptText: 'Create a Lesson 1 scratch challenge.',
    verifyExec,
    breaker,
  });

  assert.equal(calls.length, 3);
  // Turn 1 spoiled template was caught locally without burning a rustc call
  assert.equal(execCount, 1);
  assert.equal(res.compilerVerified, true);
  assert.ok(res.starterCode?.includes('// TODO'));
  assert.equal(getAiTelemetrySnapshot().toolOutcomes.turn2Pass, 1);

  // Direct unit checks on validateScratchStarterTemplate
  assert.equal(validateScratchStarterTemplate('let x = 1;').valid, false);
  assert.equal(
    validateScratchStarterTemplate('fn main() {\n    let a = true;\n    let b = false;\n}').valid,
    false
  );
  assert.equal(
    validateScratchStarterTemplate('fn main() {\n    // TODO: solve\n}').valid,
    true
  );
});

test('ModelCircuitBreaker failover: 503 UNAVAILABLE from MODEL_REASONING fails over cleanly to MODEL_FAST', async () => {
  const lesson = DEFAULT_LESSONS[1];
  const breaker = new ModelCircuitBreaker(60_000, 1);

  const { ai, calls } = createFakeAi(async (req) => {
    if (req.model === MODEL_REASONING) {
      throw new Error('503 UNAVAILABLE: model overloaded');
    }
    return {
      text: JSON.stringify({
        title: 'Fallback Explanation',
        explanation: 'Handled cleanly by fast model.',
        requirements: [],
        specCitations: ['§10.1.2'],
        hints: ['Check integer suffixes.'],
        verdict: 'info',
      }),
    };
  });

  const res = await generateStructuredTutorResponse({
    ai,
    mode: 'explain-error',
    lesson,
    systemInstruction: 'Spec-locked Rust tutor',
    promptText: 'Explain two compiler errors.',
    compilerStderr:
      'error[E0308]: mismatched types\n --> src/main.rs:2:1\nerror[E0384]: cannot assign twice\n --> src/main.rs:3:1',
    breaker,
  });

  assert.equal(calls.length, 2);
  assert.equal(calls[0].model, MODEL_REASONING);
  assert.equal(calls[1].model, MODEL_FAST);
  assert.equal(breaker.isCoolingDown(MODEL_REASONING), true);
  assert.equal(res.title, 'Fallback Explanation');
});

test('extractSseEvents & drainSseRemainder handle CRLF frames, multi-line data:, and trailing unflushed EOF frames', () => {
  const chunk1 =
    'data: {"type":"status","message":"Compiling..."}\r\n\r\n' +
    'data: {"type":"chunk",\r\n' +
    'data: "text":"hello"}\r\n\r\n' +
    'data: {"type":"done","response":{"title":"Final"}}';

  const { events, remainder } = extractSseEvents(chunk1);
  assert.equal(events.length, 2);
  assert.equal(JSON.parse(events[0]).type, 'status');
  assert.equal(JSON.parse(events[1]).text, 'hello');

  const drained = drainSseRemainder(remainder);
  assert.equal(drained.length, 1);
  assert.equal(JSON.parse(drained[0]).type, 'done');
  assert.equal(JSON.parse(drained[0]).response.title, 'Final');
});

test('validateProgressBackup accepts valid codeByTaskId entries and strips unknown task IDs', () => {
  const validTaskId = DEFAULT_LESSONS[0].miniTasks[0].id;
  const result = validateProgressBackup(
    JSON.stringify({
      schema: 'rust-workbench-progress.v1',
      activeLessonId: 1,
      completedLessons: [1],
      completedTaskIds: [validTaskId],
      codeByLesson: { 1: 'fn main() {}' },
      codeByTaskId: {
        [validTaskId]: 'fn main() {\n    let ok = false;\n    println!("{}", ok);\n}',
        'non-existent-task': 'fn main() { /* should be stripped */ }',
      },
      quirkHistoryByLesson: {},
    })
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.ok(result.data.codeByTaskId);
    assert.equal(
      result.data.codeByTaskId?.[validTaskId],
      'fn main() {\n    let ok = false;\n    println!("{}", ok);\n}'
    );
    assert.equal('non-existent-task' in (result.data.codeByTaskId ?? {}), false);
  }
});

test('runQuirkSnippetVerification compiles safe beginner snippet via injected verifyExec and rejects forbidden syntax', async () => {
  const lesson = DEFAULT_LESSONS[1];
  const execCalls: string[] = [];

  const verifyExec: RustExecVerifier = async (code) => {
    execCalls.push(code);
    return {
      ok: true,
      success: false,
      stdout: '',
      stderr: 'error: attempt to compute `200_u8 + 100_u8`, which would overflow',
      cached: false,
    };
  };

  // 1. Valid beginner snippet compiles/fails in rustc and returns verified snippet metadata
  const { ai: validAi } = createFakeAi(async () => ({
    functionCalls: [
      {
        id: 'quirk-call-1',
        name: 'test_rust_snippet',
        args: {
          code: 'fn main() {\n    let sum: u8 = 200u8 + 100u8;\n    println!("{}", sum);\n}',
        },
      },
    ],
    usageMetadata: { promptTokenCount: 60, candidatesTokenCount: 25 },
  }));

  const verified = await runQuirkSnippetVerification({
    ai: validAi,
    lesson,
    userQuestion: 'What happens if I add 200u8 + 100u8?',
    verifyExec,
    breaker: new ModelCircuitBreaker(60_000, 2),
  });
  assert.ok(verified);
  assert.equal(verified?.compiles, false);
  assert.ok(verified?.compactStderr.includes('overflow'));
  assert.equal(execCalls.length, 1);

  // 2. Snippet with forbidden concept (Vec) is rejected locally without invoking verifyExec
  const { ai: forbiddenAi } = createFakeAi(async () => ({
    functionCalls: [
      {
        id: 'quirk-call-2',
        name: 'test_rust_snippet',
        args: {
          code: 'fn main() {\n    let v = vec![1, 2, 3];\n    println!("{:?}", v);\n}',
        },
      },
    ],
  }));

  const rejected = await runQuirkSnippetVerification({
    ai: forbiddenAi,
    lesson,
    userQuestion: 'What happens if I push to a vector?',
    verifyExec,
    breaker: new ModelCircuitBreaker(60_000, 2),
  });
  assert.equal(rejected, null);
  assert.equal(execCalls.length, 1);
});

test('selectSmartModelRoute escalates conceptual "why" quirks & 3+ requirement drills while keeping simple 2-req clean drills on MODEL_FAST', () => {
  const breaker = new ModelCircuitBreaker(60_000, 2);

  // Conceptual "Why" quirk -> MODEL_REASONING
  const whyRoute = selectSmartModelRoute({
    mode: 'ask-quirk',
    userQuestion: 'Why is char 4 bytes?',
    isContextDependent: false,
    breaker,
  });
  assert.equal(whyRoute[0].model, MODEL_REASONING);

  // Simple factual quirk -> MODEL_FAST
  const factualRoute = selectSmartModelRoute({
    mode: 'ask-quirk',
    userQuestion: 'What is the max value of u8?',
    isContextDependent: false,
    breaker,
  });
  assert.equal(factualRoute[0].model, MODEL_FAST);

  // Simple 2-requirement clean check-code drill -> MODEL_FAST (saves reasoning tokens)
  const simpleDrillRoute = selectSmartModelRoute({
    mode: 'check-code',
    hasActiveDrillSpec: true,
    drillRequirementCount: 2,
    compilerStderr: '',
    breaker,
  });
  assert.equal(simpleDrillRoute[0].model, MODEL_FAST);

  // Complex 3-requirement check-code drill -> MODEL_REASONING
  const complexDrillRoute = selectSmartModelRoute({
    mode: 'check-code',
    hasActiveDrillSpec: true,
    drillRequirementCount: 3,
    compilerStderr: '',
    breaker,
  });
  assert.equal(complexDrillRoute[0].model, MODEL_REASONING);
});

test('buildTutorUserPrompt omits ORIGINAL BUGGY STARTER CODE for scratch-challenge check-code while preserving it for fix-bug', () => {
  const scratchPrompt = buildTutorUserPrompt({
    mode: 'check-code',
    lesson: DEFAULT_LESSONS[0],
    code: 'fn main() { let ok: bool = true; println!("{:?}", ok); }',
    compilerStderr: '',
    compilerStdout: 'true\n',
    previousDrillTitles: [],
    weakErrorCodes: [],
    activeDrill: {
      mode: 'scratch-challenge',
      title: 'Bool Print',
      explanation: 'Declare a bool and print it.',
      starterCode: 'fn main() {\n    // TODO: declare a bool\n}',
      requirements: ['Declare a bool', 'Print it'],
    },
  });
  assert.equal(scratchPrompt.includes('ORIGINAL BUGGY STARTER CODE'), false);

  const fixBugPrompt = buildTutorUserPrompt({
    mode: 'check-code',
    lesson: DEFAULT_LESSONS[0],
    code: 'fn main() { let ok: bool = true; println!("{:?}", ok); }',
    compilerStderr: '',
    compilerStdout: 'true\n',
    previousDrillTitles: [],
    weakErrorCodes: [],
    activeDrill: {
      mode: 'fix-bug',
      title: 'Fix Bool Literal',
      explanation: 'Replace 1 with true.',
      starterCode: 'fn main() {\n    let ok: bool = 1;\n}',
      requirements: ['Replace 1 with true'],
    },
  });
  assert.equal(fixBugPrompt.includes('ORIGINAL BUGGY STARTER CODE'), true);
});

test('runCoalescedStreamJob replays 300+ chunks losslessly in O(1) to late joiner while preserving reference-counted abort', async () => {
  const key = `lossless-300-${Date.now()}`;
  const sub1Events: StreamFanoutEvent[] = [];
  const sub2Events: StreamFanoutEvent[] = [];
  const ac1 = new AbortController();
  const ac2 = new AbortController();

  const state: {
    emitRef: ((event: StreamFanoutEvent) => void) | null;
    releaseProducer: (() => void) | null;
    capturedSignal: AbortSignal | null;
  } = {
    emitRef: null,
    releaseProducer: null,
    capturedSignal: null,
  };

  const p1 = runCoalescedStreamJob(
    key,
    (e) => sub1Events.push(e),
    ac1.signal,
    async (emit, sharedSignal) => {
      state.emitRef = emit;
      state.capturedSignal = sharedSignal;
      for (let i = 0; i < 300; i++) {
        emit({ type: 'chunk', text: `t${i},` });
      }
      await new Promise<void>((resolve) => {
        state.releaseProducer = resolve;
      });
    }
  );

  await Promise.resolve();

  // Late joiner after 300 chunks must receive all 300 merged into 1 replay chunk (no 256-event drop!)
  const p2 = runCoalescedStreamJob(
    key,
    (e) => sub2Events.push(e),
    ac2.signal,
    async () => {
      throw new Error('Producer must not start twice');
    }
  );

  assert.equal(sub2Events.length, 1);
  assert.equal(sub2Events[0].type, 'chunk');
  const replayedText = String(sub2Events[0].text ?? '');
  assert.ok(replayedText.startsWith('t0,t1,'));
  assert.ok(replayedText.endsWith('t298,t299,'));

  // Caller 1 aborts -> Caller 2 still finishes cleanly
  ac1.abort();
  await p1;
  assert.equal(state.capturedSignal?.aborted, false);

  state.emitRef?.({ type: 'chunk', text: 'END' });
  state.emitRef?.({ type: 'done', response: { title: 'Complete' } });
  state.releaseProducer?.();
  await p2;

  assert.equal(sub2Events.length, 3);
  assert.equal(sub2Events[1].text, 'END');
  assert.equal(sub2Events[2].type, 'done');
});

test('validateLessonTopicRelevance rejects off-topic fix-bug candidates in Turn 1, recovers in Turn 2, and compacts Turn-3 synthesis prompt', async () => {
  // Pure unit checks across lessons 1-5
  assert.equal(validateLessonTopicRelevance(1, 'fn main() { let x: bool = 1; }').relevant, true);
  assert.equal(validateLessonTopicRelevance(1, 'fn main() { let x: u8 = 1; }').relevant, false);
  assert.equal(validateLessonTopicRelevance(2, 'fn main() { let x: u8 = 300; }').relevant, true);
  assert.equal(validateLessonTopicRelevance(3, "fn main() { let c: char = 'a'; }").relevant, true);
  assert.equal(validateLessonTopicRelevance(4, 'fn main() { let t = (1, true); println!("{}", t.0); }').relevant, true);
  assert.equal(validateLessonTopicRelevance(4, 'fn main() { let n: u8 = 300; }').relevant, false);
  assert.equal(validateLessonTopicRelevance(5, 'fn main() { let a: [u8; 3] = [1, 2, 3]; }').relevant, true);
  assert.equal(validateLessonTopicRelevance(5, 'fn main() { let c: char = \'x\'; }').relevant, false);

  // Full 2-turn recovery test on Lesson 4 (Tuples): Turn 1 proposes integer-only bug -> rejected locally -> Turn 2 fixes to tuple bug
  const lesson4 = DEFAULT_LESSONS[3];
  const execCalls: string[] = [];
  const verifyExec: RustExecVerifier = async (code) => {
    execCalls.push(code);
    return {
      ok: true,
      success: false,
      stdout: '',
      stderr: 'error[E0308]: mismatched types\n --> src/main.rs:2:28\n  |\n2 |     let pair: (i32, bool) = (10, 1);',
      cached: false,
    };
  };

  const { ai, calls } = createFakeAi(async (_req, idx) => {
    if (idx === 0) {
      // Off-topic integer bug for Lesson 4 (no tuple!)
      return {
        functionCalls: [
          {
            id: 't1',
            name: 'verify_rust_bug_candidate',
            args: { code: 'fn main() {\n    let n: u8 = 300;\n    println!("{}", n);\n}' },
          },
        ],
        candidates: [
          {
            content: {
              role: 'model',
              parts: [
                {
                  functionCall: {
                    id: 't1',
                    name: 'verify_rust_bug_candidate',
                    args: { code: 'fn main() {\n    let n: u8 = 300;\n    println!("{}", n);\n}' },
                  },
                },
              ],
            },
          },
        ],
      };
    }
    if (idx === 1) {
      // On-topic tuple bug for Lesson 4
      return {
        functionCalls: [
          {
            id: 't2',
            name: 'verify_rust_bug_candidate',
            args: { code: 'fn main() {\n    let pair: (i32, bool) = (10, 1);\n    println!("{:?}", pair.0);\n}' },
          },
        ],
        candidates: [
          {
            content: {
              role: 'model',
              parts: [
                {
                  functionCall: {
                    id: 't2',
                    name: 'verify_rust_bug_candidate',
                    args: { code: 'fn main() {\n    let pair: (i32, bool) = (10, 1);\n    println!("{:?}", pair.0);\n}' },
                  },
                },
              ],
            },
          },
        ],
      };
    }
    return {
      text: JSON.stringify({
        title: 'Tuple Field Type Mismatch',
        explanation: 'Fix the second element in the tuple to match bool.',
        requirements: ['Keep the (i32, bool) tuple', 'Replace 1 with a valid bool'],
        specCitations: ['§10.1.6'],
        hints: ['Rust tuples check every slot type strictly.'],
        verdict: 'info',
      }),
    };
  });

  const result = await generateStructuredTutorResponse({
    ai,
    mode: 'fix-bug',
    lesson: lesson4,
    systemInstruction: 'Spec-locked tutor',
    promptText: 'Create a Lesson 4 tuple bug drill.',
    verifyExec,
    breaker: new ModelCircuitBreaker(60_000, 2),
  });

  // Turn 1 off-topic code was blocked before calling rustc
  assert.equal(execCalls.length, 1);
  assert.equal(result.compilerVerified, true);
  assert.ok(result.starterCode?.includes('(10, 1)'));

  // Turn 3 synthesis uses compacted single-turn string prompt (never replaying failed Turn-1 snippet!)
  assert.equal(typeof calls[2].contents, 'string');
  assert.equal(String(calls[2].contents).includes('let n: u8 = 300'), false);
  assert.equal(String(calls[2].contents).includes('let pair: (i32, bool) = (10, 1);'), true);
});

test('buildDeterministicCheckCodeFallback and expanded shouldVerifyQuirkWithRustc cover offline and empirical quirk edge cases', () => {
  const lesson = DEFAULT_LESSONS[1];

  // 1. Compile error fallback
  const errFb = buildDeterministicCheckCodeFallback({
    lesson,
    compiledCleanly: false,
    compilerStderr: 'error[E0308]: mismatched types\n --> src/main.rs:2:15',
    deterministicChecks: [{ label: 'Compiles cleanly', passed: false }],
  });
  assert.equal(errFb.fallback, true);
  assert.equal(errFb.verdict, 'needs-work');
  assert.ok(errFb.title.includes('E0308'));

  // 2. Failed spec checks fallback
  const missingFb = buildDeterministicCheckCodeFallback({
    lesson,
    compiledCleanly: true,
    deterministicChecks: [
      { label: 'Compiles cleanly', passed: true },
      { label: 'Prints updated value', passed: false, detail: 'Add println!' },
    ],
  });
  assert.equal(missingFb.fallback, true);
  assert.equal(missingFb.verdict, 'needs-work');
  assert.ok(missingFb.title.includes('1 Item'));

  // 3. Clean compile fallback
  const cleanFb = buildDeterministicCheckCodeFallback({
    lesson,
    compiledCleanly: true,
    deterministicChecks: [{ label: 'Compiles cleanly', passed: true }],
  });
  assert.equal(cleanFb.fallback, true);
  assert.equal(cleanFb.verdict, 'info');
  assert.ok(cleanFb.title.includes('Compiled Cleanly'));

  // 4. Expanded empirical quirk detection
  assert.equal(shouldVerifyQuirkWithRustc('Why does 255u8 + 1 fail in Rust?'), true);
  assert.equal(shouldVerifyQuirkWithRustc('What is the size of char in bytes?'), true);
  assert.equal(shouldVerifyQuirkWithRustc('Can a tuple hold different types?'), true);
  assert.equal(shouldVerifyQuirkWithRustc('Why did Rust designers pick the name bool?'), false);
});

test('multi-lesson DrillConfig: sanitizeDrillConfig, synthesis prompt injection, and multi-lesson topic relevance validation', () => {
  const sanitized = sanitizeDrillConfig(
    {
      lessonIds: [5, 2, 2, 99, 4],
      difficulty: 'spec-deep-dive',
      skillFocus: 'compound-nesting',
    },
    1
  );
  assert.deepEqual(sanitized.lessonIds, [2, 4, 5]);
  assert.equal(sanitized.difficulty, 'spec-deep-dive');
  assert.equal(sanitized.skillFocus, 'compound-nesting');

  const multiPrompt = buildTutorUserPrompt({
    mode: 'scratch-challenge',
    lesson: DEFAULT_LESSONS[1],
    code: '',
    compilerStderr: '',
    compilerStdout: '',
    previousDrillTitles: [],
    weakErrorCodes: [],
    activeDrill: null,
    drillConfig: sanitized,
  });
  assert.ok(multiPrompt.includes('CROSS-LESSON Write-from-Scratch synthesis'));
  assert.ok(multiPrompt.includes('MULTI-LESSON REQUIREMENT'));
  assert.ok(multiPrompt.includes('Targeted Rust property:'));

  // Multi-lesson topic validator requires constructs from >= 2 selected lessons
  assert.equal(
    validateLessonTopicRelevance(
      [2, 4, 5],
      'fn main() {\n    let packet: [(u16, bool); 2] = [(200, true), (404, false)];\n    println!("{:?}", packet[0].0);\n}'
    ).relevant,
    true
  );
  assert.equal(
    validateLessonTopicRelevance(
      [2, 4, 5],
      'fn main() {\n    let count: u8 = 42;\n    println!("{}", count);\n}'
    ).relevant,
    false
  );
});

test('generatePredictQuizResponse empirically verifies candidate snippet on rustc and rejects forbidden syntax', async () => {
  const lesson = DEFAULT_LESSONS[3];
  const execCalls: string[] = [];
  const verifyExec: RustExecVerifier = async (code) => {
    execCalls.push(code);
    return {
      ok: true,
      success: false,
      stdout: '',
      stderr: 'error[E0308]: mismatched types\nexpected `(i32,)`, found `i32`',
      cached: false,
    };
  };

  const { ai } = createFakeAi(async () => ({
    text: JSON.stringify({
      title: 'Parenthesized Scalar vs 1-Tuple',
      specRefs: ['§10.1.6'],
      code: 'fn main() {\n    let single: (i32,) = (42);\n    println!("{:?}", single);\n}',
      prompt: 'What happens when rustc compiles this snippet?',
      choices: [
        { id: 'a', label: 'Compiles and prints (42,)', category: 'compiles' },
        {
          id: 'b',
          label: 'Compile error: (42) is i32, not a 1-tuple (i32,)',
          category: 'compile-error',
        },
        { id: 'c', label: 'Compiles and prints 42', category: 'compiles' },
        { id: 'd', label: 'Runtime panic when printing', category: 'runtime-panic' },
      ],
      correctChoiceId: 'b',
      expectedOutcome: 'compile-error',
      explanation: 'Single-element tuples require a trailing comma: (42,).',
      propertyTakeaway: '(x) is grouping syntax; (x,) constructs a 1-tuple.',
    }),
  }));

  const res = await generatePredictQuizResponse({
    ai,
    lesson,
    drillConfig: {
      lessonIds: [4],
      difficulty: 'edge-case',
      skillFocus: 'tuple-shape-unit',
    },
    systemInstruction: 'Spec-locked tutor',
    promptText: 'Generate a predict-quiz question.',
    verifyExec,
    breaker: new ModelCircuitBreaker(60_000, 2),
  });

  assert.equal(execCalls.length, 1);
  assert.equal(res.compilerVerified, true);
  assert.ok(res.predictQuestion);
  assert.equal(res.predictQuestion?.expectedOutcome, 'compile-error');
  assert.equal(res.predictQuestion?.correctChoiceId, 'b');
  assert.equal(res.predictQuestion?.source, 'ai');
});

test('generatePredictQuizResponse executes 1-turn self-healing repair when Turn-1 choices lack the real rustc outcome category', async () => {
  const lesson = DEFAULT_LESSONS[1]; // Numbers
  let llmCalls = 0;

  const { ai } = createFakeAi(async () => {
    llmCalls++;
    if (llmCalls === 1) {
      // Turn 1: snippet actually compiles and prints "42", but all 4 choices claim compile-error or runtime-panic!
      return {
        text: JSON.stringify({
          title: 'Turn 1 Mismatched Choices',
          code: 'fn main() {\n    let x: i32 = 42;\n    println!("{}", x);\n}',
          prompt: 'What happens when rustc compiles and runs this program?',
          choices: [
            { id: 'a', label: 'Fails to compile with E0308', category: 'compile-error' },
            { id: 'b', label: 'Fails to compile with E0277', category: 'compile-error' },
            { id: 'c', label: 'Panics at runtime with overflow', category: 'runtime-panic' },
            { id: 'd', label: 'Fails to compile due to missing mut', category: 'compile-error' },
          ],
          correctChoiceId: 'a',
          expectedOutcome: 'compile-error',
          explanation: 'Wrong initial explanation.',
          propertyTakeaway: 'i32 holds 32-bit signed integers.',
          specRefs: ['§10.1.2'],
        }),
      };
    }
    // Turn 2 (self-healing repair): provides choices matching actual rustc stdout "42"
    return {
      text: JSON.stringify({
        title: 'Repaired i32 Prediction',
        code: 'fn main() {\n    let x: i32 = 42;\n    println!("{}", x);\n}',
        prompt: 'What happens when rustc compiles and runs this program?',
        choices: [
          { id: 'a', label: 'Fails to compile with E0308', category: 'compile-error' },
          { id: 'b', label: 'Compiles and prints 42', category: 'compiles' },
          { id: 'c', label: 'Compiles and prints 0', category: 'compiles' },
          { id: 'd', label: 'Panics at runtime', category: 'runtime-panic' },
        ],
        correctChoiceId: 'c', // Even if LLM says 'c' ("prints 0"), reconcilePredictionWithRustc will pick 'b' ("prints 42")!
        expectedOutcome: 'compiles',
        explanation: 'let x: i32 = 42 compiles cleanly and prints 42.',
        propertyTakeaway: 'i32 is the default signed 32-bit integer type (§10.1.2).',
        specRefs: ['§10.1.2'],
      }),
    };
  });

  const verifyExec: RustExecVerifier = async () => ({
    ok: true,
    success: true,
    stdout: '42\n',
    stderr: '',
    cached: false,
  });

  const res = await generatePredictQuizResponse({
    ai,
    lesson,
    drillConfig: {
      lessonIds: [2],
      difficulty: 'edge-case',
      skillFocus: 'numeric-overflow-casts',
    },
    systemInstruction: 'Spec-locked tutor',
    promptText: 'Generate a predict-quiz question.',
    verifyExec,
    breaker: new ModelCircuitBreaker(60_000, 2),
  });

  assert.equal(llmCalls, 2);
  assert.equal(res.compilerVerified, true);
  assert.equal(res.predictQuestion?.expectedOutcome, 'compiles');
  // reconcilePredictionWithRustc matches stdout "42" to choice 'b' ("Compiles and prints 42")
  assert.equal(res.predictQuestion?.correctChoiceId, 'b');
});

test('generatePredictQuizResponse fails closed instead of serving unverified contradictory or off-topic quizzes', async () => {
  const lesson8 = DEFAULT_LESSONS.find((l) => l.id === 8)!;

  // Every attempt returns an off-topic snippet (no logical operators) whose choices also contradict rustc
  const { ai, calls } = createFakeAi(async () => ({
    text: JSON.stringify({
      title: 'Unverified Off-Topic Quiz',
      code: 'fn main() {\n    let x: u8 = 5;\n    println!("{}", x);\n}',
      prompt: 'What happens?',
      choices: [
        { id: 'a', label: 'Compile error E0308', category: 'compile-error' },
        { id: 'b', label: 'Compile error E0384', category: 'compile-error' },
        { id: 'c', label: 'Runtime panic', category: 'runtime-panic' },
        { id: 'd', label: 'Compile error E0604', category: 'compile-error' },
      ],
      correctChoiceId: 'a',
      expectedOutcome: 'compile-error',
      specCitations: ['§8.2.9'],
      explanation: 'Wrong claim.',
      propertyTakeaway: 'Wrong takeaway.',
    }),
  }));

  const verifyExec: RustExecVerifier = async () => ({
    ok: true,
    success: true,
    stdout: '5\n',
    stderr: '',
    cached: false,
  });

  await assert.rejects(
    () =>
      generatePredictQuizResponse({
        ai,
        lesson: lesson8,
        drillConfig: {
          lessonIds: [8],
          difficulty: 'edge-case',
          skillFocus: 'operators-precedence-logic',
        },
        systemInstruction: 'Spec-locked tutor',
        promptText: 'Generate a Lesson 8 predict-quiz question.',
        verifyExec,
        breaker: new ModelCircuitBreaker(60_000, 2),
      }),
    /could not be verified/i
  );
  // Attempted both primary + fallback models (2 turns each = 4 calls) and refused to serve wrong answer
  assert.equal(calls.length, 4);
});

test('generatePredictQuizResponse uses native verify_predict_snippet tool calling: rejects Turn-1 forbidden/off-topic snippet locally, verifies Turn-2 on rustc, and synthesizes locked JSON', async () => {
  resetAiTelemetry();
  const lesson4 = DEFAULT_LESSONS[3];
  const execCalls: string[] = [];

  const verifyExec: RustExecVerifier = async (code) => {
    execCalls.push(code);
    return {
      ok: true,
      success: false,
      stdout: '',
      stderr: 'error[E0308]: mismatched types\nexpected `(i32,)`, found `i32`',
      cached: false,
    };
  };

  const { ai, calls } = createFakeAi(async (_req, idx) => {
    if (idx === 0) {
      // Turn 1: off-topic & forbidden Vec snippet -> rejected locally before calling rustc
      return {
        functionCalls: [
          {
            id: 'pred-1',
            name: 'verify_predict_snippet',
            args: { code: 'fn main() {\n    let v = vec![1, 2];\n    println!("{:?}", v);\n}' },
          },
        ],
        candidates: [
          {
            content: {
              role: 'model',
              parts: [
                {
                  functionCall: {
                    id: 'pred-1',
                    name: 'verify_predict_snippet',
                    args: {
                      code: 'fn main() {\n    let v = vec![1, 2];\n    println!("{:?}", v);\n}',
                    },
                  },
                },
              ],
            },
          },
        ],
        usageMetadata: { promptTokenCount: 110, candidatesTokenCount: 35 },
      };
    }

    if (idx === 1) {
      // Turn 2: clean on-topic Lesson 4 tuple snippet -> verified by rustc
      return {
        functionCalls: [
          {
            id: 'pred-2',
            name: 'verify_predict_snippet',
            args: {
              code: 'fn main() {\n    let single: (i32,) = (77);\n    println!("{:?}", single);\n}',
            },
          },
        ],
        candidates: [
          {
            content: {
              role: 'model',
              parts: [
                {
                  functionCall: {
                    id: 'pred-2',
                    name: 'verify_predict_snippet',
                    args: {
                      code: 'fn main() {\n    let single: (i32,) = (77);\n    println!("{:?}", single);\n}',
                    },
                  },
                },
              ],
            },
          },
        ],
        usageMetadata: { promptTokenCount: 140, candidatesTokenCount: 40 },
      };
    }

    // Turn 3: grounded JSON synthesis using the locked rustc-verified snippet
    return {
      text: JSON.stringify({
        title: '1-Tuple Comma Requirement',
        code: 'fn main() {\n    let single: (i32,) = (77);\n    println!("{:?}", single);\n}',
        prompt: 'What happens when rustc compiles this snippet?',
        choices: [
          { id: 'a', label: 'Compiles and prints (77,)', category: 'compiles' },
          { id: 'b', label: 'Compile error E0308: (77) is i32, not (i32,)', category: 'compile-error' },
          { id: 'c', label: 'Compiles and prints 77', category: 'compiles' },
          { id: 'd', label: 'Runtime panic when printing', category: 'runtime-panic' },
        ],
        correctChoiceId: 'b',
        expectedOutcome: 'compile-error',
        specCitations: ['§10.1.6'],
        explanation: 'Without a trailing comma, (77) is just a parenthesized i32.',
        propertyTakeaway: 'A 1-element tuple always needs a trailing comma: (x,).',
      }),
      usageMetadata: { promptTokenCount: 160, candidatesTokenCount: 90 },
    };
  });

  const res = await generatePredictQuizResponse({
    ai,
    lesson: lesson4,
    drillConfig: {
      lessonIds: [4],
      difficulty: 'edge-case',
      skillFocus: 'tuple-shape-unit',
    },
    systemInstruction: 'Spec-locked tutor',
    promptText: 'Generate a Lesson 4 predict-quiz question.',
    verifyExec,
    breaker: new ModelCircuitBreaker(60_000, 2),
  });

  assert.equal(calls.length, 3);
  const turn1Cfg = calls[0].config as {
    toolConfig?: { functionCallingConfig?: { mode?: string; allowedFunctionNames?: string[] } };
  };
  assert.equal(turn1Cfg.toolConfig?.functionCallingConfig?.mode, FunctionCallingConfigMode.ANY);
  assert.deepEqual(turn1Cfg.toolConfig?.functionCallingConfig?.allowedFunctionNames, [
    'verify_predict_snippet',
  ]);
  // Turn 1 forbidden Vec was rejected locally -> rustc ran ONLY ONCE on Turn 2
  assert.equal(execCalls.length, 1);
  assert.equal(res.compilerVerified, true);
  assert.equal(res.predictQuestion?.expectedOutcome, 'compile-error');
  assert.equal(res.predictQuestion?.correctChoiceId, 'b');
  assert.equal(getAiTelemetrySnapshot().toolOutcomes.turn2Pass, 1);
});

test('runCoalescedStreamJob prevents zombie-key deadlock on pre-aborted Caller 1, isolates throwing subscribers, and coalesceTutorJob cleans up sync throws', async () => {
  // 1. Pre-aborted Caller 1 MUST NOT leave a zombie key in streamInFlight
  const key = `zombie-guard-${Date.now()}`;
  const preAborted = new AbortController();
  preAborted.abort();

  let producerStarts = 0;
  await runCoalescedStreamJob(
    key,
    () => {},
    preAborted.signal,
    async (emit) => {
      producerStarts++;
      emit({ type: 'done', response: { ok: true } });
    }
  );
  assert.equal(producerStarts, 0);
  assert.equal(getCoalescedInFlightCounts().stream, 0);

  // Caller 2 arriving immediately on the same key runs the producer cleanly and does NOT hang
  const caller2Events: StreamFanoutEvent[] = [];
  await runCoalescedStreamJob(
    key,
    (ev) => caller2Events.push(ev),
    new AbortController().signal,
    async (emit) => {
      producerStarts++;
      emit({ type: 'chunk', text: 'hello' });
      emit({ type: 'done', response: { ok: true } });
    }
  );
  assert.equal(producerStarts, 1);
  assert.equal(caller2Events.some((e) => e.type === 'done'), true);
  assert.equal(getCoalescedInFlightCounts().stream, 0);

  // 2. Throwing subscriber during fan-out cannot break sibling subscriber or leak key
  const fanoutKey = `throwing-sub-${Date.now()}`;
  const healthyEvents: StreamFanoutEvent[] = [];
  let releaseStream!: () => void;
  const pBad = runCoalescedStreamJob(
    fanoutKey,
    () => {
      throw new Error('broken socket write');
    },
    new AbortController().signal,
    async (emit) => {
      await new Promise<void>((resolve) => {
        releaseStream = resolve;
      });
      emit({ type: 'chunk', text: 'safe-chunk' });
      emit({ type: 'done', response: { ok: true } });
    }
  );
  const pGood = runCoalescedStreamJob(
    fanoutKey,
    (ev) => healthyEvents.push(ev),
    new AbortController().signal,
    async () => {
      throw new Error('Producer must not run twice');
    }
  );
  await Promise.resolve();
  releaseStream();
  await Promise.all([pBad, pGood]);
  assert.equal(healthyEvents.some((e) => e.type === 'chunk' && e.text === 'safe-chunk'), true);
  assert.equal(healthyEvents.some((e) => e.type === 'done'), true);
  assert.equal(getCoalescedInFlightCounts().stream, 0);

  // 3. Synchronous throw inside coalesceTutorJob still evicts key cleanly
  const syncKey = `sync-throw-${Date.now()}`;
  await assert.rejects(
    () =>
      coalesceTutorJob(syncKey, () => {
        throw new Error('sync boom');
      }),
    /sync boom/
  );
  assert.equal(getCoalescedInFlightCounts().tutor, 0);
});

test('tutorStreamRoute aborts silent mid-stream stalls via watchdog, fails over to fallback model, and leaks zero semaphore slots', async () => {
  const breaker = new ModelCircuitBreaker(60_000, 1);
  const seenModels: string[] = [];
  let stalledAttemptAborted = false;

  const fakeStreamAi = {
    models: {
      generateContentStream: async (req: {
        model: string;
        config?: { abortSignal?: AbortSignal };
      }) => {
        seenModels.push(req.model);
        const signal = req.config?.abortSignal;
        if (seenModels.length === 1) {
          // Attempt 1 yields one partial chunk then stalls forever without respecting close
          signal?.addEventListener('abort', () => {
            stalledAttemptAborted = true;
          });
          return {
            [Symbol.asyncIterator]() {
              let yielded = false;
              return {
                async next() {
                  if (!yielded) {
                    yielded = true;
                    return { done: false, value: { text: 'TITLE: Partial stalled...' } };
                  }
                  // Silent TCP/HTTP2 stall: never resolves
                  return await new Promise<IteratorResult<{ text: string }>>(() => {});
                },
              };
            },
          };
        }
        // Attempt 2 (fallback model) succeeds cleanly
        return (async function* () {
          yield {
            text: 'TITLE: Recovered Explanation\nVERDICT: info\nCITATIONS: §10.1.1\n\nFallback model answered cleanly.\n\nHINTS:\n- Check your types.',
            usageMetadata: { promptTokenCount: 50, candidatesTokenCount: 40 },
          };
        })();
      },
    },
  } as unknown as GoogleGenAI;

  const app = express();
  app.use(express.json());
  app.use(
    createTutorStreamRouter({
      maxCodeLength: 32_768,
      tutorLimiter: (_req, _res, next) => next(),
      aiClient: fakeStreamAi,
      breaker,
      streamTimeouts: { openMs: 200, chunkIdleMs: 45, totalMs: 250 },
    })
  );

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  try {
    const resp = await fetch(`http://127.0.0.1:${addr.port}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'ask-quirk',
        lessonId: 1,
        userQuestion: `Simple stall recovery probe ${Date.now()}`,
      }),
    });
    assert.equal(resp.status, 200);
    const body = await resp.text();
    const { events, remainder } = extractSseEvents(body);
    const allEvents = [...events, ...drainSseRemainder(remainder)].map(
      (raw) => JSON.parse(raw) as Record<string, unknown>
    );

    assert.equal(seenModels.length, 2);
    assert.equal(stalledAttemptAborted, true);
    assert.equal(allEvents.some((e) => e.type === 'reset'), true);
    const doneEvent = allEvents.find((e) => e.type === 'done') as
      | { response?: { title?: string } }
      | undefined;
    assert.equal(doneEvent?.response?.title, 'Recovered Explanation');

    // Verify all 6 geminiSemaphore permits can be acquired immediately (zero leaked slots)
    const releases = await Promise.all(Array.from({ length: 6 }, () => acquireGeminiSlot()));
    for (const rel of releases) rel();
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});

test('runWithAttemptSignal aborts underlying signal on timeout and selectSmartModelRoute + telemetry resolve env model overrides dynamically', async () => {
  // 1. runWithAttemptSignal fires attemptSignal.aborted on timeout
  let capturedSignal: AbortSignal | null = null;
  await assert.rejects(
    () =>
      runWithAttemptSignal(35, undefined, (sig) => {
        capturedSignal = sig;
        return new Promise(() => {});
      }),
    /AI_ATTEMPT_TIMEOUT/
  );
  assert.equal((capturedSignal as AbortSignal | null)?.aborted, true);

  // 2. Dynamic post-import model overrides work in selectSmartModelRoute and recordRouteSelection
  const customEnv: NodeJS.ProcessEnv = {
    GEMINI_MODEL_FAST: 'custom-fast-preview',
    GEMINI_MODEL_REASONING: 'custom-reasoning-preview',
  };
  const breaker = new ModelCircuitBreaker(60_000, 2);

  const fastRoute = selectSmartModelRoute({
    mode: 'ask-quirk',
    userQuestion: 'What is max u8?',
    isContextDependent: false,
    breaker,
    env: customEnv,
  });
  assert.equal(fastRoute[0].model, 'custom-fast-preview');
  assert.equal(fastRoute[1].model, 'custom-reasoning-preview');

  const deepRoute = selectSmartModelRoute({
    mode: 'fix-bug',
    breaker,
    env: customEnv,
  });
  assert.equal(deepRoute[0].model, 'custom-reasoning-preview');

  resetAiTelemetry();
  recordRouteSelection('custom-reasoning-preview', customEnv);
  recordRouteSelection('custom-fast-preview', customEnv);
  const snap = getAiTelemetrySnapshot();
  assert.equal(snap.routes.reasoning, 1);
  assert.equal(snap.routes.fast, 1);
});

test('runGeminiStreamWithFailover resets partial output on transient primary failure and honors client AbortSignal', async () => {
  // 1. Mid-stream transient error on primary triggers onReset + onSwitchModel and succeeds on backup
  let callCount = 0;
  const fakeAi = {
    models: {
      generateContentStream: async ({ model }: { model: string }) => {
        callCount += 1;
        if (model === MODEL_REASONING) {
          return (async function* () {
            yield { text: 'partial-draft-' };
            throw Object.assign(new Error('503 Service Unavailable'), { status: 503 });
          })();
        }
        return (async function* () {
          yield { text: 'clean ' };
          yield { text: 'backup', usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } };
        })();
      },
    },
  } as unknown as GoogleGenAI;

  const breaker = new ModelCircuitBreaker(60_000, 1);
  const chunks: string[] = [];
  let resetCount = 0;
  const switchedTo: string[] = [];

  const result = await runGeminiStreamWithFailover({
    ai: fakeAi,
    attempts: [
      { model: MODEL_REASONING, useThinking: true },
      { model: MODEL_FAST, useThinking: false },
    ],
    breaker,
    systemInstruction: 'sys',
    contents: 'prompt',
    maxOutputTokens: 256,
    signal: new AbortController().signal,
    openTimeoutMs: 2_000,
    chunkIdleTimeoutMs: 2_000,
    totalStreamTimeoutMs: 5_000,
    onChunk: (piece) => chunks.push(piece),
    onReset: () => {
      resetCount += 1;
      chunks.length = 0;
    },
    onSwitchModel: (nextModel) => switchedTo.push(nextModel),
  });

  assert.equal(result.succeeded, true);
  assert.equal(result.aborted, false);
  assert.equal(result.model, MODEL_FAST);
  assert.equal(result.fullText, 'clean backup');
  assert.deepEqual(chunks, ['clean ', 'backup']);
  assert.equal(resetCount, 1);
  assert.deepEqual(switchedTo, [MODEL_FAST]);
  assert.equal(callCount, 2);
  assert.equal(breaker.isCoolingDown(MODEL_REASONING), true);

  // 2. Client AbortSignal stops immediately without trying backup
  const controller = new AbortController();
  controller.abort();
  let abortedCalls = 0;
  const abortAi = {
    models: {
      generateContentStream: async () => {
        abortedCalls += 1;
        return (async function* () {
          yield { text: 'should not run' };
        })();
      },
    },
  } as unknown as GoogleGenAI;

  const abortedRes = await runGeminiStreamWithFailover({
    ai: abortAi,
    attempts: [
      { model: MODEL_REASONING, useThinking: false },
      { model: MODEL_FAST, useThinking: false },
    ],
    breaker: new ModelCircuitBreaker(60_000, 2),
    systemInstruction: 'sys',
    contents: 'prompt',
    maxOutputTokens: 256,
    signal: controller.signal,
    openTimeoutMs: 2_000,
    chunkIdleTimeoutMs: 2_000,
    totalStreamTimeoutMs: 5_000,
    onChunk: () => {},
    onReset: () => {},
  });

  assert.equal(abortedRes.succeeded, false);
  assert.equal(abortedRes.aborted, true);
  assert.equal(abortedCalls, 0);
});


