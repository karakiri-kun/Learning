import { FunctionCallingConfigMode, GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Content, FunctionDeclaration } from '@google/genai';
import { formatRustCode } from '../src/utils/rustFormatter.ts';
import { getLessonById, isValidLessonId } from '../src/data/lessonRegistry.ts';
import { compactRustcStderr, isValidBugDrillStderr } from '../src/utils/rustcParser.ts';
import { detectForbiddenRustConcepts } from '../src/utils/specGuard.ts';
import { executeOnRustPlayground, type ExecOutcome } from './rustPlayground.ts';
import {
  acquireGeminiSlot,
  consumeStreamWithWatchdog,
  formatGeminiError,
  getGeminiClient,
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
  classifyRustcOutcome,
  reconcilePredictionWithRustc,
} from '../src/utils/masteryEngine.ts';
import type {
  DrillConfig,
  DrillSkillFocus,
  LessonSpec,
  PredictChoice,
  PredictOutcomeCategory,
  PredictQuestion,
  TutorMode,
  TutorResponse,
} from '../src/types/workbench.ts';

// Re-export modular AI subsystems so existing imports stay backwards-compatible
export {
  acquireGeminiSlot,
  coalesceTutorJob,
  consumeStreamWithWatchdog,
  formatGeminiError,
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
  runWithAttemptSignal,
  selectSmartModelRoute,
  setCachedCheckCode,
  setCachedExplain,
  setCachedQuirk,
  withTimeout,
};
export type { AiTelemetrySnapshot, ModelAttempt, StreamFanoutEvent };

/**
 * Pure no-spoiler validator for `scratch-challenge` starter templates:
 * confirms `fn main()` exists and rejects templates that already implement the solution
 * (e.g. `println!` calls or >= 2 `let` declarations) instead of `// TODO` guidance.
 */
export function validateScratchStarterTemplate(code: string): {
  valid: boolean;
  reason?: string;
} {
  if (!/\bfn\s+main\s*\(\s*\)/.test(code)) {
    return { valid: false, reason: 'Starter template must include fn main().' };
  }

  const withoutLineComments = code.replace(/\/\/[^\n]*/g, '');
  const withoutComments = withoutLineComments.replace(/\/\*[\s\S]*?\*\//g, '');

  const mainStart = withoutComments.indexOf('{');
  const mainEnd = withoutComments.lastIndexOf('}');
  const body =
    mainStart !== -1 && mainEnd > mainStart
      ? withoutComments.slice(mainStart + 1, mainEnd).trim()
      : '';

  if (/\b(?:println|print|eprintln|dbg)!\s*\(/.test(body)) {
    return {
      valid: false,
      reason:
        'Starter template already contains a println! macro call. Keep it a minimal fn main() { // TODO ... } template without giving away the solution.',
    };
  }

  const letCount = (body.match(/\blet\b/g) ?? []).length;
  if (letCount >= 2) {
    return {
      valid: false,
      reason:
        'Starter template already defines multiple let bindings. Replace solution code with // TODO comments so the learner writes the code from scratch.',
    };
  }

  const hasTodo = /\/\/\s*TODO\b/i.test(code);
  if (!hasTodo && body.length > 0) {
    return {
      valid: false,
      reason:
        'Starter template should include clear // TODO comments instead of pre-written solution statements.',
    };
  }

  return { valid: true };
}

function checkSingleLessonTopic(lessonId: number, stripped: string): { relevant: boolean; reason?: string } {
  const lesson = getLessonById(lessonId);
  if (!lesson?.topicCheck) {
    return { relevant: true };
  }
  return lesson.topicCheck.match(stripped)
    ? { relevant: true }
    : { relevant: false, reason: lesson.topicCheck.mismatchReason };
}

/**
 * Verifies that a generated `fix-bug` or `predict-quiz` candidate exercises the active lesson's core type
 * (or at least 2 targeted lessons when a multi-lesson synthesis mix is configured).
 */
export function validateLessonTopicRelevance(
  lessonIdOrIds: number | number[],
  code: string
): { relevant: boolean; reason?: string } {
  const stripped = code
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');

  const ids = Array.isArray(lessonIdOrIds)
    ? [...new Set(lessonIdOrIds.filter((id) => isValidLessonId(id)))]
    : [lessonIdOrIds];

  if (ids.length <= 1) {
    return checkSingleLessonTopic(ids[0] ?? 1, stripped);
  }

  const matched = ids.filter((id) => checkSingleLessonTopic(id, stripped).relevant);
  const requiredMatches = Math.min(2, ids.length);
  if (matched.length >= requiredMatches) {
    return { relevant: true };
  }
  return {
    relevant: false,
    reason: `Cross-lesson bug drill must combine constructs from at least ${requiredMatches} of the selected lessons (${ids.join(', ')}).`,
  };
}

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

const testRustSnippetTool: FunctionDeclaration = {
  name: 'test_rust_snippet',
  description:
    'Compiles and runs a short Rust fn main() snippet with the real rustc compiler to empirically verify whether a syntax or behavior compiles, what it prints, or what exact error code rustc produces.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      code: {
        type: Type.STRING,
        description: 'Short valid or experimental Rust fn main() { ... } snippet to test.',
      },
    },
    required: ['code'],
  },
};

