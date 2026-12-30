/**
 * Deterministic chess position fact extractor powered by chess.js.
 * Grounds every local Gemma 4 coaching prompt in verified board geometry
 * so the LLM never invents pieces, threats, or illegal SAN moves.
 */

import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';

export type ChessGamePhase = 'opening' | 'middlegame' | 'endgame';

export interface ChessPositionFacts {
  readonly sideToMove: 'white' | 'black';
  readonly moveNumber: number;
  readonly phase: ChessGamePhase;
  readonly whiteMaterial: number;
  readonly blackMaterial: number;
  readonly materialDelta: number;
  readonly inCheck: boolean;
  readonly castlingRights: {
    readonly white: string;
    readonly black: string;
  };
  readonly hangingSquares: readonly string[];
}

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

function extractCastlingRights(fen: string): { white: string; black: string } {
  const parts = fen.split(/\s+/);
  const raw = parts[2] && parts[2] !== '-' ? parts[2] : '';
  const white = [raw.includes('K') ? 'K' : '', raw.includes('Q') ? 'Q' : ''].join('') || '-';
  const black = [raw.includes('k') ? 'k' : '', raw.includes('q') ? 'q' : ''].join('') || '-';
  return { white, black };
}

function classifyPhase(
  whiteNonPawn: number,
  blackNonPawn: number,
  moveNumber: number
): ChessGamePhase {
  const totalNonPawn = whiteNonPawn + blackNonPawn;
  if (totalNonPawn <= 24) return 'endgame';
  if (moveNumber <= 10 && totalNonPawn >= 52) return 'opening';
  return 'middlegame';
}

export function extractChessPositionFacts(fen: string): ChessPositionFacts {
  const chess = new Chess(fen);
  const sideToMove: 'white' | 'black' = chess.turn() === 'w' ? 'white' : 'black';
  const moveNumber = chess.moveNumber();
  const board = chess.board();

  let whiteMaterial = 0;
  let blackMaterial = 0;
  let whiteNonPawn = 0;
  let blackNonPawn = 0;
  const hanging: Array<{ square: string; value: number }> = [];

  for (let r = 0; r < 8; r += 1) {
    for (let f = 0; f < 8; f += 1) {
      const piece = board[r][f];
      if (!piece) continue;
      const val = PIECE_VALUES[piece.type];
      if (piece.color === 'w') {
        whiteMaterial += val;
        if (piece.type !== 'p' && piece.type !== 'k') whiteNonPawn += val;
      } else {
        blackMaterial += val;
        if (piece.type !== 'p' && piece.type !== 'k') blackNonPawn += val;
      }

      if (piece.type !== 'p' && piece.type !== 'k') {
        const sq = `${FILES[f]}${8 - r}` as Square;
        const opponent: Color = piece.color === 'w' ? 'b' : 'w';
        const attackedByOpponent = chess.isAttacked(sq, opponent);
        const defendedByOwn = chess.isAttacked(sq, piece.color);
        if (attackedByOpponent && !defendedByOwn) {
          hanging.push({ square: `${piece.color === 'w' ? 'W' : 'B'}:${piece.type.toUpperCase()}@${sq}`, value: val });
        }
      }
    }
  }

  hanging.sort((a, b) => b.value - a.value);

  return {
    sideToMove,
    moveNumber,
    phase: classifyPhase(whiteNonPawn, blackNonPawn, moveNumber),
    whiteMaterial,
    blackMaterial,
    materialDelta: whiteMaterial - blackMaterial,
    inCheck: chess.inCheck(),
    castlingRights: extractCastlingRights(fen),
    hangingSquares: hanging.slice(0, 4).map((h) => h.square),
  };
}

/**
 * Converts Lozza's UCI principal variation moves into human-readable SAN moves.
 * Stops cleanly if an invalid or illegal move is encountered.
 */
export function formatPvToSan(
  fen: string,
  uciPv: readonly string[],
  maxMoves = 5
): string[] {
  if (!uciPv.length || maxMoves <= 0) return [];
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return [];
  }

  const out: string[] = [];
  const limit = Math.min(uciPv.length, maxMoves);
  for (let i = 0; i < limit; i += 1) {
    const uci = uciPv[i]?.trim();
    if (!uci || uci.length < 4) break;
    const from = uci.slice(0, 2) as Square;
    const to = uci.slice(2, 4) as Square;
    const promotion =
      uci.length > 4 ? (uci[4].toLowerCase() as 'q' | 'r' | 'b' | 'n') : undefined;
    try {
      const moved = chess.move({ from, to, promotion });
      if (!moved) break;
      out.push(moved.san);
    } catch {
      break;
    }
  }
  return out;
}

