import { FunctionCallingConfigMode, GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { Content } from '@google/genai';
import {
  HARNESS_OK_SENTINEL,
  injectHarnessIntoFnMain,
  isValidBugDrillStderr,
  normalizeStdoutForHarness,
  validateRustAssertions,
} from '../shared/verifiers.ts';
import { executeOnRustPlayground } from './rustPlayground.ts';
import {
  acquireGeminiSlot,
  isGemini4Model,
  isTransientError,
  modelCircuitBreaker,
  runWithAttemptSignal,
  selectSmartModelRoute,
  type ModelAttempt,
  type ModelCircuitBreaker,
} from './ai/routing.ts';
import {
  recordAiUsage,
  recordRouteSelection,
  recordToolOutcome,
} from './ai/telemetry.ts';
import { signDrillHarness } from './ai/harnessSigner.ts';
import {
  verifyCandidateRustSnippet,
  type RustExecVerifier,
} from './ai/rustCandidateVerifier.ts';
import type {
  DrillVerificationHarness,
  LessonSpec,
  TutorMode,
  TutorResponse,
} from '../shared/types.ts';

import {
  DRILL_FINAL_SCHEMA,
  TUTOR_RESPONSE_SCHEMA,
  parseTutorJsonPayload,
  verifyBugCandidateTool,
  verifyScratchStarterTool,
} from './ai/tutorSchemas.ts';

export { TUTOR_RESPONSE_SCHEMA };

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
    ? `${promptText}\n\nTOOL WORKFLOW: First call ${toolName} with:\n1. \`code\`: your proposed buggy fn main() code (on-topic for Lesson ${lesson.id}, zero forbidden concepts, fails cleanly in rustc).\n2. \`referenceSolution\`: the clean compiling fixed fn main() that prints the expected output.\n3. \`rustAssertions\`: 1-3 single-line assert_eq!/assert! checks on the exact binding names & typed values (no string literals or blocks) so rustc can deterministically grade the learner.\nWait for the compiler output before writing the final drill.`
    : `${promptText}\n\nTOOL WORKFLOW: First call ${toolName} with:\n1. \`code\`: a minimal, cleanly compiling fn main() { // TODO ... } starter template (do NOT spoil the solution).\n2. \`referenceSolution\`: a complete compiling fn main() solution that prints the expected output.\n3. \`rustAssertions\`: 1-3 single-line assert_eq!/assert! checks on the exact required binding names & typed values (no string literals or blocks) so rustc can deterministically grade the learner.\nWait for rustc confirmation before writing the final challenge JSON.`;

  const history: Content[] = [{ role: 'user', parts: [{ text: toolPrompt }] }];
  let verifiedCode: string | null = null;
  let verifiedStderr = '';
  let verifiedHarness: DrillVerificationHarness | null = null;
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
            maxOutputTokens: 768,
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
      const verified = await verifyCandidateRustSnippet({
        rawCode: call.args?.code,
        ...(isBugMode
          ? { topicTargetLessons: relevanceTarget }
          : { requireScratchTemplate: true }),
        toolName,
        timeoutMs: 4_500,
        maxStderrChars: 700,
        abortSignal,
        verifyExec,
      });

      if (!verified.ok) {
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response:
              verified.stage === 'exec-error'
                ? {
                    ...verified.toolErrorResponse,
                    ...(isBugMode ? { validBugDrill: false } : { validStarter: false }),
                  }
                : verified.toolErrorResponse,
          },
        });
        continue;
      }

      const { formattedCode: formatted, exec, compactStderr } = verified;
      const passed = isBugMode
        ? !exec.success && isValidBugDrillStderr(exec.stderr)
        : exec.success;

      let candidateHarness: DrillVerificationHarness | null = null;
      let harnessFeedback: string | undefined;

      // Optional compiler-verified assertion harness from referenceSolution + rustAssertions
      const rawRefSolution =
        typeof call.args?.referenceSolution === 'string' && call.args.referenceSolution.trim()
          ? call.args.referenceSolution
          : null;

      if (passed && rawRefSolution) {
        const refVerified = await verifyCandidateRustSnippet({
          rawCode: rawRefSolution,
          toolName: `${toolName}:reference`,
          timeoutMs: 4_500,
          maxStderrChars: 500,
          abortSignal,
          verifyExec,
        });

        if (refVerified.ok && refVerified.exec.success) {
          const refStdout = normalizeStdoutForHarness(refVerified.exec.stdout);
          const rawAssertions = Array.isArray(call.args?.rustAssertions)
            ? call.args.rustAssertions
            : [];
          const validatedAssertions = validateRustAssertions(rawAssertions);
          let verifiedAssertions: string[] = [];

          if (validatedAssertions.valid && validatedAssertions.assertions.length > 0) {
            const injected = injectHarnessIntoFnMain(
              refVerified.formattedCode,
              validatedAssertions.assertions
            );
            if (injected.ok && injected.instrumentedCode) {
              const assertExec = await verifyExec(
                injected.instrumentedCode,
                4_500,
                'low',
                abortSignal
              );
              if (
                assertExec.ok &&
                assertExec.success &&
                assertExec.stdout.includes(HARNESS_OK_SENTINEL)
              ) {
                verifiedAssertions = validatedAssertions.assertions;
              } else {
                harnessFeedback =
                  'rustAssertions failed on referenceSolution; dropped unverified assertions.';
              }
            }
          }

          const forbidMut = call.args?.forbidMut === true ? true : undefined;
          const requireExplicitCast =
            call.args?.requireExplicitCast === true ? true : undefined;

          if (refStdout.length > 0 || verifiedAssertions.length > 0) {
            candidateHarness = {
              ...(refStdout.length > 0 ? { expectedStdout: refStdout } : {}),
              ...(verifiedAssertions.length > 0 ? { rustAssertions: verifiedAssertions } : {}),
              ...(forbidMut ? { forbidMut: true } : {}),
              ...(requireExplicitCast ? { requireExplicitCast: true } : {}),
            };
          }
        } else {
          harnessFeedback = 'referenceSolution did not compile cleanly; harness omitted.';
        }
      }

      if (passed) {
        verifiedCode = formatted;
        verifiedStderr = compactStderr;
        verifiedHarness = candidateHarness;
        passedTurn = turn + 1;
      }

      responseParts.push({
        functionResponse: {
          id: call.id,
          name: call.name,
          response: {
            ok: true,
            specClean: true,
            compiles: exec.success,
            ...(isBugMode ? { validBugDrill: passed } : { validStarter: passed }),
            compactStderr,
            harnessVerified: Boolean(candidateHarness),
            ...(candidateHarness?.expectedStdout
              ? { verifiedExpectedStdout: candidateHarness.expectedStdout }
              : {}),
            ...(harnessFeedback ? { harnessFeedback } : {}),
          },
        },
      });
    }

    history.push({ role: 'user', parts: responseParts });
    if (verifiedCode) break;
  }

  if (!verifiedCode) return null;

  const harnessSummaryLines = verifiedHarness
    ? [
        '',
        'LOCKED RUSTC VERIFICATION HARNESS (make sure your requirements state these exact binding names and expected stdout so the learner knows what rustc will assert):',
        ...(verifiedHarness.expectedStdout
          ? [`Expected stdout: ${verifiedHarness.expectedStdout}`]
          : []),
        ...(verifiedHarness.rustAssertions && verifiedHarness.rustAssertions.length > 0
          ? [`Verified assertions: ${verifiedHarness.rustAssertions.join(' ')}`]
          : []),
        ...(verifiedHarness.forbidMut ? ['Constraint: Do NOT use `mut` (shadowing only).'] : []),
        ...(verifiedHarness.requireExplicitCast
          ? ['Constraint: Must use an explicit `as` type cast.']
          : []),
      ]
    : [];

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
        ...harnessSummaryLines,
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
        ...harnessSummaryLines,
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
  if (verifiedHarness) {
    const signed = signDrillHarness({ mode, title: parsed.title }, verifiedHarness);
    if (signed) {
      parsed.verificationHarness = signed;
    }
  }
  return parsed;
}
