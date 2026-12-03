import { Router } from 'express';
import {
  getMicroSkillsForLesson,
  getProblemBankStats,
  MICRO_SKILL_GRAPH,
  queryProblemBank,
  type ProblemBankDifficulty,
  type ProblemBankModality,
} from '../../shared/problemBank.ts';

export function createProblemBankRouter(): Router {
  const router = Router();

  router.get('/api/problem-bank/stats', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      stats: getProblemBankStats(),
      microSkillCount: MICRO_SKILL_GRAPH.length,
    });
  });

  router.get('/api/problem-bank', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    const rawLessonId = req.query.lessonId ? Number(req.query.lessonId) : undefined;
    const lessonId =
      rawLessonId !== undefined && Number.isInteger(rawLessonId) && rawLessonId >= 1
        ? rawLessonId
        : undefined;

    const rawMaxUnlocked = req.query.maxUnlockedLessonId
      ? Number(req.query.maxUnlockedLessonId)
      : undefined;
    const maxUnlockedLessonId =
      rawMaxUnlocked !== undefined && Number.isInteger(rawMaxUnlocked) && rawMaxUnlocked >= 1
        ? rawMaxUnlocked
        : undefined;

    const microSkillId =
      typeof req.query.microSkillId === 'string' && req.query.microSkillId.trim()
        ? req.query.microSkillId.trim()
        : undefined;

    const modality =
      typeof req.query.modality === 'string' &&
      ['guided-task', 'predict-rustc', 'coding-drill', 'camp-diagnostic'].includes(
        req.query.modality
      )
        ? (req.query.modality as ProblemBankModality)
        : undefined;

    const difficulty =
      typeof req.query.difficulty === 'string' &&
      ['foundation', 'edge-case', 'synthesis'].includes(req.query.difficulty)
        ? (req.query.difficulty as ProblemBankDifficulty)
        : undefined;

    const rawLimit = req.query.limit ? Number(req.query.limit) : undefined;
    const limit =
      rawLimit !== undefined && Number.isInteger(rawLimit) && rawLimit > 0
        ? Math.min(rawLimit, 500)
        : undefined;

    const records = queryProblemBank({
      lessonId,
      maxUnlockedLessonId,
      microSkillId,
      modality,
      difficulty,
      limit,
    });

    const microSkills = MICRO_SKILL_GRAPH.filter((kc) => {
      if (lessonId !== undefined && kc.lessonId !== lessonId) return false;
      if (maxUnlockedLessonId !== undefined && kc.lessonId > maxUnlockedLessonId) return false;
      if (microSkillId !== undefined && kc.id !== microSkillId) return false;
      return true;
    });

    res.json({
      ok: true,
      count: records.length,
      microSkillCount: microSkills.length,
      microSkills,
      records,
      items: records,
    });
  });

  return router;
}
