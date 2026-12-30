/**
 * Persisted Chess Coaching Dossier Store (`src/utils/chess/chessDossierStore.ts`).
 * Stores up to 5 most recent dossiers per `playerKey` in `localStorage` so
 * generated dossiers, drill checklists, and progress deltas survive reloads.
 */

import {
  parseDrillTimeEstimate,
  type DrillTimeEstimate,
} from './chessTimeEstimate.ts';
import type { ChessOpeningStat } from './chessTypes.ts';

export const CHESS_DOSSIER_STORE_KEY = 'rbw_chess_dossiers_v1';
export const CHESS_DOSSIER_CHANGED_EVENT = 'rbw:chess-dossier-changed';
const MAX_DOSSIERS_PER_PLAYER = 5;

export interface ChessDossierFlaggedOpening {
  readonly key: string;
  readonly eco: string;
  readonly openingName: string;
  readonly winRatePct: number;
  readonly games: number;
  readonly losses: number;
}

export interface ChessDossierDrill {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly completed: boolean;
  readonly timeEstimate?: DrillTimeEstimate | null;
}

export interface ChessDossierSnapshot {
  readonly totalGames: number;
  readonly winRatePct: number;
  readonly whiteWinRatePct: number;
  readonly blackWinRatePct: number;
  readonly estimatedRating?: number | null;
  readonly flaggedOpenings?: readonly ChessDossierFlaggedOpening[];
}

export type DossierFreshnessReason =
  | 'goal-met'
  | 'early-completion'
  | 'weakness-resolved'
  | 'exposure-decayed'
  | 'new-games'
  | null;

