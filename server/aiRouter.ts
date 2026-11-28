import { FunctionCallingConfigMode, GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Content, FunctionDeclaration } from '@google/genai';
import { formatRustCode } from '../src/utils/rustFormatter.ts';
import { compactRustcStderr, isValidBugDrillStderr } from '../src/utils/rustcParser.ts';
import { detectForbiddenRustConcepts } from '../src/utils/specGuard.ts';
import { executeOnRustPlayground } from './rustPlayground.ts';
import {
  acquireGeminiSlot,
  consumeStreamWithWatchdog,
  formatGeminiError,
  getGeminiClient,
  isGemini4Model,
  isTransientError,
  MODEL_FAST,
  MODEL_REASONING,
  ModelCircuitBreaker,
  modelCircuitBreaker,
  resolveGeminiModels,
  runWithAttemptSignal,
  selectSmartModelRoute,
  withTimeout,
  type ModelAttempt,
} from './ai/routing.ts';
import {
  getAiTelemetrySnapshot,
  recordAiUsage,
  recordCacheHit,
  recordCacheMiss,
  recordDeterministicShortCircuit,
  recordRouteSelection,
  recordToolOutcome,
  resetAiTelemetry,
  type AiTelemetrySnapshot,
} from './ai/telemetry.ts';
import {
  getCachedCheckCode,
  getCachedExplain,
  getCachedQuirk,
  pruneExpiredTutorCaches,
  setCachedCheckCode,
  setCachedExplain,
  setCachedQuirk,
} from './ai/cache.ts';
import {
  coalesceTutorJob,
  getCoalescedInFlightCounts,
  runCoalescedStreamJob,
  type StreamFanoutEvent,
} from './ai/coalesce.ts';
import {
  generatePredictQuizResponse,
  PREDICT_QUIZ_SCHEMA,
  runQuirkSnippetVerification,
  shouldVerifyQuirkWithRustc,
  validateLessonTopicRelevance,
  validateScratchStarterTemplate,
  type RustExecVerifier,
} from './ai/predictGenerator.ts';
import type {
  LessonSpec,
  TutorMode,
  TutorResponse,
} from '../src/types/workbench.ts';

// Re-export modular AI subsystems so existing imports stay backwards-compatible
export {
  acquireGeminiSlot,
  coalesceTutorJob,
  consumeStreamWithWatchdog,
  formatGeminiError,
  generatePredictQuizResponse,
  getAiTelemetrySnapshot,
  getCachedCheckCode,
  getCachedExplain,
  getCachedQuirk,
  getCoalescedInFlightCounts,
  getGeminiClient,
  isTransientError,
  MODEL_FAST,
  MODEL_REASONING,
  ModelCircuitBreaker,
  modelCircuitBreaker,
  PREDICT_QUIZ_SCHEMA,
  pruneExpiredTutorCaches,
  recordAiUsage,
  recordCacheHit,
  recordCacheMiss,
  recordDeterministicShortCircuit,
  recordRouteSelection,
  recordToolOutcome,
  resetAiTelemetry,
  resolveGeminiModels,
  runCoalescedStreamJob,
  runQuirkSnippetVerification,
  runWithAttemptSignal,
  selectSmartModelRoute,
  setCachedCheckCode,
  setCachedExplain,
  setCachedQuirk,
  shouldVerifyQuirkWithRustc,
  validateLessonTopicRelevance,
  validateScratchStarterTemplate,
  withTimeout,
};
export type { AiTelemetrySnapshot, ModelAttempt, RustExecVerifier, StreamFanoutEvent };

export const TUTOR_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Short plain-English headline.',
    },
    explanation: {
      type: Type.STRING,
      description: 'Concise beginner explanation, challenge prompt, or code review.',
    },
    requirements: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'For scratch-challenge or fix-bug: 2-4 concrete, testable specification criteria the learner solution must satisfy.',
    },
    specCitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Rust Reference citations used (e.g., "§10.1.2").',
    },
    hints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2-3 guiding hints without revealing the exact fixed line.',
    },
    starterCode: {
      type: Type.STRING,
      description:
        'For scratch-challenge or fix-bug only: multi-line Rust inside fn main() with \\n newlines and 4-space indent. Empty string otherwise.',
    },
    verdict: {
      type: Type.STRING,
      description: 'One of "pass", "needs-work", or "info".',
    },
  },
  required: ['title', 'explanation', 'requirements', 'specCitations', 'hints', 'verdict'],
};

