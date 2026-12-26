import type { CompactFsrsCard, FsrsCardState, FsrsDeck } from '../../types/fsrs.ts';
import {
  acknowledgeOutboxKeys,
  mirrorLocalFirstRecord,
} from '../storage/localFirstOutboxDb.ts';

export const FSRS_DECK_STORAGE_KEY = 'rbw.fsrsDeck.v1';
export const MAX_FSRS_DECK_CARDS = 400;

/** Minimum gap (ms) before recording another review on the exact same card. */
export const FSRS_DEDUPE_WINDOW_MS = 3 * 60_000;

const VALID_STATES = new Set<FsrsCardState>([0, 1, 2, 3, 4]);

function isFinitePositive(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

export function sanitizeCompactFsrsCard(raw: unknown): CompactFsrsCard | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  if (
    !isFinitePositive(obj.s) ||
    !isFinitePositive(obj.d) ||
    !isFinitePositive(obj.due) ||
    !isFinitePositive(obj.last)
  ) {
    return undefined;
  }
  const st = VALID_STATES.has(obj.st as FsrsCardState) ? (obj.st as FsrsCardState) : 2;
  const r = isFinitePositive(obj.r) ? Math.min(9999, Math.floor(obj.r)) : 1;
  const l = isFinitePositive(obj.l) ? Math.min(9999, Math.floor(obj.l)) : 0;
  return {
    s: Math.round(Math.min(365, Math.max(0.01, obj.s)) * 100) / 100,
    d: Math.round(Math.min(10, Math.max(1, obj.d)) * 100) / 100,
    due: Math.round(obj.due),
    last: Math.round(obj.last),
    r,
    l,
    st,
  };
}

/**
 * Sanitizes and bounds an FSRS deck to `MAX_FSRS_DECK_CARDS` entries (keeping most recently
 * reviewed cards if a deck ever exceeds the Firestore cap).
 */
export function sanitizeFsrsDeck(raw: unknown): FsrsDeck {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries: Array<[string, CompactFsrsCard]> = [];
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (key.length < 3 || key.length > 160 || !key.includes(':')) continue;
    const card = sanitizeCompactFsrsCard(val);
    if (card) entries.push([key, card]);
  }
  if (entries.length > MAX_FSRS_DECK_CARDS) {
    entries.sort((a, b) => b[1].last - a[1].last);
    entries.length = MAX_FSRS_DECK_CARDS;
  }
  const out: FsrsDeck = {};
  for (const [key, card] of entries) {
    out[key] = card;
  }
  return out;
}

/**
 * Deterministic per-card LWW merge across devices: newer `last` timestamp wins;
 * tie-breaks by higher `r` (reps) count.
 */
export function mergeFsrsDecks(local?: FsrsDeck, cloud?: FsrsDeck): FsrsDeck {
  const cleanLocal = sanitizeFsrsDeck(local);
  const cleanCloud = sanitizeFsrsDeck(cloud);
  const merged: FsrsDeck = { ...cleanCloud };

  for (const [key, localCard] of Object.entries(cleanLocal)) {
    const cloudCard = merged[key];
    if (
      !cloudCard ||
      localCard.last > cloudCard.last ||
      (localCard.last === cloudCard.last && localCard.r >= cloudCard.r)
    ) {
      merged[key] = localCard;
    }
  }
  return sanitizeFsrsDeck(merged);
}

export function loadFsrsDeckFromStorage(): FsrsDeck {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(FSRS_DECK_STORAGE_KEY);
    if (!raw) return {};
    return sanitizeFsrsDeck(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveFsrsDeckToStorage(
  deck: FsrsDeck,
  source: 'local' | 'cloud' = 'local'
): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = sanitizeFsrsDeck(deck);
    window.localStorage.setItem(FSRS_DECK_STORAGE_KEY, JSON.stringify(clean));
    if (source === 'cloud') {
      acknowledgeOutboxKeys(['fsrsDeck:deck']);
    } else {
      mirrorLocalFirstRecord('fsrsDeck', 'deck', clean);
      window.dispatchEvent(new CustomEvent('rbw:cloud-state-dirty'));
    }
  } catch {
    // Ignore quota errors
  }
}
