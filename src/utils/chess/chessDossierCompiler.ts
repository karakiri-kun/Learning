/**
 * Deterministic Chess Training Dossier Compiler & Hard Prose Validator.
 * Owns 100% of numbers, percentages, budget math, engine-verified opening
 * continuations, and preventive checklists so LLM hallucinations are impossible.
 */

import type { LocalChatMessage } from '../ai/localLlmClient.ts';
import type { EngineVerifiedOpeningLine } from './chessDossierEngine.ts';
import type { ChessDossierRecord } from './chessDossierStore.ts';
import { getChessGoalFocusLabel, type ChessTrainingGoal } from './chessGoals.ts';
import { computeChessGoalPrediction, formatGoalPredictionSummary } from './chessGoalPrediction.ts';
import type { ChessMoveTelemetry } from './chessMoveTelemetry.ts';
import { auditChessGameContinuity } from './chessStratumHonesty.ts';
import type { ChessAggregateStats, ChessGameRecord } from './chessTypes.ts';

export interface CompiledDossierInput {
  readonly stats: ChessAggregateStats;
  readonly games?: readonly ChessGameRecord[];
  readonly moveTelemetry?: ChessMoveTelemetry | null;
  readonly engineLines?: readonly EngineVerifiedOpeningLine[];
  readonly goal?: ChessTrainingGoal;
  readonly previousDossier?: ChessDossierRecord | null;
  readonly spentMinutes?: number;
}

export interface DossierProseSlots {
  readonly executiveTone?: string;
  readonly drillTips?: readonly string[];
}

export interface DossierDrillPlanItem {
  readonly title: string;
  readonly objective: string;
  readonly rationale: string;
  readonly cadence: string;
  readonly weeklyMinutes: number;
}

export interface DossierDeterministicPlan {
  readonly summaryFacts: readonly string[];
  readonly drills: readonly DossierDrillPlanItem[];
  readonly totalDrillMinutes: number;
  readonly remainingMinutes: number;
  readonly budgetMinutes: number;
  readonly whitePlan: string;
  readonly blackPlan: string;
  readonly checklist: readonly { readonly title: string; readonly prompt: string }[];
  readonly allowedSanMoves: ReadonlySet<string>;
  readonly allowedPercentages: ReadonlySet<number>;
}

