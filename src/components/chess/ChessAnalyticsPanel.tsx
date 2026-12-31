import { Calendar, CalendarPlus, Check } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { recordDossierGenerationTelemetry } from '../../utils/ai/aiCapabilityMetrics';
import { exportChessDrillsToIcs } from '../../utils/chess/chessCalendarIcs';
import {
  NATIVE_CALENDAR_CHANGED_EVENT,
  NATIVE_CALENDAR_STORAGE_KEY,
  buildNativeEventsFromChessDrills,
  loadNativeCalendarEvents,
  pruneRemainingEventsBySource,
  replaceNativeCalendarEventsBySource,
  summarizeNativeCalendarProgress,
  type NativeCalendarEvent,
} from '../../utils/planner/nativeCalendarStore';
import { runEngineBackedDossier } from '../../utils/chess/chessDossierEngine';
import { computeChessMoveTelemetry } from '../../utils/chess/chessMoveTelemetry';
import type { UciEngineClient } from '../../utils/chess/uciEngineClient';
import {
  CHESS_DOSSIER_CHANGED_EVENT,
  clearChessDossiers,
  deleteChessDossier,
  evaluateDossierFreshness,
  listChessDossiers,
  parseDossierDrills,
  saveChessDossier,
  toggleChessDossierDrill,
  type ChessDossierRecord,
} from '../../utils/chess/chessDossierStore';
import { computeChessGoalPrediction } from '../../utils/chess/chessGoalPrediction';
import {
  getChessGoalFocusLabel,
  loadChessTrainingGoal,
  saveChessTrainingGoal,
  type ChessTrainingGoal,
} from '../../utils/chess/chessGoals';
import {
  extractAllOpeningPracticeTargets,
  type ChessOpeningPracticeTarget,
} from '../../utils/chess/chessOpeningPractice';
import { resolveMetricToneClass } from '../../utils/chess/chessStatsEngine';
import { auditChessGameContinuity } from '../../utils/chess/chessStratumHonesty';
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
import { Button } from '../ui/Button';
import { DataContinuityNotice } from '../ui/DataContinuityNotice';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ChessCoachCard } from './ChessCoachCard';
import { ChessDossierHistoryBar } from './ChessDossierHistoryBar';
import { ChessDossierModalFooter } from './ChessDossierModalFooter';
import { ChessGoalConfigurator } from './ChessGoalConfigurator';
import { ChessGoalPredictionCard } from './ChessGoalPredictionCard';
import { ChessMatchupComparePanel } from './ChessMatchupComparePanel';

export interface ChessAnalyticsPanelProps {
  stats: ChessAggregateStats;
  puzzles?: readonly ChessBlunderPuzzle[];
  scopedGames?: readonly ChessGameRecord[];
  allGames?: readonly ChessGameRecord[];
  distinctPlayers?: readonly string[];
  primaryPlayer?: string | null;
  getEngine?: () => UciEngineClient;
  onPracticeOpening?: (target: ChessOpeningPracticeTarget) => void;
  onOpenPuzzles?: () => void;
}

