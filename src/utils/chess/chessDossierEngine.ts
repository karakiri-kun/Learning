/**
 * Lozza UCI Pre-Pass for Chess Training Dossiers.
 * Analyzes up to 1 White and 1 Black key opening tabiya position so opening
 * continuations and evaluations are engine-verified before dossier compilation.
 */

import { Chess } from 'chess.js';
import { streamChessCoachResponse } from './chessCoachClient.ts';
import {
  buildDeterministicDossierPlan,
  buildDossierProseMessages,
  compileValidatedDossierMarkdown,
  formatNumberedPvLine,
  type CompiledDossierInput,
} from './chessDossierCompiler.ts';
import { extractOpeningLineFacts } from './chessPositionFacts.ts';
import type { ChessAggregateStats, ChessColor, ChessOpeningStat } from './chessTypes.ts';
import { formatEvalLabel, type UciEngineClient } from './uciEngineClient.ts';

export interface EngineVerifiedOpeningLine {
  readonly color: ChessColor;
  readonly eco: string;
  readonly openingName: string;
  readonly games: number;
  readonly sideTotal: number;
  readonly colorSharePct: number;
  readonly winRatePct: number;
  readonly losses: number;
  readonly playedLine: string;
  readonly playedSans: readonly string[];
  readonly engineBestMoveSan: string | null;
  readonly enginePvSan: readonly string[];
  readonly enginePvNumbered?: string | null;
  readonly evalLabel: string | null;
}

function selectKeyOpeningForColor(
  stats: ChessAggregateStats,
  color: ChessColor
): ChessOpeningStat | null {
  const candidates = stats.topOpenings.filter(
    (op) => op.color === color && Array.isArray(op.sampleLineSans) && op.sampleLineSans.length > 0
  );
  if (candidates.length === 0) return null;

  const significant = candidates.filter((op) => op.games >= 2);
  if (significant.length > 0) {
    return [...significant].sort((a, b) => b.losses - a.losses || b.games - a.games)[0];
  }

  return [...candidates].sort((a, b) => b.games - a.games || b.losses - a.losses)[0];
}

function formatPvToSan(fen: string, pvUci: readonly string[], maxPlies: number): string[] {
  const chess = new Chess(fen);
  const sans: string[] = [];
  for (const raw of pvUci.slice(0, maxPlies)) {
    const uci = raw.trim().toLowerCase();
    if (uci.length < 4) break;
    try {
      const move = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!move) break;
      sans.push(move.san);
    } catch {
      break;
    }
  }
  return sans;
}

function replayTabiyaFen(sampleLineSans: readonly string[]): { fen: string; playedSans: string[] } {
  const chess = new Chess();
  const playedSans: string[] = [];
  for (const san of sampleLineSans.slice(0, 8)) {
    try {
      const move = chess.move(san);
      if (!move) break;
      playedSans.push(move.san);
    } catch {
      break;
    }
  }
  return { fen: chess.fen(), playedSans };
}

export async function analyzeDossierKeyPositions(
  stats: ChessAggregateStats,
  getEngine?: (() => UciEngineClient) | null
): Promise<EngineVerifiedOpeningLine[]> {
  const results: EngineVerifiedOpeningLine[] = [];
  const colors: readonly ChessColor[] = ['white', 'black'];

  for (const color of colors) {
    const opening = selectKeyOpeningForColor(stats, color);
    if (!opening || !opening.sampleLineSans || opening.sampleLineSans.length === 0) continue;

    const sideTotal = Math.max(1, stats[color].games);
    const colorSharePct = Math.round((opening.games / sideTotal) * 100);
    const { fen, playedSans } = replayTabiyaFen(opening.sampleLineSans);
    const playedLine = extractOpeningLineFacts(playedSans)?.moveLine || playedSans.join(' ');

    let engineBestMoveSan: string | null = null;
    let enginePvSan: string[] = [];
    let evalLabel: string | null = null;

    if (getEngine && typeof Worker !== 'undefined') {
      try {
        const res = await getEngine().evaluatePosition(fen, { depth: 8, movetimeMs: 120 });
        const pvSource = res.pv.length > 0 ? res.pv : res.bestMove ? [res.bestMove] : [];
        enginePvSan = formatPvToSan(fen, pvSource, 4);
        engineBestMoveSan = enginePvSan[0] ?? null;
        evalLabel = formatEvalLabel(res.cp, res.mate);
      } catch {
        // Gracefully degrade if UCI worker is unavailable
      }
    }

    const enginePvNumbered =
      enginePvSan.length > 0 ? formatNumberedPvLine(fen, enginePvSan) : null;

    results.push({
      color,
      eco: opening.eco,
      openingName: opening.openingName,
      games: opening.games,
      sideTotal,
      colorSharePct,
      winRatePct: opening.winRatePct,
      losses: opening.losses,
      playedLine,
      playedSans,
      engineBestMoveSan,
      enginePvSan,
      enginePvNumbered,
      evalLabel,
    });
  }

  return results;
}

export async function runEngineBackedDossier(
  input: Omit<CompiledDossierInput, 'engineLines'> & { getEngine?: (() => UciEngineClient) | null },
  opts: {
    signal: AbortSignal;
    onDelta: (text: string) => void;
    onStatus: (message: string) => void;
  }
): Promise<{ ok: true; text: string; modelLabel: string }> {
  opts.onStatus('Running Lozza engine on your opening lines...');
  const engineLines = await analyzeDossierKeyPositions(input.stats, input.getEngine);
  const plan = buildDeterministicDossierPlan({ ...input, engineLines });

  opts.onStatus('Personalizing coaching notes with Gemma 4...');
  const messages = buildDossierProseMessages(plan, { ...input, engineLines });
  const res = await streamChessCoachResponse(messages, {
    signal: opts.signal,
    onDelta: () => {
      // Suppress raw JSON tokens; render compiled Markdown cleanly after validation.
    },
  });

  const compiledMarkdown = compileValidatedDossierMarkdown(plan, res.ok ? res.text : null);
  opts.onDelta(compiledMarkdown);

  return {
    ok: true,
    text: compiledMarkdown,
    modelLabel: res.ok ? res.modelLabel : 'Lozza UCI + Deterministic',
  };
}