const PCT_REGEX = /(\d+(?:\.\d+)?)%/g;
const SAN_TOKEN_REGEX =
  /\b(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8][+#]?|[a-h]x[a-h][1-8][+#]?|\d+\.\s*(?:\.\.\.)?[a-h][1-8])\b/g;
const POST_MOVE_REGEX = /post-move|after\s+i\s+move,\s*did\s+i/i;

function pct(num: number, den: number): number {
  return den > 0 ? Math.round((num / den) * 100) : 0;
}

export function formatHoursMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function allocateDrillMinutes(budgetMinutes: number): {
  d1: number;
  d2: number;
  d3: number;
  c1: string;
  c2: string;
  c3: string;
} {
  if (budgetMinutes >= 540) {
    return { d1: 140, d2: 90, d3: 90, c1: '20 min/day (140m/wk)', c2: '3x/wk · 30 min (90m/wk)', c3: '2x/wk · 45 min (90m/wk)' };
  }
  const target = Math.max(45, Math.round((budgetMinutes * 0.55) / 15) * 15);
  const d1 = Math.max(15, Math.min(budgetMinutes - 30, Math.round((target * 0.45) / 15) * 15));
  const d2 = Math.max(15, Math.min(budgetMinutes - d1 - 15, Math.round((target * 0.3) / 15) * 15));
  const d3 = Math.max(15, Math.min(budgetMinutes - d1 - d2, Math.round((target - d1 - d2) / 15) * 15));
  return {
    d1,
    d2,
    d3,
    c1: `${formatHoursMinutes(d1)}/wk`,
    c2: `${formatHoursMinutes(d2)}/wk`,
    c3: `${formatHoursMinutes(d3)}/wk`,
  };
}

export function formatNumberedPvLine(fen: string, pvSan: readonly string[]): string {
  if (!pvSan || pvSan.length === 0) return '';
  const parts = fen.trim().split(/\s+/);
  let turn: 'w' | 'b' = parts[1] === 'b' ? 'b' : 'w';
  const parsedMove = Number.parseInt(parts[5] ?? '1', 10);
  let moveNum = Number.isFinite(parsedMove) && parsedMove >= 1 ? parsedMove : 1;
  const tokens: string[] = [];

  for (let i = 0; i < pvSan.length; i++) {
    const san = pvSan[i];
    if (i === 0 && turn === 'b') {
      tokens.push(`${moveNum}...${san}`);
      moveNum += 1;
      turn = 'w';
    } else if (turn === 'w') {
      tokens.push(`${moveNum}. ${san}`);
      turn = 'b';
    } else {
      tokens.push(san);
      moveNum += 1;
      turn = 'w';
    }
  }

  return tokens.join(' ');
}

function getOpeningFamilyContext(
  color: 'white' | 'black',
  eco: string,
  openingName: string,
  games: number,
  sideTotal: number,
  stats: ChessAggregateStats
): string {
  const isBlackG6 = (name: string, code: string, sample?: readonly string[]): boolean =>
    /dragon|modern|pirc|pterodactyl/i.test(name) ||
    /^B0[6-9]$|^B7\d$/i.test(code) ||
    (Array.isArray(sample) && sample[1] === 'g6');

  const sameColor = stats.topOpenings.filter((op) => op.color === color);
  let famGames = 0;
  let famLabel = '';

  if (color === 'black' && isBlackG6(openingName, eco)) {
    famGames = sameColor
      .filter((op) => isBlackG6(op.openingName, op.eco, op.sampleLineSans))
      .reduce((sum, op) => sum + op.games, 0);
    famLabel = '1...g6 family';
  } else {
    const ecoRows = sameColor.filter((op) => op.eco === eco);
    if (ecoRows.length > 1) {
      famGames = ecoRows.reduce((sum, op) => sum + op.games, 0);
      famLabel = `${eco} family`;
    }
  }

  if (famGames > games) {
    const famPct = pct(famGames, sideTotal);
    return `, part of ${famGames}/${sideTotal} (${famPct}%) ${famLabel}`;
  }
  return '';
}

function formatOpeningBullet(
  colorLabel: 'White' | 'Black',
  line: EngineVerifiedOpeningLine | undefined,
  stats: ChessAggregateStats
): string {
  const color = colorLabel === 'White' ? 'white' : 'black';
  const sideTotal = Math.max(1, stats[color].games);

  if (line) {
    const pvDisplay =
      line.enginePvNumbered || (line.enginePvSan.length > 0 ? line.enginePvSan.join(' ') : '');
    const pvText = pvDisplay
      ? ` **Lozza engine continuation (${line.evalLabel ?? '0.0'}): ${pvDisplay}**`
      : '';
    const sampleTag = line.games < 5 ? ', small sample' : '';
    const familyTag = getOpeningFamilyContext(
      color,
      line.eco,
      line.openingName,
      line.games,
      line.sideTotal,
      stats
    );
    return `- **${colorLabel}:** **${line.eco} ${line.openingName}** (${line.games}/${line.sideTotal} = ${line.colorSharePct}% of ${colorLabel} games, ${line.winRatePct}% win rate${sampleTag}${familyTag}). Verified line: \`${line.playedLine}\`.${pvText}`;
  }

  const fallback = [...stats.topOpenings]
    .filter((op) => op.color === color)
    .sort((a, b) => b.games - a.games || b.losses - a.losses)[0];

  if (!fallback) {
    return `- **${colorLabel}:** Build a consistent repertoire foundation across ${stats[color].games} ${colorLabel} games (${stats[color].winRatePct}% win rate).`;
  }

  const share = pct(fallback.games, sideTotal);
  const sampleTag = fallback.games < 5 ? ', small sample' : '';
  const familyTag = getOpeningFamilyContext(
    color,
    fallback.eco,
    fallback.openingName,
    fallback.games,
    sideTotal,
    stats
  );
  return `- **${colorLabel}:** **${fallback.eco} ${fallback.openingName}** (${fallback.games}/${sideTotal} = ${share}% of ${colorLabel} games, ${fallback.winRatePct}% win rate${sampleTag}${familyTag}).`;
}

export function buildDeterministicDossierPlan(
  input: CompiledDossierInput
): DossierDeterministicPlan {
  const { stats, moveTelemetry, engineLines = [], goal } = input;
  const budgetMinutes = Math.max(60, Math.round((goal?.weeklyHours ?? 5) * 60));
  const alloc = allocateDrillMinutes(budgetMinutes);
  const allowedSanMoves = new Set<string>();
  const allowedPercentages = new Set<number>([
    stats.winRatePct,
    stats.white.winRatePct,
    stats.black.winRatePct,
    stats.clockStats.timeoutLossRatePct,
  ]);

  for (const line of engineLines) {
    allowedPercentages.add(line.colorSharePct);
    allowedPercentages.add(line.winRatePct);
    for (const s of line.playedSans) allowedSanMoves.add(s);
    for (const s of line.enginePvSan) allowedSanMoves.add(s);
  }
  for (const op of stats.topOpenings) {
    const sideTotal = Math.max(1, stats[op.color].games);
    allowedPercentages.add(op.winRatePct);
    allowedPercentages.add(pct(op.games, sideTotal));
    for (const s of op.sampleLineSans ?? []) allowedSanMoves.add(s);
  }

  // Drill 1: Macro Tactical / Piece Safety
  let drill1Title = 'Tactical Pattern Recognition';
  let drill1Objective = `Objective: Complete 5 consecutive blunder-free games (currently ${stats.losses} losses across ${stats.totalGames} games).`;
  let drill1Rationale = `Ground decision-making in ${stats.losses} losses (${stats.terminations.resignation} resignations, ${stats.terminations.checkmate} checkmates) with daily blunder-free calculation.`;
  if (moveTelemetry && moveTelemetry.blunderCounts.hangingPieces >= 3) {
    const { hangingPieces, mateInOne, total, middlegame } = moveTelemetry.blunderCounts;
    const hangingPct = pct(hangingPieces, total);
    const midPct = pct(middlegame, total);
    const perGame = (hangingPieces / Math.max(1, moveTelemetry.gamesScanned)).toFixed(2);
    const targetPerGame = Math.max(0.25, Math.round(Number(perGame) * 45) / 100).toFixed(2);
    allowedPercentages.add(hangingPct);
    allowedPercentages.add(midPct);
    const hangingEx = moveTelemetry.topBlunders.find((b) => b.kind === 'hanging_piece');
    const mateEx = moveTelemetry.topBlunders.find((b) => b.kind === 'mate_in_one');
    if (hangingEx) {
      allowedSanMoves.add(hangingEx.playedMoveSan);
      allowedSanMoves.add(hangingEx.punishmentSan);
    }
    const example = hangingEx
      ? ` Example: move ${hangingEx.moveNumber}: ${hangingEx.playedMoveSan} punished by ${hangingEx.punishmentSan}.`
      : '';
    let mateNote = '';
    if (mateInOne > 0) {
      if (mateEx) {
        allowedSanMoves.add(mateEx.playedMoveSan);
        allowedSanMoves.add(mateEx.punishmentSan);
        mateNote = ` Also allowed ${mateInOne} mate-in-1 (e.g., move ${mateEx.moveNumber}: ${mateEx.playedMoveSan} -> ${mateEx.punishmentSan}).`;
      } else {
        mateNote = ` Also allowed ${mateInOne} mate-in-1.`;
      }
    }
    drill1Title = 'Piece Safety & Hanging-Piece Scan';
    drill1Objective = `Objective: Cut hanging pieces from ${perGame}/game (${hangingPieces}/${total} = ${hangingPct}%) to <= ${targetPerGame}/game (or 5 consecutive clean games).`;
    drill1Rationale = `${hangingPieces}/${total} = ${hangingPct}% of detected blunders are hanging pieces (${middlegame}/${total} = ${midPct}% in the middlegame).${example}${mateNote}`;
  } else if (moveTelemetry && moveTelemetry.blunderCounts.total > 0) {
    const { total, opening, middlegame, endgame } = moveTelemetry.blunderCounts;
    drill1Title = 'Tactical Blunder Elimination';
    drill1Objective = `Objective: Cut recorded tactical blunders from ${total} to <= ${Math.max(1, Math.floor(total / 2))} over your next 10 games.`;
    drill1Rationale = `Eliminate the ${total} recorded tactical blunders (${opening} opening, ${middlegame} middlegame, ${endgame} endgame) via deliberate candidate-move checks.`;
  }

  // Drill 2: King Safety / Clock / Conversion
  let drill2Title = 'Middlegame Conversion & Endgame Stability';
  let drill2Objective = moveTelemetry
    ? `Objective: Hold middlegame losses below 25% over your next 10 games (currently ${moveTelemetry.lossPhases.middlegame} middlegame losses, avg ${moveTelemetry.avgLossMoves} moves).`
    : `Objective: Improve win rate from ${stats.winRatePct}% toward >= ${Math.min(60, stats.winRatePct + 10)}% over your next 10 games.`;
  let drill2Rationale = moveTelemetry
    ? `Loss phase distribution: ${moveTelemetry.lossPhases.opening} opening, ${moveTelemetry.lossPhases.middlegame} middlegame, ${moveTelemetry.lossPhases.endgame} endgame (avg loss ${moveTelemetry.avgLossMoves} moves vs avg win ${moveTelemetry.avgWinMoves} moves).`
    : `Improve late-game conversion across ${stats.totalGames} games (${stats.wins}W / ${stats.draws}D / ${stats.losses}L).`;
  if (
    moveTelemetry &&
    (moveTelemetry.castling.uncastledLosses >= 3 ||
      moveTelemetry.castling.castledWinRatePct - moveTelemetry.castling.uncastledWinRatePct >= 5)
  ) {
    const { castledWinRatePct, uncastledWinRatePct, uncastledLosses } = moveTelemetry.castling;
    allowedPercentages.add(castledWinRatePct);
    allowedPercentages.add(uncastledWinRatePct);
    drill2Title = 'King Safety & Early Castling';
    drill2Objective = `Objective: Castle in >= 80% of your next 10 games (closing the ${castledWinRatePct}% castled vs ${uncastledWinRatePct}% uncastled split, ${uncastledLosses} uncastled losses).`;
    drill2Rationale = `Castled win rate ${castledWinRatePct}% vs uncastled ${uncastledWinRatePct}% (${uncastledLosses} uncastled losses).`;
  } else if (stats.clockStats.lowClockGames >= 3 || stats.clockStats.timeoutLosses >= 2) {
    drill2Title = 'Clock & Time-Management Discipline';
    drill2Objective = `Objective: Cut low-clock (<30s) games to <= 1 in your next 10 games (currently ${stats.clockStats.lowClockGames} low-clock, ${stats.clockStats.timeoutLosses} timeout losses).`;
    drill2Rationale = `${stats.clockStats.lowClockGames} low-clock games (<30s) and ${stats.clockStats.timeoutLosses} timeout losses (${stats.clockStats.timeoutLossRatePct}% timeout loss rate).`;
  }

  // Drill 3: Repertoire Focus (Macro Color Split + Top Verified Opening)
  const colorGap = Math.abs(stats.white.winRatePct - stats.black.winRatePct);
  const weakColor = stats.white.winRatePct <= stats.black.winRatePct ? 'White' : 'Black';
  const weakLine = engineLines.find((l) => l.color === (weakColor === 'White' ? 'white' : 'black'));
  const weakerPct = stats[weakColor === 'White' ? 'white' : 'black'].winRatePct;
  const targetSidePct = Math.min(60, Math.max(50, weakerPct + 10));
  const anchorLabel = weakLine ? `${weakLine.eco} ${weakLine.openingName}` : `your ${weakColor} repertoire`;
  const drill3Title = `Repertoire Focus (${weakColor})`;
  const drill3Objective = `Objective: Lift ${weakColor} win rate from ${weakerPct}% toward >= ${targetSidePct}% + complete 3/3 clean guided reps on ${anchorLabel}.`;
  const drill3Rationale =
    colorGap >= 6 && weakLine
      ? `${weakColor} trails by ${colorGap} percentage points (White ${stats.white.winRatePct}% vs Black ${stats.black.winRatePct}%). Anchor around ${weakLine.eco} ${weakLine.openingName} (${weakLine.games}/${weakLine.sideTotal} = ${weakLine.colorSharePct}% of ${weakColor} games).`
      : weakLine
        ? `Prioritize ${weakLine.eco} ${weakLine.openingName} (${weakLine.games}/${weakLine.sideTotal} = ${weakLine.colorSharePct}% of ${weakColor} games, ${weakLine.winRatePct}% win rate).`
        : `Balance White (${stats.white.winRatePct}%) and Black (${stats.black.winRatePct}%) opening familiarity with structured tabiya review.`;

  const drills: DossierDrillPlanItem[] = [
    { title: drill1Title, objective: drill1Objective, rationale: drill1Rationale, cadence: alloc.c1, weeklyMinutes: alloc.d1 },
    { title: drill2Title, objective: drill2Objective, rationale: drill2Rationale, cadence: alloc.c2, weeklyMinutes: alloc.d2 },
    { title: drill3Title, objective: drill3Objective, rationale: drill3Rationale, cadence: alloc.c3, weeklyMinutes: alloc.d3 },
  ];
  const totalDrillMinutes = alloc.d1 + alloc.d2 + alloc.d3;
  const remainingMinutes = budgetMinutes - totalDrillMinutes;

  const summaryFacts = [
    `Record: ${stats.wins}W / ${stats.draws}D / ${stats.losses}L across ${stats.totalGames} games (${stats.winRatePct}% win rate).`,
    `Color split: White ${stats.white.winRatePct}% (${stats.white.games} games) vs Black ${stats.black.winRatePct}% (${stats.black.games} games).`,
  ];
  const continuity = input.games ? auditChessGameContinuity(input.games) : null;
  if (continuity && !continuity.isContinuous && continuity.summary) {
    summaryFacts.push(`Data continuity caveat: ${continuity.summary}`);
  }
  if (input.games && input.goal) {
    const goalPrediction = computeChessGoalPrediction({ games: input.games, goal: input.goal });
    if (goalPrediction.predictable && goalPrediction.probabilityPct !== null) allowedPercentages.add(goalPrediction.probabilityPct);
    const forecastLine = formatGoalPredictionSummary(goalPrediction);
    if (forecastLine) summaryFacts.push(forecastLine);
  }

  const whiteLine = engineLines.find((l) => l.color === 'white');
  const blackLine = engineLines.find((l) => l.color === 'black');
  const whitePlan = formatOpeningBullet('White', whiteLine, stats);
  const blackPlan = formatOpeningBullet('Black', blackLine, stats);

  const checklist = [
    {
      title: 'Threat Check',
      prompt: "Before moving, ask: What did my opponent's last move just attack or threaten?",
    },
    {
      title: 'Piece Safety Check',
      prompt: 'Before releasing a piece, ask: Does this move leave any piece undefended or drop a key defender?',
    },
    stats.clockStats.lowClockGames >= 3
      ? {
          title: 'Clock Check',
          prompt: 'Before deep calculation, check the clock: save time for tactical endgames and avoid <30s scrambles.',
        }
      : {
          title: 'King Safety Check',
          prompt: 'Am I castled? If not, prioritize king safety before launching flank attacks.',
        },
  ];

  return {
    summaryFacts,
    drills,
    totalDrillMinutes,
    remainingMinutes,
    budgetMinutes,
    whitePlan,
    blackPlan,
    checklist,
    allowedSanMoves,
    allowedPercentages,
  };
}

export function buildDossierProseMessages(
  plan: DossierDeterministicPlan,
  input: CompiledDossierInput
): LocalChatMessage[] {
  const goalLabel = getChessGoalFocusLabel(input.goal?.focus ?? 'climb-rating');
  const customNote = input.goal?.customNote?.trim() || 'none';
  const system =
    'You are a concise chess coach writing ONLY narrative tone and execution tips. Return strict JSON: {"executiveTone":"...","drillTips":["...","...","..."]}. Rules: 1-2 sentences for executiveTone; 1 short tip per drill. Use plain, direct chess English ("king", never "monarch") and avoid tautologies or redundant wording. NEVER write chess moves, ECO codes, or percentages.';
  const user = [
    `Goal: ${goalLabel}. Note: ${customNote}.`,
    `Facts: ${plan.summaryFacts.join(' ')}`,
    `Drills: ${plan.drills.map((d, i) => `${i + 1}. ${d.title}`).join(' | ')}`,
    'Output JSON only.',
  ].join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

export function validateLlmProseSlot(
  raw: string | undefined,
  allowedMoves: ReadonlySet<string>,
  allowedPercentages: ReadonlySet<number>,
  fallback: string
): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 260) return fallback;
  if (POST_MOVE_REGEX.test(trimmed)) return fallback;

  for (const match of trimmed.matchAll(PCT_REGEX)) {
    const val = Math.round(Number.parseFloat(match[1]));
    if (!Number.isFinite(val) || !allowedPercentages.has(val)) return fallback;
  }

  for (const match of trimmed.matchAll(SAN_TOKEN_REGEX)) {
    const token = match[0].replace(/^\d+\.\s*(?:\.\.\.)?/, '');
    if (!allowedMoves.has(token) && !allowedMoves.has(match[0])) return fallback;
  }

  return trimmed;
}

