import type { CompactFsrsCard } from '../../types/fsrs.ts';
import type {
  ChessBlunderPuzzle,
  ChessGameAnalysis,
  ChessGameRecord,
  ChessPrefs,
} from './chessTypes.ts';

const DB_NAME = 'rbw-chess-db';
const DB_VERSION = 2;
const STORE_GAMES = 'games';
const STORE_ANALYSES = 'analyses';
const STORE_PUZZLES = 'puzzles';
const PREFS_KEY = 'rbw.chessPrefs.v1';

const memoryGames = new Map<string, ChessGameRecord>();
const memoryAnalyses = new Map<string, ChessGameAnalysis>();
const memoryPuzzles = new Map<string, ChessBlunderPuzzle>();

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

let persistRequested = false;

function requestDurableStorage(): void {
  if (persistRequested || typeof navigator === 'undefined') return;
  persistRequested = true;
  void navigator.storage?.persist?.().catch(() => {});
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openChessDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_GAMES)) {
        db.createObjectStore(STORE_GAMES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ANALYSES)) {
        db.createObjectStore(STORE_ANALYSES, { keyPath: 'gameId' });
      }
      if (!db.objectStoreNames.contains(STORE_PUZZLES)) {
        db.createObjectStore(STORE_PUZZLES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => {
        dbPromise = null;
      };
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onblocked = () => {
      dbPromise = null;
      reject(new Error('Chess IndexedDB open blocked by another tab'));
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open Chess IndexedDB'));
    };
  });
  return dbPromise;
}

export async function loadChessGamesResult(): Promise<{
  games: ChessGameRecord[];
  error: string | null;
}> {
  if (!hasIndexedDb()) {
    return {
      games: Array.from(memoryGames.values()).sort((a, b) => b.playedAt - a.playedAt),
      error: null,
    };
  }
  try {
    const db = await openChessDb();
    const list = await new Promise<ChessGameRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_GAMES, 'readonly');
      const store = tx.objectStore(STORE_GAMES);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as ChessGameRecord[]) ?? [];
        resolve(rows.sort((a, b) => b.playedAt - a.playedAt));
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to read Chess games'));
    });
    return { games: list, error: null };
  } catch {
    return {
      games: Array.from(memoryGames.values()).sort((a, b) => b.playedAt - a.playedAt),
      error:
        'Could not read local game storage (IndexedDB). Your saved games were not deleted — reload or check browser storage permissions.',
    };
  }
}

export async function loadChessGames(): Promise<ChessGameRecord[]> {
  return loadChessGamesResult().then((r) => r.games);
}

export async function upsertChessGames(games: readonly ChessGameRecord[]): Promise<number> {
  if (games.length === 0) return 0;
  for (const game of games) {
    memoryGames.set(game.id, game);
  }
  if (!hasIndexedDb()) return games.length;
  requestDurableStorage();
  const db = await openChessDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_GAMES, 'readwrite');
    const store = tx.objectStore(STORE_GAMES);
    for (const game of games) {
      store.put(game);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save Chess games to IndexedDB'));
    tx.onabort = () => reject(tx.error ?? new Error('Chess games IndexedDB write aborted'));
  });
  return games.length;
}

export async function clearChessGames(): Promise<void> {
  memoryGames.clear();
  if (!hasIndexedDb()) return;
  try {
    const db = await openChessDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_GAMES, 'readwrite');
      tx.objectStore(STORE_GAMES).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear Chess games'));
    });
  } catch {
    // Ignore IDB clear failure
  }
}

export async function saveChessAnalysis(analysis: ChessGameAnalysis): Promise<void> {
  memoryAnalyses.set(analysis.gameId, analysis);
  if (!hasIndexedDb()) return;
  requestDurableStorage();
  const db = await openChessDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_ANALYSES, 'readwrite');
    tx.objectStore(STORE_ANALYSES).put(analysis);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save Chess analysis to IndexedDB'));
    tx.onabort = () => reject(tx.error ?? new Error('Chess analysis IndexedDB write aborted'));
  });
}

