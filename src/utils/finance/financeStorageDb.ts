import {
  isSupportedCurrency,
  type FinanceDebtAccount,
  type FinanceProfile,
} from './financeTypes.ts';

const DB_NAME = 'rbw-finance-db';
const DB_VERSION = 1;
const STORE_PROFILE = 'profile';
const PROFILE_KEY = 'primary';

let memoryProfile: FinanceProfile | null = null;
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
    const data = record?.profile ?? null;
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

export async function clearFinanceData(): Promise<{ error: string | null }> {
  memoryProfile = null;
  if (!hasIndexedDb()) {
    return { error: null };
  }
  try {
    const db = await openFinanceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROFILE, 'readwrite');
      tx.objectStore(STORE_PROFILE).clear();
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

export function exportFinanceBackupJson(profile: FinanceProfile): string {
  return JSON.stringify(
    {
      schema: 'rbw-finance-backup',
      version: 1,
      exportedAtIso: new Date().toISOString(),
      profile,
    },
    null,
    2
  );
}

function isFiniteNonNeg(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

function validateDebtAccount(raw: unknown): FinanceDebtAccount | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim()) return null;
  if (typeof r.name !== 'string' || !r.name.trim()) return null;
  if (!isFiniteNonNeg(r.balanceMinor)) return null;
  if (!isFiniteNonNeg(r.aprPct)) return null;
  if (!isFiniteNonNeg(r.minPaymentMinor)) return null;
  return {
    id: r.id,
    name: r.name,
    balanceMinor: Math.round(r.balanceMinor),
    aprPct: r.aprPct,
    minPaymentMinor: Math.round(r.minPaymentMinor),
  };
}

export function parseFinanceBackupJson(rawJson: string): {
  profile: FinanceProfile | null;
  error: string | null;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { profile: null, error: 'Invalid JSON file. Could not parse finance backup.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { profile: null, error: 'Invalid backup format: expected a JSON object.' };
  }
  const obj = parsed as Record<string, unknown>;
  const candidate =
    obj.schema === 'rbw-finance-backup' && obj.profile && typeof obj.profile === 'object'
      ? (obj.profile as Record<string, unknown>)
      : obj;

  if (candidate.version !== 1 || !isSupportedCurrency(candidate.currency)) {
    return {
      profile: null,
      error: 'Unsupported finance backup version or currency code.',
    };
  }
  const numericFields = [
    'monthlyNetIncomeMinor',
    'monthlyFixedExpensesMinor',
    'monthlyVariableExpensesMinor',
    'liquidCashMinor',
    'investedAssetsMinor',
    'monthlyInvestContributionMinor',
    'expectedAnnualReturnPct',
    'annualVolatilityPct',
    'annualInflationPct',
    'annualFeePct',
    'goalTargetMinor',
    'goalHorizonYears',
  ] as const;

  for (const field of numericFields) {
    if (typeof candidate[field] !== 'number' || !Number.isFinite(candidate[field] as number)) {
      return { profile: null, error: `Invalid backup field: ${field}.` };
    }
  }
  if (!Array.isArray(candidate.debts)) {
    return { profile: null, error: 'Invalid backup field: debts must be an array.' };
  }
  const debts: FinanceDebtAccount[] = [];
  for (const d of candidate.debts) {
    const validated = validateDebtAccount(d);
    if (!validated) {
      return { profile: null, error: 'Invalid debt entry found in backup file.' };
    }
    debts.push(validated);
  }

  return {
    profile: {
      version: 1,
      currency: candidate.currency,
      monthlyNetIncomeMinor: Math.round(candidate.monthlyNetIncomeMinor as number),
      monthlyFixedExpensesMinor: Math.round(candidate.monthlyFixedExpensesMinor as number),
      monthlyVariableExpensesMinor: Math.round(candidate.monthlyVariableExpensesMinor as number),
      liquidCashMinor: Math.round(candidate.liquidCashMinor as number),
      investedAssetsMinor: Math.round(candidate.investedAssetsMinor as number),
      monthlyInvestContributionMinor: Math.round(candidate.monthlyInvestContributionMinor as number),
      expectedAnnualReturnPct: candidate.expectedAnnualReturnPct as number,
      annualVolatilityPct: candidate.annualVolatilityPct as number,
      annualInflationPct: candidate.annualInflationPct as number,
      annualFeePct: candidate.annualFeePct as number,
      goalTargetMinor: Math.round(candidate.goalTargetMinor as number),
      goalHorizonYears: Math.round(candidate.goalHorizonYears as number),
      debts,
      updatedAtIso:
        typeof candidate.updatedAtIso === 'string'
          ? candidate.updatedAtIso
          : new Date().toISOString(),
    },
    error: null,
  };
}
