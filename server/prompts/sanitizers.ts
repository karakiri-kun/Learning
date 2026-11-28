import { DEFAULT_CURRICULUM_RULES, DEFAULT_LESSONS } from '../../src/data/curriculum.ts';
import {
  sanitizeLessonIdList,
  TOTAL_LESSONS,
  TOTAL_MINI_TASKS,
} from '../../src/data/lessonRegistry.ts';
import { sanitizeUntrustedRuleText } from '../../src/utils/specGuard.ts';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  CurriculumRules,
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  LearnerProgressContext,
  TaskSpecCheck,
} from '../../src/types/workbench.ts';

const VALID_DIFFICULTIES = new Set<DrillDifficulty>(['standard', 'edge-case', 'spec-deep-dive']);
const VALID_SKILLS = new Set<DrillSkillFocus>([
  'auto',
  'mutability-shadowing',
  'numeric-overflow-casts',
  'unicode-scalars',
  'tuple-shape-unit',
  'array-types-bounds',
  'operators-precedence-logic',
  'ieee754-formats-bits',
  'compound-nesting',
]);

export interface QuirkHistoryTurn {
  question: string;
  answer: string;
}

export function sanitizeRules(input: unknown): CurriculumRules {
  if (!input || typeof input !== 'object') {
    return DEFAULT_CURRICULUM_RULES;
  }
  const obj = input as Record<string, unknown>;
  const allowedSyntax =
    Array.isArray(obj.allowedSyntax) && obj.allowedSyntax.every((x) => typeof x === 'string')
      ? obj.allowedSyntax
          .slice(0, 40)
          .map((s) => sanitizeUntrustedRuleText(s, 300))
          .filter(Boolean)
      : DEFAULT_CURRICULUM_RULES.allowedSyntax;

  const forbiddenConcepts =
    Array.isArray(obj.forbiddenConcepts) &&
    obj.forbiddenConcepts.every((x) => typeof x === 'string')
      ? obj.forbiddenConcepts
          .slice(0, 40)
          .map((s) => sanitizeUntrustedRuleText(s, 300))
          .filter(Boolean)
      : DEFAULT_CURRICULUM_RULES.forbiddenConcepts;

  const lessonNotes: Record<number, string> = { ...DEFAULT_CURRICULUM_RULES.lessonNotes };
  if (obj.lessonNotes && typeof obj.lessonNotes === 'object') {
    const rawNotes = obj.lessonNotes as Record<string, unknown>;
    for (const lesson of DEFAULT_LESSONS) {
      const id = lesson.id;
      if (typeof rawNotes[String(id)] === 'string') {
        lessonNotes[id] = sanitizeUntrustedRuleText(rawNotes[String(id)] as string, 1000);
      }
    }
  }

  return {
    version: 1,
    allowedSyntax: allowedSyntax.length > 0 ? allowedSyntax : DEFAULT_CURRICULUM_RULES.allowedSyntax,
    forbiddenConcepts:
      forbiddenConcepts.length > 0 ? forbiddenConcepts : DEFAULT_CURRICULUM_RULES.forbiddenConcepts,
    lessonNotes,
  };
}

export function sanitizeDrillConfig(input: unknown, fallbackLessonId: number): DrillConfig {
  const defaultConfig: DrillConfig = {
    lessonIds: sanitizeLessonIdList([fallbackLessonId], fallbackLessonId),
    difficulty: 'standard',
    skillFocus: 'auto',
  };
  if (!input || typeof input !== 'object') return defaultConfig;
  const obj = input as Record<string, unknown>;

  const lessonIds = sanitizeLessonIdList(obj.lessonIds, fallbackLessonId);

  const difficulty = VALID_DIFFICULTIES.has(obj.difficulty as DrillDifficulty)
    ? (obj.difficulty as DrillDifficulty)
    : 'standard';
  const skillFocus = VALID_SKILLS.has(obj.skillFocus as DrillSkillFocus)
    ? (obj.skillFocus as DrillSkillFocus)
    : 'auto';
  const targetMisconception =
    typeof obj.targetMisconception === 'string' && obj.targetMisconception.trim()
      ? sanitizeUntrustedRuleText(obj.targetMisconception, 280)
      : undefined;

  return {
    lessonIds,
    difficulty,
    skillFocus,
    ...(targetMisconception ? { targetMisconception } : {}),
  };
}

export function sanitizeActiveDrill(input: unknown): ActiveDrillContext | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  const mode = obj.mode === 'scratch-challenge' || obj.mode === 'fix-bug' ? obj.mode : null;
  const title = typeof obj.title === 'string' ? sanitizeUntrustedRuleText(obj.title, 180) : '';
  const explanation =
    typeof obj.explanation === 'string' ? sanitizeUntrustedRuleText(obj.explanation, 2000) : '';
  if (!mode || !title || !explanation) return null;

  const requirements = Array.isArray(obj.requirements)
    ? obj.requirements
        .filter((r): r is string => typeof r === 'string')
        .map((r) => sanitizeUntrustedRuleText(r, 240))
        .filter(Boolean)
        .slice(0, 6)
    : undefined;

  const starterCode =
    typeof obj.starterCode === 'string' && obj.starterCode.trim()
      ? obj.starterCode.slice(0, 4000)
      : undefined;

  return {
    mode,
    title,
    explanation,
    ...(requirements && requirements.length > 0 ? { requirements } : {}),
    ...(starterCode ? { starterCode } : {}),
  };
}