// Token-optimized schema for final tool-verified drills where starterCode is already locked
const DRILL_FINAL_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: TUTOR_RESPONSE_SCHEMA.properties.title,
    explanation: TUTOR_RESPONSE_SCHEMA.properties.explanation,
    requirements: TUTOR_RESPONSE_SCHEMA.properties.requirements,
    specCitations: TUTOR_RESPONSE_SCHEMA.properties.specCitations,
    hints: TUTOR_RESPONSE_SCHEMA.properties.hints,
    verdict: TUTOR_RESPONSE_SCHEMA.properties.verdict,
  },
  required: ['title', 'explanation', 'requirements', 'specCitations', 'hints', 'verdict'],
};

const verifyBugCandidateTool: FunctionDeclaration = {
  name: 'verify_rust_bug_candidate',
  description:
    'Checks a candidate Rust Fix-the-Bug snippet against the beginner Curriculum Spec Guard (forbidden concepts), active lesson topic relevance, AND the real rustc compiler. Call this to confirm your buggy code stays on-topic with zero forbidden concepts and triggers a clean compile-time error.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      code: {
        type: Type.STRING,
        description: 'Multi-line Rust program inside fn main() { ... } to verify.',
      },
    },
    required: ['code'],
  },
};

const verifyScratchStarterTool: FunctionDeclaration = {
  name: 'verify_rust_scratch_starter',
  description:
    'Checks a candidate Write-from-Scratch starter template against BOTH the beginner Curriculum Spec Guard AND the real rustc compiler. Confirms zero forbidden concepts, clean compilation, and that it stays a minimal // TODO template without spoiling the solution.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      code: {
        type: Type.STRING,
        description: 'Minimal multi-line compiling fn main() { // TODO ... } starter template to verify.',
      },
    },
    required: ['code'],
  },
};

function parseTutorJsonPayload(
  rawText: string,
  mode: TutorMode,
  fallbackSections: string[]
): TutorResponse {
  const parsed = JSON.parse((rawText || '{}').trim()) as Partial<TutorResponse>;
  const verdict =
    parsed.verdict === 'pass' || parsed.verdict === 'needs-work' || parsed.verdict === 'info'
      ? parsed.verdict
      : 'info';

  const requirements = Array.isArray(parsed.requirements)
    ? parsed.requirements
        .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        .map((x) => x.trim())
        .slice(0, 6)
    : undefined;

  return {
    mode,
    title:
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title.trim()
        : 'Coach Response',
    explanation: typeof parsed.explanation === 'string' ? parsed.explanation.trim() : '',
    ...(requirements && requirements.length > 0 ? { requirements } : {}),
    specCitations: Array.isArray(parsed.specCitations)
      ? parsed.specCitations.filter((x): x is string => typeof x === 'string')
      : fallbackSections,
    hints: Array.isArray(parsed.hints)
      ? parsed.hints.filter((x): x is string => typeof x === 'string')
      : [],
    starterCode:
      typeof parsed.starterCode === 'string' && parsed.starterCode.trim()
        ? formatRustCode(parsed.starterCode)
        : undefined,
    verdict,
  };
}

/**
 * Generates a structured TutorResponse with smart model routing, circuit breaker failover,
 * concurrency semaphore, maxOutputTokens ceilings, hard per-attempt timeouts, and
 * forced Turn-1 Gemini Function Calling loops for both `fix-bug` and `scratch-challenge`.
 */
