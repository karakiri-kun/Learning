import { Router, type RequestHandler } from 'express';
import type { GoogleGenAI } from '@google/genai';
import {
  DIFFICULTY_META,
  getLessonById,
  sanitizeLessonIdList,
  type CampInteractiveFormat,
} from '../../shared/curriculum.ts';
import { NON_AUTO_SKILL_KEYS } from '../../shared/mastery.ts';
import { executeOnRustPlayground } from '../rustPlayground.ts';
import {
  formatGeminiError,
  modelCircuitBreaker,
  type ModelCircuitBreaker,
} from '../ai/routing.ts';
import type { RustExecVerifier } from '../ai/rustCandidateVerifier.ts';
import { generateCampChallenge, gradeCampExplanation } from '../ai/campGenerator.ts';
import { resolveTrustedCampExplainRubric } from '../ai/harnessSigner.ts';
import { recordProceduralSynthesis } from '../ai/telemetry.ts';
import { resolveDynamicRuntimePolicy } from '../runtimeConfig.ts';
import { buildDynamicProceduralCampChallenge } from './proceduralFallbackHelper.ts';
import {
  asyncHandler,
  createRequestAbortSignal,
  requireGeminiClient,
  sanitizeStringList,
} from './routeHelpers.ts';
import type { DrillDifficulty, DrillSkillFocus } from '../../shared/types.ts';

const ALLOWED_FORMATS = new Set<CampInteractiveFormat>([
  'verdict-blitz',
  'exact-recall',
  'spot-fault',
  'explain-why',
]);
const ALLOWED_SKILLS = new Set<Exclude<DrillSkillFocus, 'auto'>>(NON_AUTO_SKILL_KEYS);
const ALLOWED_DIFFICULTIES = new Set<DrillDifficulty>(
  Object.keys(DIFFICULTY_META) as DrillDifficulty[]
);

export interface CampRouterOptions {
  tutorLimiter: RequestHandler;
  aiClient?: GoogleGenAI;
  verifyExec?: RustExecVerifier;
  breaker?: ModelCircuitBreaker;
}

