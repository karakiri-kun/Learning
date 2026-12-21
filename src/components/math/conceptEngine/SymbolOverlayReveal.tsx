import { memo, useState } from 'react';
import type { SymbolOverlayItem, SymbolOverlaySpec } from './types';

interface SymbolOverlayRevealProps {
  spec: SymbolOverlaySpec;
  onInteract?: () => void;
}

type ChipTone = SymbolOverlayItem['tone'];

const TONE_STYLES: Record<
  ChipTone,
  {
    chip: string;
    chipActive: string;
    card: string;
    label: string;
  }
> = {
  sky: {
    chip: 'bg-sky-500/[0.06] border-sky-400/25 text-sky-200 hover:border-sky-400/55',
    chipActive: 'bg-sky-500/20 border-sky-300/80 text-white ring-1 ring-sky-400/35',
    card: 'bg-sky-500/12 border-sky-400/40',
    label: 'text-sky-300',
  },
  amber: {
    chip: 'bg-amber-500/[0.06] border-amber-400/25 text-amber-200 hover:border-amber-400/55',
    chipActive: 'bg-amber-500/20 border-amber-300/80 text-white ring-1 ring-amber-400/35',
    card: 'bg-amber-500/12 border-amber-400/40',
    label: 'text-amber-300',
  },
  emerald: {
    chip: 'bg-emerald-500/[0.06] border-emerald-400/25 text-emerald-200 hover:border-emerald-400/55',
    chipActive: 'bg-emerald-500/20 border-emerald-300/80 text-white ring-1 ring-emerald-400/35',
    card: 'bg-emerald-500/12 border-emerald-400/40',
    label: 'text-emerald-300',
  },
  rose: {
    chip: 'bg-rose-500/[0.06] border-rose-400/25 text-rose-200 hover:border-rose-400/55',
    chipActive: 'bg-rose-500/20 border-rose-300/80 text-white ring-1 ring-rose-400/35',
    card: 'bg-rose-500/12 border-rose-400/40',
    label: 'text-rose-300',
  },
};

export const SymbolOverlayReveal = memo(function SymbolOverlayReveal({
  spec,
  onInteract,
}: SymbolOverlayRevealProps) {
  const [selectedId, setSelectedId] = useState(spec.items[0]?.id ?? '');
  const active = spec.items.find((item) => item.id === selectedId) ?? spec.items[0];
  if (!active) return null;

  const styles = TONE_STYLES[active.tone];

  const handleSelect = (id: string) => {
    setSelectedId(id);
    onInteract?.();
  };

  return (
    <div data-testid="symbol-overlay-reveal" className="space-y-4">
      <div className="space-y-2">
        {spec.promptLabel && (
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            {spec.promptLabel}
          </div>
        )}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Inspect a visual concept chip">
          {spec.items.map((item) => {
            const isSelected = item.id === active.id;
            const itemStyle = TONE_STYLES[item.tone];
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isSelected}
                data-testid={`symbol-chip-${item.id}`}
                onClick={() => handleSelect(item.id)}
                className={`rounded-xl border px-3 py-2 text-xs sm:text-[12.5px] font-mono font-semibold transition-all ${
                  isSelected ? itemStyle.chipActive : itemStyle.chip
                }`}
              >
                {item.visualChip}
              </button>
            );
          })}
        </div>
      </div>

      {/* Focused Inspection Card: plainMeaning FIRST, example optional, formalSymbol SECOND */}
      <div className="rounded-2xl bg-[#090D14] border border-white/[0.08] p-3 sm:p-4">
        <div
          data-testid="symbol-overlay-card"
          className={`rounded-xl border p-3.5 sm:p-4 space-y-2.5 transition-colors ${styles.card}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`text-xs font-mono uppercase tracking-wider font-semibold ${styles.label}`}>
              {active.visualChip}
            </span>
          </div>

          <p className="text-xs sm:text-[13.5px] text-white/95 leading-relaxed">
            {active.plainMeaning}
          </p>

          {active.example && (
            <div className="rounded-lg bg-white/[0.04] border border-white/[0.08] px-3 py-2 text-xs text-white/85 leading-relaxed">
              <span className="font-mono uppercase tracking-wider text-[10px] text-[var(--text-muted)] mr-2">
                Example
              </span>
              <span>{active.example}</span>
            </div>
          )}

          <div className="pt-1.5 border-t border-white/10 flex flex-wrap items-center gap-2">
            <span className="text-[10.5px] font-mono uppercase tracking-wider text-white/60">
              Formal name
            </span>
            <span className="inline-block rounded-lg bg-[#090D14]/70 border border-white/10 px-2.5 py-1 text-[11px] font-mono text-white/85">
              {active.formalSymbol}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});
