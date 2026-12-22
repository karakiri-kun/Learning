import { memo, useState } from 'react';
import { ArrowRight, Check, RotateCcw, Sparkles } from 'lucide-react';
import type { AssemblyPipelineSpec, AssemblyPipelineStep } from './types';

interface AssemblyPipelinePrimitiveProps {
  spec: AssemblyPipelineSpec;
  onInteract?: () => void;
}

const TONE_MAP: Record<AssemblyPipelineStep['tone'], { badge: string; stepActive: string; outputChip: string; chamberLit: string; label: string }> = {
  sky: {
    badge: 'bg-sky-500/15 border-sky-400/35 text-sky-200',
    stepActive: 'border-sky-400/45 bg-sky-500/[0.06]',
    outputChip: 'bg-sky-500/20 border-sky-400/50 text-sky-100',
    chamberLit: 'bg-sky-500/20 border-sky-400/65 text-sky-50',
    label: 'text-sky-300',
  },
  amber: {
    badge: 'bg-amber-500/15 border-amber-400/35 text-amber-200',
    stepActive: 'border-amber-400/45 bg-amber-500/[0.06]',
    outputChip: 'bg-amber-500/20 border-amber-400/50 text-amber-100',
    chamberLit: 'bg-amber-500/20 border-amber-400/65 text-amber-50',
    label: 'text-amber-300',
  },
  emerald: {
    badge: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200',
    stepActive: 'border-emerald-400/45 bg-emerald-500/[0.06]',
    outputChip: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100',
    chamberLit: 'bg-emerald-500/20 border-emerald-400/65 text-emerald-50',
    label: 'text-emerald-300',
  },
  rose: {
    badge: 'bg-rose-500/15 border-rose-400/35 text-rose-200',
    stepActive: 'border-rose-400/45 bg-rose-500/[0.06]',
    outputChip: 'bg-rose-500/20 border-rose-400/50 text-rose-100',
    chamberLit: 'bg-rose-500/20 border-rose-400/65 text-rose-50',
    label: 'text-rose-300',
  },
};

