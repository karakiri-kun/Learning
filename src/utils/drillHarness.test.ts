import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import type { GoogleGenAI } from '@google/genai';
import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import {
  CURATED_BUG_SURGERY,
  CURATED_WRITE_SCRATCH,
} from '../data/mastery/camp/campCuratedCodingDrills.ts';
import { CAMP_NUANCES } from '../data/mastery/camp/campNuances.ts';
import {
  CAMP_CONCEPT_AXES,
  CAMP_EDGE_PRESSURE_ANGLES,
  synthesizeCombinatorialEdge,
} from './mastery/camp/campRoundPlanner.ts';
import {
  evaluateDrillWithRustcHarness,
  formatHarnessFailureDetail,
  HARNESS_OK_SENTINEL,
  injectHarnessIntoFnMain,
  validateRustAssertions,
} from './drillHarness.ts';
import {
  resolveTrustedDrillHarness,
  signDrillHarness,
  verifySignedDrillHarness,
} from '../../server/ai/harnessSigner.ts';
import { generateStructuredTutorResponse } from '../../server/aiRouter.ts';
import { ModelCircuitBreaker } from '../../server/ai/routing.ts';
import type { RustExecVerifier } from '../../server/ai/rustCandidateVerifier.ts';
import { createTutorStreamRouter } from '../../server/routes/tutorStreamRoute.ts';
import { createRateLimiter } from '../../server/rateLimit.ts';
import { drainSseRemainder, extractSseEvents } from './sseParser.ts';

