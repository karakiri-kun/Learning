import { lazy, memo, Suspense } from 'react';
import {
  CalendarClock,
  Download,
  Headphones,
  Lock,
  Pause,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  Timer,
} from 'lucide-react';
import {
  usePlannerTopBarState,
  useShellState,
} from '../context/WorkbenchContext';
import { useCourseHubState } from '../context/courseHubContext';
import { selectCourseProgressViewModel } from '../hooks/progress/courseDisplayMeta';
import { usePwaInstallUpdate } from '../hooks/usePwaInstallUpdate';
import { formatSecondsClock } from '../utils/formatClock';
import { resolveTopBarAdaptiveState } from '../utils/ui/adaptiveShellState';
import { useLanguage } from '../hooks/useLanguage';
import { AudioMuteToggleButton } from './navigation/AudioMuteToggleButton';
import { LanguageToggleButton } from './navigation/LanguageToggleButton';
import { TopBarAccountControl } from './navigation/TopBarAccountControl';
import { CourseSwitcher } from './CourseSwitcher';

const NotificationCenterPopover = lazy(() =>
  import('./planner/NotificationCenterPopover').then((m) => ({
    default: m.NotificationCenterPopover,
  }))
);

interface TopBarProps {
  isHomeView?: boolean;
  activeContextLabel?: string;
  totalLessons: number;
  completedCount: number;
  rustCompletedCount?: number;
  ieeeCompletedCount?: number;
  pendingUpgradeCount?: number;
  onGoHome?: () => void;
  onSelectCourse?: (courseId: import('../types/course').CourseId) => void;
  onOpenUpgradeChecklist?: () => void;
  onOpenRulesModal: () => void;
  onPrefetchRulesModal?: () => void;
  isAudioOpen?: boolean;
  isAudioActive?: boolean;
  onToggleAudio?: () => void;
}

const TopBarPlannerControls = memo(function TopBarPlannerControls({
  isHomeView,
}: {
  isHomeView: boolean;
}) {
  const {
    timer,
    enforcementMode,
    notifications,
    unreadCount,
    notificationPrefs,
    onOpenPlanTab,
    onPauseTimer,
    onResumeTimer,
    onMarkRead,
    onMarkAllRead,
    onClearAll,
    onToggleMute1h,
    onTriggerAction,
  } = usePlannerTopBarState();

  const { t } = useLanguage();
  const barState = resolveTopBarAdaptiveState({
    isHomeView,
    timerActive: timer.phase !== 'idle',
    notificationCount: notifications.length,
    unreadCount,
  });

  return (
    <>
      {barState.showLiveTimerPill && (
        <div
          data-testid="topbar-live-timer"
          style={
            timer.phase !== 'break'
              ? {
                  borderColor: 'color-mix(in srgb, var(--course-accent) 60%, transparent)',
                  backgroundColor: 'color-mix(in srgb, var(--course-accent) 14%, var(--surface-panel))',
                }
              : undefined
          }
          className={`h-8 flex items-center gap-1.5 pl-2.5 pr-1 rounded-md border text-xs font-mono tabular-nums whitespace-nowrap shrink-0 ${
            timer.phase === 'break'
              ? 'bg-sky-500/10 border-sky-500/35 text-sky-200'
              : 'text-ink-primary'
          }`}
        >
          <button
            type="button"
            data-testid="topbar-open-plan-btn"
            onClick={onOpenPlanTab}
            title={t('nav.openActiveTimerTitle')}
            aria-label={t('nav.openActiveTimerTitle')}
            className="h-7 flex items-center gap-1.5 hover:text-white transition-colors"
          >
            {enforcementMode === 'strict' && timer.phase === 'focus' && timer.isRunning ? (
              <Lock
                className="w-3 h-3"
                style={{ color: 'var(--course-accent)' }}
                aria-hidden="true"
              />
            ) : (
              <Timer
                className="w-3.5 h-3.5"
                style={{ color: 'var(--course-accent)' }}
                aria-hidden="true"
              />
            )}
            <span>{formatSecondsClock(timer.remainingSeconds)}</span>
            {timer.activeBlockTitle && (
              <span className="hidden xl:inline text-xs font-sans text-ink-secondary max-w-[160px] truncate">
                · {timer.activeBlockTitle}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={timer.isRunning ? onPauseTimer : onResumeTimer}
            aria-label={timer.isRunning ? t('nav.pauseFocusTimer') : t('nav.resumeFocusTimer')}
            className="h-7 w-7 inline-flex items-center justify-center rounded hover:bg-surface-interactive text-ink-primary"
          >
            {timer.isRunning ? (
              <Pause className="w-3 h-3" aria-hidden="true" />
            ) : (
              <Play className="w-3 h-3 fill-current" aria-hidden="true" />
            )}
          </button>
        </div>
      )}

      {barState.showStaticStudyPlanButton && (
        <button
          type="button"
          data-testid="topbar-open-plan-btn"
          onClick={onOpenPlanTab}
          title={t('nav.openStudyPlanTitle')}
          aria-label={t('nav.openStudyPlan')}
          className="h-8 px-2.5 text-xs font-medium text-ink-secondary hover:text-ink-primary bg-surface-elevated/70 hover:bg-surface-interactive border border-subtle rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
        >
          <CalendarClock
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: 'var(--course-accent)' }}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">{t('nav.studyPlan')}</span>
        </button>
      )}

      {barState.showNotificationBell && (
        <Suspense fallback={null}>
          <NotificationCenterPopover
            notifications={notifications}
            unreadCount={unreadCount}
            prefs={notificationPrefs}
            onMarkRead={onMarkRead}
            onMarkAllRead={onMarkAllRead}
            onClearAll={onClearAll}
            onToggleMute1h={onToggleMute1h}
            onTriggerAction={(action) => onTriggerAction(action)}
            onOpenPlannerSettings={onOpenPlanTab}
          />
        </Suspense>
      )}
    </>
  );
});