export function sanitizeLearnerProgress(input: unknown): LearnerProgressContext {
  if (!input || typeof input !== 'object') {
    return { completedTaskCount: 0, completedLessonCount: 0, previousDrillCount: 0 };
  }
  const obj = input as Record<string, unknown>;
  const clamp = (v: unknown, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;
  const filterSkills = (rawList: unknown, maxItems: number) =>
    Array.isArray(rawList)
      ? [
          ...new Set(
            rawList.filter(
              (s): s is Exclude<DrillSkillFocus, 'auto'> =>
                typeof s === 'string' && s !== 'auto' && VALID_SKILLS.has(s as DrillSkillFocus)
            )
          ),
        ].slice(0, maxItems)
      : [];

  const weakSkills = filterSkills(obj.weakSkills, 3);
  const strongSkills = filterSkills(obj.strongSkills, 4);

  const skillScores: Record<string, number> = {};
  if (obj.skillScores && typeof obj.skillScores === 'object' && !Array.isArray(obj.skillScores)) {
    for (const [k, v] of Object.entries(obj.skillScores as Record<string, unknown>)) {
      if (
        k !== 'auto' &&
        VALID_SKILLS.has(k as DrillSkillFocus) &&
        typeof v === 'number' &&
        Number.isFinite(v)
      ) {
        skillScores[k] = Math.max(0, Math.min(100, Math.round(v)));
      }
    }
  }

  const predictAccuracyPct =
    typeof obj.predictAccuracyPct === 'number' && Number.isFinite(obj.predictAccuracyPct)
      ? Math.max(0, Math.min(100, Math.round(obj.predictAccuracyPct)))
      : null;
  const predictTotalAnswered =
    typeof obj.predictTotalAnswered === 'number' && Number.isFinite(obj.predictTotalAnswered)
      ? clamp(obj.predictTotalAnswered, 10_000)
      : undefined;
  const independentTaskCount =
    typeof obj.independentTaskCount === 'number' && Number.isFinite(obj.independentTaskCount)
      ? clamp(obj.independentTaskCount, 100)
      : undefined;
  const hintAssistedTaskCount =
    typeof obj.hintAssistedTaskCount === 'number' && Number.isFinite(obj.hintAssistedTaskCount)
      ? clamp(obj.hintAssistedTaskCount, 100)
      : undefined;

  const recentMissedTakeaways = Array.isArray(obj.recentMissedTakeaways)
    ? obj.recentMissedTakeaways
        .filter((t): t is string => typeof t === 'string')
        .map((t) => sanitizeUntrustedRuleText(t, 240))
        .filter(Boolean)
        .slice(0, 3)
    : [];

  const unverifiedCompletedLessons = Array.isArray(obj.unverifiedCompletedLessons)
    ? sanitizeLessonIdList(obj.unverifiedCompletedLessons, 1).filter((id) =>
        (obj.unverifiedCompletedLessons as unknown[]).includes(id)
      )
    : [];

  return {
    completedTaskCount: clamp(obj.completedTaskCount, Math.max(50, TOTAL_MINI_TASKS)),
    completedLessonCount: clamp(obj.completedLessonCount, Math.max(10, TOTAL_LESSONS)),
    previousDrillCount: clamp(obj.previousDrillCount, 200),
    ...(predictAccuracyPct !== null ? { predictAccuracyPct } : {}),
    ...(predictTotalAnswered !== undefined ? { predictTotalAnswered } : {}),
    ...(independentTaskCount !== undefined ? { independentTaskCount } : {}),
    ...(hintAssistedTaskCount !== undefined ? { hintAssistedTaskCount } : {}),
    ...(weakSkills.length > 0 ? { weakSkills } : {}),
    ...(strongSkills.length > 0 ? { strongSkills } : {}),
    ...(Object.keys(skillScores).length > 0 ? { skillScores } : {}),
    ...(recentMissedTakeaways.length > 0 ? { recentMissedTakeaways } : {}),
    ...(unverifiedCompletedLessons.length > 0 ? { unverifiedCompletedLessons } : {}),
  };
}

export function sanitizeActiveTask(input: unknown): ActiveTaskSpecContext | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? sanitizeUntrustedRuleText(obj.id, 40) : '';
  const stepNumber =
    typeof obj.stepNumber === 'number' && Number.isFinite(obj.stepNumber)
      ? Math.max(1, Math.min(10, Math.floor(obj.stepNumber)))
      : 0;
  const title = typeof obj.title === 'string' ? sanitizeUntrustedRuleText(obj.title, 140) : '';
  const goal = typeof obj.goal === 'string' ? sanitizeUntrustedRuleText(obj.goal, 600) : '';
  const expectedCue =
    typeof obj.expectedCue === 'string' ? sanitizeUntrustedRuleText(obj.expectedCue, 240) : '';
  if (!id || !title || !goal) return null;

  const checks: TaskSpecCheck[] = Array.isArray(obj.checks)
    ? obj.checks
        .slice(0, 8)
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
        .map((c) => ({
          label: typeof c.label === 'string' ? sanitizeUntrustedRuleText(c.label, 180) : '',
          passed: Boolean(c.passed),
          detail: typeof c.detail === 'string' ? sanitizeUntrustedRuleText(c.detail, 180) : undefined,
        }))
        .filter((c) => c.label.length > 0)
    : [];

  return { id, stepNumber: stepNumber || 1, title, goal, expectedCue, checks };
}

export function sanitizeQuirkHistory(input: unknown): QuirkHistoryTurn[] {
  if (!Array.isArray(input)) return [];
  return input
    .slice(-6)
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      question:
        typeof item.question === 'string' ? sanitizeUntrustedRuleText(item.question, 320) : '',
      answer: typeof item.answer === 'string' ? sanitizeUntrustedRuleText(item.answer, 700) : '',
    }))
    .filter((item) => item.question.length > 0 && item.answer.length > 0);
}
