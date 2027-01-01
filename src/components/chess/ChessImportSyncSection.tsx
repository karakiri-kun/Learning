import { RefreshCw } from 'lucide-react';
import { memo } from 'react';
import {
  CHESS_IMPORT_DEPTH_OPTIONS,
  type ChessImportDepth,
} from '../../utils/chess/chessImportClient';
import { ActionInputRow } from '../ui/ActionInputRow';
import { SurfaceCard } from '../ui/SurfaceCard';

export interface ChessImportSyncSectionProps {
  importDepth: ChessImportDepth;
  onChangeDepth: (depth: ChessImportDepth) => void;
  chessComUser: string;
  onChangeChessComUser: (value: string) => void;
  onSyncChessCom: (usernameOverride?: string) => void;
  savedChessComUsers: readonly string[];
  lichessUser: string;
  onChangeLichessUser: (value: string) => void;
  onSyncLichess: (usernameOverride?: string) => void;
  savedLichessUsers: readonly string[];
  isBusy: boolean;
  isOffline: boolean;
}

export const ChessImportSyncSection = memo(function ChessImportSyncSection({
  importDepth,
  onChangeDepth,
  chessComUser,
  onChangeChessComUser,
  onSyncChessCom,
  savedChessComUsers,
  lichessUser,
  onChangeLichessUser,
  onSyncLichess,
  savedLichessUsers,
  isBusy,
  isOffline,
}: ChessImportSyncSectionProps) {
  const disabled = isBusy || isOffline;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        <span>Fetch depth:</span>
        {CHESS_IMPORT_DEPTH_OPTIONS.map((d) => (
          <button
            key={d}
            type="button"
            data-testid={`chess-import-depth-${d}`}
            onClick={() => onChangeDepth(d)}
            className={`px-2 py-0.5 rounded font-mono tabular-nums cursor-pointer ${
              importDepth === d
                ? 'bg-surface-elevated text-ink-primary'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            {d}
          </button>
        ))}
        <span>games · merges with saved history</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <SurfaceCard className="p-4 space-y-2">
          <h3 className="text-xs font-semibold text-ink-primary">Chess.com Sync</h3>
          <ActionInputRow
            value={chessComUser}
            onChange={onChangeChessComUser}
            onSubmit={() => onSyncChessCom()}
            placeholder="Username (e.g. hikaru)"
            submitLabel="Sync"
            disabled={disabled}
            inputAriaLabel="Chess.com username"
          />
          {savedChessComUsers.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {savedChessComUsers.map((name) => (
                <button
                  key={name.toLowerCase()}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSyncChessCom(name)}
                  title={`Re-sync ${name} (${importDepth} games)`}
                  className="inline-flex items-center gap-1 rounded-full border border-subtle bg-surface-canvas px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:bg-surface-elevated hover:text-ink-primary transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <RefreshCw className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{name}</span>
                </button>
              ))}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="p-4 space-y-2">
          <h3 className="text-xs font-semibold text-ink-primary">Lichess Sync</h3>
          <ActionInputRow
            value={lichessUser}
            onChange={onChangeLichessUser}
            onSubmit={() => onSyncLichess()}
            placeholder="Username (e.g. drnykterstein)"
            submitLabel="Sync"
            disabled={disabled}
            inputAriaLabel="Lichess username"
          />
          {savedLichessUsers.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {savedLichessUsers.map((name) => (
                <button
                  key={name.toLowerCase()}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSyncLichess(name)}
                  title={`Re-sync ${name} (${importDepth} games)`}
                  className="inline-flex items-center gap-1 rounded-full border border-subtle bg-surface-canvas px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:bg-surface-elevated hover:text-ink-primary transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <RefreshCw className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{name}</span>
                </button>
              ))}
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
});
