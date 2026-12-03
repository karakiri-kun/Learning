import {
  DEFAULT_CURRICULUM_RULES,
  DIFFICULTY_META,
  sanitizeLessonIdList,
  SKILL_FOCUS_META,
  TOTAL_LESSONS,
  TOTAL_MINI_TASKS,
} from '../../shared/curriculum.ts';
import {
  MAX_HARNESS_STDOUT_LENGTH,
  normalizeCurriculumRulesFields,
  normalizeStdoutForHarness,
  sanitizeUntrustedRuleText,
  validateRustAssertions,
} from '../../shared/verifiers.ts';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  CurriculumRules,
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  DrillVerificationHarness,
  LearnerProgressContext,
  TaskSpecCheck,
} from '../../shared/types.ts';

const VALID_DIFFICULTIES = new Set<DrillDifficulty>(
  Object.keys(DIFFICULTY_META) as DrillDifficulty[]
);
const VALID_SKILLS = new Set<DrillSkillFocus>(
  Object.keys(SKILL_FOCUS_META) as DrillSkillFocus[]
);

export interface QuirkHistoryTurn {
  question: string;
  answer: string;
}

export function sanitizeRules(input: unknown): CurriculumRules {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return DEFAULT_CURRICULUM_RULES;
  }
  const { allowedSyntax, forbiddenConcepts, lessonNotes } = normalizeCurriculumRulesFields(
    input as Record<string, unknown>,
    { maxItems: 40 }
  );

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
  const microSkillId =
    typeof obj.microSkillId === 'string' && /^kc-l([1-9]|1[0-4])-[1-3]$/.test(obj.microSkillId.trim())
      ? obj.microSkillId.trim()
      : undefined;
  const targetMisconception =
    typeof obj.targetMisconception === 'string' && obj.targetMisconception.trim()
      ? sanitizeUntrustedRuleText(obj.targetMisconception, 280)
      : undefined;

  return {
    lessonIds,
    difficulty,
    skillFocus,
    ...(microSkillId ? { microSkillId } : {}),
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

  let verificationHarness: DrillVerificationHarness | undefined;
  if (
    obj.verificationHarness &&
    typeof obj.verificationHarness === 'object' &&
    !Array.isArray(obj.verificationHarness)
  ) {
    const rawHarness = obj.verificationHarness as Record<string, unknown>;
    const expectedStdout =
      typeof rawHarness.expectedStdout === 'string' && rawHarness.expectedStdout.trim()
        ? normalizeStdoutForHarness(rawHarness.expectedStdout).slice(0, MAX_HARNESS_STDOUT_LENGTH)
        : undefined;
    const validated = Array.isArray(rawHarness.rustAssertions)
      ? validateRustAssertions(rawHarness.rustAssertions)
      : { valid: true, assertions: [] as string[], rejected: [] as string[] };
    const forbidMut = rawHarness.forbidMut === true ? true : undefined;
    const requireExplicitCast = rawHarness.requireExplicitCast === true ? true : undefined;
    const signature =
      typeof rawHarness.signature === 'string' && /^[0-9a-f]{64}$/i.test(rawHarness.signature.trim())
        ? rawHarness.signature.trim().toLowerCase()
        : undefined;

    if (
      validated.valid &&
      (expectedStdout || validated.assertions.length > 0 || forbidMut || requireExplicitCast)
    ) {
      verificationHarness = {
        ...(expectedStdout ? { expectedStdout } : {}),
        ...(validated.assertions.length > 0 ? { rustAssertions: validated.assertions } : {}),
        ...(forbidMut ? { forbidMut: true } : {}),
        ...(requireExplicitCast ? { requireExplicitCast: true } : {}),
        ...(signature ? { signature } : {}),
      };
    }
  }

  return {
    mode,
    title,
    explanation,
    ...(requirements && requirements.length > 0 ? { requirements } : {}),
    ...(starterCode ? { starterCode } : {}),
    ...(verificationHarness ? { verificationHarness } : {}),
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
