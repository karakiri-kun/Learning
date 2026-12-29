import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { buildProfileCoachingMessages } from '../../utils/chess/chessCoachClient';
import {
  getChessGoalFocusLabel,
  loadChessTrainingGoal,
  saveChessTrainingGoal,
  type ChessTrainingGoal,
} from '../../utils/chess/chessGoals';
import { resolveMetricToneClass } from '../../utils/chess/chessStatsEngine';
import type {
  ChessAggregateStats,
  ChessBlunderPuzzle,
  ChessGameRecord,
} from '../../utils/chess/chessTypes';
import {
  buildWorkbenchUrl,
  parseWorkbenchUrl,
  syncBrowserUrl,
  type RoutableChessAnalyticsSubTab,
} from '../../utils/urlRouter';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ChessCoachCard } from './ChessCoachCard';
import { ChessGoalConfigurator } from './ChessGoalConfigurator';
import { ChessMatchupComparePanel } from './ChessMatchupComparePanel';

export interface ChessAnalyticsPanelProps {
  stats: ChessAggregateStats;
  puzzles?: readonly ChessBlunderPuzzle[];
  allGames?: readonly ChessGameRecord[];
  distinctPlayers?: readonly string[];
  primaryPlayer?: string | null;
}

export const ChessAnalyticsPanel = memo(function ChessAnalyticsPanel({
  stats,
  puzzles = [],
  allGames = [],
  distinctPlayers = [],
  primaryPlayer = null,
}: ChessAnalyticsPanelProps) {
  const [view, setView] = useState<RoutableChessAnalyticsSubTab>(() =>
    typeof window === 'undefined'
      ? 'profile'
      : parseWorkbenchUrl(window.location.pathname, window.location.search).chessSubTab ?? 'profile'
  );
  useEffect(() => {
    syncBrowserUrl(
      buildWorkbenchUrl({
        labId: 'chess-workbench',
        chessTab: 'analytics',
        chessSubTab: view,
      }),
      'replace'
    );
  }, [view]);
  const [goal, setGoal] = useState<ChessTrainingGoal>(() => loadChessTrainingGoal());
  const handleGoalChange = useCallback((next: ChessTrainingGoal) => {
    setGoal(saveChessTrainingGoal(next));
  }, []);
  const getCoachMessages = useCallback(
    () => buildProfileCoachingMessages(stats, puzzles, goal),
    [stats, puzzles, goal]
  );
  const dossierMeta = useMemo(() => {
    const items = [
      { label: 'Player', value: primaryPlayer ?? 'Active Player' },
      { label: 'Goal', value: getChessGoalFocusLabel(goal.focus) },
      { label: 'Weekly Budget', value: `${goal.weeklyHours}h/wk` },
      { label: 'Games Analyzed', value: String(stats.totalGames) },
      { label: 'Win Rate', value: `${stats.winRatePct}%` },
    ];
    if (goal.targetRating !== null) {
      items.splice(2, 0, { label: 'Target Rating', value: String(goal.targetRating) });
    }
    return items;
  }, [primaryPlayer, goal, stats.totalGames, stats.winRatePct]);

  const switcher = (
    <div
      className="inline-flex items-center gap-1 rounded-lg border border-subtle bg-surface-panel/60 p-1"
      role="tablist"
      aria-label="Analytics view"
    >
      <button
        type="button"
        role="tab"
        aria-selected={view === 'profile'}
        onClick={() => setView('profile')}
        className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
          view === 'profile'
            ? 'bg-surface-elevated text-ink-primary'
            : 'text-ink-muted hover:text-ink-primary'
        }`}
      >
        Player Profile
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={view === 'compare'}
        onClick={() => setView('compare')}
        className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
          view === 'compare'
            ? 'bg-surface-elevated text-ink-primary'
            : 'text-ink-muted hover:text-ink-primary'
        }`}
      >
        Compare &amp; Predict
      </button>
    </div>
  );

  if (view === 'compare') {
    return (
      <div className="space-y-4">
        {switcher}
        <ChessMatchupComparePanel
          allGames={allGames}
          distinctPlayers={distinctPlayers}
          primaryPlayer={primaryPlayer}
        />
      </div>
    );
  }

  if (stats.totalGames === 0) {
    return (
      <div className="space-y-4">
        {switcher}
        <SurfaceCard className="p-6 text-center space-y-1.5">
          <h3 className="text-sm font-semibold text-ink-primary">No games imported yet</h3>
          <p className="text-xs text-ink-muted leading-relaxed">
            Sync your Chess.com or Lichess games, or paste a PGN batch in the Import &amp; Games tab to unlock opening and clock analytics.
          </p>
        </SurfaceCard>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {switcher}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <SurfaceCard className="p-3">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Games</div>
          <div className="text-xl font-semibold tabular-nums text-ink-primary mt-0.5">
            {stats.totalGames}
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-3">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Win Rate</div>
          <div
            className={`text-xl font-semibold tabular-nums mt-0.5 ${resolveMetricToneClass(
              stats.winRatePct,
              'higher-is-better'
            )}`}
          >
            {stats.winRatePct}%
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-3">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">W / D / L</div>
          <div className="text-lg font-semibold tabular-nums text-ink-primary mt-0.5">
            {stats.wins} / {stats.draws} / {stats.losses}
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-3">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Timeout Loss</div>
          <div
            className={`text-xl font-semibold tabular-nums mt-0.5 ${resolveMetricToneClass(
              stats.clockStats.timeoutLossRatePct,
              'lower-is-better'
            )}`}
          >
            {stats.clockStats.timeoutLossRatePct}%
          </div>
        </SurfaceCard>
      </div>

      <ChessCoachCard
        title="Gemma Training Dossier"
        actionLabel="Build Training Dossier"
        getMessages={getCoachMessages}
        resetKey={`${stats.totalGames}:${puzzles.length}:${goal.focus}:${goal.targetRating ?? ''}:${goal.weeklyHours}:${goal.customNote}`}
        presentation="modal"
        emphasis="focal"
        embeddedControls={<ChessGoalConfigurator embedded goal={goal} onChange={handleGoalChange} />}
        downloadFileName="chess-training-dossier.md"
        documentMeta={dossierMeta}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <SurfaceCard className="p-3 space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            White vs. Black Split
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-ink-primary font-medium">White ({stats.white.games})</span>
              <span className="font-mono tabular-nums text-ink-secondary">
                {stats.white.wins}W · {stats.white.draws}D · {stats.white.losses}L ({stats.white.winRatePct}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-primary font-medium">Black ({stats.black.games})</span>
              <span className="font-mono tabular-nums text-ink-secondary">
                {stats.black.wins}W · {stats.black.draws}D · {stats.black.losses}L ({stats.black.winRatePct}%)
              </span>
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-3 space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Termination &amp; Clock Pressure
          </h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-ink-muted">Checkmate</span>
              <span className="font-mono tabular-nums text-ink-primary">{stats.terminations.checkmate}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Resignation</span>
              <span className="font-mono tabular-nums text-ink-primary">{stats.terminations.resignation}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Timeout</span>
              <span className="font-mono tabular-nums text-ink-primary">{stats.terminations.timeout}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Low Clock (&lt;30s)</span>
              <span className="font-mono tabular-nums text-ink-primary">{stats.clockStats.lowClockGames}</span>
            </div>
          </div>
        </SurfaceCard>
      </div>

      {stats.topOpenings.length > 0 && (
        <SurfaceCard className="overflow-hidden">
          <div className="border-b border-subtle px-4 py-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Top Openings
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-subtle text-ink-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">Opening</th>
                  <th className="px-3 py-2 font-medium">Side</th>
                  <th className="px-3 py-2 font-medium text-right">Games</th>
                  <th className="px-3 py-2 font-medium text-right">W/D/L</th>
                  <th className="px-4 py-2 font-medium text-right">Win %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {stats.topOpenings.map((row) => (
                  <tr key={row.key} className="hover:bg-surface-elevated/40">
                    <td className="px-4 py-2 text-ink-primary">
                      <span className="font-mono text-ink-muted mr-1.5">{row.eco}</span>
                      <span>{row.openingName}</span>
                    </td>
                    <td className="px-3 py-2 capitalize text-ink-secondary">{row.color}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-ink-primary">
                      {row.games}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-ink-secondary">
                      {row.wins}/{row.draws}/{row.losses}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-ink-primary">
                      {row.winRatePct}%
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