export const TopBar = memo(function TopBar({
  isHomeView = false,
  activeContextLabel,
  totalLessons,
  completedCount,
  rustCompletedCount = completedCount,
  ieeeCompletedCount = 0,
  pendingUpgradeCount = 0,
  onGoHome,
  onSelectCourse,
  onOpenUpgradeChecklist,
  onOpenRulesModal,
  onPrefetchRulesModal,
  isAudioOpen = false,
  isAudioActive = false,
  onToggleAudio,
}: TopBarProps) {
  const { activeCourseId, activeCourse, mathProgressByCourse } = useCourseHubState();
  const { onGuardedSelectCourse } = useShellState();
  const pwa = usePwaInstallUpdate();
  const { t } = useLanguage();

  const isCodeLab = activeCourse.labMode === 'rustc';
  const showUpgradeCheck =
    isCodeLab && pendingUpgradeCount > 0 && completedCount > 0 && onOpenUpgradeChecklist;

  const { progressByCourse } = selectCourseProgressViewModel({
    activeCourseId,
    activeCourseLabMode: activeCourse.labMode,
    activeCourseCode: activeCourse.courseCode,
    completedCount,
    totalLessons,
    rustCompletedCount,
    ieeeCompletedCount,
    mathProgressByCourse,
  });

  return (
    <header
      data-testid="app-top-shell"
      className="h-12 shrink-0 bg-surface-panel border-b border-subtle px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4 relative z-30"
    >
      {/* Left Navigation: Brand Home + Course Switcher Breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 min-w-0">
        <button
          type="button"
          data-testid="topbar-home-btn"
          onClick={onGoHome}
          aria-label={`${t('brand.name')} ${t('nav.home')}`}
          title={t('nav.home')}
          className="h-8 px-1.5 rounded-md inline-flex items-center gap-2 shrink-0 text-xs font-semibold text-ink-primary hover:bg-surface-elevated transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
        >
          <span className="w-5 h-5 rounded-[5px] bg-surface-elevated border border-[var(--course-accent)] flex items-center justify-center text-[11px] font-mono font-bold text-[var(--course-accent)] shrink-0">
            M
          </span>
          <span className={isHomeView ? 'inline' : 'hidden sm:inline'}>
            Mastery Workbench
          </span>
        </button>

        {!isHomeView && (
          <>
            <span aria-hidden="true" className="text-white/20 select-none">
              /
            </span>

            <CourseSwitcher
              activeCourseId={activeCourseId}
              progressByCourse={progressByCourse}
              onSelectCourse={(targetCourseId) => {
                if (onSelectCourse) {
                  onSelectCourse(targetCourseId);
                } else {
                  onGuardedSelectCourse(targetCourseId);
                }
              }}
            />

            {activeContextLabel && (
              <>
                <span aria-hidden="true" className="hidden md:inline text-white/20 select-none">
                  /
                </span>
                <span className="hidden md:inline font-mono text-xs text-ink-muted truncate max-w-[220px]">
                  {activeContextLabel}
                </span>
              </>
            )}
          </>
        )}
      </div>

      {/* Right Global Utility Compartment */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 min-w-0">
        {showUpgradeCheck && (
          <button
            type="button"
            data-testid="topbar-upgrade-indicator"
            onClick={onOpenUpgradeChecklist}
            title={t('nav.updatedStepsTitle')}
            aria-label={`${pendingUpgradeCount} ${pendingUpgradeCount === 1 ? t('nav.updatedStep') : t('nav.updatedSteps')}`}
            className="h-8 px-2.5 text-xs font-medium text-amber-300 bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/25 rounded-md whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors"
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {pendingUpgradeCount} {pendingUpgradeCount === 1 ? t('nav.updatedStep') : t('nav.updatedSteps')}
            </span>
          </button>
        )}

        <TopBarPlannerControls isHomeView={isHomeView} />

        {pwa.canInstall && (
          <button
            type="button"
            data-testid="topbar-install-pwa"
            onClick={() => void pwa.promptInstall()}
            title={t('nav.installTitle')}
            aria-label={t('nav.installApp')}
            className="h-8 px-2 rounded-md text-xs font-medium text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/[0.1] inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">{t('nav.install')}</span>
          </button>
        )}

        <LanguageToggleButton variant="topbar" />

        {onToggleAudio && (
          <button
            type="button"
            data-testid="topbar-focus-audio-btn"
            onClick={onToggleAudio}
            aria-pressed={isAudioOpen}
            aria-label="Focus Audio Player"
            title="Focus Audio Player"
            className={`relative h-8 w-8 rounded-md text-xs font-medium inline-flex items-center justify-center shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)] ${
              isAudioOpen
                ? 'bg-surface-interactive text-ink-primary'
                : 'text-ink-muted hover:text-ink-primary hover:bg-surface-elevated'
            }`}
          >
            <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
            {isAudioActive && (
              <span
                aria-hidden="true"
                style={{ backgroundColor: 'var(--course-accent)' }}
                className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full"
              />
            )}
          </button>
        )}

        <AudioMuteToggleButton variant="topbar" />

        <button
          type="button"
          data-testid="topbar-preferences-btn"
          onClick={onOpenRulesModal}
          onPointerEnter={() => onPrefetchRulesModal?.()}
          onFocus={() => onPrefetchRulesModal?.()}
          aria-label={t('nav.preferences')}
          title={t('nav.preferences')}
          className="h-8 px-2 text-xs font-medium text-ink-muted hover:text-ink-primary hover:bg-surface-elevated rounded-md whitespace-nowrap shrink-0 inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <span aria-hidden="true" className="hidden sm:inline-block w-px h-4 bg-white/[0.08] mx-0.5" />

        <TopBarAccountControl />
      </div>
    </header>
  );
});