export interface DossierFreshnessResult {
  readonly isStale: boolean;
  readonly reason: DossierFreshnessReason;
  readonly gamesSinceDossier: number;
  readonly label: string | null;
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
  const needsSplit = drill.title.includes('**');
  const parsed = needsSplit ? splitDrillTitleAndDetail(drill.title) : null;
  const title = parsed?.title || drill.title;
  const detail = parsed ? drill.detail || parsed.detail : drill.detail;
  const timeEstimate =
    drill.timeEstimate === undefined ? parseDrillTimeEstimate(`${title} ${detail}`) : drill.timeEstimate;
  if (!parsed && drill.timeEstimate !== undefined) return drill;
  return {
    ...drill,
    title,
    detail,
    timeEstimate,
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
    const timeEstimate = parseDrillTimeEstimate(`${title} ${detail}`);
    drills.push({
      id: `drill-${drills.length + 1}`,
      title,
      detail,
      completed: false,
      ...(timeEstimate ? { timeEstimate } : {}),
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
    snapshot:
      record.snapshot && Array.isArray(record.snapshot.flaggedOpenings)
        ? {
            ...record.snapshot,
            flaggedOpenings: record.snapshot.flaggedOpenings.filter((item) => item.winRatePct < 50),
          }
        : record.snapshot,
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

export function deleteChessDossier(playerKey: string, dossierId: string): ChessDossierRecord[] {
  const key = normalizePlayerKey(playerKey);
  const map = readStoreMap();
  const existing = Array.isArray(map[key]) ? map[key] : [];
  const next = existing.filter((item) => item.id !== dossierId);
  if (next.length === 0) {
    delete map[key];
  } else {
    map[key] = next;
  }
  writeStoreMap(map);
  dispatchDossierChanged();
  return listChessDossiers(key);
}

export function clearChessDossiers(playerKey: string): ChessDossierRecord[] {
  const key = normalizePlayerKey(playerKey);
  const map = readStoreMap();
  delete map[key];
  writeStoreMap(map);
  dispatchDossierChanged();
  return [];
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

function dispatchDossierChanged(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(CHESS_DOSSIER_CHANGED_EVENT));
    }
  } catch {
    // Ignore non-browser environments.
  }
}

const OPENING_ABBREV_EXPANSIONS: ReadonlyArray<readonly [string, string]> = [
  ['queen\'s gambit accepted', 'qga'],
  ['queens gambit accepted', 'qga'],
  ['queen\'s gambit declined', 'qgd'],
  ['queens gambit declined', 'qgd'],
  ['king\'s indian defense', 'kid'],
  ['kings indian defense', 'kid'],
  ['queen\'s indian defense', 'qid'],
  ['queens indian defense', 'qid'],
];

function matchesOpening(haystack: string, eco: string, openingName: string): boolean {
  const lower = haystack.toLowerCase();
  const ecoLower = eco.trim().toLowerCase();
  if (ecoLower && lower.includes(ecoLower)) return true;
  const nameLower = openingName.trim().toLowerCase();
  if (nameLower && lower.includes(nameLower)) return true;
  for (const [full, abbr] of OPENING_ABBREV_EXPANSIONS) {
    if (nameLower.includes(full) && new RegExp(`\\b${abbr}\\b`, 'i').test(haystack)) {
      return true;
    }
  }
  const keyWords = nameLower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 5);
  return keyWords.length > 0 && keyWords.every((w) => lower.includes(w));
}

export function completeChessDossierDrillByOpening(
  playerKey: string,
  eco: string,
  openingName: string
): ChessDossierRecord | null {
  const key = normalizePlayerKey(playerKey);
  const map = readStoreMap();
  const existing = Array.isArray(map[key]) ? map[key] : [];
  if (existing.length === 0) return null;
  const latest = existing[0];
  let matched = false;
  const nextDrills = latest.drills.map((drill) => {
    if (drill.completed) return drill;
    if (matchesOpening(`${drill.title} ${drill.detail}`, eco, openingName)) {
      matched = true;
      return { ...drill, completed: true };
    }
    return drill;
  });
  if (!matched) return latest;
  const updated: ChessDossierRecord = { ...latest, drills: nextDrills };
  map[key] = [updated, ...existing.slice(1)];
  writeStoreMap(map);
  dispatchDossierChanged();
  return updated;
}

export function evaluateDossierFreshness(
  dossier: ChessDossierRecord,
  currentStats:
    | number
    | {
        readonly totalGames: number;
        readonly topOpenings?: readonly ChessOpeningStat[];
        readonly currentRating?: number | null;
      }
): DossierFreshnessResult {
  const totalGames = typeof currentStats === 'number' ? currentStats : currentStats.totalGames;
  const topOpenings = typeof currentStats === 'number' ? undefined : currentStats.topOpenings;
  const currentRating = typeof currentStats === 'number' ? null : (currentStats.currentRating ?? null);
  const gamesSinceDossier = Math.max(0, totalGames - dossier.snapshot.totalGames);

  if (
    dossier.targetRating !== null &&
    typeof currentRating === 'number' &&
    currentRating >= dossier.targetRating
  ) {
    return {
      isStale: true,
      reason: 'goal-met',
      gamesSinceDossier,
      label: `Target rating ${dossier.targetRating} reached (${currentRating}) — ready for a new goal & plan`,
    };
  }

  const allDrillsDone = dossier.drills.length > 0 && dossier.drills.every((d) => d.completed);
  if (allDrillsDone) {
    return {
      isStale: true,
      reason: 'early-completion',
      gamesSinceDossier,
      label: 'All drills completed early — ready to refresh plan & rebalance calendar',
    };
  }

  const flagged = dossier.snapshot.flaggedOpenings;
  if (flagged && flagged.length > 0 && topOpenings && topOpenings.length > 0) {
    for (const item of flagged) {
      if (item.winRatePct >= 55) continue;
      const cur = topOpenings.find((op) => op.key === item.key || op.eco === item.eco);
      if (!cur) continue;
      const hasNewGames = cur.games >= item.games + 2;
      const improved =
        cur.winRatePct > item.winRatePct &&
        (cur.winRatePct - item.winRatePct >= 15 || cur.winRatePct >= 55);
      if (hasNewGames && improved) {
        return {
          isStale: true,
          reason: 'weakness-resolved',
          gamesSinceDossier,
          label: `${item.eco} ${item.openingName} improved (${item.winRatePct}% → ${cur.winRatePct}%) — drill statistically resolved`,
        };
      }
    }

    if (totalGames >= 20) {
      const topLossKeys = new Set(
        [...topOpenings]
          .sort((a, b) => b.losses - a.losses)
          .slice(0, 3)
          .map((op) => op.key)
      );
      for (const item of flagged) {
        const cur = topOpenings.find((op) => op.key === item.key || op.eco === item.eco);
        if (!cur) continue;
        const sharePct = (cur.games / totalGames) * 100;
        if (sharePct < 5 && !topLossKeys.has(cur.key)) {
          return {
            isStale: true,
            reason: 'exposure-decayed',
            gamesSinceDossier,
            label: `${item.eco} ${item.openingName} is now <5% of your games — refresh plan to focus on higher-impact leaks`,
          };
        }
      }
    }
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
