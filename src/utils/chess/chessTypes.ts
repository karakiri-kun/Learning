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
}