export async function loadChessAnalysis(gameId: string): Promise<ChessGameAnalysis | null> {
  if (!hasIndexedDb()) {
    return memoryAnalyses.get(gameId) ?? null;
  }
  try {
    const db = await openChessDb();
    return await new Promise<ChessGameAnalysis | null>((resolve, reject) => {
      const tx = db.transaction(STORE_ANALYSES, 'readonly');
      const req = tx.objectStore(STORE_ANALYSES).get(gameId);
      req.onsuccess = () => resolve((req.result as ChessGameAnalysis | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Failed to load Chess analysis'));
    });
  } catch {
    return memoryAnalyses.get(gameId) ?? null;
  }
}

export async function loadChessPuzzles(): Promise<ChessBlunderPuzzle[]> {
  if (!hasIndexedDb()) {
    return Array.from(memoryPuzzles.values()).sort((a, b) => a.fsrs.due - b.fsrs.due);
  }
  try {
    const db = await openChessDb();
    return await new Promise<ChessBlunderPuzzle[]>((resolve, reject) => {
      const tx = db.transaction(STORE_PUZZLES, 'readonly');
      const req = tx.objectStore(STORE_PUZZLES).getAll();
      req.onsuccess = () => {
        const list = (req.result as ChessBlunderPuzzle[]) ?? [];
        resolve(list.sort((a, b) => a.fsrs.due - b.fsrs.due));
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to load Chess puzzles'));
    });
  } catch {
    return Array.from(memoryPuzzles.values()).sort((a, b) => a.fsrs.due - b.fsrs.due);
  }
}

export async function upsertChessPuzzles(puzzles: readonly ChessBlunderPuzzle[]): Promise<number> {
  if (puzzles.length === 0) return 0;
  for (const puzzle of puzzles) {
    memoryPuzzles.set(puzzle.id, puzzle);
  }
  if (!hasIndexedDb()) return puzzles.length;
  requestDurableStorage();
  const db = await openChessDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PUZZLES, 'readwrite');
    const store = tx.objectStore(STORE_PUZZLES);
    for (const puzzle of puzzles) {
      store.put(puzzle);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save Chess puzzles to IndexedDB'));
    tx.onabort = () => reject(tx.error ?? new Error('Chess puzzles IndexedDB write aborted'));
  });
  return puzzles.length;
}

function createInitialFsrsCard(nowMs: number): CompactFsrsCard {
  return { s: 1, d: 5, due: nowMs, last: nowMs, r: 0, l: 0, st: 0 };
}

export async function deleteChessPuzzle(id: string): Promise<void> {
  memoryPuzzles.delete(id);
  if (!hasIndexedDb()) return;
  try {
    const db = await openChessDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PUZZLES, 'readwrite');
      tx.objectStore(STORE_PUZZLES).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete Chess puzzle'));
    });
  } catch {
    // Already removed from in-memory fallback
  }
}

export async function clearChessPuzzles(): Promise<void> {
  memoryPuzzles.clear();
  if (!hasIndexedDb()) return;
  try {
    const db = await openChessDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PUZZLES, 'readwrite');
      tx.objectStore(STORE_PUZZLES).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear Chess puzzles'));
    });
  } catch {
    // Ignore IDB clear failure
  }
}

export async function resetChessPuzzlesProgress(
  puzzleIds?: readonly string[]
): Promise<ChessBlunderPuzzle[]> {
  const existing = await loadChessPuzzles();
  const idSet = puzzleIds ? new Set(puzzleIds) : null;
  const nowMs = Date.now();
  const updated = existing.map((puzzle) =>
    !idSet || idSet.has(puzzle.id)
      ? { ...puzzle, fsrs: createInitialFsrsCard(nowMs) }
      : puzzle
  );
  await upsertChessPuzzles(updated);
  return updated;
}

const DEFAULT_PREFS: ChessPrefs = {
  chessComUsername: '',
  lichessUsername: '',
  flipped: false,
  primaryPlayer: null,
};

export function loadChessPrefs(): ChessPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<ChessPrefs>;
    return {
      chessComUsername: typeof parsed.chessComUsername === 'string' ? parsed.chessComUsername : '',
      lichessUsername: typeof parsed.lichessUsername === 'string' ? parsed.lichessUsername : '',
      flipped: Boolean(parsed.flipped),
      primaryPlayer:
        typeof parsed.primaryPlayer === 'string' && parsed.primaryPlayer.trim()
          ? parsed.primaryPlayer.trim()
          : null,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveChessPrefs(prefs: ChessPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized: ChessPrefs = {
      ...prefs,
      primaryPlayer:
        typeof prefs.primaryPlayer === 'string' && prefs.primaryPlayer.trim()
          ? prefs.primaryPlayer.trim()
          : null,
    };
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors
  }
}
