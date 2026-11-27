import { useCallback, useMemo, useRef } from 'react';
import { DEFAULT_CURRICULUM_RULES, DEFAULT_LESSONS } from '../data/curriculum';
import { getDefaultLesson, VALID_LESSON_IDS, VALID_TASK_IDS } from '../data/lessonRegistry';
import { MASTERY_PREDICT_BANK } from '../data/masteryBank';
import {
  AI_PREDICT_QUESTIONS_STORAGE_KEY,
  computeSkillMasteryScore,
  DEFAULT_MASTERY_STATS,
  getWeakMasterySkills,
  MAX_STORED_AI_PREDICT_QUESTIONS,
  NON_AUTO_SKILL_KEYS,
  persistAiPredictQuestions,
  recordDrillPassOutcome,
  recordTaskCompletionEvidence,
  sanitizeMasteryStats,
  sanitizeStoredAiPredictQuestions,
} from '../utils/masteryEngine';
import {
  normalizePassingSnippetKey,
  prunePassingSnippetMap,
} from '../utils/codeCacheKey';
import { parseRustcStderr } from '../utils/rustcParser';
import {
  computeTaskAndLessonCompletion,
  normalizeImportedBackupState,
  toggleLessonInList,
} from '../utils/progressState';
import {
  loadStoredMentorMessages,
  persistMentorMessages,
} from './useMasteryMentor';
import { useDebouncedLocalStorage } from './useDebouncedStorage';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import type {
  ActiveDrillContext,
  CurriculumRules,
  DrillSkillFocus,
  LearnerProgressContext,
  MasteryStats,
  PredictQuestion,
  QuirkQAItem,
  TaskMasteryEvidence,
  TutorResponse,
} from '../types/workbench';

const STORAGE_KEYS = {
  activeLessonId: 'rbw.activeLessonId.v1',
  completedLessons: 'rbw.completedLessons.v1',
  completedTasks: 'rbw.completedTasks.v2',
  codeByLesson: 'rbw.codeByLesson.v2',
  codeByTaskId: 'rbw.codeByTaskId.v1',
  lastPassingCodeByTaskId: 'rbw.lastPassingCodeByTaskId.v1',
  rules: 'rbw.curriculumRules.v1',
  activeTaskByLesson: 'rbw.activeTaskByLesson.v1',
  activeDrillByLesson: 'rbw.activeDrillByLesson.v1',
  drillResponseByLesson: 'rbw.drillResponseByLesson.v1',
  errorCounts: 'rbw.errorCountsByLesson.v1',
  editorSplitPct: 'rbw.editorSplitPct.v1',
  quirkHistoryByLesson: 'rbw.quirkHistoryByLesson.v1',
  recentDrillTitlesByLesson: 'rbw.recentDrillTitlesByLesson.v1',
  masteryStats: 'rbw.mastery.v1',
  syntaxHintUsedTasks: 'rbw.syntaxHintUsedTasks.v1',
  taskAttemptsById: 'rbw.taskAttemptsById.v1',
};

export function buildInitialCodeMap(): Record<number, string> {
  const map: Record<number, string> = {};
  for (const lesson of DEFAULT_LESSONS) {
    map[lesson.id] = lesson.starterCode;
  }
  return map;
}

export function buildInitialActiveTaskMap(): Record<number, { id: string | null; label: string }> {
  const map: Record<number, { id: string | null; label: string }> = {};
  for (const lesson of DEFAULT_LESSONS) {
    map[lesson.id] = {
      id: null,
      label: `Lesson ${lesson.id} Example (${lesson.sections[0]})`,
    };
  }
  return map;
}

