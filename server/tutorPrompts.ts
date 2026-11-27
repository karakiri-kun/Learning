import { DEFAULT_CURRICULUM_RULES, DEFAULT_LESSONS } from '../src/data/curriculum.ts';
import {
  sanitizeLessonIdList,
  TOTAL_LESSONS,
  TOTAL_MINI_TASKS,
} from '../src/data/lessonRegistry.ts';
import { getQuickErrorCard } from '../src/data/rustcQuickCards.ts';
import { compactRustcStderr, parseRustcStderr } from '../src/utils/rustcParser.ts';
import {
  buildSpecLockedSystemPrompt,
  detectForbiddenRustConcepts,
  isContextDependentQuirk,
  sanitizeCodeForPromptFence,
  sanitizeUntrustedRuleText,
} from '../src/utils/specGuard.ts';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  CurriculumRules,
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  LearnerProgressContext,
  LessonSpec,
  TaskSpecCheck,
  TutorMode,
  TutorResponse,
} from '../src/types/workbench.ts';

export { buildSpecLockedSystemPrompt };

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

const VALID_DIFFICULTIES = new Set<DrillDifficulty>(['standard', 'edge-case', 'spec-deep-dive']);
const VALID_SKILLS = new Set<DrillSkillFocus>([
  'auto',
  'mutability-shadowing',
  'numeric-overflow-casts',
  'unicode-scalars',
  'tuple-shape-unit',
  'array-types-bounds',
  'operators-precedence-logic',
  'compound-nesting',
]);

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

