import { memo } from 'react';

export interface ChessPlayerFilterBarProps {
  players: readonly string[];
  totalGames: number;
  activePlayer: string | null;
  primaryPlayer?: string | null;
  onSelectPlayer: (player: string | null) => void;
  onSetPrimaryPlayer?: (player: string | null) => void;
}

export const ChessPlayerFilterBar = memo(function ChessPlayerFilterBar({
  players,
  totalGames,
  activePlayer,
  primaryPlayer = null,
  onSelectPlayer,
  onSetPrimaryPlayer,
}: ChessPlayerFilterBarProps) {
  if (players.length < 1) return null;

  const isSingle = players.length === 1;
  const primaryKey = primaryPlayer?.trim().toLowerCase() ?? null;
  const focusedPlayer = isSingle ? players[0] : activePlayer;
  const isFocusedPrimary =
    focusedPlayer !== null &&
    primaryKey !== null &&
    focusedPlayer.toLowerCase() === primaryKey;

  return (
    <div
      data-testid="chess-player-filter-bar"
      className="flex items-center justify-between gap-2 pb-0.5"
      role="group"
      aria-label="Filter games by player"
    >
      <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
        {!isSingle && (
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
        )}
        {players.map((player) => {
          const isPrimary = primaryKey !== null && player.toLowerCase() === primaryKey;
          const isActive =
            isSingle ||
            (activePlayer !== null && activePlayer.toLowerCase() === player.toLowerCase());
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
              {isPrimary && (
                <span className="ml-1 text-tone-ok font-semibold">· Me</span>
              )}
            </button>
          );
        })}
      </div>

      {onSetPrimaryPlayer && focusedPlayer !== null && (
        <button
          type="button"
          data-testid="chess-set-primary-player"
          onClick={() => onSetPrimaryPlayer(isFocusedPrimary ? null : focusedPlayer)}
          className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border ${
            isFocusedPrimary
              ? 'border-subtle bg-surface-elevated text-tone-ok hover:text-ink-primary'
              : 'border-subtle text-ink-muted hover:text-ink-primary hover:bg-surface-elevated/60'
          }`}
        >
          {isFocusedPrimary ? (isSingle ? 'My Account ✓' : 'Clear Me') : 'Set as Me'}
        </button>
      )}
    </div>
  );
});