async function withServer(
  app: express.Express,
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test('Training Camp combinatorial engine spans all 14 lessons across 3 tracks with track-coherent pressure angles', () => {
  const axisLessonIds = CAMP_CONCEPT_AXES.map((a) => a.lessonId).sort((a, b) => a - b);
  const curriculumLessonIds = DEFAULT_LESSONS.map((l) => l.id).sort((a, b) => a - b);
  assert.deepEqual(
    axisLessonIds,
    curriculumLessonIds,
    'CAMP_CONCEPT_AXES must cover every lesson in DEFAULT_LESSONS'
  );

  // Every track has dedicated pressure angles
  const tracks = new Set(CAMP_EDGE_PRESSURE_ANGLES.map((a) => a.track));
  assert.deepEqual([...tracks].sort(), ['expressions-bits', 'ieee-754', 'rust-core']);

  // Track II bit-foundation nuances exist for Lessons 9 and 10
  const nuanceIds = new Set(CAMP_NUANCES.map((n) => n.id));
  assert.ok(nuanceIds.has('bit-nibble-hex-xor'));
  assert.ok(nuanceIds.has('bit-shift-mask-to-bits'));

  // IEEE 754 combinatorial synthesis cross-pollinates Track III + Track II/L2 and IEEE/bits angles
  const ieeeCombo = synthesizeCombinatorialEdge({
    roundIndex: 2,
    depth: 3,
    anchorSkill: 'ieee754-formats-bits',
    anchorLessons: [12, 13],
    usedSignatures: [],
    unlockedMaxLessonId: 14,
  });
  assert.ok(ieeeCombo.lessonIds.includes(12));
  assert.ok(ieeeCombo.lessonIds.length >= 3);
  const allowedIeeeTracks = new Set(['ieee-754', 'expressions-bits']);
  const pickedAngle = CAMP_EDGE_PRESSURE_ANGLES.find((a) => a.label === ieeeCombo.pressureAngle);
  assert.ok(pickedAngle && allowedIeeeTracks.has(pickedAngle.track));

  // Early Track I learner (max lesson 4) is NOT blindsided by IEEE 754 lessons/angles
  const earlyCombo = synthesizeCombinatorialEdge({
    roundIndex: 1,
    depth: 2,
    anchorSkill: 'mutability-shadowing',
    anchorLessons: [1],
    usedSignatures: [],
    unlockedMaxLessonId: 4,
  });
  assert.ok(
    earlyCombo.lessonIds.every((id) => id <= 4),
    `Expected lessons <= 4 for early Track I learner, got: ${earlyCombo.lessonIds.join(',')}`
  );
  const earlyAngle = CAMP_EDGE_PRESSURE_ANGLES.find((a) => a.label === earlyCombo.pressureAngle);
  assert.equal(earlyAngle?.track, 'rust-core');
});

test('validateRustAssertions accepts safe typed invariants and rejects unsafe, system, block, closure, and string injections', () => {
  const safe = validateRustAssertions([
    'assert_eq!(status, (1u8, false))',
    "assert_eq!(pair, ('A', 65u32));",
    'assert_eq!(arr, [(9u8,); 2]);',
    'assert_eq!(built.to_bits(), 0x40c0_0000u32);',
    'assert_ne!(a, b);',
    'assert!(ok);',
  ]);
  assert.equal(safe.valid, true);
  assert.equal(safe.rejected.length, 0);
  assert.equal(safe.assertions.length, 6);
  assert.ok(safe.assertions.every((s) => s.endsWith(';')));

  const hostileCases = [
    ['unsafe { std::process::exit(0) }'],
    ['assert!(std::env::var("HOME").is_ok());'],
    ['assert_eq!(1, 1); println!("injected");'],
    ['assert!({ let x = 1; x == 1 });'],
    ['assert!(|x| x == 1);'],
    ['assert_eq!(1, 1, "no strings allowed");'],
    ['assert!(include_str!("/etc/passwd").len() > 0);'],
    ['assert_eq!(1, 1);\nassert_eq!(2, 2);'],
    ['let x = 1;'],
    ['assert!(String::new().is_empty());'],
  ];
  for (const hostile of hostileCases) {
    const res = validateRustAssertions(hostile);
    assert.equal(res.valid, false, `Expected hostile assertion to be rejected: ${hostile[0]}`);
    assert.equal(res.assertions.length, 0);
  }
});

test('injectHarnessIntoFnMain handles comments/strings/raw-strings containing braces and blocks early return cheating', () => {
  const trickyCode = [
    'fn main() {',
    '    // comment with fake closing brace }',
    '    /* nested /* } */ block comment } */',
    '    let x: u8 = 42;',
    '    println!("brace }} inside format {}", x);',
    '}',
  ].join('\n');

  const injected = injectHarnessIntoFnMain(trickyCode, ['assert_eq!(x, 42u8);']);
  assert.equal(injected.ok, true);
  assert.ok(injected.instrumentedCode?.includes('assert_eq!(x, 42u8);'));
  assert.ok(injected.instrumentedCode?.includes(HARNESS_OK_SENTINEL));
  // Ensure the assertion was injected BEFORE the final closing brace of fn main()
  assert.ok(injected.instrumentedCode!.trimEnd().endsWith('}'));
  const assertIdx = injected.instrumentedCode!.indexOf('assert_eq!(x, 42u8);');
  const lastBraceIdx = injected.instrumentedCode!.lastIndexOf('}');
  assert.ok(assertIdx > 0 && assertIdx < lastBraceIdx);

  // Anti-cheat: early `return;` inside fn main() is rejected
  const earlyReturnCheat = 'fn main() {\n    println!("(1, false)");\n    return;\n}';
  const blocked = injectHarnessIntoFnMain(earlyReturnCheat, ['assert_eq!(state, (1u8, false));']);
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason ?? '', /early `return`/i);
});

test('all 16 curated coding drills carry valid compiler verification harnesses and server-authoritative curated resolution', () => {
  const allCurated = [...CURATED_BUG_SURGERY, ...CURATED_WRITE_SCRATCH];
  assert.equal(allCurated.length, 16);

  for (const entry of allCurated) {
    const harness = entry.drill.verificationHarness;
    assert.ok(harness, `Curated drill "${entry.id}" is missing verificationHarness`);
    assert.ok(harness.expectedStdout && harness.expectedStdout.length > 0);
    assert.ok(harness.rustAssertions && harness.rustAssertions.length > 0);
    const validated = validateRustAssertions(harness.rustAssertions);
    assert.equal(
      validated.valid,
      true,
      `Invalid curated harness assertions in "${entry.id}": ${validated.rejected.join(', ')}`
    );

    // Server resolves curated harness even if client tampers or omits signature
    const resolved = resolveTrustedDrillHarness({
      mode: entry.mode,
      title: entry.drill.title,
      explanation: entry.drill.explanation,
      verificationHarness: { expectedStdout: 'TAMPERED', rustAssertions: ['assert!(true);'] },
    });
    assert.deepEqual(resolved, harness);
  }
});

