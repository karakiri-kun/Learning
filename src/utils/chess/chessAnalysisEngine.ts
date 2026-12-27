import { Chess, type Square } from 'chess.js';
import type { CompactFsrsCard } from '../../types/fsrs.ts';
import type {
  ChessBlunderPuzzle,
  ChessColor,
  ChessGameAnalysis,
  ChessGameRecord,
  ChessMoveQuality,
  ChessPlyAnalysis,
} from './chessTypes.ts';
import type { UciEngineClient, UciEvalResult } from './uciEngineClient.ts';

export interface AnalyzeGameOptions {
  depth?: number;
  movetimeMs?: number;
  gameId?: string;
  onProgress?: (ply: number, totalPlies: number) => void;
  signal?: AbortSignal;
}

/**
 * Classifies a move by the player's win-chance drop percentage [0, 100].
 */
export function classifyMoveQuality(winDropPct: number): ChessMoveQuality {
  if (winDropPct >= 18) return 'blunder';
  if (winDropPct >= 10) return 'mistake';
  if (winDropPct >= 5) return 'inaccuracy';
  if (winDropPct <= 0.5) return 'best';
  return 'good';
}

/**
 * Converts a UCI move (e.g. "e2e4", "a7a8q") into SAN for the given FEN.
 */
export function uciToSan(fen: string, uci: string | null): string | null {
  if (!uci || uci.length < 4) return null;
  try {
    const chess = new Chess(fen);
    const move = chess.move({
      from: uci.slice(0, 2) as Square,
      to: uci.slice(2, 4) as Square,
      promotion: uci.length > 4 ? (uci[4] as 'q' | 'r' | 'b' | 'n') : undefined,
    });
    return move ? move.san : null;
  } catch {
    return null;
  }
}

/**
 * Creates a fresh due-now FSRS-6 card state for a newly extracted blunder puzzle.
 */
export function createInitialPuzzleFsrsCard(nowMs = Date.now()): CompactFsrsCard {
  return {
    s: 0.4,
    d: 5.5,
    due: nowMs,
    last: nowMs,
    r: 0,
    l: 0,
    st: 0,
  };
}

/**
 * Computes player accuracy percentage from ACPL using a smooth Lichess-style curve.
 */
export function acplToAccuracyPct(acpl: number): number {
  const safe = Math.max(0, acpl);
  const raw = 103.1668 * Math.exp(-0.04354 * safe) - 3.1669;
  return Math.max(0, Math.min(100, Math.round(raw * 10) / 10));
}

function povWinChance(whiteWinPct: number, color: 'w' | 'b'): number {
  return color === 'w' ? whiteWinPct : 100 - whiteWinPct;
}

/**
 * Analyzes every ply of a PGN game using a UCI engine client.
 */