export async function generateStructuredTutorResponse(params: {
  ai: GoogleGenAI;
  mode: TutorMode;
  lesson: LessonSpec;
  targetLessonIds?: number[];
  systemInstruction: string;
  promptText: string;
  compilerStderr?: string;
  abortSignal?: AbortSignal;
  verifyExec?: RustExecVerifier;
  breaker?: ModelCircuitBreaker;
  skipToolLoop?: boolean;
}): Promise<TutorResponse> {
  const {
    ai,
    mode,
    lesson,
    targetLessonIds,
    systemInstruction,
    promptText,
    compilerStderr,
    abortSignal,
    verifyExec = executeOnRustPlayground,
    breaker = modelCircuitBreaker,
    skipToolLoop = false,
  } = params;
  const attempts = selectSmartModelRoute({ mode, compilerStderr, breaker });
  const temperature = mode === 'scratch-challenge' || mode === 'fix-bug' ? 0.8 : 0.3;

  let lastErr: unknown;

  for (const attempt of attempts) {
    if (abortSignal?.aborted) {
      throw new Error('CLIENT_ABORTED');
    }
    recordRouteSelection(attempt.model);
    try {
      if (!skipToolLoop && (mode === 'fix-bug' || mode === 'scratch-challenge')) {
        const toolResult = await tryToolGuidedDrill({
          ai,
          mode,
          attempt,
          lesson,
          targetLessonIds,
          systemInstruction,
          promptText,
          temperature,
          abortSignal,
          verifyExec,
        });
        if (toolResult) {
          breaker.recordSuccess(attempt.model);
          return toolResult;
        }
        recordToolOutcome('fallback');
      }

      const release = await acquireGeminiSlot(abortSignal);
      let response;
      try {
        response = await runWithAttemptSignal(14_000, abortSignal, (attemptSignal) =>
          ai.models.generateContent({
            model: attempt.model,
            contents: promptText,
            config: {
              systemInstruction,
              ...(!isGemini4Model(attempt.model) ? { temperature } : {}),
              maxOutputTokens: 1100,
              responseMimeType: 'application/json',
              responseSchema: TUTOR_RESPONSE_SCHEMA,
              abortSignal: attemptSignal,
              ...(attempt.useThinking
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          })
        );
        recordAiUsage(response.usageMetadata);
      } finally {
        release();
      }

      const parsed = parseTutorJsonPayload(response.text ?? '{}', mode, lesson.sections);
      breaker.recordSuccess(attempt.model);
      return parsed;
    } catch (err) {
      lastErr = err;
      if (abortSignal?.aborted) throw err;
      if (isTransientError(err)) {
        breaker.recordFailure(attempt.model);
        continue;
      }
      throw err;
    }
  }

  throw lastErr;
}

/**
 * Unified bounded 2-turn Gemini Function Calling loop for both `fix-bug` and `scratch-challenge`:
 * - Turn 1-2 (mode: ANY): forces tool verification (`specGuard`, topic relevance / no-spoiler, real `rustc`).
 * - Final synthesis turn: sends a compacted single-turn prompt containing ONLY the original task prompt +
 *   the locked verified snippet (and compact rustc stderr for `fix-bug`), pruning failed Turn-1 transcripts
 *   to cut input token usage while preserving 100% accuracy.
 */
async function tryToolGuidedDrill(params: {
  ai: GoogleGenAI;
  mode: 'fix-bug' | 'scratch-challenge';
  attempt: ModelAttempt;
  lesson: LessonSpec;
  targetLessonIds?: number[];
  systemInstruction: string;
  promptText: string;
  temperature: number;
  abortSignal?: AbortSignal;
  verifyExec: RustExecVerifier;
}): Promise<TutorResponse | null> {
  const {
    ai,
    mode,
    attempt,
    lesson,
    targetLessonIds,
    systemInstruction,
    promptText,
    temperature,
    abortSignal,
    verifyExec,
  } = params;
  const relevanceTarget =
    targetLessonIds && targetLessonIds.length > 0 ? targetLessonIds : [lesson.id];

  const isBugMode = mode === 'fix-bug';
  const toolDecl = isBugMode ? verifyBugCandidateTool : verifyScratchStarterTool;
  const toolName = toolDecl.name!;

  const toolPrompt = isBugMode
    ? `${promptText}\n\nTOOL WORKFLOW: First call ${toolName} with your proposed buggy fn main() code to verify it stays on-topic for Lesson ${lesson.id}, has zero forbidden concepts, and fails cleanly in rustc. Wait for the compiler output before writing the final drill.`
    : `${promptText}\n\nTOOL WORKFLOW: First call ${toolName} with a minimal, cleanly compiling fn main() { // TODO ... } starter template (do NOT include the finished solution). Wait for rustc confirmation before writing the final challenge JSON.`;

  const history: Content[] = [{ role: 'user', parts: [{ text: toolPrompt }] }];
  let verifiedCode: string | null = null;
  let verifiedStderr = '';
  let passedTurn = 0;

  for (let turn = 0; turn < 2; turn++) {
    if (abortSignal?.aborted) return null;
    const release = await acquireGeminiSlot(abortSignal);
    let turnResp;
    try {
      turnResp = await runWithAttemptSignal(12_000, abortSignal, (attemptSignal) =>
        ai.models.generateContent({
          model: attempt.model,
          contents: history,
          config: {
            systemInstruction,
            ...(!isGemini4Model(attempt.model) ? { temperature } : {}),
            maxOutputTokens: 512,
            tools: [{ functionDeclarations: [toolDecl] }],
            toolConfig: {
              functionCallingConfig: {
                mode: FunctionCallingConfigMode.ANY,
                allowedFunctionNames: [toolName],
              },
            },
            abortSignal: attemptSignal,
            ...(attempt.useThinking
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        })
      );
      recordAiUsage(turnResp.usageMetadata);
    } finally {
      release();
    }

    const calls = turnResp.functionCalls;
    const modelContent = turnResp.candidates?.[0]?.content;
    if (!calls || calls.length === 0 || !modelContent) {
      return null;
    }

    history.push(modelContent);

    const responseParts: NonNullable<Content['parts']> = [];
    for (const call of calls) {
      if (call.name !== toolName) continue;
      const rawCode = typeof call.args?.code === 'string' ? call.args.code : '';
      const formatted = rawCode.trim() ? formatRustCode(rawCode) : '';
      const violations = formatted ? detectForbiddenRustConcepts(formatted) : [];

      if (!formatted) {
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: { ok: false, reason: 'Empty code snippet.' },
          },
        });
        continue;
      }

      if (violations.length > 0) {
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: {
              ok: false,
              specClean: false,
              forbiddenConcepts: violations.map((v) => v.concept),
              instruction: `Remove forbidden concepts and call ${toolName} again.`,
            },
          },
        });
        continue;
      }

      if (isBugMode) {
        const topicCheck = validateLessonTopicRelevance(relevanceTarget, formatted);
        if (!topicCheck.relevant) {
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name,
              response: {
                ok: false,
                specClean: true,
                topicRelevant: false,
                reason: topicCheck.reason,
                instruction: `Rewrite the buggy snippet to directly test Lesson(s) ${relevanceTarget.join(', ')} and call ${toolName} again.`,
              },
            },
          });
          continue;
        }
      } else {
        const templateCheck = validateScratchStarterTemplate(formatted);
        if (!templateCheck.valid) {
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name,
              response: {
                ok: false,
                specClean: true,
                validStarter: false,
                reason: templateCheck.reason,
                instruction: `Revise to a clean fn main() { // TODO ... } template and call ${toolName} again.`,
              },
            },
          });
          continue;
        }
      }

      const exec = await verifyExec(formatted, 4_500, 'high', abortSignal);
      const compactStderr = exec.ok && !exec.success ? compactRustcStderr(exec.stderr, 700) : '';
      const passed = isBugMode
        ? exec.ok && !exec.success && isValidBugDrillStderr(exec.stderr)
        : exec.ok && exec.success;

      if (passed) {
        verifiedCode = formatted;
        verifiedStderr = compactStderr;
        passedTurn = turn + 1;
      }

      responseParts.push({
        functionResponse: {
          id: call.id,
          name: call.name,
          response: {
            ok: exec.ok,
            specClean: true,
            compiles: exec.ok ? exec.success : null,
            ...(isBugMode ? { validBugDrill: passed } : { validStarter: passed }),
            compactStderr: exec.ok ? compactStderr : exec.error,
          },
        },
      });
    }

    history.push({ role: 'user', parts: responseParts });
    if (verifiedCode) break;
  }

  if (!verifiedCode) return null;

  // Compact final synthesis prompt: omits failed Turn-1 transcripts to save input tokens
  const compactFinalPrompt = isBugMode
    ? [
        promptText,
        '',
        'VERIFIED BUGGY STARTER CODE (locked — already verified by specGuard and rustc):',
        '```rust',
        verifiedCode,
        '```',
        ...(verifiedStderr ? [`Verified rustc stderr:\n${verifiedStderr}`] : []),
        '',
        'Now output the final Fix-the-Type-Error drill as JSON matching the schema (including 2-3 concrete, testable requirements the learner fix must satisfy). Do NOT reveal the exact fixed line in explanation.',
      ].join('\n')
    : [
        promptText,
        '',
        'VERIFIED STARTER TEMPLATE (locked — already compiles cleanly in rustc):',
        '```rust',
        verifiedCode,
        '```',
        '',
        'Now output the final Write-from-Scratch challenge as JSON matching the schema (including 3-4 concrete, testable requirements the learner solution must satisfy). Keep the verified starter template untouched.',
      ].join('\n');

  const releaseFinal = await acquireGeminiSlot(abortSignal);
  let finalResp;
  try {
    finalResp = await runWithAttemptSignal(12_000, abortSignal, (attemptSignal) =>
      ai.models.generateContent({
        model: attempt.model,
        contents: compactFinalPrompt,
        config: {
          systemInstruction,
          ...(!isGemini4Model(attempt.model) ? { temperature: 0.4 } : {}),
          maxOutputTokens: 900,
          responseMimeType: 'application/json',
          responseSchema: DRILL_FINAL_SCHEMA,
          abortSignal: attemptSignal,
        },
      })
    );
    recordAiUsage(finalResp.usageMetadata);
  } finally {
    releaseFinal();
  }

  recordToolOutcome(passedTurn === 1 ? 'turn1Pass' : 'turn2Pass');
  const parsed = parseTutorJsonPayload(finalResp.text ?? '{}', mode, lesson.sections);
  parsed.starterCode = verifiedCode;
  parsed.compilerVerified = true;
  return parsed;
}
