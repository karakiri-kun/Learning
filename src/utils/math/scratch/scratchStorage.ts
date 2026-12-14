import { mirrorLocalFirstRecord } from '../../storage/localFirstOutboxDb.ts';

export const MATH_SCRATCH_STORAGE_KEY = 'rbw_math_scratch_v1';
const MAX_STORED_SCRATCH_ENTRIES = 40;

export interface MathScratchDocument {
  calcText: string;
  notesText?: string;
  updatedAt: number;
}

type ScratchStoreMap = Record<string, MathScratchDocument>;

export function makeScratchKey(courseId: string, itemId?: string | null): string {
  const cleanItem = itemId && itemId.trim() ? itemId.trim() : '__global__';
  return `${courseId}:${cleanItem}`;
}

function readAllScratchDocs(): ScratchStoreMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(MATH_SCRATCH_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as ScratchStoreMap;
  } catch {
    return {};
  }
}

function writeAllScratchDocs(map: ScratchStoreMap): void {
  if (typeof window === 'undefined') return;
  try {
    // Keep all __global__ sheets plus the most recent MAX_STORED_SCRATCH_ENTRIES problem sheets
    const entries = Object.entries(map);
    if (entries.length > MAX_STORED_SCRATCH_ENTRIES + 4) {
      const globals = entries.filter(([k]) => k.endsWith(':__global__'));
      const locals = entries
        .filter(([k]) => !k.endsWith(':__global__'))
        .sort((a, b) => (b[1]?.updatedAt ?? 0) - (a[1]?.updatedAt ?? 0))
        .slice(0, MAX_STORED_SCRATCH_ENTRIES);
      const pruned: ScratchStoreMap = Object.fromEntries([...globals, ...locals]);
      window.localStorage.setItem(MATH_SCRATCH_STORAGE_KEY, JSON.stringify(pruned));
      return;
    }
    window.localStorage.setItem(MATH_SCRATCH_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore private-mode / quota errors
  }
}

export function loadScratchDoc(courseId: string, itemId?: string | null): MathScratchDocument {
  const key = makeScratchKey(courseId, itemId);
  const all = readAllScratchDocs();
  const hit = all[key];
  if (hit && typeof hit.calcText === 'string') {
    return {
      calcText: hit.calcText,
      notesText: typeof hit.notesText === 'string' ? hit.notesText : undefined,
      updatedAt: typeof hit.updatedAt === 'number' ? hit.updatedAt : Date.now(),
    };
  }
  return { calcText: '', updatedAt: 0 };
}

export function saveScratchDoc(
  courseId: string,
  itemId: string | null | undefined,
  patch: Partial<Pick<MathScratchDocument, 'calcText' | 'notesText'>>
): void {
  const key = makeScratchKey(courseId, itemId);
  const all = readAllScratchDocs();
  const prev = all[key] ?? { calcText: '', updatedAt: 0 };
  const nextDoc: MathScratchDocument = {
    calcText: patch.calcText !== undefined ? patch.calcText : prev.calcText,
    notesText: patch.notesText !== undefined ? patch.notesText : prev.notesText,
    updatedAt: Date.now(),
  };
  all[key] = nextDoc;
  writeAllScratchDocs(all);
  mirrorLocalFirstRecord('scratch', key, nextDoc, nextDoc.updatedAt);
}