/**
 * Detects empirical "what happens if / does this compile / why does X fail / what is the size of"
 * quirk questions where a 1-turn real rustc verification makes the explanation measurably more accurate.
 */
export function shouldVerifyQuirkWithRustc(question: string): boolean {
  const q = question.trim();
  if (q.length < 10) return false;
  return (
    /\b(what happens (?:if|when)|does\s+.+\s+(?:compile|work|overflow|panic)|will\s+.+\s+(?:compile|work|overflow|panic)|can (?:i|you|rust|a tuple|an array|a char)\s+(?:write|assign|add|mix|index|shadow|mutate|hold|store|contain)|is\s+`[^`]+`\s+valid|why does\s+.+\s+(?:fail|error|panic|not compile|rejected)|what is the (?:size|byte size) of)\b/i.test(
      q
    ) || /'[^'\n]{0,6}'.*(?:work|valid|compile|error)/i.test(q)
  );
}

/**
 * Bounded 1-turn read-only rustc verification for empirical `ask-quirk` questions.
 * Respects the model circuit breaker and returns a compact compiler-verified fact summary.
 */
export async function runQuirkSnippetVerification(params: {
  ai: GoogleGenAI;
  lesson: LessonSpec;
  userQuestion: string;
  abortSignal?: AbortSignal;
  verifyExec?: RustExecVerifier;
  breaker?: ModelCircuitBreaker;
}): Promise<{ testedCode: string; compiles: boolean; stdout: string; compactStderr: string } | null> {
  const {
    ai,
    lesson,
    userQuestion,
    abortSignal,
    verifyExec = executeOnRustPlayground,
    breaker = modelCircuitBreaker,
  } = params;
  if (abortSignal?.aborted) return null;

  const { fast: fastModel, reasoning: reasoningModel } = resolveGeminiModels();
  const snippetModel = breaker.isCoolingDown(fastModel) ? reasoningModel : fastModel;

  try {
    const release = await acquireGeminiSlot(abortSignal);
    let resp;
    try {
      resp = await runWithAttemptSignal(5_500, abortSignal, (attemptSignal) =>
        ai.models.generateContent({
          model: snippetModel,
          contents: `Lesson ${lesson.id} (${lesson.title}): A beginner asked: "${userQuestion}". If testing a tiny 3-6 line fn main() Rust snippet in rustc would verify the exact compiler behavior, call test_rust_snippet once using only beginner syntax (bool, numbers, char, tuples, arrays, println!). Otherwise reply "NO_TEST".`,
          config: {
            temperature: 0.1,
            maxOutputTokens: 320,
            tools: [{ functionDeclarations: [testRustSnippetTool] }],
            abortSignal: attemptSignal,
          },
        })
      );
      recordAiUsage(resp.usageMetadata);
    } finally {
      release();
    }

    const call = resp.functionCalls?.find((c) => c.name === 'test_rust_snippet');
    const rawCode = typeof call?.args?.code === 'string' ? call.args.code.trim() : '';
    if (!rawCode || rawCode.length > 2000) return null;

    const formatted = formatRustCode(rawCode);
    if (detectForbiddenRustConcepts(formatted).length > 0) return null;

    const exec = await verifyExec(formatted, 4_500, 'high', abortSignal);
    if (!exec.ok) return null;

    return {
      testedCode: formatted,
      compiles: exec.success,
      stdout: exec.stdout.slice(0, 400).trim(),
      compactStderr: exec.success ? '' : compactRustcStderr(exec.stderr, 600),
    };
  } catch {
    return null;
  }
}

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

export type RustExecVerifier = (
  code: string,
  timeoutMs?: number,
  priority?: 'high' | 'low',
  callerSignal?: AbortSignal
) => Promise<ExecOutcome>;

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
              temperature,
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
            temperature,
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
          temperature: 0.4,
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

const PREDICT_QUIZ_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: 'Short headline naming the Rust property tested.' },
    code: {
      type: Type.STRING,
      description: 'Short 4-8 line multi-line Rust fn main() snippet using only beginner syntax.',
    },
    prompt: { type: Type.STRING, description: 'One concise question asking the learner to predict rustc behavior.' },
    choices: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: 'One of "a", "b", "c", "d".' },
          label: { type: Type.STRING, description: 'Concise outcome choice.' },
          category: {
            type: Type.STRING,
            description: 'One of "compiles", "compile-error", or "runtime-panic".',
          },
        },
        required: ['id', 'label', 'category'],
      },
    },
    correctChoiceId: { type: Type.STRING, description: 'Matching choice id ("a"-"d").' },
    expectedOutcome: {
      type: Type.STRING,
      description: 'One of "compiles", "compile-error", or "runtime-panic".',
    },
    specCitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Rust Reference citations (e.g. "§10.1.2").',
    },
    explanation: {
      type: Type.STRING,
      description: 'Plain-English explanation of why rustc behaves this way.',
    },
    propertyTakeaway: {
      type: Type.STRING,
      description: 'One-sentence reusable rule to remember.',
    },
  },
  required: [
    'title',
    'code',
    'prompt',
    'choices',
    'correctChoiceId',
    'expectedOutcome',
    'specCitations',
    'explanation',
    'propertyTakeaway',
  ],
};

function normalizeOutcomeCategory(raw: unknown): PredictOutcomeCategory {
  if (raw === 'compiles' || raw === 'compile-error' || raw === 'runtime-panic') return raw;
  return 'compile-error';
}

const verifyPredictSnippetTool: FunctionDeclaration = {
  name: 'verify_predict_snippet',
  description:
    'Checks a proposed 4-8 line Rust fn main() prediction-quiz snippet against beginner spec rules, target lesson topic relevance, and the real rustc compiler. Returns the exact compile/runtime outcome so you can author 100% accurate multiple-choice options.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      code: {
        type: Type.STRING,
        description:
          'Complete 4-8 line Rust fn main() snippet using ONLY allowed beginner syntax.',
      },
    },
    required: ['code'],
  },
};

async function runPredictWithCompilerTool(params: {
  ai: GoogleGenAI;
  attempt: ModelAttempt;
  lesson: LessonSpec;
  drillConfig: DrillConfig;
  systemInstruction: string;
  promptText: string;
  abortSignal?: AbortSignal;
  verifyExec: RustExecVerifier;
}): Promise<{
  rawObj: Record<string, unknown>;
  verifiedCode: string | null;
  verifiedExec: Extract<ExecOutcome, { ok: true }> | null;
} | null> {
  const {
    ai,
    attempt,
    lesson,
    drillConfig,
    systemInstruction,
    promptText,
    abortSignal,
    verifyExec,
  } = params;

  const toolName = verifyPredictSnippetTool.name!;
  const targetLessons =
    drillConfig.lessonIds.length > 0 ? drillConfig.lessonIds : [lesson.id];

  const toolPrompt = `${promptText}\n\nTOOL WORKFLOW: First call ${toolName} with your proposed 4-8 line fn main() snippet so we can verify it stays on-topic for Lesson(s) ${targetLessons.join(', ')}, uses zero forbidden concepts, and observe its real rustc compile/runtime behavior before you write the 4 multiple-choice options.`;

  const history: Content[] = [{ role: 'user', parts: [{ text: toolPrompt }] }];
  let verifiedCode: string | null = null;
  let verifiedExec: Extract<ExecOutcome, { ok: true }> | null = null;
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
            temperature: 0.7,
            maxOutputTokens: 512,
            tools: [{ functionDeclarations: [verifyPredictSnippetTool] }],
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
      if (turn === 0 && typeof turnResp.text === 'string' && turnResp.text.trim().startsWith('{')) {
        try {
          const directJson = JSON.parse(turnResp.text.trim()) as Record<string, unknown>;
          if (directJson && typeof directJson === 'object' && typeof directJson.code === 'string') {
            recordToolOutcome('fallback');
            return { rawObj: directJson, verifiedCode: null, verifiedExec: null };
          }
        } catch {
          // ignore invalid JSON and fall back cleanly
        }
      }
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

      const topicCheck = validateLessonTopicRelevance(targetLessons, formatted);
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
              instruction: `Rewrite the snippet to directly test Lesson(s) ${targetLessons.join(', ')} and call ${toolName} again.`,
            },
          },
        });
        continue;
      }

      const exec = await verifyExec(formatted, 4_500, 'high', abortSignal);
      if (!exec.ok) {
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: { ok: false, error: exec.error },
          },
        });
        continue;
      }

      const actualOutcome = classifyRustcOutcome(exec);
      verifiedCode = formatted;
      verifiedExec = exec;
      passedTurn = turn + 1;

      responseParts.push({
        functionResponse: {
          id: call.id,
          name: call.name,
          response: {
            ok: true,
            specClean: true,
            topicRelevant: true,
            compiles: exec.success,
            outcomeCategory: actualOutcome,
            stdout: exec.stdout.slice(0, 500),
            compactStderr: exec.success ? '' : compactRustcStderr(exec.stderr, 700),
          },
        },
      });
    }

    history.push({ role: 'user', parts: responseParts });
    if (verifiedCode && verifiedExec) break;
  }

  if (!verifiedCode || !verifiedExec) return null;

  const actualOutcome = classifyRustcOutcome(verifiedExec);
  const compactFinalPrompt = [
    promptText,
    '',
    'VERIFIED RUST SNIPPET (locked — already verified by specGuard, topic guard, and real rustc):',
    '```rust',
    verifiedCode,
    '```',
    `Verified rustc outcomeCategory: "${actualOutcome}"`,
    ...(verifiedExec.stdout.trim()
      ? [`Verified stdout: ${JSON.stringify(verifiedExec.stdout.trim().slice(0, 500))}`]
      : []),
    ...(!verifiedExec.success && verifiedExec.stderr.trim()
      ? [`Verified rustc stderr:\n${compactRustcStderr(verifiedExec.stderr, 700)}`]
      : []),
    '',
    `Now output the final Predict-rustc quiz JSON matching the schema. Keep the exact verified snippet untouched, set expectedOutcome to "${actualOutcome}", and make sure correctChoiceId, choices, explanation, and propertyTakeaway 100% match the real rustc behavior above.`,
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
          temperature: 0.4,
          maxOutputTokens: 1000,
          responseMimeType: 'application/json',
          responseSchema: PREDICT_QUIZ_SCHEMA,
          abortSignal: attemptSignal,
        },
      })
    );
    recordAiUsage(finalResp.usageMetadata);
  } finally {
    releaseFinal();
  }

  recordToolOutcome(passedTurn === 1 ? 'turn1Pass' : 'turn2Pass');
  const rawObj = JSON.parse((finalResp.text ?? '{}').trim()) as Record<string, unknown>;
  rawObj.code = verifiedCode;
  return { rawObj, verifiedCode, verifiedExec };
}

