/**
 * Persisted Chess Coaching Dossier Store (`src/utils/chess/chessDossierStore.ts`).
 * Stores up to 5 most recent dossiers per `playerKey` in `localStorage` so
 * generated dossiers, drill checklists, and progress deltas survive reloads.
 */

export const CHESS_DOSSIER_STORE_KEY = 'rbw_chess_dossiers_v1';
const MAX_DOSSIERS_PER_PLAYER = 5;

export interface ChessDossierDrill {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly completed: boolean;
}

export interface ChessDossierSnapshot {
  readonly totalGames: number;
  readonly winRatePct: number;
  readonly whiteWinRatePct: number;
  readonly blackWinRatePct: number;
}

export interface ChessDossierRecord {
  readonly id: string;
  readonly playerKey: string;
  readonly createdAtIso: string;
  readonly modelLabel: string;
  readonly goalSummary: string;
  readonly targetRating: number | null;
  readonly weeklyHours: number;
  readonly snapshot: ChessDossierSnapshot;
  readonly markdown: string;
  readonly drills: readonly ChessDossierDrill[];
}

type DossierStoreMap = Record<string, ChessDossierRecord[]>;

function normalizePlayerKey(playerKey: string): string {
  const trimmed = playerKey.trim().toLowerCase();
  return trimmed || 'all';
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

function readStoreMap(): DossierStoreMap {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(CHESS_DOSSIER_STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as DossierStoreMap;
  } catch {
    return {};
  }
}

function writeStoreMap(map: DossierStoreMap): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(CHESS_DOSSIER_STORE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota or restricted storage errors.
  }
}

function splitDrillTitleAndDetail(rawBody: string): { title: string; detail: string } {
  const body = rawBody.trim();
  const insideColonMatch = body.match(/^\*\*(.+?):\*\*\s*(.*)$/);
  const outsideSepMatch = body.match(/^\*\*(.+?)\*\*(?:\s*[:\-–—]\s*(.*))?$/);
  const match = insideColonMatch ?? outsideSepMatch;
  const rawTitle = (match ? match[1] : body).trim();
  const title = rawTitle.replace(/^\*\*|\*\*$/g, '').replace(/:+$/, '').trim();
  const detail = (match ? match[2] ?? '' : '').trim();
  return { title, detail };
}

function normalizeSavedDrill(drill: ChessDossierDrill): ChessDossierDrill {
  if (!drill.title.includes('**')) return drill;
  const parsed = splitDrillTitleAndDetail(drill.title);
  if (!parsed.title) return drill;
  return {
    ...drill,
    title: parsed.title,
    detail: drill.detail || parsed.detail,
  };
}

/**
 * Extracts up to 3 numbered priority training drills from the
 * `### 3 Priority Training Drills` section of a dossier Markdown body.
 */
export function parseDossierDrills(markdown: string): ChessDossierDrill[] {
  if (!markdown.trim()) return [];
  const lines = markdown.split(/\r?\n/);
  let inDrillsSection = false;
  const sectionLines: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^#{2,4}\s+(.+?)\s*$/);
    if (headingMatch) {
      const heading = headingMatch[1].toLowerCase();
      if (heading.includes('priority training drill')) {
        inDrillsSection = true;
        continue;
      }
      if (inDrillsSection) {
        break;
      }
    }
    if (inDrillsSection) {
      sectionLines.push(line);
    }
  }

  const drills: ChessDossierDrill[] = [];
  for (const rawLine of sectionLines) {
    if (drills.length >= 3) break;
    const itemMatch = rawLine.match(/^\s*(\d+)[.)]\s+(.+?)\s*$/);
    if (!itemMatch) continue;
    const { title, detail } = splitDrillTitleAndDetail(itemMatch[2]);
    if (!title) continue;
    drills.push({
      id: `drill-${drills.length + 1}`,
      title,
      detail,
      completed: false,
    });
  }

  return drills;
}

export function listChessDossiers(playerKey: string): ChessDossierRecord[] {
  const key = normalizePlayerKey(playerKey);
  const map = readStoreMap();
  const entries = map[key];
  if (!Array.isArray(entries)) return [];
  return entries.slice(0, MAX_DOSSIERS_PER_PLAYER).map((record) => ({
    ...record,
    drills: Array.isArray(record.drills) ? record.drills.map(normalizeSavedDrill) : [],
  }));
}

export function loadLatestChessDossier(playerKey: string): ChessDossierRecord | null {
  const list = listChessDossiers(playerKey);
  return list.length > 0 ? list[0] : null;
}

export function saveChessDossier(record: ChessDossierRecord): ChessDossierRecord[] {
  const key = normalizePlayerKey(record.playerKey);
  const normalized: ChessDossierRecord = { ...record, playerKey: key };
  const map = readStoreMap();
  const existing = Array.isArray(map[key]) ? map[key] : [];
  const deduped = existing.filter((item) => item.id !== normalized.id);
  const next = [normalized, ...deduped].slice(0, MAX_DOSSIERS_PER_PLAYER);
  map[key] = next;
  writeStoreMap(map);
  return next;
}

export function toggleChessDossierDrill(
  playerKey: string,
  dossierId: string,
  drillId: string
): ChessDossierRecord | null {
  const key = normalizePlayerKey(playerKey);
  const map = readStoreMap();
  const existing = Array.isArray(map[key]) ? map[key] : [];
  let updated: ChessDossierRecord | null = null;
  const nextList = existing.map((record) => {
    if (record.id !== dossierId) return record;
    const drills = record.drills.map((drill) =>
      drill.id === drillId ? { ...drill, completed: !drill.completed } : drill
    );
    updated = { ...record, drills };
    return updated;
  });
  if (!updated) return null;
  map[key] = nextList;
  writeStoreMap(map);
  return updated;
}

export function evaluateDossierFreshness(
  dossier: ChessDossierRecord,
  currentTotalGames: number
): {
  readonly isStale: boolean;
  readonly reason: 'early-completion' | 'new-games' | null;
  readonly gamesSinceDossier: number;
  readonly label: string | null;
} {
  const gamesSinceDossier = Math.max(0, currentTotalGames - dossier.snapshot.totalGames);
  const allDrillsDone = dossier.drills.length > 0 && dossier.drills.every((d) => d.completed);
  if (allDrillsDone) {
    return {
      isStale: true,
      reason: 'early-completion',
      gamesSinceDossier,
      label: 'All drills completed early — ready to refresh plan & rebalance calendar',
    };
  }
  if (gamesSinceDossier >= 5) {
    return {
      isStale: true,
      reason: 'new-games',
      gamesSinceDossier,
      label: `+${gamesSinceDossier} new games since this dossier — plan may be stale`,
    };
  }
  return {
    isStale: false,
    reason: null,
    gamesSinceDossier,
    label: null,
  };
}
