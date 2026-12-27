import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Play,
  ShieldAlert,
  Target,
} from 'lucide-react';
import {
  CAMP_SESSION_ROUNDS,
  type CampFrontierProgress,
  type CampReadinessSummary,
} from '../../utils/masteryEngine';
import { CAMP_NUANCES } from '../../data/mastery/campChallengeBank';

export interface CampLobbyViewProps {
  frontier: CampFrontierProgress;
  readiness: CampReadinessSummary;
  onStartCampSession: () => void;
}

export function CampLobbyView({
  frontier,
  readiness,
  onStartCampSession,
}: CampLobbyViewProps) {
  return (
    <div className="space-y-3" data-testid="training-camp-lobby">
      <div className="rounded-lg border border-orange-500/35 bg-gradient-to-br from-orange-950/25 via-zinc-900/90 to-zinc-950 p-3.5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded bg-orange-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-orange-300 border border-orange-500/30">
                <Flame className="h-3 w-3 text-orange-400" />
                Rust Examiner Circuit
              </span>
              <span
                className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink-secondary border border-strong"
                data-testid="camp-frontier-depth-badge"
              >
                {readiness.depthTitle}
              </span>
            </div>
            <h3 className="mt-1.5 text-sm font-bold text-ink-primary">
              7-Round Multi-Format Interrogation
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
              No selection buffet. The Examiner locks onto your unproven or shaky Rust Reference
              nuances and presses them across 6 formats—rapid compiler verdicts, zero-choice
              stdout recall, fault-line triage, live <code className="text-orange-300">rustc</code>{' '}
              bug surgery, constraint coding, and Socratic invariant defense.
            </p>
          </div>
        </div>

        {/* Examiner Focus Banner */}
        <div className="mt-3 rounded-md border border-subtle bg-surface-canvas p-2.5">
          <div className="flex items-start gap-2">
            <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-400" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-300">
                  Examiner Priority Target
                </span>
                <span className="font-mono text-[11px] text-ink-muted">
                  {readiness.prioritySkillLabel}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-medium text-ink-primary">
                {readiness.priorityNuance.label}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                {readiness.examinerOpeningWant}
              </p>
            </div>
          </div>
        </div>

        {/* Frontier Stats Strip */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded border border-subtle bg-surface-panel px-2.5 py-2">
            <div className="text-[11px] uppercase tracking-wider text-ink-muted">
              Nuances Proven
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold text-emerald-400">
              {readiness.provenNuancesCount}
              <span className="text-xs font-normal text-ink-muted">
                /{readiness.totalNuancesCount}
              </span>
            </div>
            <div className="text-[11px] text-ink-muted">Non-MC verified</div>
          </div>
          <div className="rounded border border-subtle bg-surface-panel px-2.5 py-2">
            <div className="text-[11px] uppercase tracking-wider text-ink-muted">
              Difficulty Level
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold text-orange-300">
              Depth {frontier.frontierDepth}
            </div>
            <div className="text-[11px] text-ink-muted">
              Peak: Depth {frontier.peakFrontierDepth}
            </div>
          </div>
          <div className="rounded border border-subtle bg-surface-panel px-2.5 py-2">
            <div className="text-[11px] uppercase tracking-wider text-ink-muted">
              Exposed Cracks
            </div>
            <div
              className={`mt-0.5 font-mono text-sm font-bold ${
                readiness.shakyNuancesCount > 0 ? 'text-amber-400' : 'text-ink-secondary'
              }`}
            >
              {readiness.shakyNuancesCount}
            </div>
            <div className="text-[11px] text-ink-muted">
              {frontier.sessionsCompleted} circuit{frontier.sessionsCompleted === 1 ? '' : 's'} logged
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onStartCampSession}
          data-testid="enter-training-camp-btn"
          className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-md bg-orange-600 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-orange-500"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          Enter Training Camp ({CAMP_SESSION_ROUNDS}-Round Circuit)
        </button>
      </div>

      {/* 16 Core Reference & IEEE 754 Nuance Ledger */}
      <div className="rounded-lg border border-subtle bg-surface-panel p-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
            Rust Rules Checklist (Ch. 8 & 10 · IEEE 754 §3)
          </span>
          <span className="font-mono text-[11px] text-ink-muted">
            Active Recall & Synthesis Required
          </span>
        </div>
        <div className="mt-2 grid grid-cols-1 gap-1.5">
          {CAMP_NUANCES.map((nuance) => {
            const isProven = frontier.provenNuances.includes(nuance.id);
            const isShaky = frontier.shakyNuances.includes(nuance.id);
            const isPriority = readiness.priorityNuance.id === nuance.id;
            return (
              <div
                key={nuance.id}
                className={`flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-xs ${
                  isShaky
                    ? 'border-amber-500/35 bg-amber-950/15 text-amber-200'
                    : isProven
                      ? 'border-emerald-500/25 bg-emerald-950/15 text-ink-primary'
                      : isPriority
                        ? 'border-orange-500/35 bg-orange-950/15 text-ink-primary'
                        : 'border-subtle bg-surface-canvas text-ink-muted'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  {isShaky ? (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  ) : isProven ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <ShieldAlert
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isPriority ? 'text-orange-400' : 'text-ink-muted/70'
                      }`}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      {nuance.shortLabel}{' '}
                      <span className="font-mono text-[11px] text-ink-muted">
                        (L{nuance.lessons.join(', L')})
                      </span>
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                    isShaky
                      ? 'bg-amber-500/20 text-amber-300'
                      : isProven
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : isPriority
                           ? 'bg-orange-500/20 text-orange-300'
                           : 'bg-surface-elevated text-ink-muted'
                  }`}
                >
                  {isShaky
                    ? 'Crack Exposed'
                    : isProven
                      ? 'Proven'
                      : isPriority
                        ? 'Next Probe'
                        : 'Unproven'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
