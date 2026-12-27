import { memo, useMemo } from 'react';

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
  onSquareClick?: (square: string) => void;
  className?: string;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const PIECE_GLYPHS: Record<string, string> = {
  K: '♔',
  Q: '♕',
  R: '♖',
  B: '♗',
  N: '♘',
  P: '♙',
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

const LIGHT_SQ = '#3b4252';
const DARK_SQ = '#252a34';
const SELECTED_SQ = 'rgba(56, 189, 248, 0.45)';
const LAST_MOVE_SQ = 'rgba(250, 204, 21, 0.28)';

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
  onSquareClick,
  className = '',
}: ChessBoardSvgProps) {
  const pieces = useMemo(() => parseFenPlacement(fen), [fen]);
  const legalSet = useMemo(() => new Set(legalTargets), [legalTargets]);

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

        return (
          <g
            key={sq}
            data-square={sq}
            onClick={onSquareClick ? () => onSquareClick(sq) : undefined}
            className={onSquareClick ? 'cursor-pointer' : undefined}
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
            {piece && (
              <text
                x={x + 50}
                y={y + 69}
                textAnchor="middle"
                fontSize={68}
                fill={isWhitePiece ? '#f8fafc' : '#0f172a'}
                stroke={isWhitePiece ? '#0f172a' : '#94a3b8'}
                strokeWidth={isWhitePiece ? 1.5 : 1}
                style={{ pointerEvents: 'none' }}
              >
                {PIECE_GLYPHS[piece] ?? ''}
              </text>
            )}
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
