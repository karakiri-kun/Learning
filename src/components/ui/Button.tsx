import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  active?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'tactile-primary border border-transparent font-semibold hover:brightness-110',
  secondary:
    'bg-surface-elevated border border-strong text-ink-primary hover:bg-surface-interactive font-medium',
  ghost:
    'border border-transparent text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated font-medium',
  danger:
    'bg-rose-500/12 border border-rose-400/30 text-rose-200 hover:bg-rose-500/20 font-medium',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-2.5 py-1 text-xs gap-1.5',
  md: 'px-3.5 py-1.5 text-xs gap-1.5',
  icon: 'h-7 w-7 p-0 justify-center',
};

const ACTIVE_CLASSES: Record<ButtonVariant, string> = {
  primary: 'ring-1 ring-white/25',
  secondary: 'bg-surface-interactive text-ink-primary',
  ghost: 'bg-surface-elevated text-ink-primary',
  danger: 'bg-rose-500/25 border-rose-400/50 text-rose-100',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  active = false,
  type = 'button',
  style,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const mergedStyle =
    variant === 'primary'
      ? {
          backgroundColor: 'var(--course-accent)',
          color: 'var(--course-accent-fg)',
          ...style,
        }
      : style;

  const classes = [
    'inline-flex items-center rounded-lg whitespace-nowrap shrink-0 transition-colors disabled:opacity-50',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    active ? ACTIVE_CLASSES[variant] : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      {...rest}
      style={mergedStyle}
      data-active={active ? 'true' : undefined}
      className={classes}
    >
      {children}
    </button>
  );
}
