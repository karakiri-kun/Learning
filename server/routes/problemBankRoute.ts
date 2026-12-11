import { createHash, randomInt } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import {
  getProblemBankStats,
  MICRO_SKILL_GRAPH,
  PROBLEM_BANK_RECORDS,
  queryProblemBank,
  type ProblemBankDifficulty,
  type ProblemBankModality,
} from '../../shared/problemBank.ts';
import {
  getUnifiedBankSummaryByCourse,
  queryUnifiedProblemBank,
  type ActiveBankCourseId,
  type UnifiedProblemModality,
} from '../../shared/procedural.ts';
import { DEFAULT_LESSONS } from '../../shared/curriculum.ts';
import { recordProceduralSynthesis } from '../ai/telemetry.ts';
import { resolveDynamicRuntimePolicy } from '../runtimeConfig.ts';
import {
  ACTIVE_BANK_COURSES,
  buildMultiCourseStats,
  deriveItemSeed,
  synthesizeDynamicMathItems,
  synthesizeDynamicRustItems,
  type ProceduralTier,
} from './problemBankDynamicHelper.ts';

const ACTIVE_COURSE_SET = new Set<string>(ACTIVE_BANK_COURSES);
const UNIFIED_MODALITY_SET = new Set<UnifiedProblemModality>([
  'guided-task',
  'predict-rustc',
  'coding-drill',
  'camp-diagnostic',
  'math-problem',
  'exam-trap',
]);
const DIFFICULTY_SET = new Set<ProblemBankDifficulty>(['foundation', 'edge-case', 'synthesis']);
const TIER_SET = new Set<ProceduralTier>(['foundation', 'core', 'exam-stretch']);

const CURATED_SUMMARY_AT_BOOT = getUnifiedBankSummaryByCourse();
const TOTAL_CURATED_UNIFIED = Object.values(CURATED_SUMMARY_AT_BOOT).reduce(
  (sum, s) => sum + s.curatedCount,
  0
);

const IMMUTABLE_BANK_ETAG = `W/"pb-${createHash('sha1')
  .update(
    `${MICRO_SKILL_GRAPH.length}:${PROBLEM_BANK_RECORDS.length}:${TOTAL_CURATED_UNIFIED}:${PROBLEM_BANK_RECORDS.map((r) => `${r.id}:${r.microSkillId}`).join('|')}`
  )
  .digest('hex')
  .slice(0, 16)}"`;

const STATIC_CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=600';

export interface ProblemBankRouterOptions {
  dynamicBankLimiter?: RequestHandler;
}

