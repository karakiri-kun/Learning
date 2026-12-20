import { memo } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Compass,
  Crosshair,
  Loader2,
  Play,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useActiveGuideState, useHasWorkbenchStore } from '../../context/activeGuideSlice';
import { InlineFormattedText } from '../InlineFormattedText';
import { useCourseHubState } from '../../context/courseHubContext';
import { buildCalmGuidePresentation } from '../../utils/guideCalmCopy';
import { pingGuideTarget } from '../../utils/guideSpotlight';
import type { GuideTone } from '../../utils/interactiveGuideEngine';
import type { LessonSpec, MiniTask } from '../../types/workbench';
import { GuideConductorBarShell } from './GuideConductorBarShell';
import { UnifiedGuideChatSection } from './UnifiedGuideChatSection';

interface ProactiveSessionConductorProps {
  lesson: LessonSpec;
  activeStep: MiniTask | null;
}

function getToneIcon(tone: GuideTone, accentColor: string) {
  switch (tone) {
    case 'running':
      return (
        <Loader2
          className="w-3.5 h-3.5 animate-spin shrink-0"
          style={{ color: accentColor }}
          aria-hidden="true"
        />
      );
    case 'compiler-error':
      return <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />;
    case 'check-fix':
      return <Wrench className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />;
    case 'celebrate':
    case 'complete':
      return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />;
    case 'mastery':
      return <BookOpenCheck className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />;
    case 'welcome':
      return (
        <Sparkles
          className="w-3.5 h-3.5 shrink-0"
          style={{ color: accentColor }}
          aria-hidden="true"
        />
      );
    default:
      return (
        <Compass
          className="w-3.5 h-3.5 shrink-0"
          style={{ color: accentColor }}
          aria-hidden="true"
        />
      );
  }
}

export const ProactiveSessionConductor = memo(function ProactiveSessionConductor({
  lesson,
  activeStep,
}: ProactiveSessionConductorProps) {
  const hasStore = useHasWorkbenchStore();
  if (!hasStore) return null;

  const { activeCourseId, activeCourse } = useCourseHubState();
  const { directive, leftPaneTab, planSummary, executeAction } = useActiveGuideState();

  const calm = buildCalmGuidePresentation({
    directive,
    leftPaneTab,
    lesson,
    planSummary,
    courseId: activeCourseId,
  });

  const isRunAction = calm.primaryAction.kind === 'run-code';
  const isLaunchBlockAction = calm.primaryAction.kind === 'launch-next-block';
  const isBackToLessonAction = calm.primaryAction.kind === 'open-lesson-tab';
  const useAccentFill = !isRunAction && !isBackToLessonAction;

  return (
    <GuideConductorBarShell
      ariaLabel="Proactive Guide and Session Conductor"
      testId="proactive-session-conductor"
      accentColor={activeCourse.accentColor}
      leadIcon={getToneIcon(directive.tone, activeCourse.accentColor)}
      contextNode={
        <span className="text-[var(--text-muted)] whitespace-nowrap hidden sm:inline">
          {calm.contextLabel}
        </span>
      }
      headlineText={calm.headline}
      detailsToggleTestId="conductor-details-toggle"
      askGuideBtnTestId="conductor-ask-guide-btn"
      detailsDrawerTestId="conductor-details-drawer"
      actionsSlot={
        <>
          {!isRunAction && (
            <button
              type="button"
              data-testid="conductor-primary-cta"
              onClick={() => {
                executeAction(calm.primaryAction);
                pingGuideTarget(directive.highlightTarget, 1400);
              }}
              style={
                useAccentFill
                  ? { backgroundColor: activeCourse.accentColor, color: 'var(--course-accent-fg)' }
                  : undefined
              }
              className={`min-h-8 px-2.5 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                useAccentFill
                  ? 'tactile-primary font-semibold hover:brightness-110'
                  : 'text-[var(--text-secondary)] hover:text-white bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08]'
              }`}
            >
              {isLaunchBlockAction ? (
                <Play className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
              ) : isBackToLessonAction ? (
                <ArrowLeft
                  className="w-3 h-3 shrink-0"
                  style={{ color: activeCourse.accentColor }}
                  aria-hidden="true"
                />
              ) : (
                <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              <span>{calm.primaryAction.label}</span>
            </button>
          )}

          {calm.secondaryAction &&
            calm.secondaryAction.kind !== 'focus-editor' &&
            calm.secondaryAction.kind !== 'run-code' && (
              <button
                type="button"
                data-testid="conductor-secondary-cta"
                onClick={() => executeAction(calm.secondaryAction!)}
                className="hidden xl:inline-flex min-h-8 px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] rounded-md items-center gap-1 whitespace-nowrap transition-colors"
              >
                <span>{calm.secondaryAction.label}</span>
              </button>
            )}
        </>
      }
      detailsDrawerContent={
        <>
          <div className="space-y-0.5 min-w-0 flex-1">
            <div className="text-[var(--text-muted)]">{calm.stageSummary}</div>
            {calm.detailText && (
              <p className="text-[var(--text-secondary)] leading-relaxed">
                <InlineFormattedText text={calm.detailText} />
              </p>
            )}
            {calm.blockSummary && (
              <p className="text-xs text-[var(--text-muted)]">
                <span className="text-[var(--text-secondary)] font-medium">
                  Next planned block:{' '}
                </span>
                {calm.blockSummary}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => pingGuideTarget(directive.highlightTarget, 1600)}
            style={{ color: activeCourse.accentColor }}
            className="min-h-8 px-2 text-xs font-medium hover:brightness-125 inline-flex items-center gap-1 shrink-0 self-end sm:self-center transition-colors"
          >
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Highlight target</span>
          </button>
        </>
      }
      renderChatDrawer={({ prefillRequest, onClose }) => (
        <div
          data-testid="conductor-inline-chat"
          className="bg-[var(--surface-canvas)]"
        >
          <UnifiedGuideChatSection
            lesson={lesson}
            activeStep={activeStep}
            compact
            prefillRequest={prefillRequest}
            onClose={onClose}
          />
        </div>
      )}
    />
  );
});
