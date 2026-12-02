import { memo, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Compass,
  Play,
  Wrench,
  X,
} from 'lucide-react';
import { useActiveGuideState, useHasWorkbenchStore } from '../../context/activeGuideSlice';
import { resolveGuideSurfaces, type GuideTone } from '../../utils/interactiveGuideEngine';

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
      return <Compass className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />;
  }
}

/**
 * Contextual in-pane coaching strip placed directly in the learner's active gaze zone
 * (inside the Code Editor while editing, or inside Compiler Output right after running),
 * so guidance never relies solely on the top bar.
 */
const InlineGuideCueConnected = memo(function InlineGuideCueConnected({
  surface,
}: InlineGuideCueProps) {
  const { directive, isDesktop, isRunningRust, executeAction } = useActiveGuideState();
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const [isTopGuideVisible, setIsTopGuideVisible] = useState<boolean>(() => {
    try {
      return localStorage.getItem('rbw.activeGuideVisible.v1') !== 'false';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const syncVisibility = () => {
      try {
        setIsTopGuideVisible(localStorage.getItem('rbw.activeGuideVisible.v1') !== 'false');
      } catch {
        setIsTopGuideVisible(true);
      }
    };
    window.addEventListener('rbw:guide-visibility', syncVisibility);
    return () => window.removeEventListener('rbw:guide-visibility', syncVisibility);
  }, []);

  useEffect(() => {
    setDismissedId((prev) => (prev === directive.id ? prev : null));
  }, [directive.id]);

  const placement = resolveGuideSurfaces(directive, { isTopGuideVisible, isDesktop });
  const shouldShow = surface === 'editor' ? placement.showInEditor : placement.showInOutput;

  if (!shouldShow || dismissedId === directive.id) return null;

  const isEditor = surface === 'editor';
  const showDetailInEditor = directive.tone === 'check-fix' ? directive.detail : directive.headline;
  const primaryForSurface =
    isEditor && directive.primaryAction.kind === 'focus-editor'
      ? directive.secondaryAction ?? null
      : directive.primaryAction;

  const isRunAction = primaryForSurface?.kind === 'run-code';

  if (isEditor) {
    return (
      <div
        role="status"
        data-testid="inline-guide-editor"
        className="px-3.5 py-2 bg-[#191C24] border-t border-[#282D38] flex items-center justify-between gap-2.5 shrink-0 animate-pop"
      >
        <div className="flex items-center gap-2 min-w-0">
          {getCueIcon(directive.tone)}
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#8F98A8] shrink-0 hidden sm:inline">
            Coach
          </span>
          <p className="text-xs text-[#E5E7EB] truncate" title={`${directive.headline} ${directive.detail}`}>
            {showDetailInEditor}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {primaryForSurface && (
            <button
              type="button"
              disabled={isRunningRust}
              onClick={() => executeAction(primaryForSurface)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-60 rounded-[4px] whitespace-nowrap transition-colors"
            >
              {isRunAction ? (
                <Play className="w-2.5 h-2.5 fill-current shrink-0" aria-hidden="true" />
              ) : (
                <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              <span>{primaryForSurface.label}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setDismissedId(directive.id)}
            aria-label="Dismiss editor coach tip"
            className="p-1 text-[#788091] hover:text-[#ECEEF2] rounded transition-colors"
          >
            <X className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      data-testid="inline-guide-output"
      className="rounded-md bg-[#1B1E27] border border-[#2D3342] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 animate-pop"
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <div className="mt-0.5">{getCueIcon(directive.tone)}</div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#F3F4F6] leading-snug">{directive.headline}</p>
          <p className="text-[11.5px] text-[#9CA3AF] leading-snug mt-0.5">{directive.detail}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {primaryForSurface && (
          <button
            type="button"
            disabled={isRunningRust}
            onClick={() => executeAction(primaryForSurface)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-60 rounded-[4px] whitespace-nowrap transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{primaryForSurface.label}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissedId(directive.id)}
          aria-label="Dismiss output coach tip"
          className="p-1 text-[#788091] hover:text-[#ECEEF2] rounded transition-colors"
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
