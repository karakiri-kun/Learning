import type { CampCuratedCodingDrill } from '../../data/mastery/camp/scalarCompoundCuratedDrills.ts';
import type {
  LessonSpec,
  PredictQuestion,
  RustExecuteResult,
  TaskVerificationResult,
} from '../../types/workbench.ts';
import type { CurriculumIntegrityIssue } from '../curriculumIntegrity.ts';
import {
  evaluateCurriculumGates,
  getRequiredSynthesisLessonBreadth,
  isSynthesisCheckpointLesson,
  SYNTHESIS_GATE_MIN_SPRINT_ROUNDS,
} from '../mastery/masteryGate.ts';
import { DEFAULT_MASTERY_STATS } from '../mastery/masteryModel.ts';
import {
  recordCompletedSprint,
  recordDrillPassOutcome,
  recordMasteryOutcome,
  recordTaskCompletionEvidence,
} from '../mastery/masteryScoring.ts';
import { detectForbiddenRustConcepts } from '../specGuard.ts';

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

  let stats = { ...DEFAULT_MASTERY_STATS };
  const completedTaskIds: string[] = [];
  const now = 1_700_000_000_000;

  for (let idx = 0; idx < lessons.length; idx++) {
    const lesson = lessons[idx];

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

    const selfContainedQuestions = masteryQuestions.filter(
      (q) => q.lessons.includes(lesson.id) && q.lessons.every((lid) => lid <= lesson.id)
    );
    const primarySkillSelfContained = masteryQuestions.filter(
      (q) =>
        (q.skillFocus === lesson.primarySkill || q.lessons.includes(lesson.id)) &&
        q.lessons.every((lid) => lid <= lesson.id)
    );

    for (const q of [...selfContainedQuestions, ...primarySkillSelfContained]) {
      stats = recordMasteryOutcome(stats, q, true, now);
    }

    const eligibleLessonDrills = curatedDrills.filter(
      (d) => d.lessons.includes(lesson.id) && d.lessons.every((lid) => lid <= lesson.id)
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

    const startLessonId = lessons[0]?.id ?? 1;
    if (isSynthesisCheckpointLesson(lesson.id) && lesson.id >= startLessonId + 1) {
      const combinedDrills = curatedDrills.filter(
        (d) =>
          d.lessons.includes(lesson.id) &&
          d.lessons.some((lid) => lid >= startLessonId && lid < lesson.id) &&
          d.lessons.every((lid) => lid <= lesson.id)
      );
      if (combinedDrills.length === 0) {
        issues.push({
          severity: 'error',
          area: 'mastery',
          message: `Synthesis checkpoint Lesson ${lesson.id} ("${lesson.title}") has no offline combined coding drill uniting Lesson ${lesson.id} with an earlier lesson in ${startLessonId}..${lesson.id - 1}.`,
        });
      }

      const cumulativeBank = masteryQuestions.filter(
        (q) =>
          q.lessons.some((lid) => lid >= startLessonId && lid <= lesson.id) &&
          q.lessons.every((lid) => lid <= lesson.id)
      );
      const coveredCumulativeLessons = [
        ...new Set(
          cumulativeBank
            .flatMap((q) => q.lessons)
            .filter((lid) => lid >= startLessonId && lid <= lesson.id)
        ),
      ];
      const minBreadth = getRequiredSynthesisLessonBreadth(lesson.id, startLessonId);
      if (
        cumulativeBank.length < SYNTHESIS_GATE_MIN_SPRINT_ROUNDS ||
        !coveredCumulativeLessons.includes(lesson.id) ||
        coveredCumulativeLessons.length < minBreadth
      ) {
        issues.push({
          severity: 'error',
          area: 'mastery',
          message: `Synthesis checkpoint Lesson ${lesson.id} lacks enough self-contained Predict questions across Lessons ${startLessonId}..${lesson.id} to form a ${SYNTHESIS_GATE_MIN_SPRINT_ROUNDS}-round synthesis exam covering >= ${minBreadth} lessons.`,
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
