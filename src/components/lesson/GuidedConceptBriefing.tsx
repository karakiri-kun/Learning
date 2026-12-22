import { memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Play,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { buildDynamicRustConceptBrief } from '../../utils/rust/proceduralRustEngine';
import type { LessonSpec, MasteryStats } from '../../types/workbench';

type BriefStage = 'trace' | 'idea' | 'syntax';

function renderInlineRichText(text: string) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="px-1 py-0.5 rounded bg-white/[0.08] font-mono text-[11px] text-ink-primary">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

interface GuidedConceptBriefingProps {
  lesson: LessonSpec;
  masteryStats?: MasteryStats;
  defaultCollapsed?: boolean;
  justLoadedKey: string | null;
  onLoadStarterClick: () => void;
  onLoadPracticeCode?: (code: string, title: string) => void;
  onPrefetchCode?: (code: string) => void;
  onOpenFullGlossary: () => void;
}

/**
 * Stateful 3-stage Rust Concept Briefing: displays one focused lens at a time
 * (1. Live Trace -> 2. Mental Model -> 3. Syntax Decoder) instead of stacking 5 blocks.
 */
export const GuidedConceptBriefing = memo(function GuidedConceptBriefing({
  lesson,
  masteryStats,
  defaultCollapsed = true,
  justLoadedKey,
  onLoadStarterClick,
  onLoadPracticeCode,
  onPrefetchCode,
  onOpenFullGlossary,
}: GuidedConceptBriefingProps) {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(defaultCollapsed);
  const [selectedPieceIndex, setSelectedPieceIndex] = useState<number>(0);
  const [exampleSeed, setExampleSeed] = useState<number>(() => lesson.id * 37 + 11);
  const [loadedTraceFlash, setLoadedTraceFlash] = useState<boolean>(false);

  const dynamicBrief = useMemo(
    () => buildDynamicRustConceptBrief({ lesson, stats: masteryStats, seed: exampleSeed }),
    [lesson, masteryStats, exampleSeed]
  );

  const [stage, setStage] = useState<BriefStage>(() =>
    dynamicBrief.masteryTier === 'foundations' ? 'idea' : 'trace'
  );

  const safePieceIndex =
    selectedPieceIndex < lesson.syntaxBreakdown.length ? selectedPieceIndex : 0;
  const activePiece = lesson.syntaxBreakdown[safePieceIndex];

  const handleLoadLiveTrace = () => {
    if (!onLoadPracticeCode) {
      onLoadStarterClick();
      return;
    }
    onLoadPracticeCode(dynamicBrief.workedTrace.code, dynamicBrief.workedTrace.title);
    setLoadedTraceFlash(true);
    window.setTimeout(() => setLoadedTraceFlash(false), 1000);
  };

  return (
    <section
      aria-labelledby="plain-idea-heading"
      className="rounded-lg bg-white/[0.02] border border-[var(--border-subtle)] overflow-hidden"
    >
      {/* Quiet Concept Briefing Header */}
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          aria-expanded={!isCollapsed}
          onClick={() => setIsCollapsed((prev) => !prev)}
          className="flex items-center gap-2.5 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] rounded"
        >
          <BookOpen
            className="w-4 h-4 shrink-0"
            style={{ color: 'var(--course-accent)' }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-semibold text-[var(--text-primary)]">Dynamic Concept Brief</span>
              <span aria-hidden="true" className="text-white/20">
                ·
              </span>
              <span className="text-[var(--text-muted)]">Live Trace &amp; Syntax</span>
            </div>
            {isCollapsed && (
              <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                {renderInlineRichText(lesson.everydayAnalogy)}
              </p>
            )}
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="load-lesson-starter"
            onClick={onLoadStarterClick}
            onPointerEnter={() => onPrefetchCode?.(lesson.starterCode)}
            onFocus={() => onPrefetchCode?.(lesson.starterCode)}
            className={`min-h-8 px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors ${
              justLoadedKey === 'starter'
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {justLoadedKey === 'starter' && <Check className="w-3 h-3" aria-hidden="true" />}
            <span>{justLoadedKey === 'starter' ? 'Loaded' : 'Load Example'}</span>
          </button>

          <button
            type="button"
            aria-label={isCollapsed ? 'Expand concept briefing' : 'Collapse concept briefing'}
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="min-h-8 min-w-8 p-1.5 inline-flex items-center justify-center text-[var(--text-muted)] hover:text-white rounded-md hover:bg-white/[0.06] transition-colors"
          >
            {isCollapsed ? (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <div className="px-4 py-3.5 border-t border-[var(--border-subtle)] space-y-3.5">
          {/* Clean 3-State Switcher: One Focus Lens at a Time */}
          <div
            role="tablist"
            aria-label="Lesson briefing states"
            className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]"
          >
            <div className="flex items-center gap-3">
              {(
                [
                  { id: 'trace', label: 'Live Trace' },
                  { id: 'idea', label: 'Mental Model' },
                  { id: 'syntax', label: 'Syntax' },
                ] as const
              ).map((tab) => {
                const isSelected = stage === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    data-testid={`rust-brief-tab-${tab.id}`}
                    onClick={() => setStage(tab.id)}
                    style={isSelected ? { color: 'var(--course-accent)' } : undefined}
                    className={`text-xs transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
              {dynamicBrief.masteryPct}% track
            </span>
          </div>

          {stage === 'trace' && (
            <div
              data-testid="rust-brief-live-example"
              className="rounded-md bg-[var(--surface-code)] border border-[var(--border-strong)] overflow-hidden"
            >
              <div className="px-3 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 flex-wrap">
                <div className="min-w-0">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--course-accent)]">
                    Live Trace Example
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {renderInlineRichText(dynamicBrief.workedTrace.title)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="rust-brief-fresh-example-btn"
                    onClick={() => setExampleSeed(dynamicBrief.nextSeed)}
                    className="min-h-7 px-2 py-1 text-[11px] font-medium rounded-[4px] border border-[var(--border-strong)] bg-white/[0.04] hover:bg-white/[0.09] text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors"
                  >
                    <RefreshCw className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
                    <span>Fresh Example</span>
                  </button>
                  <button
                    type="button"
                    data-testid="rust-brief-load-trace-btn"
                    onClick={handleLoadLiveTrace}
                    className="min-h-7 px-2 py-1 text-[11px] font-medium rounded-[4px] border border-[var(--border-strong)] bg-white/[0.04] hover:bg-white/[0.09] text-emerald-300 inline-flex items-center gap-1 transition-colors"
                  >
                    {loadedTraceFlash ? (
                      <Check className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <Play className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span>{loadedTraceFlash ? 'Loaded' : 'Load into Editor'}</span>
                  </button>
                </div>
              </div>

              <div className="p-3 space-y-2.5">
                <pre className="text-xs font-mono text-ink-primary overflow-x-auto leading-relaxed">
                  <code>{dynamicBrief.workedTrace.code}</code>
                </pre>

                <div className="flex items-center gap-2 text-xs font-mono px-2.5 py-1.5 rounded bg-black/30 border border-white/10">
                  <span
                    className={
                      dynamicBrief.workedTrace.expectedVerdict === 'compiles'
                        ? 'text-emerald-400 font-semibold shrink-0'
                        : 'text-amber-300 font-semibold shrink-0'
                    }
                  >
                    {dynamicBrief.workedTrace.verdictLabel}:
                  </span>
                  <span className="text-[var(--text-primary)] truncate">
                    {dynamicBrief.workedTrace.stdoutOrError}
                  </span>
                </div>

                <ol className="space-y-1 text-xs text-[var(--text-secondary)] list-decimal pl-4">
                  {dynamicBrief.workedTrace.traceSteps.map((step) => (
                    <li key={step} className="leading-relaxed">
                      {renderInlineRichText(step)}
                    </li>
                  ))}
                </ol>

                <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-xs text-amber-200/90 leading-relaxed">
                    <span className="font-semibold text-amber-300">Watch out: </span>
                    {renderInlineRichText(dynamicBrief.workedTrace.trapSpotlight)}
                  </p>
                  <button
                    type="button"
                    onClick={() => setStage('idea')}
                    className="text-xs font-medium text-[var(--course-accent)] hover:brightness-125 inline-flex items-center gap-1 shrink-0"
                    style={{ color: 'var(--course-accent)' }}
                  >
                    <span>Why it works</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {stage === 'idea' && (
            <div data-testid="rust-brief-idea-pane" className="space-y-3">
              <div className="space-y-1">
                <h2 id="plain-idea-heading" className="text-xs font-semibold text-[var(--text-primary)]">
                  Plain-English Mental Model
                </h2>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  {renderInlineRichText(lesson.everydayAnalogy)}
                </p>
              </div>

              <div className="rounded-md bg-white/[0.03] border border-[var(--border-subtle)] p-2.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <Cpu
                    className="w-3.5 h-3.5"
                    style={{ color: 'var(--course-accent)' }}
                    aria-hidden="true"
                  />
                  <span>How rustc Thinks</span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {renderInlineRichText(lesson.compilerMentalModel)}
                </p>
              </div>

              <div className="flex items-start justify-between gap-2 text-xs text-[var(--text-muted)] pt-1">
                <span className="inline-flex items-start gap-1.5 min-w-0">
                  <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                  <span className="leading-relaxed">{renderInlineRichText(dynamicBrief.coachNote)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setStage('syntax')}
                  className="font-medium hover:brightness-125 inline-flex items-center gap-1 shrink-0"
                  style={{ color: 'var(--course-accent)' }}
                >
                  <span>Syntax</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {stage === 'syntax' && (
            <div data-testid="rust-brief-syntax-pane" className="space-y-3">
              {lesson.syntaxBreakdown.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)] block">
                    {lesson.syntaxBreakdownTitle} — pick one token to decode:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {lesson.syntaxBreakdown.map((piece, idx) => {
                      const isSelected = idx === safePieceIndex;
                      return (
                        <button
                          key={piece.code}
                          type="button"
                          aria-expanded={isSelected}
                          onClick={() => setSelectedPieceIndex(idx)}
                          style={
                            isSelected
                              ? { borderColor: 'color-mix(in srgb, var(--course-accent) 70%, transparent)' }
                              : undefined
                          }
                          className={`min-h-8 px-2.5 py-1.5 rounded-[4px] border text-left transition-colors ${
                            isSelected
                              ? 'bg-[var(--surface-interactive)] text-white'
                              : 'bg-[var(--surface-code)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:border-white/25'
                          }`}
                        >
                          <code className="font-mono text-xs text-sky-300 break-all">
                            {piece.code}
                          </code>
                        </button>
                      );
                    })}
                  </div>
                  {activePiece && (
                    <div className="p-2.5 rounded-[4px] bg-[var(--surface-code)] border border-[var(--border-strong)] space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <code className="font-mono text-xs text-sky-300">{activePiece.code}</code>
                        <span className="text-xs font-mono" style={{ color: 'var(--course-accent)' }}>
                          {activePiece.label}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                        {renderInlineRichText(activePiece.meaning)}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)] text-xs">
                <button
                  type="button"
                  onClick={onOpenFullGlossary}
                  style={{ color: 'var(--course-accent)' }}
                  className="font-medium hover:brightness-125 transition-colors"
                >
                  Open {lesson.glossaryTerms.length} Glossary Terms →
                </button>
                <button
                  type="button"
                  onClick={() => setStage('trace')}
                  className="text-[var(--text-muted)] hover:text-white transition-colors"
                >
                  Back to Live Trace
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
});
