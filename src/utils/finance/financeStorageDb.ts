import { normalizeFinanceProfile, type FinanceProfile } from './financeTypes.ts';
import type {
  FinanceCategoryRule,
  FinanceTransaction,
  MergeTransactionsResult,
} from './financeLedgerTypes.ts';
export { exportFinanceBackupJson, parseFinanceBackupJson } from './financeBackup.ts';

const DB_NAME = 'rbw-finance-db';
const DB_VERSION = 2;
const STORE_PROFILE = 'profile';
const STORE_TRANSACTIONS = 'transactions';
const STORE_CATEGORY_RULES = 'categoryRules';
const PROFILE_KEY = 'primary';

let memoryProfile: FinanceProfile | null = null;
let memoryTransactions: FinanceTransaction[] = [];
let memoryCategoryRules: FinanceCategoryRule[] | null = null;
let persistRequested = false;
let dbPromise: Promise<IDBDatabase> | null = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function requestDurableStorage(): void {
  if (persistRequested || typeof navigator === 'undefined') return;
  persistRequested = true;
  void navigator.storage?.persist?.().catch(() => {});
}

function openFinanceDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROFILE)) {
        db.createObjectStore(STORE_PROFILE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_TRANSACTIONS)) {
        const txStore = db.createObjectStore(STORE_TRANSACTIONS, { keyPath: 'id' });
        txStore.createIndex('timestampMs', 'timestampMs', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CATEGORY_RULES)) {
        db.createObjectStore(STORE_CATEGORY_RULES, { keyPath: 'id' });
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
      reject(new Error('Finance IndexedDB open blocked by another tab'));
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open Finance IndexedDB'));
    };
  });
  return dbPromise;
}

export async function loadFinanceProfileResult(): Promise<{
  data: FinanceProfile | null;
  error: string | null;
}> {
  if (!hasIndexedDb()) {
    return { data: memoryProfile, error: null };
  }
  try {
    const db = await openFinanceDb();
    const record = await new Promise<{ key: string; profile: FinanceProfile } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_PROFILE, 'readonly');
        const req = tx.objectStore(STORE_PROFILE).get(PROFILE_KEY);
        req.onsuccess = () =>
          resolve(req.result as { key: string; profile: FinanceProfile } | undefined);
        req.onerror = () => reject(req.error ?? new Error('Failed to read finance profile'));
      }
    );
    const raw = record?.profile ?? null;
    const data: FinanceProfile | null = raw ? normalizeFinanceProfile(raw) : null;
    if (data) memoryProfile = data;
    return { data, error: null };
  } catch {
    return {
      data: memoryProfile,
      error:
        'Could not read local finance storage (IndexedDB). Reload or check browser storage permissions.',
    };
  }
}

export async function saveFinanceProfile(profile: FinanceProfile): Promise<{ error: string | null }> {
  const stamped: FinanceProfile = { ...profile, updatedAtIso: new Date().toISOString() };
  memoryProfile = stamped;
  if (!hasIndexedDb()) {
    return { error: null };
  }
  try {
    requestDurableStorage();
    const db = await openFinanceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROFILE, 'readwrite');
      tx.objectStore(STORE_PROFILE).put({ key: PROFILE_KEY, profile: stamped });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save finance profile'));
      tx.onabort = () => reject(tx.error ?? new Error('Finance IndexedDB write aborted'));
    });
    return { error: null };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Failed to save finance profile to IndexedDB.',
    };
  }
}

export async function deleteFinanceDebt(
  profile: FinanceProfile,
  debtId: string
): Promise<{ data: FinanceProfile; error: string | null }> {
  const next: FinanceProfile = {
    ...profile,
    debts: profile.debts.filter((d) => d.id !== debtId),
    updatedAtIso: new Date().toISOString(),
  };
  const { error } = await saveFinanceProfile(next);
  return { data: next, error };
}