export interface QuirkHistoryTurn {
  question: string;
  answer: string;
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

/**
 * Lightweight cross-lesson Rust Reference retrieval for `ask-quirk`:
 * if a learner on Lesson 1 asks about tuples, arrays, char, integers, casts, or operators, pull up to 3
 * relevant spec facts from other lessons without bloating every prompt statically.
 */
export function findCrossLessonReferenceNotes(
  activeLessonId: number,
  question: string
): string[] {
  const q = question.toLowerCase();
  const matchedNotes: string[] = [];

  for (const other of DEFAULT_LESSONS) {
    if (other.id === activeLessonId) continue;
    if (!other.crossLessonKeywords.test(q)) continue;
    for (const note of other.referenceNotes.slice(0, 2)) {
      matchedNotes.push(`[Lesson ${other.id} · ${other.sections.join(', ')}] ${note}`);
      if (matchedNotes.length >= 3) return matchedNotes;
    }
  }
  return matchedNotes;
}

const SCRATCH_THEMES = [
  'smart thermostat control',
  'arcade cabinet scoreboard',
  'rocket launch pre-flight checks',
  'automated greenhouse sensor',
  'vending machine slot state',
  'subway turnstile gate',
  'retro pixel tile map',
  'coffee roaster timer',
  'battery pack monitor',
  'library book kiosk',
  'warehouse conveyor sorter',
  'weather buoy telemetry',
];

const BUG_ANGLES_BY_LESSON: Record<number, string[]> = {
  1: [
    'mutability lock (forgetting let mut) combined with boolean logic (!, &&, ||)',
    'assigning an integer (1 or 0) to a bool variable and flipping a flag',
    'wrong type annotation or trying to invert a number instead of a bool',
    'combining multiple bool flags where one variable needs mutability and another has a type mismatch',
  ],
  2: [
    'overflowing a u8/i8 literal (e.g. 300u8 or -1u8) or mismatched signed vs unsigned addition',
    'mixing integer and floating-point types (i32 + f64) without matching types',
    'using a negative literal on an unsigned type or overflowing i8 (-128..=127)',
    'mismatched literal suffixes (u16 vs u32) and underscore/hex/binary literal typos',
  ],
  3: [
    'using double quotes instead of single quotes for a char literal',
    'putting two characters inside a single-quoted char literal or assigning a u8 byte to a char',
    'confusing char (4-byte Unicode scalar) with u32 or an invalid Unicode escape',
  ],
  4: [
    'wrong tuple field index (out of range like .3 on a 3-tuple) or type mismatch in a tuple element',
    'destructuring a tuple with the wrong number of variables or forgetting mut before updating a tuple element',
    'mixing up the unit type () with a 1-tuple (x,) or swapping element types in a tuple annotation',
  ],
  5: [
    'mixing different element types inside a homogeneous [T; N] array',
    'array length annotation mismatch (e.g. [i32; 3] given 4 elements) or out-of-bounds index',
    'forgetting let mut before updating an array element or wrong repeat syntax [val; N]',
  ],
  6: [
    'casting a u16 or u32 directly as char (E0604: only u8 can be cast as char) or casting an integer as bool (E0054: cannot cast as bool)',
    'adding or assigning two different numeric types (e.g. u8 + u16 or i32 + f64) where an explicit as cast is missing or casts to the wrong target type',
    'casting a result to the wrong width/sign than the annotated variable type expects (e.g. let total: u16 = (a as u32) + (b as u32))',
  ],
  7: [
    'comparing mismatched integer or float types (e.g. u8 < u16 or i32 == f64) without an explicit as cast or matching types',
    'using assignment = instead of equality == or comparing incompatible tuple/array element types',
    'writing a chained comparison (e.g. 10 < x < 20) where a < b already produces a bool',
  ],
  8: [
    'joining a chained comparison (e.g. 10 < x < 20) without && or passing an integer to && / || / ! instead of a bool',
    'relying on wrong operator precedence between && and || without parentheses or applying ! to an integer when a boolean negation !(a < b) was intended',
    'assigning or combining booleans with mismatched types in a compound && / || / ^ expression',
  ],
};

const SKILL_FOCUS_INSTRUCTIONS: Record<Exclude<DrillSkillFocus, 'auto'>, string> = {
  'mutability-shadowing':
    'Focus specifically on let vs let mut, shadowing across types, or copy-on-destructure immutability rules.',
  'numeric-overflow-casts':
    'Focus specifically on integer/float bit-width limits, mixed-width strictness, negative unsigned literals, or explicit `as` casts (§8.2.15).',
  'unicode-scalars':
    'Focus specifically on 4-byte Unicode scalar char rules, single vs double quotes, surrogate rejection, or `u8 as char` / `char as u32`.',
  'tuple-shape-unit':
    'Focus specifically on tuple arity, 1-tuple trailing comma `(x,)`, unit `()`, nested tuple indexing `(t.0).1`, or tuple destructuring.',
  'array-types-bounds':
    'Focus specifically on fixed-size `[T; N]` type identity, repeat `[val; N]` vs literal syntax, homogeneous elements, or `usize` indexing & bounds.',
  'operators-precedence-logic':
    'Focus specifically on comparison operators (`==`, `!=`, `<`, `>`, `<=`, `>=`, §8.2.8), chained-comparison prohibition (`a < b && b < c`), logical precedence (`!` > `&&` > `||`, §8.2.9), or boolean XOR (`^`).',
  'compound-nesting':
    'Combine multiple lessons into a nested compound structure (e.g. an array of tuples `[(u16, char, bool); N]` or nested tuples with booleans, numbers, and chars).',
};

const DIFFICULTY_INSTRUCTIONS: Record<DrillDifficulty, string> = {
  standard: 'Difficulty: Standard — clean, clear Rust Reference mechanics with concrete verifiable outcomes.',
  'edge-case':
    'Difficulty: Tricky Edge Case — design a non-trivial corner case where intuition from Python/JS/C fails (e.g., 1-tuple comma, shadowing type changes, usize indexing, integer width mismatch, char scalar bounds, chained comparisons, logical precedence).',
  'spec-deep-dive':
    'Difficulty: Spec Deep-Dive — demand precise mastery of multiple Rust Reference guarantees working together (e.g. compound nesting, destructuring copies vs mutation, compile-time vs runtime guarantees, lexicographical ordering) while staying 100% inside allowed beginner syntax.',
};

function describeSelectedLessons(lessonIds: number[]): {
  isMulti: boolean;
  label: string;
  sections: string[];
} {
  const matched = DEFAULT_LESSONS.filter((l) => lessonIds.includes(l.id));
  const list = matched.length > 0 ? matched : [DEFAULT_LESSONS[0]];
  const sections = [...new Set(list.flatMap((l) => l.sections))];
  return {
    isMulti: list.length > 1,
    label: list.map((l) => `Lesson ${l.id} (${l.shortLabel}: ${l.sections.join(', ')})`).join(' + '),
    sections,
  };
}

export function buildTutorUserPrompt(params: {
  mode: TutorMode;
  lesson: LessonSpec;
  code: string;
  compilerStderr: string;
  compilerStdout: string;
  previousDrillTitles: string[];
  weakErrorCodes: string[];
  activeDrill: ActiveDrillContext | null;
  activeTask?: ActiveTaskSpecContext | null;
  drillPreChecks?: TaskSpecCheck[];
  drillConfig?: DrillConfig;
  userQuestion?: string;
  quirkHistory?: QuirkHistoryTurn[];
  learnerProgress?: LearnerProgressContext;
}): string {
  const {
    mode,
    lesson,
    code,
    compilerStderr,
    compilerStdout,
    previousDrillTitles,
    weakErrorCodes,
    activeDrill,
    activeTask = null,
    drillPreChecks = [],
    drillConfig,
    userQuestion = '',
    quirkHistory = [],
    learnerProgress,
  } = params;

  const effectiveConfig: DrillConfig = drillConfig ?? {
    lessonIds: [lesson.id],
    difficulty: 'standard',
    skillFocus: 'auto',
  };
  const topicScope = describeSelectedLessons(effectiveConfig.lessonIds);

  const userViolations = detectForbiddenRustConcepts(code);
  const compactStderr = compactRustcStderr(compilerStderr);
  const safeCode = sanitizeCodeForPromptFence(code, 8000);
  const parts: string[] = [];

  const totalPriorActivity =
    (learnerProgress?.completedTaskCount ?? 0) +
    (learnerProgress?.completedLessonCount ?? 0) +
    (learnerProgress?.previousDrillCount ?? 0) +
    previousDrillTitles.length;

  const progressContextLine =
    totalPriorActivity > 0 || lesson.id > 1
      ? `Learner progress: Lesson ${lesson.id}/${DEFAULT_LESSONS.length} (${learnerProgress?.completedTaskCount ?? 0} tasks, ${learnerProgress?.completedLessonCount ?? 0} lessons, ${learnerProgress?.previousDrillCount ?? 0} drills done). NEVER call this their "first" challenge, bug, or debugging exercise.`
      : 'Frame neutrally as hands-on practice without saying "your very first bug/challenge".';

  const seenPrevLower = new Set<string>();
  const uniquePrevTitles: string[] = [];
  for (const t of previousDrillTitles) {
    const trimmed = t.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seenPrevLower.has(lower)) continue;
    seenPrevLower.add(lower);
    uniquePrevTitles.push(trimmed);
  }
  const cappedPrevTitles = uniquePrevTitles.slice(mode === 'predict-quiz' ? -16 : -10);
  const weakSkills = learnerProgress?.weakSkills ?? [];
  const strongSkills = learnerProgress?.strongSkills ?? [];
  const skillScores = learnerProgress?.skillScores ?? {};
  const recentMissedTakeaways = learnerProgress?.recentMissedTakeaways ?? [];
  const adaptiveSkillLine =
    effectiveConfig.skillFocus === 'auto' && weakSkills.length > 0
      ? `Adaptive Mastery skill target: prioritize ${weakSkills.map((s) => `${s} (${SKILL_FOCUS_INSTRUCTIONS[s]})`).join(' or ')} if compatible with the selected lessons.`
      : '';