export function createCampRouter({
  tutorLimiter,
  aiClient,
  verifyExec = executeOnRustPlayground,
  breaker = modelCircuitBreaker,
}: CampRouterOptions): Router {
  const router = Router();

  router.post('/api/camp/generate', tutorLimiter, asyncHandler(async (req, res) => {
    const format = req.body?.format as CampInteractiveFormat;
    if (!ALLOWED_FORMATS.has(format)) {
      res.status(400).json({ error: 'Invalid camp challenge format.' });
      return;
    }

    const effectiveLessons = sanitizeLessonIdList(req.body?.lessonIds, 1).slice(0, 4);
    const primaryLesson = getLessonById(effectiveLessons[0]) ?? getLessonById(1)!;

    const rawSkill = req.body?.skillFocus as Exclude<DrillSkillFocus, 'auto'>;
    const skillFocus: Exclude<DrillSkillFocus, 'auto'> = ALLOWED_SKILLS.has(rawSkill)
      ? rawSkill
      : 'compound-nesting';

    const rawDifficulty = req.body?.difficulty as DrillDifficulty;
    const difficulty: DrillDifficulty = ALLOWED_DIFFICULTIES.has(rawDifficulty)
      ? rawDifficulty
      : 'edge-case';

    const rawDepth = Number(req.body?.depth);
    const depth = Number.isFinite(rawDepth) && rawDepth >= 1 ? Math.min(50, Math.floor(rawDepth)) : 1;

    const nuanceId =
      typeof req.body?.nuanceId === 'string' ? req.body.nuanceId.trim().slice(0, 64) : '';
    const targetAngle =
      typeof req.body?.targetAngle === 'string' ? req.body.targetAngle.trim().slice(0, 260) : '';
    const previousTitles = sanitizeStringList(req.body?.previousTitles, {
      maxItems: 15,
      maxLength: 100,
      sliceFromEnd: true,
    });
    const preferProcedural = req.body?.preferProcedural === true || req.body?.source === 'procedural';
    const rawSeed = req.body?.seed;

    if (preferProcedural) {
      recordProceduralSynthesis('camp');
      const challenge = buildDynamicProceduralCampChallenge({
        format,
        depth,
        lessonIds: effectiveLessons,
        skillFocus,
        difficulty,
        nuanceId,
        rawSeed,
      });
      res.json({ challenge, dynamicProcedural: true });
      return;
    }

    const policy = resolveDynamicRuntimePolicy();
    const hasConfiguredAi = Boolean(aiClient ?? process.env.GEMINI_API_KEY?.trim());
    if (!hasConfiguredAi && policy.proceduralFallbackEnabled) {
      recordProceduralSynthesis('camp');
      const challenge = buildDynamicProceduralCampChallenge({
        format,
        depth,
        lessonIds: effectiveLessons,
        skillFocus,
        difficulty,
        nuanceId,
        rawSeed,
      });
      res.json({ challenge, dynamicProcedural: true, fallback: true });
      return;
    }

    const ai = requireGeminiClient(res, aiClient, 'live AI challenge synthesis');
    if (!ai) return;

    const abortSignal = createRequestAbortSignal(res);

    try {
      const challenge = await generateCampChallenge({
        ai,
        format,
        depth,
        lesson: primaryLesson,
        lessonIds: effectiveLessons,
        skillFocus,
        difficulty,
        nuanceId,
        targetAngle,
        previousTitles,
        abortSignal,
        verifyExec,
        breaker,
      });

      if (!res.writableEnded && !abortSignal.aborted) {
        res.json({ challenge });
      }
    } catch (err) {
      if (!res.writableEnded && !abortSignal.aborted) {
        if (policy.proceduralFallbackEnabled) {
          recordProceduralSynthesis('camp');
          const challenge = buildDynamicProceduralCampChallenge({
            format,
            depth,
            lessonIds: effectiveLessons,
            skillFocus,
            difficulty,
            nuanceId,
            rawSeed,
          });
          res.json({ challenge, dynamicProcedural: true, fallback: true });
          return;
        }
        res.status(502).json({
          error: `Could not synthesize compiler-verified camp round: ${formatGeminiError(err)}`,
        });
      }
    }
  }));

  router.post('/api/camp/grade-explanation', tutorLimiter, asyncHandler(async (req, res) => {
    const challengeId =
      typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim().slice(0, 96) : '';
    const rubricSignature =
      typeof req.body?.rubricSignature === 'string'
        ? req.body.rubricSignature.trim().slice(0, 128)
        : undefined;
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().slice(0, 4000) : '';
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 600) : '';
    const canonicalRule =
      typeof req.body?.canonicalRule === 'string'
        ? req.body.canonicalRule.trim().slice(0, 800)
        : '';
    const learnerAnswer =
      typeof req.body?.learnerAnswer === 'string'
        ? req.body.learnerAnswer.trim().slice(0, 1200)
        : '';
    const priorAnswer =
      typeof req.body?.priorAnswer === 'string'
        ? req.body.priorAnswer.trim().slice(0, 1200)
        : undefined;
    const rawAttempt = Number(req.body?.attemptNumber);
    const attemptNumber =
      Number.isFinite(rawAttempt) && rawAttempt >= 1 ? Math.min(2, Math.floor(rawAttempt)) : 1;
    const requiredConcepts = sanitizeStringList(req.body?.requiredConcepts, {
      maxItems: 6,
      maxLength: 80,
    });

    if (!code || !prompt || !learnerAnswer) {
      res.status(400).json({ error: 'Code, prompt, and explanation answer are required.' });
      return;
    }

    const trustedRubric = resolveTrustedCampExplainRubric({
      challengeId,
      code,
      prompt,
      canonicalRule,
      requiredConcepts,
      rubricSignature,
    });
    if (!trustedRubric) {
      res.status(400).json({
        error: 'Invalid or unverified explanation grading rubric.',
      });
      return;
    }

    const ai = requireGeminiClient(res, aiClient, 'AI explanation grading');
    if (!ai) return;

    const abortSignal = createRequestAbortSignal(res);

    try {
      const result = await gradeCampExplanation({
        ai,
        code: trustedRubric.code,
        prompt: trustedRubric.prompt,
        canonicalRule: trustedRubric.canonicalRule,
        requiredConcepts: trustedRubric.requiredConcepts,
        learnerAnswer,
        attemptNumber,
        priorAnswer,
        abortSignal,
        breaker,
      });

      if (!res.writableEnded && !abortSignal.aborted) {
        res.json(result);
      }
    } catch (err) {
      if (!res.writableEnded && !abortSignal.aborted) {
        res.status(502).json({
          error: `Explanation grading failed: ${formatGeminiError(err)}`,
        });
      }
    }
  }));

  return router;
}
