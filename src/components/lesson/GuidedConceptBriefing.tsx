import { memo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
} from 'lucide-react';
import type { LessonSpec } from '../../types/workbench';

interface GuidedConceptBriefingProps {
  lesson: LessonSpec;
  defaultCollapsed?: boolean;
  justLoadedKey: string | null;
  onLoadStarterClick: () => void;
  onPrefetchCode?: (code: string) => void;
  onOpenFullGlossary: () => void;
}

/**
 * Conversational Concept Briefing delivered by "Your Guide" at the start of a lesson.
 * Replaces the static 01/02/03 textbook wall with an interactive briefing bubble
 * that can be collapsed into a single summary line once the learner starts coding steps.
 */
export const GuidedConceptBriefing = memo(function GuidedConceptBriefing({
  lesson,
  defaultCollapsed = true,
  justLoadedKey,
  onLoadStarterClick,
  onPrefetchCode,
  onOpenFullGlossary,
}: GuidedConceptBriefingProps) {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(defaultCollapsed);
  const [selectedPieceIndex, setSelectedPieceIndex] = useState<number>(0);
  const [showTermsAndMentalModel, setShowTermsAndMentalModel] = useState<boolean>(false);

  const safePieceIndex =
    selectedPieceIndex < lesson.syntaxBreakdown.length ? selectedPieceIndex : 0;
  const activePiece = lesson.syntaxBreakdown[safePieceIndex];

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
              <span className="font-semibold text-[var(--text-primary)]">Concept Briefing</span>
              <span aria-hidden="true" className="text-white/20">
                ·
              </span>
              <span className="text-[var(--text-muted)]">Syntax Decoder</span>
            </div>
            {isCollapsed && (
              <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">{lesson.everydayAnalogy}</p>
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
          {/* Conversational Plain-English Analogy */}
          <div className="space-y-1">
            <h2 id="plain-idea-heading" className="text-xs font-semibold text-[var(--text-primary)]">
              Here’s the core mental model in plain English:
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {lesson.everydayAnalogy}
            </p>
          </div>

          {/* Compact Interactive Syntax Decoder */}
          {lesson.syntaxBreakdown.length > 0 && (
            <div className="space-y-2 pt-2.5 border-t border-[var(--border-subtle)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  {lesson.syntaxBreakdownTitle} — click any piece to decode it:
                </span>
              </div>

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
                      className={`min-h-8 px-2.5 py-1.5 rounded-[4px] border text-left transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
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
                    <span
                      className="text-xs font-mono"
                      style={{ color: 'var(--course-accent)' }}
                    >
                      {activePiece.label}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{activePiece.meaning}</p>
                </div>
              )}
            </div>
          )}

          {/* On-Demand Key Terms & How rustc Thinks Drawer */}
          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              aria-expanded={showTermsAndMentalModel}
              onClick={() => setShowTermsAndMentalModel((prev) => !prev)}
              className="w-full min-h-8 flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-white transition-colors py-1"
            >
              <span className="flex items-center gap-1.5">
                <BookOpen
                  className="w-3.5 h-3.5"
                  style={{ color: 'var(--course-accent)' }}
                  aria-hidden="true"
                />
                <span>
                  Unpack {lesson.glossaryTerms.length} Key Terms &amp; How rustc Thinks
                </span>
              </span>
              {showTermsAndMentalModel ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            {showTermsAndMentalModel && (
              <div className="mt-2.5 space-y-3 pt-2.5 border-t border-[var(--border-subtle)]">
                <div className="p-2.5 rounded-[4px] bg-[var(--surface-code)] border border-[var(--border-strong)] space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Cpu
                      className="w-3.5 h-3.5"
                      style={{ color: 'var(--course-accent)' }}
                      aria-hidden="true"
                    />
                    <span>Think Like rustc</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {lesson.compilerMentalModel}
                  </p>
                </div>

                <div className="space-y-2">
                  {lesson.glossaryTerms.map((item) => (
                    <div key={item.term} className="text-xs leading-relaxed">
                      <span className="font-semibold text-[var(--text-primary)]">{item.term}: </span>
                      <span className="text-[var(--text-secondary)]">{item.plainEnglish}</span>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={onOpenFullGlossary}
                    style={{ color: 'var(--course-accent)' }}
                    className="text-xs font-medium hover:brightness-125 transition-colors pt-1 inline-block"
                  >
                    Open Full Beginner Glossary →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
});
