import { CheckSquare, ExternalLink, Square } from 'lucide-react';
import {
  buildGoogleCalendarEventUrl,
  computeDrillSessionMinutes,
  getDrillStartDate,
} from '../../utils/chess/chessCalendarIcs';
import type { ChessDossierRecord } from '../../utils/chess/chessDossierStore';
import type { ChessOpeningPracticeTarget } from '../../utils/chess/chessOpeningPractice';
import { InlineFormattedText } from '../InlineFormattedText';
import { Button } from '../ui/Button';

export interface ChessDossierModalFooterProps {
  activeDossier: ChessDossierRecord | null;
  primaryPlayer: string | null;
  completedDrillCount: number;
  practiceTargets: readonly ChessOpeningPracticeTarget[];
  onToggleDrill: (drillId: string) => void;
  onPracticeOpening?: (target: ChessOpeningPracticeTarget) => void;
}

export function ChessDossierModalFooter({
  activeDossier,
  primaryPlayer,
  completedDrillCount,
  practiceTargets,
  onToggleDrill,
  onPracticeOpening,
}: ChessDossierModalFooterProps) {
  const hasDrills = Boolean(activeDossier && activeDossier.drills.length > 0);
  const hasOpenings = Boolean(activeDossier && onPracticeOpening && practiceTargets.length > 0);

  if (!hasDrills && !hasOpenings) {
    return null;
  }

  return (
    <div className="border-t border-subtle pt-3 space-y-3">
      {activeDossier && activeDossier.drills.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-ink-primary">Weekly Drill Tracker</span>
            <span className="font-mono text-[11px] text-ink-muted">
              {completedDrillCount}/{activeDossier.drills.length} done
            </span>
          </div>
          <ul className="space-y-1.5">
            {activeDossier.drills.map((drill, idx) => {
              const durationMinutes = computeDrillSessionMinutes(
                activeDossier.weeklyHours,
                activeDossier.drills.length
              );
              const gcalUrl = buildGoogleCalendarEventUrl({
                title: `Chess Drill (${primaryPlayer ?? 'Player'}): ${drill.title}`,
                details: drill.detail || drill.title,
                startDate: getDrillStartDate(idx),
                durationMinutes,
              });
              return (
                <li
                  key={drill.id}
                  className="flex items-start justify-between gap-2 rounded-md border border-subtle bg-surface-base/40 px-2.5 py-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onToggleDrill(drill.id)}
                    className="flex items-start gap-2 text-left min-w-0 cursor-pointer"
                  >
                    {drill.completed ? (
                      <CheckSquare className="w-4 h-4 text-tone-ok shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <Square className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <span className="min-w-0">
                      <span
                        className={`font-semibold block ${
                          drill.completed ? 'line-through text-ink-muted' : 'text-ink-primary'
                        }`}
                      >
                        <InlineFormattedText text={drill.title} />
                      </span>
                      {drill.detail && (
                        <span className="text-[11px] text-ink-secondary leading-relaxed block">
                          <InlineFormattedText text={drill.detail} />
                        </span>
                      )}
                    </span>
                  </button>
                  <a
                    href={gcalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 shrink-0 text-[11px] text-ink-secondary hover:text-ink-primary underline-offset-2 hover:underline"
                  >
                    <span>Google Cal</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {activeDossier && onPracticeOpening && practiceTargets.length > 0 && (
        <div className="space-y-2 border-t border-subtle pt-2.5">
          <div className="text-xs font-semibold text-ink-primary">
            Practice Dossier-Flagged Openings on Board
          </div>
          <div className="flex flex-wrap gap-2">
            {practiceTargets.map((target) => {
              const shortName = target.openingName.split(':')[0]?.trim() || target.openingName;
              const sideLabel = target.userColor === 'white' ? 'White' : 'Black';
              return (
                <Button
                  key={`${target.eco}-${target.userColor}`}
                  variant="secondary"
                  size="sm"
                  onClick={() => onPracticeOpening(target)}
                >
                  <span>
                    Practice {target.eco} {shortName} ({sideLabel}) →
                  </span>
                </Button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