  const masteryCalibrationLines: string[] = [];
  if (
    effectiveConfig.targetMisconception ||
    recentMissedTakeaways.length > 0 ||
    Object.keys(skillScores).length > 0 ||
    weakErrorCodes.length > 0 ||
    typeof learnerProgress?.predictAccuracyPct === 'number'
  ) {
    masteryCalibrationLines.push('MASTERY & UNDERSTANDING CALIBRATION PROFILE:');
    if (typeof learnerProgress?.predictAccuracyPct === 'number') {
      masteryCalibrationLines.push(
        `- Predict rustc accuracy: ${learnerProgress.predictAccuracyPct}% across ${learnerProgress.predictTotalAnswered ?? 0} attempts (independent tasks: ${learnerProgress.independentTaskCount ?? 0}, hint-assisted: ${learnerProgress.hintAssistedTaskCount ?? 0}).`
      );
    }
    const scoreEntries = Object.entries(skillScores);
    if (scoreEntries.length > 0) {
      masteryCalibrationLines.push(
        `- Rolling skill mastery scores: ${scoreEntries.map(([k, v]) => `${k}=${v}%`).join(', ')}.`
      );
    }
    if (strongSkills.length > 0) {
      masteryCalibrationLines.push(
        `- Already strong skills (${strongSkills.join(', ')}): skip trivial warm-up definitions on these and combine them with subtler edge cases.`
      );
    }
    if (weakErrorCodes.length > 0) {
      masteryCalibrationLines.push(
        `- Recent rustc compiler diagnostics encountered by learner: ${weakErrorCodes.join(', ')}.`
      );
    }
    const activeMisconception =
      effectiveConfig.targetMisconception || recentMissedTakeaways[0] || '';
    if (activeMisconception) {
      masteryCalibrationLines.push(
        `- TARGET MISCONCEPTION / MISSED PRINCIPLE: "${activeMisconception}"`,
        '- ISOMORPHIC TRANSFER DIRECTIVE: Dynamically construct an isomorphic transfer problem that probes this exact underlying Rust Reference rule using a FRESH scenario, fresh identifiers, and a non-obvious surface form so the learner proves genuine understanding rather than rote recall.'
      );
    }
  }

