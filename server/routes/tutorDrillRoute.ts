import { Router, type RequestHandler } from 'express';
import type { GoogleGenAI } from '@google/genai';
import { formatValidLessonRange, getLessonById } from '../../src/data/lessonRegistry.ts';
import {
  buildSpecLockedSystemPrompt,
  detectForbiddenRustConcepts,
} from '../../src/utils/specGuard.ts';
import { isValidBugDrillStderr } from '../../src/utils/rustcParser.ts';
import { normalizeRustCacheKey, simpleHash } from '../../src/utils/codeCacheKey.ts';
import { executeOnRustPlayground } from '../rustPlayground.ts';
import {
  sanitizeActiveDrill,
  sanitizeActiveTask,
  sanitizeDrillConfig,
  sanitizeLearnerProgress,
  sanitizeRules,
} from '../prompts/sanitizers.ts';
import { buildTutorUserPrompt } from '../prompts/templates.ts';
import { generateStructuredTutorResponse } from '../aiRouter.ts';
import { coalesceTutorJob } from '../ai/coalesce.ts';
import { generatePredictQuizResponse } from '../ai/predictGenerator.ts';
import {
  formatGeminiError,
  getGeminiClient,
  modelCircuitBreaker,
  type ModelCircuitBreaker,
} from '../ai/routing.ts';
import { signDrillHarness } from '../ai/harnessSigner.ts';
import { pickCuratedOfflineDrill } from '../../src/data/mastery/camp/campCuratedCodingDrills.ts';
import {
  validateLessonTopicRelevance,
  validateScratchStarterTemplate,
  type RustExecVerifier,
} from '../ai/rustCandidateVerifier.ts';
import {
  createRequestAbortSignal,
  requireGeminiClient,
  sanitizeStringList,
} from './routeHelpers.ts';
import type { DrillConfig, TutorMode, TutorResponse } from '../../src/types/workbench.ts';

const ALLOWED_MODES = new Set<TutorMode>([
  'explain-error',
  'scratch-challenge',
  'fix-bug',
  'check-code',
  'ask-quirk',
  'predict-quiz',
]);

function buildSignedCuratedDrillFallback(
  mode: 'scratch-challenge' | 'fix-bug',
  drillConfig: DrillConfig,
  previousDrillTitles: readonly string[]
): TutorResponse {
  const curated = pickCuratedOfflineDrill({
    mode,
    lessonIds: drillConfig.lessonIds,
    skillFocus: drillConfig.skillFocus,
    excludedTitles: previousDrillTitles,
  });
  const signedHarness = curated.verificationHarness
    ? signDrillHarness({ mode: curated.mode as 'scratch-challenge' | 'fix-bug', title: curated.title }, curated.verificationHarness)
    : undefined;
  return {
    ...curated,
    verificationHarness: signedHarness ?? curated.verificationHarness,
    compilerVerified: true,
    fallback: true,
  };
}

export interface TutorDrillRouterOptions {
  maxCodeLength: number;
  tutorLimiter: RequestHandler;
  aiClient?: GoogleGenAI;
  verifyExec?: RustExecVerifier;
  breaker?: ModelCircuitBreaker;
}

