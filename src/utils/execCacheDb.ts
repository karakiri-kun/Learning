export interface PersistentExecRecord {
  key: string;
  success: boolean;
  stdout: string;
  stderr: string;
  edition?: string;
  backend?: string;
  updatedAt: number;
}

const DB_NAME = 'rbw-exec-cache-v1';
const STORE_NAME = 'runs';
const DB_VERSION = 1;
export const MAX_PERSISTENT_EXEC_CACHE = 120;
export const PERSISTENT_EXEC_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * Pure deterministic pruning helper: drops expired entries and keeps the newest
 * `maxEntries` records so persistent browser storage stays strictly bounded.
 */
export function pruneExecCacheRecords(
  records: readonly PersistentExecRecord[],
  maxEntries = MAX_PERSISTENT_EXEC_CACHE,
  ttlMs = PERSISTENT_EXEC_TTL_MS,
  now = Date.now()
): { keep: PersistentExecRecord[]; evictKeys: string[] } {
  const valid: PersistentExecRecord[] = [];
  const evictKeys: string[] = [];

  for (const rec of records) {
    if (!rec || typeof rec.key !== 'string' || now - rec.updatedAt > ttlMs) {
      if (rec?.key) evictKeys.push(rec.key);
      continue;
    }
    valid.push(rec);
  }

  valid.sort((a, b) => b.updatedAt - a.updatedAt);
  const keep = valid.slice(0, maxEntries);
  for (const dropped of valid.slice(maxEntries)) {
    evictKeys.push(dropped.key);
  }
  return { keep, evictKeys };
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openExecCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

/**
 * Loads valid, non-expired cached Rust compilation results from IndexedDB
 * so built-in lessons and solved snippets compile in 0 ms across browser sessions
 * and container restarts.
 */
export async function loadPersistentExecCache(): Promise<PersistentExecRecord[]> {
  const db = await openExecCacheDb();
  if (!db) return [];

  return new Promise<PersistentExecRecord[]>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getAllReq = store.getAll();

      getAllReq.onsuccess = () => {
        const raw = Array.isArray(getAllReq.result)
          ? (getAllReq.result as PersistentExecRecord[])
          : [];
        const { keep, evictKeys } = pruneExecCacheRecords(raw);
        for (const key of evictKeys) {
          try {
            store.delete(key);
          } catch {
            // ignore individual eviction failures
          }
        }
        resolve(keep);
      };
      getAllReq.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

/**
 * Persists one or more Rust compilation records to IndexedDB in a single write transaction.
 */
export async function putPersistentExecBatch(
  entries: readonly Omit<PersistentExecRecord, 'updatedAt'>[]
): Promise<void> {
  if (entries.length === 0) return;
  const db = await openExecCacheDb();
  if (!db) return;

  const now = Date.now();
  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const entry of entries) {
        if (!entry.key) continue;
        store.put({
          ...entry,
          updatedAt: now,
        } satisfies PersistentExecRecord);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function putPersistentExecEntry(
  entry: Omit<PersistentExecRecord, 'updatedAt'>
): Promise<void> {
  await putPersistentExecBatch([entry]);
}