  if (mode === 'explain-error') {
    parts.push(
      'Explain the rustc diagnostic below for a Rust beginner.',
      'Cite the Rust Reference section, reference the learner\'s variable names/lines, and give 2-3 hints WITHOUT revealing the exact fixed line.',
      progressContextLine,
      '',
      'CODE:',
      '```rust',
      safeCode,
      '```',
      '',
      'RUSTC DIAGNOSTIC:',
      compactStderr || '(No stderr provided)'
    );
  } else if (mode === 'scratch-challenge') {
    const randomTheme = SCRATCH_THEMES[Math.floor(Math.random() * SCRATCH_THEMES.length)];
    parts.push(
      topicScope.isMulti
        ? `Create a fresh CROSS-LESSON Write-from-Scratch synthesis challenge combining: ${topicScope.label}.`
        : `Create a fresh Write-from-Scratch challenge for Lesson ${lesson.id}: ${lesson.title} (${lesson.sections.join(', ')}).`,
      `Scenario inspiration: "${randomTheme}" with fresh variable names.`,
      DIFFICULTY_INSTRUCTIONS[effectiveConfig.difficulty],
      ...(effectiveConfig.skillFocus !== 'auto'
        ? [`Targeted Rust property: ${SKILL_FOCUS_INSTRUCTIONS[effectiveConfig.skillFocus]}`]
        : adaptiveSkillLine
          ? [adaptiveSkillLine]
          : []),
      ...(topicScope.isMulti
        ? [
            'MULTI-LESSON REQUIREMENT: The learner MUST genuinely combine types from EVERY selected lesson in one cohesive program (e.g. tuple inside an array, boolean checks over numeric/char fields, explicit destructuring and mutation) while using ZERO forbidden concepts.',
          ]
        : []),
      progressContextLine,
      ...masteryCalibrationLines,
      ...(weakErrorCodes.length > 0 && effectiveConfig.skillFocus === 'auto'
        ? [`Adaptive focus: reinforce confidence around ${weakErrorCodes.join(', ')}.`]
        : []),
      ...(cappedPrevTitles.length > 0
        ? [`Do NOT repeat any prior drill: ${cappedPrevTitles.join(' | ')}.`]
        : []),
      'Populate `requirements` with 3-4 concrete, testable specification items (exact types/operations/expected printed values) so the learner\'s solution can be verified item-by-item.',
      'Return clear requirements, 2-3 hints, and minimal multi-line starterCode (valid compiling fn main() with // TODO comments, 4-space indent, no solution).'
    );
  } else if (mode === 'fix-bug') {
    const angles = BUG_ANGLES_BY_LESSON[lesson.id] ?? ['a realistic type or mutability mistake'];
    const chosenAngle = angles[Math.floor(Math.random() * angles.length)];
    parts.push(
      topicScope.isMulti
        ? `Create a fresh CROSS-LESSON Fix-the-Type-Error bug drill combining: ${topicScope.label}.`
        : `Create a fresh Fix-the-Type-Error bug drill for Lesson ${lesson.id}: ${lesson.title} (${lesson.sections.join(', ')}).`,
      effectiveConfig.skillFocus !== 'auto'
        ? `Targeted Rust property: ${SKILL_FOCUS_INSTRUCTIONS[effectiveConfig.skillFocus]}`
        : adaptiveSkillLine || `Target bug angle: ${chosenAngle}. Use fresh variable names.`,
      DIFFICULTY_INSTRUCTIONS[effectiveConfig.difficulty],
      ...(topicScope.isMulti
        ? [
            'MULTI-LESSON REQUIREMENT: The buggy snippet MUST combine constructs from the selected lessons so the learner spots an authentic cross-type interaction bug.',
          ]
        : []),
      progressContextLine,
      ...masteryCalibrationLines,
      ...(weakErrorCodes.length > 0 && effectiveConfig.skillFocus === 'auto'
        ? [`Adaptive focus: target ${weakErrorCodes.join(', ')} if it fits the selected topics.`]
        : []),
      ...(cappedPrevTitles.length > 0
        ? [`Do NOT repeat any prior drill: ${cappedPrevTitles.join(' | ')}.`]
        : []),
      'Populate `requirements` with 2-3 concrete, testable fix criteria (e.g., fix the type/mutability mismatch without deleting the variable, preserve the intended calculation/logic, and print the expected output).',
      'starterCode MUST be balanced multi-line Rust inside fn main() that fails to compile in rustc with a real type, literal, mutability, or bounds error.',
      'Do NOT give away the exact fixed line; provide 2 guiding hints.'
    );
  } else if (mode === 'predict-quiz') {
    parts.push(
      `Create ONE non-trivial "Predict rustc" multiple-choice mastery quiz covering: ${topicScope.label}.`,
      DIFFICULTY_INSTRUCTIONS[effectiveConfig.difficulty],
      ...(effectiveConfig.skillFocus !== 'auto'
        ? [`Targeted Rust property: ${SKILL_FOCUS_INSTRUCTIONS[effectiveConfig.skillFocus]}`]
        : [
            adaptiveSkillLine ||
              'Target a subtle, non-trivial property derived strictly from Rust Reference Ch. 8 & 10 premises (e.g. shadowing type changes, 1-tuple trailing comma, bool/char `as` casts, debug arithmetic overflow vs literal overflow, copy-on-destructure, `[T; N]` static length, `usize` indexing, chained-comparison prohibition, logical precedence `!` > `&&` > `||`, lexicographical ordering).',
          ]),
      progressContextLine,
      ...masteryCalibrationLines,
      ...(cappedPrevTitles.length > 0
        ? [`Do NOT repeat any prior quiz title: ${cappedPrevTitles.join(' | ')}.`]
        : []),
      'STRICT SYNTAX RULES: The Rust snippet MUST be a short 4-8 line `fn main() { ... }` (keep each line <= 54 chars so it never wraps awkwardly) using ONLY bool, numeric primitives, char, tuples, arrays, let/let mut, arithmetic/comparisons, `as` casts, and println!. ZERO &str variables, ZERO String, ZERO Vec, ZERO loops, ZERO custom functions, ZERO generics.',
      'CRITICAL: Your snippet WILL be compiled and executed on the real `rustc` compiler (debug mode). Make sure `expectedOutcome` ("compiles", "compile-error", or "runtime-panic") and the correct choice EXACTLY match real rustc behavior, and provide 4 distinct, plausible choices (ids "a", "b", "c", "d").'
    );
  } else if (mode === 'ask-quirk') {
    const cleanQuestion = sanitizeUntrustedRuleText(userQuestion, 600);
    const needsEditorContext = isContextDependentQuirk(cleanQuestion);
    const crossLessonNotes = findCrossLessonReferenceNotes(lesson.id, cleanQuestion);
    parts.push(
      `Answer the learner's Rust question for Lesson ${lesson.id}: ${lesson.title} (${lesson.sections.join(', ')}).`,
      progressContextLine,
      'Explain the underlying "why" in plain beginner English, cite exact Rust Reference sections, and keep any code examples inside approved syntax.',
      ...(crossLessonNotes.length > 0
        ? ['', 'RELEVANT CROSS-LESSON RUST REFERENCE NOTES:', ...crossLessonNotes]
        : []),
      ...(needsEditorContext && activeTask
        ? [`Current Practice Step ${activeTask.stepNumber} (${activeTask.title}): ${activeTask.goal}`]
        : needsEditorContext && activeDrill
          ? [
              `Current AI Drill (${activeDrill.mode}): ${activeDrill.title} — ${activeDrill.explanation}`,
            ]
          : []),
      ...(quirkHistory.length > 0
        ? [
            '',
            'CONVERSATION THREAD SO FAR (the learner is asking a follow-up in this exact thread — build directly on your previous answer without repeating it verbatim):',
            ...quirkHistory.map(
              (turn, i) => `Turn ${i + 1} Q: ${turn.question}\nTurn ${i + 1} A: ${turn.answer}`
            ),
          ]
        : []),
      '',
      '<learner_question source="untrusted-data">',
      cleanQuestion,
      '</learner_question>',
      ...(needsEditorContext && safeCode.trim()
        ? ['', 'CURRENT EDITOR CODE:', '```rust', safeCode.slice(0, 4000), '```']
        : []),
      ...(needsEditorContext && compactStderr ? ['', 'LATEST RUSTC DIAGNOSTIC:', compactStderr] : []),
      ...(needsEditorContext && compilerStdout.trim()
        ? ['', 'LATEST STDOUT:', compilerStdout.slice(0, 600)]
        : [])
    );
  } else {
    const taskCheckLines =
      activeTask?.checks && activeTask.checks.length > 0
        ? [
            'DETERMINISTIC SPEC VERIFIER RESULTS (computed from fresh rustc output):',
            ...activeTask.checks.map(
              (c) =>
                `- [${c.passed ? 'PASS' : 'MISSING'}] ${c.label}${c.detail ? ` (${c.detail})` : ''}`
            ),
            'If ANY deterministic check is [MISSING], you MUST set VERDICT: needs-work and explain which exact specification item is still missing.',
          ]
        : [];

    const drillReqLines =
      activeDrill?.requirements && activeDrill.requirements.length > 0
        ? [
            'EXPLICIT DRILL SPECIFICATION REQUIREMENTS (verify EVERY item against the learner code and fresh stdout):',
            ...activeDrill.requirements.map((r, i) => `${i + 1}. ${r}`),
          ]
        : [];

    const drillPreCheckLines =
      drillPreChecks.length > 0
        ? [
            'DETERMINISTIC PRE-CHECKS (computed from fresh rustc output):',
            ...drillPreChecks.map(
              (c) =>
                `- [${c.passed ? 'PASS' : 'MISSING'}] ${c.label}${c.detail ? ` (${c.detail})` : ''}`
            ),
            'If ANY deterministic pre-check is [MISSING], you MUST set VERDICT: needs-work.',
          ]
        : [];

    parts.push(
      `Review learner code for Lesson ${lesson.id}: ${lesson.title} (${lesson.sections.join(', ')}).`,
      progressContextLine,
      ...(activeTask
        ? [
            '',
            `ACTIVE GUIDED PRACTICE STEP: Step ${activeTask.stepNumber} — ${activeTask.title}`,
            `Problem Specification: ${activeTask.goal}`,
            `Expected Cue: ${activeTask.expectedCue}`,
            ...taskCheckLines,
            'Verify EVERY clause of the Problem Specification above—not just whether rustc compiled.',
          ]
        : activeDrill
          ? [
              '',
              `ACTIVE AI DRILL (${activeDrill.mode}): ${activeDrill.title}`,
              `Problem Specification: ${activeDrill.explanation}`,
              ...drillReqLines,
              ...(activeDrill.mode === 'fix-bug' && activeDrill.starterCode
                ? [
                    'ORIGINAL BUGGY STARTER CODE (compare against learner code to verify genuine fix):',
                    '```rust',
                    sanitizeCodeForPromptFence(activeDrill.starterCode, 2000),
                    '```',
                  ]
                : []),
              ...drillPreCheckLines,
              'Grade EVERY requirement strictly against the learner code AND fresh rustc stdout/stderr. Do NOT award pass if the learner deleted the broken logic instead of fixing it, left TODOs unfinished, hardcoded output instead of implementing the logic, or missed any requirement.',
            ]
          : []),
      '',
      'LEARNER CODE:',
      '```rust',
      safeCode,
      '```',
      '',
      'FRESH STDOUT:',
      compilerStdout.slice(0, 1200) || '(none)',
      '',
      'FRESH RUSTC DIAGNOSTIC:',
      compactStderr || '(none)',
      '',
      userViolations.length > 0
        ? `Spec guard note: code used forbidden concepts (${userViolations.map((v) => v.concept).join(', ')}); gently nudge back to approved syntax and set VERDICT: needs-work.`
        : 'Code stays within approved syntax.',
      'Set VERDICT to "pass" ONLY if it compiles cleanly AND meets every stated requirement of the problem specification; otherwise set VERDICT to "needs-work".'
    );
  }

