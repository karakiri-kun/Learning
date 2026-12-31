/**
 * Deterministic full-game move scanner using chess.js.
 * Pure TypeScript (zero React/DOM imports) so coaching dossiers and analytics
 * can ground diagnostics in actual PGN moves played across all scoped games.
 */

import { Chess } from 'chess.js';
import type {
  ChessBlunderPuzzle,
  ChessColor,
  ChessGameRecord,
} from './chessTypes.ts';

export type ChessMovePhase = 'opening' | 'middlegame' | 'endgame';

export interface ChessDeterministicBlunder {
  readonly kind: 'mate_in_one' | 'hanging_piece';
  readonly gameId: string;
  readonly openingName: string;
  readonly eco: string;
  readonly userColor: ChessColor;
  readonly moveNumber: number;
  readonly playedMoveSan: string;
  readonly punishmentSan: string;
  readonly materialLost: number;
  readonly phase: ChessMovePhase;
  readonly clockSec?: number;
  readonly fenBefore?: string;
}

export interface ChessMoveTelemetry {
  readonly gamesScanned: number;
  readonly lossPhases: {
    readonly opening: number;
    readonly middlegame: number;
    readonly endgame: number;
  };
  readonly avgLossMoves: number;
  readonly avgWinMoves: number;
  readonly castling: {
    readonly castledGames: number;
    readonly castledWinRatePct: number;
    readonly uncastledGames: number;
    readonly uncastledWinRatePct: number;
    readonly uncastledLosses: number;
    readonly avgCastleMove: number | null;
  };
  readonly blunderCounts: {
    readonly total: number;
    readonly hangingPieces: number;
    readonly mateInOne: number;
    readonly opening: number;
    readonly middlegame: number;
    readonly endgame: number;
    readonly lowClock: number;
  };
  readonly topBlunders: readonly ChessDeterministicBlunder[];
}

const PIECE_VAL: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function classifyPhase(moveNumber: number): ChessMovePhase {
  if (moveNumber <= 15) return 'opening';
  if (moveNumber <= 35) return 'middlegame';
  return 'endgame';
}

function roundPct(wins: number, total: number): number {
  return total > 0 ? Math.round((wins / total) * 100) : 0;
}

interface ReplayedPly {
  readonly san: string;
  readonly color: 'w' | 'b';
  readonly captured?: string;
  readonly isCheckmate: boolean;
  readonly moveNumber: number;
  readonly clockSec?: number;
  readonly fenBefore: string;
}

