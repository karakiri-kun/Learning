import { memo, useEffect, useState } from 'react';
import {
  Bell,
  CalendarClock,
  Code2,
  Cpu,
  Database,
  Download,
  Flame,
  Home,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  User,
  Waves,
} from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseCatalog';
import { isCourseVisibleInSwitcher } from '../../utils/governance/governancePolicy';
import type { CourseId } from '../../types/course';
import { useGovernanceState } from '../../context/governanceContext';
import {
  useCloudAccountState,
  usePlannerTopBarState,
} from '../../context/WorkbenchContext';
import { formatSecondsClock } from '../../utils/studyPlannerEngine';
import { usePwaInstallUpdate } from '../../hooks/usePwaInstallUpdate';
import { AudioMuteToggleButton } from './AudioMuteToggleButton';

const RAIL_STORAGE_KEY = 'rbw_app_nav_rail_collapsed_v1';

const COURSE_ICONS: Record<CourseId, typeof Sigma> = {
  probability: Sigma,
  'signals-systems': Waves,
  rust: Code2,
  ieee754: Cpu,
  'linear-algebra': Database,
};

interface AppNavRailProps {
  isHomeView: boolean;
  isCramActive?: boolean;
  activeCourseId: CourseId;
  onGoHome: () => void;
  onSelectCourse: (courseId: CourseId, options?: { mathTab?: 'today' | 'cram' | 'bank' }) => void;
  onOpenPlanner: () => void;
  onOpenProblemBank: () => void;
  onOpenPreferences: () => void;
}