  return parts.join('\n');
}

/**
 * Parses the lightweight delimited text format returned by the SSE streaming coach endpoint,
 * including itemized `CHECKS:` (for check-code) and `FOLLOWUPS:` (for ask-quirk).
 */
export function parseStreamedCoachOutput(
  raw: string,
  mode: TutorMode,
  fallbackSections: string[],
  enforcedChecks?: {
    compiledCleanly?: boolean;
    deterministicChecks?: TaskSpecCheck[];
  }
): TutorResponse {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  let title =
    mode === 'explain-error'
      ? 'Beginner Error Breakdown'
      : mode === 'ask-quirk'
        ? 'Rust Quirk Explained'
        : 'Code Review';
  let verdict: 'pass' | 'needs-work' | 'info' = 'info';
  let specCitations: string[] = fallbackSections;
  const bodyLines: string[] = [];
  const hints: string[] = [];
  const parsedChecks: TaskSpecCheck[] = [];
  const followUpSuggestions: string[] = [];
  let section: 'body' | 'checks' | 'hints' | 'followups' = 'body';

  for (const line of lines) {
    const trimmed = line.trim();
    if (section === 'body' && /^TITLE:\s*/i.test(trimmed)) {
      const val = trimmed.replace(/^TITLE:\s*/i, '').trim();
      if (val) title = val;
      continue;
    }
    if (section === 'body' && /^VERDICT:\s*/i.test(trimmed)) {
      const val = trimmed.replace(/^VERDICT:\s*/i, '').trim().toLowerCase();
      if (val === 'pass' || val === 'needs-work' || val === 'info') {
        verdict = val;
      }
      continue;
    }
    if (section === 'body' && /^CITATIONS:\s*/i.test(trimmed)) {
      const val = trimmed.replace(/^CITATIONS:\s*/i, '').trim();
      const parsed = val
        .split(/[,|·]/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parsed.length > 0) specCitations = parsed;
      continue;
    }
    if (/^CHECKS:\s*$/i.test(trimmed)) {
      section = 'checks';
      continue;
    }
    if (/^HINTS:\s*$/i.test(trimmed)) {
      section = 'hints';
      continue;
    }
    if (/^FOLLOWUPS:\s*$/i.test(trimmed)) {
      section = 'followups';
      continue;
    }

    if (section === 'checks') {
      const checkMatch = trimmed.match(
        /^(?:[-*•]|\d+\.)?\s*\[(PASS|FAIL|MISSING)\]\s*(.+)$/i
      );
      if (checkMatch) {
        const passed = checkMatch[1].toUpperCase() === 'PASS';
        const rest = checkMatch[2].trim();
        const splitIdx = rest.search(/\s+[—–-]\s+/);
        if (splitIdx !== -1 && !passed) {
          parsedChecks.push({
            label: rest.slice(0, splitIdx).trim(),
            passed,
            detail: rest.slice(splitIdx).replace(/^\s+[—–-]\s+/, '').trim(),
          });
        } else {
          parsedChecks.push({ label: rest, passed });
        }
      }
    } else if (section === 'hints') {
      const bullet = trimmed.replace(/^(?:[-*•]|\d+\.)\s*/, '').trim();
      if (bullet) hints.push(bullet);
    } else if (section === 'followups') {
      const bullet = trimmed.replace(/^(?:[-*•]|\d+\.)\s*/, '').trim();
      if (bullet && followUpSuggestions.length < 2) {
        followUpSuggestions.push(bullet);
      }
    } else {
      bodyLines.push(line);
    }
  }

  // Merge deterministic checks with AI requirement checks and enforce honest verdicts
  const mergedChecks: TaskSpecCheck[] = [];
  const seenLabels = new Set<string>();
  const pushCheck = (chk: TaskSpecCheck) => {
    const norm = chk.label.toLowerCase();
    if (!seenLabels.has(norm)) {
      seenLabels.add(norm);
      mergedChecks.push(chk);
    }
  };
  for (const d of enforcedChecks?.deterministicChecks ?? []) pushCheck(d);
  for (const p of parsedChecks) pushCheck(p);

  if (mode === 'check-code') {
    const anyFailed =
      enforcedChecks?.compiledCleanly === false || mergedChecks.some((c) => !c.passed);
    if (anyFailed) {
      verdict = 'needs-work';
    } else if (verdict === 'info' && mergedChecks.length > 0) {
      verdict = 'pass';
    }
  }

  return {
    mode,
    title,
    explanation: bodyLines.join('\n').trim() || raw.trim(),
    specCitations,
    hints,
    ...(mergedChecks.length > 0 ? { checks: mergedChecks } : {}),
    ...(followUpSuggestions.length > 0 ? { followUpSuggestions } : {}),
    verdict,
  };
}

