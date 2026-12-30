import { Calendar, CheckSquare, ExternalLink, Square } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  buildGoogleCalendarEventUrl,
  computeDrillSessionMinutes,
  exportChessDrillsToIcs,
  getDrillStartDate,
} from '../../utils/chess/chessCalendarIcs';
import { buildProfileCoachingMessages } from '../../utils/chess/chessCoachClient';
import {
  loadLatestChessDossier,
  parseDossierDrills,
  saveChessDossier,
  toggleChessDossierDrill,
  type ChessDossierRecord,
} from '../../utils/chess/chessDossierStore';
import {
  getChessGoalFocusLabel,
  loadChessTrainingGoal,
  saveChessTrainingGoal,
  type ChessTrainingGoal,
} from '../../utils/chess/chessGoals';
import {
  extractPracticeTargetsFromStats,
  type ChessOpeningPracticeTarget,
} from '../../utils/chess/chessOpeningPractice';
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
import { InlineFormattedText } from '../InlineFormattedText';
import { Button } from '../ui/Button';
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
  onPracticeOpening?: (target: ChessOpeningPracticeTarget) => void;
}

export const ChessAnalyticsPanel = memo(function ChessAnalyticsPanel({
  stats,
  puzzles = [],
  allGames = [],
  distinctPlayers = [],
  primaryPlayer = null,
  onPracticeOpening,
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
  const playerKey = (primaryPlayer || 'all').toLowerCase();
  const [activeDossier, setActiveDossier] = useState<ChessDossierRecord | null>(() =>
    loadLatestChessDossier(playerKey)
  );
  useEffect(() => {
    setActiveDossier(loadLatestChessDossier(playerKey));
  }, [playerKey]);
  const [goal, setGoal] = useState<ChessTrainingGoal>(() => loadChessTrainingGoal());
  const practiceTargets = useMemo(
    () =>
      extractPracticeTargetsFromStats(
        stats,
        getChessGoalFocusLabel(goal.focus),
        activeDossier?.markdown
      ),
    [stats, goal.focus, activeDossier?.markdown]
  );
  const handleGoalChange = useCallback((next: ChessTrainingGoal) => {
    setGoal(saveChessTrainingGoal(next));
  }, []);
  const getCoachMessages = useCallback(
    () => buildProfileCoachingMessages(stats, puzzles, goal, activeDossier),
    [stats, puzzles, goal, activeDossier]
  );
  const handleDossierComplete = useCallback(
    (result: { text: string; modelLabel: string }) => {
      const drills = parseDossierDrills(result.text);
      const record: ChessDossierRecord = {
        id: `dossier-${Date.now()}`,
        playerKey,
        createdAtIso: new Date().toISOString(),
        modelLabel: result.modelLabel,
        goalSummary: getChessGoalFocusLabel(goal.focus),
        targetRating: goal.targetRating,
        weeklyHours: goal.weeklyHours,
        snapshot: {
          totalGames: stats.totalGames,
          winRatePct: stats.winRatePct,
          whiteWinRatePct: stats.white.winRatePct,
          blackWinRatePct: stats.black.winRatePct,
        },
        markdown: result.text,
        drills,
      };
      saveChessDossier(record);
      setActiveDossier(record);
    },
    [playerKey, goal, stats]
  );
  const handleToggleDrill = useCallback(
    (drillId: string) => {
      if (!activeDossier) return;
      const updated = toggleChessDossierDrill(playerKey, activeDossier.id, drillId);
      if (updated) setActiveDossier(updated);
    },
    [playerKey, activeDossier]
  );
  const handleDownloadIcs = useCallback(() => {
    if (!activeDossier || activeDossier.drills.length === 0) return;
    const ics = exportChessDrillsToIcs({
      player: primaryPlayer ?? 'Player',
      weeklyHours: activeDossier.weeklyHours,
      drills: activeDossier.drills,
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'chess-training-drills.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [activeDossier, primaryPlayer]);
  const completedDrillCount = activeDossier
    ? activeDossier.drills.filter((d) => d.completed).length
    : 0;
  const readySummaryLabel = activeDossier
    ? activeDossier.drills.length > 0
      ? `Dossier saved · ${completedDrillCount}/${activeDossier.drills.length} drills done`
      : 'Dossier saved'
    : undefined;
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
        resetKey={playerKey}
        presentation="modal"
        emphasis="focal"
        embeddedControls={<ChessGoalConfigurator embedded goal={goal} onChange={handleGoalChange} />}
        downloadFileName="chess-training-dossier.md"
        documentMeta={dossierMeta}
        initialText={activeDossier?.markdown}
        initialModelLabel={activeDossier?.modelLabel}
        onComplete={handleDossierComplete}
        readySummaryLabel={readySummaryLabel}
        modalExtraHeaderActions={
          activeDossier && activeDossier.drills.length > 0 ? (
            <Button variant="ghost" size="sm" onClick={handleDownloadIcs}>
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Calendar (.ics)</span>
            </Button>
          ) : undefined
        }
        modalFooterSlot={
          (activeDossier && activeDossier.drills.length > 0) || (onPracticeOpening && practiceTargets.length > 0) ? (
            <div className="border-t border-subtle pt-3 space-y-3">
              {activeDossier && activeDossier.drills.length > 0 && (
              <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-ink-primary">Weekly Drill Tracker</span>
                <span className="font-mono text-[11px] text-ink-muted">
                  {completedDrillCount}/{activeDossier.drills.length} done
                </span>
              </div>
              <ul className="space-y-1.5">
                {activeDossier.drills.map((drill, idx) => {
                  const durationMinutes = computeDrillSessionMinutes(
                    activeDossier.weeklyHours,
                    activeDossier.drills.length
                  );
                  const gcalUrl = buildGoogleCalendarEventUrl({
                    title: `Chess Drill (${primaryPlayer ?? 'Player'}): ${drill.title}`,
                    details: drill.detail || drill.title,
                    startDate: getDrillStartDate(idx),
                    durationMinutes,
                  });
                  return (
                    <li
                      key={drill.id}
                      className="flex items-start justify-between gap-2 rounded-md border border-subtle bg-surface-base/40 px-2.5 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleDrill(drill.id)}
                        className="flex items-start gap-2 text-left min-w-0 cursor-pointer"
                      >
                        {drill.completed ? (
                          <CheckSquare className="w-4 h-4 text-tone-ok shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                          <Square className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <span className="min-w-0">
                          <span
                            className={`font-semibold block ${
                              drill.completed ? 'line-through text-ink-muted' : 'text-ink-primary'
                            }`}
                          >
                            <InlineFormattedText text={drill.title} />
                          </span>
                          {drill.detail && (
                            <span className="text-[11px] text-ink-secondary leading-relaxed block">
                              <InlineFormattedText text={drill.detail} />
                            </span>
                          )}
                        </span>
                      </button>
                      <a
                        href={gcalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 shrink-0 text-[11px] text-ink-secondary hover:text-ink-primary underline-offset-2 hover:underline"
                      >
                        <span>Google Cal</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </li>
                  );
                })}
              </ul>
              </div>
              )}
              {activeDossier && onPracticeOpening && practiceTargets.length > 0 && (
                <div className="space-y-2 border-t border-subtle pt-2.5">
                  <div className="text-xs font-semibold text-ink-primary">
                    Practice Dossier-Flagged Openings on Board
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {practiceTargets.map((target) => {
                      const shortName = target.openingName.split(':')[0]?.trim() || target.openingName;
                      const sideLabel = target.userColor === 'white' ? 'White' : 'Black';
                      return (
                        <Button
                          key={`${target.eco}-${target.userColor}`}
                          variant="secondary"
                          size="sm"
                          onClick={() => onPracticeOpening(target)}
                        >
                          <span>
                            Practice {target.eco} {shortName} ({sideLabel}) →
                          </span>
                        </Button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : undefined
        }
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
