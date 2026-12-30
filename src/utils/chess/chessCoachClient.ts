/**
 * Ground-Truth Socratic Chess Coach bridge for local Gemma 4 (E4B via Ollama / E2B via WebGPU).
 * Article VI invariant: every prompt is strictly grounded in chess.js position facts
 * and verified Lozza UCI engine evaluations. The LLM never invents moves or overrides the engine.
 */

import {
  formatLocalAiModelLabel,
  loadLocalAiConfig,
  streamLocalLlmChat,
  type LocalChatMessage,
} from '../ai/localLlmClient.ts';
import {
  extractChessPositionFacts,
  extractOpeningLineFacts,
} from './chessPositionFacts.ts';
import { getChessGoalFocusLabel, type ChessTrainingGoal } from './chessGoals.ts';
import type { ChessDossierRecord } from './chessDossierStore.ts';
import type { ChessMoveTelemetry } from './chessMoveTelemetry.ts';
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

function summarizeOpeningFamilies(
  openings: ChessAggregateStats['topOpenings'],
  color: ChessColor,
  sideTotal: number
): string {
  if (sideTotal <= 0) return '';
  const sideWord = color === 'white' ? 'White' : 'Black';
  const sideOpenings = openings.filter((o) => o.color === color);
  const parts: string[] = [];

  if (color === 'black') {
    const g6Games = sideOpenings
      .filter(
        (o) =>
          /dragon|modern|pirc|pterodactyl/i.test(o.openingName) ||
          o.sampleLineSans?.[1] === 'g6'
      )
      .reduce((sum, o) => sum + o.games, 0);
    if (g6Games > 0 && g6Games / sideTotal >= 0.2) {
      parts.push(
        `1...g6 Dragon/Modern family: ${g6Games}/${sideTotal} = ${Math.round((g6Games / sideTotal) * 100)}% of ${sideWord} games`
      );
    }
  }

  const ecoTotals = new Map<string, { games: number; count: number }>();
  for (const o of sideOpenings) {
    const entry = ecoTotals.get(o.eco) ?? { games: 0, count: 0 };
    entry.games += o.games;
    entry.count += 1;
    ecoTotals.set(o.eco, entry);
  }
  const topEco = Array.from(ecoTotals.entries())
    .filter(([, v]) => v.count > 1 || v.games / sideTotal >= 0.2)
    .sort((a, b) => b[1].games - a[1].games)
    .slice(0, 3);
  for (const [eco, v] of topEco) {
    parts.push(
      `${eco} family: ${v.games}/${sideTotal} = ${Math.round((v.games / sideTotal) * 100)}% of ${sideWord} games`
    );
  }
  return parts.join('; ');
}

