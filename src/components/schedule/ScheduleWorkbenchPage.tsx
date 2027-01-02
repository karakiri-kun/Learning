import { memo, useCallback, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { SegmentedControl } from '../ui/SegmentedControl';
import { StudyPlannerView, type PlannerSubTab } from '../planner/StudyPlannerView';
import {
  buildWorkbenchUrl,
  syncBrowserUrl,
  type RoutableScheduleTab,
} from '../../utils/urlRouter';

interface ScheduleWorkbenchPageProps {
  onBackHome: () => void;
  initialTab?: RoutableScheduleTab;
}

const SCHEDULE_TABS: readonly { id: RoutableScheduleTab; label: string; testId: string }[] = [
  { id: 'today', label: 'Today & Goals', testId: 'schedule-tab-today' },
  { id: 'calendar', label: 'Calendar', testId: 'schedule-tab-calendar' },
  { id: 'plan', label: 'Study Plan', testId: 'schedule-tab-plan' },
];

function toPlannerSubTab(tab: RoutableScheduleTab): PlannerSubTab {
  return tab === 'plan' ? 'setup' : tab;
}

function toScheduleTab(tab: PlannerSubTab): RoutableScheduleTab {
  return tab === 'setup' ? 'plan' : tab;
}

export const ScheduleWorkbenchPage = memo(function ScheduleWorkbenchPage({
  onBackHome,
  initialTab = 'today',
}: ScheduleWorkbenchPageProps) {
  const [activeTab, setActiveTab] = useState<RoutableScheduleTab>(initialTab);

  const handleTabChange = useCallback((next: RoutableScheduleTab) => {
    setActiveTab(next);
    syncBrowserUrl(buildWorkbenchUrl({ labId: 'schedule-workbench', scheduleTab: next }), 'replace');
  }, []);

  const handleSubTabChange = useCallback(
    (sub: PlannerSubTab) => {
      handleTabChange(toScheduleTab(sub));
    },
    [handleTabChange]
  );

  return (
    <section
      data-object-kind="interactive-lab"
      data-ui-tier="3"
      data-testid="schedule-workbench-page"
      className="h-full flex flex-col min-h-0 overflow-hidden bg-surface-canvas text-ink-primary"
    >
      <header className="shrink-0 border-b border-subtle bg-surface-panel/60 px-3 sm:px-6 py-2 lg:py-0 lg:h-12 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackHome}
            data-testid="schedule-back-home-btn"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Home</span>
          </button>
          <span className="h-4 w-px bg-subtle shrink-0" aria-hidden="true" />
          <h1 className="text-sm font-semibold tracking-tight text-ink-primary truncate">
            Schedule Lab
          </h1>
        </div>

        <SegmentedControl
          value={activeTab}
          onChange={handleTabChange}
          ariaLabel="Schedule Lab sections"
          className="w-full lg:w-auto overflow-x-auto max-w-full"
          options={SCHEDULE_TABS.map((tab) => ({
            value: tab.id,
            label: tab.label,
            testId: tab.testId,
          }))}
        />
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-3 pb-12 space-y-3">
          <StudyPlannerView
            inDrawer
            controlledTab={toPlannerSubTab(activeTab)}
            onTabChange={handleSubTabChange}
          />
        </div>
      </main>
    </section>
  );
});
