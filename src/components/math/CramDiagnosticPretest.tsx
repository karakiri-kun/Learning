import { memo, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Crosshair, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import { PACE_MODE_META, type CramPaceMode } from '../../hooks/math/useProbabilityCramSchedule';
import type { MathCourseProgress } from '../../types/course';
import type { MathCramPack } from '../../types/mathCramPack';
import { playTactileCue } from '../../utils/audioChime';
import {
  loadCramBktStore,
  recordBktAttemptInStore,
  saveCramBktStore,
} from '../../utils/math/cramBktMastery';
import {
  classifyStagePlacements,
  computeDynamicStageBudgets,
  type StagePlacement,
} from '../../utils/math/cramDiagnosticEngine';
import { verifyMathProblemAnswer } from '../../utils/math/mathAnswerVerifier';
import { buildProceduralDiagnosticProbes } from '../../utils/math/proceduralRetentionAdapter';
import { MathInlineText } from './MathInlineText';

export interface CramDiagnosticCompletion {
  placements: Record<number, StagePlacement>;
  passedItems: Array<{ kind: 'trap' | 'problem'; itemId: string }>;
}

interface CramDiagnosticPretestProps {
  pack: MathCramPack;
  progress: MathCourseProgress;
  paceMode: CramPaceMode;
  targetFinishMs: number | null;
  onComplete: (result: CramDiagnosticCompletion) => void;
  onBack: () => void;
}

const PLACEMENT_BADGE: Record<StagePlacement, { label: string; cls: string }> = {
  'test-out': {
    label: 'Test-Out (Quick Verify)',
    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  },
  'drill-only': {
    label: 'Drill Only (Skip Lesson)',
    cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  },
  'full-guided': {
    label: 'Full Guided (+Extra Time)',
    cls: 'bg-amber-500/15 text-amber-200 border-amber-500/35',
  },
};

export const CramDiagnosticPretest = memo(function CramDiagnosticPretest({
  pack,
  progress,
  paceMode,
  targetFinishMs,
  onComplete,
  onBack,
}: CramDiagnosticPretestProps) {
  const [diagnosticSeed, setDiagnosticSeed] = useState<number>(() => (Date.now() % 8999) + 1000);
  const allProbes = useMemo(
    () => buildProceduralDiagnosticProbes(pack, progress, diagnosticSeed),
    [pack, progress, diagnosticSeed]
  );
  const activeProbes = useMemo(() => allProbes.filter((p) => !p.autoVerified), [allProbes]);

  const [stepIdx, setStepIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState('');
  const [answerText, setAnswerText] = useState('');
  const [passedByStage, setPassedByStage] = useState<Record<number, boolean>>({});
  const [passedItems, setPassedItems] = useState<Array<{ kind: 'trap' | 'problem'; itemId: string }>>([]);
  const [finished, setFinished] = useState(activeProbes.length === 0);

  const current = activeProbes[stepIdx];

  const handleRerollSet = () => {
    setDiagnosticSeed((s) => ((s * 37 + 19) % 8999) + 1000);
    setStepIdx(0);
    setSelectedChoice('');
    setAnswerText('');
    setPassedByStage({});
    setPassedItems([]);
    setFinished(false);
  };

  const advance = (passed: boolean) => {
    if (!current) return;
    if (current.proceduralMeta) {
      const isNumeric = current.kind === 'problem' && current.problem?.answerSpec.kind !== 'choice';
      const nextBkt = recordBktAttemptInStore(loadCramBktStore(), {
        conceptId: current.proceduralMeta.conceptId,
        stageId: current.proceduralMeta.stageId,
        isCorrect: passed,
        isNumericInput: isNumeric,
      });
      saveCramBktStore(nextBkt);
    }
    if (passed) {
      playTactileCue('pass');
      setPassedItems((prev) => [...prev, { kind: current.kind, itemId: current.itemId }]);
    }
    setPassedByStage((prev) => ({ ...prev, [current.stageNumber]: passed }));
    setSelectedChoice('');
    setAnswerText('');
    if (stepIdx + 1 < activeProbes.length) {
      setStepIdx((i) => i + 1);
    } else {
      playTactileCue('stage-unlock');
      setFinished(true);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current) return;
    if (current.kind === 'trap' && current.trap) {
      if (!selectedChoice) return;
      advance(selectedChoice === current.trap.correctChoiceId);
      return;
    }
    if (current.kind === 'problem' && current.problem) {
      const raw =
        current.problem.answerSpec.kind === 'choice' ? selectedChoice : answerText.trim();
      if (!raw) return;
      const res = verifyMathProblemAnswer(current.problem, raw);
      advance(res.passed);
    }
  };

  const placements = useMemo(
    () => classifyStagePlacements(passedByStage, allProbes, progress, pack),
    [allProbes, pack, passedByStage, progress]
  );

  const budgets = useMemo(
    () =>
      computeDynamicStageBudgets({
        baseStageMinutes: PACE_MODE_META[paceMode].stageMinutes,
        targetFinishMs,
        sessionStartMs: Date.now(),
        stagePlacements: placements,
      }),
    [paceMode, placements, targetFinishMs]
  );

  if (finished) {
    return (
      <div data-testid="cram-diagnostic-summary" className="space-y-4">
        <div className="space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300 inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Diagnostic Baseline Complete</span>
          </div>
          <h4 className="text-base font-semibold text-[var(--text-primary)]">
            Your Personalized Stage Allocation
          </h4>
          <p className="text-xs text-[var(--text-muted)]">
            Time saved from strong stages is automatically redistributed to weak stages and the Mock Exam.
          </p>
        </div>

        <div className="space-y-2">
          {allProbes.map((probe) => {
            const p = placements[probe.stageNumber] ?? 'full-guided';
            const badge = PLACEMENT_BADGE[p];
            return (
              <div
                key={probe.stageId}
                className="flex items-center justify-between gap-2 flex-wrap rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono text-[var(--text-muted)] mr-2">S{probe.stageNumber}</span>
                  <span className="font-medium text-[var(--text-primary)]">{probe.stageTitle}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`px-2 py-0.5 rounded border text-[10.5px] font-medium ${badge.cls}`}>
                    {badge.label}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
                    {budgets[probe.stageNumber]}m
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-1.5 rounded-md text-xs text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Back</span>
          </button>
          <button
            type="button"
            data-testid="cram-diagnostic-apply-btn"
            onClick={() => onComplete({ placements, passedItems })}
            style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
            className="px-4 py-2 rounded-md text-xs font-semibold hover:brightness-110 inline-flex items-center gap-1.5"
          >
            <span>Apply Personalized Plan</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  const isChoice =
    current &&
    (current.kind === 'trap' || current.problem?.answerSpec.kind === 'choice');
  const choices =
    current?.kind === 'trap'
      ? current.trap?.choices ?? []
      : current?.problem?.answerSpec.kind === 'choice'
        ? current.problem.answerSpec.choices
        : [];

  return (
    <form data-testid="cram-diagnostic-pretest" onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            data-testid="cram-diagnostic-exit-btn"
            onClick={onBack}
            className="text-xs text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1 transition-colors"
          >
            <span>← Exit Diagnostic</span>
          </button>
          <span className="font-mono uppercase tracking-wider text-sky-300 inline-flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Diagnostic Probe {stepIdx + 1} / {activeProbes.length} · Stage {current.stageNumber}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          {allProbes.length > activeProbes.length && (
            <span className="text-[11px] text-emerald-300 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              <span>{allProbes.length - activeProbes.length} stage(s) auto-verified</span>
            </span>
          )}
          <button
            type="button"
            data-testid="cram-diagnostic-reroll-btn"
            onClick={handleRerollSet}
            className="px-2 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-white inline-flex items-center gap-1 transition-colors"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>Fresh Set</span>
          </button>
        </div>
      </div>

      <div className="rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-3.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold text-[var(--text-primary)]">{current.title}</div>
          {current.proceduralMeta && (
            <span className="text-[10.5px] font-mono text-emerald-300/90 tabular-nums shrink-0">
              Fresh #{current.proceduralMeta.seed % 10000}
            </span>
          )}
        </div>
        <p data-testid="cram-diagnostic-prompt" className="text-xs text-[var(--text-secondary)] leading-relaxed">
          <MathInlineText text={current.prompt} />
        </p>
      </div>

      {isChoice ? (
        <div className="space-y-1.5">
          {choices.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedChoice(c.id)}
              className={`w-full text-left px-3 py-2 rounded-md border text-xs transition-colors ${
                selectedChoice === c.id
                  ? 'border-[var(--course-accent)] bg-white/[0.08] text-white'
                  : 'border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--text-secondary)] hover:border-white/25'
              }`}
            >
              <MathInlineText text={c.label} />
            </button>
          ))}
        </div>
      ) : (
        <input
          type="text"
          value={answerText}
          onChange={(e) => setAnswerText(e.target.value)}
          placeholder="Quick answer (or click Not Sure to get Full Guided)…"
          className="w-full px-3 py-2 rounded-md bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--course-accent)]"
        />
      )}

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => advance(false)}
          className="px-3 py-1.5 rounded-md text-xs text-amber-200/90 hover:text-amber-100 bg-amber-500/10 hover:bg-amber-500/20"
        >
          Not sure (Need Full Guided)
        </button>
        <button
          type="submit"
          disabled={isChoice ? !selectedChoice : !answerText.trim()}
          style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
          className="px-4 py-1.5 rounded-md text-xs font-semibold hover:brightness-110 disabled:opacity-40"
        >
          Submit Probe →
        </button>
      </div>
    </form>
  );
});
