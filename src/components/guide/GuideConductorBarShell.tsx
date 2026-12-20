import { memo, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Info, MessageSquare } from 'lucide-react';

export interface GuideConductorPrefillRequest {
  text: string;
  seq: number;
}

export interface GuideConductorBarShellProps {
  ariaLabel: string;
  testId: string;
  accentColor: string;
  leadIcon: ReactNode;
  contextNode: ReactNode;
  headlineText: string;
  actionsSlot?: ReactNode;
  detailsToggleTestId?: string;
  detailsToggleTitle?: string;
  detailsToggleAriaLabel?: string;
  askGuideBtnTestId: string;
  detailsDrawerTestId?: string;
  detailsDrawerContent: ReactNode;
  renderChatDrawer: (params: {
    prefillRequest: GuideConductorPrefillRequest | null;
    onClose: () => void;
  }) => ReactNode;
}

/**
 * Shared 1-row sticky Guide Conductor shell used by both code-lab (ProactiveSessionConductor)
 * and math/planned courses (AppCourseConductor). Owns the top course-accent rule,
 * `rbw:focus-unified-guide` event listener, and mutually exclusive Details / Ask Coach drawers.
 */
export const GuideConductorBarShell = memo(function GuideConductorBarShell({
  ariaLabel,
  testId,
  accentColor,
  leadIcon,
  contextNode,
  headlineText,
  actionsSlot,
  detailsToggleTestId,
  detailsToggleTitle = 'Show progress breakdown and target details',
  detailsToggleAriaLabel,
  askGuideBtnTestId,
  detailsDrawerTestId,
  detailsDrawerContent,
  renderChatDrawer,
}: GuideConductorBarShellProps) {
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [chatPrefill, setChatPrefill] = useState<GuideConductorPrefillRequest | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const detailsDrawerId = useId();
  const chatDrawerId = useId();

  useEffect(() => {
    const onFocusGuide = (event: Event) => {
      const detail = (event as CustomEvent<{ prefill?: string } | undefined>).detail;
      if (detail?.prefill) {
        setChatPrefill({ text: detail.prefill, seq: Date.now() });
      }
      setIsDetailsOpen(false);
      setIsChatOpen(true);
    };
    window.addEventListener('rbw:focus-unified-guide', onFocusGuide);
    return () => window.removeEventListener('rbw:focus-unified-guide', onFocusGuide);
  }, []);

  useEffect(() => {
    if (!isChatOpen && !isDetailsOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsChatOpen(false);
        setIsDetailsOpen(false);
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      if (sectionRef.current && !sectionRef.current.contains(event.target as Node)) {
        setIsChatOpen(false);
        setIsDetailsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [isChatOpen, isDetailsOpen]);

  return (
    <section
      ref={sectionRef}
      aria-label={ariaLabel}
      data-testid={testId}
      data-guide-target="guide-bar"
      className="relative z-25 shrink-0 bg-[var(--surface-panel)] border-b border-[var(--border-subtle)]"
    >
      <div
        className="h-[2px] w-full"
        style={{ background: `linear-gradient(90deg, ${accentColor}, transparent 65%)` }}
        aria-hidden="true"
      />

      <div className="min-h-[38px] md:min-h-[42px] px-3 sm:px-4 lg:px-5 py-1 flex items-center justify-between gap-2 sm:gap-3 flex-nowrap">
        {/* Left: Quiet Context + Crisp 1-Line Next Step */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 shrink-0 text-xs">
            {leadIcon}
            <span className="font-semibold text-[var(--text-primary)] whitespace-nowrap">
              Guide
            </span>
            <span aria-hidden="true" className="text-white/20 hidden sm:inline">
              ·
            </span>
            {contextNode}
          </div>

          <span aria-hidden="true" className="text-white/15 shrink-0">
            /
          </span>

          <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] truncate min-w-0">
            {headlineText}
          </p>
        </div>

        {/* Right: Contextual Actions + Quiet Details + Unified Ask Coach */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {actionsSlot}

          <button
            type="button"
            data-testid={detailsToggleTestId}
            aria-expanded={isDetailsOpen}
            aria-controls={detailsDrawerId}
            aria-label={detailsToggleAriaLabel}
            title={detailsToggleTitle}
            onClick={() => {
              setIsDetailsOpen((open) => !open);
              setIsChatOpen(false);
            }}
            className={`min-h-8 px-2.5 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
              isDetailsOpen
                ? 'bg-white/[0.09] text-white'
                : 'text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Details</span>
          </button>

          <button
            type="button"
            data-testid={askGuideBtnTestId}
            aria-expanded={isChatOpen}
            aria-controls={chatDrawerId}
            onClick={() => {
              setIsChatOpen((open) => !open);
              setIsDetailsOpen(false);
            }}
            title="Open AI Guide (Ctrl+Shift+M)"
            className={`min-h-8 px-2.5 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              isChatOpen
                ? 'bg-white/[0.1] text-white'
                : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <MessageSquare
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: accentColor }}
              aria-hidden="true"
            />
            <span>AI Guide</span>
            {isChatOpen ? (
              <ChevronUp
                className="w-3 h-3 shrink-0 text-[var(--text-muted)]"
                aria-hidden="true"
              />
            ) : (
              <ChevronDown
                className="w-3 h-3 shrink-0 text-[var(--text-muted)]"
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </div>

      {isDetailsOpen && (
        <div
          id={detailsDrawerId}
          data-testid={detailsDrawerTestId}
          className="absolute inset-x-0 top-full z-40 px-4 lg:px-5 py-2.5 border-b border-[var(--border-strong)] bg-[var(--surface-elevated)] shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 text-xs"
        >
          {detailsDrawerContent}
        </div>
      )}

      {isChatOpen && (
        <div
          id={chatDrawerId}
          className="absolute inset-x-0 top-full z-40 border-b border-[var(--border-strong)] bg-[var(--surface-canvas)] shadow-2xl"
        >
          {renderChatDrawer({
            prefillRequest: chatPrefill,
            onClose: () => setIsChatOpen(false),
          })}
        </div>
      )}
    </section>
  );
});
