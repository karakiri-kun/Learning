import { useCallback, useMemo, type MutableRefObject } from 'react';
import {
  TOTAL_LESSONS_META,
  TOTAL_MINI_TASKS_META,
  VALID_TASK_ID_SET as VALID_TASK_IDS,
} from '../../data/lessonMetaIndex';
import { PREDICT_BANK_INDEX } from '../../data/mastery/problemBankIndex';
import {
  AI_PREDICT_QUESTIONS_STORAGE_KEY,
  MAX_STORED_AI_PREDICT_QUESTIONS,
  sanitizeStoredAiPredictQuestions,
} from '../../utils/mastery/aiPredictStorage';
import {
  CAMP_FRONTIER_STORAGE_KEY,
  DEFAULT_CAMP_FRONTIER,
  type CampFrontierProgress,
} from '../../utils/mastery/camp/campTypes';
import { sanitizeCampFrontier } from '../../utils/mastery/camp/campFrontierSanitizer';
import {
  computeSkillMasteryScore,
  DEFAULT_MASTERY_STATS,
  getWeakMasterySkills,
  NON_AUTO_SKILL_KEYS,
} from '../../utils/mastery/masteryModel';
import { sanitizeMasteryStats } from '../../utils/mastery/masterySanitizer';
import { recordDrillPassOutcome } from '../../utils/mastery/masteryScoring';
import { parseRustcStderr } from '../../utils/rustcParser';
import { useDebouncedLocalStorage } from '../useDebouncedStorage';
import type {
  ActiveDrillContext,
  DrillSkillFocus,
  LearnerProgressContext,
  LessonSpec,
  MasteryStats,
  PredictQuestion,
  QuirkQAItem,
} from '../../types/workbench';
import { STORAGE_KEYS } from './storageKeys';

