import type { Request, Response } from 'express';
import { formatValidLessonRange, getLessonById } from '../../shared/curriculum.ts';
import { simpleHash } from '../../shared/verifiers.ts';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  CurriculumRules,
  DrillConfig,
  LearnerProgressContext,
  LessonSpec,
  TutorMode,
} from '../../shared/types.ts';
import {
  sanitizeActiveDrill,
  sanitizeActiveTask,
  sanitizeDrillConfig,
  sanitizeLearnerProgress,
  sanitizeQuirkHistory,
  sanitizeRules,
  type QuirkHistoryTurn,
} from '../prompts/sanitizers.ts';
import { sanitizeStringList } from './routeHelpers.ts';

export interface ParsedTutorRequestContext {
  mode: TutorMode;
  lesson: LessonSpec;
  code: string;
  compilerStderr: string;
  compilerStdout: string;
  compiledCleanly: boolean | undefined;
  needsCompile: boolean;
  userQuestion: string;
  activeDrill: ActiveDrillContext | null;
  activeTask: ActiveTaskSpecContext | null;
  quirkHistory: QuirkHistoryTurn[];
  rules: CurriculumRules;
  rulesHash: string;
  learnerProgress: LearnerProgressContext | undefined;
  drillConfig: DrillConfig;
  previousDrillTitles: string[];
  weakErrorCodes: string[];
}

/**
 * Shared request context parser for `/api/tutor/stream` and `/api/tutor`.
 * Centralizes lesson lookup, string clamping, and sanitizer calls in one seam.
 */
export function parseSharedTutorRequestContext(
  req: Request,
  res: Response,
  options: {
    maxCodeLength: number;
    allowedModes: ReadonlySet<TutorMode>;
    invalidModeMessage: string;
  }
): ParsedTutorRequestContext | null {
  const mode = req.body?.mode as TutorMode;
  if (!options.allowedModes.has(mode)) {
    res.status(400).json({ error: options.invalidModeMessage });
    return null;
  }

  const lessonId = Number(req.body?.lessonId);
  const lesson = getLessonById(lessonId);
  if (!lesson) {
    res.status(400).json({ error: `Invalid lessonId (must be ${formatValidLessonRange()}).` });
    return null;
  }

  const userQuestion =
    typeof req.body?.userQuestion === 'string' ? req.body.userQuestion.trim().slice(0, 600) : '';
  if (mode === 'ask-quirk' && userQuestion.length < 2) {
    res.status(400).json({ error: 'Please enter a question about a Rust quirk or behavior.' });
    return null;
  }

  const code =
    typeof req.body?.code === 'string' ? req.body.code.slice(0, options.maxCodeLength) : '';
  const compilerStderr =
    typeof req.body?.compilerStderr === 'string' ? req.body.compilerStderr.slice(0, 12_000) : '';
  const compilerStdout =
    typeof req.body?.compilerStdout === 'string' ? req.body.compilerStdout.slice(0, 4_000) : '';
  const compiledCleanly: boolean | undefined =
    typeof req.body?.compiledCleanly === 'boolean' ? req.body.compiledCleanly : undefined;
  const needsCompile = Boolean(req.body?.needsCompile);

  const activeDrill = sanitizeActiveDrill(req.body?.activeDrill);
  const activeTask = sanitizeActiveTask(req.body?.activeTask);
  const quirkHistory = sanitizeQuirkHistory(req.body?.quirkHistory);
  const rules = sanitizeRules(req.body?.rules);
  const rulesHash = simpleHash(JSON.stringify(rules));
  const learnerProgress = sanitizeLearnerProgress(req.body?.learnerProgress);
  const drillConfig = sanitizeDrillConfig(req.body?.drillConfig, lesson.id);

  const previousDrillTitles = sanitizeStringList(req.body?.previousDrillTitles, {
    maxItems: 10,
    maxLength: 120,
    sliceFromEnd: true,
  });
  const weakErrorCodes = sanitizeStringList(req.body?.weakErrorCodes, {
    maxItems: 4,
    maxLength: 24,
  });

  return {
    mode,
    lesson,
    code,
    compilerStderr,
    compilerStdout,
    compiledCleanly,
    needsCompile,
    userQuestion,
    activeDrill,
    activeTask,
    quirkHistory,
    rules,
    rulesHash,
    learnerProgress,
    drillConfig,
    previousDrillTitles,
    weakErrorCodes,
  };
}