export const AppNavRail = memo(function AppNavRail({
  isHomeView,
  isCramActive = false,
  activeCourseId,
  onGoHome,
  onSelectCourse,
  onOpenPlanner,
  onOpenProblemBank,
  onOpenPreferences,
}: AppNavRailProps) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(RAIL_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const planner = usePlannerTopBarState();
  const account = useCloudAccountState();
  const gov = useGovernanceState();
  const pwa = usePwaInstallUpdate();

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(RAIL_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b' && !e.shiftKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeCourses = COURSE_CATALOG.filter(
    (c) => c.status === 'active' && isCourseVisibleInSwitcher(c.id, gov.config, gov.isMaintainer)
  );
  const probVisible = isCourseVisibleInSwitcher('probability', gov.config, gov.isMaintainer);
  const snsVisible = isCourseVisibleInSwitcher('signals-systems', gov.config, gov.isMaintainer);
  const canShowCramShortcut = probVisible || snsVisible;
  const timerActive = planner.timer.phase !== 'idle';

  return (
    <aside
      aria-label="Primary app navigation"
      data-testid="app-nav-rail"
      className={`hidden md:flex flex-col h-full shrink-0 bg-[var(--surface-panel)] border-r border-[var(--border-subtle)] transition-[width] duration-150 select-none ${
        collapsed ? 'w-[56px]' : 'w-[220px]'
      }`}
    >
      {/* Brand + Collapse Toggle */}
      <div className="h-12 px-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-1.5 shrink-0">
        {!collapsed && (
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 min-w-0 px-1.5 py-1 rounded-md hover:bg-white/[0.05] text-left transition-colors"
          >
            <span className="w-5 h-5 rounded-[5px] bg-white/[0.08] border border-[var(--course-accent)] flex items-center justify-center text-[10px] font-mono font-bold text-[var(--course-accent)] shrink-0">
              M
            </span>
            <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
              Mastery Workbench
            </span>
          </button>
        )}
        <button
          type="button"
          data-testid="app-nav-rail-toggle"
          onClick={toggleCollapsed}
          title={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`p-1.5 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] transition-colors ${
            collapsed ? 'mx-auto' : ''
          }`}
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Main Nav Links */}
      <nav className="flex-1 min-h-0 overflow-y-auto px-2 py-3 space-y-4">
        <div className="space-y-0.5">
          <button
            type="button"
            data-testid="nav-rail-home"
            onClick={onGoHome}
            title="Home"
            aria-current={isHomeView ? 'page' : undefined}
            className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 transition-colors ${
              collapsed ? 'justify-center px-0' : ''
            } ${
              isHomeView
                ? 'bg-white/[0.1] text-white'
                : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">Home</span>}
          </button>

          {canShowCramShortcut && (
            <button
              type="button"
              data-testid="nav-rail-cram"
              aria-current={isCramActive && !isHomeView ? 'page' : undefined}
              onClick={() =>
                onSelectCourse(
                  activeCourseId === 'signals-systems' && snsVisible
                    ? 'signals-systems'
                    : activeCourseId === 'linear-algebra'
                      ? 'linear-algebra'
                      : activeCourseId === 'ieee754'
                        ? 'ieee754'
                        : probVisible
                          ? 'probability'
                          : 'signals-systems',
                  { mathTab: 'cram' }
                )
              }
              title={
                activeCourseId === 'signals-systems'
                  ? 'Signals & Systems 1-Day Cram'
                  : activeCourseId === 'linear-algebra'
                    ? 'Linear Algebra 1-Day Cram'
                    : activeCourseId === 'ieee754'
                      ? 'IEEE 754 1-Day Cram'
                      : 'Probability 1-Day Cram'
              }
              className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 transition-colors ${
                collapsed ? 'justify-center px-0' : ''
              } ${
                isCramActive && !isHomeView
                  ? 'bg-emerald-500/20 text-emerald-100'
                  : 'text-emerald-300/90 hover:text-emerald-200 hover:bg-emerald-500/[0.1]'
              }`}
            >
              <Flame className="w-4 h-4 shrink-0 text-emerald-400" aria-hidden="true" />
              {!collapsed && <span className="truncate">1-Day Cram</span>}
            </button>
          )}
        </div>

        {/* Courses */}
        <div className="space-y-1">
          {!collapsed && (
            <div className="px-2.5 text-[10.5px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Courses
            </div>
          )}
          <div className="space-y-0.5">
            {activeCourses.map((course) => {
              const Icon = COURSE_ICONS[course.id];
              const isSelected =
                !isHomeView &&
                activeCourseId === course.id &&
                !(
                  isCramActive &&
                  course.labMode === 'math'
                );
              return (
                <button
                  key={course.id}
                  type="button"
                  data-testid={`nav-rail-course-${course.id}`}
                  onClick={() => onSelectCourse(course.id)}
                  title={course.title}
                  aria-current={isSelected ? 'page' : undefined}
                  className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 transition-colors ${
                    collapsed ? 'justify-center px-0' : ''
                  } ${
                    isSelected
                      ? 'bg-white/[0.1] text-white'
                      : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon
                    className="w-4 h-4 shrink-0"
                    style={{ color: course.accentColor }}
                    aria-hidden="true"
                  />
                  {!collapsed && <span className="truncate">{course.shortTitle}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Utilities */}
        <div className="space-y-1">
          {!collapsed && (
            <div className="px-2.5 text-[10.5px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Tools
            </div>
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              data-testid="nav-rail-planner"
              onClick={onOpenPlanner}
              title="Study Plan"
              className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.05] transition-colors ${
                collapsed ? 'justify-center px-0' : ''
              }`}
            >
              <CalendarClock
                className={`w-4 h-4 shrink-0 ${timerActive ? 'text-amber-400' : ''}`}
                aria-hidden="true"
              />
              {!collapsed && (
                <span className="flex-1 text-left truncate">
                  {timerActive
                    ? `Plan · ${formatSecondsClock(planner.timer.remainingSeconds)}`
                    : 'Study Plan'}
                </span>
              )}
            </button>

            <button
              type="button"
              data-testid="nav-rail-bank"
              onClick={onOpenProblemBank}
              title="Problem Bank"
              className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.05] transition-colors ${
                collapsed ? 'justify-center px-0' : ''
              }`}
            >
              <Database className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span className="truncate">Problem Bank</span>}
            </button>

            <button
              type="button"
              data-testid="nav-rail-preferences"
              onClick={onOpenPreferences}
              title="Preferences"
              className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.05] transition-colors ${
                collapsed ? 'justify-center px-0' : ''
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span className="truncate">Preferences</span>}
            </button>

            <button
              type="button"
              data-testid="nav-rail-notifications"
              onClick={onOpenPlanner}
              title={planner.unreadCount > 0 ? `${planner.unreadCount} unread notifications` : 'Alerts & notifications'}
              className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.05] transition-colors ${
                collapsed ? 'justify-center px-0' : ''
              }`}
            >
              <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && (
                <span className="flex-1 text-left truncate flex items-center justify-between">
                  <span>Alerts</span>
                  {planner.unreadCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-mono">
                      {planner.unreadCount}
                    </span>
                  )}
                </span>
              )}
            </button>

            <AudioMuteToggleButton variant="rail" collapsed={collapsed} />

            {pwa.canInstall && (
              <button
                type="button"
                data-testid="nav-rail-install-pwa"
                onClick={() => void pwa.promptInstall()}
                title="Install Mastery Workbench as an offline app"
                className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/[0.1] transition-colors ${
                  collapsed ? 'justify-center px-0' : ''
                }`}
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate">Install App</span>}
              </button>
            )}

            <button
              type="button"
              data-testid="nav-rail-whats-new"
              onClick={() => gov.openConsole('releases')}
              title={`What's new (v${gov.appVersion})`}
              className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.05] transition-colors ${
                collapsed ? 'justify-center px-0' : ''
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0 text-emerald-400" aria-hidden="true" />
              {!collapsed && <span className="truncate">What&apos;s new</span>}
            </button>

            {gov.isMaintainer && (
              <button
                type="button"
                data-testid="nav-rail-maintainer"
                onClick={() => gov.openConsole('health')}
                title="Maintainer Console"
                className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.05] transition-colors ${
                  collapsed ? 'justify-center px-0' : ''
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                {!collapsed && <span className="truncate">Maintainer</span>}
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Bottom Account Footer */}
      <div className="p-2 border-t border-[var(--border-subtle)] shrink-0">
        {account.user ? (
          <div className={`flex items-center gap-2 px-1.5 py-1 ${collapsed ? 'justify-center' : 'justify-between'}`}>
            <div className="flex items-center gap-2 min-w-0">
              {account.user.photoUrl ? (
                <img
                  src={account.user.photoUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover shrink-0"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-white/[0.1] text-xs font-semibold flex items-center justify-center shrink-0">
                  {(account.user.displayName || account.user.email || 'U').charAt(0).toUpperCase()}
                </span>
              )}
              {!collapsed && (
                <span className="text-xs text-[var(--text-secondary)] truncate">
                  {account.user.displayName || account.user.email}
                </span>
              )}
            </div>
            {!collapsed && (
              <button
                type="button"
                onClick={() => void account.signOut()}
                title="Sign out"
                aria-label="Sign out"
                className="p-1 rounded text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06]"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void account.signIn()}
            disabled={account.isBusy}
            title="Sign in with Google to sync progress"
            className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06] flex items-center gap-2 transition-colors ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            <User className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>{account.isBusy ? 'Signing in…' : 'Sign in'}</span>}
          </button>
        )}
      </div>
    </aside>
  );
});
