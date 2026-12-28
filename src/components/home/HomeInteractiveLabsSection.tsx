import { memo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronRight, FlaskConical, Pin, PinOff } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import {
  INTERACTIVE_LABS,
  loadPinnedLabIds,
  savePinnedLabIds,
  togglePinnedLabId,
  type InteractiveLabDescriptor,
  type InteractiveLabId,
} from '../../utils/labRegistry';
import { openUtilityOverlay } from '../../utils/ui/utilityOverlayBus';
import {
  resolveSymmetricalColumns,
  SymmetricalCardGrid,
  SymmetricalCardGridItem,
} from '../ui/SymmetricalCardGrid';

export const HomeInteractiveLabsSection = memo(function HomeInteractiveLabsSection() {
  const { pick } = useLanguage();
  const [pinnedIds, setPinnedIds] = useState<InteractiveLabId[]>(() => loadPinnedLabIds());
  const [expanded, setExpanded] = useState(false);

  const pinnedLabs = INTERACTIVE_LABS.filter((lab) => pinnedIds.includes(lab.id));
  const hasPinned = pinnedLabs.length > 0;
  const displayedLabs = hasPinned ? pinnedLabs : INTERACTIVE_LABS;
  const cols = resolveSymmetricalColumns(displayedLabs.length);

  const handleTogglePin = (labId: InteractiveLabId) => {
    setPinnedIds((prev) => {
      const next = togglePinnedLabId(prev, labId);
      savePinnedLabIds(next);
      return next;
    });
  };

  const renderLabCard = (lab: InteractiveLabDescriptor, isPinned: boolean) => (
    <SymmetricalCardGridItem key={lab.id} cols={cols} className="relative group">
      <button
        type="button"
        data-testid={`home-lab-card-${lab.id}`}
        onClick={() => openUtilityOverlay(lab.overlayId)}
        className="w-full h-full text-left rounded-2xl bg-surface-panel hover:bg-surface-elevated border border-subtle hover:border-strong p-4 flex flex-col justify-between gap-3 transition-colors"
      >
        <div className="space-y-1.5 pr-16">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-ink-secondary shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold text-ink-primary truncate">{lab.title}</span>
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">{lab.subtitle}</p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-[11px] font-medium text-ink-muted">{lab.badge}</span>
          <ArrowRight
            className="w-3.5 h-3.5 text-ink-muted group-hover:text-ink-primary group-hover:translate-x-0.5 shrink-0 transition-all"
            aria-hidden="true"
          />
        </div>
      </button>

      <button
        type="button"
        data-testid={`home-lab-pin-${lab.id}`}
        onClick={(event) => {
          event.stopPropagation();
          handleTogglePin(lab.id);
        }}
        aria-label={
          isPinned
            ? pick(`Unpin ${lab.title}`, `Lepas sematan ${lab.title}`)
            : pick(`Pin ${lab.title}`, `Sematkan ${lab.title}`)
        }
        className="absolute top-3.5 right-3.5 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-muted hover:text-ink-primary hover:bg-surface-interactive opacity-70 hover:opacity-100 transition-all"
      >
        {isPinned ? (
          <>
            <PinOff className="w-3 h-3" aria-hidden="true" />
            <span>{pick('Unpin', 'Lepas')}</span>
          </>
        ) : (
          <>
            <Pin className="w-3 h-3" aria-hidden="true" />
            <span>{pick('Pin', 'Semat')}</span>
          </>
        )}
      </button>
    </SymmetricalCardGridItem>
  );

  if (hasPinned) {
    return (
      <section
        aria-label={pick('Interactive Labs', 'Lab Interaktif')}
        data-testid="home-interactive-labs-section"
        className="space-y-4 pt-2"
      >
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
          {pick('Interactive Labs', 'Lab Interaktif')}
        </h2>
        <SymmetricalCardGrid itemCount={pinnedLabs.length} testId="home-interactive-labs-grid">
          {pinnedLabs.map((lab) => renderLabCard(lab, true))}
        </SymmetricalCardGrid>
      </section>
    );
  }

  return (
    <section
      aria-label={pick('Interactive Labs', 'Lab Interaktif')}
      data-testid="home-interactive-labs-section"
      className="space-y-3 pt-2"
    >
      <button
        type="button"
        data-testid="home-interactive-labs-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink-primary transition-colors"
      >
        {expanded ? (
          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span>
          {pick(
            `Interactive Labs (${INTERACTIVE_LABS.length} available)`,
            `Lab Interaktif (${INTERACTIVE_LABS.length} tersedia)`
          )}
        </span>
      </button>

      {expanded && (
        <SymmetricalCardGrid itemCount={INTERACTIVE_LABS.length} testId="home-interactive-labs-grid">
          {INTERACTIVE_LABS.map((lab) => renderLabCard(lab, false))}
        </SymmetricalCardGrid>
      )}
    </section>
  );
});