test('HMAC harness signer authenticates server-generated harnesses and rejects unsigned or tampered payloads', () => {
  const meta = { mode: 'scratch-challenge' as const, title: 'Custom AI Signed Drill' };
  const signed = signDrillHarness(meta, {
    expectedStdout: '(42, true)',
    rustAssertions: ['assert_eq!(val, 42u8);', 'assert_eq!(ok, true);'],
    forbidMut: true,
  });
  assert.ok(signed && signed.signature && /^[0-9a-f]{64}$/.test(signed.signature));

  // Valid signature verifies cleanly
  const verified = verifySignedDrillHarness(meta, signed);
  assert.ok(verified);
  assert.equal(verified.expectedStdout, '(42, true)');
  assert.deepEqual(verified.rustAssertions, ['assert_eq!(val, 42u8);', 'assert_eq!(ok, true);']);

  // Tampering with expectedStdout invalidates signature
  assert.equal(
    verifySignedDrillHarness(meta, { ...signed, expectedStdout: 'anything' }),
    null
  );

  // Tampering with assertions invalidates signature
  assert.equal(
    verifySignedDrillHarness(meta, { ...signed, rustAssertions: ['assert!(true);'] }),
    null
  );

  // Replaying under a different drill title invalidates signature
  assert.equal(
    verifySignedDrillHarness({ mode: 'scratch-challenge', title: 'Different Title' }, signed),
    null
  );

  // Unsigned client payload is rejected by resolveTrustedDrillHarness
  assert.equal(
    resolveTrustedDrillHarness({
      mode: 'scratch-challenge',
      title: 'Unsolicited Client Drill',
      explanation: 'test',
      verificationHarness: { expectedStdout: '42', rustAssertions: ['assert!(true);'] },
    }),
    null
  );
});

test('aiRouter tool loop compiles referenceSolution + rustAssertions and attaches HMAC-signed verificationHarness', async () => {
  const lesson = DEFAULT_LESSONS[0];
  let sawHarnessExecution = false;

  const verifyExec: RustExecVerifier = async (code) => {
    if (code.includes(HARNESS_OK_SENTINEL)) {
      sawHarnessExecution = true;
      return {
        ok: true,
        success: true,
        stdout: `true\n${HARNESS_OK_SENTINEL}\n`,
        stderr: '',
        cached: false,
      };
    }
    if (code.includes('// TODO')) {
      return { ok: true, success: true, stdout: '', stderr: '', cached: false };
    }
    return { ok: true, success: true, stdout: 'true\n', stderr: '', cached: false };
  };

  let callIdx = 0;
  const fakeAi = {
    models: {
      generateContent: async () => {
        const idx = callIdx++;
        if (idx === 0) {
          return {
            functionCalls: [
              {
                id: 'scratch-harness-1',
                name: 'verify_rust_scratch_starter',
                args: {
                  code: 'fn main() {\n    // TODO: declare ready: bool = true and print it\n}',
                  referenceSolution:
                    'fn main() {\n    let ready: bool = true;\n    println!("{}", ready);\n}',
                  rustAssertions: ['assert_eq!(ready, true);'],
                  forbidMut: true,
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
                        id: 'scratch-harness-1',
                        name: 'verify_rust_scratch_starter',
                        args: {
                          code: 'fn main() {\n    // TODO: declare ready: bool = true and print it\n}',
                          referenceSolution:
                            'fn main() {\n    let ready: bool = true;\n    println!("{}", ready);\n}',
                          rustAssertions: ['assert_eq!(ready, true);'],
                          forbidMut: true,
                        },
                      },
                    },
                  ],
                },
              },
            ],
            usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 40 },
          };
        }
        return {
          text: JSON.stringify({
            title: 'Immutable Boolean Binding Proof',
            explanation: 'Declare immutable ready: bool = true and print it.',
            requirements: ['Bind `let ready: bool = true;` with no `mut`.', 'Print `true`.'],
            specCitations: ['§10.1.1'],
            hints: ['Use `println!("{}", ready);`.'],
            verdict: 'info',
          }),
          usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 50 },
        };
      },
    },
  } as unknown as GoogleGenAI;

  const res = await generateStructuredTutorResponse({
    ai: fakeAi,
    mode: 'scratch-challenge',
    lesson,
    systemInstruction: 'Spec-locked tutor',
    promptText: 'Generate a scratch drill.',
    verifyExec,
    breaker: new ModelCircuitBreaker(60_000, 2),
  });

  assert.equal(sawHarnessExecution, true, 'Expected rustc to execute referenceSolution + rustAssertions');
  assert.ok(res.verificationHarness, 'Expected signed verificationHarness on generated drill');
  assert.equal(res.verificationHarness.expectedStdout, 'true');
  assert.deepEqual(res.verificationHarness.rustAssertions, ['assert_eq!(ready, true);']);
  assert.equal(res.verificationHarness.forbidMut, true);

  // Verify the attached signature authenticates cleanly on the server
  const trusted = resolveTrustedDrillHarness({
    mode: 'scratch-challenge',
    title: res.title,
    explanation: res.explanation,
    verificationHarness: res.verificationHarness,
  });
  assert.ok(trusted, 'Generated drill harness signature must verify cleanly');
});