export function buildProfileCoachingMessages(
  stats: ChessAggregateStats,
  topBlunders: readonly ChessBlunderPuzzle[],
  goal?: ChessTrainingGoal,
  previousDossier?: ChessDossierRecord | null,
  spentMinutes?: number,
  moveTelemetry?: ChessMoveTelemetry
): LocalChatMessage[] {
  const formatOpening = (o: ChessAggregateStats['topOpenings'][number]) => {
    const sideTotal = o.color === 'white' ? stats.white.games : stats.black.games;
    const colorSharePct = sideTotal > 0 ? Math.round((o.games / sideTotal) * 100) : 0;
    const sideWord = o.color === 'white' ? 'White' : 'Black';
    const sampleCue = o.games < 5 ? ', small sample' : '';
    const base = `${o.eco} ${o.openingName}: ${o.games}/${sideTotal} = ${colorSharePct}% of ${sideWord} games${sampleCue}, ${o.wins}W/${o.draws}D/${o.losses}L (${o.winRatePct}%)`;
    const lineFacts = o.sampleLineSans
      ? extractOpeningLineFacts(o.sampleLineSans)
      : null;
    if (!lineFacts) return base;
    const whiteAbsent = lineFacts.absentKeyPawns.filter((p) => p.startsWith('White '));
    const blackAbsent = lineFacts.absentKeyPawns.filter((p) => p.startsWith('Black '));
    const whitePawns = `${lineFacts.whiteCenterPawns.join(', ') || 'none'}${whiteAbsent.length ? ` (${whiteAbsent.join(', ')})` : ''}`;
    const blackPawns = `${lineFacts.blackCenterPawns.join(', ') || 'none'}${blackAbsent.length ? ` (${blackAbsent.join(', ')})` : ''}`;
    const capturesPart =
      lineFacts.captures.length > 0
        ? ` | Captures: ${lineFacts.captures.join(', ')}`
        : '';
    return `${base} | Verified line: ${lineFacts.moveLine}${capturesPart} | White c/d/e/f pawns: ${whitePawns} | Black c/d/e/f pawns: ${blackPawns}`;
  };
  const formatLeakyOpening = (o: ChessAggregateStats['topOpenings'][number]) => {
    const sideTotal = o.color === 'white' ? stats.white.games : stats.black.games;
    const colorSharePct = sideTotal > 0 ? Math.round((o.games / sideTotal) * 100) : 0;
    const sideWord = o.color === 'white' ? 'White' : 'Black';
    const sampleCue = o.games < 5 ? ', small sample' : '';
    const base = `${o.eco} ${o.openingName}: ${o.games}/${sideTotal} = ${colorSharePct}% of ${sideWord} games${sampleCue}, ${o.winRatePct}% win (${o.losses}L)`;
    const lineFacts = o.sampleLineSans
      ? extractOpeningLineFacts(o.sampleLineSans)
      : null;
    if (!lineFacts) return base;
    return `${base} | Verified line: ${lineFacts.moveLine}`;
  };

  const topWhite = stats.topOpenings.filter((o) => o.color === 'white').slice(0, 4);
  const topBlack = stats.topOpenings.filter((o) => o.color === 'black').slice(0, 4);
  const leakySorted = (color: ChessColor) =>
    stats.topOpenings
      .filter((o) => o.color === color && o.games >= 2)
      .slice()
      .sort(
        (a, b) =>
          b.losses - a.losses || a.winRatePct - b.winRatePct || b.games - a.games
      )
      .slice(0, 3);
  const leakyWhite = leakySorted('white');
  const leakyBlack = leakySorted('black');

  const blunderSummary = topBlunders
    .slice(0, 5)
    .map((b, idx) => {
      const sideLabel = b.sideToMove === 'b' ? '[As Black]' : '[As White]';
      return `${idx + 1}. ${sideLabel} ${b.openingName} — played ${b.playedMoveSan} instead of ${b.bestMoveSan} (-${b.winDropPct.toFixed(1)}% win chance)`;
    })
    .join('\n');

  const systemPrompt = [
    'You are a pragmatic chess coach creating a personalized coaching dossier from verified game history.',
    'Rules:',
    '- Strictly ground every claim in the provided stats and player goal. Do not invent statistics, ratings, or games not listed.',
    '- PERSPECTIVE LOCK (CRITICAL): Never invert White and Black. For any opening under "PLAYING AS BLACK" or "LEAKIEST AS BLACK", the player IS Black — recommend Black moves, setups, and counterplay against White (NEVER tell a Black player to play White pawn breaks or stop Black). For any opening under "PLAYING AS WHITE" or "LEAKIEST AS WHITE", the player IS White — recommend White plans against Black.',
    '- OPENING AGENCY (CRITICAL): A player only chooses their own moves, never the opponent\'s gambit or defense. When playing White against an opponent\'s gambit/response (e.g. Englund Gambit 1. d4 e5 or QGA 2...dxc4), Black initiated it — NEVER tell White to "play" or "keep" Black\'s gambit as a weapon; frame it as how White scores when facing it.',
    '- ZERO ARITHMETIC (CRITICAL): NEVER compute percentages, ratios, or fractions yourself — copy every pre-computed percentage (e.g. 47/54 = 87%) verbatim. Never describe 87% as "nearly half" or confuse a denominator with a percentage.',
    '- ORACLE GROUNDING (CRITICAL): Only cite opening moves, move numbers, and pawn structures that appear verbatim in the "Verified line:" and pawn facts below (or in verified blunder PVs). Cite MOVE-LEVEL GAME TELEMETRY and PGN-VERIFIED TACTICAL BLUNDERS when diagnosing why games are lost rather than guessing from outcome counts. NEVER invent alternative opening moves (e.g., never cite 2.c3 when the verified line is 2.Nc3) and NEVER tell the player to maintain a pawn that the verified facts list as captured.',
    '- PROPORTIONAL BUDGET (CRITICAL): The Weekly Study Budget is a MAXIMUM CEILING (<= budget), NOT a quota to fill. Allocate weekly study hours proportionally to sample size and loss volume. If the player\'s real leaks only warrant fewer hours, allocate only what is justified and leave remaining hours for free play/rest instead of padding small-sample openings. NEVER allocate more than 15–20% of the weekly study budget to any opening marked "small sample" (n < 5 games or < 10% of total games); put the bulk of weekly hours into high-frequency patterns, recurring blunders, and overall tactical/endgame habits.',
    '- Calibrate all 3 priority drills and weekly time allocation directly to the player goal and weekly study budget.',
    '- Keep the entire dossier concise so it finishes cleanly inside 600–900 tokens.',
    '- Output exactly these 4 Markdown sections:',
    '### Executive Diagnosis',
    '2 sharp sentences on the player profile and #1 rating leak. MACRO-BEFORE-MICRO: NEVER name a small-sample (n < 5) opening as the #1 rating leak when high-volume macro leaks (e.g. hanging pieces, middlegame blunders, color-split gap, or high resignation count) exist.',
    '### 3 Priority Training Drills',
    '3 numbered items (`1. `, `2. `, `3. `), each with a **bold drill name**, why it matters from their stats, and an explicit **recurring cadence + time/rep volume** (e.g., `15 min/day`, `10 puzzles/day`, or `3x/wk · 30 min`) calibrated within the Weekly Study Budget ceiling — never an unscheduled one-off micro-count like "5 puzzles". After the 3 drills, add one short line reconciling total drill hours + remaining play/game-review/rest hours = the Weekly Study Budget ceiling (e.g. `*Weekly total: ~5h 20m drills + 4h 40m play/review/rest = 10h/wk ceiling*`).',
    '### Opening & Repertoire Plan',
    '2 concise bullets covering White/Black ECO adjustments grounded in their actual lines. NO CROSS-OPENING CONFLATION: NEVER lump two distinct openings (e.g. Englund Gambit 1. d4 e5 and QGA 1. d4 d5 2. c4 dxc4) into one combined move sequence or pawn-structure prescription; address at most 1 verified White line and 1 verified Black line cleanly, and NEVER cite opponent threats/moves unless they appear in "Verified line:" or PGN-VERIFIED TACTICAL BLUNDERS.',
    '### In-Game Checklist',
    '2–3 concrete PRE-MOVE habits to run BEFORE releasing a piece (never tell the player to check for hanging pieces "post-move" or after moving). Defensive blunder-prevention checks must ask **what the opponent just attacked or threatened** (never confuse defensive piece-safety with offensive "what did they stop defending?").',
  ].join('\n');

  const goalLines: string[] = [];
  if (goal) {
    goalLines.push(
      `Player Goal: Focus=${getChessGoalFocusLabel(goal.focus)}${goal.targetRating !== null ? ` | Target Rating=${goal.targetRating}` : ''} | Weekly Study Budget=${goal.weeklyHours}h/wk.`
    );
    if (goal.customNote) {
      goalLines.push(`Custom Focus Note: ${goal.customNote}`);
    }
  }

  const previousLines: string[] = [];
  if (previousDossier) {
    const prevDate = previousDossier.createdAtIso.slice(0, 10);
    const gamesDelta = stats.totalGames - previousDossier.snapshot.totalGames;
    const gamesDeltaLabel = `${gamesDelta >= 0 ? '+' : ''}${gamesDelta} games`;
    const completed = previousDossier.drills.filter((d) => d.completed);
    const remaining = previousDossier.drills.filter((d) => !d.completed);
    const spentPart =
      spentMinutes !== undefined && Number.isFinite(spentMinutes) && spentMinutes > 0
        ? ` | Actual logged calendar time: ${Math.round(spentMinutes)}m.`
        : '';
    previousLines.push(
      `PREVIOUS DOSSIER CONTEXT (${prevDate}):`,
      `- Progress delta: ${gamesDeltaLabel} | Win rate: ${previousDossier.snapshot.winRatePct}% -> ${stats.winRatePct}%.`,
      `- Drill completion: ${completed.length}/${previousDossier.drills.length} drills completed.${spentPart} Completed: [${completed.map((d) => d.title).join('; ') || 'none'}] | Remaining: [${remaining.map((d) => d.title).join('; ') || 'none'}].`,
      '- Build on progress and adjust drills rather than repeating already-completed advice.'
    );
  }

  const telemetryLines: string[] = [];
  if (moveTelemetry && moveTelemetry.gamesScanned > 0) {
    const pctOf = (part: number, total: number): number =>
      total > 0 ? Math.round((part / total) * 100) : 0;
    const bc = moveTelemetry.blunderCounts;
    const hangingPct = pctOf(bc.hangingPieces, bc.total);
    const matePct = pctOf(bc.mateInOne, bc.total);
    const openBlunderPct = pctOf(bc.opening, bc.total);
    const midBlunderPct = pctOf(bc.middlegame, bc.total);
    const endBlunderPct = pctOf(bc.endgame, bc.total);
    const lowClockBlunderPct = pctOf(bc.lowClock, bc.total);
    const avgCastleLabel =
      moveTelemetry.castling.avgCastleMove !== null
        ? String(moveTelemetry.castling.avgCastleMove)
        : 'n/a';
    telemetryLines.push(
      `MOVE-LEVEL GAME TELEMETRY (chess.js full-game scan of ${moveTelemetry.gamesScanned} games): Loss phases: opening(<=15)=${moveTelemetry.lossPhases.opening}, middlegame(16-35)=${moveTelemetry.lossPhases.middlegame}, endgame(36+)=${moveTelemetry.lossPhases.endgame} | Avg moves: losses=${moveTelemetry.avgLossMoves}, wins=${moveTelemetry.avgWinMoves} | Castling: castled ${moveTelemetry.castling.castledWinRatePct}% win (${moveTelemetry.castling.castledGames}g, avg move ${avgCastleLabel}) vs uncastled ${moveTelemetry.castling.uncastledWinRatePct}% win (${moveTelemetry.castling.uncastledGames}g, ${moveTelemetry.castling.uncastledLosses} losses) | 1-move tactical blunders detected: ${bc.total} (hanging pieces: ${bc.hangingPieces}/${bc.total} = ${hangingPct}%, allowed mate-in-1: ${bc.mateInOne}/${bc.total} = ${matePct}%; by phase: opening ${bc.opening}/${bc.total} = ${openBlunderPct}%, middlegame ${bc.middlegame}/${bc.total} = ${midBlunderPct}%, endgame ${bc.endgame}/${bc.total} = ${endBlunderPct}%; low-clock(<30s): ${bc.lowClock}/${bc.total} = ${lowClockBlunderPct}%)`
    );
    if (moveTelemetry.topBlunders.length > 0) {
      const formatted = moveTelemetry.topBlunders
        .slice(0, 5)
        .map((b, idx) => {
          const sideLabel = b.userColor === 'black' ? '[As Black]' : '[As White]';
          const detail =
            b.kind === 'mate_in_one'
              ? `allowed mate-in-1: ${b.punishmentSan}`
              : `punished by ${b.punishmentSan} (-${b.materialLost} material)`;
          const clockPart = b.clockSec !== undefined ? `, clock ${Math.round(b.clockSec)}s` : '';
          return `${idx + 1}. ${sideLabel} ${b.eco} ${b.openingName} (move ${b.moveNumber}, ${b.phase}) — played ${b.playedMoveSan}, ${detail}${clockPart}`;
        })
        .join('\n');
      telemetryLines.push(
        `PGN-VERIFIED TACTICAL BLUNDERS (from actual moves played):\n${formatted}`
      );
    }
  }

  const whiteFamilies = summarizeOpeningFamilies(stats.topOpenings, 'white', stats.white.games);
  const blackFamilies = summarizeOpeningFamilies(stats.topOpenings, 'black', stats.black.games);
  const familyLines: string[] = [];
  if (whiteFamilies) familyLines.push(`REPERTOIRE FAMILIES AS WHITE: ${whiteFamilies}.`);
  if (blackFamilies) familyLines.push(`REPERTOIRE FAMILIES AS BLACK: ${blackFamilies}.`);

  const userLines = [
    ...goalLines,
    ...previousLines,
    `Record: ${stats.totalGames} games | ${stats.wins}W / ${stats.draws}D / ${stats.losses}L (${stats.winRatePct}% win rate).`,
    `Color split: White ${stats.white.winRatePct}% (${stats.white.games}g), Black ${stats.black.winRatePct}% (${stats.black.games}g).`,
    ...familyLines,
    `PLAYING AS WHITE (opponent is Black): ${topWhite.map(formatOpening).join('; ') || 'none yet'}.`,
    `PLAYING AS BLACK (opponent is White): ${topBlack.map(formatOpening).join('; ') || 'none yet'}.`,
    `LEAKIEST AS WHITE (opponent is Black, >=2g): ${leakyWhite.map(formatLeakyOpening).join('; ') || 'none yet'}.`,
    `LEAKIEST AS BLACK (opponent is White, >=2g): ${leakyBlack.map(formatLeakyOpening).join('; ') || 'none yet'}.`,
    `Terminations: checkmate=${stats.terminations.checkmate}, resignation=${stats.terminations.resignation}, timeout=${stats.terminations.timeout}.`,
    `Clock pressure: ${stats.clockStats.lowClockGames} low-clock (<30s) games, ${stats.clockStats.timeoutLossRatePct}% timeout loss rate.`,
    ...telemetryLines,
    blunderSummary
      ? `Recurring blunder examples:\n${blunderSummary}`
      : 'Recurring blunder examples: none analyzed yet.',
    'Write my structured 4-section coaching dossier for this week.',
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

  const modelLabel = formatLocalAiModelLabel(config);

  if (config.mode === 'offline') {
    return {
      ok: false,
      error:
        'Local AI is set to Offline. Enable Ollama (gemma4:e4b) or WebGPU (gemma4:e2b) in Settings to use Gemma Coach.',
      modelLabel,
    };
  }

  const res = await streamLocalLlmChat({
    config,
    messages,
    signal: opts.signal,
    onToken: opts.onDelta,
  });
  const resolvedLabel = formatLocalAiModelLabel(config, res.resolvedRoute);
  if (!res.ok) {
    return { ok: false, error: res.error, modelLabel: resolvedLabel };
  }
  return { ok: true, text: res.text, modelLabel: resolvedLabel };
}
