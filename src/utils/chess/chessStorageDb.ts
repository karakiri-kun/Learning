import type { ChessGameRecord, ChessPrefs } from './chessTypes.ts';

const DB_NAME = 'rbw-chess-db';
const DB_VERSION = 1;
const STORE_GAMES = 'games';
const PREFS_KEY = 'rbw.chessPrefs.v1';

const memoryFallback = new Map<string, ChessGameRecord>();

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openChessDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_GAMES)) {
        db.createObjectStore(STORE_GAMES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open Chess IndexedDB'));
  });
}

export async function loadChessGames(): Promise<ChessGameRecord[]> {
  if (!hasIndexedDb()) {
    return Array.from(memoryFallback.values()).sort((a, b) => b.playedAt - a.playedAt);
  }
  try {
    const db = await openChessDb();
    return await new Promise<ChessGameRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_GAMES, 'readonly');
      const store = tx.objectStore(STORE_GAMES);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as ChessGameRecord[]) ?? [];
        resolve(list.sort((a, b) => b.playedAt - a.playedAt));
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to read Chess games'));
    });
  } catch {
    return Array.from(memoryFallback.values()).sort((a, b) => b.playedAt - a.playedAt);
  }
}

export async function upsertChessGames(games: readonly ChessGameRecord[]): Promise<number> {
  if (games.length === 0) return 0;
  for (const game of games) {
    memoryFallback.set(game.id, game);
  }
  if (!hasIndexedDb()) return games.length;
  try {
    const db = await openChessDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_GAMES, 'readwrite');
      const store = tx.objectStore(STORE_GAMES);
      for (const game of games) {
        store.put(game);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save Chess games'));
    });
  } catch {
    // Already persisted to in-memory fallback
  }
  return games.length;
}

export async function clearChessGames(): Promise<void> {
  memoryFallback.clear();
  if (!hasIndexedDb()) return;
  try {
    const db = await openChessDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_GAMES, 'readwrite');
      const store = tx.objectStore(STORE_GAMES);
      store.clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear Chess games'));
    });
  } catch {
    // Ignore IDB clear failure
  }
}

const DEFAULT_PREFS: ChessPrefs = {
  chessComUsername: '',
  lichessUsername: '',
  flipped: false,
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
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveChessPrefs(prefs: ChessPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}