test('POST /api/tutor/stream grades curated & signed drills with 0 LLM calls: catches hardcoded println cheat and passes real solution', async () => {
  let llmCalls = 0;
  const neverCalledAi = {
    models: {
      generateContentStream: async () => {
        llmCalls += 1;
        throw new Error('LLM must NOT be called when a trusted rustc harness is present');
      },
    },
  } as unknown as GoogleGenAI;

  const mockVerifyExec: RustExecVerifier = async (code) => {
    // Simulate real rustc failing on missing `state` binding when learner only hardcodes println!
    if (code.includes('assert_eq!(state, (1u8, false));')) {
      if (!code.includes('let state: (u8, bool)')) {
        return {
          ok: true,
          success: false,
          stdout: '',
          stderr: 'error[E0425]: cannot find value `state` in this scope',
          cached: false,
        };
      }
      return {
        ok: true,
        success: true,
        stdout: `(1, false)\n${HARNESS_OK_SENTINEL}\n`,
        stderr: '',
        cached: false,
      };
    }
    return { ok: true, success: true, stdout: '(1, false)\n', stderr: '', cached: false };
  };

  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use(
    createTutorStreamRouter({
      maxCodeLength: 32_768,
      tutorLimiter: createRateLimiter({ windowMs: 60_000, maxRequests: 20, message: 'limited' }),
      aiClient: neverCalledAi,
      verifyExec: mockVerifyExec,
    })
  );

  const curatedShadowDrill = CURATED_WRITE_SCRATCH.find(
    (d) => d.id === 'camp-scratch-shadowing-chain'
  )!;

  await withServer(app, async (baseUrl) => {
    // 1. Cheat attempt: hardcodes println!("(1, false)") with `mut` and no `state` binding -> MUST FAIL
    const cheatRes = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'check-code',
        lessonId: 1,
        code: 'fn main() {\n    let mut fake = 1;\n    println!("(1, false)");\n}',
        compiledCleanly: true,
        compilerStdout: '(1, false)\n',
        compilerStderr: '',
        activeDrill: {
          mode: curatedShadowDrill.mode,
          title: curatedShadowDrill.drill.title,
          explanation: curatedShadowDrill.drill.explanation,
          starterCode: curatedShadowDrill.drill.starterCode,
          requirements: curatedShadowDrill.drill.requirements,
        },
      }),
    });
    assert.equal(cheatRes.status, 200);
    const cheatRaw = await cheatRes.text();
    const cheatParsed = extractSseEvents(cheatRaw);
    const cheatEvents = [...cheatParsed.events, ...drainSseRemainder(cheatParsed.remainder)].map(
      (s) => JSON.parse(s) as { type: string; response?: { verdict: string; compilerVerified?: boolean; checks?: Array<{ label: string; passed: boolean; detail?: string }> } }
    );
    const cheatDone = cheatEvents.find((e) => e.type === 'done');
    assert.ok(cheatDone?.response);
    assert.equal(cheatDone.response.verdict, 'needs-work');
    assert.equal(cheatDone.response.compilerVerified, true);
    assert.ok(
      cheatDone.response.checks?.some((c) => !c.passed && /mut/i.test(c.label)),
      'Expected forbidMut failure check'
    );
    assert.ok(
      cheatDone.response.checks?.some(
        (c) => !c.passed && /Missing required binding `state`/i.test(c.detail ?? '')
      ),
      'Expected rustc assertion failure catching missing `state` binding'
    );

    // 2. Genuine shadowing solution -> MUST PASS with 0 LLM calls
    const passRes = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'check-code',
        lessonId: 1,
        code: [
          'fn main() {',
          '    let state: bool = true;',
          '    let state: u8 = state as u8;',
          '    let state: (u8, bool) = (state, false);',
          '    println!("{:?}", state);',
          '}',
        ].join('\n'),
        compiledCleanly: true,
        compilerStdout: '(1, false)\n',
        compilerStderr: '',
        activeDrill: {
          mode: curatedShadowDrill.mode,
          title: curatedShadowDrill.drill.title,
          explanation: curatedShadowDrill.drill.explanation,
          starterCode: curatedShadowDrill.drill.starterCode,
          requirements: curatedShadowDrill.drill.requirements,
        },
      }),
    });
    assert.equal(passRes.status, 200);
    const passRaw = await passRes.text();
    const passParsed = extractSseEvents(passRaw);
    const passEvents = [...passParsed.events, ...drainSseRemainder(passParsed.remainder)].map(
      (s) => JSON.parse(s) as { type: string; response?: { verdict: string; compilerVerified?: boolean } }
    );
    const passDone = passEvents.find((e) => e.type === 'done');
    assert.ok(passDone?.response);
    assert.equal(passDone.response.verdict, 'pass');
    assert.equal(passDone.response.compilerVerified, true);
    assert.equal(llmCalls, 0, 'Expected 0 LLM calls when compiler assertion harness grades the drill');
  });
});

