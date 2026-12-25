import { memo, useEffect, useMemo, useState } from 'react';
import { Eye, Play, RefreshCw, Sparkles } from 'lucide-react';
import type { MathModuleSpec } from '../../types/course';
import type { MathTopicIntuition } from '../../data/courses/mathTopicIntuitionData';
import { getModuleConceptFamilies } from '../../utils/math/cramGenerators';
import { buildDynamicConceptBrief } from '../../utils/math/dynamicTeachingEngine';
import {
  getCachedFadedExampleCheck,
  isFadedExampleChecksLoaded,
  loadFadedExampleCheck,
  type FadedExampleCheck,
} from '../../utils/math/fadedExampleChecksLoader';
import { MathFormula } from './MathFormula';
import { MathInlineText } from './MathInlineText';
import { SurfaceCard } from '../ui/SurfaceCard';

interface LessonFormulaTheaterProps {
  module: MathModuleSpec;
  intuition: MathTopicIntuition;
  mode: 'formula' | 'example';
  canLoadInLab?: boolean;
  loadInLabLabel?: string;
  onLoadExampleInLab?: () => void;
}

/**
 * Focused, spacious in-place lens for Formula & Symbols OR Worked Example.
 * Keeps each view uncluttered by showing only the requested mental model cleanly centered.
 */