export async function loadFinanceTransactionsResult(): Promise<{
  data: FinanceTransaction[];
  error: string | null;
}> {
  if (!hasIndexedDb()) {
    return {
      data: [...memoryTransactions].sort((a, b) => b.timestampMs - a.timestampMs),
      error: null,
    };
  }
  try {
    const db = await openFinanceDb();
    const records = await new Promise<FinanceTransaction[]>((resolve, reject) => {
      const tx = db.transaction(STORE_TRANSACTIONS, 'readonly');
      const req = tx.objectStore(STORE_TRANSACTIONS).getAll();
      req.onsuccess = () => resolve((req.result as FinanceTransaction[]) ?? []);
      req.onerror = () => reject(req.error ?? new Error('Failed to read finance transactions'));
    });
    const sorted = [...records].sort((a, b) => b.timestampMs - a.timestampMs);
    memoryTransactions = sorted;
    return { data: sorted, error: null };
  } catch {
    return {
      data: [...memoryTransactions].sort((a, b) => b.timestampMs - a.timestampMs),
      error:
        'Could not read local finance ledger (IndexedDB). Reload or check browser storage permissions.',
    };
  }
}

export async function mergeFinanceTransactions(
  incoming: readonly FinanceTransaction[]
): Promise<MergeTransactionsResult> {
  const existingResult = await loadFinanceTransactionsResult();
  if (existingResult.error && hasIndexedDb()) {
    return {
      added: 0,
      skippedDuplicates: 0,
      total: existingResult.data.length,
      error: existingResult.error,
    };
  }

  const byId = new Map<string, FinanceTransaction>(existingResult.data.map((t) => [t.id, t]));
  let added = 0;
  let skippedDuplicates = 0;
  const toInsert: FinanceTransaction[] = [];

  for (const row of incoming) {
    if (byId.has(row.id)) {
      skippedDuplicates += 1;
    } else {
      byId.set(row.id, row);
      toInsert.push(row);
      added += 1;
    }
  }

  const merged = Array.from(byId.values()).sort((a, b) => b.timestampMs - a.timestampMs);
  memoryTransactions = merged;

  if (!hasIndexedDb() || toInsert.length === 0) {
    return { added, skippedDuplicates, total: merged.length, error: null };
  }

  try {
    requestDurableStorage();
    const db = await openFinanceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TRANSACTIONS, 'readwrite');
      const store = tx.objectStore(STORE_TRANSACTIONS);
      for (const item of toInsert) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save finance transactions'));
      tx.onabort = () => reject(tx.error ?? new Error('Finance IndexedDB ledger write aborted'));
    });
    return { added, skippedDuplicates, total: merged.length, error: null };
  } catch (err) {
    return {
      added: 0,
      skippedDuplicates,
      total: existingResult.data.length,
      error: err instanceof Error ? err.message : 'Failed to persist finance transactions.',
    };
  }
}

export async function updateFinanceTransactionCategory(
  txId: string,
  category: FinanceTransaction['category']
): Promise<{ error: string | null }> {
  const existing = memoryTransactions.find((t) => t.id === txId);
  if (existing) {
    const isTransfer = category === 'transfer';
    const updated: FinanceTransaction = {
      ...existing,
      category,
      isTransfer,
      transferPairId: isTransfer ? existing.transferPairId : undefined,
    };
    memoryTransactions = memoryTransactions.map((t) => (t.id === txId ? updated : t));
    if (!hasIndexedDb()) return { error: null };
    try {
      requestDurableStorage();
      const db = await openFinanceDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_TRANSACTIONS, 'readwrite');
        tx.objectStore(STORE_TRANSACTIONS).put(updated);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to update transaction category'));
        tx.onabort = () => reject(tx.error ?? new Error('Finance IndexedDB update aborted'));
      });
      return { error: null };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Failed to update transaction category.',
      };
    }
  }
  return { error: 'Transaction not found.' };
}

