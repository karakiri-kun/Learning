import { memo, useState } from 'react';
import { CalendarDays, Sliders, Timer } from 'lucide-react';
import { usePlannerState } from '../../context/WorkbenchContext';
import { handleTablistKeyDown } from '../../utils/tablistKeyboard';
import { PlanCuratorForm } from './PlanCuratorForm';
import { PlannerCalendarPanel } from './PlannerCalendarPanel';
import { TodayFocusPanel } from './TodayFocusPanel';

const PLANNER_SUB_TABS = ['today', 'calendar', 'setup'] as const;
type PlannerSubTab = (typeof PLANNER_SUB_TABS)[number];

export const StudyPlannerView = memo(function StudyPlannerView() {
  const {
    state,
    blocks,
    metrics,
    activeLessonId,
    activeLessonLabel,
    browserPermission,
    googleCalendarUser,
    isGoogleCalendarConnected,
    isGoogleCalendarBusy,
    googleCalendarError,
    googleCalendarLastSync,
    googleCalendarProgress,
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
    onConnectGoogleCalendar,
    onDisconnectGoogleCalendar,
    onSyncGoogleCalendar,
    onRemoveSyncedGoogleCalendar,
  } = usePlannerState();

  const [subTab, setSubTab] = useState<PlannerSubTab>('today');

  return (
    <div data-testid="study-planner-view" className="space-y-4">
      {/* Header */}
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-[#F5F7FA] tracking-tight">
          Mastery Planner &amp; Focus Timer
        </h2>
        <p className="text-xs text-[#9CA3AF] leading-relaxed">
          Start with 1-click Maximum Mastery Autopilot or curate your own pace, then lock into
          timed focus sprints with optional Google Calendar and open-format sync.
        </p>
      </div>

      {/* 3 Sub-Tabs: Today & Timer | Calendar | Setup & Alerts */}
      <div
        role="tablist"
        aria-label="Planner sections"
        onKeyDown={(e) => handleTablistKeyDown(e, PLANNER_SUB_TABS, subTab, setSubTab)}
        className="flex items-center gap-1 bg-[#111214] p-1 rounded-md border border-[#24272E]"
      >
        <button
          type="button"
          role="tab"
          data-testid="planner-subtab-today"
          aria-selected={subTab === 'today'}
          tabIndex={subTab === 'today' ? 0 : -1}
          onClick={() => setSubTab('today')}
          className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
            subTab === 'today'
              ? 'bg-[#262932] text-white'
              : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
          }`}
        >
          <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Today &amp; Timer</span>
        </button>

        <button
          type="button"
          role="tab"
          data-testid="planner-subtab-calendar"
          aria-selected={subTab === 'calendar'}
          tabIndex={subTab === 'calendar' ? 0 : -1}
          onClick={() => setSubTab('calendar')}
          className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
            subTab === 'calendar'
              ? 'bg-[#262932] text-white'
              : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
          }`}
        >
          <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Calendar</span>
        </button>

        <button
          type="button"
          role="tab"
          data-testid="planner-subtab-setup"
          aria-selected={subTab === 'setup'}
          tabIndex={subTab === 'setup' ? 0 : -1}
          onClick={() => setSubTab('setup')}
          className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
            subTab === 'setup'
              ? 'bg-[#262932] text-white'
              : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
          }`}
        >
          <Sliders className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Plan &amp; Alerts</span>
        </button>
      </div>

      {subTab === 'today' && (
        <TodayFocusPanel
          isConfigured={state.isConfigured}
          config={state.config}
          blocks={blocks}
          metrics={metrics}
          timer={state.timer}
          activeLessonId={activeLessonId}
          activeLessonLabel={activeLessonLabel}
          googleCalendarUser={googleCalendarUser}
          isGoogleCalendarConnected={isGoogleCalendarConnected}
          isGoogleCalendarBusy={isGoogleCalendarBusy}
          googleCalendarError={googleCalendarError}
          googleCalendarLastSync={googleCalendarLastSync}
          googleCalendarProgress={googleCalendarProgress}
          onConnectGoogleCalendar={onConnectGoogleCalendar}
          onDisconnectGoogleCalendar={onDisconnectGoogleCalendar}
          onSyncGoogleCalendar={onSyncGoogleCalendar}
          onRemoveSyncedGoogleCalendar={onRemoveSyncedGoogleCalendar}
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
          blocks={blocks}
          todayKey={metrics.todayKey}
          googleCalendarUser={googleCalendarUser}
          isGoogleCalendarConnected={isGoogleCalendarConnected}
          isGoogleCalendarBusy={isGoogleCalendarBusy}
          googleCalendarError={googleCalendarError}
          googleCalendarLastSync={googleCalendarLastSync}
          googleCalendarProgress={googleCalendarProgress}
          onConnectGoogleCalendar={onConnectGoogleCalendar}
          onDisconnectGoogleCalendar={onDisconnectGoogleCalendar}
          onSyncGoogleCalendar={onSyncGoogleCalendar}
          onRemoveSyncedGoogleCalendar={onRemoveSyncedGoogleCalendar}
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
          todayKey={metrics.todayKey}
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
