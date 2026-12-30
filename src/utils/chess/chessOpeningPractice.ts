/**
 * Pure engine & grounded prompt builder for Guided Chess Opening Practice.
 * Strictly grounded in chess.js position facts, ORACLE GROUNDING, and PERSPECTIVE LOCK.
 */

import type { LocalChatMessage } from '../ai/localLlmClient.ts';
import {
  extractChessPositionFacts,
  extractOpeningLineFacts,
} from './chessPositionFacts.ts';
import type { ChessAggregateStats, ChessColor } from './chessTypes.ts';

export type ChessOpeningPracticeMode = 'guided-line' | 'spar-tabiya';

export interface ChessOpeningPracticeTarget {
  readonly eco: string;
  readonly openingName: string;
  readonly userColor: ChessColor;
  readonly targetLineSans: readonly string[];
  readonly winRatePct: number;
  readonly games: number;
  readonly losses: number;
  readonly goalSummary?: string;
}

export interface OpeningPracticeCoachChatTurn {
  readonly role: 'user' | 'assistant';
  readonly content: string;
}

export interface BuildOpeningPracticeCoachParams {
  readonly target: ChessOpeningPracticeTarget;
  readonly currentFen: string;
  readonly playedSans: readonly string[];
  readonly evalCp?: number | null;
  readonly repCount: number;
  readonly targetReps: number;
  readonly chatHistory: readonly OpeningPracticeCoachChatTurn[];
  readonly userQuestion: string;
}

const MAX_HISTORY_MESSAGES = 6;

function formatCpEval(evalCp: number | null | undefined): string {
  if (evalCp === null || evalCp === undefined || Number.isNaN(evalCp)) {
    return 'unavailable';
  }
  const pawns = evalCp / 100;
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(2)} (White POV)`;
}

/**
 * Extracts up to 3 highest-impact leaky openings with verified sample lines (>= 2 plies).
 * Sorted by losses desc, then winRatePct asc, then games desc.
 */
export function extractPracticeTargetsFromStats(
  stats: ChessAggregateStats,
  goalSummary?: string
): ChessOpeningPracticeTarget[] {
  return stats.topOpenings
    .filter(
      (opening) =>
        Array.isArray(opening.sampleLineSans) && opening.sampleLineSans.length >= 2
    )
    .slice()
    .sort(
      (a, b) =>
        b.losses - a.losses || a.winRatePct - b.winRatePct || b.games - a.games
    )
    .slice(0, 3)
    .map((opening) => ({
      eco: opening.eco,
      openingName: opening.openingName,
      userColor: opening.color,
      targetLineSans: [...(opening.sampleLineSans ?? [])],
      winRatePct: opening.winRatePct,
      games: opening.games,
      losses: opening.losses,
      ...(goalSummary ? { goalSummary } : {}),
    }));
}

/**
 * Builds bounded, oracle-grounded multi-turn chat messages for the live Opening Coach.
 */
export function buildOpeningPracticeCoachMessages(
  params: BuildOpeningPracticeCoachParams
): LocalChatMessage[] {
  const {
    target,
    currentFen,
    playedSans,
    evalCp,
    repCount,
    targetReps,
    chatHistory,
    userQuestion,
  } = params;

  const facts = extractChessPositionFacts(currentFen);
  const lineFacts = extractOpeningLineFacts(playedSans);
  const sideLabel = target.userColor === 'white' ? 'White' : 'Black';
  const opponentLabel = target.userColor === 'white' ? 'Black' : 'White';
  const hangingLabel =
    facts.hangingSquares.length > 0 ? facts.hangingSquares.join(', ') : 'none';
  const playedLineText = lineFacts ? lineFacts.moveLine : '(starting position)';
  const centerPawnsText = lineFacts
    ? `White c/d/e/f: ${lineFacts.whiteCenterPawns.join(', ') || 'none'} | Black c/d/e/f: ${lineFacts.blackCenterPawns.join(', ') || 'none'}`
    : 'All starting pawns on board';

  const systemPrompt = [
    'You are a concise, practical chess opening coach inside a live practice board.',
    `PERSPECTIVE LOCK: The student is ALWAYS playing as ${sideLabel}. Address ${sideLabel}'s plans, threats, and candidate moves as "you"/"your", and refer to ${opponentLabel} as "your opponent".`,
    'ORACLE GROUNDING:',
    '- Strictly trust the chess.js board facts, move history, and evaluation provided below.',
    '- NEVER invent pieces that are absent, illegal moves, or fake engine evaluations.',
    '- Keep answers crisp (2 to 4 short sentences or up to 3 compact bullet points) and concrete.',
  ].join('\n');

  const liveContext = [
    `Opening target: ${target.eco} ${target.openingName} (Playing as ${sideLabel})`,
    `Stats: ${target.games}g, ${target.losses}L, ${target.winRatePct}% win${target.goalSummary ? ` | Goal: ${target.goalSummary}` : ''}`,
    `Practice progress: Rep ${repCount}/${targetReps}`,
    `Target line: ${target.targetLineSans.join(' ')}`,
    `Live FEN: ${currentFen}`,
    `Move history played: ${playedLineText}`,
    `Verified facts (chess.js): move ${facts.moveNumber}, ${facts.sideToMove} to move, phase=${facts.phase}, inCheck=${facts.inCheck}, materialDelta=${facts.materialDelta >= 0 ? '+' : ''}${facts.materialDelta}, castling W:${facts.castlingRights.white}/B:${facts.castlingRights.black}, hanging=[${hangingLabel}].`,
    `Center pawns remaining: ${centerPawnsText}`,
    `Live engine eval: ${formatCpEval(evalCp)}`,
  ].join('\n');

  const boundedHistory = chatHistory.slice(-MAX_HISTORY_MESSAGES).map((turn) => ({
    role: turn.role,
    content: turn.content,
  }));

  return [
    { role: 'system', content: systemPrompt },
    { role: 'system', content: `LIVE BOARD CONTEXT:\n${liveContext}` },
    ...boundedHistory,
    { role: 'user', content: userQuestion.trim() || 'Explain this position.' },
  ];
}
