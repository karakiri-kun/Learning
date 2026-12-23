import { memo, useState } from 'react';
import type { BitPartitionStripSpec, ChamberTone } from './types';

interface BitPartitionStripProps {
  spec: BitPartitionStripSpec;
  onInteract?: () => void;
}

const TONE_STYLES: Record<
  ChamberTone,
  {
    box: string;
    boxActive: string;
    group: string;
    groupActive: string;
    label: string;
    badge: string;
  }
> = {
  sky: {
    box: 'bg-sky-500/20 border-sky-400/50',
    boxActive: 'bg-sky-400/40 border-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.28)]',
    group: 'bg-sky-500/[0.06] border-sky-400/25 hover:border-sky-400/55',
    groupActive: 'bg-sky-500/[0.14] border-sky-300/80 ring-1 ring-sky-400/40',
    label: 'text-sky-300',
    badge: 'bg-sky-500/15 border-sky-400/40 text-sky-200',
  },
  amber: {
    box: 'bg-amber-500/20 border-amber-400/50',
    boxActive: 'bg-amber-400/40 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.28)]',
    group: 'bg-amber-500/[0.06] border-amber-400/25 hover:border-amber-400/55',
    groupActive: 'bg-amber-500/[0.14] border-amber-300/80 ring-1 ring-amber-400/40',
    label: 'text-amber-300',
    badge: 'bg-amber-500/15 border-amber-400/40 text-amber-200',
  },
  emerald: {
    box: 'bg-emerald-500/20 border-emerald-400/50',
    boxActive: 'bg-emerald-400/40 border-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.28)]',
    group: 'bg-emerald-500/[0.06] border-emerald-400/25 hover:border-emerald-400/55',
    groupActive: 'bg-emerald-500/[0.14] border-emerald-300/80 ring-1 ring-emerald-400/40',
    label: 'text-emerald-300',
    badge: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200',
  },
};

const formatChamberCount = (count: number, unit?: string): string => {
  const singular = unit ?? 'box';
  if (count === 1) return `1 ${singular}`;
  const plural = singular.endsWith('x')
    ? `${singular}es`
    : singular.endsWith('s')
      ? singular
      : `${singular}s`;
  return `${count} ${plural}`;
};

export const BitPartitionStrip = memo(function BitPartitionStrip({
  spec,
  onInteract,
}: BitPartitionStripProps) {
  const [presetId, setPresetId] = useState(spec.defaultPresetId);
  const preset = spec.presets.find((p) => p.id === presetId) ?? spec.presets[0];
  const [selectedChamberId, setSelectedChamberId] = useState(
    preset.chambers[1]?.id ?? preset.chambers[0]?.id ?? ''
  );

  const selectedChamber =
    preset.chambers.find((c) => c.id === selectedChamberId) ?? preset.chambers[0];
  const selectedStyles = TONE_STYLES[selectedChamber.tone];

  const handleSelectPreset = (nextId: string) => {
    setPresetId(nextId);
    onInteract?.();
  };

  const handleSelectChamber = (nextId: string) => {
    setSelectedChamberId(nextId);
    onInteract?.();
  };

  return (
    <div data-testid="bit-partition-strip" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Memory size presets">
          {spec.presets.map((p) => {
            const active = p.id === preset.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                data-testid={`bit-partition-preset-${p.id}`}
                onClick={() => handleSelectPreset(p.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-mono font-semibold transition-colors ${
                  active
                    ? 'bg-sky-500/20 border-sky-400/75 text-white shadow-[0_0_16px_rgba(56,189,248,0.16)]'
                    : 'bg-surface-elevated border-subtle text-ink-secondary hover:bg-surface-interactive hover:text-ink-primary'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] font-mono text-ink-muted tabular-nums">
          Total: {preset.totalBits} {spec.unitLabel ?? 'colored bit boxes'}
        </span>
      </div>

      {/* Physical Chamber Strip */}
      <div className="rounded-2xl bg-surface-canvas/70 border border-subtle p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap sm:flex-nowrap items-stretch gap-2.5">
          {preset.chambers.map((chamber) => {
            const isSelected = chamber.id === selectedChamber.id;
            const styles = TONE_STYLES[chamber.tone];
            const showIndividualBoxes = preset.totalBits === 16 || chamber.bitCount <= 12;

            return (
              <button
                key={chamber.id}
                type="button"
                aria-pressed={isSelected}
                data-testid={`bit-chamber-${chamber.id}`}
                onClick={() => handleSelectChamber(chamber.id)}
                style={
                  showIndividualBoxes
                    ? { flexGrow: Math.max(1, chamber.bitCount * 0.85) }
                    : { flexGrow: Math.max(4, Math.round(chamber.bitCount / 3)) }
                }
                className={`rounded-xl border p-2.5 text-left transition-all flex flex-col justify-between gap-2 min-w-[78px] ${
                  isSelected ? styles.groupActive : styles.group
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11px] font-mono uppercase tracking-wider font-semibold ${styles.label}`}>
                    {chamber.label}
                  </span>
                  <span className="text-[11px] font-mono text-ink-muted tabular-nums whitespace-nowrap">
                    {formatChamberCount(chamber.bitCount, spec.chamberUnit)}
                  </span>
                </div>

                {showIndividualBoxes ? (
                  <div className="flex flex-wrap gap-1">
                    {Array.from({ length: chamber.bitCount }).map((_, idx) => (
                      <span
                        key={idx}
                        aria-hidden="true"
                        className={`h-6 w-5 sm:h-7 sm:w-5.5 rounded-md border flex items-center justify-center text-[11px] font-mono tabular-nums text-white/85 transition-colors ${
                          isSelected ? styles.boxActive : styles.box
                        }`}
                      >
                        {idx + 1}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div
                    className={`h-7 rounded-md border px-2.5 flex items-center justify-between text-[11px] font-mono font-semibold text-white/90 ${
                      isSelected ? styles.boxActive : styles.box
                    }`}
                  >
                    <span>···</span>
                    <span className="tabular-nums">
                      {formatChamberCount(chamber.bitCount, spec.chamberUnit)}
                    </span>
                    <span>···</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Calm Chamber Callout: Plain-English role FIRST, symbol reveal SECOND */}
        <div
          data-testid="bit-partition-callout"
          className={`rounded-xl border p-3 sm:p-3.5 space-y-2 transition-colors ${selectedStyles.badge}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono uppercase tracking-wider font-semibold text-white">
              {selectedChamber.label} Chamber ·{' '}
              {formatChamberCount(selectedChamber.bitCount, spec.chamberUnit)}
            </span>
          </div>
          <p className="text-xs sm:text-[13px] text-white/90 leading-relaxed">
            {selectedChamber.plainRole}
          </p>
          <div className="pt-1 border-t border-white/10">
            <span className="inline-block rounded-lg bg-surface-canvas/70 border border-subtle px-2.5 py-1 text-[11px] font-mono text-white/80">
              {selectedChamber.symbolReveal}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});
