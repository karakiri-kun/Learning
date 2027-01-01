import type { ReactNode } from 'react';

export interface SegmentedControlOption<T extends string> {
  value: T;
  label: ReactNode;
  testId?: string;
  badge?: ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedControlOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  className?: string;
}

const ITEM_SIZE_CLASSES = {
  sm: 'px-2.5 py-1 text-xs gap-1.5',
  md: 'px-3 py-1.5 text-xs gap-2',
} as const;

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'sm',
  className = '',
}: SegmentedControlProps<T>) {
  const containerClasses = [
    'inline-flex items-center gap-1 p-1 rounded-xl bg-surface-canvas/80 border border-subtle shrink-0',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div role="tablist" aria-label={ariaLabel} className={containerClasses}>
      {options.map((option) => {
        const selected = option.value === value;
        const itemClasses = [
          'inline-flex items-center justify-center rounded-lg border font-medium whitespace-nowrap transition-colors cursor-pointer',
          ITEM_SIZE_CLASSES[size],
          selected
            ? 'bg-surface-elevated text-ink-primary border-strong'
            : 'border-transparent text-ink-muted hover:text-ink-primary hover:bg-surface-elevated/50',
        ].join(' ');

        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            data-testid={option.testId}
            onClick={() => onChange(option.value)}
            className={itemClasses}
          >
            {option.label}
            {option.badge}
          </button>
        );
      })}
    </div>
  );
}
