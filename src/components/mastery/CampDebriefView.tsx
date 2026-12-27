import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  CAMP_SESSION_ROUNDS,
  getCampRoundLabel,
  type CampDebriefSummary,
  type CampSessionState,
} from '../../utils/masteryEngine';
import { CAMP_NUANCE_BY_ID } from '../../data/mastery/campChallengeBank';

export interface CampDebriefViewProps {
  debrief: CampDebriefSummary;
  session: CampSessionState;
  onStartCampSession: () => void;
  onReturnToLobby: () => void;
}

export function CampDebriefView({
  debrief,
  session,
  onStartCampSession,
  onReturnToLobby,
}: CampDebriefViewProps) {
  return (
    <div className="space-y-3" data-testid="training-camp-debrief">
      <div className="rounded-lg border border-orange-500/35 bg-gradient-to-br from-orange-950/25 via-zinc-900/90 to-zinc-950 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded bg-orange-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-orange-300 border border-orange-500/30">
            <Award className="h-3 w-3 text-orange-400" />
            Examiner Circuit Debrief
          </span>
          <span className="font-mono text-xs font-bold text-ink-primary">
            {debrief.passedCount}/{debrief.totalCount} Rounds Held · {debrief.totalElapsedSec}s
          </span>
        </div>

        <h3 className="mt-2 text-sm font-bold text-ink-primary">
          {debrief.verdictHeadline}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
          {debrief.verdictDetail}
        </p>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded border border-subtle bg-surface-canvas px-2.5 py-2">
            <div className="text-[11px] uppercase tracking-wider text-ink-muted">
              Frontier Shift
            </div>
            <div className="mt-0.5 font-mono text-xs font-bold text-orange-300">
              Depth {debrief.transition.previousDepth} → {debrief.transition.nextDepth}
            </div>
          </div>
          <div className="rounded border border-subtle bg-surface-canvas px-2.5 py-2">
            <div className="text-[11px] uppercase tracking-wider text-ink-muted">
              Newly Proven
            </div>
            <div className="mt-0.5 font-mono text-xs font-bold text-emerald-400">
              +{debrief.transition.newlyProvenNuances.length} Nuance
              {debrief.transition.newlyProvenNuances.length === 1 ? '' : 's'}
            </div>
          </div>
          <div className="rounded border border-subtle bg-surface-canvas px-2.5 py-2">
            <div className="text-[11px] uppercase tracking-wider text-ink-muted">
              Overtime Rounds
            </div>
            <div className="mt-0.5 font-mono text-xs font-bold text-ink-secondary">
              {debrief.timedOutCount}
            </div>
          </div>
        </div>

        {debrief.transition.newlyProvenNuances.length > 0 && (
          <div className="mt-2.5 rounded border border-emerald-500/30 bg-emerald-950/20 px-2.5 py-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              Newly Proven Under Active Interrogation
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {debrief.transition.newlyProvenNuances.map((id) => (
                <span
                  key={id}
                  className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[11px] font-medium text-emerald-200"
                >
                  <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                  {CAMP_NUANCE_BY_ID[id]?.shortLabel ?? id}
                </span>
              ))}
            </div>
          </div>
        )}

        {debrief.transition.newlyShakyNuances.length > 0 && (
          <div className="mt-2.5 rounded border border-amber-500/30 bg-amber-950/20 px-2.5 py-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              Cracks Exposed (Locked for Next Circuit)
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {debrief.transition.newlyShakyNuances.map((id) => (
                <span
                  key={id}
                  className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-medium text-amber-200"
                >
                  <AlertTriangle className="h-3 w-3 text-amber-400" />
                  {CAMP_NUANCE_BY_ID[id]?.shortLabel ?? id}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-3 rounded border border-subtle bg-surface-canvas px-2.5 py-2 text-xs text-ink-secondary">
          <span className="font-semibold text-orange-300">Next Circuit Lock: </span>
          {debrief.nextPriorityNuance.shortLabel} ({debrief.nextPriorityNuance.specRefs.join(', ')})
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onStartCampSession}
            data-testid="launch-next-camp-circuit-btn"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-orange-600 px-3 py-2 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-orange-500"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Launch Next {CAMP_SESSION_ROUNDS}-Round Circuit (Depth {debrief.transition.nextDepth})
          </button>
          <button
            type="button"
            onClick={onReturnToLobby}
            className="inline-flex items-center gap-1 rounded-md border border-strong bg-surface-elevated px-2.5 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-interactive"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Briefing
          </button>
        </div>
      </div>

      {/* Round-by-Round Interrogation Log */}
      <div className="rounded-lg border border-subtle bg-surface-panel p-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
          Round-by-Round Interrogation Log
        </div>
        <div className="mt-2 space-y-1.5">
          {session.outcomes.map((item) => (
            <div
              key={item.roundNumber}
              className={`rounded border px-2.5 py-2 text-xs ${
                item.passed
                  ? 'border-emerald-500/25 bg-emerald-950/10'
                  : 'border-rose-500/30 bg-rose-950/15'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-medium text-ink-primary">
                  {item.passed ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                  )}
                  <span>
                    R{item.roundNumber}: {getCampRoundLabel(item.kind).shortLabel}
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted">
                    (L{item.lessonIds.join('×L')})
                  </span>
                </div>
                <span
                  className={`font-mono text-[11px] ${
                    item.timedOut ? 'text-amber-300' : 'text-ink-muted'
                  }`}
                >
                  {item.elapsedSec}s{item.timedOut ? ' (OT)' : ''}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-ink-secondary">{item.title}</div>
              {item.takeaway && (
                <div className="mt-0.5 text-[11px] text-ink-muted">{item.takeaway}</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
