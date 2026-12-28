import { memo } from 'react';

export interface ChessPlayerFilterBarProps {
  players: readonly string[];
  totalGames: number;
  activePlayer: string | null;
  onSelectPlayer: (player: string | null) => void;
}

export const ChessPlayerFilterBar = memo(function ChessPlayerFilterBar({
  players,
  totalGames,
  activePlayer,
  onSelectPlayer,
}: ChessPlayerFilterBarProps) {
  if (players.length < 2) return null;

  return (
    <div
      data-testid="chess-player-filter-bar"
      className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
      role="group"
      aria-label="Filter games by player"
    >
      <button
        type="button"
        onClick={() => onSelectPlayer(null)}
        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
          activePlayer === null
            ? 'bg-surface-elevated text-ink-primary'
            : 'text-ink-muted hover:text-ink-primary'
        }`}
      >
        All ({totalGames})
      </button>
      {players.map((player) => {
        const isActive =
          activePlayer !== null && activePlayer.toLowerCase() === player.toLowerCase();
        return (
          <button
            key={player.toLowerCase()}
            type="button"
            onClick={() => onSelectPlayer(player)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              isActive
                ? 'bg-surface-elevated text-ink-primary'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            {player}
          </button>
        );
      })}
    </div>
  );
});