export function createProblemBankRouter(options: ProblemBankRouterOptions = {}): Router {
  const router = Router();
  const dynamicLimiter: RequestHandler =
    options.dynamicBankLimiter ?? ((_req, _res, next) => next());

  router.get('/api/problem-bank/stats', (req, res) => {
    res.setHeader('Cache-Control', STATIC_CACHE_CONTROL);
    res.setHeader('ETag', IMMUTABLE_BANK_ETAG);
    if (req.headers['if-none-match'] === IMMUTABLE_BANK_ETAG) {
      res.status(304).end();
      return;
    }
    const multiCourse = buildMultiCourseStats();
    res.json({
      ok: true,
      stats: getProblemBankStats(),
      microSkillCount: MICRO_SKILL_GRAPH.length,
      ...multiCourse,
    });
  });

  router.get('/api/problem-bank/dynamic', dynamicLimiter, (req, res) => {
    const policy = resolveDynamicRuntimePolicy();
    const rawCourse =
      typeof req.query.courseId === 'string' && req.query.courseId.trim()
        ? req.query.courseId.trim().toLowerCase()
        : 'rust';

    if (!ACTIVE_COURSE_SET.has(rawCourse)) {
      res.status(400).json({
        error: `Invalid courseId "${rawCourse}". Expected one of: ${ACTIVE_BANK_COURSES.join(', ')}.`,
      });
      return;
    }
    const courseId = rawCourse as ActiveBankCourseId;

    const rawCount = req.query.count !== undefined ? Number(req.query.count) : 3;
    if (!Number.isFinite(rawCount) || rawCount < 1) {
      res.status(400).json({ error: 'count must be a positive integer.' });
      return;
    }
    const count = Math.min(policy.dynamicBankMaxCount, Math.max(1, Math.trunc(rawCount)));

    const explicitSeed = req.query.seed !== undefined && String(req.query.seed).trim() !== '';
    let seed: number;
    if (explicitSeed) {
      const parsedSeed = Number(req.query.seed);
      if (!Number.isInteger(parsedSeed) || parsedSeed < 1 || parsedSeed > 999_999_999) {
        res.status(400).json({ error: 'seed must be an integer between 1 and 999999999.' });
        return;
      }
      seed = parsedSeed;
    } else {
      seed = randomInt(1, 999_999);
    }

    const rawTier =
      typeof req.query.tier === 'string' && TIER_SET.has(req.query.tier as ProceduralTier)
        ? (req.query.tier as ProceduralTier)
        : 'core';

    const rawModality =
      typeof req.query.modality === 'string' &&
      ['auto', 'predict', 'drill', 'fix-bug', 'trace', 'problem'].includes(req.query.modality)
        ? req.query.modality
        : 'auto';

    const rawLessonId = req.query.lessonId !== undefined ? Number(req.query.lessonId) : undefined;
    const lessonId =
      rawLessonId !== undefined &&
      Number.isInteger(rawLessonId) &&
      rawLessonId >= 1 &&
      rawLessonId <= DEFAULT_LESSONS.length
        ? rawLessonId
        : undefined;

    const moduleId =
      typeof req.query.moduleId === 'string' && /^[a-z]+-m\d{1,2}$/i.test(req.query.moduleId.trim())
        ? req.query.moduleId.trim().toLowerCase()
        : undefined;

    if (explicitSeed) {
      const etag = `W/"dyn-${createHash('sha1')
        .update(`${courseId}|${seed}|${count}|${rawTier}|${rawModality}|${lessonId ?? ''}|${moduleId ?? ''}`)
        .digest('hex')
        .slice(0, 16)}"`;
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
      res.setHeader('ETag', etag);
      if (req.headers['if-none-match'] === etag) {
        res.status(304).end();
        return;
      }
    } else {
      res.setHeader('Cache-Control', 'no-store');
    }

    const items =
      courseId === 'rust'
        ? synthesizeDynamicRustItems({ seed, count, lessonId, modality: rawModality })
        : synthesizeDynamicMathItems({ courseId, seed, count, moduleId, tier: rawTier });

    recordProceduralSynthesis('bank');

    res.json({
      ok: true,
      dynamic: true,
      courseId,
      seed,
      nextSeed: deriveItemSeed(seed, count + 7),
      tier: rawTier,
      count: items.length,
      items,
    });
  });

  router.get('/api/problem-bank', (req, res) => {
    res.setHeader('Cache-Control', STATIC_CACHE_CONTROL);
    res.setHeader('ETag', IMMUTABLE_BANK_ETAG);
    if (req.headers['if-none-match'] === IMMUTABLE_BANK_ETAG) {
      res.status(304).end();
      return;
    }

    const rawCourseId =
      typeof req.query.courseId === 'string' && req.query.courseId.trim()
        ? req.query.courseId.trim().toLowerCase()
        : undefined;

    const rawLimit = req.query.limit ? Number(req.query.limit) : undefined;
    const limit =
      rawLimit !== undefined && Number.isInteger(rawLimit) && rawLimit > 0
        ? Math.min(rawLimit, 500)
        : undefined;

    const difficulty =
      typeof req.query.difficulty === 'string' &&
      DIFFICULTY_SET.has(req.query.difficulty as ProblemBankDifficulty)
        ? (req.query.difficulty as ProblemBankDifficulty)
        : undefined;

    // Multi-course unified query mode when courseId is explicitly specified for a non-rust course or 'all'
    if (rawCourseId && rawCourseId !== 'rust') {
      if (rawCourseId !== 'all' && !ACTIVE_COURSE_SET.has(rawCourseId)) {
        res.status(400).json({
          error: `Invalid courseId "${rawCourseId}". Expected one of: all, ${ACTIVE_BANK_COURSES.join(', ')}.`,
        });
        return;
      }

      const unitId =
        typeof req.query.unitId === 'string' && req.query.unitId.trim()
          ? req.query.unitId.trim().slice(0, 64)
          : undefined;
      const modality =
        typeof req.query.modality === 'string' &&
        UNIFIED_MODALITY_SET.has(req.query.modality as UnifiedProblemModality)
          ? (req.query.modality as UnifiedProblemModality)
          : undefined;
      const search =
        typeof req.query.search === 'string' && req.query.search.trim()
          ? req.query.search.trim().slice(0, 120)
          : undefined;

      const targetCourses: readonly ActiveBankCourseId[] =
        rawCourseId === 'all' ? ACTIVE_BANK_COURSES : [rawCourseId as ActiveBankCourseId];
      const records = targetCourses.flatMap((cid) =>
        queryUnifiedProblemBank({
          courseId: cid,
          unitId,
          modality,
          difficulty,
          search,
        })
      );
      const bounded = limit !== undefined ? records.slice(0, limit) : records;
      res.json({
        ok: true,
        courseId: rawCourseId,
        count: bounded.length,
        records: bounded,
      });
      return;
    }

    // Default Rust problem bank query (100% backward-compatible schema)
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
      courseId: 'rust',
      count: records.length,
      microSkillCount: microSkills.length,
      microSkills,
      records,
    });
  });

  return router;
}