export function useLearningTelemetry(params: {
  activeLesson: LessonSpec;
  completedLessons: number[];
  completedTaskIds: string[];
  onQuotaExceeded: () => void;
  trimQuirkHistoryStateRef: MutableRefObject<() => void>;
}) {
  const {
    activeLesson,
    completedLessons,
    completedTaskIds,
    onQuotaExceeded,
    trimQuirkHistoryStateRef,
  } = params;

  const [errorCountsByLesson, setErrorCountsByLesson] = useDebouncedLocalStorage<
    Record<number, Record<string, number>>
  >(STORAGE_KEYS.errorCounts, {}, { delayMs: 200 });

  const [quirkHistoryByLesson, setQuirkHistoryByLesson] = useDebouncedLocalStorage<
    Record<number, QuirkQAItem[]>
  >(STORAGE_KEYS.quirkHistoryByLesson, {}, {
    delayMs: 200,
    parse: (raw) =>
      raw && typeof raw === 'object' && !Array.isArray(raw)
        ? (raw as Record<number, QuirkQAItem[]>)
        : null,
    onQuotaExceeded,
  });

  trimQuirkHistoryStateRef.current = () => {
    setQuirkHistoryByLesson((prev) => {
      const trimmed: Record<number, QuirkQAItem[]> = {};
      for (const [k, list] of Object.entries(prev)) {
        const id = Number(k);
        if (Array.isArray(list) && list.length > 0) {
          trimmed[id] = list.slice(Math.floor(list.length / 2));
        }
      }
      return trimmed;
    });
  };

  const [recentDrillTitlesByLesson, setRecentDrillTitlesByLesson] = useDebouncedLocalStorage<
    Record<number, string[]>
  >(STORAGE_KEYS.recentDrillTitlesByLesson, {}, {
    delayMs: 200,
    parse: (raw) =>
      raw && typeof raw === 'object' && !Array.isArray(raw)
        ? (raw as Record<number, string[]>)
        : null,
  });

  const [masteryStats, setMasteryStats] = useDebouncedLocalStorage<MasteryStats>(
    STORAGE_KEYS.masteryStats,
    DEFAULT_MASTERY_STATS,
    {
      delayMs: 200,
      parse: (raw) => sanitizeMasteryStats(raw),
    }
  );

  // Reactive source of truth for Training Camp frontier progression (depth, provenNuances, shakyNuances)
  const [campFrontier, setCampFrontier] = useDebouncedLocalStorage<CampFrontierProgress>(
    CAMP_FRONTIER_STORAGE_KEY,
    DEFAULT_CAMP_FRONTIER,
    {
      delayMs: 200,
      parse: (raw) => sanitizeCampFrontier(raw),
    }
  );

  // Single reactive source of truth for AI-constructed Predict rustc questions
  // (eliminates stale localStorage polling on 0-answer resets or equal-length imports).
  const [aiPredictQuestions, setAiPredictQuestions] = useDebouncedLocalStorage<PredictQuestion[]>(
    AI_PREDICT_QUESTIONS_STORAGE_KEY,
    [],
    {
      delayMs: 200,
      parse: (raw) => (Array.isArray(raw) ? sanitizeStoredAiPredictQuestions(raw) : null),
      onQuotaExceeded,
    }
  );

  // Persist Stage-2 syntax hint reveals & attempt counts alongside codeByTaskId so refreshing
  // after viewing a syntax hint cannot upgrade a hint-assisted solution to "Independent".
  const [syntaxHintUsedTaskIds, setSyntaxHintUsedTaskIds] = useDebouncedLocalStorage<string[]>(
    STORAGE_KEYS.syntaxHintUsedTasks,
    [],
    {
      delayMs: 150,
      parse: (raw) =>
        Array.isArray(raw)
          ? [...new Set(raw.filter((x): x is string => typeof x === 'string' && VALID_TASK_IDS.has(x)))]
          : null,
    }
  );

  const [taskAttemptsById, setTaskAttemptsById] = useDebouncedLocalStorage<Record<string, number>>(
    STORAGE_KEYS.taskAttemptsById,
    {},
    {
      delayMs: 200,
      parse: (raw) => {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
        const clean: Record<string, number> = {};
        for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
          if (VALID_TASK_IDS.has(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
            clean[k] = Math.min(500, Math.floor(v));
          }
        }
        return clean;
      },
    }
  );

  const quirkHistory = useMemo(
    () =>
      (quirkHistoryByLesson[activeLesson.id] ?? []).map((item) =>
        item.lessonId ? item : { ...item, lessonId: activeLesson.id }
      ),
    [quirkHistoryByLesson, activeLesson.id]
  );

  const allQuirkHistory = useMemo(() => {
    const merged: QuirkQAItem[] = [];
    for (const [lessonKey, items] of Object.entries(quirkHistoryByLesson)) {
      const lid = Number(lessonKey);
      if (!Array.isArray(items)) continue;
      for (const item of items) {
        merged.push(item.lessonId ? item : { ...item, lessonId: lid });
      }
    }
    return merged.sort((a, b) => a.createdAt - b.createdAt);
  }, [quirkHistoryByLesson]);

  const activeLessonErrorCounts = useMemo(
    () => errorCountsByLesson[activeLesson.id] ?? {},
    [errorCountsByLesson, activeLesson.id]
  );

  const weakErrorCodes = useMemo(() => {
    const counts = errorCountsByLesson[activeLesson.id] ?? {};
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([code]) => code);
  }, [errorCountsByLesson, activeLesson.id]);

  const weakSkills = useMemo(() => getWeakMasterySkills(masteryStats, 2), [masteryStats]);

  const learnerProgress = useMemo<LearnerProgressContext>(() => {
    const solvedDrillCount = (masteryStats.solvedDrillIds ?? []).length;
    const predictTotalAnswered = masteryStats.totalAnswered;
    const predictAccuracyPct =
      predictTotalAnswered > 0
        ? Math.round((masteryStats.totalCorrect / predictTotalAnswered) * 100)
        : null;

    let independentTaskCount = 0;
    let hintAssistedTaskCount = 0;
    for (const ev of Object.values(masteryStats.taskMastery ?? {})) {
      if (ev.independence === 'independent') independentTaskCount += 1;
      else if (ev.independence === 'hint-assisted') hintAssistedTaskCount += 1;
    }

    const skillScores: Record<string, number> = {};
    const strongSkills: Array<Exclude<DrillSkillFocus, 'auto'>> = [];
    for (const skill of NON_AUTO_SKILL_KEYS) {
      const entry = masteryStats.bySkill[skill];
      if (!entry || entry.answered <= 0) continue;
      const score = computeSkillMasteryScore(entry);
      skillScores[skill] = score.effectivePct;
      if (score.effectivePct >= 85 && !score.isStaleReviewDue) {
        strongSkills.push(skill);
      }
    }

    const aiQuestionById = new Map(aiPredictQuestions.map((q) => [q.id, q] as const));
    const recentMissedTakeaways = [...masteryStats.missedQuestionIds]
      .reverse()
      .map((id) => aiQuestionById.get(id)?.propertyTakeaway)
      .filter((t): t is string => Boolean(t && t.trim()))
      .slice(0, 3);

    const passedSet = new Set(masteryStats.passedQuestionIds ?? []);
    const verifiedLessons = new Set<number>();
    for (const q of PREDICT_BANK_INDEX) {
      if (passedSet.has(q.id)) {
        for (const lid of q.lessons) verifiedLessons.add(lid);
      }
    }
    for (const q of aiPredictQuestions) {
      if (passedSet.has(q.id)) {
        for (const lid of q.lessons) verifiedLessons.add(lid);
      }
    }
    const unverifiedCompletedLessons = completedLessons.filter((lid) => !verifiedLessons.has(lid));

    return {
      completedTaskCount: completedTaskIds.length,
      completedLessonCount: completedLessons.length,
      previousDrillCount: solvedDrillCount,
      predictAccuracyPct,
      predictTotalAnswered,
      independentTaskCount,
      hintAssistedTaskCount,
      ...(weakSkills.length > 0 ? { weakSkills } : {}),
      ...(strongSkills.length > 0 ? { strongSkills } : {}),
      ...(Object.keys(skillScores).length > 0 ? { skillScores } : {}),
      ...(recentMissedTakeaways.length > 0 ? { recentMissedTakeaways } : {}),
      ...(unverifiedCompletedLessons.length > 0 ? { unverifiedCompletedLessons } : {}),
    };
  }, [
    aiPredictQuestions,
    completedTaskIds.length,
    completedLessons,
    masteryStats,
    weakSkills,
  ]);

  const progressSummary = useMemo(() => {
    const savedQuirks = Object.values(quirkHistoryByLesson).reduce(
      (sum, list) => sum + list.length,
      0
    );
    return {
      completedLessons: completedLessons.length,
      totalLessons: TOTAL_LESSONS_META,
      completedTasks: completedTaskIds.length,
      totalTasks: TOTAL_MINI_TASKS_META,
      savedQuirks,
    };
  }, [completedLessons.length, completedTaskIds.length, quirkHistoryByLesson]);

  const addQuirkQA = useCallback(
    (lessonId: number, item: QuirkQAItem) => {
      const taggedItem = item.lessonId ? item : { ...item, lessonId };
      setQuirkHistoryByLesson((prev) => ({
        ...prev,
        [lessonId]: [...(prev[lessonId] ?? []).slice(-23), taggedItem],
      }));
    },
    [setQuirkHistoryByLesson]
  );

  const clearQuirkHistory = useCallback(
    (scope: 'lesson' | 'all' = 'lesson') => {
      if (scope === 'all') {
        setQuirkHistoryByLesson({});
        return;
      }
      setQuirkHistoryByLesson((prev) => {
        const next = { ...prev };
        delete next[activeLesson.id];
        return next;
      });
    },
    [activeLesson.id, setQuirkHistoryByLesson]
  );

  const recordDrillTitle = useCallback(
    (lessonIds: number | number[], title: string) => {
      const ids = Array.isArray(lessonIds) ? lessonIds : [lessonIds];
      setRecentDrillTitlesByLesson((prev) => {
        const nextMap = { ...prev };
        for (const id of ids) {
          const existing = nextMap[id] ?? [];
          nextMap[id] = [...existing.filter((t) => t !== title), title].slice(-10);
        }
        return nextMap;
      });
    },
    [setRecentDrillTitlesByLesson]
  );

  const recordDiagnosticsForAdaptiveDrills = useCallback(
    (stderr: string) => {
      const parsed = parseRustcStderr(stderr);
      const errorCodes = parsed
        .filter((d) => d.severity === 'error' && d.code)
        .map((d) => d.code as string);
      if (errorCodes.length === 0) return;

      setErrorCountsByLesson((prev) => {
        const lessonCounts = { ...(prev[activeLesson.id] ?? {}) };
        for (const code of errorCodes) {
          lessonCounts[code] = (lessonCounts[code] ?? 0) + 1;
        }
        return { ...prev, [activeLesson.id]: lessonCounts };
      });
    },
    [activeLesson.id, setErrorCountsByLesson]
  );

  const decayResolvedErrorCounts = useCallback(
    (resolvedCodes?: readonly string[]) => {
      if (Array.isArray(resolvedCodes) && resolvedCodes.length === 0) return;
      const targetSet = Array.isArray(resolvedCodes) ? new Set(resolvedCodes) : null;
      setErrorCountsByLesson((prev) => {
        const existing = prev[activeLesson.id];
        if (!existing || Object.keys(existing).length === 0) return prev;
        let changed = false;
        const updated: Record<string, number> = {};
        for (const [code, count] of Object.entries(existing)) {
          if (targetSet && !targetSet.has(code)) {
            updated[code] = count;
            continue;
          }
          changed = true;
          if (count > 1) updated[code] = count - 1;
        }
        if (!changed) return prev;
        if (Object.keys(updated).length === 0) {
          const next = { ...prev };
          delete next[activeLesson.id];
          return next;
        }
        return { ...prev, [activeLesson.id]: updated };
      });
    },
    [activeLesson.id, setErrorCountsByLesson]
  );

  const clearErrorCounts = useCallback(() => {
    setErrorCountsByLesson((prev) => {
      const next = { ...prev };
      delete next[activeLesson.id];
      return next;
    });
  }, [activeLesson.id, setErrorCountsByLesson]);

  const recordDrillPass = useCallback(
    (drill: ActiveDrillContext) => {
      setMasteryStats((prev) => {
        const { stats, newlyCredited } = recordDrillPassOutcome(prev, drill);
        return newlyCredited ? stats : prev;
      });
    },
    [setMasteryStats]
  );

  const addAiPredictQuestion = useCallback(
    (question: PredictQuestion) => {
      setAiPredictQuestions((prev) =>
        sanitizeStoredAiPredictQuestions([{ ...question, source: 'ai' }, ...prev]).slice(
          0,
          MAX_STORED_AI_PREDICT_QUESTIONS
        )
      );
    },
    [setAiPredictQuestions]
  );

  const markSyntaxHintUsed = useCallback(
    (taskId: string) => {
      if (!VALID_TASK_IDS.has(taskId)) return;
      setSyntaxHintUsedTaskIds((prev) => (prev.includes(taskId) ? prev : [...prev, taskId]));
    },
    [setSyntaxHintUsedTaskIds]
  );

  const incrementTaskAttempt = useCallback(
    (taskId: string) => {
      if (!VALID_TASK_IDS.has(taskId)) return;
      setTaskAttemptsById((prev) => ({
        ...prev,
        [taskId]: Math.min(500, (prev[taskId] ?? 0) + 1),
      }));
    },
    [setTaskAttemptsById]
  );

  const clearTaskAttemptMeta = useCallback(
    (taskId: string) => {
      setSyntaxHintUsedTaskIds((prev) =>
        prev.includes(taskId) ? prev.filter((id) => id !== taskId) : prev
      );
      setTaskAttemptsById((prev) => {
        if (!(taskId in prev)) return prev;
        const next = { ...prev };
        delete next[taskId];
        return next;
      });
    },
    [setSyntaxHintUsedTaskIds, setTaskAttemptsById]
  );

  return useMemo(() => ({
    errorCountsByLesson, setErrorCountsByLesson, activeLessonErrorCounts, weakErrorCodes,
    quirkHistoryByLesson, setQuirkHistoryByLesson, quirkHistory, allQuirkHistory,
    recentDrillTitlesByLesson, setRecentDrillTitlesByLesson,
    masteryStats, setMasteryStats, campFrontier, setCampFrontier,
    aiPredictQuestions, setAiPredictQuestions, addAiPredictQuestion,
    syntaxHintUsedTaskIds, setSyntaxHintUsedTaskIds, taskAttemptsById, setTaskAttemptsById,
    learnerProgress, progressSummary, addQuirkQA, clearQuirkHistory,
    recordDrillTitle, recordDrillPass, markSyntaxHintUsed, incrementTaskAttempt,
    clearTaskAttemptMeta, recordDiagnosticsForAdaptiveDrills, decayResolvedErrorCounts, clearErrorCounts,
  }), [
    errorCountsByLesson, setErrorCountsByLesson, activeLessonErrorCounts, weakErrorCodes,
    quirkHistoryByLesson, setQuirkHistoryByLesson, quirkHistory, allQuirkHistory,
    recentDrillTitlesByLesson, setRecentDrillTitlesByLesson,
    masteryStats, setMasteryStats, campFrontier, setCampFrontier,
    aiPredictQuestions, setAiPredictQuestions, addAiPredictQuestion,
    syntaxHintUsedTaskIds, setSyntaxHintUsedTaskIds, taskAttemptsById, setTaskAttemptsById,
    learnerProgress, progressSummary, addQuirkQA, clearQuirkHistory,
    recordDrillTitle, recordDrillPass, markSyntaxHintUsed, incrementTaskAttempt,
    clearTaskAttemptMeta, recordDiagnosticsForAdaptiveDrills, decayResolvedErrorCounts, clearErrorCounts,
  ]);
}
