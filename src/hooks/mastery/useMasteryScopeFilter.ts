import { useMemo } from 'react';
import { DIFFICULTY_META, SKILL_FOCUS_META } from '../../data/masteryBank';
import {
  filterPredictQuestions,
  getAvailableSkillsForScope,
  getAvailableTiersForScope,
} from '../../utils/masteryEngine';
import type { DarkSelectOption } from '../../components/DarkSelect';
import { formatSkillLessonBadge } from '../../components/mastery/masteryShared';
import type {
  DrillDifficulty,
  DrillSkillFocus,
  LessonSpec,
  PredictQuestion,
} from '../../types/workbench';

export interface UseMasteryScopeFilterParams {
  activeLessonId: number;
  lessons: LessonSpec[];
  unlockedLessonIds?: number[];
  maxUnlockedLessonId?: number;
  selectedLessonIds: number[];
  selectedDifficulty: DrillDifficulty | 'all';
  selectedSkill: DrillSkillFocus;
  allQuestions: PredictQuestion[];
  missedOnly?: boolean;
  missedQuestionIds?: string[];
  allTiersLabel?: string;
  allTiersTriggerLabel?: string;
  allTiersDescription?: string;
  disableEmptyOptions?: boolean;
}

/**
 * Shared scope & filter derivation hook for Predict rustc and Timed Sprint sessions.
 * Centralizes unlocked-lesson clamping, frontier lesson resolution, and dynamic
 * Difficulty Tier / Skill Focus dropdown option lists.
 */
export function useMasteryScopeFilter({
  activeLessonId,
  lessons,
  unlockedLessonIds,
  maxUnlockedLessonId,
  selectedLessonIds,
  selectedDifficulty,
  selectedSkill,
  allQuestions,
  missedOnly = false,
  missedQuestionIds = [],
  allTiersLabel = 'All Tiers',
  allTiersTriggerLabel,
  allTiersDescription = 'Include Standard, Edge Case, and Spec Deep-Dive problems.',
  disableEmptyOptions = false,
}: UseMasteryScopeFilterParams) {
  const unlockedList = useMemo(
    () =>
      unlockedLessonIds && unlockedLessonIds.length > 0
        ? unlockedLessonIds
        : lessons.map((l) => l.id),
    [unlockedLessonIds, lessons]
  );

  const unlockedSet = useMemo(() => new Set(unlockedList), [unlockedList]);

  const frontierLessonId =
    maxUnlockedLessonId ?? unlockedList[unlockedList.length - 1] ?? activeLessonId;

  const effectiveLessonIds = useMemo(() => {
    if (missedOnly && selectedLessonIds.length === 0) return [];
    const safeExplicit = selectedLessonIds.filter((id) => unlockedSet.has(id));
    if (safeExplicit.length > 0) return safeExplicit;
    return unlockedList.length < lessons.length ? unlockedList : [];
  }, [missedOnly, selectedLessonIds, unlockedSet, unlockedList, lessons.length]);

  const availableSkills = useMemo(
    () =>
      getAvailableSkillsForScope(allQuestions, {
        lessonIds: effectiveLessonIds,
        difficulty: selectedDifficulty,
        missedOnly,
        missedIds: missedQuestionIds,
      }),
    [allQuestions, effectiveLessonIds, selectedDifficulty, missedOnly, missedQuestionIds]
  );

  const availableTiers = useMemo(
    () =>
      getAvailableTiersForScope(allQuestions, {
        lessonIds: effectiveLessonIds,
        skillFocus: selectedSkill,
        missedOnly,
        missedIds: missedQuestionIds,
      }),
    [allQuestions, effectiveLessonIds, selectedSkill, missedOnly, missedQuestionIds]
  );

  const tierOptions = useMemo<DarkSelectOption<DrillDifficulty | 'all'>[]>(
    () =>
      availableTiers.map((tier) =>
        tier.key === 'all'
          ? {
              value: 'all',
              label: allTiersLabel,
              ...(allTiersTriggerLabel ? { triggerLabel: allTiersTriggerLabel } : {}),
              description: allTiersDescription,
              count: tier.count,
            }
          : {
              value: tier.key,
              label: DIFFICULTY_META[tier.key].label,
              triggerLabel: DIFFICULTY_META[tier.key].shortLabel,
              description: DIFFICULTY_META[tier.key].description,
              count: tier.count,
              ...(disableEmptyOptions
                ? { disabled: tier.count === 0 && selectedDifficulty !== tier.key }
                : {}),
            }
      ),
    [
      allTiersDescription,
      allTiersLabel,
      allTiersTriggerLabel,
      availableTiers,
      disableEmptyOptions,
      selectedDifficulty,
    ]
  );

  const skillOptions = useMemo<DarkSelectOption<DrillSkillFocus>[]>(() => {
    const allCount = filterPredictQuestions(allQuestions, {
      lessonIds: effectiveLessonIds,
      difficulty: selectedDifficulty,
      missedOnly,
      missedIds: missedQuestionIds,
    }).length;
    const relevantSkills = availableSkills.filter(
      (s) => s.relevant || s.key === selectedSkill
    );

    return [
      {
        value: 'auto',
        label:
          selectedLessonIds.length === 1
            ? `All L${selectedLessonIds[0]} Skills`
            : 'All Relevant Skills',
        triggerLabel: 'All Skills',
        description:
          selectedLessonIds.length === 0
            ? 'Draws across every property covered by the selected topics.'
            : `All properties applicable to ${selectedLessonIds.map((id) => `L${id}`).join(', ')}.`,
        count: allCount,
      },
      ...relevantSkills.map((item) => ({
        value: item.key,
        label: SKILL_FOCUS_META[item.key].label,
        triggerLabel: SKILL_FOCUS_META[item.key].shortLabel,
        description: SKILL_FOCUS_META[item.key].description,
        meta: formatSkillLessonBadge(item.lessons, lessons.length),
        count: item.count,
        ...(disableEmptyOptions
          ? { disabled: item.count === 0 && selectedSkill !== item.key }
          : {}),
      })),
    ];
  }, [
    allQuestions,
    availableSkills,
    disableEmptyOptions,
    effectiveLessonIds,
    lessons.length,
    missedOnly,
    missedQuestionIds,
    selectedDifficulty,
    selectedLessonIds,
    selectedSkill,
  ]);

  return {
    unlockedList,
    unlockedSet,
    frontierLessonId,
    effectiveLessonIds,
    availableSkills,
    availableTiers,
    tierOptions,
    skillOptions,
  };
}
