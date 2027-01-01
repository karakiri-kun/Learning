import { Trash2 } from 'lucide-react';
import { memo, useState } from 'react';
import type { ChessDossierRecord } from '../../utils/chess/chessDossierStore';
import { Button } from '../ui/Button';

export interface ChessDossierHistoryBarProps {
  dossiers: readonly ChessDossierRecord[];
  activeDossierId: string | null;
  onSelect: (dossierId: string) => void;
  onDelete: (dossierId: string) => void;
  onClearAll: () => void;
}

export const ChessDossierHistoryBar = memo(function ChessDossierHistoryBar({
  dossiers,
  activeDossierId,
  onSelect,
  onDelete,
  onClearAll,
}: ChessDossierHistoryBarProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  if (dossiers.length === 0) return null;

  const targetId = activeDossierId ?? dossiers[0].id;

  return (
    <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-subtle bg-surface-canvas/60 px-5 py-2.5">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        <span className="mr-1 shrink-0 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
          Saved Dossiers ({dossiers.length}/5)
        </span>
        {dossiers.map((dossier) => {
          const isActive = dossier.id === targetId;
          const done = dossier.drills.filter((d) => d.completed).length;
          const total = dossier.drills.length;
          return (
            <button
              key={dossier.id}
              type="button"
              onClick={() => {
                setConfirmClear(false);
                onSelect(dossier.id);
              }}
              aria-pressed={isActive}
              className={`cursor-pointer rounded-md border px-2 py-1 text-left text-[11px] transition-colors ${
                isActive
                  ? 'border-strong bg-surface-elevated text-ink-primary'
                  : 'border-subtle bg-surface-panel/60 text-ink-muted hover:border-strong hover:text-ink-primary'
              }`}
            >
              <span className="font-mono tabular-nums">{dossier.createdAtIso.slice(0, 10)}</span>
              <span className="mx-1 opacity-60">·</span>
              <span>{dossier.goalSummary}</span>
              <span className="mx-1 opacity-60">·</span>
              <span className="font-mono tabular-nums">{dossier.snapshot.totalGames}g</span>
              <span className="mx-1 opacity-60">·</span>
              <span className="font-mono tabular-nums">
                {done}/{total}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          variant="ghost"
          size="sm"
          aria-label="Delete selected dossier"
          onClick={() => {
            setConfirmClear(false);
            onDelete(targetId);
          }}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Delete</span>
        </Button>

        {dossiers.length > 1 &&
          (confirmClear ? (
            <div className="flex items-center gap-1">
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setConfirmClear(false);
                  onClearAll();
                }}
              >
                <span>Confirm Clear</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
                <span>Cancel</span>
              </Button>
            </div>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)}>
              <span>Clear All</span>
            </Button>
          ))}
      </div>
    </div>
  );
});
