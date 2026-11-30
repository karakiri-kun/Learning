import { SKILL_FOCUS_META } from '../data/mastery/metadata.ts';
import type { CampCuratedCodingDrill } from '../data/mastery/camp/scalarCompoundCuratedDrills.ts';
import { DEFAULT_MASTERY_STATS } from './mastery/masteryModel.ts';
import {
  recordCompletedSprint,
  recordDrillPassOutcome,
  recordMasteryOutcome,
  recordTaskCompletionEvidence,
} from './mastery/masteryScoring.ts';
import {
  evaluateCurriculumGates,
  getRequiredSynthesisLessonBreadth,
  isSynthesisCheckpointLesson,
  SYNTHESIS_GATE_MIN_SPRINT_ROUNDS,
} from './mastery/masteryGate.ts';
import { detectForbiddenRustConcepts, stripRustComments } from './specGuard.ts';
import type {
  CurriculumRules,
  DrillSkillFocus,
  LessonSpec,
  PredictQuestion,
  RustExecuteResult,
  TaskVerificationResult,
} from '../types/workbench.ts';

export interface CurriculumIntegrityIssue {
  severity: 'error' | 'warning';
  area: 'lesson' | 'task' | 'rules' | 'mastery';
  message: string;
}

export interface CampChallengeIntegrityLike {
  id: string;
  lessons: readonly number[];
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
}

export interface CurriculumIntegrityAuditInput {
  lessons: readonly LessonSpec[];
  rules: CurriculumRules;
  masteryQuestions: readonly PredictQuestion[];
  hasTaskVerifier: (taskId: string) => boolean;
  registeredTaskVerifierIds: readonly string[];
  campChallenges?: readonly CampChallengeIntegrityLike[];
  campConceptAxisLessonIds?: readonly number[];
  lessonPrimarySkills?: Readonly<Record<number, Exclude<DrillSkillFocus, 'auto'>>>;
  /** Optional deterministic verifier runner to ensure no task's unmodified starterCode falsely passes. */
  verifyMiniTask?: (
    taskId: string,
    code: string,
    result: RustExecuteResult
  ) => TaskVerificationResult | null;
  /** Optional curated coding drills bank to verify 100% offline Mastery Gate solvability across all lessons. */
  curatedDrills?: readonly CampCuratedCodingDrill[];
}

const VALID_NON_AUTO_SKILLS = new Set<Exclude<DrillSkillFocus, 'auto'>>(
  (Object.keys(SKILL_FOCUS_META) as DrillSkillFocus[]).filter(
    (k): k is Exclude<DrillSkillFocus, 'auto'> => k !== 'auto'
  )
);

/**
 * Verifies that no guided mini-task's unmodified `starterCode` already passes its own
 * deterministic verifier (preventing accidental pre-solved starter code bugs).
 */
export function auditStarterCodeNotPreSolved(
  lessons: readonly LessonSpec[],
  verifyMiniTask: (
    taskId: string,
    code: string,
    result: RustExecuteResult
  ) => TaskVerificationResult | null
): CurriculumIntegrityIssue[] {
  const issues: CurriculumIntegrityIssue[] = [];
  const dummyCompiledResult: RustExecuteResult = {
    success: true,
    stdout: '',
    stderr: '',
    durationMs: 1,
  };
  const dummyFailedResult: RustExecuteResult = {
    success: false,
    stdout: '',
    stderr: 'error: compile failed',
    durationMs: 1,
  };

  for (const lesson of lessons) {
    for (const task of lesson.miniTasks) {
      const failRes = verifyMiniTask(task.id, task.starterCode, dummyFailedResult);
      if (failRes?.status === 'pass') {
        issues.push({
          severity: 'error',
          area: 'task',
          message: `Lesson ${lesson.id} task "${task.id}" verifier passes even when compiled=false.`,
        });
      }
      const passRes = verifyMiniTask(task.id, task.starterCode, dummyCompiledResult);
      if (passRes?.status === 'pass') {
        issues.push({
          severity: 'error',
          area: 'task',
          message: `Lesson ${lesson.id} task "${task.id}" unmodified starterCode already returns status="pass" with empty stdout (pre-solved starter bug).`,
        });
      }
    }
  }

  return issues;
}

/**
 * Mathematically audits and simulates 100% offline / zero-API-key progression across
 * every lesson and synthesis checkpoint in `lessons`.
 *
 * Ensures that a learner with no `GEMINI_API_KEY` can unlock and complete every single lesson
 * using only static guided tasks, static curated Predict questions, and static curated coding drills.
 */
