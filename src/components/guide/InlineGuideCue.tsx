import { memo, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Compass,
  MessageSquare,
  Play,
  Wrench,
  X,
} from 'lucide-react';
import { useActiveGuideState, useHasWorkbenchStore } from '../../context/activeGuideSlice';
import { resolveGuideSurfaces, type GuideTone } from '../../utils/interactiveGuideEngine';
import { InlineFormattedText } from '../InlineFormattedText';

interface InlineGuideCueProps {
  surface: 'editor' | 'output';
}

function getCueIcon(tone: GuideTone) {
  switch (tone) {
    case 'compiler-error':
      return <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />;
    case 'check-fix':
      return <Wrench className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />;
    case 'celebrate':
    case 'complete':
      return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />;
    case 'mastery':
      return <BookOpenCheck className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />;
    default:
      return <Compass className="w-3.5 h-3.5 text-[var(--course-accent)] shrink-0" aria-hidden="true" />;
  }
}

/**
 * The Active Guide Baton inside the Code Editor (`surface="editor"`) and Compiler Output (`surface="output"`).
 * When the learner loads a step into the editor, the Guide Baton jumps to the top of the editor;
 * when they click Run with rustc, the Guide Baton jumps to the top of Compiler Output.
 */
const InlineGuideCueConnected = memo(function InlineGuideCueConnected({
  surface,
}: InlineGuideCueProps) {
  const { directive, isDesktop, focusMode, isRunningRust, executeAction } = useActiveGuideState();
  const [dismissedId, setDismissedId] = useState<string | null>(null);

  useEffect(() => {
    setDismissedId((prev) => (prev === directive.id ? prev : null));
  }, [directive.id]);

  const placement = resolveGuideSurfaces(directive, { isDesktop });
  const isLeftConductorVisible = isDesktop && focusMode !== 'focus-editor';
  const shouldShow =
    surface === 'editor'
      ? placement.showInEditor && !isLeftConductorVisible
      : placement.showInOutput;

  if (!shouldShow || dismissedId === directive.id) return null;

  const isEditor = surface === 'editor';
  const primaryForSurface =
    isEditor && directive.primaryAction.kind === 'focus-editor'
      ? directive.secondaryAction ?? null
      : directive.primaryAction;

  const isRunAction = primaryForSurface?.kind === 'run-code';

  return (
    <div
      role="status"
      data-testid={isEditor ? 'inline-guide-editor' : 'inline-guide-output'}
      className={
        isEditor
          ? 'px-3.5 py-2.5 bg-surface-elevated border-b border-[var(--course-accent)]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0 animate-pop'
          : 'rounded-md bg-surface-elevated border border-[var(--course-accent)]/50 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 animate-pop'
      }
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <span className="relative mt-0.5 flex items-center justify-center w-6 h-6 rounded-full bg-[var(--course-accent)]/15 border border-[var(--course-accent)]/50 shrink-0">
          {getCueIcon(directive.tone)}
          <span
            aria-hidden="true"
            className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-surface-elevated"
          />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] leading-tight mb-0.5">
            <span className="font-semibold text-ink-primary">Your Guide</span>
            <span aria-hidden="true" className="text-ink-muted">
              ·
            </span>
            <span className="font-mono text-[var(--course-accent)]">{directive.stageLabel}</span>
            <span aria-hidden="true" className="hidden sm:inline text-ink-muted">
              ·
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-muted">
              {directive.journey.map((st, idx) => (
                <span key={st.id} className="inline-flex items-center gap-0.5">
                  {idx > 0 && <span className="text-ink-muted mr-0.5">→</span>}
                  {st.status === 'done' && (
                    <Check className="w-2.5 h-2.5 text-emerald-400" aria-hidden="true" />
                  )}
                  <span
                    className={
                      st.status === 'done'
                        ? 'text-emerald-400'
                        : st.status === 'active'
                          ? 'text-ink-primary font-semibold'
                          : 'text-[var(--text-muted)]'
                    }
                  >
                    {st.label} {st.detail}
                  </span>
                </span>
              ))}
            </span>
          </div>

          <p className="text-xs font-semibold text-ink-primary leading-snug break-words">
            {directive.headline}
          </p>
          <p className="text-xs text-ink-secondary leading-snug mt-0.5 break-words">
            <InlineFormattedText text={directive.detail} />
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
        {primaryForSurface && (
          <button
            type="button"
            disabled={isRunningRust}
            onClick={() => executeAction(primaryForSurface)}
            style={{ color: 'var(--course-accent-fg)' }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[var(--course-accent)] hover:brightness-110 disabled:opacity-60 rounded-[4px] whitespace-nowrap transition-colors"
          >
            {isRunAction ? (
              <Play className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
            ) : (
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{primaryForSurface.label}</span>
          </button>
        )}

        {primaryForSurface?.kind !== 'open-mentor' && (
          <button
            type="button"
            onClick={() => executeAction({ kind: 'open-mentor', label: 'AI Guide' })}
            title="Ask your AI Guide a question about this step"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-white bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] whitespace-nowrap transition-colors"
          >
            <MessageSquare className="w-3 h-3 text-[var(--course-accent)] shrink-0" aria-hidden="true" />
            <span>AI Guide</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setDismissedId(directive.id)}
          aria-label={`Dismiss ${surface} guide tip`}
          className="p-1 text-ink-muted hover:text-ink-primary rounded transition-colors"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});

export const InlineGuideCue = memo(function InlineGuideCue({ surface }: InlineGuideCueProps) {
  const hasStore = useHasWorkbenchStore();
  if (!hasStore) return null;
  return <InlineGuideCueConnected surface={surface} />;
});
