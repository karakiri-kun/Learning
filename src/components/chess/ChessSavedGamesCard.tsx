import { memo } from 'react';
import { normalizeOpeningText } from '../../utils/chess/chessPgnParser';
import type { ChessGameRecord } from '../../utils/chess/chessTypes';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ChessPlayerFilterBar } from './ChessPlayerFilterBar';

export interface ChessSavedGamesCardProps {
  games: readonly ChessGameRecord[];
  scopedGames: readonly ChessGameRecord[];
  players: readonly string[];
  activePlayer: string | null;
  primaryPlayer?: string | null;
  onSelectPlayer: (player: string | null) => void;
  onSetPrimaryPlayer?: (player: string | null) => void;
  onOpenGame: (game: ChessGameRecord) => void;
}

export const ChessSavedGamesCard = memo(function ChessSavedGamesCard({
  games,
  scopedGames,
  players,
  activePlayer,
  primaryPlayer = null,
  onSelectPlayer,
  onSetPrimaryPlayer,
  onOpenGame,
}: ChessSavedGamesCardProps) {
  if (games.length === 0) return null;

  return (
    <>
      <ChessPlayerFilterBar
        players={players}
        totalGames={games.length}
        activePlayer={activePlayer}
        primaryPlayer={primaryPlayer}
        onSelectPlayer={onSelectPlayer}
        onSetPrimaryPlayer={onSetPrimaryPlayer}
      />
      <SurfaceCard className="overflow-hidden">
        <div className="border-b border-subtle px-4 py-2 text-xs font-semibold text-ink-muted">
          Saved Games ({scopedGames.length})
        </div>
        <ul className="divide-y divide-subtle max-h-80 overflow-y-auto">
          {scopedGames.slice(0, 50).map((game) => (
            <li
              key={game.id}
              onClick={() => onOpenGame(game)}
              className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-surface-elevated/40 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="font-medium text-ink-primary truncate">
                  {game.whiteName} vs. {game.blackName}
                </div>
                <div className="text-ink-muted truncate">
                  {game.dateLabel} · {game.eco} {normalizeOpeningText(game.openingName)}
                </div>
              </div>
              <span
                className={`shrink-0 font-mono uppercase text-[11px] px-2 py-0.5 rounded ${
                  game.result === 'win'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : game.result === 'loss'
                      ? 'bg-rose-500/15 text-rose-400'
                      : 'bg-surface-elevated text-ink-secondary'
                }`}
              >
                {game.result}
              </span>
            </li>
          ))}
        </ul>
      </SurfaceCard>
    </>
  );
});
