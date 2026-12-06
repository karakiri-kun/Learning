import { type ComponentType, type ReactNode } from 'react';
import { Columns2, Maximize2 } from 'lucide-react';
import { handleTablistKeyDown } from '../../utils/tablistKeyboard';

export interface WorkspaceTabItem<T extends string> {
  id: T;
  label: string;
  testId: string;
  guideTarget?: string;
  Icon: ComponentType<{ className?: string; style?: React.CSSProperties; 'aria-hidden'?: boolean | 'true' | 'false' }>;
}

export interface WorkspacePaneTabBarProps<T extends string> {
  ariaLabel: string;
  tabs: readonly WorkspaceTabItem<T>[];
  activeTab: T;
  onSelectTab: (tab: T) => void;
  rightSlot?: ReactNode;
  isPaneExpanded?: boolean;
  onToggleExpandPane?: () => void;
  expandAriaLabel?: string;
}

/**
 * Shared 40px single-row workspace navigation tab bar with WAI-ARIA roving tabIndex,
 * arrow/Home/End keyboard navigation, course-accent active underline, and Alt+Z expand toggle.
 */
export function WorkspacePaneTabBar<T extends string>({
  ariaLabel,
  tabs,
  activeTab,
  onSelectTab,
  rightSlot,
  isPaneExpanded = false,
  onToggleExpandPane,
  expandAriaLabel = 'Expand learning pane',
}: WorkspacePaneTabBarProps<T>) {
  const orderedIds = tabs.map((item) => item.id);

  return (
    <div className="h-10 px-3 @[440px]:px-4 border-b border-[var(--border-subtle)] bg-[var(--surface-panel)] flex items-center justify-between gap-2 shrink-0 min-w-0">
      <div
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={(e) => handleTablistKeyDown(e, orderedIds, activeTab, onSelectTab)}
        className="flex items-center gap-2.5 @[480px]:gap-3.5 h-full min-w-0 overflow-x-auto"
      >
        {tabs.map(({ id, label, testId, guideTarget, Icon }) => {
          const isSelected = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              data-testid={testId}
              data-guide-target={guideTarget}
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onSelectTab(id)}
              style={isSelected ? { borderColor: 'var(--course-accent)' } : undefined}
              className={`h-full px-0.5 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                isSelected
                  ? 'text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon
                className="w-3.5 h-3.5 shrink-0"
                style={isSelected ? { color: 'var(--course-accent)' } : undefined}
                aria-hidden="true"
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {rightSlot}

        {onToggleExpandPane && (
          <button
            type="button"
            onClick={onToggleExpandPane}
            aria-pressed={isPaneExpanded}
            aria-label={isPaneExpanded ? 'Restore split view' : expandAriaLabel}
            title={isPaneExpanded ? 'Restore split view (Alt+Z)' : 'Expand pane (Alt+Z)'}
            className={`hidden md:inline-flex items-center gap-1 min-h-8 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              isPaneExpanded
                ? 'bg-white/[0.1] text-white'
                : 'text-[#98A1B3] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {isPaneExpanded ? (
              <>
                <Columns2
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: 'var(--course-accent)' }}
                  aria-hidden="true"
                />
                <span>Split</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden @[560px]:inline">Expand</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
