import { useMemo, useState } from 'react';
import type { TensionLens } from '../../types/interpretive.ts';
import { SegmentedControl, type SegmentedControlOption } from '../ui/SegmentedControl';
import { SurfaceCard } from '../ui/SurfaceCard';

export interface TensionLensExplorerProps {
  lenses: readonly TensionLens[];
}

export function TensionLensExplorer({ lenses }: TensionLensExplorerProps) {
  const [selectedLensId, setSelectedLensId] = useState<string>(() => lenses[0]?.id ?? '');

  const activeLens = useMemo(
    () => lenses.find((lens) => lens.id === selectedLensId) ?? lenses[0] ?? null,
    [lenses, selectedLensId]
  );

  const options = useMemo<readonly SegmentedControlOption<string>[]>(
    () =>
      lenses.map((lens) => ({
        value: lens.id,
        label: lens.label,
        testId: `tension-lens-tab-${lens.id}`,
      })),
    [lenses]
  );

  if (!activeLens) return null;

  return (
    <SurfaceCard elevation="panel" padding="lg" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-ink-muted font-medium">
            Tension Lenses
          </p>
          <p className="text-xs text-ink-secondary mt-0.5">
            Compare multiple angles without choosing a single final verdict.
          </p>
        </div>
        <SegmentedControl
          ariaLabel="Interpretive tension lenses"
          options={options}
          value={activeLens.id}
          onChange={setSelectedLensId}
          size="sm"
        />
      </div>

      <SurfaceCard
        elevation="elevated"
        padding="md"
        data-testid={`tension-lens-panel-${activeLens.id}`}
        className="max-w-[66ch] space-y-2"
      >
        <h4 className="text-sm font-semibold text-ink-primary">{activeLens.question}</h4>
        <p className="text-sm leading-relaxed text-ink-secondary">{activeLens.angle}</p>
      </SurfaceCard>
    </SurfaceCard>
  );
}
