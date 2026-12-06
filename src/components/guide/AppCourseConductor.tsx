import { memo } from 'react';
import { ArrowRight, BookOpen, Timer } from 'lucide-react';
import { usePlannerTopBarState } from '../../context/WorkbenchContext';
import { formatSecondsClock } from '../../utils/studyPlannerEngine';
import {
  CourseGuideInlineChat,
  type CourseGuideQuickPrompt,
} from './CourseGuideInlineChat';
import { GuideConductorBarShell } from './GuideConductorBarShell';

interface AppCourseConductorProps {
  courseTitle: string;
  courseCode: string;
  accentColor: string;
  statusLine: string;
  directiveText: string;
  primaryActionLabel: string;
  onPrimaryAction: () => void;
  hidePrimaryAction?: boolean;
  courseContextPrefix: string;
  quickPrompts: readonly CourseGuideQuickPrompt[];
  chatPlaceholder: string;
}

export const AppCourseConductor = memo(function AppCourseConductor({
  courseTitle,
  courseCode,
  accentColor,
  statusLine,
  directiveText,
  primaryActionLabel,
  onPrimaryAction,
  hidePrimaryAction = false,
  courseContextPrefix,
  quickPrompts,
  chatPlaceholder,
}: AppCourseConductorProps) {
  const {
    isConfigured,
    dailyMinutes,
    todayFocusedMinutes,
    todayCompletedCount,
    todayTotalBlocks,
    timer,
    onOpenPlanTab,
  } = usePlannerTopBarState();

  const isTimerActive = timer.phase !== 'idle';

  return (
    <GuideConductorBarShell
      ariaLabel={`${courseTitle} Proactive Study Guide`}
      testId="app-course-conductor"
      accentColor={accentColor}
      leadIcon={
        <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} aria-hidden="true" />
      }
      contextNode={
        isTimerActive ? (
          <button
            type="button"
            onClick={onOpenPlanTab}
            className="font-mono tabular-nums text-[var(--text-primary)] hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Timer className="w-3 h-3 shrink-0" style={{ color: accentColor }} aria-hidden="true" />
            <span>{formatSecondsClock(timer.remainingSeconds)}</span>
          </button>
        ) : (
          <span className="text-[var(--text-muted)] whitespace-nowrap hidden sm:inline">
            {courseCode}
          </span>
        )
      }
      headlineText={directiveText}
      detailsToggleAriaLabel="Toggle study session details"
      askGuideBtnTestId="course-conductor-ask-guide-btn"
      actionsSlot={
        !hidePrimaryAction ? (
          <button
            type="button"
            data-testid="course-conductor-primary-cta"
            onClick={onPrimaryAction}
            className="min-h-7 sm:min-h-8 px-2.5 py-1 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <span>{primaryActionLabel}</span>
            <ArrowRight className="w-3 h-3 shrink-0" style={{ color: accentColor }} aria-hidden="true" />
          </button>
        ) : null
      }
      detailsDrawerContent={
        <>
          <span className="text-[var(--text-muted)]">{statusLine}</span>
          <div className="flex items-center gap-4 flex-wrap text-[var(--text-muted)]">
            <span>
              Focused today:{' '}
              <strong className="font-mono tabular-nums text-[var(--text-primary)]">
                {todayFocusedMinutes}m
              </strong>
              {isConfigured ? ` / ${dailyMinutes}m` : ''}
            </span>
            <span>
              Blocks today:{' '}
              <strong className="font-mono tabular-nums text-[var(--text-primary)]">
                {todayCompletedCount}/{todayTotalBlocks}
              </strong>
            </span>
            <button
              type="button"
              onClick={onOpenPlanTab}
              style={{ color: accentColor }}
              className="font-medium hover:brightness-125"
            >
              Open Study Plan →
            </button>
          </div>
        </>
      }
      renderChatDrawer={({ prefillRequest, onClose }) => (
        <CourseGuideInlineChat
          courseTitle={courseTitle}
          courseContextPrefix={courseContextPrefix}
          quickPrompts={quickPrompts}
          placeholder={chatPlaceholder}
          prefillRequest={prefillRequest}
          onClose={onClose}
        />
      )}
    />
  );
});
