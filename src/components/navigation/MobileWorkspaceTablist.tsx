import { type ComponentType } from 'react';
import { handleTablistKeyDown } from '../../utils/tablistKeyboard';

export interface MobileWorkspaceTabItem<T extends string> {
  id: T;
  label: string;
  Icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
}

export interface MobileWorkspaceTablistProps<T extends string> {
  ariaLabel: string;
  tabs: readonly MobileWorkspaceTabItem<T>[];
  activeTab: T;
  onSelectTab: (tab: T) => void;
}

/**
 * Compact 36px (`h-9`) mobile workspace pane switcher shared across code-lab and math workspaces.
 * Implements WAI-ARIA tablist semantics with roving tabIndex and arrow/Home/End navigation.
 */
export function MobileWorkspaceTablist<T extends string>({
  ariaLabel,
  tabs,
  activeTab,
  onSelectTab,
}: MobileWorkspaceTablistProps<T>) {
  const orderedIds = tabs.map((item) => item.id);

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={(e) => handleTablistKeyDown(e, orderedIds, activeTab, onSelectTab)}
      className="md:hidden h-9 flex items-center bg-[var(--surface-panel)] border-b border-[var(--border-subtle)] px-2 py-0.5 gap-1 shrink-0"
    >
      {tabs.map(({ id, label, Icon }) => {
        const isSelected = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelectTab(id)}
            className={`flex-1 min-h-7 py-1 text-xs font-medium rounded-[4px] flex items-center justify-center gap-1.5 transition-colors ${
              isSelected
                ? 'bg-[var(--surface-interactive)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
