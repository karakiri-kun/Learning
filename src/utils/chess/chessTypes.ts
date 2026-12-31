import type { CompactFsrsCard } from '../../types/fsrs.ts';

export type ChessImportSource = 'chesscom' | 'lichess' | 'pgn';

export type ChessResult = 'win' | 'loss' | 'draw';

export type ChessColor = 'white' | 'black';

export type ChessTerminationKind =
  | 'checkmate'
  | 'resignation'
  | 'timeout'
  | 'draw'
  | 'other';

export interface ChessGameRecord {
  id: string;
  source: ChessImportSource;
  url?: string;
  playedAt: number; // unix epoch seconds
  dateLabel: string; // YYYY.MM.DD
  timeControl?: string;
  timeClass?: string;
  rated?: boolean;
  userColor: ChessColor;
  whiteName: string;
  whiteRating?: number;
  blackName: string;
  blackRating?: number;
  result: ChessResult;
  pgnResult: '1-0' | '0-1' | '1/2-1/2' | '*';
  eco: string;
  openingName: string;
  terminationRaw: string;
  terminationKind: ChessTerminationKind;
  moveCount: number;
  sans: string[];
  clocksSec: number[];
  evalsCp: (number | null)[];
  lowClockHit: boolean;
  pgn: string;
}

export interface ChessReplayFrame {
  fen: string;
  san: string | null;
  from: string | null;
  to: string | null;
  moveNumber: number;
  color: 'w' | 'b' | null;
  clockSec?: number;
}

export interface ChessColorSplit {
  games: number;
  wins: number;
  draws: number;
  losses: number;
  winRatePct: number;
}

export interface ChessOpeningStat {
  key: string;
  eco: string;
  openingName: string;
  color: ChessColor;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  winRatePct: number;
  sampleLineSans?: readonly string[];
}

export interface ChessClockStats {
  gamesWithClock: number;
  timeoutLosses: number;
  timeoutLossRatePct: number;
  lowClockGames: number;
}

export interface ChessAggregateStats {
  totalGames: number;
  wins: number;
  draws: number;
  losses: number;
  winRatePct: number;
  white: ChessColorSplit;
  black: ChessColorSplit;
  topOpenings: ChessOpeningStat[];
  terminations: Record<ChessTerminationKind, number>;
  clockStats: ChessClockStats;
}

export interface ChessPrefs {
  chessComUsername: string;
  lichessUsername: string;
  flipped: boolean;
  primaryPlayer?: string | null;
}

export type ChessMoveQuality = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export interface ChessPlyAnalysis {
  ply: number; // 1-indexed half-move
  color: 'w' | 'b';
  san: string;
  uci: string;
  fenBefore: string;
  evalBeforeCp: number;
  evalBeforeMate: number | null;
  evalAfterCp: number;
  evalAfterMate: number | null;
  winBeforePct: number;
  winAfterPct: number;
  winDropPct: number;
  cpLoss: number;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  pv: string[];
  quality: ChessMoveQuality;
}

export interface ChessGameAnalysis {
  gameId: string;
  analyzedAt: number;
  depth: number;
  engineLabel: string;
  plies: ChessPlyAnalysis[];
  playerAcpl: number;
  playerAccuracyPct: number;
  blunders: number;
  mistakes: number;
  inaccuracies: number;
}

export type ChessConceptTheme =
  | 'hanging-piece'
  | 'mate-in-one'
  | 'back-rank'
  | 'fork'
  | 'pin-skewer'
  | 'king-safety'
  | 'opening-tactic';

export interface ChessBlunderPuzzle {
  id: string;
  gameId: string;
  fen: string;
  sideToMove: 'w' | 'b';
  bestMoveUci: string;
  bestMoveSan: string;
  playedMoveSan: string;
  pv: string[];
  evalBeforeCp: number;
  evalAfterCp: number;
  winDropPct: number;
  openingName: string;
  createdAt: number;
  fsrs: CompactFsrsCard;
  source?: 'concept' | 'game-blunder';
  conceptKey?: ChessConceptTheme;
  conceptTitle?: string;
  whyForYou?: string;
  conceptTip?: string;
}

export type EngineDifficultyId = 'club' | 'intermediate' | 'strong' | 'max';

export interface EngineDifficultyPreset {
  id: EngineDifficultyId;
  label: string;
  ratingHint: string;
  depth: number;
  movetimeMs: number;
}

export const ENGINE_DIFFICULTY_PRESETS: readonly EngineDifficultyPreset[] = [
  { id: 'club', label: 'Club', ratingHint: '~1200', depth: 2, movetimeMs: 80 },
  { id: 'intermediate', label: 'Intermediate', ratingHint: '~1600', depth: 5, movetimeMs: 200 },
  { id: 'strong', label: 'Strong', ratingHint: '~2100', depth: 9, movetimeMs: 500 },
  { id: 'max', label: 'Max Lozza', ratingHint: 'Full', depth: 13, movetimeMs: 1000 },
];
