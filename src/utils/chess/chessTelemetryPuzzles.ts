/**
 * Extracts Lozza-verified FSRS-6 blunder puzzles directly from imported games
 * using deterministic chess.js move telemetry candidates.
 */

import { Chess, type Square } from 'chess.js';
import type { CompactFsrsCard } from '../../types/fsrs.ts';
import { computeChessMoveTelemetry } from './chessMoveTelemetry.ts';
import type { ChessBlunderPuzzle, ChessGameRecord } from './chessTypes.ts';
import type { UciEngineClient } from './uciEngineClient.ts';

export interface ExtractTelemetryBlunderPuzzlesParams {
  readonly games: readonly ChessGameRecord[];
  readonly existingPuzzleIds?: ReadonlySet<string>;
  readonly getEngine: () => UciEngineClient;
  readonly maxPuzzles?: number;
  readonly onProgress?: (done: number, total: number) => void;
}

function createInitialFsrsCard(nowMs: number): CompactFsrsCard {
  return {
    s: 1,
    d: 5,
    due: nowMs,
    last: nowMs,
    r: 0,
    l: 0,
    st: 0,
  };
}

function parseUciMove(uci: string): { from: Square; to: Square; promotion?: string } | null {
  const trimmed = uci.trim();
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(trimmed)) return null;
  const from = trimmed.slice(0, 2).toLowerCase() as Square;
  const to = trimmed.slice(2, 4).toLowerCase() as Square;
  const promotion = trimmed.length > 4 ? trimmed[4].toLowerCase() : undefined;
  return { from, to, promotion };
}

export async function extractTelemetryBlunderPuzzles(
  params: ExtractTelemetryBlunderPuzzlesParams
): Promise<ChessBlunderPuzzle[]> {
  const maxPuzzles = params.maxPuzzles ?? 8;
  const existingIds = params.existingPuzzleIds ?? new Set<string>();
  const telemetry = computeChessMoveTelemetry(params.games);

  const candidates = telemetry.topBlunders
    .filter((b): b is typeof b & { readonly fenBefore: string } => {
      if (!b.fenBefore) return false;
      const id = `telemetry-${b.gameId}-${b.moveNumber}`;
      return !existingIds.has(id);
    })
    .slice(0, maxPuzzles);

  if (candidates.length === 0) return [];

  const engine = params.getEngine();
  const extracted: ChessBlunderPuzzle[] = [];

  for (let idx = 0; idx < candidates.length; idx += 1) {
    const b = candidates[idx];
    const id = `telemetry-${b.gameId}-${b.moveNumber}`;
    try {
      const evalRes = await engine.evaluatePosition(b.fenBefore, {
        depth: 8,
        movetimeMs: 120,
      });
      if (!evalRes.bestMove) continue;
      if (b.kind !== 'mate_in_one' && Math.abs(evalRes.cp) > 1200) continue;

      const parsed = parseUciMove(evalRes.bestMove);
      if (!parsed) continue;

      const board = new Chess(b.fenBefore);
      const legalMove = board.move(parsed);
      if (!legalMove) continue;

      const bestMoveSan = legalMove.san;
      if (bestMoveSan === b.playedMoveSan) continue;

      const sideToMove = b.userColor === 'white' ? 'w' : 'b';
      const nowMs = Date.now();
      const pv = evalRes.pv.length > 0 ? evalRes.pv : [evalRes.bestMove];
      const evalAfterCp =
        b.kind === 'mate_in_one'
          ? sideToMove === 'w'
            ? -10000
            : 10000
          : evalRes.cp + (sideToMove === 'w' ? -b.materialLost * 100 : b.materialLost * 100);
      const winDropPct =
        b.kind === 'mate_in_one' ? 50 : Math.min(45, b.materialLost * 8);

      extracted.push({
        id,
        gameId: b.gameId,
        fen: b.fenBefore,
        sideToMove,
        bestMoveUci: evalRes.bestMove,
        bestMoveSan,
        playedMoveSan: b.playedMoveSan,
        pv,
        evalBeforeCp: evalRes.cp,
        evalAfterCp,
        winDropPct,
        openingName: b.openingName,
        createdAt: nowMs,
        fsrs: createInitialFsrsCard(nowMs),
        source: 'game-blunder',
      });
    } catch {
      // Skip candidate if engine evaluation or move parsing fails.
    } finally {
      params.onProgress?.(idx + 1, candidates.length);
    }
  }

  return extracted;
}

/**
 * Keeps the user's current puzzle pinned even when FSRS updates re-sort the queue.
 */
export function resolvePinnedActivePuzzleId(
  sortedPuzzles: readonly { readonly id: string }[],
  activeId: string | null
): string | null {
  if (sortedPuzzles.length === 0) return null;
  if (activeId && sortedPuzzles.some((p) => p.id === activeId)) {
    return activeId;
  }
  return sortedPuzzles[0].id;
}

/**
 * Advances to the next puzzle in the sorted queue (wrapping around at the end).
 */
export function resolveNextPuzzleId(
  sortedPuzzles: readonly { readonly id: string }[],
  activeId: string | null
): string | null {
  if (sortedPuzzles.length === 0) return null;
  if (!activeId) return sortedPuzzles[0].id;
  const idx = sortedPuzzles.findIndex((p) => p.id === activeId);
  if (idx === -1) return sortedPuzzles[0].id;
  return sortedPuzzles[(idx + 1) % sortedPuzzles.length].id;
}