export function useWorkbenchProgress() {
  const [activeLessonId, setActiveLessonId] = useDebouncedLocalStorage<number>(
    STORAGE_KEYS.activeLessonId,
    getDefaultLesson().id,
    {
      parse: (raw) => (typeof raw === 'number' && VALID_LESSON_IDS.has(raw) ? raw : null),
    }
  );

  const [completedLessons, setCompletedLessons] = useDebouncedLocalStorage<number[]>(
    STORAGE_KEYS.completedLessons,
    [],
    {
      parse: (raw) =>
        Array.isArray(raw)
          ? [...new Set(raw.filter((x): x is number => typeof x === 'number' && VALID_LESSON_IDS.has(x)))]
          : null,
    }
  );

  const [completedTaskIds, setCompletedTaskIds] = useDebouncedLocalStorage<string[]>(
    STORAGE_KEYS.completedTasks,
    [],
    {
      parse: (raw) =>
        Array.isArray(raw)
          ? [...new Set(raw.filter((x): x is string => typeof x === 'string' && VALID_TASK_IDS.has(x)))]
          : null,
    }
  );

  const trimQuirkHistoryStateRef = useRef<() => void>(() => {});
  const evictDisposableStorage = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.drillResponseByLesson);
      const existingRaw = window.localStorage.getItem(STORAGE_KEYS.quirkHistoryByLesson);
      if (existingRaw) {
        const parsed = JSON.parse(existingRaw) as Record<string, QuirkQAItem[]>;
        const trimmed: Record<string, QuirkQAItem[]> = {};
        for (const [lessonKey, items] of Object.entries(parsed)) {
          if (Array.isArray(items) && items.length > 0) {
            trimmed[lessonKey] = items.slice(Math.floor(items.length / 2));
          }
        }
        window.localStorage.setItem(STORAGE_KEYS.quirkHistoryByLesson, JSON.stringify(trimmed));
      }
    } catch {
      // ignore nested storage failures
    }
    trimQuirkHistoryStateRef.current();
  }, []);

  // Debounced 300 ms persistence removes synchronous localStorage JSON writes from typing hot paths.
  // Opt out of cross-tab sync so another open tab never overwrites the learner's active code mid-typing.
  const [codeByLesson, setCodeByLesson] = useDebouncedLocalStorage<Record<number, string>>(
    STORAGE_KEYS.codeByLesson,
    buildInitialCodeMap(),
    {
      delayMs: 300,
      syncAcrossTabs: false,
      parse: (raw) => {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
        return { ...buildInitialCodeMap(), ...(raw as Record<number, string>) };
      },
      onQuotaExceeded: evictDisposableStorage,
    }
  );

  // Per-step code persistence so switching between Step 1/2/3 preserves learner work until Reset.
  const [codeByTaskId, setCodeByTaskId] = useDebouncedLocalStorage<Record<string, string>>(
    STORAGE_KEYS.codeByTaskId,
    {},
    {
      delayMs: 300,
      syncAcrossTabs: false,
      parse: (raw) => {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
        const clean: Record<string, string> = {};
        for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
          if (typeof v === 'string') clean[k] = v;
        }
        return clean;
      },
      onQuotaExceeded: evictDisposableStorage,
    }
  );

  // Per-step verified passing code snapshot so learners can freely experiment after passing
  // a task or drill and 1-click "Restore Pass" without losing their working solution.
  const [lastPassingCodeByTaskId, setLastPassingCodeByTaskId] = useDebouncedLocalStorage<
    Record<string, string>
  >(
    STORAGE_KEYS.lastPassingCodeByTaskId,
    {},
    {
      delayMs: 250,
      parse: (raw) => {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
        const clean: Record<string, string> = {};
        for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
          const normalizedKey = normalizePassingSnippetKey(k);
          if (
            (VALID_TASK_IDS.has(normalizedKey) || normalizedKey.startsWith('drill:')) &&
            typeof v === 'string' &&
            v.trim().length > 0
          ) {
            clean[normalizedKey] = v;
          }
        }
        return prunePassingSnippetMap(clean, VALID_TASK_IDS);
      },
      onQuotaExceeded: evictDisposableStorage,
    }
  );

  const [activeTaskByLesson, setActiveTaskByLesson] = useDebouncedLocalStorage<
    Record<number, { id: string | null; label: string }>
  >(STORAGE_KEYS.activeTaskByLesson, buildInitialActiveTaskMap(), {
    parse: (raw) => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
      return {
        ...buildInitialActiveTaskMap(),
        ...(raw as Record<number, { id: string | null; label: string }>),
      };
    },
  });

  const [activeDrillByLesson, setActiveDrillByLesson] = useDebouncedLocalStorage<
    Record<number, ActiveDrillContext | null>
  >(STORAGE_KEYS.activeDrillByLesson, {});

  const [drillResponseByLesson, setDrillResponseByLesson] = useDebouncedLocalStorage<
    Record<number, TutorResponse | null>
  >(STORAGE_KEYS.drillResponseByLesson, {});

  const [errorCountsByLesson, setErrorCountsByLesson] = useDebouncedLocalStorage<
    Record<number, Record<string, number>>
  >(STORAGE_KEYS.errorCounts, {});

  const [rules, setRules] = useDebouncedLocalStorage<CurriculumRules>(
    STORAGE_KEYS.rules,
    DEFAULT_CURRICULUM_RULES,
    {
      parse: (raw) => {
        if (!raw || typeof raw !== 'object') return null;
        const obj = raw as Partial<CurriculumRules>;
        if (!Array.isArray(obj.allowedSyntax) || !Array.isArray(obj.forbiddenConcepts)) return null;
        return {
          version: typeof obj.version === 'number' ? obj.version : 1,
          allowedSyntax: obj.allowedSyntax,
          forbiddenConcepts: obj.forbiddenConcepts,
          lessonNotes: {
            ...DEFAULT_CURRICULUM_RULES.lessonNotes,
            ...(obj.lessonNotes ?? {}),
          },
        };
      },
    }
  );

  const [editorSplitPct, setEditorSplitPct] = useDebouncedLocalStorage<number>(
    STORAGE_KEYS.editorSplitPct,
    55,
    {
      delayMs: 150,
      parse: (raw) => (typeof raw === 'number' && raw >= 28 && raw <= 76 ? raw : null),
    }
  );

  const [quirkHistoryByLesson, setQuirkHistoryByLesson] = useDebouncedLocalStorage<
    Record<number, QuirkQAItem[]>
  >(STORAGE_KEYS.quirkHistoryByLesson, {}, {
    delayMs: 200,
    parse: (raw) =>
      raw && typeof raw === 'object' && !Array.isArray(raw)
        ? (raw as Record<number, QuirkQAItem[]>)
        : null,
    onQuotaExceeded: evictDisposableStorage,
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

  // Single reactive source of truth for AI-constructed Predict rustc questions
  // (eliminates stale localStorage polling on 0-answer resets or equal-length imports).
  const [aiPredictQuestions, setAiPredictQuestions] = useDebouncedLocalStorage<PredictQuestion[]>(
    AI_PREDICT_QUESTIONS_STORAGE_KEY,
    [],
    {
      delayMs: 200,
      parse: (raw) => (Array.isArray(raw) ? sanitizeStoredAiPredictQuestions(raw) : null),
      onQuotaExceeded: evictDisposableStorage,
    }
  );

  // Persist Stage-2 syntax hint reveals & attempt counts alongside codeByTaskId so refreshing
  // after viewing a syntax hint cannot upgrade a hint-assisted solution to "Independent".
  const [syntaxHintUsedTaskIds, setSyntaxHintUsedTaskIds] = useDebouncedLocalStorage<string[]>(
    STORAGE_KEYS.syntaxHintUsedTasks,
    [],
    {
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

  const activeLesson = useMemo(
    () => DEFAULT_LESSONS.find((l) => l.id === activeLessonId) ?? DEFAULT_LESSONS[0],
    [activeLessonId]
  );

  const currentCode = codeByLesson[activeLesson.id] ?? activeLesson.starterCode;
  const activeTaskMeta = activeTaskByLesson[activeLesson.id] ?? {
    id: null,
    label: `Lesson ${activeLesson.id} Example (${activeLesson.sections[0]})`,
  };
  const activeDrill = activeDrillByLesson[activeLesson.id] ?? null;
  const drillResponse = drillResponseByLesson[activeLesson.id] ?? null;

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

  const rulesFingerprint = useMemo(() => JSON.stringify(rules), [rules]);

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

    const allKnownQuestions = [...MASTERY_PREDICT_BANK, ...aiPredictQuestions];
    const questionById = new Map(allKnownQuestions.map((q) => [q.id, q] as const));
    const recentMissedTakeaways = [...masteryStats.missedQuestionIds]
      .reverse()
      .map((id) => questionById.get(id)?.propertyTakeaway)
      .filter((t): t is string => Boolean(t && t.trim()))
      .slice(0, 3);

    const passedSet = new Set(masteryStats.passedQuestionIds ?? []);
    const verifiedLessons = new Set<number>();
    for (const q of allKnownQuestions) {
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
    const totalTasks = DEFAULT_LESSONS.reduce((sum, l) => sum + l.miniTasks.length, 0);
    const savedQuirks = Object.values(quirkHistoryByLesson).reduce(
      (sum, list) => sum + list.length,
      0
    );
    return {
      completedLessons: completedLessons.length,
      totalLessons: DEFAULT_LESSONS.length,
      completedTasks: completedTaskIds.length,
      totalTasks,
      savedQuirks,
    };
  }, [completedLessons.length, completedTaskIds.length, quirkHistoryByLesson]);

  const setDrillResponse = useCallback(
    (resp: TutorResponse | null, targetLessonIds?: number | number[]) => {
      const ids = Array.isArray(targetLessonIds)
        ? targetLessonIds
        : [targetLessonIds ?? activeLesson.id];
      setDrillResponseByLesson((prev) => {
        const next = { ...prev };
        for (const id of ids) {
          next[id] = resp;
        }
        return next;
      });
    },
    [activeLesson.id, setDrillResponseByLesson]
  );

  const setActiveDrill = useCallback(
    (drill: ActiveDrillContext | null, targetLessonIds?: number | number[]) => {
      const ids = Array.isArray(targetLessonIds)
        ? targetLessonIds
        : drill?.lessonIds && drill.lessonIds.length > 0
          ? drill.lessonIds
          : [targetLessonIds ?? activeLesson.id];
      setActiveDrillByLesson((prev) => {
        const next = { ...prev };
        for (const id of ids) {
          next[id] = drill;
        }
        return next;
      });
    },
    [activeLesson.id, setActiveDrillByLesson]
  );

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

  const completionStateRef = useRef({ completedTaskIds, completedLessons });
  completionStateRef.current = { completedTaskIds, completedLessons };

  const toggleLessonComplete = useCallback(
    (targetLessonId?: number) => {
      const idToToggle = typeof targetLessonId === 'number' ? targetLessonId : activeLesson.id;
      setCompletedLessons((prev) => toggleLessonInList(prev, idToToggle));
    },
    [activeLesson.id, setCompletedLessons]
  );

  const toggleTaskComplete = useCallback(
    (taskId: string) => {
      const wasDone = completionStateRef.current.completedTaskIds.includes(taskId);
      setCompletedTaskIds((prev) =>
        prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
      );
      if (!wasDone) {
        setMasteryStats((prev) =>
          recordTaskCompletionEvidence(prev, taskId, {
            independence: 'manual',
            attempts: 0,
            hintsUsed: 0,
            completedAt: Date.now(),
          })
        );
      }
    },
    [setCompletedTaskIds, setMasteryStats]
  );

  const recordPassingSnippet = useCallback(
    (rawKey: string, passingCode: string) => {
      const key = normalizePassingSnippetKey(rawKey);
      if (!key || !passingCode.trim()) return;
      setLastPassingCodeByTaskId((prev) => {
        if (prev[key] === passingCode) return prev;
        // Delete-then-reinsert so repeated passes promote this key to most-recently-used
        const next: Record<string, string> = { ...prev };
        delete next[key];
        next[key] = passingCode;
        return prunePassingSnippetMap(next, VALID_TASK_IDS);
      });
    },
    [setLastPassingCodeByTaskId]
  );

  const addAiPredictQuestion = useCallback(
    (question: PredictQuestion) => {
      setAiPredictQuestions((prev) =>
        sanitizeStoredAiPredictQuestions([
          { ...question, source: 'ai' },
          ...prev,
        ]).slice(0, MAX_STORED_AI_PREDICT_QUESTIONS)
      );
    },
    [setAiPredictQuestions]
  );

  const markTaskAndLessonPassed = useCallback(
    (
      taskId: string,
      evidence?: Omit<TaskMasteryEvidence, 'completedAt'>,
      passingCode?: string
    ) => {
      const { nextTaskIds, nextCompletedLessons, lessonNewlyCompleted } =
        computeTaskAndLessonCompletion({
          completedTaskIds: completionStateRef.current.completedTaskIds,
          completedLessons: completionStateRef.current.completedLessons,
          activeLesson,
          passedTaskId: taskId,
        });

      if (nextTaskIds !== completionStateRef.current.completedTaskIds) {
        completionStateRef.current.completedTaskIds = nextTaskIds;
        setCompletedTaskIds(nextTaskIds);
      }
      if (lessonNewlyCompleted) {
        completionStateRef.current.completedLessons = nextCompletedLessons;
        setCompletedLessons(nextCompletedLessons);
      }
      if (passingCode && passingCode.trim().length > 0) {
        setLastPassingCodeByTaskId((prev) =>
          prev[taskId] === passingCode ? prev : { ...prev, [taskId]: passingCode }
        );
      }
      if (evidence) {
        setMasteryStats((prev) =>
          recordTaskCompletionEvidence(prev, taskId, {
            ...evidence,
            completedAt: Date.now(),
          })
        );
      }
    },
    [
      activeLesson,
      setCompletedLessons,
      setCompletedTaskIds,
      setLastPassingCodeByTaskId,
      setMasteryStats,
    ]
  );

  const exportProgress = useCallback((): WorkbenchProgressBackup => {
    const storedMentor = loadStoredMentorMessages();
    return {
      schema: 'rust-workbench-progress.v1',
      exportedAt: new Date().toISOString(),
      activeLessonId,
      completedLessons,
      completedTaskIds,
      codeByLesson,
      codeByTaskId,
      ...(Object.keys(lastPassingCodeByTaskId).length > 0
        ? { lastPassingCodeByTaskId }
        : {}),
      quirkHistoryByLesson,
      activeTaskByLesson,
      errorCountsByLesson,
      recentDrillTitlesByLesson,
      masteryStats,
      rules,
      ...(storedMentor.length > 0 ? { mentorHistory: storedMentor } : {}),
      ...(aiPredictQuestions.length > 0 ? { aiPredictQuestions } : {}),
    };
  }, [
    activeLessonId,
    aiPredictQuestions,
    completedLessons,
    completedTaskIds,
    codeByLesson,
    codeByTaskId,
    lastPassingCodeByTaskId,
    quirkHistoryByLesson,
    activeTaskByLesson,
    errorCountsByLesson,
    recentDrillTitlesByLesson,
    masteryStats,
    rules,
  ]);

  const applyImportedProgress = useCallback(
    (backup: WorkbenchProgressBackup) => {
      const normalized = normalizeImportedBackupState(backup, buildInitialActiveTaskMap());
      setActiveLessonId(normalized.activeLessonId);
      setCompletedLessons(normalized.completedLessons);
      setCompletedTaskIds(normalized.completedTaskIds);
      setCodeByLesson(normalized.codeByLesson);
      setCodeByTaskId(normalized.codeByTaskId);
      setLastPassingCodeByTaskId(normalized.lastPassingCodeByTaskId);
      setQuirkHistoryByLesson(normalized.quirkHistoryByLesson);
      setActiveTaskByLesson(normalized.activeTaskByLesson);
      setActiveDrillByLesson(normalized.activeDrillByLesson);
      setDrillResponseByLesson(normalized.drillResponseByLesson);
      setErrorCountsByLesson(normalized.errorCountsByLesson);
      setRecentDrillTitlesByLesson(normalized.recentDrillTitlesByLesson);
      setMasteryStats(normalized.masteryStats);
      setAiPredictQuestions(normalized.aiPredictQuestions);
      setSyntaxHintUsedTaskIds([]);
      setTaskAttemptsById({});
      persistMentorMessages(normalized.mentorHistory);
      persistAiPredictQuestions(normalized.aiPredictQuestions);
      if (normalized.rules) {
        setRules(normalized.rules);
      }
    },
    [
      setActiveDrillByLesson,
      setActiveLessonId,
      setActiveTaskByLesson,
      setAiPredictQuestions,
      setCodeByLesson,
      setCodeByTaskId,
      setCompletedLessons,
      setCompletedTaskIds,
      setDrillResponseByLesson,
      setErrorCountsByLesson,
      setLastPassingCodeByTaskId,
      setMasteryStats,
      setQuirkHistoryByLesson,
      setRecentDrillTitlesByLesson,
      setRules,
      setSyntaxHintUsedTaskIds,
      setTaskAttemptsById,
    ]
  );

  const resetAllStoredProgress = useCallback(() => {
    setActiveLessonId(getDefaultLesson().id);
    setCompletedLessons([]);
    setCompletedTaskIds([]);
    setCodeByLesson(buildInitialCodeMap());
    setCodeByTaskId({});
    setLastPassingCodeByTaskId({});
    setActiveTaskByLesson(buildInitialActiveTaskMap());
    setActiveDrillByLesson({});
    setDrillResponseByLesson({});
    setErrorCountsByLesson({});
    setQuirkHistoryByLesson({});
    setRecentDrillTitlesByLesson({});
    setMasteryStats(DEFAULT_MASTERY_STATS);
    setAiPredictQuestions([]);
    setSyntaxHintUsedTaskIds([]);
    setTaskAttemptsById({});
    persistMentorMessages([]);
    persistAiPredictQuestions([]);
  }, [
    setActiveDrillByLesson,
    setActiveLessonId,
    setActiveTaskByLesson,
    setAiPredictQuestions,
    setCodeByLesson,
    setCodeByTaskId,
    setCompletedLessons,
    setCompletedTaskIds,
    setDrillResponseByLesson,
    setErrorCountsByLesson,
    setLastPassingCodeByTaskId,
    setMasteryStats,
    setQuirkHistoryByLesson,
    setRecentDrillTitlesByLesson,
    setSyntaxHintUsedTaskIds,
    setTaskAttemptsById,
  ]);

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

  return {
    activeLessonId,
    setActiveLessonId,
    activeLesson,
    completedLessons,
    completedTaskIds,
    codeByLesson,
    setCodeByLesson,
    codeByTaskId,
    setCodeByTaskId,
    lastPassingCodeByTaskId,
    recordPassingSnippet,
    currentCode,
    activeTaskByLesson,
    setActiveTaskByLesson,
    activeTaskMeta,
    activeDrill,
    setActiveDrill,
    drillResponse,
    setDrillResponse,
    errorCountsByLesson,
    activeLessonErrorCounts,
    weakErrorCodes,
    rules,
    setRules,
    rulesFingerprint,
    editorSplitPct,
    setEditorSplitPct,
    quirkHistory,
    allQuirkHistory,
    recentDrillTitlesByLesson,
    masteryStats,
    setMasteryStats,
    aiPredictQuestions,
    addAiPredictQuestion,
    syntaxHintUsedTaskIds,
    taskAttemptsById,
    learnerProgress,
    progressSummary,
    addQuirkQA,
    clearQuirkHistory,
    recordDrillTitle,
    recordDrillPass,
    markSyntaxHintUsed,
    incrementTaskAttempt,
    clearTaskAttemptMeta,
    recordDiagnosticsForAdaptiveDrills,
    decayResolvedErrorCounts,
    clearErrorCounts,
    toggleLessonComplete,
    toggleTaskComplete,
    markTaskAndLessonPassed,
    exportProgress,
    applyImportedProgress,
    resetAllStoredProgress,
  };
}