export const LessonFormulaTheater = memo(function LessonFormulaTheater({
  module,
  intuition,
  mode,
  canLoadInLab = false,
  loadInLabLabel = 'Try in Lab',
  onLoadExampleInLab,
}: LessonFormulaTheaterProps) {
  const [activeVarIdx, setActiveVarIdx] = useState(0);
  /** 0 = hidden, 1 = faded setup/steps shown, 2 = full answer revealed */
  const [revealStage, setRevealStage] = useState<0 | 1 | 2>(0);
  const [exampleSeed, setExampleSeed] = useState(17);
  const [familyIdx, setFamilyIdx] = useState(0);
  const [useClassicExample, setUseClassicExample] = useState(false);
  const [fadedChoiceId, setFadedChoiceId] = useState<string | null>(null);
  const [fadedCheckState, setFadedCheckState] = useState<{
    moduleId: string;
    check: FadedExampleCheck | null;
    loaded: boolean;
  }>(() => ({
    moduleId: module.id,
    check: mode === 'example' ? getCachedFadedExampleCheck(module.id) : null,
    loaded: mode !== 'example' || isFadedExampleChecksLoaded(),
  }));

  useEffect(() => {
    if (mode !== 'example') {
      setFadedCheckState({ moduleId: module.id, check: null, loaded: true });
      return;
    }
    if (isFadedExampleChecksLoaded()) {
      setFadedCheckState({
        moduleId: module.id,
        check: getCachedFadedExampleCheck(module.id),
        loaded: true,
      });
      return;
    }
    let cancelled = false;
    setFadedCheckState({ moduleId: module.id, check: null, loaded: false });
    void loadFadedExampleCheck(module.id)
      .then((check) => {
        if (cancelled) return;
        setFadedCheckState({ moduleId: module.id, check, loaded: true });
      })
      .catch(() => {
        if (cancelled) return;
        setFadedCheckState({ moduleId: module.id, check: null, loaded: true });
      });
    return () => {
      cancelled = true;
    };
  }, [mode, module.id]);

  const fadedCheck =
    mode === 'example'
      ? fadedCheckState.moduleId === module.id
        ? fadedCheckState.check
        : getCachedFadedExampleCheck(module.id)
      : null;
  const isFadedCheckLoading =
    mode === 'example' &&
    !isFadedExampleChecksLoaded() &&
    !(fadedCheckState.moduleId === module.id && fadedCheckState.loaded);

  useEffect(() => {
    setRevealStage(0);
    setFamilyIdx(0);
    setUseClassicExample(false);
    setFadedChoiceId(null);
    setExampleSeed((s) => ((s * 29 + 7) % 9000) + 17);
  }, [module.id]);

  const moduleFamilies = useMemo(() => getModuleConceptFamilies(module.id), [module.id]);
  const activeFamily = moduleFamilies[familyIdx % Math.max(1, moduleFamilies.length)] ?? null;
  const dynamicBrief = useMemo(
    () =>
      mode === 'example' && !useClassicExample && activeFamily
        ? buildDynamicConceptBrief({ family: activeFamily, seed: exampleSeed })
        : null,
    [mode, useClassicExample, activeFamily, exampleSeed]
  );

  const primaryFormula = module.formulas[0];
  const extraFormulas = module.formulas.slice(1);
  const safeVarIdx = activeVarIdx < intuition.variables.length ? activeVarIdx : 0;
  const activeVar = intuition.variables[safeVarIdx];

  if (mode === 'formula') {
    return (
      <SurfaceCard
        elevation="panel"
        padding="none"
        data-testid="lesson-formula-theater"
        className="w-full p-4 sm:p-6 space-y-5"
      >
        <div className="space-y-2.5 text-center max-w-2xl mx-auto">
          <div className="text-xs font-mono text-ink-muted">
            <MathInlineText text={primaryFormula ? primaryFormula.label : module.shortTitle} />
          </div>
          {intuition.coreIdea && (
            <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed max-w-xl mx-auto">
              <MathInlineText text={intuition.coreIdea} />
            </p>
          )}
          {primaryFormula && (
            <>
              <div className="py-2 text-lg sm:text-2xl text-ink-primary overflow-x-auto flex justify-center">
                <MathFormula
                  formulaId={primaryFormula.id}
                  expression={primaryFormula.expression}
                  displayMode
                />
              </div>
              {(primaryFormula.condition || primaryFormula.note) && (
                <div className="space-y-1 text-xs text-ink-muted max-w-xl mx-auto">
                  {primaryFormula.condition && (
                    <div className="font-mono text-[11px] text-sky-300/90">
                      <MathInlineText text={primaryFormula.condition} />
                    </div>
                  )}
                  {primaryFormula.note && (
                    <p className="leading-relaxed text-ink-secondary">
                      <MathInlineText text={primaryFormula.note} />
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {intuition.variables.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-subtle max-w-2xl mx-auto">
            <div
              className="flex flex-wrap justify-center gap-2.5"
              role="tablist"
              aria-label="Inspect formula symbols"
            >
              {intuition.variables.map((v, idx) => {
                const isSelected = idx === safeVarIdx;
                return (
                  <button
                    key={v.symbol}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    data-testid={`lesson-symbol-tab-${idx}`}
                    onClick={() => setActiveVarIdx(idx)}
                    style={
                      isSelected
                        ? {
                            borderColor: 'var(--course-accent)',
                            color: 'var(--course-accent)',
                            backgroundColor:
                              'color-mix(in srgb, var(--course-accent) 14%, transparent)',
                          }
                        : undefined
                    }
                    className={`px-4 py-2 rounded-xl border font-mono text-sm font-semibold transition-all ${
                      isSelected
                        ? ''
                        : 'border-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary hover:border-strong'
                    }`}
                  >
                    <MathInlineText text={v.symbol} />
                  </button>
                );
              })}
            </div>

            {activeVar && (
              <p
                data-testid="lesson-active-variable"
                className="text-center text-sm sm:text-[15px] text-ink-secondary leading-relaxed max-w-xl mx-auto pt-1"
              >
                <strong className="font-mono text-ink-primary mr-1.5">
                  <MathInlineText text={activeVar.symbol} />
                </strong>
                — <MathInlineText text={activeVar.meaning} />
              </p>
            )}
          </div>
        )}

        {extraFormulas.length > 0 && (
          <div
            data-testid="lesson-supporting-formulas"
            className="pt-4 border-t border-subtle space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-mono uppercase tracking-wider text-ink-secondary">
                Key Formulas &amp; Rules for This Topic
              </h4>
              <span className="text-[11px] font-mono text-ink-muted">
                {extraFormulas.length} {extraFormulas.length === 1 ? 'rule' : 'rules'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {extraFormulas.map((f) => (
                <div
                  key={f.id}
                  data-testid={`lesson-formula-card-${f.id}`}
                  className="rounded-xl border border-subtle bg-surface-elevated p-3.5 space-y-1.5"
                >
                  <div className="text-xs font-medium text-ink-secondary">
                    <MathInlineText text={f.label} />
                  </div>
                  <div className="text-xs text-ink-primary overflow-x-auto">
                    <MathFormula formulaId={f.id} expression={f.expression} displayMode />
                  </div>
                  {f.condition && (
                    <div className="text-[11px] font-mono text-sky-300/90">
                      <MathInlineText text={f.condition} />
                    </div>
                  )}
                  {f.note && (
                    <p className="text-xs text-ink-muted leading-relaxed">
                      <MathInlineText text={f.note} />
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </SurfaceCard>
    );
  }

  const handleFreshNumbers = () => {
    setUseClassicExample(false);
    setRevealStage(0);
    setExampleSeed((s) => s + 1);
    if (moduleFamilies.length > 1) {
      setFamilyIdx((i) => (i + 1) % moduleFamilies.length);
    }
  };

  return (
    <SurfaceCard
      elevation="panel"
      padding="none"
      data-testid="lesson-worked-case"
      className="w-full p-4 sm:p-6 space-y-4"
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="text-xs font-mono text-ink-muted flex items-center gap-1.5">
          {dynamicBrief && (
            <Sparkles
              className="w-3.5 h-3.5"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
          )}
          <span>
            {dynamicBrief
              ? `Live worked example · ${activeFamily?.shortTag ?? module.shortTitle}`
              : `Worked example · ${module.shortTitle}`}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {moduleFamilies.length > 0 && (
            <>
              <button
                type="button"
                data-testid="lesson-fresh-numbers-btn"
                onClick={handleFreshNumbers}
                className="px-3 py-1.5 rounded-lg text-xs font-mono font-medium bg-surface-elevated hover:bg-surface-interactive border border-subtle text-ink-primary inline-flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Fresh Numbers</span>
              </button>
              <button
                type="button"
                data-testid="lesson-classic-example-btn"
                onClick={() => {
                  setUseClassicExample((v) => !v);
                  setRevealStage(0);
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-mono text-ink-muted hover:text-ink-primary hover:bg-surface-elevated transition-colors"
              >
                {useClassicExample ? 'Live Mode' : 'Classic'}
              </button>
            </>
          )}
          {canLoadInLab && onLoadExampleInLab && (
            <button
              type="button"
              data-testid="lesson-load-worked-preset-btn"
              onClick={onLoadExampleInLab}
              className="px-3 py-1.5 rounded-lg text-xs font-mono font-medium bg-surface-elevated hover:bg-surface-interactive border border-subtle text-ink-primary inline-flex items-center gap-1.5 transition-colors"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{loadInLabLabel}</span>
            </button>
          )}
        </div>
      </div>

      <div className="text-base sm:text-lg font-mono text-ink-primary leading-relaxed">
        <MathInlineText
          text={dynamicBrief ? dynamicBrief.liveExample.prompt : intuition.workedRecipe.example}
        />
      </div>

      {revealStage === 2 ? (
        <div
          data-testid="lesson-example-result"
          className="rounded-xl bg-emerald-500/[0.08] border border-emerald-400/30 p-4 space-y-2.5"
        >
          {dynamicBrief && dynamicBrief.liveExample.steps.length > 0 && (
            <ol className="space-y-1.5 text-xs sm:text-sm text-ink-secondary list-decimal list-inside">
              {dynamicBrief.liveExample.steps.map((step, idx) => (
                <li key={idx}>
                  <MathInlineText text={step} />
                </li>
              ))}
            </ol>
          )}
          <div className="text-sm sm:text-base font-mono font-semibold text-emerald-200">
            ⇒{' '}
            <MathInlineText
              text={
                dynamicBrief
                  ? dynamicBrief.liveExample.canonicalAnswer
                  : intuition.workedRecipe.result
              }
            />
          </div>
          {dynamicBrief?.liveExample.why && (
            <p className="text-xs text-emerald-100/80 leading-relaxed pt-1 border-t border-emerald-400/20">
              <MathInlineText text={dynamicBrief.liveExample.why} />
            </p>
          )}
        </div>
      ) : revealStage === 1 && dynamicBrief && dynamicBrief.liveExample.steps.length > 1 ? (
        <div
          data-testid="lesson-example-faded-steps"
          className="rounded-xl bg-sky-500/[0.07] border border-sky-400/30 p-4 space-y-3"
        >
          <div className="text-[11px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
            Step 1 of 2 · Setup &amp; Intermediate Steps
          </div>
          <ol className="space-y-1.5 text-xs sm:text-sm text-ink-secondary list-decimal list-inside">
            {dynamicBrief.liveExample.steps.slice(0, -1).map((step, idx) => (
              <li key={idx}>
                <MathInlineText text={step} />
              </li>
            ))}
          </ol>
          <div className="pt-2 flex items-center justify-between gap-3 flex-wrap border-t border-sky-400/20">
            <p className="text-xs text-ink-muted">
              Finish the final calculation in your head, then verify.
            </p>
            <button
              type="button"
              data-testid="lesson-reveal-final-btn"
              onClick={() => setRevealStage(2)}
              className="px-4 py-2 rounded-lg text-xs sm:text-sm font-medium bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-100 inline-flex items-center gap-1.5 transition-colors"
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              <span>Reveal Final Answer</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="pt-2 flex items-center justify-between gap-3 flex-wrap border-t border-subtle">
          <p className="text-xs sm:text-sm text-ink-muted">
            Work out the setup in your head, then reveal the steps before the final answer.
          </p>
          <button
            type="button"
            data-testid="lesson-reveal-example-btn"
            onClick={() =>
              setRevealStage(
                dynamicBrief && dynamicBrief.liveExample.steps.length > 1 ? 1 : 2
              )
            }
            className="px-4 py-2 rounded-lg text-xs sm:text-sm font-medium bg-surface-elevated hover:bg-surface-interactive border border-subtle text-ink-primary inline-flex items-center gap-1.5 transition-colors"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
            <span>
              {dynamicBrief && dynamicBrief.liveExample.steps.length > 1
                ? 'Reveal Setup & Steps'
                : 'Reveal Result'}
            </span>
          </button>
        </div>
      )}

      {isFadedCheckLoading && !fadedCheck && (
        <div
          data-testid="lesson-faded-check"
          aria-busy="true"
          className="pt-4 border-t border-subtle space-y-2.5 animate-pulse"
        >
          <div className="h-3.5 w-64 rounded bg-white/10" />
          <div className="flex flex-wrap gap-2">
            <div className="h-7 w-24 rounded-lg bg-white/[0.06]" />
            <div className="h-7 w-24 rounded-lg bg-white/[0.06]" />
          </div>
        </div>
      )}

      {fadedCheck && (() => {
        const picked = fadedCheck.choices.find((c) => c.id === fadedChoiceId) ?? null;
        return (
          <div
            data-testid="lesson-faded-check"
            className="pt-4 border-t border-subtle space-y-2.5"
          >
            <p className="text-xs sm:text-[13px] font-medium text-ink-primary leading-relaxed">
              {fadedCheck.prompt}
            </p>
            <div className="flex flex-wrap gap-2">
              {fadedCheck.choices.map((c) => {
                const isSelected = c.id === fadedChoiceId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`faded-check-choice-${c.id}`}
                    aria-pressed={isSelected}
                    onClick={() => setFadedChoiceId(c.id)}
                    className={`px-3.5 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors ${
                      isSelected && c.isCorrect
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                        : isSelected
                          ? 'bg-surface-interactive border-strong text-ink-primary'
                          : 'bg-surface-elevated border-subtle text-ink-secondary hover:bg-surface-interactive hover:text-ink-primary'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
            {picked && (
              <p
                data-testid="lesson-faded-check-feedback"
                className={`text-xs leading-relaxed rounded-lg border px-3 py-2 ${
                  picked.isCorrect
                    ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-100'
                    : 'bg-surface-elevated border-subtle text-ink-secondary'
                }`}
              >
                {picked.feedback}
              </p>
            )}
          </div>
        );
      })()}
    </SurfaceCard>
  );
});
