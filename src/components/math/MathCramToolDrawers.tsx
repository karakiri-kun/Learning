import { lazy, memo, Suspense, useEffect } from 'react';
import { Calculator, MessageSquare, X } from 'lucide-react';
import type { MathCourseId } from '../../data/courses/mathCourses';
import type { MathCourseSpec } from '../../types/course';
import type { CourseGuideQuickPrompt } from '../guide/CourseGuideInlineChat';

const LazyCourseGuideInlineChat = lazy(() =>
  import('../guide/CourseGuideInlineChat').then((mod) => ({ default: mod.CourseGuideInlineChat }))
);
const LazyMathScratchEngine = lazy(() =>
  import('./scratch/MathScratchEngine').then((mod) => ({ default: mod.MathScratchEngine }))
);

export type CramToolDrawer = 'none' | 'calculator' | 'guide';

interface MathCramToolDrawersProps {
  courseId: MathCourseId;
  courseSpec: MathCourseSpec;
  activeModuleId?: string;
  activeItemId?: string;
  activeDrawer: CramToolDrawer;
  noHintsMode?: boolean;
  aiCoachEnabled?: boolean;
  isFocusSession?: boolean;
  onChangeDrawer: (drawer: CramToolDrawer) => void;
  onUseScratchpadResult?: (text: string) => void;
  courseContextPrefix: string;
  quickPrompts: readonly CourseGuideQuickPrompt[];
  chatPlaceholder: string;
  guidePrefillRequest?: { text: string; seq: number; autoSend?: boolean } | null;
}

export const MathCramToolDrawers = memo(function MathCramToolDrawers({
  courseId,
  courseSpec,
  activeItemId,
  activeDrawer,
  noHintsMode = false,
  aiCoachEnabled = true,
  isFocusSession = false,
  onChangeDrawer,
  onUseScratchpadResult,
  courseContextPrefix,
  quickPrompts,
  chatPlaceholder,
  guidePrefillRequest = null,
}: MathCramToolDrawersProps) {
  useEffect(() => {
    if (
      (noHintsMode && activeDrawer === 'guide') ||
      (!aiCoachEnabled && activeDrawer === 'guide')
    ) {
      onChangeDrawer('none');
    }
  }, [activeDrawer, aiCoachEnabled, noHintsMode, onChangeDrawer]);
  useEffect(() => {
    if (activeDrawer === 'none') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChangeDrawer('none');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDrawer, onChangeDrawer]);

  const toggle = (target: Exclude<CramToolDrawer, 'none'>) =>
    onChangeDrawer(activeDrawer === target ? 'none' : target);

  const showUtilityBar = isFocusSession || activeDrawer !== 'none';

  return (
    <>
      {/* Persistent Math Scratch Engine: Right-Side Docked Split on Desktop, Bottom Sheet on Mobile */}
      {activeDrawer === 'calculator' && (
        <div
          data-testid="cram-drawer-calculator"
          className="h-[460px] max-h-[65vh] border-t border-strong bg-surface-panel shrink-0 overflow-hidden lg:absolute lg:top-0 lg:right-0 lg:bottom-10 lg:w-[380px] lg:h-auto lg:max-h-none lg:border-t-0 lg:border-l lg:z-20"
        >
          <Suspense
            fallback={
              <div className="h-full flex items-center justify-center text-xs text-ink-muted">
                Loading Scratch Engine…
              </div>
            }
          >
            <LazyMathScratchEngine
              courseId={courseId}
              activeItemId={activeItemId}
              noHintsMode={noHintsMode}
              onCollapse={() => onChangeDrawer('none')}
              onUseResult={onUseScratchpadResult}
            />
          </Suspense>
        </div>
      )}

      {/* Non-Blocking Side-by-Side AI Guide Rail: Reflows Beside the Lesson (Zero Backdrop Blur/Dimming) */}
      {!noHintsMode && activeDrawer === 'guide' && (
        <aside
          role="complementary"
          aria-label="AI Guide"
          data-testid="cram-drawer-guide"
          className="h-[320px] max-h-[46vh] border-t border-strong bg-surface-panel shrink-0 flex flex-col overflow-hidden lg:absolute lg:top-0 lg:right-0 lg:bottom-10 lg:w-[340px] lg:h-auto lg:max-h-none lg:border-t-0 lg:border-l lg:z-20"
        >
          <div className="h-10 px-3.5 border-b border-subtle flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0 text-xs font-semibold text-ink-primary">
              <MessageSquare className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
              <span className="truncate">AI Guide</span>
            </div>
            <button
              type="button"
              onClick={() => onChangeDrawer('none')}
              aria-label="Close AI Guide"
              className="p-1 rounded-md text-ink-muted hover:text-white hover:bg-white/[0.07] transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            <Suspense
              fallback={
                <div className="h-full flex items-center justify-center text-xs text-ink-muted">
                  Loading AI Guide…
                </div>
              }
            >
              <LazyCourseGuideInlineChat
                courseTitle={courseSpec.title}
                courseContextPrefix={courseContextPrefix}
                quickPrompts={quickPrompts}
                placeholder={chatPlaceholder}
                hideHeader
                fillHeight
                prefillRequest={guidePrefillRequest}
                onClose={() => onChangeDrawer('none')}
              />
            </Suspense>
          </div>
        </aside>
      )}

      {/* Docked Workbench Tool Strip — appears only during active lesson / problem / cram sessions */}
      {showUtilityBar && (
        <div
          data-testid="cram-focus-utility-bar"
          className="h-10 px-4 sm:px-6 border-t border-subtle bg-surface-panel/85 flex items-center justify-between gap-3 shrink-0"
        >
          {noHintsMode && (
            <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono text-ink-muted min-w-0 truncate">
              <span className="truncate">No-Hints Exam · Scratchpad only</span>
            </div>
          )}
          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              data-testid="cram-tool-calculator-btn"
              aria-pressed={activeDrawer === 'calculator'}
              onClick={() => toggle('calculator')}
              className={`h-7 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                activeDrawer === 'calculator'
                  ? 'bg-white/[0.12] border-strong text-white'
                  : 'border-subtle bg-surface-canvas/55 text-ink-secondary hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
              <span>Scratchpad</span>
            </button>
            {!noHintsMode && aiCoachEnabled && (
              <button
                type="button"
                data-testid="cram-tool-guide-btn"
                aria-pressed={activeDrawer === 'guide'}
                onClick={() => toggle('guide')}
                className={`h-7 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  activeDrawer === 'guide'
                    ? 'bg-white/[0.12] border-strong text-white'
                    : 'border-subtle bg-surface-canvas/55 text-ink-secondary hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                <span>AI Guide</span>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
});
