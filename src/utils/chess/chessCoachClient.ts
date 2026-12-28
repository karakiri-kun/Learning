/**
 * Ground-Truth Socratic Chess Coach bridge for local Gemma 4 (E4B via Ollama / E2B via WebGPU).
 * Article VI invariant: every prompt is strictly grounded in chess.js position facts
 * and verified Lozza UCI engine evaluations. The LLM never invents moves or overrides the engine.
 */

import {
  loadLocalAiConfig,
  streamLocalLlmChat,
  type LocalChatMessage,
} from '../ai/localLlmClient.ts';
import { extractChessPositionFacts } from './chessPositionFacts.ts';
import type {
  ChessAggregateStats,
  ChessBlunderPuzzle,
  ChessColor,
  ChessMoveQuality,
} from './chessTypes.ts';

export interface MoveCoachInput {
  readonly fenBefore: string;
  readonly playedMoveSan: string;
  readonly bestMoveSan?: string | null;
  readonly classification: ChessMoveQuality;
  readonly evalBeforeCp: number;
  readonly evalAfterCp: number;
  readonly winDropPct: number;
  readonly pvSan: readonly string[];
  readonly userColor: ChessColor;
  readonly openingName?: string;
  readonly clockSec?: number;
}

function formatCp(cp: number): string {
  const pawns = cp / 100;
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(2)}`;
}

export function buildMoveCoachingMessages(input: MoveCoachInput): LocalChatMessage[] {
  const facts = extractChessPositionFacts(input.fenBefore);
  const pvLine = input.pvSan.length > 0 ? input.pvSan.join(' ') : '(none provided)';
  const bestLabel = input.bestMoveSan?.trim() || 'the engine top move';
  const hangingLabel =
    facts.hangingSquares.length > 0 ? facts.hangingSquares.join(', ') : 'none';

  const systemPrompt = [
    'You are a concise, Socratic chess coach grounded strictly in verified engine data.',
    'Rules:',
    '- Respond in 3 to 5 short, concrete sentences.',
    '- NEVER invent illegal moves, alternative engine evaluations, or contradict the verified engine line.',
    '- Explain why the played move lost advantage (or confirmed accuracy) and what concrete plan the best move achieves.',
    '- End with one short reflective question the player should ask themselves next time.',
  ].join('\n');

  const userLines = [
    `Position facts (chess.js verified): move ${facts.moveNumber}, ${facts.sideToMove} to move, phase=${facts.phase}, inCheck=${facts.inCheck}, materialDelta=${facts.materialDelta >= 0 ? '+' : ''}${facts.materialDelta} (W:${facts.whiteMaterial} B:${facts.blackMaterial}), castling W:${facts.castlingRights.white}/B:${facts.castlingRights.black}, hanging=[${hangingLabel}].`,
    `Player side: ${input.userColor}${input.openingName ? ` | Opening: ${input.openingName}` : ''}${input.clockSec !== undefined ? ` | Clock left: ${input.clockSec}s` : ''}.`,
    `Verified Lozza evaluation: played ${input.playedMoveSan} (${input.classification}), eval ${formatCp(input.evalBeforeCp)} -> ${formatCp(input.evalAfterCp)} (win chance drop: ${input.winDropPct.toFixed(1)}%).`,
    `Best move: ${bestLabel} | Engine PV (SAN): ${pvLine}.`,
    `Coach me on why ${input.playedMoveSan} was rated ${input.classification} compared to ${bestLabel}.`,
  ];

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userLines.join('\n') },
  ];
}

export function buildProfileCoachingMessages(
  stats: ChessAggregateStats,
  topBlunders: readonly ChessBlunderPuzzle[]
): LocalChatMessage[] {
  const openingsSummary = stats.topOpenings
    .slice(0, 3)
    .map(
      (o) =>
        `${o.eco} ${o.openingName} (${o.color}): ${o.games}g, ${o.wins}W/${o.draws}D/${o.losses}L (${o.winRatePct}%)`
    )
    .join('; ');

  const blunderSummary = topBlunders
    .slice(0, 5)
    .map(
      (b, idx) =>
        `${idx + 1}. ${b.openingName} — played ${b.playedMoveSan} instead of ${b.bestMoveSan} (-${b.winDropPct.toFixed(1)}% win chance)`
    )
    .join('\n');

  const systemPrompt = [
    'You are a pragmatic chess coach creating a personalized training focus from verified game history.',
    'Rules:',
    '- Output exactly 3 crisp bullet points grounded ONLY in the stats provided.',
    '- Prioritize the highest-leverage weakness (opening leaks, clock pressure, or recurring blunders).',
    '- Do not invent statistics or games not listed in the prompt.',
  ].join('\n');

  const userLines = [
    `Record: ${stats.totalGames} games | ${stats.wins}W / ${stats.draws}D / ${stats.losses}L (${stats.winRatePct}% win rate).`,
    `Color split: White ${stats.white.winRatePct}% (${stats.white.games}g), Black ${stats.black.winRatePct}% (${stats.black.games}g).`,
    `Top openings: ${openingsSummary || 'none yet'}.`,
    `Terminations: checkmate=${stats.terminations.checkmate}, resignation=${stats.terminations.resignation}, timeout=${stats.terminations.timeout}.`,
    `Clock pressure: ${stats.clockStats.lowClockGames} low-clock (<30s) games, ${stats.clockStats.timeoutLossRatePct}% timeout loss rate.`,
    blunderSummary
      ? `Recurring blunder examples:\n${blunderSummary}`
      : 'Recurring blunder examples: none analyzed yet.',
    'Give me a 3-bullet training plan for this week.',
  ];

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userLines.join('\n') },
  ];
}

export async function streamChessCoachResponse(
  messages: readonly LocalChatMessage[],
  opts: { onDelta: (text: string) => void; signal?: AbortSignal }
): Promise<
  | { ok: true; text: string; modelLabel: string }
  | { ok: false; error: string; modelLabel: string }
> {
  const config = loadLocalAiConfig();

  if (config.mode === 'offline') {
    return {
      ok: false,
      error:
        'Local AI is set to Offline. Enable Ollama (gemma4:e4b) or WebGPU (gemma4:e2b) in Settings to use Gemma Coach.',
      modelLabel: 'Offline',
    };
  }

  if (config.mode === 'webgpu') {
    const modelLabel = `WebGPU · ${config.model}`;
    const { streamWebGpuLlmChat } = await import('../ai/webGpuLlmClient.ts');
    const res = await streamWebGpuLlmChat({
      modelId: config.model,
      messages,
      signal: opts.signal,
      onToken: opts.onDelta,
    });
    if (!res.ok) {
      return { ok: false, error: res.error, modelLabel };
    }
    return { ok: true, text: res.text, modelLabel };
  }

  const modelLabel = `Ollama · ${config.model}`;
  const res = await streamLocalLlmChat({
    config,
    messages,
    signal: opts.signal,
    onToken: opts.onDelta,
  });
  if (!res.ok) {
    return { ok: false, error: res.error, modelLabel };
  }
  return { ok: true, text: res.text, modelLabel };
}
