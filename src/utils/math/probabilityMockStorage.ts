import { PROBABILITY_MODULES } from '../../data/courses/probability/index.ts';
import type { MathModuleSpec } from '../../types/course.ts';
import {
  rebuildProceduralMockItem,
  type ProceduralCramMockExamItem,
  type ProceduralMockMeta,
} from './proceduralCourseAdapter.ts';

const DEFAULT_STORAGE_KEY = 'rbw_prob_cram_mock_session_v1';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PersistedMockSession {
  phase: 'setup' | 'active' | 'summary';
  examSize: 6 | 10;
  items: ProceduralCramMockExamItem[];
  currentIndex: number;
  remainingSeconds: number;
  passedByItemId: Record<string, boolean>;
  answeredIds: Record<string, boolean>;
}

interface RawMockSession {
  phase: 'setup' | 'active' | 'summary';
  examSize: 6 | 10;
  itemRefs: Array<{
    id: string;
    kind: 'problem' | 'trap';
    moduleId: string;
    proceduralMeta?: ProceduralMockMeta;
  }>;
  currentIndex: number;
  remainingSeconds: number;
  passedByItemId: Record<string, boolean>;
  answeredIds: Record<string, boolean>;
}

export function loadPersistedMockSession(
  storageKey: string = DEFAULT_STORAGE_KEY,
  modules: readonly MathModuleSpec[] = PROBABILITY_MODULES,
  storage?: StorageLike
): PersistedMockSession | null {
  const targetStorage = storage ?? (typeof window !== 'undefined' ? window.sessionStorage : null);
  if (!targetStorage) return null;
  try {
    const raw = targetStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RawMockSession>;
    if (
      (parsed.phase !== 'active' && parsed.phase !== 'summary') ||
      !Array.isArray(parsed.itemRefs) ||
      parsed.itemRefs.length === 0
    ) {
      return null;
    }
    const modById = new Map(modules.map((m) => [m.id, m]));
    const items: ProceduralCramMockExamItem[] = [];
    for (let idx = 0; idx < parsed.itemRefs.length; idx++) {
      const ref = parsed.itemRefs[idx];
      const mod = modById.get(ref.moduleId);
      if (!mod) continue;
      if (ref.proceduralMeta) {
        const rebuilt = rebuildProceduralMockItem({
          id: ref.id,
          kind: ref.kind,
          mod,
          meta: ref.proceduralMeta,
          stepNumber: idx + 1,
        });
        if (rebuilt) items.push(rebuilt);
        continue;
      }
      if (ref.kind === 'trap') {
        const trap = mod.traps.find((t) => t.id === ref.id);
        if (trap) {
          items.push({
            id: trap.id,
            kind: 'trap',
            moduleId: mod.id,
            moduleNumber: mod.number,
            moduleShortTitle: mod.shortTitle,
            trap,
          });
        }
      } else {
        const problem = mod.problems.find((p) => p.id === ref.id);
        if (problem) {
          items.push({
            id: problem.id,
            kind: 'problem',
            moduleId: mod.id,
            moduleNumber: mod.number,
            moduleShortTitle: mod.shortTitle,
            problem,
          });
        }
      }
    }
    if (items.length === 0) return null;
    const examSize: 6 | 10 = parsed.examSize === 10 ? 10 : 6;
    const currentIndex =
      typeof parsed.currentIndex === 'number' && Number.isInteger(parsed.currentIndex)
        ? Math.max(0, Math.min(items.length - 1, parsed.currentIndex))
        : 0;
    const remainingSeconds =
      typeof parsed.remainingSeconds === 'number' && Number.isFinite(parsed.remainingSeconds)
        ? Math.max(0, Math.floor(parsed.remainingSeconds))
        : examSize === 10
          ? 30 * 60
          : 15 * 60;
    return {
      phase: parsed.phase,
      examSize,
      items,
      currentIndex,
      remainingSeconds,
      passedByItemId:
        parsed.passedByItemId && typeof parsed.passedByItemId === 'object'
          ? parsed.passedByItemId
          : {},
      answeredIds:
        parsed.answeredIds && typeof parsed.answeredIds === 'object' ? parsed.answeredIds : {},
    };
  } catch {
    return null;
  }
}

export function savePersistedMockSession(
  session: PersistedMockSession,
  storageKey: string = DEFAULT_STORAGE_KEY,
  storage?: StorageLike
): void {
  const targetStorage = storage ?? (typeof window !== 'undefined' ? window.sessionStorage : null);
  if (!targetStorage) return;
  try {
    if (session.phase === 'setup' || session.items.length === 0) {
      targetStorage.removeItem(storageKey);
      return;
    }
    const payload: RawMockSession = {
      phase: session.phase,
      examSize: session.examSize,
      itemRefs: session.items.map((it) => ({
        id: it.id,
        kind: it.kind,
        moduleId: it.moduleId,
        ...(it.proceduralMeta ? { proceduralMeta: it.proceduralMeta } : {}),
      })),
      currentIndex: session.currentIndex,
      remainingSeconds: session.remainingSeconds,
      passedByItemId: session.passedByItemId,
      answeredIds: session.answeredIds,
    };
    targetStorage.setItem(storageKey, JSON.stringify(payload));
  } catch {
    // ignore private browsing quota errors
  }
}