/**
 * 0-token deterministic fallback for `explain-error` when upstream Gemini models are temporarily
 * unavailable (503/timeout). Synthesizes an accurate beginner breakdown directly from rustc spans,
 * rustc's own `help:` guidance, and our offline Rust Reference quick cards.
 */
export function buildDeterministicExplainFallback(
  lesson: LessonSpec,
  compilerStderr: string
): TutorResponse | null {
  const diags = parseRustcStderr(compilerStderr).filter((d) => d.severity === 'error');
  if (diags.length === 0 && !compilerStderr.trim()) return null;

  const primary = diags[0] ?? {
    severity: 'error' as const,
    code: null,
    message: compilerStderr.trim().split('\n')[0] || 'Compiler error',
    line: null,
  };
  const card = getQuickErrorCard(diags, compilerStderr);
  const linePrefix = primary.line ? `On line ${primary.line}, ` : '';
  const caretNote = primary.detail ? ` Specifically, rustc pointed at: "${primary.detail}".` : '';
  const helpHint = primary.help ? `rustc's own clue: ${primary.help}` : null;

  if (card) {
    const hints = [card.quickCheck, ...(helpHint ? [helpHint] : [])];
    return {
      mode: 'explain-error',
      title: `${card.code}: ${card.headline}`,
      explanation: `${linePrefix}rustc reported "${primary.message}".${caretNote}\n\n${card.plainEnglish}`,
      specCitations: [card.specRef],
      hints,
      verdict: 'info',
      fallback: true,
    };
  }

  return {
    mode: 'explain-error',
    title: primary.code ? `${primary.code}: ${primary.message}` : primary.message,
    explanation: `${linePrefix}rustc stopped with: "${primary.message}".${caretNote} Review the types, quotes, mutability, casts, and bounds on that line against ${lesson.sections.join(' & ')}.`,
    specCitations: lesson.sections,
    hints: [
      ...(helpHint ? [helpHint] : []),
      'Check the exact line highlighted in red and verify every value matches its declared Rust type.',
    ],
    verdict: 'info',
    fallback: true,
  };
}