export interface OpeningLineFacts {
  readonly moveLine: string;
  readonly whiteCenterPawns: readonly string[];
  readonly blackCenterPawns: readonly string[];
  readonly absentKeyPawns: readonly string[];
  readonly captures: readonly string[];
}

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

const CENTER_FILES = new Set(['c', 'd', 'e', 'f']);
const KEY_PAWN_FILES = ['c', 'd', 'e'] as const;

export function extractOpeningLineFacts(
  sans: readonly string[]
): OpeningLineFacts | null {
  if (!sans.length) return null;
  const chess = new Chess();
  const played: string[] = [];
  const captures: string[] = [];
  const capturedWhitePawnFiles = new Set<string>();
  const capturedBlackPawnFiles = new Set<string>();
  const limit = Math.min(sans.length, 8);
  for (let i = 0; i < limit; i += 1) {
    const raw = sans[i]?.trim();
    if (!raw) break;
    try {
      const moved = chess.move(raw);
      if (!moved) break;
      played.push(moved.san);
      if (moved.captured) {
        if (moved.captured === 'p') {
          if (moved.color === 'b') capturedWhitePawnFiles.add(moved.to[0]);
          else capturedBlackPawnFiles.add(moved.to[0]);
        }
        const moveNum = Math.floor(i / 2) + 1;
        const prefix = moved.color === 'w' ? `${moveNum}.` : `${moveNum}...`;
        const moverColor = moved.color === 'w' ? 'White' : 'Black';
        const victimColor = moved.color === 'w' ? 'Black' : 'White';
        captures.push(
          `${prefix}${moved.san} (${moverColor} ${moved.from}-${PIECE_NAMES[moved.piece]} takes ${victimColor} ${moved.to}-${PIECE_NAMES[moved.captured]})`
        );
      }
    } catch {
      break;
    }
  }
  if (!played.length) return null;

  const moveParts: string[] = [];
  for (let i = 0; i < played.length; i += 2) {
    const moveNum = Math.floor(i / 2) + 1;
    const blackMove = played[i + 1];
    moveParts.push(
      blackMove ? `${moveNum}. ${played[i]} ${blackMove}` : `${moveNum}. ${played[i]}`
    );
  }

  const board = chess.board();
  const whiteCenterPawns: string[] = [];
  const blackCenterPawns: string[] = [];
  const whitePawnFiles = new Set<string>();
  const blackPawnFiles = new Set<string>();
  for (let r = 0; r < 8; r += 1) {
    for (let f = 0; f < 8; f += 1) {
      const piece = board[r][f];
      if (!piece || piece.type !== 'p') continue;
      const file = FILES[f];
      const sq = `${file}${8 - r}`;
      if (piece.color === 'w') {
        whitePawnFiles.add(file);
        if (CENTER_FILES.has(file)) whiteCenterPawns.push(sq);
      } else {
        blackPawnFiles.add(file);
        if (CENTER_FILES.has(file)) blackCenterPawns.push(sq);
      }
    }
  }
  whiteCenterPawns.sort();
  blackCenterPawns.sort();
  const absentKeyPawns: string[] = [];
  for (const file of KEY_PAWN_FILES) {
    if (!whitePawnFiles.has(file)) {
      absentKeyPawns.push(
        capturedWhitePawnFiles.has(file)
          ? `White ${file}-pawn captured`
          : `White ${file}-file vacant (no White ${file}-pawn)`
      );
    }
    if (!blackPawnFiles.has(file)) {
      absentKeyPawns.push(
        capturedBlackPawnFiles.has(file)
          ? `Black ${file}-pawn captured`
          : `Black ${file}-file vacant (no Black ${file}-pawn)`
      );
    }
  }
  return {
    moveLine: moveParts.join(' '),
    whiteCenterPawns,
    blackCenterPawns,
    absentKeyPawns,
    captures,
  };
}
