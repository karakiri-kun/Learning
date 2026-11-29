import { DEFAULT_LESSONS } from '../../src/data/curriculum.ts';
import { compactRustcStderr } from '../../src/utils/rustcParser.ts';
import {
  detectForbiddenRustConcepts,
  isContextDependentQuirk,
  sanitizeCodeForPromptFence,
  sanitizeUntrustedRuleText,
} from '../../src/utils/specGuard.ts';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  LearnerProgressContext,
  LessonSpec,
  TaskSpecCheck,
  TutorMode,
} from '../../src/types/workbench.ts';
import type { QuirkHistoryTurn } from './sanitizers.ts';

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
  9: [
    'mixing integer power-of-two scale (i32) with f64 scientific significand without matching float types (E0277)',
    'mistyping a binary (0b) or hex (0x) literal width/value when matching decimal powers of two',
    'assuming non-dyadic decimal fractions like 0.1 + 0.2 equal 0.3 instead of powers-of-two fractions like 0.5 + 0.25 + 0.125',
  ],
  10: [
    'applying bitwise shifts (>> or <<) or masks (&) directly to an f32/f64 instead of calling .to_bits() first (E0369)',
    'forgetting parentheses around bit shifts or mixing u8 and u32 widths when packing/unpacking fields with <<, >>, &, and |',
    'confusing math truncation cast (val as u32) with raw bit inspection (val.to_bits())',
  ],
  11: [
    'mixing f32 (p=24, emax=127) and f64 (p=53, emax=1023) without an explicit as cast or assuming 2^24 + 1 is distinct in f32',
    'computing emin as -emax instead of 1 - emax or mixing integer exponent math (i32) with f32/f64 variables',
    'assuming non-dyadic decimal fractions like 0.1 + 0.2 equal 0.3 exactly in radix-2 floating-point format',
  ],
  12: [
    'unpacking binary32 (1/8/23, bias 127) or binary64 (1/11/52, bias 1023) fields with the wrong shift/mask widths or missing parentheses around bit shifts',
    'forgetting the implicit leading 1 bit (d0 = 1) when encoding or decoding a normal IEEE 754 significand T',
    'passing a signed i32 or f32 directly to f32::from_bits(u32) / f64::from_bits(u64) without matching unsigned bit-string width',
  ],
  13: [
    'treating subnormal numbers (E = 0, T != 0) as having an implicit leading 1 bit or exponent -127 instead of fixed emin = -126 and implicit leading 0',
    'comparing +0.0.to_bits() and (-0.0).to_bits() expecting equality (0x0000_0000 vs 0x8000_0000) or mixing u32 bit patterns with f32 values',
    'forgetting that 1.0 / 0.0 (+inf) and 1.0 / -0.0 (-inf) have opposite signs even though -0.0 == 0.0 is true',
  ],
  14: [
    'expecting NaN == NaN to be true (IEEE 754 NaN is unordered and unequal to itself) or confusing E = 255, T = 0 (Infinity) with E = 255, T != 0 (NaN)',
    'extracting the quiet vs signaling NaN bit d1 from the wrong bit position (bit 22 in binary32, bit 51 in binary64) or wrong payload mask',
    'miscomputing decimal format exponent bias (emax + p - 2) or cohort member count (p - n + 1) with mismatched integer types',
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
  'ieee754-formats-bits':
    'Focus specifically on IEEE Std 754-2019 Clause 3 floating-point formats in Rust: radix-2 precision cliffs (`p=24` vs `p=53`), `.to_bits()` / `from_bits()` `(S, E, T)` unpacking, biased exponents & implicit leading bits, subnormals (`E=0, T!=0`), signed zeros (`-0.0 == 0.0` vs `.to_bits()`), `±Infinity`, `qNaN`/`sNaN` payloads, or decimal cohorts.',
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
      "Cite the Rust Reference section, reference the learner's variable names/lines, and give 2-3 hints WITHOUT revealing the exact fixed line.",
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
      "Populate `requirements` with 3-4 concrete, testable specification items (exact types/operations/expected printed values) so the learner's solution can be verified item-by-item.",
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
              'Target a subtle, non-trivial property derived strictly from Rust Reference Ch. 8 & 10 and IEEE Std 754-2019 Clause 3 premises (e.g. shadowing type changes, 1-tuple trailing comma, bool/char `as` casts, debug arithmetic overflow vs literal overflow, copy-on-destructure, `[T; N]` static length, `usize` indexing, chained-comparison prohibition, logical precedence `!` > `&&` > `||`, lexicographical ordering, IEEE 754 radix-2 precision cliffs, `(S, E, T)` bit unpacking via `.to_bits()`/`from_bits()`, subnormals, `-0.0 == +0.0`, `±Infinity`, `qNaN`/`sNaN` payloads).',
          ]),
      progressContextLine,
      ...masteryCalibrationLines,
      ...(cappedPrevTitles.length > 0
        ? [`Do NOT repeat any prior quiz title: ${cappedPrevTitles.join(' | ')}.`]
        : []),
      'STRICT SYNTAX RULES: The Rust snippet MUST be a short 4-8 line `fn main() { ... }` (keep each line <= 54 chars so it never wraps awkwardly) using ONLY bool, numeric primitives, char, tuples, arrays, let/let mut, arithmetic/comparisons/bitwise shifts (`<<`, `>>`, `&`, `|`, `^`), `as` casts, `f32`/`f64` `.to_bits()`/`from_bits()`/`INFINITY`/`NEG_INFINITY`/`NAN`/`MIN_POSITIVE`, and println!. ZERO &str variables, ZERO String, ZERO Vec, ZERO loops, ZERO custom functions, ZERO generics.',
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
      'Set VERDICT to "pass" ONLY if it compiles cleanly AND meets every stated requirement of the problem specification; otherwise set VERDICT: needs-work.'
    );
  }

  return parts.join('\n');
}
