export const FINANCE_DOSSIER_STORE_KEY = 'rbw_finance_dossiers_v1';
const MAX_FINANCE_DOSSIERS = 10;

export interface FinanceDossierRecord {
  readonly id: string;
  readonly createdAtIso: string;
  readonly title: string;
  readonly modelLabel: string;
  readonly deterministicMarkdown: string;
  readonly coachEnhancementMarkdown: string | null;
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return (globalThis as { localStorage?: Storage }).localStorage ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadFinanceDossiers(): FinanceDossierRecord[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(FINANCE_DOSSIER_STORE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FinanceDossierRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as FinanceDossierRecord).id === 'string' &&
        typeof (item as FinanceDossierRecord).deterministicMarkdown === 'string'
    );
  } catch {
    return [];
  }
}

export function saveFinanceDossier(record: FinanceDossierRecord): FinanceDossierRecord[] {
  const existing = loadFinanceDossiers();
  const deduped = existing.filter((d) => d.id !== record.id);
  const next = [record, ...deduped].slice(0, MAX_FINANCE_DOSSIERS);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(FINANCE_DOSSIER_STORE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota or restricted storage errors.
    }
  }
  return next;
}

export function deleteFinanceDossier(dossierId: string): FinanceDossierRecord[] {
  const next = loadFinanceDossiers().filter((d) => d.id !== dossierId);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(FINANCE_DOSSIER_STORE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage access errors.
    }
  }
  return next;
}

export function clearFinanceDossiers(): FinanceDossierRecord[] {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(FINANCE_DOSSIER_STORE_KEY);
    } catch {
      // Ignore storage access errors.
    }
  }
  return [];
}
