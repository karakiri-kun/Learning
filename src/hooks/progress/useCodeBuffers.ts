import { useCallback, useMemo } from 'react';
import { VALID_TASK_ID_SET as VALID_TASK_IDS } from '../../data/lessonMetaIndex';
import { normalizePassingSnippetKey, prunePassingSnippetMap } from '../../utils/codeCacheKey';
import { useDebouncedLocalStorage } from '../useDebouncedStorage';
import type { ActiveDrillContext, LessonSpec, TutorResponse } from '../../types/workbench';
import {
  buildInitialActiveTaskMap,
  buildInitialCodeMap,
  STORAGE_KEYS,
} from './storageKeys';

export function useCodeBuffers(params: {
  activeLesson: LessonSpec;
  onQuotaExceeded: () => void;
}) {
  const { activeLesson, onQuotaExceeded } = params;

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
      onQuotaExceeded,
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
      onQuotaExceeded,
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
      onQuotaExceeded,
    }
  );

  const [activeTaskByLesson, setActiveTaskByLesson] = useDebouncedLocalStorage<
    Record<number, { id: string | null; label: string }>
  >(STORAGE_KEYS.activeTaskByLesson, buildInitialActiveTaskMap(), {
    delayMs: 150,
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
  >(STORAGE_KEYS.activeDrillByLesson, {}, { delayMs: 200 });

  const [drillResponseByLesson, setDrillResponseByLesson] = useDebouncedLocalStorage<
    Record<number, TutorResponse | null>
  >(STORAGE_KEYS.drillResponseByLesson, {}, { delayMs: 200 });

  const activeTaskEntry = activeTaskByLesson[activeLesson.id];
  const fallbackSection = activeLesson.sections[0];
  const activeTaskMeta = useMemo(
    () =>
      activeTaskEntry ?? {
        id: null,
        label: `Lesson ${activeLesson.id} Example (${fallbackSection})`,
      },
    [activeLesson.id, activeTaskEntry, fallbackSection]
  );
  const fallbackTaskStarter = activeTaskMeta.id
    ? activeLesson.miniTasks.find((t) => t.id === activeTaskMeta.id)?.starterCode
    : activeLesson.miniTasks[0]?.starterCode;
  const currentCode =
    codeByLesson[activeLesson.id] || fallbackTaskStarter || activeLesson.starterCode;
  const directActiveDrill = activeDrillByLesson[activeLesson.id] ?? null;
  const activeDrill =
    directActiveDrill ??
    (activeTaskMeta.id === null && activeTaskMeta.label.startsWith('AI Drill: ')
      ? Object.values(activeDrillByLesson).find(
          (candidate) =>
            Boolean(candidate) &&
            candidate!.title === activeTaskMeta.label.slice('AI Drill: '.length)
        ) ?? null
      : null);
  const drillResponse = drillResponseByLesson[activeLesson.id] ?? null;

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
        : typeof targetLessonIds === 'number'
          ? [targetLessonIds]
          : drill?.lessonIds && drill.lessonIds.length > 0
            ? Array.from(new Set([activeLesson.id, ...drill.lessonIds]))
            : [activeLesson.id];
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

  return useMemo(
    () => ({
      codeByLesson,
      setCodeByLesson,
      codeByTaskId,
      setCodeByTaskId,
      lastPassingCodeByTaskId,
      setLastPassingCodeByTaskId,
      recordPassingSnippet,
      currentCode,
      activeTaskByLesson,
      setActiveTaskByLesson,
      activeTaskMeta,
      activeDrill,
      setActiveDrill,
      setActiveDrillByLesson,
      drillResponse,
      setDrillResponse,
      setDrillResponseByLesson,
    }),
    [
      codeByLesson,
      setCodeByLesson,
      codeByTaskId,
      setCodeByTaskId,
      lastPassingCodeByTaskId,
      setLastPassingCodeByTaskId,
      recordPassingSnippet,
      currentCode,
      activeTaskByLesson,
      setActiveTaskByLesson,
      activeTaskMeta,
      activeDrill,
      setActiveDrill,
      setActiveDrillByLesson,
      drillResponse,
      setDrillResponse,
      setDrillResponseByLesson,
    ]
  );
}
