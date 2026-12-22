import type { HTMLAttributes } from 'react';

export type SurfaceCardElevation = 'panel' | 'elevated' | 'inset';
export type SurfaceCardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface SurfaceCardProps extends HTMLAttributes<HTMLDivElement> {
  elevation?: SurfaceCardElevation;
  padding?: SurfaceCardPadding;
}

const ELEVATION_CLASSES: Record<SurfaceCardElevation, string> = {
  panel: 'bg-surface-panel border border-subtle rounded-2xl',
  elevated: 'bg-surface-elevated border border-subtle rounded-xl',
  inset: 'bg-surface-canvas/70 border border-subtle rounded-xl',
};

const PADDING_CLASSES: Record<SurfaceCardPadding, string> = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-5',
};

export function SurfaceCard({
  elevation = 'panel',
  padding = 'md',
  className = '',
  children,
  ...rest
}: SurfaceCardProps) {
  const classes = [ELEVATION_CLASSES[elevation], PADDING_CLASSES[padding], className]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}