export function auditOfflineProgressionSolvability(input: {
  lessons: readonly LessonSpec[];
  masteryQuestions: readonly PredictQuestion[];
  curatedDrills: readonly CampCuratedCodingDrill[];
}): CurriculumIntegrityIssue[] {
  const { lessons, masteryQuestions, curatedDrills } = input;
  const issues: CurriculumIntegrityIssue[] = [];
  const seenDrillIds = new Set<string>();

  for (const drill of curatedDrills) {
    if (seenDrillIds.has(drill.id)) {
      issues.push({
        severity: 'error',
        area: 'mastery',
        message: `Duplicate curated coding drill id "${drill.id}".`,
      });
    }
    seenDrillIds.add(drill.id);

    const assertions = drill.drill.verificationHarness?.rustAssertions ?? [];
    const hasRustcAssertion = assertions.some((line) => /\bassert(?:_eq|_ne)?!\s*\(/.test(line));
    if (!hasRustcAssertion) {
      issues.push({
        severity: 'error',
        area: 'mastery',
        message: `Curated coding drill "${drill.id}" is missing a rustc assertion macro (assert!, assert_eq!, or assert_ne!) in verificationHarness.rustAssertions.`,
      });
    }


    const starterCode = drill.drill.starterCode ?? '';
    const starterViolations = detectForbiddenRustConcepts(starterCode);
    if (starterViolations.length > 0) {
      issues.push({
        severity: 'error',
        area: 'mastery',
        message: `Curated coding drill "${drill.id}" starterCode contains forbidden beginner concept(s): ${starterViolations.map((v) => v.concept).join(', ')}.`,
      });
    }
  }

  // Step-by-step deterministic offline progression simulation from Lesson 1 to Lesson N
  let stats = { ...DEFAULT_MASTERY_STATS };
  const completedTaskIds: string[] = [];
  const now = 1_700_000_000_000;

  for (let idx = 0; idx < lessons.length; idx++) {
    const lesson = lessons[idx];

    // Check that Lesson K is currently unlocked before solving it
    const preGate = evaluateCurriculumGates({
      lessons,
      completedTaskIds,
      masteryStats: stats,
      now,
    });
    if (!preGate.unlockedLessonIds.includes(lesson.id)) {
      issues.push({
        severity: 'error',
        area: 'mastery',
        message: `Offline progression simulation deadlocked before Lesson ${lesson.id} ("${lesson.title}"): Lesson ${lesson.id} did not unlock after completing Lessons 1..${lesson.id - 1}.`,
      });
      break;
    }

    // 1. Verify all guided mini-tasks in Lesson K
    for (const task of lesson.miniTasks) {
      completedTaskIds.push(task.id);
      stats = recordTaskCompletionEvidence(
        stats,
        task.id,
        {
          independence: 'independent',
          attempts: 1,
          hintsUsed: 0,
          completedAt: now,
          verifiedRevision: task.contentRevision ?? lesson.contentRevision,
        },
        lesson.id
      );
    }

    // 2. Verify static self-contained Predict questions for Lesson K (and primarySkill)
    const selfContainedQuestions = masteryQuestions.filter(
      (q) =>
        q.lessons.includes(lesson.id) &&
        q.lessons.every((lid) => lid <= lesson.id)
    );
    const primarySkillSelfContained = masteryQuestions.filter(
      (q) =>
        (q.skillFocus === lesson.primarySkill || q.lessons.includes(lesson.id)) &&
        q.lessons.every((lid) => lid <= lesson.id)
    );

    for (const q of [...selfContainedQuestions, ...primarySkillSelfContained]) {
      stats = recordMasteryOutcome(stats, q, true, now);
    }

    // 3. Verify static single-lesson curated coding drill for Lesson K (without leaking future lessons > K)
    const eligibleLessonDrills = curatedDrills.filter(
      (d) =>
        d.lessons.includes(lesson.id) &&
        d.lessons.every((lid) => lid <= lesson.id)
    );
    if (eligibleLessonDrills.length === 0) {
      issues.push({
        severity: 'error',
        area: 'mastery',
        message: `Lesson ${lesson.id} ("${lesson.title}") has no offline curated coding drill with lessons <= ${lesson.id} in CURRICULUM_BUNDLES.`,
      });
    } else {
      for (const drill of eligibleLessonDrills) {
        stats = recordDrillPassOutcome(
          stats,
          {
            mode: drill.mode,
            title: drill.drill.title ?? drill.id,
            lessonIds: [...drill.lessons],
            skillFocus: drill.skillFocus,
            starterCode: drill.drill.starterCode,
          },
          now,
          { compilerVerified: true }
        ).stats;
      }
    }


    // 4. If Lesson K is a synthesis checkpoint, verify static combined drill + cumulative sprint
    if (isSynthesisCheckpointLesson(lesson.id)) {
      const combinedDrills = curatedDrills.filter(
        (d) =>
          d.lessons.includes(lesson.id) &&
          d.lessons.some((lid) => lid >= 1 && lid < lesson.id) &&
          d.lessons.every((lid) => lid <= lesson.id)
      );
      if (combinedDrills.length === 0) {
        issues.push({
          severity: 'error',
          area: 'mastery',
          message: `Synthesis checkpoint Lesson ${lesson.id} ("${lesson.title}") has no offline combined coding drill uniting Lesson ${lesson.id} with an earlier lesson in 1..${lesson.id - 1}.`,
        });
      }

      const cumulativeBank = masteryQuestions.filter(
        (q) =>
          q.lessons.some((lid) => lid >= 1 && lid <= lesson.id) &&
          q.lessons.every((lid) => lid <= lesson.id)
      );
      const coveredCumulativeLessons = [
        ...new Set(cumulativeBank.flatMap((q) => q.lessons).filter((lid) => lid >= 1 && lid <= lesson.id)),
      ];
      const minBreadth = getRequiredSynthesisLessonBreadth(lesson.id);
      if (
        cumulativeBank.length < SYNTHESIS_GATE_MIN_SPRINT_ROUNDS ||
        !coveredCumulativeLessons.includes(lesson.id) ||
        coveredCumulativeLessons.length < minBreadth
      ) {
        issues.push({
          severity: 'error',
          area: 'mastery',
          message: `Synthesis checkpoint Lesson ${lesson.id} lacks enough self-contained Predict questions across Lessons 1..${lesson.id} to form a ${SYNTHESIS_GATE_MIN_SPRINT_ROUNDS}-round synthesis exam covering >= ${minBreadth} lessons.`,
        });
      } else {
        stats = recordCompletedSprint(
          stats,
          {
            totalCount: cumulativeBank.length,
            correctCount: cumulativeBank.length,
            accuracyPct: 100,
            totalElapsedSec: 45,
            avgSecondsPerRound: Math.round(45 / Math.max(1, cumulativeBank.length)),
            gradeLabel: 'Spec Fluent',
            missedQuestionIds: [],
            missedProperties: [],
          },
          {
            lessonIds: coveredCumulativeLessons,
            source: 'sprint',
            now,
          }
        );
      }
    }


    // Verify Lesson K's gate now passes 100% offline!
    const postGate = evaluateCurriculumGates({
      lessons,
      completedTaskIds,
      masteryStats: stats,
      now,
    });
    const gateStatus = postGate.byLessonId[lesson.id];
    if (!gateStatus?.structuralGatePassed) {
      const failedLabels = [
        ...(gateStatus?.guidedCriteria ?? []),
        ...(gateStatus?.lessonMasteryCriteria ?? []),
        ...(gateStatus?.synthesisCriteria ?? []),
      ]
        .filter((c) => !c.passed)
        .map((c) => `${c.label} (${c.currentText} vs ${c.targetText})`)
        .join(', ');
      issues.push({
        severity: 'error',
        area: 'mastery',
        message: `Lesson ${lesson.id} ("${lesson.title}") failed offline Mastery Gate solvability simulation: [${failedLabels}].`,
      });
    }
  }

  return issues;
}

/**
 * Developer safety net for adding, removing, or restructuring lessons.
 *
 * Verifies every cross-module invariant in one shot so a curriculum change can never
 * silently leave behind missing task verifiers, orphaned verifiers, missing coach notes,
 * unattributed lesson skills, broken topic matchers, forbidden beginner syntax, pre-solved
 * starter code, or offline Mastery Gate progression deadlocks.
 */
export function auditCurriculumIntegrity(
  input: CurriculumIntegrityAuditInput
): CurriculumIntegrityIssue[] {
  const {
    lessons,
    rules,
    masteryQuestions,
    hasTaskVerifier,
    registeredTaskVerifierIds,
    campChallenges,
    campConceptAxisLessonIds,
    lessonPrimarySkills,
    verifyMiniTask,
    curatedDrills,
  } = input;
  const issues: CurriculumIntegrityIssue[] = [];

  if (lessons.length === 0) {
    issues.push({
      severity: 'error',
      area: 'lesson',
      message: 'DEFAULT_LESSONS must contain at least one lesson.',
    });
    return issues;
  }

  const seenLessonIds = new Set<number>();
  const seenLessonSlugs = new Set<string>();
  const seenTaskIds = new Set<string>();
  const seenTaskSlugs = new Set<string>();

  for (const lesson of lessons) {
    if (!Number.isInteger(lesson.id) || lesson.id < 1) {
      issues.push({
        severity: 'error',
        area: 'lesson',
        message: `Lesson "${lesson.title}" has invalid id (${lesson.id}); IDs must be positive integers.`,
      });
    } else if (seenLessonIds.has(lesson.id)) {
      issues.push({
        severity: 'error',
        area: 'lesson',
        message: `Duplicate lesson id ${lesson.id} found in DEFAULT_LESSONS.`,
      });
    }
    seenLessonIds.add(lesson.id);

    if (!lesson.slug || !/^[a-z0-9-]+$/.test(lesson.slug)) {
      issues.push({
        severity: 'error',
        area: 'lesson',
        message: `Lesson ${lesson.id} must declare a lowercase kebab-case slug (got "${lesson.slug}").`,
      });
    } else if (seenLessonSlugs.has(lesson.slug)) {
      issues.push({
        severity: 'error',
        area: 'lesson',
        message: `Duplicate lesson slug "${lesson.slug}" found on Lesson ${lesson.id}.`,
      });
    } else {
      seenLessonSlugs.add(lesson.slug);
    }

    if (!Number.isInteger(lesson.contentRevision) || lesson.contentRevision < 1) {
      issues.push({
        severity: 'error',
        area: 'lesson',
        message: `Lesson ${lesson.id} must declare a positive integer contentRevision (got ${lesson.contentRevision}).`,
      });
    }

    if (!lesson.title.trim() || !lesson.shortLabel.trim()) {
      issues.push({
        severity: 'error',
        area: 'lesson',
        message: `Lesson ${lesson.id} is missing a non-empty title or shortLabel.`,
      });
    }

    if (!lesson.sections || lesson.sections.length === 0) {
      issues.push({
        severity: 'error',
        area: 'lesson',
        message: `Lesson ${lesson.id} must declare at least one Rust Reference section (e.g. "§10.1.1").`,
      });
    }

    if (!lesson.primarySkill || !VALID_NON_AUTO_SKILLS.has(lesson.primarySkill)) {
      issues.push({
        severity: 'error',
        area: 'mastery',
        message: `Lesson ${lesson.id} is missing a valid primarySkill from SKILL_FOCUS_META.`,
      });
    } else {
      const skillMeta = SKILL_FOCUS_META[lesson.primarySkill];
      if (!skillMeta.lessons.includes(lesson.id)) {
        issues.push({
          severity: 'error',
          area: 'mastery',
          message: `Lesson ${lesson.id} declares primarySkill "${lesson.primarySkill}", but SKILL_FOCUS_META["${lesson.primarySkill}"].lessons does not include ${lesson.id}.`,
        });
      }
      if (lessonPrimarySkills && lessonPrimarySkills[lesson.id] !== lesson.primarySkill) {
        issues.push({
          severity: 'error',
          area: 'mastery',
          message: `LESSON_TO_PRIMARY_SKILL[${lesson.id}] is out of sync with Lesson ${lesson.id}.primarySkill ("${lesson.primarySkill}").`,
        });
      }
    }

    if (!lesson.coachNote || !lesson.coachNote.trim()) {
      issues.push({
        severity: 'error',
        area: 'rules',
        message: `Lesson ${lesson.id} is missing a co-located coachNote.`,
      });
    }

    if (!rules.lessonNotes[lesson.id] || !rules.lessonNotes[lesson.id].trim()) {
      issues.push({
        severity: 'error',
        area: 'rules',
        message: `DEFAULT_CURRICULUM_RULES.lessonNotes is missing an entry for Lesson ${lesson.id}.`,
      });
    }

    // Ensure starterCode obeys beginner spec rules and matches its own lesson topicCheck
    const starterViolations = detectForbiddenRustConcepts(lesson.starterCode);
    if (starterViolations.length > 0) {
      issues.push({
        severity: 'error',
        area: 'lesson',
        message: `Lesson ${lesson.id} starterCode contains forbidden beginner concept(s): ${starterViolations.map((v) => v.concept).join(', ')}.`,
      });
    }

    const strippedStarter = stripRustComments(lesson.starterCode);
    if (!lesson.topicCheck || typeof lesson.topicCheck.match !== 'function') {
      issues.push({
        severity: 'error',
        area: 'lesson',
        message: `Lesson ${lesson.id} is missing a valid topicCheck.match predicate.`,
      });
    } else if (!lesson.topicCheck.match(strippedStarter)) {
      issues.push({
        severity: 'error',
        area: 'lesson',
        message: `Lesson ${lesson.id} starterCode does not satisfy its own topicCheck (${lesson.topicCheck.mismatchReason}).`,
      });
    }

    // Verify crossLessonKeywords matches at least one term from this lesson's title/summary/referenceNotes
    const lessonSearchBlob = `${lesson.title} ${lesson.shortLabel} ${lesson.summary} ${lesson.referenceNotes.join(' ')}`.toLowerCase();
    if (!(lesson.crossLessonKeywords instanceof RegExp)) {
      issues.push({
        severity: 'error',
        area: 'lesson',
        message: `Lesson ${lesson.id} is missing a crossLessonKeywords RegExp.`,
      });
    } else if (!lesson.crossLessonKeywords.test(lessonSearchBlob)) {
      issues.push({
        severity: 'error',
        area: 'lesson',
        message: `Lesson ${lesson.id} crossLessonKeywords regex does not match its own title/summary/notes.`,
      });
    }

    if (!lesson.miniTasks || lesson.miniTasks.length === 0) {
      issues.push({
        severity: 'error',
        area: 'task',
        message: `Lesson ${lesson.id} has no progressive miniTasks defined.`,
      });
      continue;
    }

    lesson.miniTasks.forEach((task, idx) => {
      if (seenTaskIds.has(task.id)) {
        issues.push({
          severity: 'error',
          area: 'task',
          message: `Duplicate miniTask id "${task.id}" found in Lesson ${lesson.id}.`,
        });
      }
      seenTaskIds.add(task.id);

      if (task.slug) {
        if (!/^[a-z0-9-]+$/.test(task.slug)) {
          issues.push({
            severity: 'error',
            area: 'task',
            message: `Lesson ${lesson.id} task "${task.id}" has invalid slug "${task.slug}".`,
          });
        } else if (seenTaskSlugs.has(task.slug)) {
          issues.push({
            severity: 'error',
            area: 'task',
            message: `Duplicate miniTask slug "${task.slug}" found in Lesson ${lesson.id}.`,
          });
        } else {
          seenTaskSlugs.add(task.slug);
        }
      }

      const expectedStep = idx + 1;
      if (task.stepNumber !== expectedStep) {
        issues.push({
          severity: 'error',
          area: 'task',
          message: `Lesson ${lesson.id} task "${task.id}" has stepNumber=${task.stepNumber}; expected sequential stepNumber=${expectedStep}.`,
        });
      }

      const taskViolations = detectForbiddenRustConcepts(task.starterCode);
      if (taskViolations.length > 0) {
        issues.push({
          severity: 'error',
          area: 'task',
          message: `Lesson ${lesson.id} task "${task.id}" starterCode contains forbidden beginner concept(s): ${taskViolations.map((v) => v.concept).join(', ')}.`,
        });
      }

      if (!hasTaskVerifier(task.id)) {
        issues.push({
          severity: 'error',
          area: 'task',
          message: `Lesson ${lesson.id} task "${task.id}" is missing a deterministic verifier in src/utils/taskVerifier.ts.`,
        });
      }
    });
  }

  // Flag orphaned task verifiers left behind after removing/renaming a miniTask
  for (const registeredId of registeredTaskVerifierIds) {
    if (!seenTaskIds.has(registeredId)) {
      issues.push({
        severity: 'error',
        area: 'task',
        message: `Orphaned task verifier "${registeredId}" in src/utils/taskVerifier.ts has no matching miniTask in DEFAULT_LESSONS.`,
      });
    }
  }

  // Verify SKILL_FOCUS_META lesson references remain valid and auto/compound-nesting cover all lessons
  for (const [skillKey, meta] of Object.entries(SKILL_FOCUS_META)) {
    for (const lid of meta.lessons) {
      if (!seenLessonIds.has(lid)) {
        issues.push({
          severity: 'error',
          area: 'mastery',
          message: `SKILL_FOCUS_META["${skillKey}"] references unknown lesson ID ${lid}.`,
        });
      }
    }
  }
  for (const lesson of lessons) {
    if (!SKILL_FOCUS_META.auto.lessons.includes(lesson.id)) {
      issues.push({
        severity: 'error',
        area: 'mastery',
        message: `SKILL_FOCUS_META.auto.lessons is missing Lesson ${lesson.id}.`,
      });
    }
  }

  // Verify Mastery Predict Bank coverage & referential integrity
  const coveredLessons = new Set<number>();
  for (const q of masteryQuestions) {
    if (!q.lessons || q.lessons.length === 0) {
      issues.push({
        severity: 'error',
        area: 'mastery',
        message: `Mastery question "${q.id}" must reference at least one valid lesson ID.`,
      });
      continue;
    }
    for (const lid of q.lessons) {
      if (!seenLessonIds.has(lid)) {
        issues.push({
          severity: 'error',
          area: 'mastery',
          message: `Mastery question "${q.id}" references unknown lesson ID ${lid}.`,
        });
      } else {
        coveredLessons.add(lid);
      }
    }
  }

  for (const lesson of lessons) {
    if (!coveredLessons.has(lesson.id)) {
      issues.push({
        severity: 'error',
        area: 'mastery',
        message: `Lesson ${lesson.id} ("${lesson.title}") has no curated Predict-rustc question in src/data/masteryBank.ts.`,
      });
      continue;
    }
    if (lessons.length >= 10) {
      const selfContainedCount = masteryQuestions.filter(
        (q) =>
          Array.isArray(q.lessons) &&
          q.lessons.includes(lesson.id) &&
          q.lessons.every((lid) => lid <= lesson.id)
      ).length;
      if (selfContainedCount < 2) {
        issues.push({
          severity: 'error',
          area: 'mastery',
          message: `Lesson ${lesson.id} ("${lesson.title}") only has ${selfContainedCount} self-contained curated Predict question(s) with lessons <= ${lesson.id}; at least 2 are required for offline progression.`,
        });
      }
    }
  }

  // Verify Training Camp challenge bank referential integrity when supplied
  if (campChallenges) {
    for (const challenge of campChallenges) {
      if (!VALID_NON_AUTO_SKILLS.has(challenge.skillFocus)) {
        issues.push({
          severity: 'error',
          area: 'mastery',
          message: `Training Camp challenge "${challenge.id}" has unknown skillFocus "${challenge.skillFocus}".`,
        });
      }
      if (!challenge.lessons || challenge.lessons.length === 0) {
        issues.push({
          severity: 'error',
          area: 'mastery',
          message: `Training Camp challenge "${challenge.id}" must reference at least one valid lesson ID.`,
        });
        continue;
      }
      for (const lid of challenge.lessons) {
        if (!seenLessonIds.has(lid)) {
          issues.push({
            severity: 'error',
            area: 'mastery',
            message: `Training Camp challenge "${challenge.id}" references unknown lesson ID ${lid}.`,
          });
        }
      }
    }
  }

  if (campConceptAxisLessonIds) {
    const axisSet = new Set(campConceptAxisLessonIds);
    for (const lesson of lessons) {
      if (!axisSet.has(lesson.id)) {
        issues.push({
          severity: 'error',
          area: 'mastery',
          message: `Training Camp CAMP_CONCEPT_AXES is missing Lesson ${lesson.id} ("${lesson.title}").`,
        });
      }
    }
    for (const axisLessonId of axisSet) {
      if (!seenLessonIds.has(axisLessonId)) {
        issues.push({
          severity: 'error',
          area: 'mastery',
          message: `Training Camp CAMP_CONCEPT_AXES references unknown lesson ID ${axisLessonId}.`,
        });
      }
    }
  }

  if (verifyMiniTask) {
    issues.push(...auditStarterCodeNotPreSolved(lessons, verifyMiniTask));
  }

  if (curatedDrills && lessons.length >= 10) {
    issues.push(
      ...auditOfflineProgressionSolvability({
        lessons,
        masteryQuestions,
        curatedDrills,
      })
    );
  }

  return issues;
}

