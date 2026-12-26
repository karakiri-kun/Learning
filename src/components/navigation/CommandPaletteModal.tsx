import { memo, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AlertTriangle, BookOpen, Command, CornerDownLeft, Layers, Search, Zap } from 'lucide-react';
import { OverlayShell } from '../ui/OverlayShell';
import {
  buildCommandPaletteItems,
  filterCommandPaletteItems,
  type CommandPaletteItem,
  type CommandPaletteItemKind,
} from '../../utils/commandPaletteIndex';

export interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectItem: (item: CommandPaletteItem) => void;
}

const KIND_META: Record<CommandPaletteItemKind, { label: string; chipClass: string }> = {
  course: { label: 'Course', chipClass: 'bg-tone-info/15 text-tone-info border-tone-info/30' },
  topic: { label: 'Topic', chipClass: 'bg-tone-ok/15 text-tone-ok border-tone-ok/30' },
  'rust-error': { label: 'Rust Error', chipClass: 'bg-tone-error/15 text-tone-error border-tone-error/30' },
  action: { label: 'Action', chipClass: 'bg-tone-warn/15 text-tone-warn border-tone-warn/30' },
};

function renderKindIcon(kind: CommandPaletteItemKind) {
  if (kind === 'course') return <Layers className="w-3.5 h-3.5 text-tone-info shrink-0" aria-hidden="true" />;
  if (kind === 'topic') return <BookOpen className="w-3.5 h-3.5 text-tone-ok shrink-0" aria-hidden="true" />;
  if (kind === 'rust-error') return <AlertTriangle className="w-3.5 h-3.5 text-tone-error shrink-0" aria-hidden="true" />;
  return <Zap className="w-3.5 h-3.5 text-tone-warn shrink-0" aria-hidden="true" />;
}

export const CommandPaletteModal = memo(function CommandPaletteModal({
  isOpen,
  onClose,
  onSelectItem,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const allItems = useMemo(() => buildCommandPaletteItems(), []);
  const filteredItems = useMemo(
    () => filterCommandPaletteItems(allItems, query, 14),
    [allItems, query]
  );
  const safeActiveIndex =
    filteredItems.length > 0 ? Math.min(activeIndex, filteredItems.length - 1) : 0;

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onEscape);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onEscape);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    listRef.current
      .querySelector<HTMLElement>(`[data-palette-index="${safeActiveIndex}"]`)
      ?.scrollIntoView?.({ block: 'nearest' });
  }, [isOpen, safeActiveIndex]);

  const executeItem = useCallback(
    (item: CommandPaletteItem) => {
      onSelectItem(item);
      onClose();
    },
    [onClose, onSelectItem]
  );

  const handleInputKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (filteredItems.length > 0) setActiveIndex((prev) => (prev + 1) % filteredItems.length);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (filteredItems.length > 0) {
          setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
        }
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const chosen = filteredItems[safeActiveIndex];
        if (chosen) executeItem(chosen);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    },
    [executeItem, filteredItems, onClose, safeActiveIndex]
  );

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command and Knowledge Palette"
      data-testid="command-palette-backdrop"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-16 sm:pt-24 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="w-full max-w-2xl" onClick={(event) => event.stopPropagation()}>
        <OverlayShell
          title="Command & Knowledge Palette"
          icon={<Command className="w-3.5 h-3.5 text-ink-secondary" aria-hidden="true" />}
          headerExtra={
            <kbd className="rounded border border-strong bg-surface-elevated px-1.5 py-0.5 font-mono text-xs text-ink-muted">
              Ctrl+K
            </kbd>
          }
          onClose={onClose}
          closeAriaLabel="Close command palette"
          data-testid="command-palette-modal"
          className="max-h-[72vh]"
        >
          <div className="flex items-center gap-2.5 border-b border-subtle bg-surface-panel px-3.5 py-2.5">
            <Search className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleInputKeyDown}
              data-testid="command-palette-input"
              aria-label="Search courses, topics, Rust errors, or actions"
              placeholder="Jump to any course, topic, Rust error (E0308), or action..."
              className="w-full bg-transparent text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
            />
          </div>

          <div
            ref={listRef}
            role="listbox"
            aria-label="Command palette results"
            className="flex-1 overflow-y-auto divide-y divide-subtle/60 p-1.5"
          >
            {filteredItems.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-ink-muted">
                No matching courses, topics, Rust errors, or actions for &ldquo;{query.trim()}&rdquo;.
              </div>
            ) : (
              filteredItems.map((item, index) => {
                const isSelected = index === safeActiveIndex;
                const kindMeta = KIND_META[item.kind];
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-palette-index={index}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => executeItem(item)}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-surface-interactive text-ink-primary'
                        : 'text-ink-secondary hover:bg-surface-elevated'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="mt-0.5">{renderKindIcon(item.kind)}</span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-ink-primary">
                            {item.title}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-medium ${kindMeta.chipClass}`}
                          >
                            {kindMeta.label}
                          </span>
                          {item.badge && (
                            <span className="inline-flex items-center rounded-md border border-strong bg-surface-elevated px-1.5 py-0.5 font-mono text-xs text-ink-secondary">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-ink-muted">{item.subtitle}</p>
                      </div>
                    </div>

                    {isSelected && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-strong bg-surface-panel px-2 py-1 font-mono text-xs text-ink-secondary shrink-0">
                        Enter
                        <CornerDownLeft className="w-3 h-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-subtle bg-surface-panel px-3.5 py-2 text-xs text-ink-muted">
            <div className="flex items-center gap-3">
              <span>↑↓ Navigate</span>
              <span>↵ Open</span>
              <span>Esc Close</span>
            </div>
            <span>{filteredItems.length} shown</span>
          </div>
        </OverlayShell>
      </div>
    </div>
  );
});