/**
 * Generates a fresh "Predict rustc" mastery quiz and empirically verifies its snippet on
 * the real `rustc` compiler (using native function calling first, with draft-and-repair fallback).
 */
export async function generatePredictQuizResponse(params: {
  ai: GoogleGenAI;
  lesson: LessonSpec;
  drillConfig: DrillConfig;
  systemInstruction: string;
  promptText: string;
  abortSignal?: AbortSignal;
  verifyExec?: RustExecVerifier;
  breaker?: ModelCircuitBreaker;
}): Promise<TutorResponse> {
  const {
    ai,
    lesson,
    drillConfig,
    systemInstruction,
    promptText,
    abortSignal,
    verifyExec = executeOnRustPlayground,
    breaker = modelCircuitBreaker,
  } = params;

  const attempts = selectSmartModelRoute({ mode: 'predict-quiz', breaker });
  let lastErr: unknown;

  for (const attempt of attempts) {
    if (abortSignal?.aborted) throw new Error('CLIENT_ABORTED');
    recordRouteSelection(attempt.model);
    try {
      const parsePredictCandidate = (rawObj: Record<string, unknown>): PredictQuestion | null => {
        const formattedCode = typeof rawObj.code === 'string' ? formatRustCode(rawObj.code) : '';
        const violations = formattedCode ? detectForbiddenRustConcepts(formattedCode) : [];
        const rawChoices = Array.isArray(rawObj.choices) ? rawObj.choices : [];
        const choices: PredictChoice[] = rawChoices
          .slice(0, 4)
          .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
          .map((c, idx) => ({
            id: typeof c.id === 'string' && c.id.trim() ? c.id.trim() : ['a', 'b', 'c', 'd'][idx],
            label: typeof c.label === 'string' ? c.label.trim() : `Option ${idx + 1}`,
            category: normalizeOutcomeCategory(c.category),
          }));

        if (!formattedCode || violations.length > 0 || choices.length < 3) {
          return null;
        }

        const declaredOutcome = normalizeOutcomeCategory(rawObj.expectedOutcome);
        const declaredCorrectId =
          typeof rawObj.correctChoiceId === 'string' &&
          choices.some((c) => c.id === rawObj.correctChoiceId)
            ? rawObj.correctChoiceId
            : choices[0].id;

        const specCitations = Array.isArray(rawObj.specCitations)
          ? rawObj.specCitations.filter(
              (s): s is string => typeof s === 'string' && s.trim().length > 0
            )
          : lesson.sections;

        const resolvedSkill: Exclude<DrillSkillFocus, 'auto'> =
          drillConfig.skillFocus !== 'auto'
            ? drillConfig.skillFocus
            : drillConfig.lessonIds.length > 1
              ? 'compound-nesting'
              : lesson.id === 1
                ? 'mutability-shadowing'
                : lesson.id === 2 || lesson.id === 6
                  ? 'numeric-overflow-casts'
                  : lesson.id === 3
                    ? 'unicode-scalars'
                    : lesson.id === 4
                      ? 'tuple-shape-unit'
                      : lesson.id === 5
                        ? 'array-types-bounds'
                        : 'operators-precedence-logic';

        return {
          id: `ai-pred-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title:
            typeof rawObj.title === 'string' && rawObj.title.trim()
              ? rawObj.title.trim()
              : 'Predict rustc Behavior',
          lessons: drillConfig.lessonIds,
          skillFocus: resolvedSkill,
          difficulty: drillConfig.difficulty,
          specRefs: specCitations.length > 0 ? specCitations : lesson.sections,
          code: formattedCode,
          prompt:
            typeof rawObj.prompt === 'string' && rawObj.prompt.trim()
              ? rawObj.prompt.trim()
              : 'What happens when rustc compiles and runs this snippet?',
          choices,
          correctChoiceId: declaredCorrectId,
          expectedOutcome: declaredOutcome,
          explanation: typeof rawObj.explanation === 'string' ? rawObj.explanation.trim() : '',
          propertyTakeaway:
            typeof rawObj.propertyTakeaway === 'string' ? rawObj.propertyTakeaway.trim() : '',
          compilerVerified: false,
          source: 'ai',
        };
      };

      // Primary path: native Gemini Function Calling compiles & verifies snippet BEFORE drafting choices
      let preVerifiedExec: Extract<ExecOutcome, { ok: true }> | null = null;
      let raw: Record<string, unknown> | null = null;

      try {
        const toolResult = await runPredictWithCompilerTool({
          ai,
          attempt,
          lesson,
          drillConfig,
          systemInstruction,
          promptText,
          abortSignal,
          verifyExec,
        });
        if (toolResult) {
          raw = toolResult.rawObj;
          preVerifiedExec = toolResult.verifiedExec;
        }
      } catch (toolErr) {
        if (abortSignal?.aborted || isTransientError(toolErr)) {
          throw toolErr;
        }
        recordToolOutcome('fallback');
      }

      // Fallback path when tool calling is unsupported or returns null: single-shot JSON + compiler verification
      if (!raw) {
        const release = await acquireGeminiSlot(abortSignal);
        let resp;
        try {
          resp = await runWithAttemptSignal(14_000, abortSignal, (attemptSignal) =>
            ai.models.generateContent({
              model: attempt.model,
              contents: promptText,
              config: {
                systemInstruction,
                temperature: 0.7,
                maxOutputTokens: 1100,
                responseMimeType: 'application/json',
                responseSchema: PREDICT_QUIZ_SCHEMA,
                abortSignal: attemptSignal,
                ...(attempt.useThinking
                  ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                  : {}),
              },
            })
          );
          recordAiUsage(resp.usageMetadata);
        } finally {
          release();
        }
        raw = JSON.parse((resp.text ?? '{}').trim()) as Record<string, unknown>;
      }

      const initialQuestion = parsePredictCandidate(raw);
      if (!initialQuestion) {
        throw new Error('Generated prediction quiz failed spec or choice validation.');
      }

      // Empirically verify topic relevance + real rustc outcome so we NEVER serve an off-topic or wrong prediction quiz
      const initialTopic = validateLessonTopicRelevance(drillConfig.lessonIds, initialQuestion.code);
      const exec =
        preVerifiedExec ?? (await verifyExec(initialQuestion.code, 5_000, 'high', abortSignal));
      let finalQuestion = initialQuestion;
      let verifiedOk = false;

      if (exec.ok) {
        const reconciled = reconcilePredictionWithRustc(initialQuestion, exec);
        finalQuestion = reconciled.question;
        verifiedOk = reconciled.verified && initialTopic.relevant;

        // 1-turn self-healing repair if choices disagree with real rustc output OR snippet drifted off-topic
        if (!verifiedOk && !abortSignal?.aborted) {
          const actualOutcome = classifyRustcOutcome(exec);
          const actualDetails =
            actualOutcome === 'compiles'
              ? `compiled and printed stdout: ${JSON.stringify(exec.stdout.trim())}`
              : `produced ${actualOutcome} with stderr:\n${compactRustcStderr(exec.stderr)}`;
          const repairReasons = [
            ...(!initialTopic.relevant
              ? [`Topic mismatch: ${initialTopic.reason || 'Snippet did not exercise the target lesson concepts.'}`]
              : []),
            ...(!reconciled.verified
              ? [`Real rustc compiler outcome: your snippet actually ${actualDetails}.`]
              : []),
          ];
          const repairPrompt = [
            promptText,
            '',
            'CORRECTION FROM REAL RUSTC COMPILER & TOPIC GUARD:',
            `Your previous snippet:`,
            '```rust',
            initialQuestion.code,
            '```',
            ...repairReasons,
            initialTopic.relevant
              ? `Keep the exact snippet above (or adjust it minimally inside allowed syntax) and return 4 choices where expectedOutcome ("${actualOutcome}"), correctChoiceId, explanation, and propertyTakeaway 100% match real rustc behavior.`
              : `Write a fresh 4-8 line fn main() snippet strictly exercising the target lesson(s) (${drillConfig.lessonIds.join(', ')}) inside allowed beginner syntax, and ensure expectedOutcome, correctChoiceId, explanation, and propertyTakeaway 100% match real rustc behavior.`,
          ].join('\n');

          const releaseRepair = await acquireGeminiSlot(abortSignal);
          try {
            const repairResp = await runWithAttemptSignal(12_000, abortSignal, (attemptSignal) =>
              ai.models.generateContent({
                model: attempt.model,
                contents: repairPrompt,
                config: {
                  systemInstruction,
                  temperature: 0.3,
                  maxOutputTokens: 1100,
                  responseMimeType: 'application/json',
                  responseSchema: PREDICT_QUIZ_SCHEMA,
                  abortSignal: attemptSignal,
                },
              })
            );
            recordAiUsage(repairResp.usageMetadata);
            const repairedRaw = JSON.parse(
              (repairResp.text ?? '{}').trim()
            ) as Record<string, unknown>;
            const repairedCandidate = parsePredictCandidate(repairedRaw);
            if (
              repairedCandidate &&
              validateLessonTopicRelevance(drillConfig.lessonIds, repairedCandidate.code).relevant
            ) {
              const repairExec =
                repairedCandidate.code === initialQuestion.code
                  ? exec
                  : await verifyExec(repairedCandidate.code, 5_000, 'high', abortSignal);
              if (repairExec.ok) {
                const reReconciled = reconcilePredictionWithRustc(repairedCandidate, repairExec);
                if (reReconciled.verified) {
                  finalQuestion = reReconciled.question;
                  verifiedOk = true;
                }
              }
            }
          } catch {
            // Fall through to fail-closed verification check below
          } finally {
            releaseRepair();
          }
        }

        // Fail-closed: never serve a Mastery quiz that contradicts real rustc or drifted off-topic
        if (!verifiedOk) {
          throw new Error(
            'Generated prediction quiz could not be verified against real rustc and target lesson scope.'
          );
        }
      } else if (!initialTopic.relevant) {
        throw new Error(
          initialTopic.reason || 'Generated prediction quiz drifted outside target lesson scope.'
        );
      }

      breaker.recordSuccess(attempt.model);
      return {
        mode: 'predict-quiz',
        title: finalQuestion.title,
        explanation: finalQuestion.explanation,
        specCitations: finalQuestion.specRefs,
        hints: finalQuestion.propertyTakeaway ? [finalQuestion.propertyTakeaway] : [],
        starterCode: finalQuestion.code,
        predictQuestion: finalQuestion,
        compilerVerified: Boolean(finalQuestion.compilerVerified),
        verdict: 'info',
      };
    } catch (err) {
      lastErr = err;
      if (abortSignal?.aborted) throw err;
      if (isTransientError(err)) {
        breaker.recordFailure(attempt.model);
        continue;
      }
      // If a quiz candidate failed verification on attempt 0, allow the fallback model one clean try
      if (
        err instanceof Error &&
        /could not be verified|drifted outside target lesson|failed spec or choice validation/i.test(
          err.message
        )
      ) {
        continue;
      }
      throw err;
    }
  }

  throw lastErr;
}