export function computeChessMoveTelemetry(
  games: readonly ChessGameRecord[]
): ChessMoveTelemetry {
  let gamesScanned = 0;
  let lossOpening = 0;
  let lossMiddlegame = 0;
  let lossEndgame = 0;
  let lossMovesSum = 0;
  let lossGamesCount = 0;
  let winMovesSum = 0;
  let winGamesCount = 0;

  let castledGames = 0;
  let castledWins = 0;
  let castleMoveSum = 0;
  let uncastledGames = 0;
  let uncastledWins = 0;
  let uncastledLosses = 0;

  let hangingPieces = 0;
  let mateInOne = 0;
  let blunderOpening = 0;
  let blunderMiddlegame = 0;
  let blunderEndgame = 0;
  let lowClock = 0;

  const detectedBlunders: ChessDeterministicBlunder[] = [];

  for (const game of games) {
    if (!game.sans || game.sans.length === 0) continue;

    const chess = new Chess();
    const playedMoves: ReplayedPly[] = [];

    for (let i = 0; i < game.sans.length; i += 1) {
      const san = game.sans[i];
      if (!san) break;
      try {
        const fenBefore = chess.fen();
        const res = chess.move(san);
        const rawClock = game.clocksSec?.[i];
        const clockSec =
          typeof rawClock === 'number' && Number.isFinite(rawClock)
            ? rawClock
            : undefined;
        playedMoves.push({
          san: res.san,
          color: res.color,
          captured: res.captured,
          isCheckmate: chess.isCheckmate(),
          moveNumber: Math.floor(i / 2) + 1,
          clockSec,
          fenBefore,
        });
      } catch {
        break;
      }
    }

    if (playedMoves.length === 0) continue;
    gamesScanned += 1;

    const totalMoves = Math.ceil(playedMoves.length / 2);
    const endPhase = classifyPhase(totalMoves);

    if (game.result === 'loss') {
      lossGamesCount += 1;
      lossMovesSum += totalMoves;
      if (endPhase === 'opening') lossOpening += 1;
      else if (endPhase === 'middlegame') lossMiddlegame += 1;
      else lossEndgame += 1;
    } else if (game.result === 'win') {
      winGamesCount += 1;
      winMovesSum += totalMoves;
    }

    const userColorChar = game.userColor === 'white' ? 'w' : 'b';
    let userCastledMove: number | null = null;

    for (let i = 0; i < playedMoves.length; i += 1) {
      const uMove = playedMoves[i];
      if (uMove.color !== userColorChar) continue;

      if (
        userCastledMove === null &&
        (uMove.san === 'O-O' ||
          uMove.san === 'O-O-O' ||
          uMove.san.startsWith('O-O+') ||
          uMove.san.startsWith('O-O-O+') ||
          uMove.san.startsWith('O-O#') ||
          uMove.san.startsWith('O-O-O#'))
      ) {
        userCastledMove = uMove.moveNumber;
      }

      const opp = playedMoves[i + 1];
      if (!opp) continue;

      const phase = classifyPhase(uMove.moveNumber);
      const clockSec = uMove.clockSec;

      if (opp.isCheckmate) {
        mateInOne += 1;
        if (phase === 'opening') blunderOpening += 1;
        else if (phase === 'middlegame') blunderMiddlegame += 1;
        else blunderEndgame += 1;
        if (clockSec !== undefined && clockSec < 30) lowClock += 1;

        detectedBlunders.push({
          kind: 'mate_in_one',
          gameId: game.id,
          openingName: game.openingName,
          eco: game.eco,
          userColor: game.userColor,
          moveNumber: uMove.moveNumber,
          playedMoveSan: uMove.san,
          punishmentSan: opp.san,
          materialLost: 100,
          phase,
          fenBefore: uMove.fenBefore,
          ...(clockSec !== undefined ? { clockSec } : {}),
        });
        continue;
      }

      if (opp.captured) {
        const recap = playedMoves[i + 2];
        const gained = uMove.captured ? PIECE_VAL[uMove.captured] ?? 0 : 0;
        const lost = PIECE_VAL[opp.captured] ?? 0;
        const recaptured = recap?.captured ? PIECE_VAL[recap.captured] ?? 0 : 0;
        const netDelta = gained - lost + recaptured;

        if (netDelta <= -2) {
          hangingPieces += 1;
          if (phase === 'opening') blunderOpening += 1;
          else if (phase === 'middlegame') blunderMiddlegame += 1;
          else blunderEndgame += 1;
          if (clockSec !== undefined && clockSec < 30) lowClock += 1;

          detectedBlunders.push({
            kind: 'hanging_piece',
            gameId: game.id,
            openingName: game.openingName,
            eco: game.eco,
            userColor: game.userColor,
            moveNumber: uMove.moveNumber,
            playedMoveSan: uMove.san,
            punishmentSan: opp.san,
            materialLost: Math.abs(netDelta),
            phase,
            fenBefore: uMove.fenBefore,
            ...(clockSec !== undefined ? { clockSec } : {}),
          });
        }
      }
    }

    if (userCastledMove !== null) {
      castledGames += 1;
      castleMoveSum += userCastledMove;
      if (game.result === 'win') castledWins += 1;
    } else {
      uncastledGames += 1;
      if (game.result === 'win') uncastledWins += 1;
      if (game.result === 'loss') uncastledLosses += 1;
    }
  }

  const seenKeys = new Set<string>();
  const topBlunders = detectedBlunders
    .slice()
    .sort((a, b) => {
      const aMate = a.kind === 'mate_in_one' ? 1 : 0;
      const bMate = b.kind === 'mate_in_one' ? 1 : 0;
      if (aMate !== bMate) return bMate - aMate;
      if (a.materialLost !== b.materialLost) return b.materialLost - a.materialLost;
      return a.moveNumber - b.moveNumber;
    })
    .filter((b) => {
      const key = `${b.gameId}:${b.moveNumber}`;
      if (seenKeys.has(key)) return false;
      seenKeys.add(key);
      return true;
    })
    .slice(0, 12);

  return {
    gamesScanned,
    lossPhases: {
      opening: lossOpening,
      middlegame: lossMiddlegame,
      endgame: lossEndgame,
    },
    avgLossMoves:
      lossGamesCount > 0 ? Math.round((lossMovesSum / lossGamesCount) * 10) / 10 : 0,
    avgWinMoves:
      winGamesCount > 0 ? Math.round((winMovesSum / winGamesCount) * 10) / 10 : 0,
    castling: {
      castledGames,
      castledWinRatePct: roundPct(castledWins, castledGames),
      uncastledGames,
      uncastledWinRatePct: roundPct(uncastledWins, uncastledGames),
      uncastledLosses,
      avgCastleMove:
        castledGames > 0
          ? Math.round((castleMoveSum / castledGames) * 10) / 10
          : null,
    },
    blunderCounts: {
      total: hangingPieces + mateInOne,
      hangingPieces,
      mateInOne,
      opening: blunderOpening,
      middlegame: blunderMiddlegame,
      endgame: blunderEndgame,
      lowClock,
    },
    topBlunders,
  };
}

export function filterPuzzlesByGames(
  puzzles: readonly ChessBlunderPuzzle[],
  scopedGames: readonly ChessGameRecord[]
): ChessBlunderPuzzle[] {
  const gameIds = new Set(scopedGames.map((g) => g.id));
  return puzzles.filter(
    (p) => p.source === 'concept' || p.gameId.startsWith('concept:') || gameIds.has(p.gameId)
  );
}