export function parseProseSlotsJson(rawText: string): DossierProseSlots {
  if (!rawText || typeof rawText !== 'string') return {};
  const cleaned = rawText
    .replace(/```json\s*/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) return {};
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as {
      executiveTone?: unknown;
      drillTips?: unknown;
    };
    const executiveTone = typeof parsed.executiveTone === 'string' ? parsed.executiveTone : undefined;
    const drillTips = Array.isArray(parsed.drillTips)
      ? parsed.drillTips.filter((t): t is string => typeof t === 'string')
      : undefined;
    return { executiveTone, drillTips };
  } catch {
    return {};
  }
}

export function compileValidatedDossierMarkdown(
  plan: DossierDeterministicPlan,
  rawLlmText?: string | null
): string {
  const slots = rawLlmText ? parseProseSlotsJson(rawLlmText) : {};
  const defaultTone =
    'Focus on eliminating high-frequency blunders first, stabilizing king safety, and reinforcing your most-played opening tabiyas.';
  const executiveTone = validateLlmProseSlot(
    slots.executiveTone,
    plan.allowedSanMoves,
    plan.allowedPercentages,
    defaultTone
  );

  const drillLines = plan.drills.map((d, i) => {
    const defaultTip =
      i === 2
        ? 'Focus on the verified opening line above and review typical replies before playing your move.'
        : 'Scan opponent threats before playing your move and log any recurring error.';
    const tip = validateLlmProseSlot(
      slots.drillTips?.[i],
      plan.allowedSanMoves,
      plan.allowedPercentages,
      defaultTip
    );
    return `${i + 1}. **${d.title}** — ${d.objective} Pace ceiling: up to ${d.cadence} (retires early once met). *Tip: ${tip}*`;
  });

  const checklistLines = plan.checklist.map((item) => `- **${item.title}:** ${item.prompt}`);

  return [
    '### Executive Diagnosis',
    executiveTone,
    '',
    ...plan.summaryFacts.map((f) => `- ${f}`),
    '',
    '### 3 Priority Training Drills',
    ...drillLines,
    '',
    `*Weekly total: ${formatHoursMinutes(plan.totalDrillMinutes)} drills + ${formatHoursMinutes(plan.remainingMinutes)} play/review/rest = ${formatHoursMinutes(plan.budgetMinutes)}.*`,
    '',
    '### Opening & Repertoire Plan',
    plan.whitePlan,
    plan.blackPlan,
    '',
    '### In-Game Checklist',
    ...checklistLines,
  ].join('\n');
}
