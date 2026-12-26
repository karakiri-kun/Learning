import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCachedFullLessons } from '../data/curriculumLoader';
import {
  getAdjacentLessonMeta,
  PLACEHOLDER_LESSON_SPECS,
} from '../data/lessonMetaIndex';
import { SKILL_FOCUS_META } from '../data/mastery/metadata';
import { evaluateLessonMicroSkills, getMicroSkillById } from '../data/rustKcIndex';
import type { LeftPaneTab } from '../components/LessonPane';
import { buildCumulativeLessonRange } from '../utils/mastery/masteryGate';
import { reconcileDrillConfigForLessons } from '../utils/mastery/predictFilters';
import type { NextBestAction } from '../utils/guideMasteryDirective';
import type { MentorAction } from '../utils/mentorEngine';
import type {
  CurriculumGateSnapshot,
  DrillConfig,
  LessonSpec,
  MasteryNavigationRequest,
  MasteryStats,
  MiniTask,
} from '../types/workbench';

interface UseWorkbenchNavigationParams {
  activeLesson: LessonSpec;
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  gateSnapshot: CurriculumGateSnapshot;
  errorCountsByLesson: Record<number, Record<string, number>>;
  masteryStats: MasteryStats;
  onSelectLesson: (id: number) => void;
  onLoadTaskForLesson: (
    task: MiniTask,
    targetLessonId?: number,
    options?: { forceStarter?: boolean }
  ) => void;
  onLoadPracticeCode: (code: string, title: string) => void;
  onCallTutor: (mode: 'scratch-challenge' | 'fix-bug' | 'check-code', config?: DrillConfig) => void;
  onClearTutorAndQuirkErrors: () => void;
  onClearQuirkError: () => void;
}

