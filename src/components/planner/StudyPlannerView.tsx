import { memo, useMemo, useState } from 'react';
import { CalendarDays, Sliders, Timer } from 'lucide-react';
import { useCourseHubState } from '../../context/courseHubContext';
import { usePlannerState } from '../../context/WorkbenchContext';
import {
  getCourseBlocks,
  getCoursePlannerSummary,
  normalizeBlockCourseId,
} from '../../utils/planner/coursePlannerAdapter';
import { computePlannerMetrics } from '../../utils/studyPlannerEngine';
import { handleTablistKeyDown } from '../../utils/tablistKeyboard';
import { PlanCuratorForm } from './PlanCuratorForm';
import { PlannerCalendarPanel } from './PlannerCalendarPanel';
import { StudyPlannerHeader } from './StudyPlannerHeader';
import { TodayFocusPanel } from './TodayFocusPanel';

const PLANNER_SUB_TABS = ['today', 'calendar', 'setup'] as const;
type PlannerSubTab = (typeof PLANNER_SUB_TABS)[number];

const SUB_TAB_ITEMS = [
  { id: 'today', label: 'Today & Timer', Icon: Timer },
  { id: 'calendar', label: 'Calendar', Icon: CalendarDays },
  { id: 'setup', label: 'Plan & Alerts', Icon: Sliders },
] as const;

export const StudyPlannerView = memo(function StudyPlannerView({
  inDrawer = false,
}: {
  inDrawer?: boolean;
} = {}) {
  const { activeCourseId, probabilityProgress, signalsProgress } = useCourseHubState();
  const {
    state,
    blocks,
    metrics,
    activeLessonId,
    activeLessonLabel,
    browserPermission,
    onSavePlan,
    onApplyMaxVelocityAutopilot,
    onRebalanceOverdue,
    onLaunchBlock,
    onStartQuickSprint,
    onPauseTimer,
    onResumeTimer,
    onCompleteActiveBlock,
    onOpenAbandonPrompt,
    onStartBreak,
    onToggleBlockComplete,
    onUpdateNotificationPrefs,
    onRequestBrowserPermission,
    onSendTestNotification,
    onExportIcs,
    onExportMarkdown,
    onExportJson,
  } = usePlannerState();

  const [subTab, setSubTab] = useState<PlannerSubTab>('today');
  const [scope, setScope] = useState<'course' | 'all'>('course');

  const summary = useMemo(
    () =>
      getCoursePlannerSummary({
        courseId: activeCourseId,
        activeLessonId,
        activeLessonLabel,
        probabilityProgress,
        signalsProgress,
      }),
    [activeCourseId, activeLessonId, activeLessonLabel, probabilityProgress, signalsProgress]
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
    <div data-testid="study-planner-view" className="space-y-4">
      <StudyPlannerHeader
        inDrawer={inDrawer}
        summary={summary}
        hasOtherCourseBlocks={hasOtherCourseBlocks}
        scope={scope}
        onScopeChange={setScope}
        isConfigured={isVisibleScopeConfigured}
        dailyMinutes={state.config.dailyMinutes}
      />

      <div
        role="tablist"
        aria-label="Planner sections"
        onKeyDown={(e) => handleTablistKeyDown(e, PLANNER_SUB_TABS, subTab, setSubTab)}
        className="flex items-center gap-5 border-b border-white/[0.07]"
      >
        {SUB_TAB_ITEMS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            data-testid={`planner-subtab-${id}`}
            aria-selected={subTab === id}
            tabIndex={subTab === id ? 0 : -1}
            onClick={() => setSubTab(id)}
            style={subTab === id ? { borderColor: 'var(--course-accent)' } : undefined}
            className={`pb-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
              subTab === id
                ? 'text-white'
                : 'border-transparent text-[#8F96A4] hover:text-[#ECEEF2]'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {subTab === 'today' && (
        <TodayFocusPanel
          isConfigured={isVisibleScopeConfigured}
          config={state.config}
          blocks={visibleBlocks}
          metrics={visibleMetrics}
          timer={state.timer}
          activeLessonId={activeLessonId}
          activeLessonLabel={activeLessonLabel}
          readyUnitLabel={summary.activeUnitLabel}
          onboardingQuestion={summary.onboardingQuestion}
          autopilotCoverageBullet={summary.autopilotCoverageBullet}
          onApplyMaxVelocityAutopilot={onApplyMaxVelocityAutopilot}
          onExportIcs={onExportIcs}
          onExportMarkdown={onExportMarkdown}
          onExportJson={onExportJson}
          onLaunchBlock={onLaunchBlock}
          onStartQuickSprint={onStartQuickSprint}
          onPauseTimer={onPauseTimer}
          onResumeTimer={onResumeTimer}
          onCompleteActiveBlock={onCompleteActiveBlock}
          onRequestAbandonBlock={onOpenAbandonPrompt}
          onStartBreak={onStartBreak}
          onToggleBlockComplete={onToggleBlockComplete}
          onRebalanceOverdue={onRebalanceOverdue}
          onOpenSetup={() => setSubTab('setup')}
          onOpenCalendar={() => setSubTab('calendar')}
        />
      )}

      {subTab === 'calendar' && (
        <PlannerCalendarPanel
          blocks={visibleBlocks}
          todayKey={visibleMetrics.todayKey}
          onLaunchBlock={onLaunchBlock}
          onToggleBlockComplete={onToggleBlockComplete}
          onExportIcs={onExportIcs}
          onExportMarkdown={onExportMarkdown}
          onExportJson={onExportJson}
        />
      )}

      {subTab === 'setup' && (
        <PlanCuratorForm
          config={state.config}
          notificationPrefs={state.notificationPrefs}
          browserPermission={browserPermission}
          todayKey={visibleMetrics.todayKey}
          onApplyMaxVelocityAutopilot={() => {
            onApplyMaxVelocityAutopilot();
            setSubTab('today');
          }}
          onSavePlan={(nextCfg) => {
            onSavePlan(nextCfg);
            setSubTab('today');
          }}
          onUpdateNotificationPrefs={onUpdateNotificationPrefs}
          onRequestBrowserPermission={onRequestBrowserPermission}
          onSendTestNotification={onSendTestNotification}
        />
      )}
    </div>
  );
});
