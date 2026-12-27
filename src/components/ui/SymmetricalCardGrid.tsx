import type { ReactNode } from 'react';

export type SymmetricalColumnCount = 3 | 4;

export function resolveSymmetricalColumns(count: number): SymmetricalColumnCount {
  return count >= 4 && count % 4 === 0 ? 4 : 3;
}

export const SYMMETRICAL_CARD_ITEM_CLASS: Record<SymmetricalColumnCount, string> = {
  3: 'w-full sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)] flex',
  4: 'w-full sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-3rem)/4)] flex',
};

interface SymmetricalCardGridProps {
  itemCount: number;
  testId?: string;
  className?: string;
  children: ReactNode;
}

export function SymmetricalCardGrid({
  itemCount,
  testId,
  className,
  children,
}: SymmetricalCardGridProps) {
  const cols = resolveSymmetricalColumns(itemCount);
  const gridClass = className
    ? `flex flex-wrap justify-center gap-4 items-stretch ${className}`
    : 'flex flex-wrap justify-center gap-4 items-stretch';

  return (
    <div data-testid={testId} data-symmetrical-cols={cols} className={gridClass}>
      {children}
    </div>
  );
}

interface SymmetricalCardGridItemProps {
  cols: SymmetricalColumnCount;
  className?: string;
  children: ReactNode;
}

export function SymmetricalCardGridItem({
  cols,
  className,
  children,
}: SymmetricalCardGridItemProps) {
  const itemClass = className
    ? `${SYMMETRICAL_CARD_ITEM_CLASS[cols]} ${className}`
    : SYMMETRICAL_CARD_ITEM_CLASS[cols];

  return <div className={itemClass}>{children}</div>;
}
