import {
  ArrowRight,
  CheckCircle2,
  Code2,
  Loader2,
  Terminal,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  CAMP_SESSION_ROUNDS,
  getCampRoundLabel,
  type CampRoundPlan,
} from '../../utils/masteryEngine';
import type { TutorResponse } from '../../types/workbench';

export interface CampCodingRoundStageProps {
  currentRound: CampRoundPlan;
  activeCodingDrill: TutorResponse | null;
  drillCheckResult: TutorResponse | null;
  roundSolved: boolean;
  roundPassed: boolean;
  onLoadDrillCode: (code: string, title: string) => void;
  onForfeitCodingRound: () => void;
  onAdvanceRound: () => void;
}

export function CampCodingRoundStage({
  currentRound,
  activeCodingDrill,
  drillCheckResult,
  roundSolved,
  roundPassed,
  onLoadDrillCode,
  onForfeitCodingRound,
  onAdvanceRound,
}: CampCodingRoundStageProps) {
  const roundMeta = getCampRoundLabel(currentRound.kind);

  if (!activeCodingDrill) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-subtle bg-surface-panel py-10 text-center">
        <Loader2 className="h-5 w-5 animate-spin text-orange-400" />
        <p className="mt-2 text-xs font-medium text-ink-secondary">
          Synthesizing compiler-verified {roundMeta.shortLabel} in the editor...
        </p>
      </div>
    );
  }

  return (
    <div
      className="space-y-3 rounded-lg border border-subtle bg-surface-panel p-3"
      data-testid={`camp-round-${currentRound.kind}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {currentRound.kind === 'bug-surgery' ? (
            <Wrench className="h-4 w-4 text-amber-400" />
          ) : (
            <Code2 className="h-4 w-4 text-orange-400" />
          )}
          <h4 className="text-xs font-bold text-ink-primary">{activeCodingDrill.title}</h4>
        </div>
        <span className="rounded bg-orange-500/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-orange-300 border border-orange-500/30">
          Live Editor + rustc
        </span>
      </div>

      <p className="text-xs leading-relaxed text-ink-secondary">{activeCodingDrill.explanation}</p>

      {activeCodingDrill.requirements && activeCodingDrill.requirements.length > 0 && (
        <div className="rounded border border-subtle bg-surface-canvas p-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-orange-300">
            Mandatory Spec Constraints
          </div>
          <ul className="mt-1.5 space-y-1">
            {activeCodingDrill.requirements.map((req, idx) => (
              <li key={idx} className="flex items-start gap-1.5 text-xs text-ink-primary">
                <span className="mt-0.5 font-mono text-[11px] text-orange-400">
                  {idx + 1}.
                </span>
                <span>{req}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded border border-subtle bg-surface-canvas px-2.5 py-2 text-[11px] text-ink-secondary">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-orange-300">
            <Terminal className="h-3.5 w-3.5" />
            Loaded in Editor — press{' '}
            <kbd className="rounded bg-surface-elevated px-1 py-0.5 font-mono text-[11px]">
              Run with rustc
            </kbd>{' '}
            to verify &amp; auto-check.
          </span>
          {activeCodingDrill.starterCode && (
            <button
              type="button"
              onClick={() =>
                onLoadDrillCode(
                  activeCodingDrill.starterCode!,
                  `Camp R${currentRound.roundNumber}: ${activeCodingDrill.title}`
                )
              }
              className="shrink-0 rounded border border-strong bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-ink-primary hover:bg-surface-interactive"
            >
              Reload Starter
            </button>
          )}
        </div>
      </div>

      {drillCheckResult && !roundSolved && drillCheckResult.verdict === 'needs-work' && (
        <div className="rounded border border-amber-500/35 bg-amber-950/20 p-2.5 text-xs text-amber-200">
          <div className="font-bold text-amber-300">
            Examiner Hold: {drillCheckResult.title}
          </div>
          <p className="mt-0.5 text-[11px] leading-relaxed">
            {drillCheckResult.explanation}
          </p>
        </div>
      )}

      {!roundSolved ? (
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-ink-muted">
            Passing <code className="text-ink-secondary">Run with rustc</code> + AI Spec Check
            automatically clears this round.
          </span>
          <button
            type="button"
            onClick={onForfeitCodingRound}
            data-testid="camp-forfeit-coding-btn"
            className="shrink-0 rounded border border-strong bg-surface-panel px-2.5 py-1 text-[11px] text-ink-muted hover:border-rose-500/40 hover:text-rose-300"
          >
            Expose Rule &amp; Move On
          </button>
        </div>
      ) : (
        <div
          className={`rounded-md border p-2.5 text-xs ${
            roundPassed
              ? 'border-emerald-500/35 bg-emerald-950/20 text-emerald-200'
              : 'border-rose-500/35 bg-rose-950/20 text-rose-200'
          }`}
          data-testid="camp-round-feedback"
        >
          <div className="flex items-center gap-1.5 font-bold">
            {roundPassed ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <XCircle className="h-4 w-4 text-rose-400" />
            )}
            <span>
              {roundPassed
                ? 'Live rustc & Spec Check Proven!'
                : 'Round Forfeited — Nuance Locked for Follow-Up'}
            </span>
          </div>
          {!roundPassed && activeCodingDrill.hints.length > 0 && (
            <p className="mt-1 text-[11px] text-ink-secondary">
              Key invariant: {activeCodingDrill.hints[0]}
            </p>
          )}
          <button
            type="button"
            onClick={onAdvanceRound}
            data-testid="camp-next-round-btn"
            className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded bg-ink-primary px-3 py-1.5 text-xs font-bold text-surface-canvas hover:bg-white"
          >
            <span>
              {currentRound.roundNumber >= CAMP_SESSION_ROUNDS
                ? 'Complete Circuit & View Debrief'
                : `Advance to Round ${currentRound.roundNumber + 1}`}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
