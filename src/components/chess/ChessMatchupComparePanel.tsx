import { ArrowLeftRight, Info } from 'lucide-react';
import { memo, useCallback, useMemo, useState } from 'react';
import {
  buildMatchupCoachingMessages,
  predictChessMatchup,
} from '../../utils/chess/chessMatchupPredictor';
import { resolveComparativeTone } from '../../utils/chess/chessStatsEngine';
import { capitalizeLabel } from '../../utils/chess/chessStratumHonesty';
import type { ChessGameRecord } from '../../utils/chess/chessTypes';
import { Button } from '../ui/Button';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ChessCoachCard } from './ChessCoachCard';

export interface ChessMatchupComparePanelProps {
  allGames: readonly ChessGameRecord[];
  distinctPlayers: readonly string[];
  primaryPlayer?: string | null;
}

export const ChessMatchupComparePanel = memo(function ChessMatchupComparePanel({
  allGames,
  distinctPlayers,
  primaryPlayer = null,
}: ChessMatchupComparePanelProps) {
  const defaultA = useMemo(() => {
    if (primaryPlayer) {
      const match = distinctPlayers.find(
        (p) => p.toLowerCase() === primaryPlayer.toLowerCase()
      );
      if (match) return match;
    }
    return distinctPlayers[0] ?? '';
  }, [distinctPlayers, primaryPlayer]);

  const [selectedA, setSelectedA] = useState<string>(defaultA);
  const [selectedB, setSelectedB] = useState<string>('');
  const [timeClass, setTimeClass] = useState<string | null>(null);

  const playerA = useMemo(() => {
    if (selectedA && distinctPlayers.includes(selectedA)) return selectedA;
    return defaultA;
  }, [selectedA, distinctPlayers, defaultA]);

  const playerB = useMemo(() => {
    if (selectedB && selectedB !== playerA && distinctPlayers.includes(selectedB)) {
      return selectedB;
    }
    return distinctPlayers.find((p) => p !== playerA) ?? '';
  }, [selectedB, playerA, distinctPlayers]);

  const availableTimeClasses = useMemo(() => {
    const aKey = playerA.toLowerCase();
    const bKey = playerB.toLowerCase();
    const set = new Set<string>();
    for (const g of allGames) {
      const tracked = (g.userColor === 'white' ? g.whiteName : g.blackName)
        .trim()
        .toLowerCase();
      if (tracked !== aKey && tracked !== bKey) continue;
      if (g.timeClass && g.timeClass.trim()) {
        set.add(g.timeClass.trim().toLowerCase());
      }
    }
    return Array.from(set).sort();
  }, [allGames, playerA, playerB]);

  const effectiveTimeClass =
    timeClass && availableTimeClasses.includes(timeClass) ? timeClass : null;

  const prediction = useMemo(() => {
    if (!playerA || !playerB || playerA === playerB) return null;
    return predictChessMatchup(allGames, playerA, playerB, {
      timeClass: effectiveTimeClass,
    });
  }, [allGames, playerA, playerB, effectiveTimeClass]);

  const handleSwap = useCallback(() => {
    setSelectedA(playerB);
    setSelectedB(playerA);
  }, [playerA, playerB]);

  const getCoachMessages = useCallback(
    () => (prediction ? buildMatchupCoachingMessages(prediction) : []),
    [prediction]
  );

  if (distinctPlayers.length < 2) {
    return (
      <SurfaceCard className="p-6 text-center space-y-1.5">
        <h3 className="text-sm font-semibold text-ink-primary">
          Need at least two players to compare
        </h3>
        <p className="text-xs text-ink-muted leading-relaxed">
          Sync a second Chess.com or Lichess account (or import games for another player) in{' '}
          <span className="text-ink-secondary font-medium">Import &amp; Games</span> to unlock
          side-by-side matchup predictions.
        </p>
      </SurfaceCard>
    );
  }

  if (!prediction) return null;

  const { profileA, profileB, symmetric, aAsWhite, bAsWhite, h2h, openingClashes } =
    prediction;

  const zeroA = profileA.stats.totalGames === 0;
  const zeroB = profileB.stats.totalGames === 0;
  const stratumLabel = effectiveTimeClass
    ? effectiveTimeClass[0].toUpperCase() + effectiveTimeClass.slice(1)
    : 'All';
  const countByTimeClass = new Map(
    prediction.stratumCounts.map((s) => [s.timeClass, s])
  );

  const rowTones = (
    hasA: boolean,
    hasB: boolean,
    valA: number,
    valB: number,
    polarity: 'higher-is-better' | 'lower-is-better' | 'neutral'
  ) => {
    if (!hasA || !hasB) {
      return {
        toneA: hasA ? 'text-ink-primary' : 'text-ink-muted',
        toneB: hasB ? 'text-ink-primary' : 'text-ink-muted',
      };
    }
    return resolveComparativeTone(valA, valB, polarity);
  };

  const hasWhiteA = !zeroA && profileA.stats.white.games > 0;
  const hasWhiteB = !zeroB && profileB.stats.white.games > 0;
  const hasBlackA = !zeroA && profileA.stats.black.games > 0;
  const hasBlackB = !zeroB && profileB.stats.black.games > 0;

  const comparisonRows = [
    {
      label: 'Effective Rating',
      valA: zeroA
        ? '—'
        : `${profileA.effectiveRating}${profileA.hasRatings ? ` ±${profileA.ratingSigma}` : ' (est)'}`,
      valB: zeroB
        ? '—'
        : `${profileB.effectiveRating}${profileB.hasRatings ? ` ±${profileB.ratingSigma}` : ' (est)'}`,
      ...rowTones(
        !zeroA,
        !zeroB,
        profileA.effectiveRating,
        profileB.effectiveRating,
        profileA.hasRatings && profileB.hasRatings ? 'higher-is-better' : 'neutral'
      ),
    },
    { label: 'Games', valA: String(profileA.stats.totalGames), valB: String(profileB.stats.totalGames), ...resolveComparativeTone(profileA.stats.totalGames, profileB.stats.totalGames, 'neutral') },
    { label: 'Win Rate', valA: zeroA ? '—' : `${profileA.stats.winRatePct}%`, valB: zeroB ? '—' : `${profileB.stats.winRatePct}%`, ...rowTones(!zeroA, !zeroB, profileA.stats.winRatePct, profileB.stats.winRatePct, 'higher-is-better') },
    { label: 'White Win %', valA: hasWhiteA ? `${profileA.stats.white.winRatePct}%` : '—', valB: hasWhiteB ? `${profileB.stats.white.winRatePct}%` : '—', ...rowTones(hasWhiteA, hasWhiteB, profileA.stats.white.winRatePct, profileB.stats.white.winRatePct, 'higher-is-better') },
    {
      label: 'Black Win %',
      valA: hasBlackA ? `${profileA.stats.black.winRatePct}%` : '—',
      valB: hasBlackB ? `${profileB.stats.black.winRatePct}%` : '—',
      ...rowTones(
        hasBlackA,
        hasBlackB,
        profileA.stats.black.winRatePct,
        profileB.stats.black.winRatePct,
        'higher-is-better'
      ),
    },
    {
      label: 'Timeout Loss %',
      valA: zeroA ? '—' : `${profileA.stats.clockStats.timeoutLossRatePct}%`,
      valB: zeroB ? '—' : `${profileB.stats.clockStats.timeoutLossRatePct}%`,
      ...rowTones(
        !zeroA,
        !zeroB,
        profileA.stats.clockStats.timeoutLossRatePct,
        profileB.stats.clockStats.timeoutLossRatePct,
        'lower-is-better'
      ),
    },
    {
      label: 'Low-Clock Games',
      valA: zeroA ? '—' : String(profileA.stats.clockStats.lowClockGames),
      valB: zeroB ? '—' : String(profileB.stats.clockStats.lowClockGames),
      ...rowTones(
        !zeroA,
        !zeroB,
        profileA.stats.clockStats.lowClockGames,
        profileB.stats.clockStats.lowClockGames,
        'lower-is-better'
      ),
    },
    {
      label: 'Avg Moves',
      valA: zeroA ? '—' : String(profileA.avgMoveCount),
      valB: zeroB ? '—' : String(profileB.avgMoveCount),
      ...rowTones(!zeroA, !zeroB, profileA.avgMoveCount, profileB.avgMoveCount, 'neutral'),
    },
  ];

  return (
    <div className="space-y-4">
      <SurfaceCard className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="matchup-player-a">
            Player A
          </label>
          <select
            id="matchup-player-a"
            value={playerA}
            onChange={(e) => setSelectedA(e.target.value)}
            className="flex-1 min-w-[140px] rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-xs font-medium text-ink-primary"
          >
            {distinctPlayers.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleSwap}
            aria-label="Swap players"
            className="shrink-0"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Swap</span>
          </Button>

          <label className="sr-only" htmlFor="matchup-player-b">
            Player B
          </label>
          <select
            id="matchup-player-b"
            value={playerB}
            onChange={(e) => setSelectedB(e.target.value)}
            className="flex-1 min-w-[140px] rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-xs font-medium text-ink-primary"
          >
            {distinctPlayers.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {availableTimeClasses.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTimeClass(null)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                effectiveTimeClass === null
                  ? 'bg-surface-elevated text-ink-primary'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              All
            </button>
            {availableTimeClasses.map((tc) => {
              const counts = countByTimeClass.get(tc);
              return (
                <button
                  key={tc}
                  type="button"
                  onClick={() => setTimeClass(tc)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    effectiveTimeClass === tc
                      ? 'bg-surface-elevated text-ink-primary'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {capitalizeLabel(tc)}{counts ? ` (${counts.countA} vs ${counts.countB})` : ''}
                </button>
              );
            })}
          </div>
        )}
      </SurfaceCard>

      {prediction.confoundedStrataWarning && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-lg border border-subtle bg-surface-panel/50 text-xs text-tone-warn">
          <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-tone-warn" aria-hidden="true" />
          <span>{prediction.confoundedStrataWarning}</span>
        </div>
      )}

      {prediction.crossPlatformWarning && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-lg border border-subtle bg-surface-panel/50 text-xs text-ink-secondary">
          <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-tone-warn" aria-hidden="true" />
          <span>{prediction.crossPlatformWarning}</span>
        </div>
      )}

      {!prediction.predictable ? (
        <SurfaceCard className="p-5 text-center space-y-2.5">
          <h3 className="text-sm font-semibold text-ink-primary">
            Insufficient Data in {stratumLabel}
          </h3>
          <p className="text-xs text-ink-muted leading-relaxed">
            {prediction.unpredictableReason}
          </p>
          {effectiveTimeClass !== null && (
            <div>
              <Button variant="ghost" size="sm" onClick={() => setTimeClass(null)}>
                Switch back to All
              </Button>
            </div>
          )}
        </SurfaceCard>
      ) : (
        <SurfaceCard className="p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Predicted Match Outcome
          </h3>
          <span className="font-mono text-[11px] tabular-nums text-ink-muted">
            95% CI ±{prediction.uncertaintyMarginPct}%
          </span>
        </div>

        <div className="space-y-2">
          <div className="h-3 w-full rounded-full overflow-hidden flex bg-surface-elevated">
            <div
              className="h-full bg-tone-ok transition-all"
              style={{ width: `${symmetric.winA}%` }}
              title={`${playerA} win: ${symmetric.winA}%`}
            />
            <div
              className="h-full bg-ink-muted/50 transition-all"
              style={{ width: `${symmetric.draw}%` }}
              title={`Draw: ${symmetric.draw}%`}
            />
            <div
              className="h-full bg-tone-warn transition-all"
              style={{ width: `${symmetric.winB}%` }}
              title={`${playerB} win: ${symmetric.winB}%`}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono tabular-nums text-tone-ok font-medium">
              {playerA} {symmetric.winA}%
            </span>
            <span className="font-mono tabular-nums text-ink-muted">
              Draw {symmetric.draw}%
            </span>
            <span className="font-mono tabular-nums text-tone-warn font-medium">
              {playerB} {symmetric.winB}%
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-subtle text-xs">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ink-muted">
              10-Game Projection
            </div>
            <div className="font-mono text-sm font-semibold tabular-nums text-ink-primary mt-0.5">
              {prediction.expectedScoreOutOf10.a.toFixed(1)} –{' '}
              {prediction.expectedScoreOutOf10.b.toFixed(1)}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ink-muted">
              {playerA} as White
            </div>
            <div className="font-mono tabular-nums text-ink-secondary mt-0.5">
              {aAsWhite.winA}% W · {aAsWhite.draw}% D · {aAsWhite.winB}% L
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ink-muted">
              {playerB} as White
            </div>
            <div className="font-mono tabular-nums text-ink-secondary mt-0.5">
              {bAsWhite.winB}% W · {bAsWhite.draw}% D · {bAsWhite.winA}% L
            </div>
          </div>
        </div>

        {h2h.games > 0 && (
          <div className="pt-2 border-t border-subtle flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-ink-muted">Direct Head-to-Head ({h2h.games} games)</span>
            <span className="font-mono tabular-nums text-ink-primary">
              {playerA} {h2h.winsA}W · {h2h.draws}D · {h2h.winsB}L {playerB} ({h2h.scorePctA}%)
            </span>
          </div>
        )}
        </SurfaceCard>
      )}

      {prediction.predictable && (
        <ChessCoachCard
          title="Gemma Scouting Report"
          actionLabel="Build Match Plan"
          getMessages={getCoachMessages}
          presentation="modal"
          downloadFileName="chess-matchup-scouting-report.md"
          documentMeta={[
            { label: 'Matchup', value: `${playerA} vs ${playerB}` },
            { label: 'Time Control', value: stratumLabel },
            { label: 'Predicted Edge', value: `${playerA} ${symmetric.winA}% / ${playerB} ${symmetric.winB}%` },
          ]}
          resetKey={`${playerA}:${playerB}:${effectiveTimeClass ?? 'all'}:${profileA.stats.totalGames}:${profileB.stats.totalGames}`}
        />
      )}

      <SurfaceCard className="overflow-x-auto" data-table-kind="comparative">
        <div className="border-b border-subtle px-4 py-2.5 grid grid-cols-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          <span className="truncate text-ink-primary">{playerA}</span>
          <span className="text-center">Metric</span>
          <span className="text-right truncate text-ink-primary">{playerB}</span>
        </div>
        <div className="divide-y divide-subtle">
          {comparisonRows.map((row) => (
            <div key={row.label} className="px-4 py-2 grid grid-cols-3 items-center text-xs">
              <span className={`font-mono tabular-nums font-medium ${row.toneA}`}>
                {row.valA}
              </span>
              <span className="text-center text-ink-muted">{row.label}</span>
              <span className={`text-right font-mono tabular-nums font-medium ${row.toneB}`}>
                {row.valB}
              </span>
            </div>
          ))}
        </div>
      </SurfaceCard>

      {openingClashes.length > 0 && (
        <SurfaceCard className="overflow-hidden">
          <div className="border-b border-subtle px-4 py-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Opening Clashes
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-subtle text-ink-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">Opening</th>
                  <th className="px-3 py-2 font-medium">Side Matchup</th>
                  <th className="px-3 py-2 font-medium text-right">{playerA}</th>
                  <th className="px-4 py-2 font-medium text-right">{playerB}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {openingClashes.map((clash) => (
                  <tr key={clash.key} className="hover:bg-surface-elevated/40">
                    <td className="px-4 py-2 text-ink-primary">
                      <span className="font-mono text-ink-muted mr-1.5">{clash.eco}</span>
                      <span>{clash.openingName}</span>
                    </td>
                    <td className="px-3 py-2 text-ink-secondary whitespace-nowrap">
                      {clash.sideMatchup === 'a-white-vs-b-black'
                        ? `${playerA} W vs ${playerB} B`
                        : `${playerB} W vs ${playerA} B`}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-ink-primary">
                      {clash.winRateA}% ({clash.gamesA}g)
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-ink-primary">
                      {clash.winRateB}% ({clash.gamesB}g)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
      )}
    </div>
  );
});
