import { memo, useMemo, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import type { OutcomeGridScenario, OutcomeGridSpec } from './types';

interface OutcomeGridLabProps {
  spec: OutcomeGridSpec;
  onInteract?: () => void;
}

type TileKind = 'both' | 'a-only' | 'b-only' | 'neither';

function buildGridTiles(scenario: OutcomeGridScenario): readonly TileKind[] {
  const total = Math.max(1, scenario.totalCells);
  const both = Math.max(0, Math.min(scenario.overlapAB, scenario.highlightA, scenario.highlightB, total));
  const bOnly = Math.max(0, Math.min(scenario.highlightB - both, total - both));
  const aOnly = Math.max(0, Math.min(scenario.highlightA - both, total - both - bOnly));
  const tiles: TileKind[] = [];
  for (let i = 0; i < total; i += 1) {
    if (i < both) tiles.push('both');
    else if (i < both + bOnly) tiles.push('b-only');
    else if (i < both + bOnly + aOnly) tiles.push('a-only');
    else tiles.push('neither');
  }
  return tiles;
}

const TILE_CLASS: Record<TileKind, string> = {
  both: 'bg-emerald-500/80 border-emerald-300/80 shadow-[0_0_8px_rgba(52,211,153,0.28)]',
  'a-only': 'bg-sky-500/75 border-sky-300/75',
  'b-only': 'bg-amber-500/70 border-amber-300/70',
  neither: 'bg-white/[0.06] border-white/[0.1]',
};

export const OutcomeGridLab = memo(function OutcomeGridLab({
  spec,
  onInteract,
}: OutcomeGridLabProps) {
  const first = spec.scenarios[0];
  const [selectedId, setSelectedId] = useState(first?.id ?? '');
  const [zoomB, setZoomB] = useState(Boolean(first?.defaultZoomB));

  const active = spec.scenarios.find((s) => s.id === selectedId) ?? first;
  const tiles = useMemo(() => (active ? buildGridTiles(active) : []), [active]);
  if (!active) return null;

  const total = Math.max(1, active.totalCells);
  const bothCount = Math.max(0, Math.min(active.overlapAB, active.highlightA, active.highlightB, total));
  const activeCount = zoomB ? bothCount : active.highlightA;
  const denom = zoomB ? Math.max(1, active.highlightB) : total;
  const pct = Math.round((activeCount / denom) * 100);
  const cols = Math.max(1, Math.min(active.cols, total));

  const handleSelectScenario = (scenario: OutcomeGridScenario) => {
    setSelectedId(scenario.id);
    setZoomB(Boolean(scenario.defaultZoomB));
    onInteract?.();
  };

  const handleToggleZoom = () => {
    setZoomB((prev) => !prev);
    onInteract?.();
  };

  return (
    <div data-testid="outcome-grid-lab" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-2 flex-1 min-w-0">
          {spec.promptLabel && (
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              {spec.promptLabel}
            </div>
          )}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Choose an outcome grid scenario">
            {spec.scenarios.map((scenario) => {
              const isSelected = scenario.id === active.id;
              return (
                <button
                  key={scenario.id}
                  type="button"
                  aria-pressed={isSelected}
                  data-testid={`outcome-grid-scenario-${scenario.id}`}
                  onClick={() => handleSelectScenario(scenario)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-mono font-semibold transition-colors ${
                    isSelected
                      ? 'bg-sky-500/20 border-sky-400/75 text-white shadow-[0_0_14px_rgba(56,189,248,0.18)]'
                      : 'bg-white/[0.03] border-white/[0.08] text-[var(--text-secondary)] hover:bg-white/[0.07] hover:text-white'
                  }`}
                >
                  {scenario.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          aria-pressed={zoomB}
          data-testid="outcome-grid-zoom-toggle"
          onClick={handleToggleZoom}
          className={`shrink-0 self-start sm:self-end rounded-xl border px-3.5 py-2 text-xs font-mono font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
            zoomB
              ? 'bg-amber-500/20 border-amber-400/75 text-amber-100 shadow-[0_0_14px_rgba(251,191,36,0.18)]'
              : 'bg-white/[0.04] border-white/[0.12] text-white/90 hover:bg-white/[0.09]'
          }`}
        >
          {zoomB ? (
            <>
              <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Zoomed Into {active.labelB}</span>
            </>
          ) : (
            <>
              <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Zoom Into {active.labelB}</span>
            </>
          )}
        </button>
      </div>

      {/* 2D CSS Outcome Tile Grid + Live Count Readout */}
      <div className="rounded-2xl bg-[#090D14] border border-white/[0.08] p-3.5 sm:p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
          <div data-testid="outcome-grid-readout" className="text-sm sm:text-base font-mono font-bold text-white">
            <span>{activeCount} of {denom} tiles</span>
            <span className="ml-2 text-xs font-medium text-emerald-300">({pct}%)</span>
          </div>
          <div className="text-[11px] font-mono text-[var(--text-muted)]">
            {zoomB
              ? `Full world (${total}) dimmed — keeping only ${active.labelB} (${active.highlightB})`
              : `Full World (${total} total outcomes)`}
          </div>
        </div>

        <div
          role="img"
          aria-label={`${activeCount} of ${denom} tiles highlighted (${active.labelA} inside ${zoomB ? active.labelB : 'full world'})`}
          className="grid gap-1.5 mx-auto"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            maxWidth: `${Math.min(560, Math.max(220, cols * 46))}px`,
          }}
        >
          {tiles.map((kind, idx) => {
            const dimmed = zoomB && kind !== 'both' && kind !== 'b-only';
            return (
              <div
                key={idx}
                className={`h-7 sm:h-8 rounded-md border transition-all duration-200 ${TILE_CLASS[kind]} ${
                  dimmed ? 'opacity-15 scale-95 saturate-0' : 'opacity-100 scale-100'
                }`}
              />
            );
          })}
        </div>

        {/* Color Legend */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] font-mono text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/85 border border-emerald-300/80" aria-hidden="true" />
            <span>Both ({bothCount})</span>
          </span>
          <span className={`inline-flex items-center gap-1.5 ${zoomB ? 'opacity-40' : ''}`}>
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-500/80 border border-sky-300/80" aria-hidden="true" />
            <span>{active.labelA} only ({Math.max(0, active.highlightA - bothCount)})</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/75 border border-amber-300/75" aria-hidden="true" />
            <span>{active.labelB} only ({Math.max(0, active.highlightB - bothCount)})</span>
          </span>
          <span className={`inline-flex items-center gap-1.5 ${zoomB ? 'opacity-40' : ''}`}>
            <span className="w-2.5 h-2.5 rounded-sm bg-white/[0.08] border border-white/[0.14]" aria-hidden="true" />
            <span>Neither ({Math.max(0, total - active.highlightA - active.highlightB + bothCount)})</span>
          </span>
        </div>

        {/* Plain-English Takeaway FIRST, subtle formal overlay SECOND */}
        <div
          data-testid="outcome-grid-callout"
          className={`rounded-xl border p-3 sm:p-3.5 space-y-2 transition-colors ${
            zoomB ? 'bg-amber-500/12 border-amber-400/40' : 'bg-sky-500/12 border-sky-400/40'
          }`}
        >
          <p className="text-xs sm:text-[13px] text-white/90 leading-relaxed">
            {active.plainTakeaway}
          </p>
          {active.formalOverlay && (
            <div className="pt-1 border-t border-white/10">
              <span className="inline-block rounded-lg bg-[#090D14]/65 border border-white/10 px-2.5 py-1 text-[11px] font-mono text-white/80">
                {active.formalOverlay}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