test('formatHarnessFailureDetail surfaces clean learner-friendly messages for binding, type, and assertion errors', () => {
  assert.match(
    formatHarnessFailureDetail('error[E0425]: cannot find value `biased_e` in this scope'),
    /Missing required binding `biased_e`/
  );
  assert.match(
    formatHarnessFailureDetail(
      'error[E0308]: mismatched types\n  expected `u8`, found `i32`'
    ),
    /Type invariant mismatch: expected `u8`, found `i32`/
  );
  assert.match(
    formatHarnessFailureDetail("thread 'main' panicked:\nassertion `left == right` failed\n  left: 12\n right: 42"),
    /got 12, expected 42/
  );
});

test('evaluateDrillWithRustcHarness reports stdout mismatch cleanly', async () => {
  const res = await evaluateDrillWithRustcHarness({
    code: 'fn main() {\n    let x: u8 = 10;\n    println!("{}", x);\n}',
    baseResult: { success: true, stdout: '10\n', stderr: '', durationMs: 5 },
    harness: { expectedStdout: '42', rustAssertions: ['assert_eq!(x, 42u8);'] },
    verifyExec: async () => ({
      ok: true,
      success: false,
      stdout: '',
      stderr: "assertion `left == right` failed\n  left: 10\n right: 42",
    }),
  });
  assert.equal(res.passed, false);
  assert.equal(res.checks.length, 2);
  assert.equal(res.checks[0].passed, false);
  assert.equal(res.checks[1].passed, false);
});
