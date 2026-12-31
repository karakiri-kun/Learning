/**
 * Telemetry-driven targeted concept puzzle recommender.
 * Maps diagnosed learner weaknesses to clean, verified tactical concept drills.
 */

import { CHESS_CONCEPT_PUZZLES } from '../../data/chess/chessConceptPuzzles.ts';
import type { CompactFsrsCard } from '../../types/fsrs.ts';
import { computeChessMoveTelemetry } from './chessMoveTelemetry.ts';
import { computeChessStats } from './chessStatsEngine.ts';
import type {
  ChessBlunderPuzzle,
  ChessConceptTheme,
  ChessGameRecord,
} from './chessTypes.ts';

function createDueNowFsrsCard(nowMs: number): CompactFsrsCard {
  return {
    s: 1,
    d: 5,
    due: nowMs,
    last: nowMs,
    r: 0,
    l: 0,
    st: 0,
  };
}

interface ThemeScore {
  readonly theme: ChessConceptTheme;
  readonly score: number;
  readonly whyForYou: string;
}

const COLD_START_WHY = 'Foundational tactical pattern — import games to tailor to your leaks';

export function buildTargetedConceptPuzzles(params: {
  games: readonly ChessGameRecord[];
  existingIds?: ReadonlySet<string>;
  nowMs?: number;
  limit?: number;
}): ChessBlunderPuzzle[] {
  const { games, existingIds = new Set<string>(), nowMs = Date.now(), limit = 9 } = params;

  const scores = new Map<ChessConceptTheme, ThemeScore>();

  if (games.length === 0) {
    const order: ChessConceptTheme[] = [
      'hanging-piece',
      'mate-in-one',
      'back-rank',
      'fork',
      'pin-skewer',
      'king-safety',
      'opening-tactic',
    ];
    order.forEach((theme, idx) => {
      scores.set(theme, {
        theme,
        score: order.length - idx,
        whyForYou: COLD_START_WHY,
      });
    });
  } else {
    const telemetry = computeChessMoveTelemetry(games);
    const stats = computeChessStats(games);
    const totalBlunders = Math.max(1, telemetry.blunderCounts.total);
    const hanging = telemetry.blunderCounts.hangingPieces;
    const hangingPct = Math.round((hanging / totalBlunders) * 100);
    const mateInOne = telemetry.blunderCounts.mateInOne;

    const hangingWhy =
      hanging > 0
        ? `Matched to your ${hanging}/${telemetry.blunderCounts.total} hanging-piece blunders (${hangingPct}%)`
        : 'Core board-vision drill to prevent undefended pieces';

    scores.set('hanging-piece', { theme: 'hanging-piece', score: 10 + hanging * 6, whyForYou: hangingWhy });
    scores.set('fork', { theme: 'fork', score: 8 + hanging * 3, whyForYou: hangingWhy });
    scores.set('pin-skewer', { theme: 'pin-skewer', score: 7 + hanging * 2, whyForYou: hangingWhy });

    const mateWhy =
      mateInOne > 0
        ? `Matched to your ${mateInOne} missed mate-in-1 threat${mateInOne === 1 ? '' : 's'}`
        : 'Essential checkmate pattern recognition drill';

    scores.set('mate-in-one', { theme: 'mate-in-one', score: 9 + mateInOne * 8, whyForYou: mateWhy });
    scores.set('back-rank', { theme: 'back-rank', score: 6 + mateInOne * 5, whyForYou: mateWhy });

    const { uncastledLosses, castledWinRatePct, uncastledWinRatePct } = telemetry.castling;
    const kingBoost =
      (uncastledLosses > 0 ? uncastledLosses * 4 : 0) +
      (castledWinRatePct > uncastledWinRatePct ? 5 : 0);
    const kingWhy =
      uncastledLosses > 0 || castledWinRatePct > uncastledWinRatePct
        ? `Matched to your ${uncastledLosses} uncastled loss${uncastledLosses === 1 ? '' : 'es'} (castled ${castledWinRatePct}% vs uncastled ${uncastledWinRatePct}%)`
        : 'Core king-safety habit: castle early and guard the back rank';

    scores.set('king-safety', { theme: 'king-safety', score: 5 + kingBoost, whyForYou: kingWhy });

    const weakestOpening = stats.topOpenings
      .filter((o) => o.winRatePct < 55 || /sicilian|dragon|qga|g6|modern/i.test(o.openingName))
      .sort((a, b) => a.winRatePct - b.winRatePct)[0];

    const openingWhy = weakestOpening
      ? `Matched to your ${weakestOpening.eco} ${weakestOpening.openingName} games`
      : 'Core opening tactical motif drill';

    scores.set('opening-tactic', {
      theme: 'opening-tactic',
      score: 4 + (weakestOpening ? 7 : 0),
      whyForYou: openingWhy,
    });
  }

  const rankedThemes = Array.from(scores.values()).sort((a, b) => b.score - a.score);

  const selected: ChessBlunderPuzzle[] = [];
  for (const themeEntry of rankedThemes) {
    if (selected.length >= limit) break;
    const templates = CHESS_CONCEPT_PUZZLES.filter(
      (t) => t.theme === themeEntry.theme && !existingIds.has(t.id)
    );
    for (const template of templates) {
      if (selected.length >= limit) break;
      selected.push({
        id: template.id,
        gameId: `concept:${template.theme}`,
        fen: template.fen,
        sideToMove: template.sideToMove,
        bestMoveUci: template.bestMoveUci,
        bestMoveSan: template.bestMoveSan,
        playedMoveSan: template.conceptTitle,
        pv: [...template.pv],
        evalBeforeCp: template.evalBeforeCp,
        evalAfterCp: template.sideToMove === 'w' ? template.evalBeforeCp - 300 : template.evalBeforeCp + 300,
        winDropPct: 25,
        openingName: template.conceptTitle,
        createdAt: nowMs,
        fsrs: createDueNowFsrsCard(nowMs),
        source: 'concept',
        conceptKey: template.theme,
        conceptTitle: template.conceptTitle,
        whyForYou: themeEntry.whyForYou,
        conceptTip: template.conceptTip,
      });
    }
  }

  return selected;
}
