import { Router, type RequestHandler } from 'express';
import type { GoogleGenAI } from '@google/genai';
import { getLessonById, isValidLessonId } from '../../src/data/lessonRegistry.ts';
import { NON_AUTO_SKILL_KEYS } from '../../src/utils/masteryEngine.ts';
import type { CampInteractiveFormat } from '../../src/data/mastery/campChallengeBank.ts';
import { executeOnRustPlayground } from '../rustPlayground.ts';
import {
  formatGeminiError,
  getGeminiClient,
  modelCircuitBreaker,
  type ModelCircuitBreaker,
  type RustExecVerifier,
} from '../aiRouter.ts';
import { generateCampChallenge, gradeCampExplanation } from '../ai/campGenerator.ts';
import type { DrillDifficulty, DrillSkillFocus } from '../../src/types/workbench.ts';

const ALLOWED_FORMATS = new Set<CampInteractiveFormat>([
  'verdict-blitz',
  'exact-recall',
  'spot-fault',
  'explain-why',
]);
const ALLOWED_SKILLS = new Set<Exclude<DrillSkillFocus, 'auto'>>(NON_AUTO_SKILL_KEYS);
const ALLOWED_DIFFICULTIES = new Set<DrillDifficulty>([
  'standard',
  'edge-case',
  'spec-deep-dive',
]);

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

  router.post('/api/camp/generate', tutorLimiter, async (req, res) => {
    const format = req.body?.format as CampInteractiveFormat;
    if (!ALLOWED_FORMATS.has(format)) {
      res.status(400).json({ error: 'Invalid camp challenge format.' });
      return;
    }

    const rawLessons: unknown[] = Array.isArray(req.body?.lessonIds) ? req.body.lessonIds : [];
    const lessonIds: number[] = Array.from(
      new Set<number>(
        rawLessons
          .map((n) => Number(n))
          .filter((id): id is number => Number.isInteger(id) && isValidLessonId(id))
      )
    ).slice(0, 4);
    const primaryLesson = getLessonById(lessonIds[0] ?? 1) ?? getLessonById(1)!;
    const effectiveLessons = lessonIds.length > 0 ? lessonIds : [primaryLesson.id];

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
    const previousTitles = Array.isArray(req.body?.previousTitles)
      ? req.body.previousTitles
          .filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0)
          .slice(-15)
          .map((t: string) => t.trim().slice(0, 100))
      : [];

    const ai = aiClient ?? getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY in your server environment to enable live AI challenge synthesis.',
      });
      return;
    }

    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) abortController.abort();
    });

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
        abortSignal: abortController.signal,
        verifyExec,
        breaker,
      });

      if (!res.writableEnded && !abortController.signal.aborted) {
        res.json({ challenge });
      }
    } catch (err) {
      if (!res.writableEnded && !abortController.signal.aborted) {
        res.status(502).json({
          error: `Could not synthesize compiler-verified camp round: ${formatGeminiError(err)}`,
        });
      }
    }
  });

  router.post('/api/camp/grade-explanation', tutorLimiter, async (req, res) => {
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
    const requiredConcepts = Array.isArray(req.body?.requiredConcepts)
      ? req.body.requiredConcepts
          .filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0)
          .slice(0, 6)
          .map((c: string) => c.trim().slice(0, 80))
      : [];

    if (!code || !prompt || !learnerAnswer) {
      res.status(400).json({ error: 'Code, prompt, and explanation answer are required.' });
      return;
    }

    const ai = aiClient ?? getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY in your server environment to enable AI explanation grading.',
      });
      return;
    }

    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) abortController.abort();
    });

    try {
      const result = await gradeCampExplanation({
        ai,
        code,
        prompt,
        canonicalRule,
        requiredConcepts,
        learnerAnswer,
        attemptNumber,
        priorAnswer,
        abortSignal: abortController.signal,
        breaker,
      });

      if (!res.writableEnded && !abortController.signal.aborted) {
        res.json(result);
      }
    } catch (err) {
      if (!res.writableEnded && !abortController.signal.aborted) {
        res.status(502).json({
          error: `Explanation grading failed: ${formatGeminiError(err)}`,
        });
      }
    }
  });

  return router;
}
