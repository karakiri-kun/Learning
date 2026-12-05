import { FunctionCallingConfigMode, GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { Content } from '@google/genai';
import { compactRustcStderr } from '../../shared/verifiers.ts';
import {
  classifyRustcOutcome,
  reconcilePredictionWithRustc,
} from '../../shared/mastery.ts';
import type {
  DrillConfig,
  LessonSpec,
  TutorResponse,
} from '../../shared/types.ts';
import {
  PREDICT_QUIZ_SCHEMA,
  parsePredictCandidate,
  verifyPredictSnippetTool,
} from './predictSchemas.ts';
import { executeOnRustPlayground, type ExecOutcome } from '../rustPlayground.ts';
import {
  acquireGeminiSlot,
  isGemini4Model,
  isTransientError,
  ModelCircuitBreaker,
  modelCircuitBreaker,
  runWithAttemptSignal,
  selectSmartModelRoute,
  type ModelAttempt,
} from './routing.ts';
import {
  recordAiUsage,
  recordRouteSelection,
  recordToolOutcome,
} from './telemetry.ts';
import {
  runQuirkSnippetVerification,
  shouldVerifyQuirkWithRustc,
  validateLessonTopicRelevance,
  validateScratchStarterTemplate,
  verifyCandidateRustSnippet,
  type RustExecVerifier,
} from './rustCandidateVerifier.ts';

export {
  PREDICT_QUIZ_SCHEMA,
  runQuirkSnippetVerification,
  shouldVerifyQuirkWithRustc,
  validateLessonTopicRelevance,
  validateScratchStarterTemplate,
  verifyCandidateRustSnippet,
  type RustExecVerifier,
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
            ...(!isGemini4Model(attempt.model) ? { temperature: 0.7 } : {}),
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
      const verified = await verifyCandidateRustSnippet({
        rawCode: call.args?.code,
        topicTargetLessons: targetLessons,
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
            response: verified.toolErrorResponse,
          },
        });
        continue;
      }

      verifiedCode = verified.formattedCode;
      verifiedExec = verified.exec;
      passedTurn = turn + 1;

      responseParts.push({
        functionResponse: {
          id: call.id,
          name: call.name,
          response: {
            ok: true,
            specClean: true,
            topicRelevant: true,
            compiles: verified.exec.success,
            outcomeCategory: verified.outcomeCategory,
            stdout: verified.exec.stdout.slice(0, 500),
            compactStderr: verified.compactStderr,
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
          ...(!isGemini4Model(attempt.model) ? { temperature: 0.4 } : {}),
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
                ...(!isGemini4Model(attempt.model) ? { temperature: 0.7 } : {}),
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

      const initialQuestion = parsePredictCandidate(raw, lesson, drillConfig);
      if (!initialQuestion) {
        throw new Error('Generated prediction quiz failed spec or choice validation.');
      }

      const initialTopic = validateLessonTopicRelevance(drillConfig.lessonIds, initialQuestion.code);
      const exec =
        preVerifiedExec ?? (await verifyExec(initialQuestion.code, 5_000, 'high', abortSignal));
      let finalQuestion = initialQuestion;
      let verifiedOk = false;

      if (exec.ok) {
        const reconciled = reconcilePredictionWithRustc(initialQuestion, exec);
        finalQuestion = reconciled.question;
        verifiedOk = reconciled.verified && initialTopic.relevant;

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
                  ...(!isGemini4Model(attempt.model) ? { temperature: 0.3 } : {}),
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
            const repairedCandidate = parsePredictCandidate(repairedRaw, lesson, drillConfig);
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
