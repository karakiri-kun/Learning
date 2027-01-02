import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Sliders, Timer } from 'lucide-react';
import { useCourseHubState } from '../../context/courseHubContext';
import { useGoogleCalendarSlice, usePlannerState } from '../../context/WorkbenchContext';
import {
  getCourseBlocks,
  getCoursePlannerSummary,
  normalizeBlockCourseId,
} from '../../utils/planner/coursePlannerAdapter';
import { computePlannerMetrics } from '../../utils/studyPlannerEngine';
import { handleTablistKeyDown } from '../../utils/tablistKeyboard';
import { ActiveScheduleStrip } from './ActiveScheduleStrip';
import { PlanCuratorForm } from './PlanCuratorForm';
import { PlannerCalendarPanel } from './PlannerCalendarPanel';
import { PlannerCoursePicker } from './PlannerCoursePicker';
import { StudyPlannerHeader } from './StudyPlannerHeader';
import { TodayFocusPanel } from './TodayFocusPanel';

const PlannerTelemetryOptimizerCard = lazy(() => import('./PlannerTelemetryOptimizerCard').then((m) => ({ default: m.PlannerTelemetryOptimizerCard })));

const PLANNER_SUB_TABS = ['today', 'calendar', 'setup'] as const;
export type PlannerSubTab = (typeof PLANNER_SUB_TABS)[number];

const SUB_TAB_ITEMS = [
  { id: 'today', label: 'Today & Timer', Icon: Timer },
  { id: 'calendar', label: 'Calendar', Icon: CalendarDays },
  { id: 'setup', label: 'Plan & Alerts', Icon: Sliders },
] as const;