export const ChessAnalyticsPanel = memo(function ChessAnalyticsPanel({
  stats,
  scopedGames,
  allGames = [],
  distinctPlayers = [],
  primaryPlayer = null,
  getEngine,
  onPracticeOpening,
  onOpenPuzzles,
}: ChessAnalyticsPanelProps) {
  const [view, setView] = useState<RoutableChessAnalyticsSubTab>(() =>
    typeof window === 'undefined' ? 'profile' : parseWorkbenchUrl(window.location.pathname, window.location.search).chessSubTab ?? 'profile'
  );
  useEffect(() => {
    syncBrowserUrl(buildWorkbenchUrl({ labId: 'chess-workbench', chessTab: 'analytics', chessSubTab: view }), 'replace');
  }, [view]);
  const playerKey = (primaryPlayer || 'all').toLowerCase();
  const [dossiers, setDossiers] = useState<ChessDossierRecord[]>(() => listChessDossiers(playerKey));
  const [selectedDossierId, setSelectedDossierId] = useState<string | null>(null);
  useEffect(() => {
    const syncDossier = () => setDossiers(listChessDossiers(playerKey));
    syncDossier();
    if (typeof window === 'undefined') return;
    window.addEventListener(CHESS_DOSSIER_CHANGED_EVENT, syncDossier);
    return () => window.removeEventListener(CHESS_DOSSIER_CHANGED_EVENT, syncDossier);
  }, [playerKey]);
  const activeDossier = useMemo(() => dossiers.find((d) => d.id === selectedDossierId) ?? dossiers[0] ?? null, [dossiers, selectedDossierId]);
  const latestPlayerRating = useMemo(() => {
    for (let i = allGames.length - 1; i >= 0; i -= 1) {
      const g = allGames[i];
      const r = g.userColor === 'white' ? g.whiteRating : g.blackRating;
      if (typeof r === 'number' && Number.isFinite(r) && r > 0) return r;
    }
    return null;
  }, [allGames]);
  const [goal, setGoal] = useState<ChessTrainingGoal>(() => loadChessTrainingGoal());
  const practiceTargets = useMemo(() => extractAllOpeningPracticeTargets(stats, getChessGoalFocusLabel(goal.focus)), [stats, goal.focus]);
  const moveTelemetry = useMemo(() => computeChessMoveTelemetry(scopedGames ?? allGames), [scopedGames, allGames]);
  const continuityReport = useMemo(() => auditChessGameContinuity(scopedGames ?? allGames), [scopedGames, allGames]);
  const goalPrediction = useMemo(() => computeChessGoalPrediction({ games: scopedGames ?? allGames, goal }), [scopedGames, allGames, goal]);
  const handleGoalChange = useCallback((next: ChessTrainingGoal) => setGoal(saveChessTrainingGoal(next)), []);
  const handleDossierComplete = useCallback(
    (result: { text: string; modelLabel: string; metrics?: { ttftMs: number | null; totalMs: number; outputChars: number } }) => {
      const drills = parseDossierDrills(result.text);
      recordDossierGenerationTelemetry(result, goal.weeklyHours, drills);
      const flaggedOpenings = [...stats.topOpenings]
        .filter((op) => op.losses > 0 && op.winRatePct < 50)
        .sort((a, b) => b.losses - a.losses)
        .slice(0, 3)
        .map(({ key, eco, openingName, winRatePct, games, losses }) => ({ key, eco, openingName, winRatePct, games, losses }));
      const record: ChessDossierRecord = {
        id: `dossier-${Date.now()}`,
        playerKey,
        createdAtIso: new Date().toISOString(),
        modelLabel: result.modelLabel,
        goalSummary: getChessGoalFocusLabel(goal.focus),
        targetRating: goal.targetRating,
        weeklyHours: goal.weeklyHours,
        snapshot: { totalGames: stats.totalGames, winRatePct: stats.winRatePct, whiteWinRatePct: stats.white.winRatePct, blackWinRatePct: stats.black.winRatePct, estimatedRating: latestPlayerRating, flaggedOpenings },
        markdown: result.text,
        drills,
      };
      saveChessDossier(record);
      setDossiers(listChessDossiers(playerKey));
      setSelectedDossierId(record.id);
    },
    [playerKey, goal, stats, latestPlayerRating]
  );
  const handleToggleDrill = useCallback(
    (drillId: string) => {
      if (!activeDossier) return;
      if (toggleChessDossierDrill(playerKey, activeDossier.id, drillId)) setDossiers(listChessDossiers(playerKey));
    },
    [playerKey, activeDossier]
  );
  const handleDeleteDossier = useCallback((dossierId: string) => {
    setDossiers(deleteChessDossier(playerKey, dossierId));
    replaceNativeCalendarEventsBySource(`chess-dossier:${playerKey}:${dossierId}`, []);
    if (selectedDossierId === dossierId) setSelectedDossierId(null);
  }, [playerKey, selectedDossierId]);
  const handleClearDossiers = useCallback(() => {
    setDossiers(clearChessDossiers(playerKey));
    setSelectedDossierId(null);
    replaceNativeCalendarEventsBySource(`chess-dossier:${playerKey}`, []);
  }, [playerKey]);
  const handleDownloadIcs = useCallback(() => {
    if (!activeDossier || activeDossier.drills.length === 0) return;
    const ics = exportChessDrillsToIcs({ player: primaryPlayer ?? 'Player', weeklyHours: activeDossier.weeklyHours, drills: activeDossier.drills });
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url; link.download = 'chess-training-drills.ics';
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [activeDossier, primaryPlayer]);
  const dossierCalendarSourceId = activeDossier ? `chess-dossier:${playerKey}:${activeDossier.id}` : null;
  const [calendarEvents, setCalendarEvents] = useState<NativeCalendarEvent[]>(() => loadNativeCalendarEvents());
  useEffect(() => {
    const sync = () => {
      setCalendarEvents(loadNativeCalendarEvents());
    };
    sync();
    if (typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      if (event.key === NATIVE_CALENDAR_STORAGE_KEY || event.key === null) {
        sync();
      }
    };
    window.addEventListener(NATIVE_CALENDAR_CHANGED_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(NATIVE_CALENDAR_CHANGED_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, [dossierCalendarSourceId]);
  const isInAppCalendar = useMemo(
    () =>
      Boolean(
        dossierCalendarSourceId &&
          calendarEvents.some((ev) => ev.sourceId === dossierCalendarSourceId)
      ),
    [calendarEvents, dossierCalendarSourceId]
  );
  const calendarSummary = useMemo(
    () => summarizeNativeCalendarProgress(calendarEvents, `chess-dossier:${playerKey}`),
    [calendarEvents, playerKey]
  );
  const generateDossier = useCallback((opts: { signal: AbortSignal; onDelta: (text: string) => void; onStatus: (message: string) => void }) => runEngineBackedDossier({ stats, games: scopedGames ?? allGames, moveTelemetry, goal, previousDossier: activeDossier, spentMinutes: calendarSummary.completedMinutes, getEngine }, opts), [stats, scopedGames, allGames, moveTelemetry, goal, activeDossier, calendarSummary.completedMinutes, getEngine]);
  const freshness = useMemo(
    () => activeDossier ? evaluateDossierFreshness(activeDossier, { totalGames: stats.totalGames, topOpenings: stats.topOpenings, currentRating: latestPlayerRating }) : null,
    [activeDossier, stats.totalGames, stats.topOpenings, latestPlayerRating]
  );
  const handleClearRemainingCalendar = useCallback(() => {
    setCalendarEvents(pruneRemainingEventsBySource(`chess-dossier:${playerKey}`));
  }, [playerKey]);
  const handleAddToAppCalendar = useCallback(() => {
    if (!activeDossier || activeDossier.drills.length === 0 || isInAppCalendar) return;
    const events = buildNativeEventsFromChessDrills({
      player: primaryPlayer ?? 'Player',
      playerKey,
      dossierId: activeDossier.id,
      weeklyHours: activeDossier.weeklyHours,
      drills: activeDossier.drills,
    });
    replaceNativeCalendarEventsBySource(`chess-dossier:${playerKey}`, events);
  }, [activeDossier, primaryPlayer, playerKey, isInAppCalendar]);
  const completedDrillCount = activeDossier
    ? activeDossier.drills.filter((d) => d.completed).length
    : 0;
  const readySummaryLabel = activeDossier
    ? freshness?.isStale
      ? `Plan stale · Refresh · ${dossiers.length} ${dossiers.length === 1 ? 'dossier' : 'dossiers'}`
      : `${dossiers.length} ${dossiers.length === 1 ? 'dossier' : 'dossiers'} saved${activeDossier.drills.length > 0 ? ` · ${completedDrillCount}/${activeDossier.drills.length} drills done` : ''}`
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
      <DataContinuityNotice report={continuityReport} actionHint="Use Import & Games with a higher fetch depth (250–500) or upload full PGN for continuous stats." />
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
        customGenerator={generateDossier}
        resetKey={playerKey}
        presentation="modal"
        emphasis="focal"
        embeddedControls={<ChessGoalConfigurator embedded goal={goal} onChange={handleGoalChange} />}
        downloadFileName="chess-training-dossier.md"
        documentMeta={dossierMeta}
        initialText={activeDossier?.markdown}
        initialModelLabel={activeDossier?.modelLabel}
        activeDocumentId={activeDossier?.id ?? null}
        initialGeneratedAt={activeDossier?.createdAtIso ?? null}
        onComplete={handleDossierComplete}
        readySummaryLabel={readySummaryLabel}
        openActionLabel={dossiers.length > 1 ? `Manage Dossiers (${dossiers.length})` : 'Open & Manage'}
        modalTopSlot={<ChessDossierHistoryBar dossiers={dossiers} activeDossierId={activeDossier?.id ?? null} onSelect={setSelectedDossierId} onDelete={handleDeleteDossier} onClearAll={handleClearDossiers} />}
        modalExtraHeaderActions={
          activeDossier && activeDossier.drills.length > 0 ? (
            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleAddToAppCalendar}
                disabled={isInAppCalendar}
              >
                {isInAppCalendar ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-tone-ok" aria-hidden="true" />
                    <span>In App Calendar</span>
                  </>
                ) : (
                  <>
                    <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add to App Calendar</span>
                  </>
                )}
              </Button>
              <Button variant="ghost" size="sm" onClick={handleDownloadIcs}>
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export .ics</span>
              </Button>
            </div>
          ) : undefined
        }
        modalFooterSlot={
          <ChessDossierModalFooter activeDossier={activeDossier} primaryPlayer={primaryPlayer} completedDrillCount={completedDrillCount} practiceTargets={practiceTargets} freshness={freshness} calendarSummary={calendarSummary} onClearRemainingCalendar={handleClearRemainingCalendar} onToggleDrill={handleToggleDrill} onPracticeOpening={onPracticeOpening} onOpenPuzzles={onOpenPuzzles} />
        }
      />

      <ChessGoalPredictionCard prediction={goalPrediction} />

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
