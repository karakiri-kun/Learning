import { memo, useCallback } from 'react';
import { buildMoveCoachingMessages } from '../../utils/chess/chessCoachClient';
import { formatPvToSan } from '../../utils/chess/chessPositionFacts';
import type { ChessGameRecord, ChessPlyAnalysis, ChessReplayFrame } from '../../utils/chess/chessTypes';
import { ChessCoachCard } from './ChessCoachCard';

export interface ChessMoveCoachSectionProps {
  activeGame: ChessGameRecord;
  plyAnalysis: ChessPlyAnalysis;
  fenBefore: string;
  frame: ChessReplayFrame;
  plyIndex: number;
}

export const ChessMoveCoachSection = memo(function ChessMoveCoachSection({
  activeGame,
  plyAnalysis,
  fenBefore,
  frame,
  plyIndex,
}: ChessMoveCoachSectionProps) {
  const getMessages = useCallback(() => {
    const pvSan = formatPvToSan(fenBefore, plyAnalysis.pv, 5);
    return buildMoveCoachingMessages({
      fenBefore,
      playedMoveSan: plyAnalysis.san,
      bestMoveSan: plyAnalysis.bestMoveSan,
      classification: plyAnalysis.quality,
      evalBeforeCp: plyAnalysis.evalBeforeCp,
      evalAfterCp: plyAnalysis.evalAfterCp,
      winDropPct: plyAnalysis.winDropPct,
      pvSan,
      userColor: activeGame.userColor,
      openingName: activeGame.openingName,
      clockSec: frame.clockSec,
    });
  }, [activeGame.openingName, activeGame.userColor, fenBefore, frame.clockSec, plyAnalysis]);

  return (
    <ChessCoachCard
      title="Explain Move with Gemma"
      actionLabel="Explain Move"
      getMessages={getMessages}
      resetKey={`${activeGame.id}:${plyIndex}`}
      compact
    />
  );
});