export const StudyPlannerView = memo(function StudyPlannerView({
  inDrawer = false,
  controlledTab,
  onTabChange,
}: {
  inDrawer?: boolean;
  controlledTab?: PlannerSubTab;
  onTabChange?: (tab: PlannerSubTab) => void;
} = {}) {
  const { activeCourseId, enrolledCourseIds, selectCourse, mathProgressByCourse } = useCourseHubState();
  const planner = usePlannerState();
  const gcal = useGoogleCalendarSlice();
  const { state, blocks, metrics, activeLessonId, activeLessonLabel, browserPermission } = planner;
  const [isDeletingSchedule, setIsDeletingSchedule] = useState(false);

  const handleDeleteSchedule = useCallback(async () => {
    setIsDeletingSchedule(true);
    try {
      if (gcal.isConnected) {
        await gcal.onRemoveSynced();
      }
    } finally {
      planner.onResetPlanner();
      setIsDeletingSchedule(false);
    }
  }, [gcal, planner]);

  const [internalSubTab, setInternalSubTab] = useState<PlannerSubTab>('today');
  const subTab = controlledTab ?? internalSubTab;
  const setSubTab = useCallback(
    (next: PlannerSubTab) => {
      if (controlledTab === undefined) {
        setInternalSubTab(next);
      }
      onTabChange?.(next);
    },
    [controlledTab, onTabChange]
  );
  const currentCourseBlocksCount = useMemo(
    () => getCourseBlocks(blocks, activeCourseId).length,
    [blocks, activeCourseId]
  );
  const [scope, setScope] = useState<'course' | 'all'>(() =>
    currentCourseBlocksCount === 0 && blocks.length > 0 ? 'all' : 'course'
  );
  useEffect(() => {
    if (currentCourseBlocksCount === 0 && blocks.length > 0) setScope('all');
  }, [blocks.length, currentCourseBlocksCount]);

  const summary = useMemo(
    () =>
      getCoursePlannerSummary({
        courseId: activeCourseId,
        activeLessonId,
        activeLessonLabel,
        mathProgressByCourse,
      }),
    [activeCourseId, activeLessonId, activeLessonLabel, mathProgressByCourse]
  );

  const hasOtherCourseBlocks = useMemo(
    () => blocks.some((b) => normalizeBlockCourseId(b) !== activeCourseId),
    [blocks, activeCourseId]
  );

  const visibleBlocks = useMemo(
    () => (scope === 'all' ? blocks : getCourseBlocks(blocks, activeCourseId)),
    [blocks, scope, activeCourseId]
  );

  const visibleMetrics = useMemo(() => {
    if (scope === 'all') return metrics;
    const courseByBlockId = new Map(blocks.map((b) => [b.id, normalizeBlockCourseId(b)]));
    const courseLogs = state.sessionLogs.filter(
      (l) => (l.courseId ?? (l.blockId ? courseByBlockId.get(l.blockId) : undefined) ?? 'rust') === activeCourseId
    );
    if (!hasOtherCourseBlocks && courseLogs.length === state.sessionLogs.length) return metrics;
    return computePlannerMetrics({ blocks: visibleBlocks, sessionLogs: courseLogs, todayKey: metrics.todayKey });
  }, [scope, blocks, hasOtherCourseBlocks, metrics, visibleBlocks, state.sessionLogs, activeCourseId]);

  const isVisibleScopeConfigured =
    scope === 'all'
      ? state.isConfigured
      : visibleBlocks.length > 0 ||
        (state.isConfigured && !hasOtherCourseBlocks && activeCourseId === 'rust');

  return (
    <div data-testid="study-planner-view" className="space-y-3">
      <StudyPlannerHeader
        inDrawer={inDrawer}
        summary={summary}
        hasOtherCourseBlocks={hasOtherCourseBlocks}
        scope={scope}
        onScopeChange={setScope}
        isConfigured={isVisibleScopeConfigured}
        dailyMinutes={state.config.dailyMinutes}
      />

      <PlannerCoursePicker activeCourseId={activeCourseId} enrolledCourseIds={enrolledCourseIds} onSelectCourse={selectCourse} />

      {controlledTab === undefined && (
        <div role="tablist" aria-label="Planner sections" onKeyDown={(e) => handleTablistKeyDown(e, PLANNER_SUB_TABS, subTab, setSubTab)} className="flex items-center gap-5 border-b border-subtle">
          {SUB_TAB_ITEMS.map(({ id, label, Icon }) => (
            <button key={id} type="button" role="tab" data-testid={`planner-subtab-${id}`} aria-selected={subTab === id} tabIndex={subTab === id ? 0 : -1} onClick={() => setSubTab(id)} style={subTab === id ? { borderColor: 'var(--course-accent)' } : undefined} className={`pb-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${subTab === id ? 'text-ink-primary' : 'border-transparent text-ink-muted hover:text-ink-primary'}`}>
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}

      <ActiveScheduleStrip
        totalBlocks={blocks.length}
        courseBlocks={currentCourseBlocksCount}
        scope={scope}
        activeSubTab={subTab}
        isGoogleCalendarConnected={gcal.isConnected}
        isDeleting={isDeletingSchedule || gcal.isBusy}
        onViewAllBlocks={() => { setScope('all'); setSubTab('calendar'); }}
        onConfigure={() => setSubTab('setup')}
        onDeleteSchedule={handleDeleteSchedule}
      />

      <Suspense fallback={null}>
        <PlannerTelemetryOptimizerCard blocks={blocks} config={state.config} todayKey={metrics.todayKey} onApplyBlocks={planner.onReplaceBlocks} />
      </Suspense>

      <div data-primary-instrument="true">
      {subTab === 'today' && (
        <TodayFocusPanel
          isConfigured={isVisibleScopeConfigured} config={state.config} blocks={visibleBlocks}
          metrics={visibleMetrics} timer={state.timer} activeLessonId={activeLessonId}
          activeLessonLabel={activeLessonLabel} readyUnitLabel={summary.activeUnitLabel}
          onboardingQuestion={summary.onboardingQuestion} autopilotCoverageBullet={summary.autopilotCoverageBullet}
          onApplyMaxVelocityAutopilot={planner.onApplyMaxVelocityAutopilot} onExportIcs={planner.onExportIcs}
          onExportMarkdown={planner.onExportMarkdown} onExportJson={planner.onExportJson}
          onLaunchBlock={planner.onLaunchBlock} onStartQuickSprint={planner.onStartQuickSprint}
          onPauseTimer={planner.onPauseTimer} onResumeTimer={planner.onResumeTimer}
          onCompleteActiveBlock={planner.onCompleteActiveBlock} onRequestAbandonBlock={planner.onOpenAbandonPrompt}
          onStartBreak={planner.onStartBreak} onToggleBlockComplete={planner.onToggleBlockComplete}
          onRebalanceOverdue={planner.onRebalanceOverdue} onOpenSetup={() => setSubTab('setup')}
          onOpenCalendar={() => setSubTab('calendar')}
        />
      )}

      {subTab === 'calendar' && (
        <PlannerCalendarPanel
          blocks={visibleBlocks}
          todayKey={visibleMetrics.todayKey}
          onLaunchBlock={planner.onLaunchBlock}
          onToggleBlockComplete={planner.onToggleBlockComplete}
          onExportIcs={planner.onExportIcs}
          onExportMarkdown={planner.onExportMarkdown}
          onExportJson={planner.onExportJson}
        />
      )}

      {subTab === 'setup' && (
        <PlanCuratorForm
          config={state.config}
          notificationPrefs={state.notificationPrefs}
          browserPermission={browserPermission}
          todayKey={visibleMetrics.todayKey}
          onApplyMaxVelocityAutopilot={() => { planner.onApplyMaxVelocityAutopilot(); setSubTab('today'); }}
          onSavePlan={(nextCfg) => { planner.onSavePlan(nextCfg); setSubTab('today'); }}
          onUpdateNotificationPrefs={planner.onUpdateNotificationPrefs}
          onRequestBrowserPermission={planner.onRequestBrowserPermission}
          onSendTestNotification={planner.onSendTestNotification}
        />
      )}
      </div>
    </div>
  );
});