export async function analyzeGameWithEngine(
  pgn: string,
  userColor: ChessColor,
  engine: Pick<UciEngineClient, 'evaluatePosition'>,
  opts: AnalyzeGameOptions = {}
): Promise<ChessGameAnalysis> {
  const loader = new Chess();
  loader.loadPgn(pgn, { strict: false });
  const history = loader.history({ verbose: true });

  const replay = new Chess();
  const depth = opts.depth ?? 7;
  const movetimeMs = opts.movetimeMs ?? 250;
  const userTurn: 'w' | 'b' = userColor === 'white' ? 'w' : 'b';
  const totalPlies = history.length;

  const evalCache = new Map<string, UciEvalResult>();
  const evalFen = async (fen: string): Promise<UciEvalResult> => {
    const cached = evalCache.get(fen);
    if (cached) return cached;
    const res = await engine.evaluatePosition(fen, { depth, movetimeMs });
    evalCache.set(fen, res);
    return res;
  };

  const plies: ChessPlyAnalysis[] = [];
  let playerCpLossSum = 0;
  let playerMoveCount = 0;
  let blunders = 0;
  let mistakes = 0;
  let inaccuracies = 0;

  for (let i = 0; i < totalPlies; i += 1) {
    if (opts.signal?.aborted) {
      throw new DOMException('Analysis cancelled', 'AbortError');
    }

    const mv = history[i];
    const fenBefore = replay.fen();
    const before = await evalFen(fenBefore);

    const moved = replay.move(mv);
    const fenAfter = replay.fen();
    const after = await evalFen(fenAfter);

    const side = moved.color;
    const uci = `${moved.from}${moved.to}${moved.promotion ?? ''}`;
    const winBefore = povWinChance(before.winChancePct, side);
    const winAfter = povWinChance(after.winChancePct, side);
    const winDropPct = Math.max(0, Math.round((winBefore - winAfter) * 100) / 100);

    const rawCpLoss = side === 'w' ? before.cp - after.cp : after.cp - before.cp;
    const cpLoss = Math.max(0, Math.min(1000, Math.round(rawCpLoss)));
    const quality = classifyMoveQuality(winDropPct);
    const bestMoveUci = before.bestMove;
    const bestMoveSan = uciToSan(fenBefore, bestMoveUci);

    plies.push({
      ply: i + 1,
      color: side,
      san: moved.san,
      uci,
      fenBefore,
      evalBeforeCp: before.cp,
      evalBeforeMate: before.mate,
      evalAfterCp: after.cp,
      evalAfterMate: after.mate,
      winBeforePct: Math.round(winBefore * 100) / 100,
      winAfterPct: Math.round(winAfter * 100) / 100,
      winDropPct,
      cpLoss,
      bestMoveUci,
      bestMoveSan,
      pv: before.pv,
      quality,
    });

    if (side === userTurn) {
      playerMoveCount += 1;
      playerCpLossSum += cpLoss;
      if (quality === 'blunder') blunders += 1;
      else if (quality === 'mistake') mistakes += 1;
      else if (quality === 'inaccuracy') inaccuracies += 1;
    }

    opts.onProgress?.(i + 1, totalPlies);
  }

  const playerAcpl = playerMoveCount > 0 ? Math.round(playerCpLossSum / playerMoveCount) : 0;

  return {
    gameId: opts.gameId ?? `game-${Date.now()}`,
    analyzedAt: Date.now(),
    depth,
    engineLabel: 'Lozza v12.0 (MIT)',
    plies,
    playerAcpl,
    playerAccuracyPct: acplToAccuracyPct(playerAcpl),
    blunders,
    mistakes,
    inaccuracies,
  };
}

/**
 * Extracts FSRS-6 personal blunder puzzles from a user's analyzed game.
 * Includes every user blunder and any mistake with >= 14% win-chance drop.
 */
export function extractBlunderPuzzlesFromAnalysis(
  game: ChessGameRecord,
  analysis: ChessGameAnalysis,
  nowMs = Date.now()
): ChessBlunderPuzzle[] {
  const userTurn: 'w' | 'b' = game.userColor === 'white' ? 'w' : 'b';
  const puzzles: ChessBlunderPuzzle[] = [];

  for (const ply of analysis.plies) {
    if (ply.color !== userTurn) continue;
    const isBlunder = ply.quality === 'blunder';
    const isSevereMistake = ply.quality === 'mistake' && ply.winDropPct >= 14;
    if (!isBlunder && !isSevereMistake) continue;
    if (!ply.bestMoveUci || !ply.bestMoveSan) continue;
    if (ply.bestMoveUci === ply.uci) continue;

    puzzles.push({
      id: `${game.id}-ply-${ply.ply}`,
      gameId: game.id,
      fen: ply.fenBefore,
      sideToMove: ply.color,
      bestMoveUci: ply.bestMoveUci,
      bestMoveSan: ply.bestMoveSan,
      playedMoveSan: ply.san,
      pv: ply.pv,
      evalBeforeCp: ply.evalBeforeCp,
      evalAfterCp: ply.evalAfterCp,
      winDropPct: ply.winDropPct,
      openingName: game.openingName,
      createdAt: nowMs,
      fsrs: createInitialPuzzleFsrsCard(nowMs),
    });
  }

  return puzzles;
}
