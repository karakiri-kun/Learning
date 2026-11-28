import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { GoogleGenAI } from '@google/genai';
import { createCampRouter } from './campRoute.ts';
import { ModelCircuitBreaker } from '../ai/routing.ts';

async function withTestServer(
  app: express.Express,
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const server = await new Promise<import('http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('POST /api/camp/generate locks exact-recall expectedStdout and spot-fault faultLine from real rustc verifier', async () => {
  const fakeAi = {
    models: {
      generateContent: async ({ contents }: { contents: string }) => {
        if (contents.includes('FORMAT: exact-recall')) {
          return {
            text: JSON.stringify({
              title: 'Two-Step Byte Truncation',
              code: 'fn main() {\n    let x: i16 = -2;\n    println!("{}", x as u8);\n}',
              prompt: 'Type exact stdout.',
              formatHint: 'Single integer',
              specRefs: ['§8.2.7'],
              explanation: 'Truncates low 8 bits.',
              propertyTakeaway: 'Narrowing casts truncate high bits.',
            }),
          };
        }
        return {
          text: JSON.stringify({
            title: 'Illegal u32 to char Cast',
            code: 'fn main() {\n    let c: u32 = 65;\n    let ch: char = c as char;\n    println!("{}", ch);\n}',
            prompt: 'Click the faulting line.',
            faultSummary: 'u32 cannot cast to char.',
            specRefs: ['§8.2.7'],
            explanation: 'E0604 forbids u32 as char.',
            propertyTakeaway: 'Only u8 can cast to char via as.',
          }),
        };
      },
    },
  } as unknown as GoogleGenAI;

  const verifyExec = async (code: string) => {
    if (code.includes('c as char')) {
      return {
        ok: true as const,
        success: false,
        stdout: '',
        stderr:
          'error[E0604]: only `u8` can be cast as `char`, not `u32`\n --> src/main.rs:3:20\n  |\n3 |     let ch: char = c as char;\n  |                    ^^^^^^^^^ invalid cast',
        cached: false,
      };
    }
    return {
      ok: true as const,
      success: true,
      stdout: '254\n',
      stderr: '',
      cached: false,
    };
  };

  const app = express();
  app.use(express.json());
  app.use(
    createCampRouter({
      tutorLimiter: (_req, _res, next) => next(),
      aiClient: fakeAi,
      verifyExec,
      breaker: new ModelCircuitBreaker(),
    })
  );

  await withTestServer(app, async (baseUrl) => {
    const exactRes = await fetch(`${baseUrl}/api/camp/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: 'exact-recall',
        depth: 2,
        lessonIds: [2, 6],
        skillFocus: 'numeric-overflow-casts',
        difficulty: 'edge-case',
        nuanceId: 'int-wrap-truncation',
      }),
    });
    assert.equal(exactRes.status, 200);
    const exactData = (await exactRes.json()) as {
      challenge: { format: string; expectedStdout: string; compilerVerified: boolean };
    };
    assert.equal(exactData.challenge.format, 'exact-recall');
    assert.equal(exactData.challenge.expectedStdout, '254');
    assert.equal(exactData.challenge.compilerVerified, true);

    const faultRes = await fetch(`${baseUrl}/api/camp/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: 'spot-fault',
        depth: 2,
        lessonIds: [3, 6],
        skillFocus: 'unicode-scalars',
        difficulty: 'edge-case',
        nuanceId: 'char-u8-vs-u32',
      }),
    });
    assert.equal(faultRes.status, 200);
    const faultData = (await faultRes.json()) as {
      challenge: { format: string; faultLine: number; errorCode: string };
    };
    assert.equal(faultData.challenge.format, 'spot-fault');
    assert.equal(faultData.challenge.faultLine, 3);
    assert.equal(faultData.challenge.errorCode, 'E0604');
  });
});

test('POST /api/camp/grade-explanation returns partial pushback on Attempt 1 and never partial on Attempt 2', async () => {
  const fakeAi = {
    models: {
      generateContent: async ({ contents }: { contents: string }) => {
        if (contents.includes('LEARNER ATTEMPT 1:')) {
          return {
            text: JSON.stringify({
              verdict: 'partial',
              critique: 'Too broad — you said Rust forbids it without stating why u32 fails.',
              followUpChallenge: 'Which invalid values can a u32 hold that u8 cannot?',
              canonicalRule: 'u32 can hold surrogates or values above 0x10FFFF.',
            }),
          };
        }
        return {
          text: JSON.stringify({
            verdict: 'partial',
            critique: 'Still missing surrogate range.',
            canonicalRule: 'u32 can hold surrogates or values above 0x10FFFF.',
          }),
        };
      },
    },
  } as unknown as GoogleGenAI;

  const app = express();
  app.use(express.json());
  app.use(
    createCampRouter({
      tutorLimiter: (_req, _res, next) => next(),
      aiClient: fakeAi,
      breaker: new ModelCircuitBreaker(),
    })
  );

  await withTestServer(app, async (baseUrl) => {
    const res1 = await fetch(`${baseUrl}/api/camp/grade-explanation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: 'fn main() { let x = 65u32 as char; }',
        prompt: 'Why does u32 as char fail?',
        canonicalRule: 'u32 can hold surrogates or values above 0x10FFFF.',
        learnerAnswer: 'Rust does not allow it.',
        attemptNumber: 1,
      }),
    });
    assert.equal(res1.status, 200);
    const d1 = (await res1.json()) as { verdict: string; followUpChallenge?: string };
    assert.equal(d1.verdict, 'partial');
    assert.ok(d1.followUpChallenge && d1.followUpChallenge.includes('u32'));

    const res2 = await fetch(`${baseUrl}/api/camp/grade-explanation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: 'fn main() { let x = 65u32 as char; }',
        prompt: 'Why does u32 as char fail?',
        canonicalRule: 'u32 can hold surrogates or values above 0x10FFFF.',
        learnerAnswer: 'Still not sure.',
        attemptNumber: 2,
      }),
    });
    assert.equal(res2.status, 200);
    const d2 = (await res2.json()) as { verdict: string };
    assert.equal(d2.verdict, 'missed', 'Attempt 2 must resolve strictly to proven or missed');
  });
});