export function useWorkbenchNavigation({
  activeLesson,
  completedTaskIds,
  gateSnapshot,
  errorCountsByLesson,
  masteryStats,
  onSelectLesson,
  onLoadTaskForLesson,
  onLoadPracticeCode,
  onCallTutor,
  onClearTutorAndQuirkErrors,
  onClearQuirkError,
}: UseWorkbenchNavigationParams) {
  const [leftPaneTab, setLeftPaneTab] = useState<LeftPaneTab>('lesson');
  const [mobilePane, setMobilePane] = useState<'lesson' | 'editor' | 'output'>('lesson');
  const [masteryNavRequest, setMasteryNavRequest] = useState<MasteryNavigationRequest | null>(null);
  const [quirkPrefillRequest, setQuirkPrefillRequest] = useState<{
    text: string;
    seq: number;
  } | null>(null);
  const [drillConfig, setDrillConfig] = useState<DrillConfig>(() => ({
    lessonIds: [activeLesson.id],
    difficulty: 'standard',
    skillFocus: 'auto',
  }));

  // Keep single-lesson drillConfig aligned when learner switches active lesson, while preserving multi-lesson mixes
  useEffect(() => {
    setDrillConfig((prev) =>
      prev.lessonIds.length === 1 && prev.lessonIds[0] !== activeLesson.id
        ? reconcileDrillConfigForLessons(prev, [activeLesson.id])
        : prev
    );
  }, [activeLesson.id]);

  const handleRunDrill = useCallback(
    (
      mode: 'scratch-challenge' | 'fix-bug' | 'check-code',
      configOverride?: DrillConfig
    ) => {
      const targetConfig = configOverride ?? drillConfig;
      if (configOverride) {
        setDrillConfig(configOverride);
      }
      if (mode === 'check-code') {
        setMobilePane('output');
      }
      onCallTutor(mode, targetConfig);
    },
    [drillConfig, onCallTutor]
  );

  const unlockedLessonSet = useMemo(
    () => new Set(gateSnapshot.unlockedLessonIds),
    [gateSnapshot.unlockedLessonIds]
  );

  const resolveLessonTargetKc = useCallback(
    (lessonId: number, explicitMicroSkillId?: string) =>
      getMicroSkillById(explicitMicroSkillId) ??
      evaluateLessonMicroSkills({
        lessonId,
        verifiedTaskIds: completedTaskIds,
        passedPredictIds: masteryStats.passedQuestionIds,
        solvedDrillIds: masteryStats.solvedDrillIds,
        drillPassHistory: masteryStats.drillPassHistory,
      }).nextTargetMicroSkill,
    [completedTaskIds, masteryStats.drillPassHistory, masteryStats.passedQuestionIds, masteryStats.solvedDrillIds]
  );

  const handleStartLessonMasteryPredict = useCallback(
    (lessonId: number = activeLesson.id, microSkillId?: string) => {
      const targetId = unlockedLessonSet.has(lessonId)
        ? lessonId
        : gateSnapshot.maxUnlockedLessonId;
      const lessons = getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS;
      const targetLesson = lessons.find((l) => l.id === targetId) ?? activeLesson;
      const targetKc = resolveLessonTargetKc(targetLesson.id, microSkillId);
      setLeftPaneTab('mastery');
      setMobilePane('lesson');
      onClearTutorAndQuirkErrors();
      setMasteryNavRequest({
        seq: Date.now(),
        subTab: 'predict',
        lessonIds: [targetId],
        skillFocus: targetKc?.parentSkill ?? targetLesson.primarySkill,
        ...(targetKc?.id ? { microSkillId: targetKc.id } : microSkillId ? { microSkillId } : {}),
        missedOnly: false,
      });
    },
    [activeLesson, gateSnapshot.maxUnlockedLessonId, onClearTutorAndQuirkErrors, resolveLessonTargetKc, unlockedLessonSet]
  );

  const handleStartLessonMasteryDrill = useCallback(
    (lessonId: number = activeLesson.id, explicitMicroSkillId?: string) => {
      const targetId = unlockedLessonSet.has(lessonId)
        ? lessonId
        : gateSnapshot.maxUnlockedLessonId;
      const lessons = getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS;
      const targetLesson = lessons.find((l) => l.id === targetId) ?? activeLesson;
      const topError = Object.entries(errorCountsByLesson[targetLesson.id] ?? {}).sort(
        (a, b) => b[1] - a[1]
      )[0]?.[0];
      const skillMeta = SKILL_FOCUS_META[targetLesson.primarySkill];
      const targetKc = resolveLessonTargetKc(targetLesson.id, explicitMicroSkillId);
      const nextConfig: DrillConfig = {
        lessonIds: [targetLesson.id],
        skillFocus: targetKc?.parentSkill ?? targetLesson.primarySkill,
        microSkillId: targetKc?.id,
        difficulty: 'standard',
        targetMisconception: targetKc
          ? `${targetKc.code} · ${targetKc.shortLabel} (${targetKc.specRef}): ${targetKc.invariant}`
          : topError
            ? `Address recent ${topError} compiler error while practicing ${skillMeta.label}`
            : `Master ${skillMeta.label} for Lesson ${targetLesson.id} Mastery Gate`,
      };
      setDrillConfig(nextConfig);
      setLeftPaneTab('mastery');
      setMobilePane('lesson');
      onClearTutorAndQuirkErrors();
      setMasteryNavRequest({
        seq: Date.now(),
        subTab: 'drills',
        lessonIds: [targetLesson.id],
        skillFocus: nextConfig.skillFocus,
        microSkillId: targetKc?.id,
      });
      onCallTutor('scratch-challenge', nextConfig);
    },
    [activeLesson, errorCountsByLesson, gateSnapshot.maxUnlockedLessonId, onCallTutor, onClearTutorAndQuirkErrors, resolveLessonTargetKc, unlockedLessonSet]
  );

  const handleStartSynthesisSprint = useCallback(
    (upToLessonId: number = activeLesson.id) => {
      const firstLessonId = gateSnapshot.unlockedLessonIds[0] ?? 1;
      const clampedUpTo = Math.min(
        Math.max(firstLessonId, upToLessonId),
        gateSnapshot.maxUnlockedLessonId
      );
      const lessonIds = buildCumulativeLessonRange(clampedUpTo, firstLessonId);
      setLeftPaneTab('mastery');
      setMobilePane('lesson');
      onClearTutorAndQuirkErrors();
      setMasteryNavRequest({
        seq: Date.now(),
        subTab: 'sprint',
        lessonIds,
        synthesisUpToLessonId: clampedUpTo,
      });
    },
    [activeLesson.id, gateSnapshot.maxUnlockedLessonId, gateSnapshot.unlockedLessonIds, onClearTutorAndQuirkErrors]
  );

  const handleStartSynthesisDrill = useCallback(
    (upToLessonId: number = activeLesson.id) => {
      const firstLessonId = gateSnapshot.unlockedLessonIds[0] ?? 1;
      const clampedUpTo = Math.min(
        Math.max(firstLessonId, upToLessonId),
        gateSnapshot.maxUnlockedLessonId
      );
      const lessonIds = buildCumulativeLessonRange(clampedUpTo, firstLessonId);
      const displayUpTo = clampedUpTo - firstLessonId + 1;
      const nextConfig: DrillConfig = {
        lessonIds,
        skillFocus: 'auto',
        difficulty: 'edge-case',
        targetMisconception: `Synthesize Lessons 1–${displayUpTo} concepts together under rustc`,
      };
      setDrillConfig(nextConfig);
      setLeftPaneTab('mastery');
      setMobilePane('lesson');
      onClearTutorAndQuirkErrors();
      setMasteryNavRequest({
        seq: Date.now(),
        subTab: 'drills',
        lessonIds,
        skillFocus: 'auto',
        synthesisUpToLessonId: clampedUpTo,
      });
      onCallTutor('scratch-challenge', nextConfig);
    },
    [activeLesson.id, gateSnapshot.maxUnlockedLessonId, gateSnapshot.unlockedLessonIds, onCallTutor, onClearTutorAndQuirkErrors]
  );

  const handleReviewMissedQueue = useCallback(() => {
    setLeftPaneTab('mastery');
    setMobilePane('lesson');
    onClearTutorAndQuirkErrors();
    setMasteryNavRequest({ seq: Date.now(), subTab: 'predict', missedOnly: true });
  }, [onClearTutorAndQuirkErrors]);

  const handleVerifyLessonMastery = useCallback(() => {
    handleStartLessonMasteryPredict(activeLesson.id);
  }, [activeLesson.id, handleStartLessonMasteryPredict]);

  const handleExecuteNextBestAction = useCallback(
    (action: NextBestAction) => {
      if (action.kind === 'reverify-upgraded-task') {
        const lessons = getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS;
        const targetLesson =
          lessons.find((l) => l.id === action.lessonId) ?? activeLesson;
        const targetTask = action.taskId
          ? targetLesson.miniTasks.find((t) => t.id === action.taskId)
          : targetLesson.miniTasks[0];
        if (targetTask) {
          onLoadTaskForLesson(targetTask, targetLesson.id, { forceStarter: true });
          setLeftPaneTab('lesson');
          return;
        }
        if (targetLesson.id !== activeLesson.id) {
          onSelectLesson(targetLesson.id);
        }
        setLeftPaneTab('lesson');
        setMobilePane('lesson');
        return;
      }

      if (action.kind === 'review-missed') {
        setLeftPaneTab('mastery');
        setMobilePane('lesson');
        setMasteryNavRequest({
          seq: Date.now(),
          subTab: 'predict',
          missedOnly: true,
        });
        return;
      }

      if (action.kind === 'reinforce-skill') {
        const rawTargetLessons = action.skillFocus
          ? [...SKILL_FOCUS_META[action.skillFocus].lessons]
          : [action.lessonId];
        const unlockedTargets = rawTargetLessons.filter((id) => unlockedLessonSet.has(id));
        const targetLessons =
          unlockedTargets.length > 0 ? unlockedTargets : [activeLesson.id];
        const nextConfig: DrillConfig = {
          lessonIds: targetLessons,
          skillFocus: action.skillFocus ?? 'auto',
          ...(action.microSkillId ? { microSkillId: action.microSkillId } : {}),
          difficulty: 'standard',
          targetMisconception: action.detail,
        };
        setDrillConfig(nextConfig);
        setLeftPaneTab('mastery');
        setMobilePane('lesson');
        setMasteryNavRequest({
          seq: Date.now(),
          subTab: 'drills',
          lessonIds: targetLessons,
          skillFocus: action.skillFocus,
          ...(action.microSkillId ? { microSkillId: action.microSkillId } : {}),
        });
        onCallTutor('scratch-challenge', nextConfig);
        return;
      }

      if (action.kind === 'verify-lesson-mastery') {
        handleStartLessonMasteryPredict(action.lessonId, action.microSkillId);
        return;
      }

      if (action.kind === 'synthesis-exam') {
        handleStartSynthesisSprint(action.synthesisUpToLessonId ?? action.lessonId);
        return;
      }

      if (action.kind === 'synthesis-drill') {
        handleStartSynthesisDrill(action.synthesisUpToLessonId ?? action.lessonId);
        return;
      }

      if (action.kind === 'continue-task') {
        const lessons = getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS;
        const targetLesson =
          lessons.find((l) => l.id === action.lessonId) ?? activeLesson;
        if (!unlockedLessonSet.has(targetLesson.id)) return;
        const targetTask = action.taskId
          ? targetLesson.miniTasks.find((t) => t.id === action.taskId)
          : targetLesson.miniTasks[0];
        if (targetTask) {
          onLoadTaskForLesson(targetTask, targetLesson.id);
          setLeftPaneTab('lesson');
        } else {
          if (targetLesson.id !== activeLesson.id) {
            onSelectLesson(targetLesson.id);
          }
          setLeftPaneTab('lesson');
          setMobilePane('lesson');
        }
        return;
      }

      if (action.kind === 'next-lesson') {
        if (!unlockedLessonSet.has(action.lessonId)) return;
        onSelectLesson(action.lessonId);
        setLeftPaneTab('lesson');
        setMobilePane('lesson');
        return;
      }

      if (action.kind === 'timed-sprint') {
        handleStartSynthesisSprint(action.synthesisUpToLessonId ?? gateSnapshot.maxUnlockedLessonId);
      }
    },
    [activeLesson, gateSnapshot.maxUnlockedLessonId, handleStartLessonMasteryPredict, handleStartSynthesisDrill, handleStartSynthesisSprint, onCallTutor, onLoadTaskForLesson, onSelectLesson, unlockedLessonSet]
  );

  const handleExecuteMentorAction = useCallback(
    (action: MentorAction) => {
      if (action.kind === 'load-task' && action.taskId) {
        const lessons = getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS;
        const targetLesson =
          lessons.find((l) => l.miniTasks.some((t) => t.id === action.taskId)) ??
          activeLesson;
        if (!unlockedLessonSet.has(targetLesson.id)) return;
        const targetTask = targetLesson.miniTasks.find((t) => t.id === action.taskId);
        if (!targetTask) return;
        onLoadTaskForLesson(targetTask, targetLesson.id);
        setLeftPaneTab('lesson');
        return;
      }

      if (action.kind === 'open-lesson' && action.lessonId) {
        if (!unlockedLessonSet.has(action.lessonId)) return;
        onSelectLesson(action.lessonId);
        setLeftPaneTab('lesson');
        setMobilePane('lesson');
        return;
      }

      if (action.kind === 'open-predict') {
        const unlockedTarget =
          action.lessonId && unlockedLessonSet.has(action.lessonId)
            ? [action.lessonId]
            : undefined;
        setLeftPaneTab('mastery');
        setMobilePane('lesson');
        setMasteryNavRequest({
          seq: Date.now(),
          subTab: 'predict',
          lessonIds: unlockedTarget,
          skillFocus: action.skillFocus,
          missedOnly: Boolean(action.missedOnly),
        });
        return;
      }

      if (action.kind === 'generate-drill') {
        const rawLessonIds =
          action.lessonIds && action.lessonIds.length > 0
            ? action.lessonIds
            : action.skillFocus && action.skillFocus !== 'auto'
              ? [...SKILL_FOCUS_META[action.skillFocus].lessons]
              : [activeLesson.id];
        const filteredUnlocked = rawLessonIds.filter((id) => unlockedLessonSet.has(id));
        const nextLessonIds =
          filteredUnlocked.length > 0 ? filteredUnlocked : [activeLesson.id];
        const nextConfig: DrillConfig = {
          lessonIds: nextLessonIds,
          skillFocus: action.skillFocus ?? 'auto',
          difficulty: action.difficulty ?? 'edge-case',
        };
        setLeftPaneTab('mastery');
        setMobilePane('lesson');
        setMasteryNavRequest({
          seq: Date.now(),
          subTab: 'drills',
          lessonIds: nextLessonIds,
          skillFocus: nextConfig.skillFocus,
        });
        handleRunDrill(action.drillMode ?? 'scratch-challenge', nextConfig);
        return;
      }

      if (action.kind === 'start-sprint') {
        setLeftPaneTab('mastery');
        setMobilePane('lesson');
        setMasteryNavRequest({
          seq: Date.now(),
          subTab: 'sprint',
        });
        return;
      }

      if (action.kind === 'load-code' && action.code) {
        onLoadPracticeCode(action.code, action.codeTitle ?? 'Mentor Experiment');
        return;
      }

      if (action.kind === 'schedule-review-block' && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('rbw:mentor-review-block-scheduled', {
            detail: {
              courseId: action.courseId ?? 'rust',
              topicTitle: action.topicTitle ?? 'Focused Review',
              minutes: action.minutes ?? 25,
            },
          })
        );
      }
    },
    [activeLesson, handleRunDrill, onLoadPracticeCode, onLoadTaskForLesson, onSelectLesson, unlockedLessonSet]
  );

  const handleNextLesson = useCallback(() => {
    const { next } = getAdjacentLessonMeta(activeLesson.id);
    if (next && unlockedLessonSet.has(next.id)) onSelectLesson(next.id);
  }, [activeLesson.id, onSelectLesson, unlockedLessonSet]);

  const handleLeftPaneTabChange = useCallback(
    (tab: LeftPaneTab) => {
      setLeftPaneTab(tab === 'plan' ? 'lesson' : tab);
      onClearTutorAndQuirkErrors();
    },
    [onClearTutorAndQuirkErrors]
  );

  const handleOpenQuirkChat = useCallback(
    (prefillQuestion: string) => {
      setLeftPaneTab('quirk');
      setMobilePane('lesson');
      onClearQuirkError();
      setQuirkPrefillRequest({ text: prefillQuestion, seq: Date.now() });
    },
    [onClearQuirkError]
  );

  return useMemo(
    () => ({
      leftPaneTab, setLeftPaneTab, mobilePane, setMobilePane,
      masteryNavRequest, setMasteryNavRequest, quirkPrefillRequest,
      drillConfig, setDrillConfig,
      handleRunDrill, handleVerifyLessonMastery, handleStartLessonMasteryPredict,
      handleStartLessonMasteryDrill, handleStartSynthesisSprint, handleStartSynthesisDrill,
      handleReviewMissedQueue, handleExecuteNextBestAction, handleExecuteMentorAction,
      handleNextLesson, handleLeftPaneTabChange, handleOpenQuirkChat,
    }),
    [
      leftPaneTab, mobilePane, masteryNavRequest, quirkPrefillRequest,
      drillConfig, handleRunDrill, handleVerifyLessonMastery,
      handleStartLessonMasteryPredict, handleStartLessonMasteryDrill,
      handleStartSynthesisSprint, handleStartSynthesisDrill, handleReviewMissedQueue,
      handleExecuteNextBestAction, handleExecuteMentorAction, handleNextLesson,
      handleLeftPaneTabChange, handleOpenQuirkChat,
    ]
  );
}
