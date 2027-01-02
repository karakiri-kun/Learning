export type InteractiveLabId = 'chess-workbench' | 'finance-workbench' | 'schedule-workbench';

export interface InteractiveLabDescriptor {
  readonly id: InteractiveLabId;
  readonly path: string;
  readonly title: string;
  readonly subtitle: string;
  readonly badge: string;
}

export const INTERACTIVE_LABS: readonly InteractiveLabDescriptor[] = [
  {
    id: 'chess-workbench',
    path: '/labs/chess',
    title: 'Chess Mastery Workbench',
    subtitle: 'Chess.com & Lichess sync · Lozza oracle · Gemma coach · PvP',
    badge: 'Interactive Lab',
  },
  {
    id: 'finance-workbench',
    path: '/labs/finance',
    title: 'Personal Finance Lab',
    subtitle: 'Local-first cash flow · Debt oracle · Monte Carlo goals · Stress tests',
    badge: 'Interactive Lab',
  },
  {
    id: 'schedule-workbench',
    path: '/labs/schedule',
    title: 'Schedule Lab',
    subtitle: 'Daily goals · Focus timer · App calendar · Study plan',
    badge: 'Interactive Lab',
  },
] as const;

export const OPEN_LAB_EVENT = 'rbw:open-lab';

export function getInteractiveLabById(
  labId: InteractiveLabId
): InteractiveLabDescriptor | undefined {
  return INTERACTIVE_LABS.find((lab) => lab.id === labId);
}

export function openInteractiveLab(labId: InteractiveLabId): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<InteractiveLabId>(OPEN_LAB_EVENT, { detail: labId }));
}

export function subscribeInteractiveLab(listener: (labId: InteractiveLabId) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<unknown>).detail;
    if (isInteractiveLabId(detail)) {
      listener(detail);
    }
  };
  window.addEventListener(OPEN_LAB_EVENT, handler);
  return () => window.removeEventListener(OPEN_LAB_EVENT, handler);
}

export const PINNED_LABS_STORAGE_KEY = 'rbw.pinnedLabs.v1';
export const PENDING_CHESS_ROOM_KEY = 'rbw.pendingChessRoom.v1';

export function readPendingChessRoom(): string | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_CHESS_ROOM_KEY);
    const cleaned = raw?.trim().toUpperCase() ?? '';
    return cleaned.length > 0 ? cleaned : null;
  } catch {
    return null;
  }
}

export function savePendingChessRoom(code: string | null): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    const cleaned = code?.trim().toUpperCase() ?? '';
    if (cleaned.length > 0) {
      window.sessionStorage.setItem(PENDING_CHESS_ROOM_KEY, cleaned);
    } else {
      window.sessionStorage.removeItem(PENDING_CHESS_ROOM_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

const VALID_LAB_IDS = new Set<string>(INTERACTIVE_LABS.map((lab) => lab.id));

function isInteractiveLabId(value: unknown): value is InteractiveLabId {
  return typeof value === 'string' && VALID_LAB_IDS.has(value);
}

export function loadPinnedLabIds(): InteractiveLabId[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(PINNED_LABS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<InteractiveLabId>();
    const result: InteractiveLabId[] = [];
    for (const item of parsed) {
      if (isInteractiveLabId(item) && !seen.has(item)) {
        seen.add(item);
        result.push(item);
      }
    }
    return result;
  } catch {
    return [];
  }
}

export function savePinnedLabIds(ids: readonly InteractiveLabId[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const deduped = Array.from(new Set(ids.filter(isInteractiveLabId)));
    window.localStorage.setItem(PINNED_LABS_STORAGE_KEY, JSON.stringify(deduped));
  } catch {
    // Ignore storage access errors
  }
}

export function togglePinnedLabId(
  ids: readonly InteractiveLabId[],
  labId: InteractiveLabId
): InteractiveLabId[] {
  if (ids.includes(labId)) {
    return ids.filter((id) => id !== labId);
  }
  return [...ids, labId];
}
