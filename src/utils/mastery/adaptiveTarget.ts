import { DIFFICULTY_META, SKILL_FOCUS_META } from '../../data/mastery/metadata.ts';
import { VALID_LESSON_META_ID_SET as VALID_LESSON_IDS } from '../../data/lessonMetaIndex.ts';
import type {
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  MasteryStats,
  PredictQuestion,
} from '../../types/workbench.ts';
import {
  computeSkillMasteryScore,
  getWeakMasterySkills,
  NON_AUTO_SKILL_KEYS,
  resolveDrillSkillFocus,
} from './masteryModel.ts';
import { isSkillRelevantToLessons } from './predictFilters.ts';

export type AdaptiveProblemFocusTag =
  | 'missed-transfer'
  | 'error-clinic'
  | 'weak-skill'
  | 'unverified-lesson'
  | 'cross-lesson-synthesis'
  | 'calibrated-next';

export interface AdaptiveProblemTarget {
  config: DrillConfig;
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  skillLabel: string;
  skillScorePct: number | null;
  rationale: string;
  focusTag: AdaptiveProblemFocusTag;
  targetMisconception?: string;
  targetErrorCodes: string[];
}

export interface AdaptiveTargetInput {
  stats: MasteryStats;
  activeLessonId: number;
  completedLessons?: readonly number[];
  errorCountsByLesson?: Record<number, Record<string, number>>;
  allQuestions?: readonly PredictQuestion[];
  filterLessonIds?: readonly number[];
  filterSkill?: DrillSkillFocus;
  filterDifficulty?: DrillDifficulty | 'all';
  now?: number;
}

const ERROR_CODE_SKILL_MAP: Record<string, Exclude<DrillSkillFocus, 'auto'>> = {
  E0384: 'mutability-shadowing',
  E0054: 'numeric-overflow-casts',
  E0604: 'unicode-scalars',
  E0277: 'array-types-bounds',
  E0369: 'operators-precedence-logic',
};

function calibrateDifficultyTier(params: {
  skillScorePct: number | null;
  lessonCount: number;
  independentTaskCount: number;
  explicitDifficulty?: DrillDifficulty | 'all';
}): DrillDifficulty {
  const { skillScorePct, lessonCount, independentTaskCount, explicitDifficulty } = params;
  if (explicitDifficulty && explicitDifficulty !== 'all') {
    return explicitDifficulty;
  }
  if (lessonCount >= 2 && (skillScorePct === null || skillScorePct >= 75)) {
    return 'spec-deep-dive';
  }
  if (skillScorePct === null) {
    return independentTaskCount >= 3 ? 'edge-case' : 'standard';
  }
  if (skillScorePct < 60) {
    return 'standard';
  }
  if (skillScorePct < 85) {
    return 'edge-case';
  }
  return 'spec-deep-dive';
}

/**
 * Pure diagnostic engine that computes the optimal next problem configuration (`DrillConfig`),
 * difficulty tier, skill target, and misconception rationale tailored to the learner's real-time
 * mastery profile, missed property takeaways, and recent `rustc` error history.
 */
