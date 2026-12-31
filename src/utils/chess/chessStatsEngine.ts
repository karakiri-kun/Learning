import { resolveChessGameOpeningName } from './chessPgnParser.ts';
import type {
  ChessAggregateStats,
  ChessColorSplit,
  ChessGameRecord,
  ChessOpeningStat,
  ChessTerminationKind,
} from './chessTypes.ts';

export type MetricPolarity = 'higher-is-better' | 'lower-is-better';
export type ComparativeMetricPolarity = 'higher-is-better' | 'lower-is-better' | 'neutral';

export function resolveMetricToneClass(
  valuePct: number,
  polarity: MetricPolarity
): string {
  if (polarity === 'higher-is-better') {
    if (valuePct >= 55) return 'text-tone-ok';
    if (valuePct >= 40) return 'text-ink-primary';
    return 'text-tone-warn';
  }
  if (valuePct <= 5) return 'text-tone-ok';
  if (valuePct < 20) return 'text-tone-warn';
  return 'text-tone-error';
}

export function resolveComparativeTone(
  valueA: number,
  valueB: number,
  polarity: ComparativeMetricPolarity
): { toneA: string; toneB: string } {
  if (
    polarity === 'neutral' ||
    !Number.isFinite(valueA) ||
    !Number.isFinite(valueB) ||
    valueA === valueB
  ) {
    return { toneA: 'text-ink-primary', toneB: 'text-ink-primary' };
  }
  const aLeads = polarity === 'higher-is-better' ? valueA > valueB : valueA < valueB;
  return aLeads
    ? { toneA: 'text-tone-ok', toneB: 'text-ink-primary' }
    : { toneA: 'text-ink-primary', toneB: 'text-tone-ok' };
}

function toPct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function emptySplit(): ChessColorSplit {
  return { games: 0, wins: 0, draws: 0, losses: 0, winRatePct: 0 };
}

function getTrackedPlayerName(game: ChessGameRecord): string {
  const raw = game.userColor === 'white' ? game.whiteName : game.blackName;
  return raw.trim();
}

export function extractDistinctChessPlayers(
  games: readonly ChessGameRecord[]
): string[] {
  const byKey = new Map<string, { display: string; count: number }>();
  for (const game of games) {
    const name = getTrackedPlayerName(game);
    if (!name) continue;
    const key = name.toLowerCase();
    const existing = byKey.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      byKey.set(key, { display: name, count: 1 });
    }
  }
  return Array.from(byKey.values())
    .sort((a, b) => b.count - a.count || a.display.localeCompare(b.display))
    .map((entry) => entry.display);
}

export function filterGamesByPlayer(
  games: readonly ChessGameRecord[],
  player: string | null
): ChessGameRecord[] {
  if (!player) return [...games];
  const target = player.trim().toLowerCase();
  if (!target) return [...games];
  return games.filter((game) => getTrackedPlayerName(game).toLowerCase() === target);
}

export function resolveDefaultChessPlayerFilter(
  players: readonly string[],
  primaryPlayer: string | null | undefined
): string | null {
  if (!primaryPlayer) return null;
  const target = primaryPlayer.trim().toLowerCase();
  if (!target) return null;
  return players.find((p) => p.toLowerCase() === target) ?? null;
}

function selectRepresentativeOpeningLine(
  prefixes: readonly (readonly string[])[]
): readonly string[] | undefined {
  if (prefixes.length === 0) return undefined;
  const first = prefixes[0];
  let commonLen = first.length;
  for (let i = 1; i < prefixes.length; i += 1) {
    const line = prefixes[i];
    const limit = Math.min(commonLen, line.length);
    let matched = 0;
    while (matched < limit && line[matched] === first[matched]) matched += 1;
    commonLen = matched;
    if (commonLen === 0) break;
  }
  if (commonLen >= 4) {
    return first.slice(0, commonLen);
  }
  const counts = new Map<string, { line: readonly string[]; count: number }>();
  for (const line of prefixes) {
    const key = line.join(' ');
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, { line, count: 1 });
    }
  }
  let best: { line: readonly string[]; count: number } | null = null;
  for (const entry of counts.values()) {
    if (!best || entry.count > best.count) {
      best = entry;
    }
  }
  return best ? best.line.slice(0, 8) : first.slice(0, 8);
}

export function computeChessStats(
  games: readonly ChessGameRecord[]
): ChessAggregateStats {
  let wins = 0;
  let draws = 0;
  let losses = 0;
  const white = emptySplit();
  const black = emptySplit();

  const terminations: Record<ChessTerminationKind, number> = {
    checkmate: 0,
    resignation: 0,
    timeout: 0,
    draw: 0,
    other: 0,
  };

  let gamesWithClock = 0;
  let timeoutLosses = 0;
  let lowClockGames = 0;

  const openingMap = new Map<string, ChessOpeningStat>();
  const openingPrefixes = new Map<string, string[][]>();

  for (const game of games) {
    if (game.result === 'win') wins += 1;
    else if (game.result === 'draw') draws += 1;
    else losses += 1;

    const split = game.userColor === 'white' ? white : black;
    split.games += 1;
    if (game.result === 'win') split.wins += 1;
    else if (game.result === 'draw') split.draws += 1;
    else split.losses += 1;

    terminations[game.terminationKind] = (terminations[game.terminationKind] ?? 0) + 1;

    if (game.clocksSec.length > 0) {
      gamesWithClock += 1;
      if (game.lowClockHit) lowClockGames += 1;
    }
    if (game.terminationKind === 'timeout' && game.result === 'loss') {
      timeoutLosses += 1;
    }

    const openingName = resolveChessGameOpeningName(game);
    const key = `${game.userColor}|${game.eco}|${openingName}`;
    let entry = openingMap.get(key);
    if (!entry) {
      entry = {
        key,
        eco: game.eco,
        openingName,
        color: game.userColor,
        games: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        winRatePct: 0,
      };
      openingMap.set(key, entry);
      openingPrefixes.set(key, []);
    }
    if (game.sans.length > 0) {
      openingPrefixes.get(key)?.push(game.sans.slice(0, 8));
    }
    entry.games += 1;
    if (game.result === 'win') entry.wins += 1;
    else if (game.result === 'draw') entry.draws += 1;
    else entry.losses += 1;
  }

  const totalGames = games.length;
  white.winRatePct = toPct(white.wins, white.games);
  black.winRatePct = toPct(black.wins, black.games);

  const topOpenings = Array.from(openingMap.values())
    .map((entry) => {
      const prefixes = openingPrefixes.get(entry.key) ?? [];
      const sampleLineSans = selectRepresentativeOpeningLine(prefixes);
      return {
        ...entry,
        winRatePct: toPct(entry.wins, entry.games),
        ...(sampleLineSans ? { sampleLineSans } : {}),
      };
    })
    .sort((a, b) => b.games - a.games || b.winRatePct - a.winRatePct)
    .slice(0, 12);

  return {
    totalGames,
    wins,
    draws,
    losses,
    winRatePct: toPct(wins, totalGames),
    white,
    black,
    topOpenings,
    terminations,
    clockStats: {
      gamesWithClock,
      timeoutLosses,
      timeoutLossRatePct: toPct(timeoutLosses, losses),
      lowClockGames,
    },
  };
}