export const AssemblyPipelinePrimitive = memo(function AssemblyPipelinePrimitive({
  spec,
  onInteract,
}: AssemblyPipelinePrimitiveProps) {
  const [presetId, setPresetId] = useState(spec.presets[0]?.id ?? '');
  const [lockedByPreset, setLockedByPreset] = useState<Record<string, ReadonlySet<string>>>({});
  const [feedbackByKey, setFeedbackByKey] = useState<Record<string, string>>({});
  const [showFormal, setShowFormal] = useState(false);

  const preset = spec.presets.find((p) => p.id === presetId) ?? spec.presets[0];
  if (!preset) return null;

  const lockedIds = lockedByPreset[preset.id] ?? new Set<string>();
  const allLocked = preset.steps.every((s) => lockedIds.has(s.id));
  const firstUnlockedIdx = preset.steps.findIndex((s) => !lockedIds.has(s.id));

  const setPresetLocked = (next: ReadonlySet<string>) =>
    setLockedByPreset((prev) => ({ ...prev, [preset.id]: next }));

  const handleSelectPreset = (nextId: string) => {
    setPresetId(nextId);
    setShowFormal(false);
    onInteract?.();
  };

  const handlePickChoice = (step: AssemblyPipelineStep, choiceId: string) => {
    const choice = step.choices.find((c) => c.id === choiceId);
    if (!choice) return;
    const key = `${preset.id}:${step.id}`;
    if (!choice.isCorrect) {
      setFeedbackByKey((prev) => ({ ...prev, [key]: choice.feedback }));
      return;
    }
    const nextLocked = new Set(lockedIds);
    nextLocked.add(step.id);
    setPresetLocked(nextLocked);
    setFeedbackByKey((prev) => {
      if (!(key in prev)) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    onInteract?.();
  };

  const handleAutoAssemble = () => {
    setPresetLocked(new Set(preset.steps.map((s) => s.id)));
    onInteract?.();
  };

  const handleReset = () => {
    setPresetLocked(new Set());
    setFeedbackByKey((prev) => {
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith(`${preset.id}:`)) next[k] = v;
      }
      return next;
    });
  };

  return (
    <div data-testid="assembly-pipeline-primitive" className="bg-[#0B1018] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {spec.promptLabel && (
            <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] mr-1">{spec.promptLabel}</span>
          )}
          {spec.presets.length > 1 &&
            spec.presets.map((item) => {
              const active = item.id === preset.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`assembly-preset-${item.id}`}
                  onClick={() => handleSelectPreset(item.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-mono font-semibold transition-colors ${
                    active ? 'bg-sky-500/20 border-sky-400/70 text-white' : 'bg-white/[0.03] border-white/[0.08] text-[var(--text-secondary)] hover:bg-white/[0.07] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
        </div>

        <button
          type="button"
          data-testid={allLocked ? 'assembly-reset-btn' : 'assembly-auto-btn'}
          onClick={allLocked ? handleReset : handleAutoAssemble}
          className="self-start sm:self-center shrink-0 rounded-lg border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.09] px-2.5 py-1 text-xs font-mono text-[var(--text-secondary)] hover:text-white inline-flex items-center gap-1.5 transition-colors"
        >
          {allLocked ? <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> : <Sparkles className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />}
          <span>{allLocked ? 'Reset' : 'Auto-assemble'}</span>
        </button>
      </div>

      {/* Running Input -> Goal Header */}
      <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-mono font-bold text-white shrink-0">
          <span className="px-2 py-0.5 rounded-md bg-white/[0.08] border border-white/[0.12]">{preset.inputLabel}</span>
          <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
        </span>
        <span className="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-snug flex-1 min-w-0">{preset.goalSummary}</span>
      </div>

      {/* Sequential Assembly Steps */}
      <ol className="space-y-2.5">
        {preset.steps.map((step, idx) => {
          const isLocked = lockedIds.has(step.id);
          const isUnlocked = isLocked || idx === firstUnlockedIdx;
          const tone = TONE_MAP[step.tone];
          const feedback = feedbackByKey[`${preset.id}:${step.id}`];

          return (
            <li
              key={step.id}
              data-testid={`assembly-step-${step.id}`}
              data-locked={isLocked ? 'true' : 'false'}
              className={`rounded-xl border p-3 sm:p-3.5 transition-colors ${
                isLocked ? 'border-emerald-400/35 bg-emerald-500/[0.05]' : isUnlocked ? tone.stepActive : 'border-white/[0.05] bg-white/[0.015] opacity-55'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  {isLocked && (
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-400/50 inline-flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 text-emerald-300" aria-hidden="true" />
                    </span>
                  )}
                  <span className="text-xs sm:text-[13px] font-semibold text-white">{step.stepLabel}</span>
                  <span className={`rounded-md border px-2 py-0.5 text-[10.5px] font-mono ${tone.badge}`}>{step.sourceCallback}</span>
                </div>
                {isLocked && (
                  <span data-testid={`assembly-output-chip-${step.id}`} className={`rounded-lg border px-2.5 py-0.5 text-xs font-mono font-semibold ${tone.outputChip}`}>
                    {step.outputChip}
                  </span>
                )}
              </div>

              {isUnlocked && !isLocked && (
                <div className="mt-2.5 space-y-2.5">
                  <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">{step.prompt}</p>
                  <div className="flex flex-wrap gap-2">
                    {step.choices.map((choice) => (
                      <button
                        key={choice.id}
                        type="button"
                        data-testid={`assembly-choice-${step.id}-${choice.id}`}
                        onClick={() => handlePickChoice(step, choice.id)}
                        className="rounded-lg border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] hover:border-white/25 px-3 py-1.5 text-xs font-mono font-medium text-white transition-colors"
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                  {feedback && (
                    <p data-testid={`assembly-feedback-${step.id}`} className="rounded-lg bg-white/[0.04] border border-white/[0.08] px-3 py-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                      {feedback}
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {/* Live Assembled Output Strip */}
      <div data-testid="assembly-output-strip" className="rounded-xl bg-[#090D14] border border-white/[0.08] p-3 sm:p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">{preset.finalArtifactLabel}</span>
          {preset.formalFormula && (
            <button
              type="button"
              data-testid="assembly-formal-toggle"
              onClick={() => setShowFormal((v) => !v)}
              className="text-[11px] font-mono text-sky-300 hover:text-sky-200 underline underline-offset-2 transition-colors"
            >
              {showFormal ? 'Hide Formal Notation' : 'Show Formal Notation'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {preset.finalChambers.map((chamber) => {
            const lit = lockedIds.has(chamber.stepId);
            const tone = TONE_MAP[chamber.tone];
            return (
              <div
                key={`${chamber.label}-${chamber.stepId}`}
                data-testid={`assembly-chamber-${chamber.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                data-lit={lit ? 'true' : 'false'}
                className={`rounded-lg border px-3 py-2 flex flex-col gap-0.5 transition-colors ${
                  lit ? tone.chamberLit : 'bg-white/[0.02] border-white/[0.07] text-[var(--text-muted)]'
                }`}
              >
                <span className={`text-[10px] font-mono uppercase tracking-wider ${lit ? tone.label : 'text-[var(--text-muted)]'}`}>{chamber.label}</span>
                <span className="text-xs sm:text-[13px] font-mono font-bold tabular-nums break-words">{lit ? chamber.value : '···'}</span>
              </div>
            );
          })}
        </div>

        {showFormal && preset.formalFormula && (
          <div data-testid="assembly-formal-formula" className="rounded-lg bg-white/[0.03] border border-white/[0.08] px-3 py-2 text-xs font-mono text-white/85">
            {preset.formalFormula}
          </div>
        )}
      </div>
    </div>
  );
});