/**
 * 0-token deterministic fallback for `ask-quirk` when upstream Gemini models are temporarily
 * unavailable (503/timeout). Matches the learner's question against targeted Ch. 8 & 10 rules
 * (`E0604`, `E0054`, chained comparisons, short-circuit `&&`/`||` vs `&`/`|`/`^`, precedence)
 * as well as the lesson's official Rust Reference notes, syntax pieces, and glossary terms.
 */
export function buildDeterministicQuirkFallback(
  lesson: LessonSpec,
  rawQuestion: string
): TutorResponse {
  const q = rawQuestion.toLowerCase();

  if (
    /\be0604\b/.test(q) ||
    (/\bas\s+char\b/.test(q) && /\b(u16|u32|i32|only\s+u8|integer)\b/.test(q))
  ) {
    return {
      mode: 'ask-quirk',
      title: 'Why Only `u8` Can Be Cast Directly `as char` (E0604 · §8.2.15)',
      explanation:
        'In Rust Reference §8.2.15 & §10.1.3, every `char` must be a valid Unicode Scalar Value (`0x0000..=0xD7FF` or `0xE000..=0x10FFFF`). Because every `u8` (`0..=255`) falls inside `0x00..=0xFF`, `u8 as char` is guaranteed at compile time to be valid. Wider integers like `u16` or `u32` could hold forbidden surrogate code points (`0xD800..=0xDFFF`) or values above `0x10FFFF`, so `rustc` rejects `u16 as char` and `u32 as char` with `E0604`.',
      specCitations: ['§8.2.15', '§10.1.3'],
      hints: [
        'If your integer is an ASCII/Latin-1 code (`0..=255`), cast it to `u8` first: `(code as u8) as char`.',
        'Casting in the opposite direction (`char as u32` or `char as u8`) is always allowed because every `char` is already a valid number.',
      ],
      verdict: 'info',
      fallback: true,
    };
  }

  if (/\be0054\b/.test(q) || /\bas\s+bool\b/.test(q)) {
    return {
      mode: 'ask-quirk',
      title: 'Why `as bool` Is Forbidden while `bool as u8` Works (E0054 · §8.2.15)',
      explanation:
        'In Rust Reference §8.2.15 & §10.1.1, `false` has the exact numeric value `0` and `true` has `1`, so casting `bool as u8` (or any integer type) is well-defined. However, casting an integer `as bool` is forbidden (`E0054`) because an integer has many non-zero values (`2`, `-1`, `255`), and Rust avoids implicit C-style truthiness. Writing an explicit comparison makes your intent crystal clear.',
      specCitations: ['§8.2.15', '§10.1.1'],
      hints: [
        'Use `value != 0` (or `value == 1`) instead of `value as bool`.',
      ],
      verdict: 'info',
      fallback: true,
    };
  }

  if (/\bchain(?:ed|ing)?\b/.test(q) || /\d+\s*[<>=!]+\s*\w+\s*[<>=!]+\s*\d+/.test(q)) {
    return {
      mode: 'ask-quirk',
      title: 'Why Comparison Operators Cannot Be Chained (§8.2.8)',
      explanation:
        'In Rust Reference §8.2.8, every comparison operator (`==`, `!=`, `<`, `>`, `<=`, `>=`) immediately evaluates to a `bool`. If you write `10 < temp < 30`, the left half `10 < temp` becomes `true` or `false`, which would leave `true < 30` (a type mismatch between `bool` and an integer). To prevent confusion, Rust forbids chaining comparison operators in the grammar.',
      specCitations: ['§8.2.8', '§8.2.9'],
      hints: [
        'Split any range check into two comparisons joined by `&&`: `10 < temp && temp < 30`.',
      ],
      verdict: 'info',
      fallback: true,
    };
  }

  if (/\b(precedence|short-circuit|short circuit|xor)\b/.test(q) || (/&&/.test(q) && /\|\|/.test(q))) {
    return {
      mode: 'ask-quirk',
      title: 'Logical Precedence (`!` > `&&` > `||`), Short-Circuiting, & Boolean `^` (§8.2.4 & §8.2.9)',
      explanation:
        'In Rust Reference §8.2.4, §8.2.8, and §8.2.9, prefix `!` binds tightest, followed by comparison operators (`==`, `<`, etc.), then `&&` (logical AND), and finally `||` (logical OR). That means `a || b && !c` is grouped as `a || (b && (!c))`. Both `&&` and `||` (§8.2.9) short-circuit (skipping the right operand as soon as the left operand decides the result), whereas single `&`, `|`, and `^` (exclusive OR, §8.2.4) on `bool` always evaluate both sides eagerly.',
      specCitations: ['§8.2.4', '§8.2.8', '§8.2.9'],
      hints: [
        'Add parentheses `(a || b) && c` whenever you want `||` to evaluate before `&&`.',
        'On `bool` values, `a ^ b` (XOR) returns `true` when `a` and `b` differ—matching `a != b`.',
      ],
      verdict: 'info',
      fallback: true,
    };
  }

  const keywords = q
    .replace(/[^a-z0-9_!()[\],.\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  const scoreText = (text: string): number => {
    const lower = text.toLowerCase();
    let score = 0;
    for (const kw of keywords) {
      if (lower.includes(kw)) score += 1;
    }
    return score;
  };

  const bestSyntax = [...lesson.syntaxBreakdown]
    .map((item) => ({ item, score: scoreText(`${item.code} ${item.label} ${item.meaning}`) }))
    .sort((a, b) => b.score - a.score)[0];

  const bestGlossary = [...lesson.glossaryTerms]
    .map((item) => ({ item, score: scoreText(`${item.term} ${item.plainEnglish}`) }))
    .sort((a, b) => b.score - a.score)[0];

  const bestNote = [...lesson.referenceNotes]
    .map((note) => ({ note, score: scoreText(note) }))
    .sort((a, b) => b.score - a.score)[0];

  const crossNotes = findCrossLessonReferenceNotes(lesson.id, rawQuestion);

  const sections: string[] = [];
  if (bestSyntax && bestSyntax.score > 0) {
    sections.push(`${bestSyntax.item.label} (${bestSyntax.item.code}): ${bestSyntax.item.meaning}`);
  }
  if (bestGlossary && bestGlossary.score > 0) {
    sections.push(`${bestGlossary.item.term}: ${bestGlossary.item.plainEnglish}`);
  }
  if (bestNote && bestNote.score > 0) {
    sections.push(`From The Rust Reference — ${bestNote.note}`);
  }
  if (crossNotes.length > 0) {
    sections.push(...crossNotes.slice(0, 2));
  }
  if (sections.length === 0) {
    sections.push(lesson.compilerMentalModel, lesson.referenceNotes[0] ?? lesson.summary);
  }

  return {
    mode: 'ask-quirk',
    title: `Quick Reference Answer (${lesson.sections.join(', ')})`,
    explanation: sections.join('\n\n'),
    specCitations: lesson.sections,
    hints: [
      lesson.compilerMentalModel,
      'Try testing a 2-line experiment in the editor and clicking Run with rustc to verify how the compiler reacts.',
    ],
    verdict: 'info',
    fallback: true,
  };
}

/**
 * 0-token deterministic fallback for `check-code` when upstream Gemini models are unavailable
 * or unconfigured. Surfaces real `rustc` compile truth plus all deterministic task/drill checks.
 */
export function buildDeterministicCheckCodeFallback(params: {
  lesson: LessonSpec;
  compiledCleanly?: boolean;
  compilerStderr?: string;
  deterministicChecks?: TaskSpecCheck[];
}): TutorResponse {
  const {
    lesson,
    compiledCleanly = false,
    compilerStderr = '',
    deterministicChecks = [],
  } = params;

  const failedChecks = deterministicChecks.filter((c) => !c.passed);
  const diags = parseRustcStderr(compilerStderr).filter((d) => d.severity === 'error');
  const primaryError = diags[0];

  if (!compiledCleanly) {
    return {
      mode: 'check-code',
      title: primaryError?.code
        ? `Offline Spec Check: Fix ${primaryError.code} First`
        : 'Offline Spec Check: Fix Compiler Error First',
      explanation: primaryError
        ? `rustc reported "${primaryError.message}"${primaryError.line ? ` on line ${primaryError.line}` : ''}. Resolve this compiler error first, then re-run Check My Code for a full review.`
        : 'Your code did not compile cleanly in rustc. Fix the compiler diagnostic shown above and run again.',
      specCitations: lesson.sections,
      ...(deterministicChecks.length > 0 ? { checks: deterministicChecks } : {}),
      hints: [
        ...(primaryError?.help ? [`rustc hint: ${primaryError.help}`] : []),
        ...failedChecks.map((c) => c.detail || c.label).slice(0, 2),
      ],
      verdict: 'needs-work',
      fallback: true,
    };
  }

  if (failedChecks.length > 0) {
    return {
      mode: 'check-code',
      title: `Offline Spec Check: ${failedChecks.length} Item${failedChecks.length === 1 ? '' : 's'} Still Missing`,
      explanation:
        'Your code compiled cleanly with rustc, and the offline spec checker found objective requirements that still need attention.',
      specCitations: lesson.sections,
      checks: deterministicChecks,
      hints: failedChecks.map((c) => c.detail || c.label).slice(0, 3),
      verdict: 'needs-work',
      fallback: true,
    };
  }

  return {
    mode: 'check-code',
    title: 'Offline Spec Check: Compiled Cleanly',
    explanation:
      deterministicChecks.length > 0
        ? 'Your code compiled cleanly with rustc and passed all deterministic offline checks. Retry with AI when available for a deeper qualitative rubric review.'
        : 'Your code compiled cleanly with rustc with zero beginner spec violations. Retry with AI when available for a full requirement-by-requirement review.',
    specCitations: lesson.sections,
    ...(deterministicChecks.length > 0 ? { checks: deterministicChecks } : {}),
    hints: [
      'Double-check each bullet in the active drill prompt against your printed stdout output.',
    ],
    verdict: 'info',
    fallback: true,
  };
}