export function computeAdaptiveProblemTarget(
  input: AdaptiveTargetInput
): AdaptiveProblemTarget {
  const {
    stats,
    activeLessonId,
    completedLessons = [],
    errorCountsByLesson = {},
    allQuestions = [],
    filterLessonIds = [],
    filterSkill = 'auto',
    filterDifficulty = 'all',
    now = Date.now(),
  } = input;

  const validActiveLesson = VALID_LESSON_IDS.has(activeLessonId) ? activeLessonId : 1;
  const scopedLessons =
    filterLessonIds.length > 0
      ? [...new Set(filterLessonIds.filter((id) => VALID_LESSON_IDS.has(id)))]
      : [];
  const knownLessons = [
    ...new Set([
      validActiveLesson,
      ...completedLessons.filter((id) => VALID_LESSON_IDS.has(id)),
    ]),
  ];

  const independentTaskCount = Object.values(stats.taskMastery ?? {}).filter(
    (ev) => ev.independence === 'independent'
  ).length;

  const getSkillScore = (skill: Exclude<DrillSkillFocus, 'auto'>): number | null => {
    const entry = stats.bySkill[skill];
    if (!entry || entry.answered <= 0) return null;
    return computeSkillMasteryScore(entry, now).effectivePct;
  };

  // Collect top error codes across scoped lessons or known lessons
  const errorScanLessons = scopedLessons.length > 0 ? scopedLessons : knownLessons;
  const rankedErrors: Array<{ lessonId: number; code: string; count: number }> = [];
  for (const lid of errorScanLessons) {
    const counts = errorCountsByLesson[lid] ?? {};
    for (const [code, count] of Object.entries(counts)) {
      if (count > 0) {
        rankedErrors.push({ lessonId: lid, code, count });
      }
    }
  }
  rankedErrors.sort((a, b) => b.count - a.count);
  const topErrorCodes = [...new Set(rankedErrors.map((e) => e.code))].slice(0, 3);

  // 1. Active Missed Question Transfer Check
  if (stats.missedQuestionIds.length > 0 && allQuestions.length > 0) {
    const questionById = new Map<string, PredictQuestion>();
    for (const q of allQuestions) questionById.set(q.id, q);

    const candidateMissed = [...stats.missedQuestionIds]
      .reverse()
      .map((id) => questionById.get(id))
      .filter((q): q is PredictQuestion => {
        if (!q) return false;
        if (filterSkill !== 'auto' && q.skillFocus !== filterSkill) return false;
        if (
          scopedLessons.length > 0 &&
          !q.lessons.some((lid) => scopedLessons.includes(lid))
        ) {
          return false;
        }
        return true;
      });

    if (candidateMissed.length > 0) {
      const targetQ = candidateMissed[0];
      const skillFocus = targetQ.skillFocus;
      const skillMeta = SKILL_FOCUS_META[skillFocus];
      const skillScorePct = getSkillScore(skillFocus);
      const lessonIds =
        scopedLessons.length > 0
          ? scopedLessons
          : targetQ.lessons.length > 0
            ? targetQ.lessons
            : [validActiveLesson];
      const difficulty = calibrateDifficultyTier({
        skillScorePct,
        lessonCount: lessonIds.length,
        independentTaskCount,
        explicitDifficulty: filterDifficulty,
      });
      const targetMisconception = targetQ.propertyTakeaway;
      return {
        config: {
          lessonIds,
          difficulty,
          skillFocus,
          targetMisconception,
        },
        skillFocus,
        skillLabel: skillMeta.shortLabel,
        skillScorePct,
        rationale: `Transfer check for missed ${skillMeta.shortLabel} rule${
          skillScorePct !== null ? ` (${skillScorePct}% mastery)` : ''
        }`,
        focusTag: 'missed-transfer',
        targetMisconception,
        targetErrorCodes: topErrorCodes,
      };
    }
  }

  // 2. Recent rustc Compiler Diagnostic Clinic
  if (rankedErrors.length > 0) {
    const topErr = rankedErrors[0];
    const mappedSkill =
      ERROR_CODE_SKILL_MAP[topErr.code] ??
      resolveDrillSkillFocus({ lessonIds: [topErr.lessonId], skillFocus: 'auto' });
    const skillFocus = filterSkill !== 'auto' ? filterSkill : mappedSkill;

    if (
      filterSkill === 'auto' ||
      isSkillRelevantToLessons(skillFocus, [topErr.lessonId], allQuestions)
    ) {
      const skillMeta = SKILL_FOCUS_META[skillFocus];
      const skillScorePct = getSkillScore(skillFocus);
      const lessonIds = scopedLessons.length > 0 ? scopedLessons : [topErr.lessonId];
      const difficulty = calibrateDifficultyTier({
        skillScorePct,
        lessonCount: lessonIds.length,
        independentTaskCount,
        explicitDifficulty: filterDifficulty,
      });
      const targetMisconception = `Resolve recurring rustc ${topErr.code} diagnostic in Lesson ${topErr.lessonId} (${skillMeta.shortLabel})`;
      return {
        config: {
          lessonIds,
          difficulty,
          skillFocus,
          targetMisconception,
        },
        skillFocus,
        skillLabel: skillMeta.shortLabel,
        skillScorePct,
        rationale: `Targeted clinic for recent rustc ${topErr.code} error (${topErr.count}× in L${topErr.lessonId})`,
        focusTag: 'error-clinic',
        targetMisconception,
        targetErrorCodes: topErrorCodes,
      };
    }
  }

  // 3. Weak or Stale Skill Reinforcement (< 80% effective mastery or overdue for review)
  const weakSkills = getWeakMasterySkills(stats, NON_AUTO_SKILL_KEYS.length, now).filter(
    (skill) => {
      if (filterSkill !== 'auto' && skill !== filterSkill) return false;
      if (
        scopedLessons.length > 0 &&
        !isSkillRelevantToLessons(skill, scopedLessons, allQuestions)
      ) {
        return false;
      }
      return true;
    }
  );

  if (weakSkills.length > 0) {
    const skillFocus = weakSkills[0];
    const skillMeta = SKILL_FOCUS_META[skillFocus];
    const scoreObj = computeSkillMasteryScore(stats.bySkill[skillFocus], now);
    const skillScorePct = scoreObj.samples > 0 ? scoreObj.effectivePct : null;
    const candidateLessons =
      scopedLessons.length > 0
        ? scopedLessons
        : skillMeta.lessons.filter((lid) => knownLessons.includes(lid));
    const lessonIds =
      candidateLessons.length > 0
        ? candidateLessons.slice(0, 2)
        : [skillMeta.lessons[0] ?? validActiveLesson];
    const difficulty = calibrateDifficultyTier({
      skillScorePct,
      lessonCount: lessonIds.length,
      independentTaskCount,
      explicitDifficulty: filterDifficulty,
    });
    const targetMisconception = `Strengthen ${skillMeta.label} (${skillScorePct ?? 0}% rolling mastery)`;
    return {
      config: {
        lessonIds,
        difficulty,
        skillFocus,
        targetMisconception,
      },
      skillFocus,
      skillLabel: skillMeta.shortLabel,
      skillScorePct,
      rationale: scoreObj.isStaleReviewDue
        ? `Spaced retention check for ${skillMeta.shortLabel} (${skillScorePct}% mastery)`
        : `Reinforcing weak spot: ${skillMeta.shortLabel} (${skillScorePct}% mastery → ${DIFFICULTY_META[difficulty].shortLabel})`,
      focusTag: 'weak-skill',
      targetMisconception,
      targetErrorCodes: topErrorCodes,
    };
  }

  // 4. Unverified Completed Lesson Cold Check
  const passedSet = new Set(stats.passedQuestionIds ?? []);
  const passedLessons = new Set<number>();
  for (const q of allQuestions) {
    if (passedSet.has(q.id)) {
      for (const lid of q.lessons) passedLessons.add(lid);
    }
  }
  const unverifiedLessons = completedLessons.filter((lid) => {
    if (!VALID_LESSON_IDS.has(lid) || passedLessons.has(lid)) return false;
    if (scopedLessons.length > 0 && !scopedLessons.includes(lid)) return false;
    return true;
  });

  if (unverifiedLessons.length > 0) {
    const targetLessonId = unverifiedLessons.includes(validActiveLesson)
      ? validActiveLesson
      : unverifiedLessons[0];
    const resolvedSkill =
      filterSkill !== 'auto'
        ? filterSkill
        : resolveDrillSkillFocus({ lessonIds: [targetLessonId], skillFocus: 'auto' });
    const skillMeta = SKILL_FOCUS_META[resolvedSkill];
    const skillScorePct = getSkillScore(resolvedSkill);
    const difficulty = filterDifficulty !== 'all' ? filterDifficulty : 'edge-case';
    const targetMisconception = `Verify independent cold recall for completed Lesson ${targetLessonId} (${skillMeta.shortLabel})`;
    return {
      config: {
        lessonIds: [targetLessonId],
        difficulty,
        skillFocus: resolvedSkill,
        targetMisconception,
      },
      skillFocus: resolvedSkill,
      skillLabel: skillMeta.shortLabel,
      skillScorePct,
      rationale: `Cold mastery verification for completed Lesson ${targetLessonId} (${skillMeta.shortLabel})`,
      focusTag: 'unverified-lesson',
      targetMisconception,
      targetErrorCodes: topErrorCodes,
    };
  }

  // 4b. MC-Only Capped Skill -> Push Independent Coding Proof to Break 85% Ceiling
  const mcCappedSkill = NON_AUTO_SKILL_KEYS.find((skill) => {
    if (filterSkill !== 'auto' && skill !== filterSkill) return false;
    const entry = stats.bySkill[skill];
    if (!entry || entry.answered <= 0) return false;
    if (
      scopedLessons.length > 0 &&
      !isSkillRelevantToLessons(skill, scopedLessons, allQuestions)
    ) {
      return false;
    }
    return computeSkillMasteryScore(entry, now).cappedByMcOnly;
  });

  if (mcCappedSkill) {
    const skillMeta = SKILL_FOCUS_META[mcCappedSkill];
    const scoreObj = computeSkillMasteryScore(stats.bySkill[mcCappedSkill], now);
    const candidateLessons =
      scopedLessons.length > 0
        ? scopedLessons
        : skillMeta.lessons.filter((lid) => knownLessons.includes(lid));
    const lessonIds =
      candidateLessons.length > 0
        ? candidateLessons.slice(0, 2)
        : [skillMeta.lessons[0] ?? validActiveLesson];
    const difficulty = filterDifficulty !== 'all' ? filterDifficulty : 'edge-case';
    const targetMisconception = `Prove independent Rust writing on ${skillMeta.label} to unlock 90–100% mastery (currently capped at 85% MC-only)`;
    return {
      config: {
        lessonIds,
        difficulty,
        skillFocus: mcCappedSkill,
        targetMisconception,
      },
      skillFocus: mcCappedSkill,
      skillLabel: skillMeta.shortLabel,
      skillScorePct: scoreObj.effectivePct,
      rationale: `${skillMeta.shortLabel} capped at 85% (MC-only) — verify with a coding drill or independent task`,
      focusTag: 'calibrated-next',
      targetMisconception,
      targetErrorCodes: topErrorCodes,
    };
  }

  // 5. High-Mastery Cross-Lesson Spec Deep-Dive Synthesis
  const practicedSkills = NON_AUTO_SKILL_KEYS.filter(
    (s) => (stats.bySkill[s]?.answered ?? 0) > 0
  );
  const allPracticedStrong =
    practicedSkills.length > 0 &&
    practicedSkills.every((s) => (getSkillScore(s) ?? 0) >= 80);

  if (
    (allPracticedStrong || completedLessons.length >= 3) &&
    scopedLessons.length !== 1 &&
    (filterDifficulty === 'all' || filterDifficulty === 'spec-deep-dive')
  ) {
    const synthesisLessons =
      scopedLessons.length >= 2
        ? scopedLessons.slice(0, 2)
        : knownLessons.length >= 2
          ? [validActiveLesson, knownLessons.find((id) => id !== validActiveLesson) ?? 1]
          : [validActiveLesson];

    if (synthesisLessons.length >= 2) {
      const skillFocus: Exclude<DrillSkillFocus, 'auto'> =
        filterSkill !== 'auto' ? filterSkill : 'compound-nesting';
      const skillMeta = SKILL_FOCUS_META[skillFocus];
      const skillScorePct = getSkillScore(skillFocus);
      const targetMisconception = `Cross-lesson spec synthesis combining L${synthesisLessons.join(' + L')}`;
      return {
        config: {
          lessonIds: synthesisLessons,
          difficulty: 'spec-deep-dive',
          skillFocus,
          targetMisconception,
        },
        skillFocus,
        skillLabel: skillMeta.shortLabel,
        skillScorePct,
        rationale: `Mastery push: Cross-lesson Spec Deep-Dive (L${synthesisLessons.join(' + L')})`,
        focusTag: 'cross-lesson-synthesis',
        targetMisconception,
        targetErrorCodes: topErrorCodes,
      };
    }
  }

  // 6. Default Calibrated Next Target for Active Scope
  const fallbackLessons = scopedLessons.length > 0 ? scopedLessons : [validActiveLesson];
  const fallbackSkill: Exclude<DrillSkillFocus, 'auto'> =
    filterSkill !== 'auto'
      ? filterSkill
      : resolveDrillSkillFocus({ lessonIds: fallbackLessons, skillFocus: 'auto' });
  const skillMeta = SKILL_FOCUS_META[fallbackSkill];
  const skillScorePct = getSkillScore(fallbackSkill);
  const difficulty = calibrateDifficultyTier({
    skillScorePct,
    lessonCount: fallbackLessons.length,
    independentTaskCount,
    explicitDifficulty: filterDifficulty,
  });

  return {
    config: {
      lessonIds: fallbackLessons,
      difficulty,
      skillFocus: fallbackSkill,
    },
    skillFocus: fallbackSkill,
    skillLabel: skillMeta.shortLabel,
    skillScorePct,
    rationale: `Calibrated for L${fallbackLessons.join('+L')} · ${skillMeta.shortLabel}${
      skillScorePct !== null ? ` (${skillScorePct}% mastery)` : ''
    } → ${DIFFICULTY_META[difficulty].shortLabel}`,
    focusTag: 'calibrated-next',
    targetErrorCodes: topErrorCodes,
  };
}