export function createTutorDrillRouter({
  maxCodeLength,
  tutorLimiter,
  aiClient,
  verifyExec = executeOnRustPlayground,
  breaker = modelCircuitBreaker,
}: TutorDrillRouterOptions): Router {
  const router = Router();

  // Spec-locked Structured Drill Generator (rustc-verified for BOTH fix-bug and scratch-challenge)
  router.post('/api/tutor', tutorLimiter, async (req, res) => {
    const mode = req.body?.mode as TutorMode;
    if (!ALLOWED_MODES.has(mode)) {
      res.status(400).json({ error: 'Invalid tutor mode.' });
      return;
    }

    const lessonId = Number(req.body?.lessonId);
    const lesson = getLessonById(lessonId);
    if (!lesson) {
      res.status(400).json({ error: `Invalid lessonId (must be ${formatValidLessonRange()}).` });
      return;
    }

    const previousDrillTitles = sanitizeStringList(req.body?.previousDrillTitles, {
      maxItems: 10,
      maxLength: 120,
      sliceFromEnd: true,
    });
    const drillConfig = sanitizeDrillConfig(req.body?.drillConfig, lesson.id);

    const hasGemini = Boolean(aiClient ?? getGeminiClient());
    if (!hasGemini && (mode === 'scratch-challenge' || mode === 'fix-bug')) {
      res.json(buildSignedCuratedDrillFallback(mode, drillConfig, previousDrillTitles));
      return;
    }

    const ai = requireGeminiClient(res, aiClient, 'the AI Coding Coach');
    if (!ai) return;

    const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, maxCodeLength) : '';
    const compilerStderr =
      typeof req.body?.compilerStderr === 'string'
        ? req.body.compilerStderr.slice(0, 12_000)
        : '';
    const compilerStdout =
      typeof req.body?.compilerStdout === 'string'
        ? req.body.compilerStdout.slice(0, 4_000)
        : '';
    const weakErrorCodes = sanitizeStringList(req.body?.weakErrorCodes, {
      maxItems: 4,
      maxLength: 24,
    });
    const activeDrill = sanitizeActiveDrill(req.body?.activeDrill);
    const activeTask = sanitizeActiveTask(req.body?.activeTask);
    const rules = sanitizeRules(req.body?.rules);
    const rulesHash = simpleHash(JSON.stringify(rules));
    const learnerProgress = sanitizeLearnerProgress(req.body?.learnerProgress);

    const requestSignal = createRequestAbortSignal(res);

    const systemInstruction = buildSpecLockedSystemPrompt({
      lesson,
      rules,
      mode,
      learnerProgress,
    });
    const basePrompt = buildTutorUserPrompt({
      mode,
      lesson,
      code,
      compilerStderr,
      compilerStdout,
      previousDrillTitles,
      weakErrorCodes,
      activeDrill,
      activeTask,
      drillConfig,
      learnerProgress,
    });

    const configSig = `${drillConfig.lessonIds.join(',')}|${drillConfig.difficulty}|${drillConfig.skillFocus}`;
    const jobKey = simpleHash(
      `${mode}|${lesson.id}|${configSig}|${normalizeRustCacheKey(code)}|${previousDrillTitles.join('|')}|${weakErrorCodes.join(',')}|${rulesHash}`
    );

    try {
      const result = await coalesceTutorJob(
        jobKey,
        async (sharedSignal) => {
          if (mode === 'predict-quiz') {
            return generatePredictQuizResponse({
              ai,
              lesson,
              drillConfig,
              systemInstruction,
              promptText: basePrompt,
              abortSignal: sharedSignal,
              verifyExec,
              breaker,
            });
          }

          let generated = await generateStructuredTutorResponse({
            ai,
            mode,
            lesson,
            targetLessonIds: drillConfig.lessonIds,
            systemInstruction,
            promptText: basePrompt,
            compilerStderr,
            abortSignal: sharedSignal,
            verifyExec,
            breaker,
          });

          // Cap fallback repairs to at most 1 single-shot JSON call (skipToolLoop: true)
          // to prevent multi-turn retry amplification when the tool loop already fell back.
          let repairUsed = false;

          // Post-verification safety net for non-tool responses (forbidden syntax)
          if (
            generated.starterCode &&
            !generated.compilerVerified &&
            !sharedSignal.aborted
          ) {
            const aiViolations = detectForbiddenRustConcepts(generated.starterCode);
            if (aiViolations.length > 0 && !repairUsed) {
              repairUsed = true;
              const retryPrompt = `${basePrompt}\n\nCORRECTION: Your previous starterCode included forbidden concepts (${aiViolations.map((v) => v.concept).join(', ')}). Regenerate using ONLY fn main(), let/let mut, primitive types, tuples, arrays, and println!("{:?}", ...).`;
              generated = await generateStructuredTutorResponse({
                ai,
                mode,
                lesson,
                systemInstruction,
                promptText: retryPrompt,
                compilerStderr,
                abortSignal: sharedSignal,
                verifyExec,
                breaker,
                skipToolLoop: true,
              });
              const secondCheck = generated.starterCode
                ? detectForbiddenRustConcepts(generated.starterCode)
                : [];
              if (secondCheck.length > 0) {
                generated.specViolationsFound = secondCheck.map((v) => v.concept);
              }
            }
          }

          // Fallback verification if scratch-challenge bypassed tool-calling path
          if (
            mode === 'scratch-challenge' &&
            generated.starterCode &&
            !generated.compilerVerified &&
            !sharedSignal.aborted
          ) {
            const templateCheck = validateScratchStarterTemplate(generated.starterCode);
            const scratchCheck = templateCheck.valid
              ? await verifyExec(generated.starterCode, 4_500, 'high', sharedSignal)
              : null;

            if (templateCheck.valid && scratchCheck?.ok && scratchCheck.success) {
              generated.compilerVerified = true;
            } else if (!repairUsed && !sharedSignal.aborted) {
              repairUsed = true;
              const repairReason = !templateCheck.valid
                ? templateCheck.reason
                : 'failed to compile in rustc';
              const repairPrompt = `${basePrompt}\n\nCORRECTION: Your previous scratch-challenge starterCode was rejected (${repairReason}). Return a minimal, cleanly compiling fn main() { // TODO ... } template with zero solution code and zero println! statements.`;
              const repaired = await generateStructuredTutorResponse({
                ai,
                mode,
                lesson,
                systemInstruction,
                promptText: repairPrompt,
                abortSignal: sharedSignal,
                verifyExec,
                breaker,
                skipToolLoop: true,
              });
              if (
                repaired.starterCode &&
                detectForbiddenRustConcepts(repaired.starterCode).length === 0 &&
                validateScratchStarterTemplate(repaired.starterCode).valid
              ) {
                const repairRun = await verifyExec(
                  repaired.starterCode,
                  4_500,
                  'high',
                  sharedSignal
                );
                if (repairRun.ok && repairRun.success) {
                  repaired.compilerVerified = true;
                  generated = repaired;
                }
              }
            }
          }

          // Safety net for fallback fix-bug responses
          if (
            mode === 'fix-bug' &&
            generated.starterCode &&
            !generated.compilerVerified &&
            !sharedSignal.aborted
          ) {
            const topicCheck = validateLessonTopicRelevance(
              drillConfig.lessonIds,
              generated.starterCode
            );
            const checkRun = topicCheck.relevant
              ? await verifyExec(generated.starterCode, 4_500, 'high', sharedSignal)
              : null;
            if (
              topicCheck.relevant &&
              checkRun?.ok &&
              !checkRun.success &&
              isValidBugDrillStderr(checkRun.stderr)
            ) {
              generated.compilerVerified = true;
            } else if (!repairUsed && !sharedSignal.aborted) {
              repairUsed = true;
              const reason = !topicCheck.relevant
                ? topicCheck.reason || 'drifted off-topic from the selected lesson'
                : checkRun?.ok && checkRun.success
                  ? 'compiled without errors in rustc'
                  : 'failed with a broken syntax/delimiter typo instead of a clean lesson error';
              const retryBugPrompt = `${basePrompt}\n\nCORRECTION: Previous starterCode ${reason}. Write balanced multi-line Rust in fn main() focused on the target lesson that triggers a real compile-time error (E0308, E0384, E0604, E0054, overflow, bounds/tuple, or chained-comparison error).`;
              const retryResult = await generateStructuredTutorResponse({
                ai,
                mode,
                lesson,
                targetLessonIds: drillConfig.lessonIds,
                systemInstruction,
                promptText: retryBugPrompt,
                abortSignal: sharedSignal,
                verifyExec,
                breaker,
                skipToolLoop: true,
              });
              if (
                retryResult.starterCode &&
                detectForbiddenRustConcepts(retryResult.starterCode).length === 0 &&
                validateLessonTopicRelevance(drillConfig.lessonIds, retryResult.starterCode)
                  .relevant
              ) {
                const retryCheck = await verifyExec(
                  retryResult.starterCode,
                  4_500,
                  'high',
                  sharedSignal
                );
                if (
                  retryCheck.ok &&
                  !retryCheck.success &&
                  isValidBugDrillStderr(retryCheck.stderr)
                ) {
                  retryResult.compilerVerified = true;
                  generated = retryResult;
                }
              }
            }
          }

          return generated;
        },
        requestSignal
      );

      if (!res.writableEnded && !requestSignal.aborted) {
        res.json(result);
      }
    } catch (err) {
      if (!res.writableEnded && !requestSignal.aborted) {
        if (mode === 'scratch-challenge' || mode === 'fix-bug') {
          res.json(buildSignedCuratedDrillFallback(mode, drillConfig, previousDrillTitles));
          return;
        }
        res.status(502).json({
          error: `AI Coding Coach request failed: ${formatGeminiError(err)}`,
        });
      }
    }
  });

  return router;
}

