import { memo, useMemo } from 'react';
import { CHESS_PIECE_PATHS, type ChessPieceType } from './chessPiecePaths';

export interface ChessBoardArrow {
  from: string;
  to: string;
  color?: string;
}

export interface ChessBoardSvgProps {
  fen: string;
  flipped?: boolean;
  lastMove?: { from: string; to: string } | null;
  selectedSquare?: string | null;
  legalTargets?: readonly string[];
  arrows?: readonly ChessBoardArrow[];
  interactiveColor?: 'w' | 'b';
  onSquareClick?: (square: string) => void;
  className?: string;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const LIGHT_SQ = '#334155';
const DARK_SQ = '#1E293B';
const SELECTED_SQ = 'rgba(56, 189, 248, 0.45)';
const LAST_MOVE_SQ = 'rgba(250, 204, 21, 0.28)';

const PIECE_SCALE = 84 / 45;
const PIECE_OFFSET = (100 - 84) / 2;

function parseFenPlacement(fen: string): Map<string, string> {
  const board = new Map<string, string>();
  const placement = fen.split(' ')[0] ?? '';
  const rows = placement.split('/');
  for (let r = 0; r < 8; r += 1) {
    const rowStr = rows[r] ?? '';
    let fileIdx = 0;
    for (const ch of rowStr) {
      const digit = Number(ch);
      if (Number.isInteger(digit) && digit >= 1 && digit <= 8) {
        fileIdx += digit;
      } else if (fileIdx < 8) {
        board.set(`${FILES[fileIdx]}${8 - r}`, ch);
        fileIdx += 1;
      }
    }
  }
  return board;
}

function squareToCoords(square: string, flipped: boolean): { x: number; y: number } | null {
  if (square.length < 2) return null;
  const fIdx = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rIdx = RANKS.indexOf(square[1] as (typeof RANKS)[number]);
  if (fIdx === -1 || rIdx === -1) return null;
  const col = flipped ? 7 - fIdx : fIdx;
  const row = flipped ? 7 - rIdx : rIdx;
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

export const ChessBoardSvg = memo(function ChessBoardSvg({
  fen,
  flipped = false,
  lastMove = null,
  selectedSquare = null,
  legalTargets = [],
  arrows = [],
  interactiveColor,
  onSquareClick,
  className = '',
}: ChessBoardSvgProps) {
  const pieces = useMemo(() => parseFenPlacement(fen), [fen]);
  const legalSet = useMemo(() => new Set(legalTargets), [legalTargets]);
  const fenTurn: 'w' | 'b' = fen.split(' ')[1] === 'b' ? 'b' : 'w';
  const activeColor = interactiveColor ?? fenTurn;

  const squares = useMemo(() => {
    const out: Array<{ sq: string; x: number; y: number; isLight: boolean; showRank: string | null; showFile: string | null }> = [];
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const fIdx = flipped ? 7 - col : col;
        const rIdx = flipped ? 7 - row : row;
        const file = FILES[fIdx];
        const rank = RANKS[rIdx];
        out.push({
          sq: `${file}${rank}`,
          x: col * 100,
          y: row * 100,
          isLight: (fIdx + rIdx) % 2 === 0,
          showRank: col === 0 ? rank : null,
          showFile: row === 7 ? file : null,
        });
      }
    }
    return out;
  }, [flipped]);

  return (
    <svg
      viewBox="0 0 800 800"
      role="img"
      aria-label="Interactive chessboard"
      className={`w-full h-auto max-w-md aspect-square select-none rounded-xl border border-subtle shadow-sm ${className}`}
    >
      <defs>
        <marker
          id="chess-arrow-head"
          markerWidth="4"
          markerHeight="4"
          refX="2.5"
          refY="2"
          orient="auto"
        >
          <polygon points="0 0, 4 2, 0 4" fill="rgba(56, 189, 248, 0.85)" />
        </marker>
      </defs>

      {squares.map(({ sq, x, y, isLight, showRank, showFile }) => {
        const piece = pieces.get(sq);
        const isSelected = selectedSquare === sq;
        const isLastMove = lastMove && (lastMove.from === sq || lastMove.to === sq);
        const isLegal = legalSet.has(sq);
        const isWhitePiece = piece ? piece === piece.toUpperCase() : false;
        const isOwnPiece = Boolean(piece) && (isWhitePiece ? activeColor === 'w' : activeColor === 'b');
        const canInteractSquare = Boolean(onSquareClick) && (isLegal || isSelected || isOwnPiece);

        return (
          <g
            key={sq}
            data-square={sq}
            onClick={onSquareClick && (canInteractSquare || Boolean(selectedSquare)) ? () => onSquareClick(sq) : undefined}
            className={canInteractSquare ? 'cursor-pointer' : 'cursor-default'}
          >
            <rect
              x={x}
              y={y}
              width={100}
              height={100}
              fill={isLight ? LIGHT_SQ : DARK_SQ}
            />
            {isLastMove && (
              <rect x={x} y={y} width={100} height={100} fill={LAST_MOVE_SQ} />
            )}
            {isSelected && (
              <rect x={x} y={y} width={100} height={100} fill={SELECTED_SQ} />
            )}
            {isLegal && !piece && (
              <circle
                cx={x + 50}
                cy={y + 50}
                r={14}
                fill="rgba(56, 189, 248, 0.55)"
              />
            )}
            {isLegal && piece && (
              <circle
                cx={x + 50}
                cy={y + 50}
                r={42}
                fill="none"
                stroke="rgba(56, 189, 248, 0.7)"
                strokeWidth={7}
              />
            )}
            {piece && (() => {
              const def = CHESS_PIECE_PATHS[piece.toLowerCase() as ChessPieceType];
              if (!def) return null;
              const fill = isWhitePiece ? '#F8FAFC' : '#111827';
              const stroke = isWhitePiece ? '#0F172A' : '#CBD5E1';
              const strokeWidth = isWhitePiece ? 1.6 : 1.5;
              return (
                <g
                  transform={`translate(${x + PIECE_OFFSET}, ${y + PIECE_OFFSET}) scale(${PIECE_SCALE})`}
                  style={{ pointerEvents: 'none' }}
                >
                  {def.fillPaths.map((d, idx) => (
                    <path
                      key={idx}
                      d={d}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                  {def.detailPaths?.map((d, idx) => (
                    <path
                      key={`d-${idx}`}
                      d={d}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={1.3}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                </g>
              );
            })()}
            {showRank && (
              <text
                x={x + 8}
                y={y + 22}
                fontSize={18}
                fontWeight={600}
                fill={isLight ? '#cbd5e1' : '#94a3b8'}
                style={{ pointerEvents: 'none' }}
              >
                {showRank}
              </text>
            )}
            {showFile && (
              <text
                x={x + 91}
                y={y + 92}
                textAnchor="end"
                fontSize={18}
                fontWeight={600}
                fill={isLight ? '#cbd5e1' : '#94a3b8'}
                style={{ pointerEvents: 'none' }}
              >
                {showFile}
              </text>
            )}
          </g>
        );
      })}

      {arrows.map((arrow, idx) => {
        const fromPt = squareToCoords(arrow.from, flipped);
        const toPt = squareToCoords(arrow.to, flipped);
        if (!fromPt || !toPt) return null;
        return (
          <line
            key={`${arrow.from}-${arrow.to}-${idx}`}
            x1={fromPt.x}
            y1={fromPt.y}
            x2={toPt.x}
            y2={toPt.y}
            stroke={arrow.color ?? 'rgba(56, 189, 248, 0.8)'}
            strokeWidth={14}
            strokeLinecap="round"
            markerEnd="url(#chess-arrow-head)"
            style={{ pointerEvents: 'none' }}
          />
        );
      })}
    </svg>
  );
});
