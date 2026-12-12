import { memo, useEffect, useState } from 'react';
import {
  Code2,
  Cpu,
  Database,
  Download,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  Waves,
} from 'lucide-react';
import {
  COURSE_CATALOG,
} from '../../data/courseCatalog';
import { isCourseVisibleInSwitcher } from '../../utils/governance/governancePolicy';
import type { CourseId } from '../../types/course';
import { useGovernanceState } from '../../context/governanceContext';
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
  rustCompletedCount?: number;
  rustTotalCount?: number;
  onGoHome: () => void;
  onSelectCourse: (courseId: CourseId, options?: { mathTab?: 'today' | 'cram' | 'bank' }) => void;
  onOpenPreferences: () => void;
}

export const AppNavRail = memo(function AppNavRail({
  isHomeView,
  isCramActive = false,
  activeCourseId,
  onGoHome,
  onSelectCourse,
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
  void isCramActive;

  return (
    <aside
      aria-label="Primary app navigation"
      data-testid="app-nav-rail"
      className={`hidden md:flex flex-col h-full shrink-0 bg-[var(--surface-panel)] border-r border-[var(--border-subtle)] transition-[width] duration-150 select-none ${
        collapsed ? 'w-[58px]' : 'w-[216px]'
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

      {/* Main Navigation Compartments */}
      <nav className="flex-1 min-h-0 overflow-y-auto px-2 py-3.5 space-y-5">
        <div className="space-y-1">
          {!collapsed && (
            <div className="px-2.5 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Workspace
            </div>
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              data-testid="nav-rail-home"
              onClick={onGoHome}
              title="Home"
              aria-current={isHomeView ? 'page' : undefined}
              className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 transition-colors relative ${
                collapsed ? 'justify-center px-0' : ''
              } ${
                isHomeView
                  ? 'bg-white/[0.1] text-white'
                  : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              {isHomeView && !collapsed && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r"
                  style={{ backgroundColor: 'var(--course-accent)' }}
                />
              )}
              <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span className="truncate">Home</span>}
            </button>
          </div>
        </div>

        {/* Courses Track List */}
        <div className="space-y-1.5">
          {!collapsed && (
            <div className="px-2.5 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Courses
            </div>
          )}
          <div className="space-y-0.5">
            {activeCourses.map((course) => {
              const Icon = COURSE_ICONS[course.id];
              const isSelected = !isHomeView && activeCourseId === course.id;

              return (
                <button
                  key={course.id}
                  type="button"
                  data-testid={`nav-rail-course-${course.id}`}
                  onClick={() => onSelectCourse(course.id)}
                  title={course.title}
                  aria-current={isSelected ? 'page' : undefined}
                  className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 transition-colors relative ${
                    collapsed ? 'justify-center px-0' : ''
                  } ${
                    isSelected
                      ? 'bg-white/[0.09] text-white'
                      : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r"
                      style={{ backgroundColor: course.accentColor }}
                    />
                  )}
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
      </nav>

      {/* Compact Utility Footer */}
      <div className="p-2 border-t border-[var(--border-subtle)] bg-[var(--surface-canvas)]/35 shrink-0 space-y-1">
        <AudioMuteToggleButton variant="rail" collapsed={collapsed} />

        {pwa.canInstall && (
          <button
            type="button"
            data-testid="nav-rail-install-pwa"
            onClick={() => void pwa.promptInstall()}
            title="Install Mastery Workbench as an offline app"
            className={`w-full min-h-8 px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-2.5 text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/[0.1] transition-colors ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">Install App</span>}
          </button>
        )}

        <div className={`flex items-center gap-1 ${collapsed ? 'flex-col' : 'justify-between'}`}>
          <button
            type="button"
            data-testid="nav-rail-whats-new"
            onClick={() => gov.openConsole('releases')}
            title={`What's new (v${gov.appVersion})`}
            aria-label={`What's new (v${gov.appVersion})`}
            className={`min-h-8 px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-2 text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] transition-colors ${
              collapsed ? 'w-full justify-center px-0' : 'flex-1 min-w-0'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
            {!collapsed && <span className="truncate">v{gov.appVersion}</span>}
          </button>

          <button
            type="button"
            data-testid="nav-rail-preferences"
            onClick={onOpenPreferences}
            title="Preferences"
            aria-label="Preferences"
            className={`min-h-8 p-1.5 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] inline-flex items-center justify-center transition-colors ${
              collapsed ? 'w-full' : ''
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {gov.isMaintainer && (
            <button
              type="button"
              data-testid="nav-rail-maintainer"
              onClick={() => gov.openConsole('health')}
              title="Maintainer Console"
              aria-label="Maintainer Console"
              className={`min-h-8 p-1.5 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] inline-flex items-center justify-center transition-colors ${
                collapsed ? 'w-full' : ''
              }`}
            >
              <Shield className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
});
