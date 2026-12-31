/**
 * Zero-dependency IndexedDB local-first mirror & dirty-key sync outbox.
 *
 * Mirrors heavy learner stores (`scratch`, `mockHistory`, `cramSchedules`, `fsrsDeck`)
 * out of synchronous 5 MB `localStorage` into IndexedDB (`rbw-local-first-v1`) and
 * records exact dirty keys (`namespace:recordKey`) so future cloud adapters can
 * perform granular delta upserts instead of full-state rewrites.
 */

export type LocalFirstNamespace = 'scratch' | 'mockHistory' | 'cramSchedules' | 'fsrsDeck';

export interface OutboxDirtyEntry {
  readonly dirtyKey: string;
  readonly namespace: LocalFirstNamespace;
  readonly recordKey: string;
  readonly updatedAt: number;
}

interface StoredLocalRecord {
  readonly dirtyKey: string;
  readonly namespace: LocalFirstNamespace;
  readonly recordKey: string;
  readonly payload: unknown;
  readonly updatedAt: number;
}

const DB_NAME = 'rbw-local-first-v1';
const DB_VERSION = 1;
const RECORDS_STORE = 'records';
const OUTBOX_STORE = 'outbox';

const memoryOutbox = new Map<string, OutboxDirtyEntry>();
const memoryRecords = new Map<string, StoredLocalRecord>();
let dbPromise: Promise<IDBDatabase | null> | null = null;
let persistRequested = false;

function requestDurableStorage(): void {
  if (persistRequested || typeof navigator === 'undefined') return;
  persistRequested = true;
  void navigator.storage?.persist?.().catch(() => {});
}

function openLocalFirstDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(RECORDS_STORE)) {
          db.createObjectStore(RECORDS_STORE, { keyPath: 'dirtyKey' });
        }
        if (!db.objectStoreNames.contains(OUTBOX_STORE)) {
          db.createObjectStore(OUTBOX_STORE, { keyPath: 'dirtyKey' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export function makeDirtyKey(namespace: LocalFirstNamespace, recordKey: string): string {
  return `${namespace}:${recordKey}`;
}

/**
 * Mirrors a record to IndexedDB (and in-memory mirror) and marks its key dirty
 * in the sync outbox so delta cloud adapters know exactly which rows changed.
 */
export function mirrorLocalFirstRecord(
  namespace: LocalFirstNamespace,
  recordKey: string,
  payload: unknown,
  updatedAt = Date.now()
): void {
  const dirtyKey = makeDirtyKey(namespace, recordKey);
  const record: StoredLocalRecord = { dirtyKey, namespace, recordKey, payload, updatedAt };
  const entry: OutboxDirtyEntry = { dirtyKey, namespace, recordKey, updatedAt };

  memoryRecords.set(dirtyKey, record);
  memoryOutbox.set(dirtyKey, entry);
  requestDurableStorage();

  void openLocalFirstDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction([RECORDS_STORE, OUTBOX_STORE], 'readwrite');
      tx.objectStore(RECORDS_STORE).put(record);
      tx.objectStore(OUTBOX_STORE).put(entry);
      tx.onerror = () => {
        console.warn('[localFirstOutboxDb] IndexedDB mirror failed:', tx.error?.message ?? 'write failed');
      };
      tx.onabort = () => {
        console.warn('[localFirstOutboxDb] IndexedDB mirror failed:', tx.error?.message ?? 'write aborted');
      };
    } catch (err) {
      console.warn('[localFirstOutboxDb] IndexedDB mirror failed:', err instanceof Error ? err.message : err);
    }
  });
}

/**
 * Lists pending dirty outbox entries (oldest-first), optionally filtered by namespace.
 */
export function listDirtyOutboxKeys(namespace?: LocalFirstNamespace): OutboxDirtyEntry[] {
  const all = Array.from(memoryOutbox.values());
  const filtered = namespace ? all.filter((e) => e.namespace === namespace) : all;
  return filtered.sort((a, b) => a.updatedAt - b.updatedAt);
}

/**
 * Acknowledges synced dirty keys and removes them from the outbox.
 */
export function acknowledgeOutboxKeys(dirtyKeys: readonly string[]): void {
  if (dirtyKeys.length === 0) return;
  for (const key of dirtyKeys) {
    memoryOutbox.delete(key);
  }
  void openLocalFirstDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(OUTBOX_STORE, 'readwrite');
      const store = tx.objectStore(OUTBOX_STORE);
      for (const key of dirtyKeys) {
        store.delete(key);
      }
    } catch {
      // Ignore IndexedDB errors
    }
  });
}

/**
 * Loads a mirrored record from memory or IndexedDB (fallback when `localStorage` is cleared).
 */
export async function loadLocalFirstRecord<T>(
  namespace: LocalFirstNamespace,
  recordKey: string
): Promise<T | null> {
  const dirtyKey = makeDirtyKey(namespace, recordKey);
  const mem = memoryRecords.get(dirtyKey);
  if (mem) return mem.payload as T;

  const db = await openLocalFirstDb();
  if (!db) return null;
  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(RECORDS_STORE, 'readonly');
      const req = tx.objectStore(RECORDS_STORE).get(dirtyKey);
      req.onsuccess = () => {
        const hit = req.result as StoredLocalRecord | undefined;
        resolve(hit ? (hit.payload as T) : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteLocalFirstRecord(
  namespace: LocalFirstNamespace,
  recordKey: string
): Promise<void> {
  const dirtyKey = makeDirtyKey(namespace, recordKey);
  memoryRecords.delete(dirtyKey);
  memoryOutbox.delete(dirtyKey);

  const db = await openLocalFirstDb();
  if (!db) return;
  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([RECORDS_STORE, OUTBOX_STORE], 'readwrite');
      tx.objectStore(RECORDS_STORE).delete(dirtyKey);
      tx.objectStore(OUTBOX_STORE).delete(dirtyKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearLocalFirstOutbox(): Promise<void> {
  memoryRecords.clear();
  memoryOutbox.clear();

  const db = await openLocalFirstDb();
  if (!db) return;
  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([RECORDS_STORE, OUTBOX_STORE], 'readwrite');
      tx.objectStore(RECORDS_STORE).clear();
      tx.objectStore(OUTBOX_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function resetLocalFirstOutboxForTest(): void {
  memoryOutbox.clear();
  memoryRecords.clear();
}