export async function updateFinanceTransaction(
  updated: FinanceTransaction
): Promise<{ error: string | null }> {
  const exists = memoryTransactions.some((t) => t.id === updated.id);
  memoryTransactions = (
    exists
      ? memoryTransactions.map((t) => (t.id === updated.id ? updated : t))
      : [...memoryTransactions, updated]
  ).sort((a, b) => b.timestampMs - a.timestampMs);

  if (!hasIndexedDb()) return { error: null };
  try {
    requestDurableStorage();
    const db = await openFinanceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TRANSACTIONS, 'readwrite');
      tx.objectStore(STORE_TRANSACTIONS).put(updated);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to update finance transaction'));
      tx.onabort = () => reject(tx.error ?? new Error('Finance IndexedDB update aborted'));
    });
    return { error: null };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Failed to update finance transaction.',
    };
  }
}

export async function deleteFinanceTransaction(txId: string): Promise<{ error: string | null }> {
  memoryTransactions = memoryTransactions.filter((t) => t.id !== txId);
  if (!hasIndexedDb()) return { error: null };
  try {
    const db = await openFinanceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TRANSACTIONS, 'readwrite');
      tx.objectStore(STORE_TRANSACTIONS).delete(txId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete finance transaction'));
      tx.onabort = () => reject(tx.error ?? new Error('Finance IndexedDB delete aborted'));
    });
    return { error: null };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Failed to delete finance transaction.',
    };
  }
}

export async function clearFinanceTransactions(): Promise<{ error: string | null }> {
  memoryTransactions = [];
  if (!hasIndexedDb()) return { error: null };
  try {
    const db = await openFinanceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TRANSACTIONS, 'readwrite');
      tx.objectStore(STORE_TRANSACTIONS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear finance transactions'));
      tx.onabort = () => reject(tx.error ?? new Error('Finance IndexedDB clear aborted'));
    });
    return { error: null };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Failed to clear finance transactions.',
    };
  }
}

export async function loadFinanceCategoryRulesResult(): Promise<{
  data: FinanceCategoryRule[] | null;
  error: string | null;
}> {
  if (!hasIndexedDb()) {
    return { data: memoryCategoryRules, error: null };
  }
  try {
    const db = await openFinanceDb();
    const records = await new Promise<FinanceCategoryRule[]>((resolve, reject) => {
      const tx = db.transaction(STORE_CATEGORY_RULES, 'readonly');
      const req = tx.objectStore(STORE_CATEGORY_RULES).getAll();
      req.onsuccess = () => resolve((req.result as FinanceCategoryRule[]) ?? []);
      req.onerror = () => reject(req.error ?? new Error('Failed to read category rules'));
    });
    if (records.length > 0) memoryCategoryRules = records;
    return { data: records.length > 0 ? records : null, error: null };
  } catch {
    return {
      data: memoryCategoryRules,
      error: 'Could not read local category rules (IndexedDB).',
    };
  }
}

export async function saveFinanceCategoryRules(
  rules: readonly FinanceCategoryRule[]
): Promise<{ error: string | null }> {
  memoryCategoryRules = [...rules];
  if (!hasIndexedDb()) return { error: null };
  try {
    requestDurableStorage();
    const db = await openFinanceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CATEGORY_RULES, 'readwrite');
      const store = tx.objectStore(STORE_CATEGORY_RULES);
      store.clear();
      for (const rule of rules) {
        store.put(rule);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save category rules'));
      tx.onabort = () => reject(tx.error ?? new Error('Finance IndexedDB rules write aborted'));
    });
    return { error: null };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Failed to save category rules.',
    };
  }
}

export async function clearFinanceData(): Promise<{ error: string | null }> {
  memoryProfile = null;
  memoryTransactions = [];
  memoryCategoryRules = null;
  if (!hasIndexedDb()) {
    return { error: null };
  }
  try {
    const db = await openFinanceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(
        [STORE_PROFILE, STORE_TRANSACTIONS, STORE_CATEGORY_RULES],
        'readwrite'
      );
      tx.objectStore(STORE_PROFILE).clear();
      tx.objectStore(STORE_TRANSACTIONS).clear();
      tx.objectStore(STORE_CATEGORY_RULES).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear finance data'));
      tx.onabort = () => reject(tx.error ?? new Error('Finance IndexedDB clear aborted'));
    });
    return { error: null };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Failed to clear finance data.',
    };
  }
}
