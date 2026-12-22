import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface DarkSelectOption<T extends string> {
  value: T;
  label: string;
  triggerLabel?: string;
  description?: string;
  meta?: string;
  count?: number;
  disabled?: boolean;
}

interface DarkSelectProps<T extends string> {
  value: T;
  options: readonly DarkSelectOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  id?: string;
  className?: string;
  popoverClassName?: string;
  align?: 'left' | 'right';
  activeAccent?: boolean;
  emptyLabel?: string;
}

export function DarkSelect<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  id,
  className = '',
  popoverClassName = '',
  align = 'left',
  activeAccent = false,
  emptyLabel = 'No options available',
}: DarkSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listboxId = useId();

  const selectedIndex = useMemo(
    () => options.findIndex((opt) => opt.value === value),
    [options, value]
  );
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : options[0];

  const findNextEnabled = (startIdx: number, direction: 1 | -1): number => {
    if (options.length === 0) return -1;
    let idx = startIdx;
    for (let step = 0; step < options.length; step++) {
      idx = (idx + direction + options.length) % options.length;
      if (!options[idx]?.disabled) return idx;
    }
    return -1;
  };

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleWindowKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleWindowKeyDown);
    };
  }, [isOpen]);

  const openMenu = () => {
    const initialIdx =
      selectedIndex >= 0 && !options[selectedIndex]?.disabled
        ? selectedIndex
        : findNextEnabled(-1, 1);
    setHighlightedIdx(initialIdx);
    setIsOpen(true);
  };

  const commitSelection = (opt: DarkSelectOption<T>) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => findNextEnabled(prev < 0 ? -1 : prev, 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => findNextEnabled(prev < 0 ? 0 : prev, -1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setHighlightedIdx(findNextEnabled(-1, 1));
    } else if (e.key === 'End') {
      e.preventDefault();
      setHighlightedIdx(findNextEnabled(0, -1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const target = highlightedIdx >= 0 ? options[highlightedIdx] : null;
      if (target && !target.disabled) {
        commitSelection(target);
      }
    } else if (e.key === 'Tab') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        onClick={() => (isOpen ? setIsOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={`w-full px-2.5 py-1.5 text-xs rounded-[4px] border transition-colors flex items-center justify-between gap-2 text-left focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
          isOpen
            ? 'bg-surface-panel border-[var(--course-accent)]/80 text-white'
            : activeAccent
              ? 'bg-surface-panel border-[var(--course-accent)]/50 text-ink-primary hover:border-[var(--course-accent)]/75'
              : 'bg-surface-canvas border-subtle text-ink-primary hover:border-strong'
        }`}
      >
        <span className="truncate font-medium">
          {selectedOption ? selectedOption.triggerLabel ?? selectedOption.label : emptyLabel}
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          {selectedOption?.count !== undefined && (
            <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
              {selectedOption.count}
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-[var(--course-accent)]' : ''
            }`}
            aria-hidden="true"
          />
        </span>
      </button>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute z-40 mt-1 max-h-72 overflow-y-auto rounded-md bg-surface-panel border border-strong shadow-2xl shadow-black/60 p-1 space-y-0.5 ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${popoverClassName || 'min-w-full'}`}
        >
          {options.length === 0 ? (
            <div className="px-2.5 py-2 text-xs text-[var(--text-muted)]">{emptyLabel}</div>
          ) : (
            options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIdx;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled || undefined}
                  disabled={opt.disabled}
                  onMouseEnter={() => {
                    if (!opt.disabled) setHighlightedIdx(idx);
                  }}
                  onClick={() => commitSelection(opt)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-[4px] transition-colors flex items-start justify-between gap-2 ${
                    opt.disabled
                      ? 'opacity-40 cursor-not-allowed text-[var(--text-muted)]'
                      : isSelected
                        ? 'bg-surface-interactive text-white'
                        : isHighlighted
                          ? 'bg-surface-elevated text-ink-primary'
                          : 'text-ink-secondary hover:bg-surface-elevated hover:text-white'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-medium truncate">{opt.label}</span>
                      {opt.meta && (
                        <span className="font-mono text-[11px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
                          {opt.meta}
                        </span>
                      )}
                    </div>
                    {opt.description && (
                      <p className="text-[11px] leading-snug text-[var(--text-muted)] line-clamp-2">
                        {opt.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                    {opt.count !== undefined && (
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          opt.count === 0
                            ? 'text-ink-muted'
                            : isSelected
                              ? 'text-[var(--course-accent)]'
                              : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {opt.count}
                      </span>
                    )}
                    <span className="w-3.5 h-3.5 flex items-center justify-center">
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[var(--course-accent)]" aria-hidden="true" />
                      )}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
