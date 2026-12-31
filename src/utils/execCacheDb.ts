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
const MAX_PERSISTENT_EXEC_CACHE = 120;
const PERSISTENT_EXEC_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const EXEC_CACHE_PRUNE_EVERY_N_WRITES = 8;

let sessionWritesSincePrune = 0;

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

/**
 * Pure policy helper deciding whether an in-session `putPersistentExecBatch` write
 * should trigger an immediate IndexedDB pruning sweep inside the same transaction.
 */
export function shouldPruneExecCacheInSession(
  batchSize: number,
  priorWritesSincePrune = sessionWritesSincePrune,
  pruneInterval = EXEC_CACHE_PRUNE_EVERY_N_WRITES
): { shouldPrune: boolean; nextWritesSincePrune: number } {
  const nextCount = priorWritesSincePrune + Math.max(0, batchSize);
  if (nextCount >= pruneInterval) {
    return { shouldPrune: true, nextWritesSincePrune: 0 };
  }
  return { shouldPrune: false, nextWritesSincePrune: nextCount };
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

function sweepStoreWithPrune(store: IDBObjectStore, now = Date.now()): void {
  try {
    const getAllReq = store.getAll();
    getAllReq.onsuccess = () => {
      const raw = Array.isArray(getAllReq.result)
        ? (getAllReq.result as PersistentExecRecord[])
        : [];
      const { evictKeys } = pruneExecCacheRecords(
        raw,
        MAX_PERSISTENT_EXEC_CACHE,
        PERSISTENT_EXEC_TTL_MS,
        now
      );
      for (const key of evictKeys) {
        try {
          store.delete(key);
        } catch {
          // ignore individual eviction failures
        }
      }
    };
  } catch {
    // ignore sweep failure
  }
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
        sessionWritesSincePrune = 0;
        resolve(keep);
      };
      getAllReq.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

/**
 * Persists one or more Rust compilation records to IndexedDB in a single write transaction
 * and runs periodic in-session pruning so long study sessions stay strictly bounded.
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
      let writtenCount = 0;
      for (const entry of entries) {
        if (!entry.key) continue;
        store.put({
          ...entry,
          updatedAt: now,
        } satisfies PersistentExecRecord);
        writtenCount += 1;
      }
      const pruneDecision = shouldPruneExecCacheInSession(
        writtenCount,
        sessionWritesSincePrune
      );
      sessionWritesSincePrune = pruneDecision.nextWritesSincePrune;
      if (pruneDecision.shouldPrune) {
        sweepStoreWithPrune(store, now);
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

export async function deletePersistentExecEntry(key: string): Promise<void> {
  if (!key) return;
  const db = await openExecCacheDb();
  if (!db) return;

  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearPersistentExecCache(): Promise<void> {
  sessionWritesSincePrune = 0;
  const db = await openExecCacheDb();
  if (!db) return;

  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}
