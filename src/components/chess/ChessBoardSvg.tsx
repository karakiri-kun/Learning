import { memo, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useSequenceKeyboardNav } from '../../hooks/useSequenceKeyboardNav';
import { inspectKingThreat, isPawnPromotionMove, type ChessPromotionPiece } from '../../utils/chess/chessSelectionReducer';
import { ChessPromotionPicker } from './ChessPromotionPicker';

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
  onPieceDrop?: (from: string, to: string, promotion?: ChessPromotionPiece) => void;
  onClearSelection?: () => void;
  onStepBack?: () => void;
  onStepForward?: () => void;
  onStepStart?: () => void;
  onStepEnd?: () => void;
  className?: string;
}

interface DragState {
  pointerId: number;
  fromSq: string;
  piece: string;
  startX: number;
  startY: number;
  svgX: number;
  svgY: number;
  isDragging: boolean;
  wasAlreadySelected: boolean;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const LIGHT_SQ = '#334155';
const DARK_SQ = '#1E293B';
const SELECTED_SQ = 'rgba(56, 189, 248, 0.45)';
const LAST_MOVE_SQ = 'rgba(250, 204, 21, 0.28)';

function pieceToCode(piece: string): string {
  const color = piece === piece.toUpperCase() ? 'w' : 'b';
  return `${color}${piece.toUpperCase()}`;
}

export function coordsToSquare(svgX: number, svgY: number, flipped: boolean): string | null {
  if (svgX < 0 || svgX >= 800 || svgY < 0 || svgY >= 800) return null;
  const col = Math.floor(svgX / 100);
  const row = Math.floor(svgY / 100);
  const fIdx = flipped ? 7 - col : col;
  const rIdx = flipped ? 7 - row : row;
  return `${FILES[fIdx]}${RANKS[rIdx]}`;
}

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
  onPieceDrop,
  onClearSelection,
  onStepBack,
  onStepForward,
  onStepStart,
  onStepEnd,
  className = '',
}: ChessBoardSvgProps) {
  useSequenceKeyboardNav({
    onPrev: onStepBack,
    onNext: onStepForward,
    onStart: onStepStart,
    onEnd: onStepEnd,
  });
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string; color: 'w' | 'b' } | null>(null);
  const isInteractive = Boolean(onSquareClick || onPieceDrop);

  useEffect(() => {
    setPendingPromotion(null);
  }, [fen]);

  const pieces = useMemo(() => parseFenPlacement(fen), [fen]);
  const kingThreat = useMemo(() => inspectKingThreat(fen), [fen]);
  const legalSet = useMemo(() => new Set(legalTargets), [legalTargets]);
  const fenTurn: 'w' | 'b' = fen.split(' ')[1] === 'b' ? 'b' : 'w';
  const activeColor = interactiveColor ?? fenTurn;

  const clearSelection = useCallback(() => {
    if (onClearSelection) onClearSelection();
    else if (selectedSquare) onSquareClick?.(selectedSquare);
  }, [onClearSelection, onSquareClick, selectedSquare]);

  useEffect(() => {
    if (!selectedSquare) return;
    const onOutside = (e: PointerEvent) => {
      if (svgRef.current && !svgRef.current.contains(e.target as Node)) clearSelection();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') clearSelection();
    };
    window.addEventListener('pointerdown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [selectedSquare, clearSelection]);

  const toSvgCoords = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      svgX: ((clientX - rect.left) / rect.width) * 800,
      svgY: ((clientY - rect.top) / rect.height) * 800,
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!isInteractive || e.button !== 0) return;
    const pt = toSvgCoords(e.clientX, e.clientY);
    if (!pt) return;
    const sq = coordsToSquare(pt.svgX, pt.svgY, flipped);
    if (!sq) {
      clearSelection();
      return;
    }
    if (selectedSquare && legalSet.has(sq)) {
      if (onPieceDrop && isPawnPromotionMove(fen, selectedSquare, sq)) {
        setPendingPromotion({ from: selectedSquare, to: sq, color: activeColor });
        return;
      }
      if (onPieceDrop) onPieceDrop(selectedSquare, sq);
      else onSquareClick?.(sq);
      return;
    }
    const piece = pieces.get(sq);
    const isWhite = piece ? piece === piece.toUpperCase() : false;
    const isOwnPiece = Boolean(piece) && (isWhite ? activeColor === 'w' : activeColor === 'b');
    if (piece && isOwnPiece) {
      const wasAlreadySelected = selectedSquare === sq;
      if (!wasAlreadySelected) onSquareClick?.(sq);
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setDragState({
        pointerId: e.pointerId,
        fromSq: sq,
        piece,
        startX: e.clientX,
        startY: e.clientY,
        svgX: pt.svgX,
        svgY: pt.svgY,
        isDragging: false,
        wasAlreadySelected,
      });
    } else {
      clearSelection();
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    const pt = toSvgCoords(e.clientX, e.clientY);
    if (!pt) return;
    const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
    setDragState((prev) =>
      prev && prev.pointerId === e.pointerId
        ? { ...prev, svgX: pt.svgX, svgY: pt.svgY, isDragging: prev.isDragging || dist >= 5 }
        : prev
    );
  };

  const handlePointerUpOrCancel = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    const drag = dragState;
    setDragState(null);
    if (e.type === 'pointercancel') {
      clearSelection();
      return;
    }
    if (drag.isDragging) {
      const pt = toSvgCoords(e.clientX, e.clientY);
      const targetSq = pt ? coordsToSquare(pt.svgX, pt.svgY, flipped) : null;
      if (targetSq && targetSq !== drag.fromSq && legalSet.has(targetSq)) {
        if (onPieceDrop && isPawnPromotionMove(fen, drag.fromSq, targetSq)) {
          setPendingPromotion({ from: drag.fromSq, to: targetSq, color: activeColor });
          return;
        }
        if (onPieceDrop) onPieceDrop(drag.fromSq, targetSq);
        else onSquareClick?.(targetSq);
      } else {
        clearSelection();
      }
    } else if (drag.wasAlreadySelected) {
      clearSelection();
    }
  };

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

  const hoverSq = dragState?.isDragging ? coordsToSquare(dragState.svgX, dragState.svgY, flipped) : null;

  return (
    <div className={`relative ${className}`}>
    <svg
      ref={svgRef}
      viewBox="0 0 800 800"
      role="img"
      aria-label="Interactive chessboard"
      data-interaction-surface="direct-manipulation"
      onPointerDown={isInteractive ? handlePointerDown : undefined}
      onPointerMove={isInteractive ? handlePointerMove : undefined}
      onPointerUp={isInteractive ? handlePointerUpOrCancel : undefined}
      onPointerCancel={isInteractive ? handlePointerUpOrCancel : undefined}
      className={`w-full h-auto max-w-md aspect-square select-none rounded-xl border border-subtle shadow-sm ${isInteractive ? 'touch-none' : ''} ${dragState?.isDragging ? 'cursor-grabbing' : ''}`}
    >
      <defs>
        <marker id="chess-arrow-head" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto">
          <polygon points="0 0, 4 2, 0 4" fill="rgba(56, 189, 248, 0.85)" />
        </marker>
        <radialGradient id="king-check-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(239, 68, 68, 0.85)" />
          <stop offset="65%" stopColor="rgba(239, 68, 68, 0.45)" />
          <stop offset="100%" stopColor="rgba(239, 68, 68, 0)" />
        </radialGradient>
      </defs>

      {squares.map(({ sq, x, y, isLight, showRank, showFile }) => {
        const piece = pieces.get(sq);
        const isSelected = selectedSquare === sq;
        const isLastMove = lastMove && (lastMove.from === sq || lastMove.to === sq);
        const isKingThreat = kingThreat?.square === sq;
        const isCheckmate = isKingThreat && kingThreat.kind === 'checkmate';
        const isLegal = legalSet.has(sq);
        const isHoverTarget = Boolean(dragState?.isDragging) && hoverSq === sq && isLegal;
        const isDragOrigin = Boolean(dragState?.isDragging) && dragState?.fromSq === sq;
        const isWhitePiece = piece ? piece === piece.toUpperCase() : false;
        const isOwnPiece = Boolean(piece) && (isWhitePiece ? activeColor === 'w' : activeColor === 'b');
        const canInteractSquare = isInteractive && (isLegal || isSelected || isOwnPiece);

        return (
          <g key={sq} data-square={sq} className={canInteractSquare ? 'cursor-pointer' : 'cursor-default'}>
            <rect x={x} y={y} width={100} height={100} fill={isLight ? LIGHT_SQ : DARK_SQ} />
            {isLastMove && <rect x={x} y={y} width={100} height={100} fill={LAST_MOVE_SQ} />}
            {isKingThreat && (
              <>
                <rect x={x} y={y} width={100} height={100} fill={isCheckmate ? 'rgba(185, 28, 28, 0.55)' : 'url(#king-check-glow)'} data-king-threat={kingThreat.kind} />
                <rect x={x + 2} y={y + 2} width={96} height={96} fill="none" stroke={isCheckmate ? 'rgba(220, 38, 38, 0.95)' : 'rgba(248, 113, 113, 0.9)'} strokeWidth={4} />
              </>
            )}
            {isSelected && <rect x={x} y={y} width={100} height={100} fill={SELECTED_SQ} />}
            {isHoverTarget && (
              <rect x={x + 2.5} y={y + 2.5} width={95} height={95} fill="none" stroke="rgba(56, 189, 248, 0.9)" strokeWidth={5} />
            )}
            {isLegal && !piece && <circle cx={x + 50} cy={y + 50} r={14} fill="rgba(56, 189, 248, 0.55)" />}
            {isLegal && piece && <circle cx={x + 50} cy={y + 50} r={42} fill="none" stroke="rgba(56, 189, 248, 0.7)" strokeWidth={7} />}
            {piece && (
              <image
                href={`/chess-pieces/${pieceToCode(piece)}.svg`}
                x={x + 6}
                y={y + 6}
                width={88}
                height={88}
                opacity={isDragOrigin ? 0.25 : 1}
                style={{ pointerEvents: 'none' }}
              />
            )}
            {isCheckmate && (
              <g style={{ pointerEvents: 'none' }}>
                <circle cx={x + 80} cy={y + 20} r={15} fill="#dc2626" stroke="#fef2f2" strokeWidth={2} />
                <text x={x + 80} y={y + 26} textAnchor="middle" fontSize={18} fontWeight={700} fill="#ffffff">
                  #
                </text>
              </g>
            )}
            {showRank && (
              <text x={x + 8} y={y + 22} fontSize={18} fontWeight={600} fill={isLight ? '#cbd5e1' : '#94a3b8'} style={{ pointerEvents: 'none' }}>
                {showRank}
              </text>
            )}
            {showFile && (
              <text x={x + 91} y={y + 92} textAnchor="end" fontSize={18} fontWeight={600} fill={isLight ? '#cbd5e1' : '#94a3b8'} style={{ pointerEvents: 'none' }}>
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

      {dragState?.isDragging && (
        <image
          href={`/chess-pieces/${pieceToCode(dragState.piece)}.svg`}
          x={dragState.svgX - 50}
          y={dragState.svgY - 50}
          width={100}
          height={100}
          style={{ pointerEvents: 'none', filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.45))' }}
        />
      )}
    </svg>
    {pendingPromotion && (
      <ChessPromotionPicker
        color={pendingPromotion.color}
        onSelect={(piece) => {
          const pending = pendingPromotion;
          setPendingPromotion(null);
          onPieceDrop?.(pending.from, pending.to, piece);
        }}
        onCancel={() => {
          setPendingPromotion(null);
          clearSelection();
        }}
      />
    )}
    </div>
  );
});
